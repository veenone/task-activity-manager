package boardrepo

import (
	"context"
	"database/sql"
	"encoding/json"
	"fmt"
	"strconv"
	"strings"
	"time"

	"agile-suite/tam/internal/backend"
)

// ReplaceBoard writes everything one board holds in a single transaction:
// its row, its columns, its sprints, and the membership of every scope the
// sync read for it, keyed by sprint id with "" for the board's own list.
// It is the only write path into the four board tables, and one
// transaction is the reason: a reader must never catch a board with new
// columns against old membership.
//
// Every one of the board's board_issue rows is deleted before the scopes
// are inserted, not just the scopes being written, so a sprint that stopped
// being active, or was deleted in Jira, does not leave its membership
// behind for good.
//
// The row is stamped with the wall clock rather than the pass's start time:
// synced_at is a record of when the row was written and nothing reads it
// back.
func (r *Repository) ReplaceBoard(ctx context.Context, profileID string, b backend.Board, cols []backend.BoardColumn, sprints []backend.Sprint, keys map[string][]string) error {
	stamp := time.Now().UTC().Format(time.RFC3339)
	return r.inTx(ctx, func(tx *sql.Tx) error {
		before, err := columnsOf(ctx, tx, profileID, b.ID)
		if err != nil {
			return err
		}
		if err := writeBoardRow(ctx, tx, profileID, b, stamp); err != nil {
			return err
		}
		if err := writeColumns(ctx, tx, profileID, b.ID, cols); err != nil {
			return err
		}
		if !sameDoneStatusSet(before, cols) {
			if _, err := tx.ExecContext(ctx, `DELETE FROM sprint_report WHERE profile_id = ? AND board_id = ?`, profileID, b.ID); err != nil {
				return fmt.Errorf("clear reports built with board %d's old done rule: %w", b.ID, err)
			}
		}
		// Every scope this pass has an answer for, whether it fetched it
		// or re-supplied it from the cache. That is exactly the set whose
		// membership has been asked for, which is what the sprint row's
		// flag records; a sprint the per-pass budget never reached is not
		// in keys and stays unread.
		asked := make(map[int]bool, len(keys))
		for sprintID := range keys {
			if id, err := strconv.Atoi(sprintID); err == nil {
				asked[id] = true
			}
		}
		if err := writeSprints(ctx, tx, profileID, b.ID, sprints, asked); err != nil {
			return err
		}
		if err := deleteBoardIssues(ctx, tx, profileID, b.ID); err != nil {
			return err
		}
		for sprintID, k := range keys {
			if err := writeIssueKeys(ctx, tx, profileID, b.ID, sprintID, k); err != nil {
				return err
			}
		}
		return nil
	})
}

// sameDoneStatusSet compares the status ids collected by each board's last
// column. Their order, duplicates, and every earlier column are irrelevant:
// donerule.Done turns only this last slice into a set, and a saved report
// needs rebuilding exactly when that set changes.
func sameDoneStatusSet(before, after []backend.BoardColumn) bool {
	set := func(cols []backend.BoardColumn) map[string]struct{} {
		out := map[string]struct{}{}
		if len(cols) == 0 {
			return out
		}
		for _, id := range cols[len(cols)-1].StatusIDs {
			out[id] = struct{}{}
		}
		return out
	}
	a, b := set(before), set(after)
	if len(a) != len(b) {
		return false
	}
	for id := range a {
		if _, ok := b[id]; !ok {
			return false
		}
	}
	return true
}

// ReplaceSprints rewrites one board's sprint list and nothing else. It is
// what a sprint that has just been started or completed is recorded with:
// one Sprints call and this write, instead of a boards sync, which walks
// every board's columns, sprints and membership and takes minutes on a real
// project.
//
// It exists because writeSprints is private and its only other caller is
// ReplaceBoard, which deletes and rewrites the board's columns and every one
// of its membership rows on the way past. Reaching for that to refresh a
// sprint list would wipe the board the user is looking at.
// The membership of a sprint that has dropped out of the list goes with it,
// in the same transaction. Those rows can never be read again, since every
// read reaches them through a sprint the list still holds, and leaving them
// behind means board_issue grows by a whole sprint every time one is deleted
// in Jira.
func (r *Repository) ReplaceSprints(ctx context.Context, profileID string, boardID int, sprints []backend.Sprint) error {
	return r.inTx(ctx, func(tx *sql.Tx) error {
		// No scope was read here, so nothing becomes read: writeSprints
		// carries every sprint's existing flag across. Clearing them would
		// make one started sprint cost the whole board its backfill.
		if err := writeSprints(ctx, tx, profileID, boardID, sprints, nil); err != nil {
			return err
		}
		return deleteOrphanSprintIssues(ctx, tx, profileID, boardID, sprints)
	})
}

// deleteOrphanSprintIssues drops the membership rows of every sprint scope of
// this board the new list does not name. The board's own list, whose sprint
// id is empty, is never one of them: it belongs to the board and not to any
// sprint.
func deleteOrphanSprintIssues(ctx context.Context, tx *sql.Tx, profileID string, boardID int, sprints []backend.Sprint) error {
	args := []any{profileID, boardID}
	keep := make([]string, 0, len(sprints))
	for _, s := range sprints {
		keep = append(keep, "?")
		args = append(args, strconv.Itoa(s.ID))
	}
	q := `DELETE FROM board_issue WHERE profile_id = ? AND board_id = ? AND sprint_id <> ''`
	if len(keep) > 0 {
		q += ` AND sprint_id NOT IN (` + strings.Join(keep, ", ") + `)`
	}
	if _, err := tx.ExecContext(ctx, q, args...); err != nil {
		return fmt.Errorf("clear membership of sprints board %d no longer holds: %w", boardID, err)
	}
	return nil
}

// ReplaceSprintIssues rewrites the membership of one scope of one board: a
// sprint's keys when sprintID is set, the board's own list when it is empty.
//
// A completion that pushed some of a sprint's cards out and then failed is
// what needs it. Those cards have left the sprint in Jira while the cache
// still lists them in it, and the user is about to be shown a sprint that is
// still open. Rewriting the one scope is the smallest true statement TAM can
// make about where they went; the alternative, ReplaceBoard, would demand
// the columns and every other scope be re-read first.
func (r *Repository) ReplaceSprintIssues(ctx context.Context, profileID string, boardID int, sprintID string, keys []string) error {
	return r.inTx(ctx, func(tx *sql.Tx) error {
		if _, err := tx.ExecContext(ctx,
			`DELETE FROM board_issue WHERE profile_id = ? AND board_id = ? AND sprint_id = ?`,
			profileID, boardID, sprintID); err != nil {
			return fmt.Errorf("clear issue keys of board %d sprint %q: %w", boardID, sprintID, err)
		}
		return writeIssueKeys(ctx, tx, profileID, boardID, sprintID, keys)
	})
}

// writeBoardRow inserts or updates one board's row.
func writeBoardRow(ctx context.Context, tx *sql.Tx, profileID string, b backend.Board, stamp string) error {
	if _, err := tx.ExecContext(ctx, upsertBoardSQL, profileID, b.ID, b.Name, b.Type, stamp, b.ProjectKey); err != nil {
		return fmt.Errorf("upsert board %d: %w", b.ID, err)
	}
	return nil
}

// writeColumns replaces one board's columns, delete then insert.
func writeColumns(ctx context.Context, tx *sql.Tx, profileID string, boardID int, cols []backend.BoardColumn) error {
	if _, err := tx.ExecContext(ctx, `DELETE FROM board_column WHERE profile_id = ? AND board_id = ?`, profileID, boardID); err != nil {
		return fmt.Errorf("clear columns of board %d: %w", boardID, err)
	}
	for i, c := range cols {
		ids, err := json.Marshal(backend.NonNil(c.StatusIDs))
		if err != nil {
			return fmt.Errorf("status ids of column %q: %w", c.Name, err)
		}
		if _, err := tx.ExecContext(ctx, insertColumnSQL, profileID, boardID, i, c.Name, string(ids),
			limitValue(c.Min), limitValue(c.Max), c.Constraint); err != nil {
			return fmt.Errorf("insert column %q: %w", c.Name, err)
		}
	}
	return nil
}

// writeSprints replaces one board's sprints, delete then insert.
// asked names the sprints this write has an answer for. A sprint's
// membership_synced is set when it is in that set and otherwise carried over
// from the row being replaced, so the flag only ever goes from unread to
// read, and only a purge or the sprint leaving Jira's list resets it.
func writeSprints(ctx context.Context, tx *sql.Tx, profileID string, boardID int, sprints []backend.Sprint, asked map[int]bool) error {
	if err := invalidateChangedSprintReports(ctx, tx, profileID, boardID, sprints); err != nil {
		return err
	}
	// Read before the delete below: the rows are replaced rather than
	// updated, so a flag not carried across here is a flag lost.
	wasRead, err := readSprintFlags(ctx, tx, profileID, boardID)
	if err != nil {
		return err
	}
	// Only the rows Jira reported are replaced. A draft sprint is TAM's own
	// row, never in what Jira sent, and issuerepo owns it until Commit makes
	// it real; deleting it here would strand its journal row and every card
	// moved into it.
	if _, err := tx.ExecContext(ctx, `DELETE FROM sprint WHERE profile_id = ? AND board_id = ? AND draft = 0`, profileID, boardID); err != nil {
		return fmt.Errorf("clear sprints of board %d: %w", boardID, err)
	}
	for _, s := range sprints {
		synced := 0
		if asked[s.ID] || wasRead[s.ID] {
			synced = 1
		}
		if _, err := tx.ExecContext(ctx, insertSprintSQL, profileID, s.ID, boardID, s.Name, s.State, s.StartDate, s.EndDate, s.Goal, s.CompleteDate, synced); err != nil {
			return fmt.Errorf("insert sprint %d: %w", s.ID, err)
		}
	}
	return nil
}

// readSprintFlags reads which of a board's sprints are already marked as
// having had their membership asked for.
func readSprintFlags(ctx context.Context, tx *sql.Tx, profileID string, boardID int) (map[int]bool, error) {
	rows, err := tx.QueryContext(ctx,
		`SELECT id FROM sprint WHERE profile_id = ? AND board_id = ? AND membership_synced = 1`,
		profileID, boardID)
	if err != nil {
		return nil, fmt.Errorf("read board %d sprint flags: %w", boardID, err)
	}
	defer rows.Close()
	out := map[int]bool{}
	for rows.Next() {
		var id int
		if err := rows.Scan(&id); err != nil {
			return nil, err
		}
		out[id] = true
	}
	return out, rows.Err()
}

// writeIssueKeys inserts one scope's membership in board order, keeping the
// first sighting of a key and skipping any repeat. Clearing what was there
// is the caller's: ReplaceBoard drops the whole board first.
//
// A repeat is ordinary rather than exceptional: the board endpoints are
// walked with startAt, and a card whose rank changes between two pages
// comes back on both. The scope's key is (profile_id, board_id, sprint_id,
// key), so inserting the repeat would abort the board's whole write over a
// card that is already there.
func writeIssueKeys(ctx context.Context, tx *sql.Tx, profileID string, boardID int, sprintID string, keys []string) error {
	seen := make(map[string]bool, len(keys))
	position := 0
	for _, key := range keys {
		if seen[key] {
			continue
		}
		seen[key] = true
		if _, err := tx.ExecContext(ctx, insertIssueKeySQL, profileID, boardID, sprintID, key, position); err != nil {
			return fmt.Errorf("insert board key %s: %w", key, err)
		}
		position++
	}
	return nil
}

// deleteBoardIssues clears every scope one board holds, the board's own
// list and each of its sprints.
func deleteBoardIssues(ctx context.Context, tx *sql.Tx, profileID string, boardID int) error {
	if _, err := tx.ExecContext(ctx, `DELETE FROM board_issue WHERE profile_id = ? AND board_id = ?`, profileID, boardID); err != nil {
		return fmt.Errorf("clear issue keys of board %d: %w", boardID, err)
	}
	return nil
}
