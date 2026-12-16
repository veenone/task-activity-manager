package main

import (
	"context"
	"errors"
	"strings"
	"time"

	"agile-suite/core/profile"
	"agile-suite/tam/internal/backend"
	"agile-suite/tam/internal/worklogpage"
)

// Profile settings for where the year pages go. Blank means the reports
// destination the sprint reports use.
const (
	settingWorklogSpace = "worklog_space_key"
	settingWorklogRoot  = "worklog_root_page_id"
)

// worklogDestination is the space and parent the year pages go under. A
// worklog space puts them at its top unless a root is set; a root alone keeps
// the reports space. Confluence page ids are numbers, so a root with anything
// else is refused before any call is made.
func worklogDestination(cfg profile.ConfluenceConfig, space, root string) (string, string, error) {
	space, root = strings.TrimSpace(space), strings.TrimSpace(root)
	if root != "" && strings.Trim(root, "0123456789") != "" {
		return "", "", errors.New("the worklog root page id has to be a number")
	}
	reports, reportsRoot := reportDestination(cfg, "")
	if space == "" {
		space = reports
		if root == "" {
			root = reportsRoot
		}
	}
	return space, root, nil
}

// profileWorklogDestination is worklogDestination with the profile's own
// settings. The user's pages and the team's are both found through it.
func (a *App) profileWorklogDestination(profileID string, cfg profile.ConfluenceConfig) (string, string, error) {
	space, err := a.repo.ProfileSetting(a.ctx, profileID, settingWorklogSpace)
	if err != nil {
		return "", "", err
	}
	root, err := a.repo.ProfileSetting(a.ctx, profileID, settingWorklogRoot)
	if err != nil {
		return "", "", err
	}
	return worklogDestination(cfg, space, root)
}

// worklogBackend puts the Confluence worklog store behind the worklog calls of
// b. A profile without Confluence keeps b as it is, and Jira's refusal is shown
// as it always was. The pages go where worklogDestination says.
//
// It is built per call rather than cached with the backend: the store reads the
// Jira username on each use, and the credential read for Confluence is the
// cost the backend cache exists to avoid. Worklog calls are user actions, so
// that read is not on a hot path.
func (a *App) worklogBackend(p profile.Profile, b backend.IssueBackend) (backend.IssueBackend, error) {
	cfg, pages, err := a.confluencePages(p)
	if err != nil {
		return b, nil
	}
	space, parent, err := a.profileWorklogDestination(p.ID, cfg)
	if err != nil {
		return nil, err
	}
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
	}, nil
}

// tallyYearsBack is how far back TallyWorklogPages looks: the start of last
// year. shortcut: a feature left off for longer leaves older page entries
// untallied; widen this, or take the range from the view, if that happens.
const tallyYearsBack = 1

// TallyWorklogPages brings Jira level with the user's Confluence worklog
// pages after Jira's worklog feature is turned back on (#773): each approved
// page entry Jira does not hold is added to Jira, and the result counts both
// sides. With none approved it writes nothing and lists what is missing. It reads from the start of last year to today. The stored week is
// not refreshed here; a sync reads the added entries back.
func (a *App) TallyWorklogPages(profileID string, approved []backend.LoggedWork) (worklogpage.Tally, error) {
	p, b, err := a.backendForProfile(profileID)
	if err != nil {
		return worklogpage.Tally{}, err
	}
	wb, ok := b.(worklogpage.Backend)
	if !ok {
		return worklogpage.Tally{}, errors.New("Confluence is not set up for this profile, so there are no worklog pages to tally")
	}
	me, err := a.repo.ProfileSetting(a.ctx, p.ID, settingJiraUsername)
	if err != nil {
		return worklogpage.Tally{}, err
	}
	now := time.Now()
	from := time.Date(now.Year()-tallyYearsBack, 1, 1, 0, 0, 0, 0, now.Location())
	return wb.Tally(a.ctx, me, from.Format(backend.DayLayout), now.Format(backend.DayLayout), approved)
}
