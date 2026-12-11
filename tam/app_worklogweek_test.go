package main

import (
	"context"
	"testing"
	"time"

	"agile-suite/tam/internal/backend"
	"agile-suite/tam/internal/issuerepo"
	"agile-suite/tam/internal/syncer"
)

// ownWorklogBackend answers the reader's entries and records who was asked
// about and for which days.
type ownWorklogBackend struct {
	worklogBackend
	asked []string
	mine  []backend.LoggedWork
}

func (o *ownWorklogBackend) WorklogsBy(_ context.Context, author, fromDay, toDay string) ([]backend.LoggedWork, error) {
	o.asked = append(o.asked, author+" "+fromDay+" "+toDay)
	return append([]backend.LoggedWork{}, o.mine...), nil
}

func seedWorklogWeekApp(t *testing.T) (*App, string, *ownWorklogBackend) {
	t.Helper()
	a := newTestApp(t)
	p := newTestProfile(t, a)
	b := &ownWorklogBackend{mine: []backend.LoggedWork{{
		Key: "PLAT-2", Summary: "two",
		Log: backend.Worklog{ID: "9", Author: "demo", Started: "2026-11-17T09:00:00.000+0700", TimeSpent: "3h", Seconds: 10800},
	}}}
	a.backends[p.ID] = b
	rows := []backend.Issue{
		{Key: "PLAT-1", ID: "1", Project: "PLAT", Type: backend.TypeTask, Summary: "one", Status: "In Progress", StatusCategory: "indeterminate", Assignee: "Demo User", AssigneeName: "demo", Updated: "2026-09-01T00:00:00Z"},
		{Key: "PLAT-2", ID: "2", Project: "PLAT", Type: backend.TypeTask, Summary: "two", Status: "Done", StatusCategory: "done", Assignee: "R. Anand", AssigneeName: "ranand", Updated: "2026-09-01T00:00:00Z"},
	}
	if err := a.repo.UpsertPage(context.Background(), p.ID, rows, time.Now(), false); err != nil {
		t.Fatalf("seed: %v", err)
	}
	return a, p.ID, b
}

func TestWorklogWeekJoinsJirasEntriesWithThePendingOnes(t *testing.T) {
	a, id, b := seedWorklogWeekApp(t)
	if err := a.repo.SetProfileSetting(context.Background(), id, settingJiraUsername, "demo"); err != nil {
		t.Fatalf("setting: %v", err)
	}
	// What a sync stores (#689): the view reads it and asks Jira nothing.
	span := issuerepo.WorklogSpan{From: "2026-11-02", To: "2026-11-22", Entries: b.mine}
	if err := a.repo.PutWorklogSpan(context.Background(), id, span); err != nil {
		t.Fatalf("span: %v", err)
	}
	if err := a.LogWork(id, "PLAT-1", "2h", "Pairing", "2026-11-18T10:00"); err != nil {
		t.Fatalf("LogWork: %v", err)
	}
	if err := a.LogWork(id, "PLAT-1", "1h", "Earlier", "2026-11-02T10:00"); err != nil {
		t.Fatalf("LogWork: %v", err)
	}

	v, err := a.WorklogWeek(id, "2026-11-16", "2026-11-22")
	if err != nil {
		t.Fatalf("WorklogWeek: %v", err)
	}
	if len(b.asked) != 0 {
		t.Errorf("asked = %v, want Jira left alone: the entries come from the sync", b.asked)
	}
	if len(v.Rows) != 2 || v.Rows[0].Issue.Key != "PLAT-1" || !v.Rows[0].Assigned || v.Rows[1].Issue.Key != "PLAT-2" || !v.Rows[1].Cached {
		t.Errorf("rows = %+v, want my open issue then the one I logged on", v.Rows)
	}
	if len(v.Entries) != 2 || v.Entries[0].Key != "PLAT-2" || v.Entries[1].Key != "PLAT-1" || !v.Entries[1].Log.Pending || v.Entries[1].Log.PendingID == 0 {
		t.Errorf("entries = %+v, want the 3h Jira holds then the pending 2h of the same week", v.Entries)
	}
}

func TestWorklogWeekIsNotSyncedUntilASyncStoresIt(t *testing.T) {
	a, id, b := seedWorklogWeekApp(t)
	v, err := a.WorklogWeek(id, "2026-11-16", "2026-11-22")
	if err != nil || !v.NotSynced || len(v.Rows) != 0 {
		t.Fatalf("WorklogWeek = %+v, %v, want it marked not synced", v, err)
	}
	if len(b.asked) != 0 {
		t.Errorf("asked = %v, want Jira left alone", b.asked)
	}
}

func TestWorklogWeekRefusesARangeItCannotRead(t *testing.T) {
	a, id, _ := seedWorklogWeekApp(t)
	for _, r := range [][2]string{{"", "2026-11-22"}, {"2026-11-22", "2026-11-16"}, {"2026-01-01", "2026-11-22"}} {
		if _, err := a.WorklogWeek(id, r[0], r[1]); err == nil {
			t.Errorf("WorklogWeek(%q, %q) read it", r[0], r[1])
		}
	}
}

// disabledWorklogBackend is an instance whose admin turned the worklog
// feature off: every search for the reader's entries is refused.
type disabledWorklogBackend struct {
	worklogBackend
	calls int
}

func (d *disabledWorklogBackend) WorklogsBy(context.Context, string, string, string) ([]backend.LoggedWork, error) {
	d.calls++
	return nil, backend.ErrWorklogsDisabled
}

// A disabled feature is a setting of the instance, not a fault of one sync,
// so the sync stops asking after the first refusal and the view says so
// instead of showing the days as not synced.
func TestSyncWorklogsStopsAskingOnceTheFeatureIsDisabled(t *testing.T) {
	a, id, _ := seedWorklogWeekApp(t)
	ctx := context.Background()
	if err := a.repo.SetProfileSetting(ctx, id, settingJiraUsername, "demo"); err != nil {
		t.Fatalf("setting: %v", err)
	}
	d := &disabledWorklogBackend{}
	a.backends[id] = d

	for i := 0; i < 2; i++ {
		if err := syncer.New(d, a.repo).SyncWorklogs(ctx, id); err != nil {
			t.Fatalf("sync %d: %v, want the refusal recorded, not returned", i+1, err)
		}
	}
	if d.calls != 1 {
		t.Errorf("WorklogsBy calls = %d, want 1: a second sync asked Jira again", d.calls)
	}
	v, err := a.WorklogWeek(id, "2026-11-16", "2026-11-22")
	if err != nil || !v.WorklogsDisabled || v.NotSynced {
		t.Fatalf("WorklogWeek = %+v, %v, want it marked as disabled on this Jira", v, err)
	}
}
