package worklogpage

import (
	"context"
	"errors"
	"fmt"

	"agile-suite/tam/internal/backend"
)

// Backend is the profile's backend with the page store behind the worklog
// calls. Everything else is the wrapped backend's, unchanged.
//
// Reads ask Jira first and fall back to the page only when Jira answers
// backend.ErrWorklogsDisabled, so a sync stores the page's entries exactly as
// it stores Jira's. Writes go to the page for as long as the last read was
// refused; see Store.PageMode.
type Backend struct {
	backend.IssueBackend
	Store Store
	// Local is what the ledger holds for the synced range. When Jira refuses
	// the read, those entries are carried to the pages before the page is read,
	// so the sync that follows does not replace them with less.
	Local func(ctx context.Context) ([]backend.LoggedWork, error)
}

var (
	_ backend.OwnWorklogBackend = Backend{}
	_ backend.WorklogBackend    = Backend{}
)

// WorklogsBy is the user's entries on the days, from Jira or, when Jira has
// the feature off, from the user's year pages.
func (b Backend) WorklogsBy(ctx context.Context, author, fromDay, toDay string) ([]backend.LoggedWork, error) {
	own, ok := b.IssueBackend.(backend.OwnWorklogBackend)
	if !ok {
		return nil, errors.New("this connection cannot read worklogs")
	}
	got, err := own.WorklogsBy(ctx, author, fromDay, toDay)
	switch {
	case errors.Is(err, backend.ErrWorklogsDisabled):
		if err := b.Store.SetPageMode(ctx, true); err != nil {
			return nil, err
		}
		if b.Local != nil {
			synced, err := b.Local(ctx)
			if err != nil {
				return nil, err
			}
			if err := b.Store.Carry(ctx, synced); err != nil {
				return nil, fmt.Errorf("keep your synced worklogs on Confluence before they are replaced: %w", err)
			}
		}
		return b.Store.WorklogsBy(ctx, fromDay, toDay)
	case err == nil:
		if err := b.Store.SetPageMode(ctx, false); err != nil {
			return nil, err
		}
	}
	return got, err
}

// Worklogs is every entry Jira holds for the issue. The page has no issues to
// answer for, so this is never redirected.
func (b Backend) Worklogs(ctx context.Context, key string) ([]backend.Worklog, error) {
	w, ok := b.IssueBackend.(backend.WorklogBackend)
	if !ok {
		return nil, errors.New("this connection cannot read worklogs")
	}
	return w.Worklogs(ctx, key)
}

// AddWorklog logs the draft on the page while the feature is off, and in Jira
// otherwise.
func (b Backend) AddWorklog(ctx context.Context, key string, d backend.WorklogDraft) error {
	onPages, err := b.Store.PageMode(ctx)
	if err != nil {
		return err
	}
	if onPages {
		return b.Store.Add(ctx, key, d)
	}
	w, ok := b.IssueBackend.(backend.WorklogBackend)
	if !ok {
		return errors.New("this connection cannot log work")
	}
	return w.AddWorklog(ctx, key, d)
}
