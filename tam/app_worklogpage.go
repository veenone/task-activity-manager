package main

import (
	"context"

	"agile-suite/core/profile"
	"agile-suite/tam/internal/backend"
	"agile-suite/tam/internal/worklogpage"
)

// worklogBackend puts the Confluence worklog store behind the worklog calls of
// b. A profile without Confluence keeps b as it is, and Jira's refusal is shown
// as it always was.
//
// It is built per call rather than cached with the backend: the store reads the
// Jira username on each use, and the credential read for Confluence is the
// cost the backend cache exists to avoid. Worklog calls are user actions, so
// that read is not on a hot path.
func (a *App) worklogBackend(p profile.Profile, b backend.IssueBackend) backend.IssueBackend {
	cfg, pages, err := a.confluencePages(p)
	if err != nil {
		return b
	}
	space, parent := reportDestination(cfg, "")
	return worklogpage.Backend{
		IssueBackend: b,
		Store: worklogpage.Store{
			Pages:     pages,
			Space:     space,
			Parent:    parent,
			UserKey:   settingJiraUsername,
			Settings:  a.repo,
			ProfileID: p.ID,
			Summaries: func(ctx context.Context, key string) string {
				iss, err := a.repo.GetIssue(ctx, p.ID, key)
				if err != nil {
					return ""
				}
				return iss.Summary
			},
		},
		Local: func(ctx context.Context) ([]backend.LoggedWork, error) {
			span, ok, err := a.repo.StoredWorklogSpan(ctx, p.ID)
			if err != nil || !ok {
				return nil, err
			}
			return span.Entries, nil
		},
	}
}
