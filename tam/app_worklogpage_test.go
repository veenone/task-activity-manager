package main

import (
	"context"
	"errors"
	"testing"
	"time"

	"agile-suite/core/profile"
	"agile-suite/tam/internal/backend"
	"agile-suite/tam/internal/issuerepo"
	"agile-suite/tam/internal/syncer"
	"agile-suite/tam/internal/worklogweek"
)

// offJira is a Jira whose worklog feature is off: the read is refused the way
// the admin's instance refuses it, and any write that gets through is counted.
type offJira struct {
	backend.IssueBackend
	adds int
}

func (o *offJira) WorklogsBy(context.Context, string, string, string) ([]backend.LoggedWork, error) {
	return nil, backend.ErrWorklogsDisabled
}

func (o *offJira) Worklogs(context.Context, string) ([]backend.Worklog, error) {
	return nil, nil
}

func (o *offJira) AddWorklog(context.Context, string, backend.WorklogDraft) error {
	o.adds++
	return errors.New("the worklog feature is off")
}

// TestAWorklogLoggedWhileJiraIsOffShowsInTheWeekAfterASync drives the wiring
// the app uses: the backend from backendForProfile, a write as Commit makes it,
// then the sync and the view.
func TestAWorklogLoggedWhileJiraIsOffShowsInTheWeekAfterASync(t *testing.T) {
	ctx := context.Background()
	a, p := newTestAppWithRituals(t)
	if err := a.profiles.SetConfluenceConfig(p.ID, profile.ConfluenceConfig{BaseURL: "demo", SpaceKey: "DEMO", RootPageID: "demo-root"}); err != nil {
		t.Fatal(err)
	}
	if err := a.repo.SetProfileSetting(ctx, p.ID, settingJiraUsername, "demo"); err != nil {
		t.Fatal(err)
	}
	jira := &offJira{}
	a.backends[p.ID] = jira

	_, b, err := a.backendForProfile(p.ID)
	if err != nil {
		t.Fatalf("backendForProfile: %v", err)
	}
	from, to := worklogweek.SyncedRange(time.Now())
	// A sync comes first, as it does in the app: its refused read is what puts
	// the next write on the page.
	if err := syncer.New(b, a.repo).SyncWorklogs(ctx, p.ID); err != nil {
		t.Fatalf("first SyncWorklogs: %v", err)
	}
	draft := backend.WorklogDraft{Started: to + "T09:00:00.000+0000", TimeSpent: "1h", Seconds: 3600, Comment: "pairing"}
	if err := b.(backend.WorklogBackend).AddWorklog(ctx, "PLAT-1", draft); err != nil {
		t.Fatalf("AddWorklog: %v", err)
	}
	if jira.adds != 0 {
		t.Fatalf("Jira was asked to add %d worklogs while its feature is off", jira.adds)
	}
	if err := syncer.New(b, a.repo).SyncWorklogs(ctx, p.ID); err != nil {
		t.Fatalf("SyncWorklogs: %v", err)
	}
	view, err := a.WorklogWeek(p.ID, from, to)
	if err != nil {
		t.Fatalf("WorklogWeek: %v", err)
	}
	if view.WorklogsDisabled || view.NotSynced {
		t.Fatalf("view disabled=%v notSynced=%v, want neither", view.WorklogsDisabled, view.NotSynced)
	}
	if len(view.Entries) != 1 || view.Entries[0].Key != "PLAT-1" || view.Entries[0].Log.Comment != "pairing" {
		t.Fatalf("view entries = %+v, want the PLAT-1 entry", view.Entries)
	}
}

// TestSyncedEntriesSurviveTheAdminTurningWorklogsOff is the case from #749: the
// ledger already holds the user's entries, Jira's feature goes off, and the next
// sync must not replace them with what the page holds.
func TestSyncedEntriesSurviveTheAdminTurningWorklogsOff(t *testing.T) {
	ctx := context.Background()
	a, p := newTestAppWithRituals(t)
	if err := a.profiles.SetConfluenceConfig(p.ID, profile.ConfluenceConfig{BaseURL: "demo", SpaceKey: "DEMO", RootPageID: "demo-root"}); err != nil {
		t.Fatal(err)
	}
	if err := a.repo.SetProfileSetting(ctx, p.ID, settingJiraUsername, "demo"); err != nil {
		t.Fatal(err)
	}
	from, to := worklogweek.SyncedRange(time.Now())
	synced := issuerepo.WorklogSpan{From: from, To: to, Entries: []backend.LoggedWork{{
		Key: "PLAT-1", Log: backend.Worklog{ID: "10001", Author: "demo", AuthorName: "demo", Started: to + "T09:00:00.000+0000", TimeSpent: "2h", Seconds: 7200, Comment: "before the switch"},
	}}}
	if err := a.repo.PutWorklogSpan(ctx, p.ID, synced); err != nil {
		t.Fatal(err)
	}
	a.backends[p.ID] = &offJira{}
	_, b, err := a.backendForProfile(p.ID)
	if err != nil {
		t.Fatalf("backendForProfile: %v", err)
	}
	if err := syncer.New(b, a.repo).SyncWorklogs(ctx, p.ID); err != nil {
		t.Fatalf("SyncWorklogs: %v", err)
	}
	view, err := a.WorklogWeek(p.ID, from, to)
	if err != nil {
		t.Fatalf("WorklogWeek: %v", err)
	}
	if len(view.Entries) != 1 || view.Entries[0].Log.Comment != "before the switch" || view.Entries[0].Log.Seconds != 7200 {
		t.Fatalf("view entries = %+v, want the synced entry after the switch", view.Entries)
	}
}

// TestAWorklogOnAPageKeepsTheIssueSummary checks that an entry written to the
// page for a cached issue reads back with that issue's summary.
func TestAWorklogOnAPageKeepsTheIssueSummary(t *testing.T) {
	ctx := context.Background()
	a, p := newTestAppWithRituals(t)
	if err := a.profiles.SetConfluenceConfig(p.ID, profile.ConfluenceConfig{BaseURL: "demo", SpaceKey: "DEMO", RootPageID: "demo-root"}); err != nil {
		t.Fatal(err)
	}
	if err := a.repo.SetProfileSetting(ctx, p.ID, settingJiraUsername, "demo"); err != nil {
		t.Fatal(err)
	}
	issues := []backend.Issue{{Key: "PLAT-1", ID: "1", Project: "PLAT", Type: backend.TypeTask, Summary: "Checkout flow", Status: "To Do", Updated: "2026-09-01T00:00:00Z"}}
	if err := a.repo.UpsertPage(ctx, p.ID, issues, time.Now(), false); err != nil {
		t.Fatal(err)
	}
	a.backends[p.ID] = &offJira{}
	_, b, err := a.backendForProfile(p.ID)
	if err != nil {
		t.Fatal(err)
	}
	from, to := worklogweek.SyncedRange(time.Now())
	if err := syncer.New(b, a.repo).SyncWorklogs(ctx, p.ID); err != nil {
		t.Fatalf("first SyncWorklogs: %v", err)
	}
	draft := backend.WorklogDraft{Started: to + "T09:00:00.000+0000", TimeSpent: "1h", Seconds: 3600}
	if err := b.(backend.WorklogBackend).AddWorklog(ctx, "PLAT-1", draft); err != nil {
		t.Fatalf("AddWorklog: %v", err)
	}
	if err := syncer.New(b, a.repo).SyncWorklogs(ctx, p.ID); err != nil {
		t.Fatalf("SyncWorklogs: %v", err)
	}
	view, err := a.WorklogWeek(p.ID, from, to)
	if err != nil {
		t.Fatal(err)
	}
	if len(view.Entries) != 1 || view.Entries[0].Summary != "Checkout flow" {
		t.Fatalf("view entries = %+v, want the PLAT-1 entry with its summary", view.Entries)
	}
}
