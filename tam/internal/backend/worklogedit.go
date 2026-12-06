package backend

import (
	"context"
	"time"
)

// WorklogEditBackend changes entries Jira already holds. It is its own
// optional interface, as WorklogBackend is.
type WorklogEditBackend interface {
	UpdateWorklog(ctx context.Context, key, id string, d WorklogDraft) error
	DeleteWorklog(ctx context.Context, key, id string) error
}

// EditedStarted is the started stamp of an edited entry. A start left blank,
// or on the minute the entry already reads, keeps the stamp as it is, with its
// seconds and offset; another one is read as ParseWorkStarted reads it.
func EditedStarted(old, typed string, now time.Time) (string, error) {
	if typed == "" || (len(old) >= len(startedInputLayout) && typed == old[:len(startedInputLayout)]) {
		return old, nil
	}
	at, err := ParseWorkStarted(typed, now)
	if err != nil {
		return "", err
	}
	return at.Format(startedLayout), nil
}

// MergeWorklogs lays the journal's entries over Jira's: a pending change takes
// the place of the entry it changes, and everything else pending follows.
func MergeWorklogs(remote, pending []Worklog) []Worklog {
	changed := map[string]Worklog{}
	for _, p := range pending {
		if p.ID != "" {
			changed[p.ID] = p
		}
	}
	out := []Worklog{}
	for _, r := range remote {
		if c, ok := changed[r.ID]; ok {
			r = c
			delete(changed, r.ID)
		}
		out = append(out, r)
	}
	for _, p := range pending {
		if _, unplaced := changed[p.ID]; p.ID == "" || unplaced {
			out = append(out, p)
		}
	}
	return out
}
