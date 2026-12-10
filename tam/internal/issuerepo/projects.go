package issuerepo

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"regexp"
	"strings"
)

// settingExtraProjects is where a profile's extra Jira projects live: a JSON
// array of keys beside the profile's own project key. The shared profiles
// table is XTM's and PIE's too, so the extra keys are TAM's own state. They
// are a profile setting for the reason settingProjectTypes is: profile-keyed,
// read whole, and already swept by both PurgeProfile implementations.
const settingExtraProjects = "extra_projects"

// SettingExtraProjects is the key a copy of a profile carries over.
const SettingExtraProjects = settingExtraProjects

var projectKeyPattern = regexp.MustCompile(`^[A-Za-z][A-Za-z0-9_]*$`)

// cleanProjectKeys upper-cases, trims and deduplicates keys and drops the
// main one. A key that cannot be a Jira project key is an error, so nothing
// that could alter the sync's JQL is ever stored.
func cleanProjectKeys(main string, keys []string) ([]string, error) {
	out := []string{}
	seen := map[string]bool{strings.ToUpper(strings.TrimSpace(main)): true}
	for _, k := range keys {
		k = strings.TrimSpace(k)
		if k == "" {
			continue
		}
		if !projectKeyPattern.MatchString(k) {
			return nil, fmt.Errorf("%q is not a Jira project key", k)
		}
		k = strings.ToUpper(k)
		if !seen[k] {
			seen[k] = true
			out = append(out, k)
		}
	}
	return out, nil
}

// ExtraProjects reads the profile's extra project keys, none for a profile
// that has never had any. A stored value nothing can parse reads as none.
func (r *Repository) ExtraProjects(ctx context.Context, profileID string) ([]string, error) {
	raw, err := r.ProfileSetting(ctx, profileID, settingExtraProjects)
	if err != nil {
		return nil, err
	}
	out := []string{}
	if raw == "" {
		return out, nil
	}
	if err := json.Unmarshal([]byte(raw), &out); err != nil || out == nil {
		return []string{}, nil
	}
	return out, nil
}

// ProjectKeys is every project the profile covers: its own key first, then
// the extras.
func (r *Repository) ProjectKeys(ctx context.Context, profileID, main string) ([]string, error) {
	extras, err := r.ExtraProjects(ctx, profileID)
	if err != nil {
		return nil, err
	}
	return append([]string{main}, extras...), nil
}

// SetExtraProjects stores the cleaned list and answers with it and with the
// keys it no longer holds, which the caller purges (PurgeProject, and the
// board repository's own). Nothing is stored when a key is refused.
func (r *Repository) SetExtraProjects(ctx context.Context, profileID, main string, keys []string) (kept, removed []string, err error) {
	kept, err = cleanProjectKeys(main, keys)
	if err != nil {
		return nil, nil, err
	}
	before, err := r.ExtraProjects(ctx, profileID)
	if err != nil {
		return nil, nil, err
	}
	encoded, err := json.Marshal(kept)
	if err != nil {
		return nil, nil, fmt.Errorf("encode the extra projects of %s: %w", profileID, err)
	}
	if err := r.SetProfileSetting(ctx, profileID, settingExtraProjects, string(encoded)); err != nil {
		return nil, nil, err
	}
	now := map[string]bool{}
	for _, k := range kept {
		now[k] = true
	}
	removed = []string{}
	for _, k := range before {
		if !now[k] {
			removed = append(removed, k)
		}
	}
	return kept, removed, nil
}

// PurgeProject drops what the cache holds for one project of the profile:
// its synced issues and their links, releases, components, edit screens, and
// the permissions, issue types and issue count recorded for it. An issue with
// a pending change and every draft stay, since they are the user's unsent
// work; the board rows are boardrepo's.
func (r *Repository) PurgeProject(ctx context.Context, profileID, project string) error {
	tx, err := r.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()

	synced := `SELECT key FROM issue WHERE profile_id = ? AND project = ? COLLATE NOCASE AND key NOT LIKE ?
		AND key NOT IN (SELECT entity_key FROM pending_change WHERE profile_id = ?)`
	draft := DraftPrefix + "%"
	if _, err := tx.ExecContext(ctx, `DELETE FROM issue_link WHERE profile_id = ? AND from_key IN (`+synced+`)`,
		profileID, profileID, project, draft, profileID); err != nil {
		return fmt.Errorf("purge the links of %s: %w", project, err)
	}
	if _, err := tx.ExecContext(ctx, `DELETE FROM issue WHERE profile_id = ? AND key IN (`+synced+`)`,
		profileID, profileID, project, draft, profileID); err != nil {
		return fmt.Errorf("purge the issues of %s: %w", project, err)
	}
	for _, table := range []string{"project_version", "project_component"} {
		if _, err := tx.ExecContext(ctx, `DELETE FROM `+table+` WHERE profile_id = ? AND project = ? COLLATE NOCASE AND draft = 0`, profileID, project); err != nil {
			return fmt.Errorf("purge %s of %s: %w", table, project, err)
		}
	}
	if _, err := tx.ExecContext(ctx, `DELETE FROM edit_screen WHERE profile_id = ? AND project = ? COLLATE NOCASE`, profileID, project); err != nil {
		return fmt.Errorf("purge the edit screens of %s: %w", project, err)
	}
	if _, err := tx.ExecContext(ctx, `DELETE FROM profile_setting WHERE profile_id = ? AND key = ?`, profileID, typesKey(project)); err != nil {
		return fmt.Errorf("purge the issue types of %s: %w", project, err)
	}
	if err := tx.Commit(); err != nil {
		return err
	}
	if err := r.dropPermissions(ctx, profileID, project); err != nil {
		return err
	}
	return r.dropProjectTotal(ctx, profileID, project)
}

// VersionProject and ComponentProject say which project a cached release or
// component belongs to, "" for an id nothing caches, so a write can be gated
// on that project's permissions and not the profile's main one.
func (r *Repository) VersionProject(ctx context.Context, profileID string, id int) (string, error) {
	return r.catalogProject(ctx, "project_version", profileID, id)
}

func (r *Repository) ComponentProject(ctx context.Context, profileID string, id int) (string, error) {
	return r.catalogProject(ctx, "project_component", profileID, id)
}

func (r *Repository) catalogProject(ctx context.Context, table, profileID string, id int) (string, error) {
	var project string
	err := r.db.QueryRowContext(ctx, `SELECT project FROM `+table+` WHERE profile_id = ? AND id = ?`, profileID, id).Scan(&project)
	if errors.Is(err, sql.ErrNoRows) {
		return "", nil
	}
	if err != nil {
		return "", fmt.Errorf("read the project of %s %d: %w", table, id, err)
	}
	return project, nil
}

// CatalogProject is the one project the releases or components ids belong
// to, or fallback when there are none (clearing a field names no project). Ids
// of two projects are refused: an issue takes one project's catalog.
func (r *Repository) CatalogProject(ctx context.Context, profileID, field string, ids []int, fallback string) (string, error) {
	table := "project_version"
	if field == "components" {
		table = "project_component"
	}
	project := ""
	for _, id := range ids {
		p, err := r.catalogProject(ctx, table, profileID, id)
		if err != nil {
			return "", err
		}
		if p == "" {
			continue
		}
		if project != "" && !strings.EqualFold(project, p) {
			return "", fmt.Errorf("choose %s from one project: %s and %s were both picked", field, project, p)
		}
		project = p
	}
	if project == "" {
		return fallback, nil
	}
	return project, nil
}
