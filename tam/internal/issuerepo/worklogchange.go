package issuerepo

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"strings"
	"time"

	"agile-suite/core/journal"
	"agile-suite/tam/internal/backend"
)

// EntityWorklogChange is the journal entity type of a change to an entry Jira
// holds. The row's field is Jira's worklog id, so one entry has one pending
// change. before_val is the entry as it was read, which Commit compares Jira's
// against; after_val is the WorklogDraft to write, or "" to delete the entry.
const EntityWorklogChange = "worklog_change"

// EditPendingWorklog rewrites an entry that has not been committed yet, in the
// row it already has, which may move it to another issue or start.
func (r *Repository) EditPendingWorklog(ctx context.Context, profileID string, id int64, key, timeSpent, comment, started string, now time.Time) error {
	seconds, err := backend.ParseWorkSeconds(timeSpent)
	if err != nil {
		return err
	}
	return r.inTx(ctx, func(tx *sql.Tx) error {
		p, err := journal.Get(tx, profileID, id)
		if err != nil {
			return err
		}
		if p.EntityType != EntityWorklog {
			return errors.New("that pending change is not a worklog entry")
		}
		var d backend.WorklogDraft
		if err := json.Unmarshal([]byte(p.AfterVal), &d); err != nil {
			return fmt.Errorf("decode pending worklog %d: %w", id, err)
		}
		if d.Started, err = backend.EditedStarted(d.Started, started, now); err != nil {
			return err
		}
		d.TimeSpent, d.Comment, d.Seconds = strings.TrimSpace(timeSpent), strings.TrimSpace(comment), seconds
		var exists int
		if err := tx.QueryRowContext(ctx, `SELECT 1 FROM issue WHERE profile_id = ? AND key = ?`, profileID, key).Scan(&exists); errors.Is(err, sql.ErrNoRows) {
			return ErrNotFound
		} else if err != nil {
			return fmt.Errorf("check %s exists: %w", key, err)
		}
		var other int64
		err = tx.QueryRowContext(ctx, `SELECT id FROM pending_change WHERE profile_id = ? AND entity_type = ? AND entity_key = ? AND field = ? AND id <> ?`,
			profileID, EntityWorklog, key, d.Started, id).Scan(&other)
		if err == nil {
			return fmt.Errorf("another pending entry on %s already starts then. Pick another time", key)
		} else if !errors.Is(err, sql.ErrNoRows) {
			return fmt.Errorf("check the start is free: %w", err)
		}
		encoded, err := json.Marshal(d)
		if err != nil {
			return fmt.Errorf("encode worklog: %w", err)
		}
		if _, err := tx.ExecContext(ctx, `UPDATE pending_change SET entity_key = ?, field = ?, after_val = ? WHERE profile_id = ? AND id = ?`,
			key, d.Started, string(encoded), profileID, id); err != nil {
			return fmt.Errorf("edit pending worklog %d: %w", id, err)
		}
		return journal.Audit(tx, profileID, EntityWorklog, key, "worklog", d.Started, p.AfterVal, d.TimeSpent, d.Comment)
	})
}

// ChangeWorklog journals an edit of an entry Jira holds. was is the entry as
// the reader saw it, pending change and all. Editing it back to what was first
// read drops the row.
func (r *Repository) ChangeWorklog(ctx context.Context, profileID, key string, was backend.Worklog, timeSpent, comment, started string, now time.Time) error {
	seconds, err := backend.ParseWorkSeconds(timeSpent)
	if err != nil {
		return err
	}
	d := backend.WorklogDraft{TimeSpent: strings.TrimSpace(timeSpent), Comment: strings.TrimSpace(comment), Seconds: seconds}
	if d.Started, err = backend.EditedStarted(was.Started, started, now); err != nil {
		return err
	}
	// An untouched duration keeps Jira's seconds: "1d" is as long as the
	// instance says, which may not be what ParseWorkSeconds assumes.
	if d.TimeSpent == was.TimeSpent {
		d.Seconds = was.Seconds
	}
	return r.putWorklogChange(ctx, profileID, key, was, &d)
}

// DeleteWorklog journals the removal of an entry Jira holds.
func (r *Repository) DeleteWorklog(ctx context.Context, profileID, key string, was backend.Worklog) error {
	return r.putWorklogChange(ctx, profileID, key, was, nil)
}

// putWorklogChange writes the entry's one change row; a nil draft deletes.
func (r *Repository) putWorklogChange(ctx context.Context, profileID, key string, was backend.Worklog, d *backend.WorklogDraft) error {
	if key == "" || was.ID == "" || was.Started == "" {
		return errors.New("the worklog entry to change is not named")
	}
	was.Pending, was.PendingID, was.Deleted = false, 0, false
	before, err := json.Marshal(was)
	if err != nil {
		return fmt.Errorf("encode worklog: %w", err)
	}
	after, said := "", "delete"
	if d != nil {
		encoded, err := json.Marshal(d)
		if err != nil {
			return fmt.Errorf("encode worklog: %w", err)
		}
		after, said = string(encoded), d.TimeSpent
	}
	return r.inTx(ctx, func(tx *sql.Tx) error {
		if err := journal.Put(tx, profileID, EntityWorklogChange, key, was.ID, string(before), after, ""); err != nil {
			return err
		}
		if d != nil {
			var id int64
			var first string
			if err := tx.QueryRowContext(ctx, `SELECT id, before_val FROM pending_change WHERE profile_id = ? AND entity_type = ? AND entity_key = ? AND field = ?`,
				profileID, EntityWorklogChange, key, was.ID).Scan(&id, &first); err != nil {
				return fmt.Errorf("read the pending change: %w", err)
			}
			var base backend.Worklog
			if err := json.Unmarshal([]byte(first), &base); err != nil {
				return fmt.Errorf("decode pending worklog %d: %w", id, err)
			}
			if d.Started == base.Started && d.TimeSpent == base.TimeSpent && d.Comment == base.Comment {
				if err := journal.Delete(tx, profileID, []int64{id}); err != nil {
					return err
				}
			}
		}
		return journal.Audit(tx, profileID, EntityWorklogChange, key, "worklog", was.ID, was.TimeSpent, said, "")
	})
}
