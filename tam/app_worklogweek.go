package main

import (
	"agile-suite/tam/internal/backend"
	"agile-suite/tam/internal/issuerepo"
	"agile-suite/tam/internal/worklogweek"
)

// WorklogWeek is what the Worklog view draws for the days fromDay to toDay
// ("2026-11-16"): the connected user's open issues, the other issues they
// logged on, and their own entries, Jira's and the journal's together.
//
// It asks Jira nothing (#689). Jira's entries are the ones the last sync or
// commit stored for worklogweek.SyncedRange, and the journal's are read live
// and laid over them, so a logged, edited or deleted entry shows at once. A
// range outside the stored days comes back with NotSynced set and nothing
// else, and the view points at Sync.
func (a *App) WorklogWeek(profileID, fromDay, toDay string) (worklogweek.View, error) {
	if err := worklogweek.CheckRange(fromDay, toDay); err != nil {
		return worklogweek.View{}, err
	}
	p, err := a.requireProfile(profileID)
	if err != nil {
		return worklogweek.View{}, err
	}
	span, ok, err := a.repo.StoredWorklogSpan(a.ctx, p.ID)
	if err != nil {
		return worklogweek.View{}, err
	}
	if !ok || !worklogweek.Covers(span.From, span.To, fromDay, toDay) {
		return worklogweek.View{Rows: []worklogweek.Row{}, Entries: []backend.LoggedWork{}, NotSynced: true}, nil
	}
	me, err := a.repo.ProfileSetting(a.ctx, p.ID, settingJiraUsername)
	if err != nil {
		return worklogweek.View{}, err
	}
	displayName, err := a.repo.ProfileSetting(a.ctx, p.ID, settingJiraDisplayName)
	if err != nil {
		return worklogweek.View{}, err
	}
	assigned, err := a.repo.ListIssuesForExport(a.ctx, p.ID, issuerepo.IssueQuery{AssigneeName: me, AssigneeDisplayName: displayName})
	if err != nil {
		return worklogweek.View{}, err
	}
	pending, err := a.repo.AllPendingWorklogs(a.ctx, p.ID)
	if err != nil {
		return worklogweek.View{}, err
	}
	lookup := func(key string) (backend.Issue, bool) {
		iss, err := a.repo.GetIssue(a.ctx, p.ID, key)
		return iss, err == nil
	}
	return worklogweek.Build(assigned, lookup, span.Entries, pending, fromDay, toDay), nil
}
