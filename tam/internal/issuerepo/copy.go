package issuerepo

import (
	"context"
	"fmt"
)

// CopyProfileSettings copies the named settings of one profile to another,
// for a profile started as a copy (#698). The caller names the keys because
// only the ones a user sets belong in a copy; the ones a sync fills would
// describe the wrong account or project.
func (r *Repository) CopyProfileSettings(ctx context.Context, fromID, toID string, keys ...string) error {
	for _, k := range keys {
		if _, err := r.db.ExecContext(ctx,
			`INSERT INTO profile_setting (profile_id, key, value)
			 SELECT ?, key, value FROM profile_setting WHERE profile_id = ? AND key = ?
			 ON CONFLICT(profile_id, key) DO UPDATE SET value = excluded.value`, toID, fromID, k); err != nil {
			return fmt.Errorf("copy profile setting %s: %w", k, err)
		}
	}
	return nil
}
