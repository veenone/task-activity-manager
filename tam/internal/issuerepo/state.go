package issuerepo

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"strconv"
)

// SyncState is what the status bar and the sync engine need to know about a
// profile: when it last synced (RFC3339, empty when never), when it last did
// a full sync, the last error, how many issues are cached, and how many the
// project holds.
type SyncState struct {
	LastSynced string `json:"lastSynced"`
	LastFull   string `json:"lastFull"`
	LastError  string `json:"lastError"`
	IssueCount int    `json:"issueCount"`
	// ProjectTotal is what the project held when the last sync counted it,
	// zero when no sync has. IssueCount below it is a cache narrowed by the
	// profile's scope JQL or by types the backend holds back, and saying so
	// is what keeps a narrowed cache from reading as a small project (#68).
	ProjectTotal int `json:"projectTotal"`
	// ProjectTotals is the same count for each project of the profile.
	ProjectTotals map[string]int `json:"projectTotals"`
}

// settingProjectTotal is where an older sync left the project's issue count,
// and settingProjectTotals where the sync leaves one count per project. They
// are profile settings rather than sync_state columns because they are
// bookkeeping for the status bar, not state the engine reads back.
const (
	settingProjectTotal  = "project_total"
	settingProjectTotals = "project_totals"
)

// SetProjectTotal records how many issues one project holds, beside the
// counts of the profile's other projects.
func (r *Repository) SetProjectTotal(ctx context.Context, profileID, project string, n int) error {
	totals := r.projectTotals(ctx, profileID)
	totals[project] = n
	return r.putProjectTotals(ctx, profileID, totals)
}

func (r *Repository) dropProjectTotal(ctx context.Context, profileID, project string) error {
	totals := r.projectTotals(ctx, profileID)
	if _, ok := totals[project]; !ok {
		return nil
	}
	delete(totals, project)
	return r.putProjectTotals(ctx, profileID, totals)
}

func (r *Repository) putProjectTotals(ctx context.Context, profileID string, totals map[string]int) error {
	encoded, err := json.Marshal(totals)
	if err != nil {
		return fmt.Errorf("encode the issue counts of %s: %w", profileID, err)
	}
	return r.SetProfileSetting(ctx, profileID, settingProjectTotals, string(encoded))
}

// projectTotals reads the per-project counts. A value nothing can parse reads
// as none, the same as a profile no sync has counted.
func (r *Repository) projectTotals(ctx context.Context, profileID string) map[string]int {
	totals := map[string]int{}
	raw, _ := r.ProfileSetting(ctx, profileID, settingProjectTotals)
	if raw != "" && json.Unmarshal([]byte(raw), &totals) != nil || totals == nil {
		return map[string]int{}
	}
	return totals
}

// SyncState reads the profile's state; a profile that never synced returns
// the zero value with the issue count filled in.
func (r *Repository) SyncState(ctx context.Context, profileID string) (SyncState, error) {
	var s SyncState
	err := r.db.QueryRowContext(ctx,
		`SELECT last_synced, last_full, last_error FROM sync_state WHERE profile_id = ?`, profileID,
	).Scan(&s.LastSynced, &s.LastFull, &s.LastError)
	if err != nil && !errors.Is(err, sql.ErrNoRows) {
		return SyncState{}, fmt.Errorf("sync state: %w", err)
	}
	n, err := r.CountIssues(ctx, profileID)
	if err != nil {
		return SyncState{}, err
	}
	s.IssueCount = n
	// An unset or unreadable value leaves the total at zero, which is what
	// "no sync has counted the project" means and what the status bar shows
	// the cached count alone for. The read failure is dropped on purpose:
	// every caller of this wants the timestamps and the count, and a number
	// for the status bar is not worth failing a sync over.
	s.ProjectTotals = r.projectTotals(ctx, profileID)
	for _, n := range s.ProjectTotals {
		s.ProjectTotal += n
	}
	if len(s.ProjectTotals) == 0 {
		raw, _ := r.ProfileSetting(ctx, profileID, settingProjectTotal)
		s.ProjectTotal, _ = strconv.Atoi(raw)
	}
	return s, nil
}

// SetSyncState writes the three timestamps and the error; IssueCount is
// derived and ignored on write.
func (r *Repository) SetSyncState(ctx context.Context, profileID string, s SyncState) error {
	_, err := r.db.ExecContext(ctx,
		`INSERT INTO sync_state (profile_id, last_synced, last_full, last_error) VALUES (?, ?, ?, ?)
		 ON CONFLICT(profile_id) DO UPDATE SET last_synced = excluded.last_synced, last_full = excluded.last_full, last_error = excluded.last_error`,
		profileID, s.LastSynced, s.LastFull, s.LastError)
	if err != nil {
		return fmt.Errorf("set sync state: %w", err)
	}
	return nil
}

// ProfileSetting returns the value stored for key under the profile, or ""
// when unset.
func (r *Repository) ProfileSetting(ctx context.Context, profileID, key string) (string, error) {
	var v string
	err := r.db.QueryRowContext(ctx,
		`SELECT value FROM profile_setting WHERE profile_id = ? AND key = ?`, profileID, key).Scan(&v)
	if errors.Is(err, sql.ErrNoRows) {
		return "", nil
	}
	if err != nil {
		return "", fmt.Errorf("profile setting %s: %w", key, err)
	}
	return v, nil
}

// SetProfileSetting stores value for key under the profile.
func (r *Repository) SetProfileSetting(ctx context.Context, profileID, key, value string) error {
	_, err := r.db.ExecContext(ctx,
		`INSERT INTO profile_setting (profile_id, key, value) VALUES (?, ?, ?)
		 ON CONFLICT(profile_id, key) DO UPDATE SET value = excluded.value`, profileID, key, value)
	if err != nil {
		return fmt.Errorf("set profile setting %s: %w", key, err)
	}
	return nil
}

// ResetSyncCursor clears last_synced so the next sync pulls everything
// again. last_full and last_error are left alone.
func (r *Repository) ResetSyncCursor(ctx context.Context, profileID string) error {
	_, err := r.db.ExecContext(ctx,
		`INSERT INTO sync_state (profile_id, last_synced, last_full, last_error) VALUES (?, '', '', '')
		 ON CONFLICT(profile_id) DO UPDATE SET last_synced = ''`, profileID)
	if err != nil {
		return fmt.Errorf("reset sync cursor: %w", err)
	}
	return nil
}

// PurgeProfile drops everything the local store holds for a profile: its
// links, issues, sync state, settings, cached people, the edit screens its
// instance reported, the dashboards pinned under it, and the project's
// releases and components. The profile row itself lives in
// the shared database, so deleting it there leaves these rows orphaned
// until this runs.
func (r *Repository) PurgeProfile(ctx context.Context, profileID string) error {
	tx, err := r.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()

	for _, table := range []string{"issue_link", "issue", "sync_state", "profile_setting", "jira_user", "edit_screen", "dashboard", "project_version", "project_component"} {
		if _, err := tx.ExecContext(ctx, `DELETE FROM `+table+` WHERE profile_id = ?`, profileID); err != nil {
			return fmt.Errorf("purge %s for %s: %w", table, profileID, err)
		}
	}
	return tx.Commit()
}
