package worklogpage_test

import (
	"context"
	"errors"
	"testing"

	"agile-suite/core/confluence"
	"agile-suite/tam/internal/backend"
	"agile-suite/tam/internal/worklogpage"
)

// jiraStub is the Jira side of the wrapper: it answers the worklog calls with
// what each test sets, and counts the calls it received.
type jiraStub struct {
	backend.IssueBackend
	readErr error
	addErr  error
	adds    int
}

func (j *jiraStub) WorklogsBy(context.Context, string, string, string) ([]backend.LoggedWork, error) {
	return nil, j.readErr
}

func (j *jiraStub) Worklogs(context.Context, string) ([]backend.Worklog, error) {
	return nil, nil
}

func (j *jiraStub) AddWorklog(context.Context, string, backend.WorklogDraft) error {
	j.adds++
	return j.addErr
}

func fallbackFor(jira *jiraStub) worklogpage.Backend {
	return worklogpage.Backend{IssueBackend: jira, Store: newStore(confluence.NewMemorySpace(), memSettings{})}
}

func TestWorklogsByFallsBackToThePageWhenJiraHasTheFeatureOff(t *testing.T) {
	ctx := context.Background()
	b := fallbackFor(&jiraStub{readErr: backend.ErrWorklogsDisabled})
	if err := b.Store.Add(ctx, "PROJ-1", draft("2026-12-10T09:00:00.000+0000", "1h", 3600, "")); err != nil {
		t.Fatal(err)
	}
	got, err := b.WorklogsBy(ctx, "alice", "2026-12-10", "2026-12-10")
	if err != nil {
		t.Fatalf("WorklogsBy: %v", err)
	}
	if len(got) != 1 || got[0].Key != "PROJ-1" {
		t.Fatalf("entries = %+v, want the page's PROJ-1", got)
	}
}

func TestWorklogsByKeepsOtherJiraErrors(t *testing.T) {
	boom := errors.New("jira is down")
	b := fallbackFor(&jiraStub{readErr: boom})
	if _, err := b.WorklogsBy(context.Background(), "alice", "2026-12-10", "2026-12-10"); !errors.Is(err, boom) {
		t.Fatalf("WorklogsBy = %v, want the Jira error", err)
	}
}

func TestAddWorklogWritesToThePageAfterJiraRefusedTheRead(t *testing.T) {
	ctx := context.Background()
	jira := &jiraStub{readErr: backend.ErrWorklogsDisabled}
	b := fallbackFor(jira)
	if _, err := b.WorklogsBy(ctx, "alice", "2026-12-10", "2026-12-10"); err != nil {
		t.Fatal(err)
	}
	if err := b.AddWorklog(ctx, "PROJ-1", draft("2026-12-10T09:00:00.000+0000", "1h", 3600, "")); err != nil {
		t.Fatalf("AddWorklog: %v", err)
	}
	if jira.adds != 0 {
		t.Fatalf("Jira was asked to add %d worklogs while the feature is off", jira.adds)
	}
	got, _ := b.Store.WorklogsBy(ctx, "2026-12-10", "2026-12-10")
	if len(got) != 1 {
		t.Fatalf("page holds %d entries, want 1", len(got))
	}
}

func TestAddWorklogGoesBackToJiraOnceJiraAnswersTheReadAgain(t *testing.T) {
	ctx := context.Background()
	jira := &jiraStub{readErr: backend.ErrWorklogsDisabled}
	b := fallbackFor(jira)
	if _, err := b.WorklogsBy(ctx, "alice", "2026-12-10", "2026-12-10"); err != nil {
		t.Fatal(err)
	}
	jira.readErr = nil
	if _, err := b.WorklogsBy(ctx, "alice", "2026-12-10", "2026-12-10"); err != nil {
		t.Fatal(err)
	}
	if err := b.AddWorklog(ctx, "PROJ-1", draft("2026-12-10T09:00:00.000+0000", "1h", 3600, "")); err != nil {
		t.Fatalf("AddWorklog: %v", err)
	}
	if jira.adds != 1 {
		t.Fatalf("Jira adds = %d, want 1", jira.adds)
	}
}

func TestAddWorklogGoesToJiraWhenTheFeatureIsOnAndNoReadRefusedIt(t *testing.T) {
	jira := &jiraStub{}
	b := fallbackFor(jira)
	if err := b.AddWorklog(context.Background(), "PROJ-1", draft("2026-12-10T09:00:00.000+0000", "1h", 3600, "")); err != nil {
		t.Fatalf("AddWorklog: %v", err)
	}
	if jira.adds != 1 {
		t.Fatalf("Jira adds = %d, want 1", jira.adds)
	}
}

func TestFallbackCarriesTheSyncedEntriesBeforeReadingThePage(t *testing.T) {
	ctx := context.Background()
	b := fallbackFor(&jiraStub{readErr: backend.ErrWorklogsDisabled})
	b.Local = func(context.Context) ([]backend.LoggedWork, error) {
		return []backend.LoggedWork{synced("10001", "alice", "2026-12-10T09:00:00.000+0000", "synced earlier")}, nil
	}
	got, err := b.WorklogsBy(ctx, "alice", "2026-12-10", "2026-12-10")
	if err != nil {
		t.Fatalf("WorklogsBy: %v", err)
	}
	if len(got) != 1 || got[0].Log.ID != "jira-10001" || got[0].Log.Comment != "synced earlier" {
		t.Fatalf("entries = %+v, want the synced entry carried as jira-10001", got)
	}
}

func TestFallbackFailsRatherThanLosingSyncedEntriesWhenThePageCannotTakeThem(t *testing.T) {
	ctx := context.Background()
	space := confluence.NewMemorySpace()
	if _, err := space.CreatePage(ctx, "OPS", "", "Worklog 2026 - alice", "<p>my own notes</p>"); err != nil {
		t.Fatal(err)
	}
	b := worklogpage.Backend{
		IssueBackend: &jiraStub{readErr: backend.ErrWorklogsDisabled},
		Store:        newStore(space, memSettings{}),
		Local: func(context.Context) ([]backend.LoggedWork, error) {
			return []backend.LoggedWork{synced("10001", "alice", "2026-12-10T09:00:00.000+0000", "")}, nil
		},
	}
	if _, err := b.WorklogsBy(ctx, "alice", "2026-12-10", "2026-12-10"); err == nil {
		t.Fatal("WorklogsBy returned no error, so the sync would replace the ledger's entries")
	}
}
