package issuerepo

import (
	"context"
	"database/sql"
	"errors"
	"fmt"

	"agile-suite/core/journal"
)

// DiscardPendingChange reverts one journal row: a field edit goes back to
// its before value, a board move puts the card back where it was, and a
// create row takes its draft row with it.
func (r *Repository) DiscardPendingChange(ctx context.Context, profileID string, id int64) error {
	return r.inTx(ctx, func(tx *sql.Tx) error {
		p, err := journal.Get(tx, profileID, id)
		if err != nil {
			return err
		}
		return discardOne(ctx, tx, profileID, p)
	})
}

// DiscardAllPendingChanges reverts every journal row of the profile and
// returns how many it reverted. That count is not len(all): discarding a
// draft sprint's sprint_create row cascades and removes the moves into it
// along with it (discardDraftSprint), so a row read into all at the start
// can already be gone by the time its own turn in the loop comes up. n only
// grows for a row still found at that moment.
func (r *Repository) DiscardAllPendingChanges(ctx context.Context, profileID string) (int, error) {
	n := 0
	err := r.inTx(ctx, func(tx *sql.Tx) error {
		all, err := journal.List(tx, profileID)
		if err != nil {
			return err
		}
		for _, p := range all {
			// Discarding a draft sprint takes the moves into it along with
			// it, so a row read at the start may already be gone by the
			// time its own turn comes up, or, for a row a cascade rewrote
			// rather than removed (editDraft on a draft's JSON, a move's
			// before_val repointed by rewriteSprintID), stale. Re-read it
			// fresh and discard that, not the snapshot all was built from.
			fresh, err := journal.Get(tx, profileID, p.ID)
			if errors.Is(err, journal.ErrNotFound) {
				continue
			} else if err != nil {
				return err
			}
			if err := discardOne(ctx, tx, profileID, fresh); err != nil {
				return err
			}
			n++
		}
		return nil
	})
	if err != nil {
		return 0, err
	}
	return n, nil
}

// DiscardKey reverts every pending change of one issue, which is what a
// keep-remote resolution does before it replaces the row.
func (r *Repository) DiscardKey(ctx context.Context, profileID, key string) (int, error) {
	n := 0
	err := r.inTx(ctx, func(tx *sql.Tx) error {
		rows, err := journal.ListForKey(tx, profileID, key)
		if err != nil {
			return err
		}
		for _, p := range rows {
			if err := discardOne(ctx, tx, profileID, p); err != nil {
				return err
			}
		}
		n = len(rows)
		return nil
	})
	if err != nil {
		return 0, err
	}
	return n, nil
}

func discardOne(ctx context.Context, tx *sql.Tx, profileID string, p journal.PendingChange) error {
	switch {
	case p.EntityType == EntityIssueCreate:
		if _, err := tx.ExecContext(ctx, `DELETE FROM issue_link WHERE profile_id = ? AND from_key = ?`, profileID, p.EntityKey); err != nil {
			return err
		}
		if _, err := tx.ExecContext(ctx, `DELETE FROM issue WHERE profile_id = ? AND key = ?`, profileID, p.EntityKey); err != nil {
			return fmt.Errorf("drop draft %s: %w", p.EntityKey, err)
		}
	case p.EntityType == EntitySprintCreate:
		if err := discardDraftSprint(ctx, tx, profileID, p.EntityKey); err != nil {
			return err
		}
	case p.EntityType == EntityBoardCreate:
		if err := discardDraftBoard(ctx, tx, profileID, p.EntityKey); err != nil {
			return err
		}
	case p.EntityType == EntitySprintEdit:
		if err := discardSprintEdit(ctx, tx, profileID, p); err != nil {
			return err
		}
	case p.EntityType == EntitySprintDelete, p.EntityType == EntitySprintStart, p.EntityType == EntitySprintComplete:
		// Nothing local changed when these were queued.
	case p.EntityType == EntityVersionCreate:
		if err := discardDraftVersion(ctx, tx, profileID, p.EntityKey); err != nil {
			return err
		}
	case p.EntityType == EntityVersionEdit:
		if err := discardVersionEdit(ctx, tx, profileID, p); err != nil {
			return err
		}
	case p.EntityType == EntityVersionRelease, p.EntityType == EntityVersionArchive, p.EntityType == EntityVersionDelete:
		// Nor when a release's release, archive or delete was queued; the
		// issue edits a release queued are rows of their own.
	case p.EntityType == EntityComponentCreate:
		if err := discardDraftComponent(ctx, tx, profileID, p.EntityKey); err != nil {
			return err
		}
	case p.EntityType == EntityComponentEdit:
		if err := discardComponentEdit(ctx, tx, profileID, p); err != nil {
			return err
		}
	case p.EntityType == EntityComponentDelete:
		// Nor when a component's delete was queued.
	case p.EntityType == EntityLink:
		// A link that was never pushed: nothing on the row to revert.
	case p.EntityType == EntityWorklog, p.EntityType == EntityWorklogChange:
		// Nor a worklog: Jira holds the entries and TAM cached none of
		// them, so the journal row is the whole of it. Without this case the
		// default branch below would read the row's field as an issue column
		// and try to write the started stamp into it.
	case p.EntityType == EntityAttachment:
		// The same for a file to upload: the journal row is the whole of
		// it, and the file itself was never copied anywhere to clean up.
	case p.EntityType == EntityTransition, p.EntityType == EntitySprintMove, p.EntityType == EntityRank, p.EntityType == EntityIssueBoard:
		// A board add has no column to put back either, the way a rank has
		// none: revertMove asks holdsMove first, which is false for both,
		// so this only ever takes the journal row itself, which the delete
		// below does.
		if err := revertMove(ctx, tx, profileID, p); err != nil {
			return err
		}
	default:
		var exists int
		err := tx.QueryRowContext(ctx, `SELECT 1 FROM issue WHERE profile_id = ? AND key = ?`, profileID, p.EntityKey).Scan(&exists)
		switch {
		case errors.Is(err, sql.ErrNoRows):
			// A full sync no longer returns this issue. There is no row left
			// to revert; still drop the journal row and record the discard.
		case err != nil:
			return fmt.Errorf("check %s exists: %w", p.EntityKey, err)
		default:
			if err := writeField(ctx, tx, profileID, p.EntityKey, p.Field, p.BeforeVal); err != nil {
				return fmt.Errorf("revert %s.%s: %w", p.EntityKey, p.Field, err)
			}
		}
	}
	if err := journal.Delete(tx, profileID, []int64{p.ID}); err != nil {
		return err
	}
	return journal.Audit(tx, profileID, p.EntityType, p.EntityKey, "discard", p.Field, p.AfterVal, p.BeforeVal, "")
}

// MarkMoveCommitted clears one board row after its write landed in Jira.
// The delete is conditional on after_val still being the value that was
// pushed, which is the row's own after_val: the board's move bindings take
// no busy guard, so a card dragged again while the commit pass is mid-push
// updates that row in place, and a delete by id would throw away an intent
// Jira has never been told about. A row that was overwritten that way
// simply stays, for the next Commit to push. The commit is audited either
// way, because the push did happen.
func (r *Repository) MarkMoveCommitted(ctx context.Context, profileID string, p journal.PendingChange) error {
	return r.clearMoveRow(ctx, profileID, p, "commit", "")
}

// MarkMoveSatisfied clears one board row that Jira had already agreed with:
// the move was made on the web or by someone else, so the row is dropped
// without a push. It audits "satisfied" rather than "commit", because a
// trail reading "pushed the move to Sprint 13" for a move this app never
// sent is a trail that cannot be trusted about the moves it did send.
func (r *Repository) MarkMoveSatisfied(ctx context.Context, profileID string, p journal.PendingChange) error {
	return r.clearMoveRow(ctx, profileID, p, "satisfied", "Jira already held this value, so nothing was pushed")
}

func (r *Repository) clearMoveRow(ctx context.Context, profileID string, p journal.PendingChange, action, note string) error {
	return r.inTx(ctx, func(tx *sql.Tx) error {
		if _, err := tx.ExecContext(ctx,
			`DELETE FROM pending_change WHERE profile_id = ? AND id = ? AND after_val = ?`,
			profileID, p.ID, p.AfterVal); err != nil {
			return fmt.Errorf("clear move %d of %s: %w", p.ID, p.EntityKey, err)
		}
		return journal.Audit(tx, profileID, p.EntityType, p.EntityKey, action, p.Field, p.BeforeVal, p.AfterVal, note)
	})
}

// MarkCommitted deletes the journal rows a commit pushed and audits each.
func (r *Repository) MarkCommitted(ctx context.Context, profileID string, changes []journal.PendingChange) error {
	if len(changes) == 0 {
		return nil
	}
	return r.inTx(ctx, func(tx *sql.Tx) error {
		ids := make([]int64, 0, len(changes))
		for _, p := range changes {
			ids = append(ids, p.ID)
			if err := journal.Audit(tx, profileID, p.EntityType, p.EntityKey, "commit", p.Field, p.BeforeVal, p.AfterVal, ""); err != nil {
				return err
			}
		}
		return journal.Delete(tx, profileID, ids)
	})
}
