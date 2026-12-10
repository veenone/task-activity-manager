package issuerepo

import (
	"context"
	"encoding/json"
	"fmt"
	"strings"

	"agile-suite/tam/internal/backend"
)

// settingProjectTypes is where the sync leaves the issue types the profile's
// project actually offers, each under the project's own name for it and
// carrying the logical type TAM maps it onto.
//
// It is a profile setting rather than a table of its own. profile_setting is
// already profile-keyed, already swept by both PurgeProfile implementations,
// and already the home of the other per-profile facts a sync discovers (the
// connected username, whether the instance serves boards at all). One list
// per profile, read whole and written whole, needs nothing a table would
// give it, and the schema contract's purge lists already cover it, so this
// adds no migration and no new name to keep in step.
//
// The dialog reads it and nothing else: a local-first app must not send the
// user to Jira when they press New, and the instance behind issue #65
// answers the per-type create-metadata endpoint with an error anyway
// (issue #51).
//
// One list per project: a profile that covers several projects has a type list
// for each, under "project_types:KEY". A profile that never had extras and
// synced before this keeps its list under the bare key, which is read until
// the next sync writes the project's own.
const settingProjectTypes = "project_types"

// typesKey is the setting one project's types are stored under.
func typesKey(project string) string { return settingProjectTypes + ":" + strings.ToUpper(project) }

// PutProjectTypes records the project's issue types for the profile. An
// empty list is not written: nothing known and a project with no types are
// different things, and the caller falls back to TAM's own list for the
// first.
func (r *Repository) PutProjectTypes(ctx context.Context, profileID, project string, types []backend.IssueType) error {
	if len(types) == 0 {
		return nil
	}
	encoded, err := json.Marshal(types)
	if err != nil {
		return fmt.Errorf("encode the issue types of %s: %w", profileID, err)
	}
	return r.SetProfileSetting(ctx, profileID, typesKey(project), string(encoded))
}

// ProjectTypes reads back what PutProjectTypes stored, empty when no sync
// has recorded any. A stored value nothing can parse is read as none, so a
// bad row costs the caller its fallback and never the dialog.
func (r *Repository) ProjectTypes(ctx context.Context, profileID, project string) ([]backend.IssueType, error) {
	raw, err := r.ProfileSetting(ctx, profileID, typesKey(project))
	if err != nil {
		return nil, err
	}
	if raw == "" {
		extras, err := r.ExtraProjects(ctx, profileID)
		if err != nil {
			return nil, err
		}
		if len(extras) == 0 {
			if raw, err = r.ProfileSetting(ctx, profileID, settingProjectTypes); err != nil {
				return nil, err
			}
		}
	}
	out := []backend.IssueType{}
	if raw == "" {
		return out, nil
	}
	if err := json.Unmarshal([]byte(raw), &out); err != nil {
		return []backend.IssueType{}, nil
	}
	return out, nil
}
