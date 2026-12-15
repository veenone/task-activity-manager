package worklogpage_test

import (
	"context"
	"errors"
	"strings"
	"testing"

	"agile-suite/core/confluence"
	"agile-suite/tam/internal/backend"
	"agile-suite/tam/internal/worklogpage"
)

// tallyJira is a Jira that holds worklogs: it answers the read with what it
// holds and keeps what it is asked to add, unless refuse names the issue.
type tallyJira struct {
	backend.IssueBackend
	held    []backend.LoggedWork
	readErr error
	refuse  string
}

func (j *tallyJira) WorklogsBy(context.Context, string, string, string) ([]backend.LoggedWork, error) {
	return j.held, j.readErr
}

func (j *tallyJira) Worklogs(context.Context, string) ([]backend.Worklog, error) { return nil, nil }

func (j *tallyJira) AddWorklog(_ context.Context, key string, d backend.WorklogDraft) error {
	if key == j.refuse {
		return errors.New("issue does not exist")
	}
	j.held = append(j.held, backend.LoggedWork{Key: key, Log: backend.Worklog{
		ID: "new", Author: "alice", Started: d.Started, TimeSpent: d.TimeSpent, Seconds: d.Seconds, Comment: d.Comment,
	}})
	return nil
}

func logged(id, key, started string, seconds int) backend.LoggedWork {
	return backend.LoggedWork{Key: key, Log: backend.Worklog{ID: id, Author: "alice", Started: started, TimeSpent: "1h", Seconds: seconds}}
}

// pagesWith is a wrapper whose pages hold one entry carried from Jira (id 7)
// and two logged on the page while the feature was off.
func pagesWith(t *testing.T, jira *tallyJira) worklogpage.Backend {
	t.Helper()
	ctx := context.Background()
	b := worklogpage.Backend{IssueBackend: jira, Store: newStore(confluence.NewMemorySpace(), memSettings{})}
	if err := b.Store.Carry(ctx, []backend.LoggedWork{logged("7", "PROJ-1", "2026-12-08T09:00:00.000+0000", 3600)}); err != nil {
		t.Fatal(err)
	}
	for _, key := range []string{"PROJ-2", "PROJ-3"} {
		if err := b.Store.Add(ctx, key, draft("2026-12-10T09:00:00.000+0000", "2h", 7200, "on the page")); err != nil {
			t.Fatal(err)
		}
	}
	return b
}

// tallyAll previews December and approves everything the preview lists.
func tallyAll(ctx context.Context, b worklogpage.Backend) (worklogpage.Tally, error) {
	seen, err := b.Tally(ctx, "alice", "2026-12-01", "2026-12-31", nil)
	if err != nil {
		return seen, err
	}
	return b.Tally(ctx, "alice", "2026-12-01", "2026-12-31", seen.Missing)
}

func TestTallyAddsToJiraOnlyWhatJiraDoesNotHold(t *testing.T) {
	// Jira kept worklog 7, and reads PROJ-2's start in another offset.
	jira := &tallyJira{held: []backend.LoggedWork{
		logged("7", "PROJ-1", "2026-12-08T09:00:00.000+0000", 3600),
		logged("31", "PROJ-2", "2026-12-10T16:00:00.000+0700", 7200),
	}}
	b := pagesWith(t, jira)
	got, err := tallyAll(context.Background(), b)
	if err != nil {
		t.Fatalf("Tally: %v", err)
	}
	if got.OnPage != 3 || got.InJira != 2 || got.Added != 1 || len(got.Failed) != 0 {
		t.Fatalf("tally = %+v, want 3 on the page, 2 in Jira, 1 added", got)
	}
	if got.PageSeconds != 18000 || got.JiraSeconds != 18000 {
		t.Fatalf("totals = %d on the page, %d in Jira, want 18000 both", got.PageSeconds, got.JiraSeconds)
	}
	if n := len(jira.held); n != 3 || jira.held[2].Key != "PROJ-3" || jira.held[2].Log.Comment != "on the page" {
		t.Fatalf("Jira holds %+v, want PROJ-3 added with its comment", jira.held)
	}
	again, err := tallyAll(context.Background(), b)
	if err != nil || again.Added != 0 || again.InJira != 3 {
		t.Fatalf("second tally = %+v, %v, want nothing added", again, err)
	}
}

func TestTallyNamesWhatJiraRefusedAndCarriesOn(t *testing.T) {
	jira := &tallyJira{refuse: "PROJ-2"}
	b := pagesWith(t, jira)
	got, err := tallyAll(context.Background(), b)
	if err != nil {
		t.Fatalf("Tally: %v", err)
	}
	if got.Added != 2 || len(got.Failed) != 1 || !strings.Contains(got.Failed[0], "PROJ-2 2026-12-10 2h: issue does not exist") {
		t.Fatalf("tally = %+v, want 2 added and PROJ-2 named", got)
	}
	if got.PageSeconds != 18000 || got.JiraSeconds != 10800 {
		t.Fatalf("totals = %d on the page, %d in Jira, want 18000 and 10800", got.PageSeconds, got.JiraSeconds)
	}
}

func TestTallyWritesNothingWhileJiraHasTheFeatureOff(t *testing.T) {
	jira := &tallyJira{readErr: backend.ErrWorklogsDisabled}
	b := pagesWith(t, jira)
	if _, err := tallyAll(context.Background(), b); err == nil || !strings.Contains(err.Error(), "still off") {
		t.Fatalf("Tally = %v, want the feature-off refusal", err)
	}
	if len(jira.held) != 0 {
		t.Fatalf("Jira was given %d worklogs while the feature is off", len(jira.held))
	}
}

// The match reads an entry's seconds, so the write must send the same
// duration: a page whose time text says more than its seconds is not trusted.
func TestTallyLogsTheSecondsItCountedNotThePagesTimeText(t *testing.T) {
	ctx := context.Background()
	jira := &tallyJira{}
	b := worklogpage.Backend{IssueBackend: jira, Store: newStore(confluence.NewMemorySpace(), memSettings{})}
	if err := b.Store.Add(ctx, "PROJ-2", draft("2026-12-10T09:00:00.000+0000", "8h", 3600, "")); err != nil {
		t.Fatal(err)
	}
	if err := b.Store.Add(ctx, "PROJ-3", draft("2026-12-10T10:00:00.000+0000", "1h", 0, "")); err != nil {
		t.Fatal(err)
	}
	got, err := tallyAll(ctx, b)
	if err != nil {
		t.Fatalf("Tally: %v", err)
	}
	if len(jira.held) != 1 || jira.held[0].Log.TimeSpent != "60m" {
		t.Fatalf("Jira was sent %+v, want PROJ-2 alone as 60m", jira.held)
	}
	if got.Added != 1 || len(got.Failed) != 1 || !strings.Contains(got.Failed[0], "PROJ-3") {
		t.Fatalf("tally = %+v, want 1 added and PROJ-3 refused for having no time", got)
	}
}

// Jira keeps whole minutes. An entry of 3601 seconds sent as 60m would come
// back as 3600, fail the match on the next run and be added again.
func TestTallyRefusesAnEntryThatIsNotWholeMinutes(t *testing.T) {
	ctx := context.Background()
	jira := &tallyJira{}
	b := worklogpage.Backend{IssueBackend: jira, Store: newStore(confluence.NewMemorySpace(), memSettings{})}
	if err := b.Store.Add(ctx, "PROJ-2", draft("2026-12-10T09:00:00.000+0000", "1h", 3601, "")); err != nil {
		t.Fatal(err)
	}
	got, err := tallyAll(ctx, b)
	if err != nil {
		t.Fatalf("Tally: %v", err)
	}
	if len(jira.held) != 0 || got.Added != 0 || len(got.Failed) != 1 || !strings.Contains(got.Failed[0], "PROJ-2") {
		t.Fatalf("tally = %+v with Jira sent %+v, want PROJ-2 refused and nothing sent", got, jira.held)
	}
}

func TestTallyWithNothingApprovedListsTheEntriesAndWritesNothing(t *testing.T) {
	jira := &tallyJira{}
	b := pagesWith(t, jira)
	got, err := b.Tally(context.Background(), "alice", "2026-12-01", "2026-12-31", nil)
	if err != nil {
		t.Fatalf("Tally: %v", err)
	}
	if len(jira.held) != 0 || got.Added != 0 {
		t.Fatalf("a preview sent Jira %+v", jira.held)
	}
	if len(got.Missing) != 3 || got.Missing[1].Key != "PROJ-2" || got.Missing[1].Log.Comment != "on the page" {
		t.Fatalf("preview lists %+v, want the three page entries", got.Missing)
	}
}

// Only what the user was shown is written: an entry that differs from the
// approved one in any part Jira would store stays out, and so does a second
// entry equal to one approved once.
func TestTallyWritesOnlyTheEntriesApproved(t *testing.T) {
	ctx := context.Background()
	shown := logged("PROJ-2-1", "PROJ-2", "2026-12-10T09:00:00.000+0000", 3600)
	shown.Log.Comment = "triage"
	changes := map[string]func(*backend.LoggedWork){
		"issue":   func(e *backend.LoggedWork) { e.Key = "PROJ-9" },
		"start":   func(e *backend.LoggedWork) { e.Log.Started = "2026-12-11T09:00:00.000+0000" },
		"time":    func(e *backend.LoggedWork) { e.Log.Seconds = 28800 },
		"comment": func(e *backend.LoggedWork) { e.Log.Comment = "something else" },
	}
	for name, change := range changes {
		t.Run(name, func(t *testing.T) {
			now := shown
			change(&now)
			jira := &tallyJira{}
			b := worklogpage.Backend{IssueBackend: jira, Store: newStore(confluence.NewMemorySpace(), memSettings{})}
			if err := b.Store.Add(ctx, now.Key, draft(now.Log.Started, "1h", now.Log.Seconds, now.Log.Comment)); err != nil {
				t.Fatal(err)
			}
			got, err := b.Tally(ctx, "alice", "2026-12-01", "2026-12-31", []backend.LoggedWork{shown})
			if err != nil {
				t.Fatalf("Tally: %v", err)
			}
			if len(jira.held) != 0 || len(got.Missing) != 1 {
				t.Fatalf("tally = %+v with Jira sent %+v, want the changed entry left out", got, jira.held)
			}
		})
	}
	t.Run("a second copy", func(t *testing.T) {
		jira := &tallyJira{}
		b := worklogpage.Backend{IssueBackend: jira, Store: newStore(confluence.NewMemorySpace(), memSettings{})}
		for range 2 {
			if err := b.Store.Add(ctx, "PROJ-2", draft(shown.Log.Started, "1h", 3600, "triage")); err != nil {
				t.Fatal(err)
			}
		}
		got, err := b.Tally(ctx, "alice", "2026-12-01", "2026-12-31", []backend.LoggedWork{shown})
		if err != nil {
			t.Fatalf("Tally: %v", err)
		}
		if len(jira.held) != 1 || got.Added != 1 || len(got.Missing) != 1 {
			t.Fatalf("tally = %+v with Jira sent %+v, want one added and one left out", got, jira.held)
		}
	})
}
