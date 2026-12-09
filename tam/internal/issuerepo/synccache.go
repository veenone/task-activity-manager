package issuerepo

import (
	"context"
	"encoding/json"
	"fmt"

	"agile-suite/tam/internal/backend"
)

// The lookups a sync stores so the views can open on the cache alone (#689).
// Each is one profile setting holding JSON, for the reasons settingProjectTypes
// gives: profile_setting is profile-keyed and already in both purge lists, and
// a value read whole and written whole needs nothing a table would add.
//
// Unlike PutProjectTypes, an empty answer is written. No starred filters and
// a project with no sub-task level are answers, and a key that was never
// written is how a reader tells "never synced" from them.
const (
	settingSubtaskTypeName = "synced_subtask_type_name"
	settingLinkTypes       = "synced_link_types"
	settingJiraFilters     = "synced_jira_filters"
	settingJiraDashboards  = "synced_jira_dashboards"
	settingWorklogSpan     = "synced_worklog_span"
)

// WorklogSpan is the reader's own entries for the days From to To, as Jira
// held them at the last sync or commit. The journal's entries are not in it:
// they are read live and laid over it, so a local edit shows at once.
type WorklogSpan struct {
	From    string               `json:"from"`
	To      string               `json:"to"`
	Entries []backend.LoggedWork `json:"entries"`
}

// putSynced writes v as the setting's JSON.
func (r *Repository) putSynced(ctx context.Context, profileID, key string, v any) error {
	encoded, err := json.Marshal(v)
	if err != nil {
		return fmt.Errorf("encode %s for %s: %w", key, profileID, err)
	}
	return r.SetProfileSetting(ctx, profileID, key, string(encoded))
}

// synced decodes the setting into out and reports whether a sync wrote it. A
// value nothing can parse reads as never written, so a bad row sends the
// reader to Sync rather than failing the view.
func (r *Repository) synced(ctx context.Context, profileID, key string, out any) (bool, error) {
	raw, err := r.ProfileSetting(ctx, profileID, key)
	if err != nil || raw == "" {
		return false, err
	}
	return json.Unmarshal([]byte(raw), out) == nil, nil
}

// PutSubtaskTypeName records what the project calls its sub-task level.
func (r *Repository) PutSubtaskTypeName(ctx context.Context, profileID, name string) error {
	return r.putSynced(ctx, profileID, settingSubtaskTypeName, name)
}

// SubtaskTypeName reads it back, "" when the project has none or no sync has
// recorded it.
func (r *Repository) SubtaskTypeName(ctx context.Context, profileID string) (string, error) {
	var name string
	_, err := r.synced(ctx, profileID, settingSubtaskTypeName, &name)
	return name, err
}

// PutLinkTypes records the instance's link types.
func (r *Repository) PutLinkTypes(ctx context.Context, profileID string, types []backend.LinkType) error {
	return r.putSynced(ctx, profileID, settingLinkTypes, nonNil(types))
}

// LinkTypes reads them back, empty when no sync has recorded any.
func (r *Repository) LinkTypes(ctx context.Context, profileID string) ([]backend.LinkType, error) {
	out := []backend.LinkType{}
	if ok, err := r.synced(ctx, profileID, settingLinkTypes, &out); err != nil || !ok {
		return []backend.LinkType{}, err
	}
	return nonNil(out), nil
}

// PutJiraFilters records the saved filters the reader can pick from.
func (r *Repository) PutJiraFilters(ctx context.Context, profileID string, filters []backend.Filter) error {
	return r.putSynced(ctx, profileID, settingJiraFilters, nonNil(filters))
}

// JiraFilters reads them back, nil when no sync has recorded any.
func (r *Repository) JiraFilters(ctx context.Context, profileID string) ([]backend.Filter, error) {
	var out []backend.Filter
	if ok, err := r.synced(ctx, profileID, settingJiraFilters, &out); err != nil || !ok {
		return nil, err
	}
	return nonNil(out), nil
}

// PutJiraDashboards records Jira's own dashboards.
func (r *Repository) PutJiraDashboards(ctx context.Context, profileID string, dashboards []backend.JiraDashboard) error {
	return r.putSynced(ctx, profileID, settingJiraDashboards, nonNil(dashboards))
}

// JiraDashboards reads them back, nil when no sync has recorded any.
func (r *Repository) JiraDashboards(ctx context.Context, profileID string) ([]backend.JiraDashboard, error) {
	var out []backend.JiraDashboard
	if ok, err := r.synced(ctx, profileID, settingJiraDashboards, &out); err != nil || !ok {
		return nil, err
	}
	return nonNil(out), nil
}

// PutWorklogSpan replaces the stored span.
func (r *Repository) PutWorklogSpan(ctx context.Context, profileID string, span WorklogSpan) error {
	span.Entries = nonNil(span.Entries)
	return r.putSynced(ctx, profileID, settingWorklogSpan, span)
}

// StoredWorklogSpan reads it back; false when no sync has stored one.
func (r *Repository) StoredWorklogSpan(ctx context.Context, profileID string) (WorklogSpan, bool, error) {
	var span WorklogSpan
	ok, err := r.synced(ctx, profileID, settingWorklogSpan, &span)
	return span, ok, err
}

// nonNil keeps an empty list a list, so it marshals to [] and not null.
func nonNil[T any](s []T) []T {
	if s == nil {
		return []T{}
	}
	return s
}
