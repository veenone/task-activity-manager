package main

import (
	"context"
	"errors"
	"testing"
	"time"

	"agile-suite/tam/internal/backend"
	demobackend "agile-suite/tam/internal/backend/demo"
	"agile-suite/tam/internal/issuerepo"
)

// The views read the cache on open and a sync is what fills it (#689). Each
// test here syncs against the demo backend and then swaps in one that can
// answer nothing, so a binding that still went to Jira fails.

// syncedWorklogs is the demo instance with the reader's own entries replaced
// by a fixture, and a record of the ranges it was asked about.
type syncedWorklogs struct {
	*demobackend.Backend
	mine  []backend.LoggedWork
	asked []string
}

func (s *syncedWorklogs) WorklogsBy(_ context.Context, author, fromDay, toDay string) ([]backend.LoggedWork, error) {
	s.asked = append(s.asked, author+" "+fromDay+" "+toDay)
	return append([]backend.LoggedWork{}, s.mine...), nil
}

// syncThenGoOffline syncs the profile against b and leaves a backend behind
// that refuses every read the views used to make on open.
func syncThenGoOffline(t *testing.T, b backend.IssueBackend) (*App, string) {
	t.Helper()
	a := newTestApp(t)
	p := newTestProfile(t, a)
	a.backends[p.ID] = b
	if _, err := a.SyncIssues(p.ID, false); err != nil {
		t.Fatalf("SyncIssues: %v", err)
	}
	a.backends[p.ID] = stubIssueBackend{}
	return a, p.ID
}

// mondayOf is the Monday of day's week, the way the Worklog view counts weeks.
func mondayOf(day time.Time) time.Time {
	return day.AddDate(0, 0, -((int(day.Weekday()) + 6) % 7))
}

func TestSyncStoresTheLookupsTheViewsOpenOn(t *testing.T) {
	demo := demobackend.New("PLAT")
	a, id := syncThenGoOffline(t, demo)

	name, err := a.GetSubtaskTypeName(id)
	if err != nil || name != demobackend.DemoSubtaskType {
		t.Errorf("GetSubtaskTypeName = %q, %v, want %q from the sync", name, err, demobackend.DemoSubtaskType)
	}
	want, _ := demo.LinkTypes(context.Background())
	types, err := a.GetLinkTypes(id)
	if err != nil || len(types) == 0 || len(types) != len(want) {
		t.Errorf("GetLinkTypes = %d types, %v, want the %d the sync stored", len(types), err, len(want))
	}
	filters, err := a.ListJiraFilters(id)
	if err != nil || len(filters) != 3 {
		t.Errorf("ListJiraFilters = %+v, %v, want the demo's three", filters, err)
	}
	dashboards, err := a.ListJiraDashboards(id)
	if err != nil || dashboards == nil {
		t.Errorf("ListJiraDashboards = %#v, %v, want an empty list that says it was synced", dashboards, err)
	}
}

// unreadableFilters is the demo with saved filters it cannot read and one
// Jira dashboard of its own.
type unreadableFilters struct{ *demobackend.Backend }

func (unreadableFilters) Filters(context.Context) ([]backend.Filter, error) {
	return nil, errors.New("jira: 403")
}

func (unreadableFilters) JiraDashboards(context.Context) ([]backend.JiraDashboard, error) {
	return []backend.JiraDashboard{{ID: "25475", Name: "PR Management - IST R&D", URL: "https://jira.example/secure/Dashboard.jspa?selectPageId=25475"}}, nil
}

// A sync that could not read the filters stores nothing for them, so the
// view still says they were never synced rather than showing a reader who
// starred none. The dashboards beside them come back as a name and the URL
// that opens one, which is all TAM does with a Jira dashboard (#349).
func TestASyncThatCannotReadTheFiltersLeavesThemUnsynced(t *testing.T) {
	a, id := syncThenGoOffline(t, unreadableFilters{demobackend.New("PLAT")})
	filters, err := a.ListJiraFilters(id)
	if err != nil || filters != nil {
		t.Errorf("ListJiraFilters = %#v, %v, want nil", filters, err)
	}
	boards, err := a.ListJiraDashboards(id)
	if err != nil || len(boards) != 1 || boards[0].URL == "" {
		t.Errorf("ListJiraDashboards = %+v, %v, want the one dashboard with its URL", boards, err)
	}
}

func TestListsNoSyncHasFilledAreNil(t *testing.T) {
	a := newTestApp(t)
	p := newTestProfile(t, a)
	a.backends[p.ID] = stubIssueBackend{}
	filters, err := a.ListJiraFilters(p.ID)
	if err != nil || filters != nil {
		t.Errorf("ListJiraFilters = %#v, %v, want nil: never synced is not the same as no filters", filters, err)
	}
	dashboards, err := a.ListJiraDashboards(p.ID)
	if err != nil || dashboards != nil {
		t.Errorf("ListJiraDashboards = %#v, %v, want nil", dashboards, err)
	}
}

func TestSyncStoresTheWorklogWeeksTheViewShows(t *testing.T) {
	today := time.Now()
	day := today.Format(backend.DayLayout)
	b := &syncedWorklogs{Backend: demobackend.New("PLAT"), mine: []backend.LoggedWork{{
		Key: "PLAT-2", Summary: "two",
		Log: backend.Worklog{ID: "9", Author: "demo", Started: day + "T09:00:00.000+0000", TimeSpent: "3h", Seconds: 10800},
	}}}
	a, id := syncThenGoOffline(t, b)

	from := mondayOf(today.AddDate(0, 0, -14)).Format(backend.DayLayout)
	to := mondayOf(today).AddDate(0, 0, 6).Format(backend.DayLayout)
	if len(b.asked) != 1 || b.asked[0] != "demo "+from+" "+to {
		t.Errorf("asked = %v, want one read of %s to %s", b.asked, from, to)
	}
	week, err := a.WorklogWeek(id, mondayOf(today).Format(backend.DayLayout), to)
	if err != nil {
		t.Fatalf("WorklogWeek: %v", err)
	}
	if week.NotSynced || len(week.Entries) != 1 || week.Entries[0].Log.ID != "9" {
		t.Errorf("week = %+v, want the synced 3h entry", week)
	}
	old := mondayOf(today.AddDate(0, 0, -42))
	before, err := a.WorklogWeek(id, old.Format(backend.DayLayout), old.AddDate(0, 0, 6).Format(backend.DayLayout))
	if err != nil || !before.NotSynced {
		t.Errorf("a week the sync did not read = %+v, %v, want it marked not synced", before, err)
	}
}

func TestAWorklogEditShowsBeforeTheNextSync(t *testing.T) {
	today := time.Now().Format(backend.DayLayout)
	entry := backend.Worklog{ID: "9", Author: "demo", Started: today + "T09:00:00.000+0000", TimeSpent: "3h", Seconds: 10800}
	b := &syncedWorklogs{Backend: demobackend.New("PLAT"), mine: []backend.LoggedWork{{Key: "PLAT-2", Summary: "two", Log: entry}}}
	a, id := syncThenGoOffline(t, b)

	if err := a.EditWorklog(id, "PLAT-2", entry, "1h", "", ""); err != nil {
		t.Fatalf("EditWorklog: %v", err)
	}
	week, err := a.WorklogWeek(id, today, today)
	if err != nil {
		t.Fatalf("WorklogWeek: %v", err)
	}
	if len(week.Entries) != 1 || !week.Entries[0].Log.Pending || week.Entries[0].Log.TimeSpent != "1h" {
		t.Errorf("entries = %+v, want the edit in place of the synced 3h", week.Entries)
	}
}

func TestCommittedWorkStaysOnTheWorklogAfterTheJournalClears(t *testing.T) {
	a := newTestApp(t)
	p := newTestProfile(t, a)
	a.backends[p.ID] = demobackend.New(p.ProjectKey)
	if _, err := a.SyncIssues(p.ID, false); err != nil {
		t.Fatalf("SyncIssues: %v", err)
	}
	cached, err := a.repo.ListIssuesForExport(a.ctx, p.ID, issuerepo.IssueQuery{})
	if err != nil || len(cached) == 0 {
		t.Fatalf("cached issues = %d, %v", len(cached), err)
	}
	key := cached[0].Key
	today := time.Now().Format(backend.DayLayout)
	if err := a.LogWork(p.ID, key, "2h", "Pairing", today+"T10:00"); err != nil {
		t.Fatalf("LogWork: %v", err)
	}
	if res, err := a.CommitPendingChanges(p.ID); err != nil || len(res.Logged) != 1 {
		t.Fatalf("CommitPendingChanges = %+v, %v", res, err)
	}
	a.backends[p.ID] = stubIssueBackend{}
	week, err := a.WorklogWeek(p.ID, today, today)
	if err != nil {
		t.Fatalf("WorklogWeek: %v", err)
	}
	found := false
	for _, e := range week.Entries {
		found = found || (e.Key == key && e.Log.TimeSpent == "2h" && !e.Log.Pending)
	}
	if !found {
		t.Errorf("entries = %+v, want the committed 2h, now Jira's", week.Entries)
	}
}

func TestSyncStoresTheActiveSprintsReport(t *testing.T) {
	a, id := syncThenGoOffline(t, demobackend.New("PLAT"))
	boards, err := a.ListBoards(id)
	if err != nil {
		t.Fatalf("ListBoards: %v", err)
	}
	reported := 0
	for _, board := range boards {
		sprints, err := a.ListBoardSprints(id, board.ID)
		if err != nil {
			t.Fatalf("ListBoardSprints: %v", err)
		}
		for _, sp := range sprints {
			if sp.State != "active" {
				continue
			}
			r, err := a.GetSprintReport(id, board.ID, sp.ID, false)
			if err != nil || r.Unavailable != "" || r.Series.SprintID != sp.ID {
				t.Errorf("GetSprintReport(board %d, sprint %d) = %q, %v, want the report the sync stored", board.ID, sp.ID, r.Unavailable, err)
			}
			reported++
		}
	}
	if reported == 0 {
		t.Fatal("the demo synced no active sprint to report on")
	}
}
