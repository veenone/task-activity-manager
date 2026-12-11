package worklogpage_test

import (
	"context"
	"strings"
	"testing"

	"agile-suite/core/confluence"
	"agile-suite/tam/internal/backend"
	"agile-suite/tam/internal/worklogpage"
)

// memSettings is the profile setting store the page records live in.
type memSettings map[string]string

func (m memSettings) ProfileSetting(_ context.Context, _, key string) (string, error) {
	return m[key], nil
}

func (m memSettings) SetProfileSetting(_ context.Context, _, key, value string) error {
	m[key] = value
	return nil
}

const userKey = "jira_username"

func newStore(space *confluence.MemorySpace, settings memSettings) worklogpage.Store {
	settings[userKey] = "alice"
	return worklogpage.Store{
		Pages:     space,
		Space:     "OPS",
		UserKey:   userKey,
		Settings:  settings,
		ProfileID: "p1",
	}
}

func draft(started, timeSpent string, seconds int, comment string) backend.WorklogDraft {
	return backend.WorklogDraft{Started: started, TimeSpent: timeSpent, Seconds: seconds, Comment: comment}
}

func TestAddCreatesTheYearPageAndReadsTheEntryBack(t *testing.T) {
	space := confluence.NewMemorySpace()
	s := newStore(space, memSettings{})
	if err := s.Add(context.Background(), "PROJ-1", draft("2026-12-10T09:00:00.000+0000", "1h", 3600, "triage")); err != nil {
		t.Fatalf("Add: %v", err)
	}
	got, err := s.WorklogsBy(context.Background(), "2026-12-10", "2026-12-10")
	if err != nil {
		t.Fatalf("WorklogsBy: %v", err)
	}
	if len(got) != 1 {
		t.Fatalf("entries = %d, want 1", len(got))
	}
	if got[0].Key != "PROJ-1" || got[0].Log.Author != "alice" || got[0].Log.Seconds != 3600 || got[0].Log.Comment != "triage" {
		t.Fatalf("entry read back = %+v", got[0])
	}
	if _, ok, _ := space.FindPageByTitle(context.Background(), "OPS", "Worklog 2026 - alice"); !ok {
		t.Fatalf("no page titled for the year and user")
	}
}

func TestAddKeepsEarlierEntriesAndReadsOnlyTheRequestedDays(t *testing.T) {
	space := confluence.NewMemorySpace()
	s := newStore(space, memSettings{})
	ctx := context.Background()
	if err := s.Add(ctx, "PROJ-1", draft("2026-12-10T09:00:00.000+0000", "1h", 3600, "")); err != nil {
		t.Fatal(err)
	}
	if err := s.Add(ctx, "PROJ-2", draft("2026-12-11T09:00:00.000+0000", "30m", 1800, "")); err != nil {
		t.Fatal(err)
	}
	got, err := s.WorklogsBy(ctx, "2026-12-11", "2026-12-11")
	if err != nil {
		t.Fatal(err)
	}
	if len(got) != 1 || got[0].Key != "PROJ-2" {
		t.Fatalf("day 11 entries = %+v, want only PROJ-2", got)
	}
}

func TestWorklogsByIsEmptyWhenTheYearHasNoPage(t *testing.T) {
	s := newStore(confluence.NewMemorySpace(), memSettings{})
	got, err := s.WorklogsBy(context.Background(), "2026-01-01", "2026-01-31")
	if err != nil {
		t.Fatalf("WorklogsBy: %v", err)
	}
	if len(got) != 0 {
		t.Fatalf("entries = %+v, want none", got)
	}
}

func TestAddRefusesAPageItCannotReadAndLeavesItAlone(t *testing.T) {
	ctx := context.Background()
	space := confluence.NewMemorySpace()
	if _, err := space.CreatePage(ctx, "OPS", "", "Worklog 2026 - alice", "<p>my own notes</p>"); err != nil {
		t.Fatal(err)
	}
	s := newStore(space, memSettings{})
	err := s.Add(ctx, "PROJ-1", draft("2026-12-10T09:00:00.000+0000", "1h", 3600, ""))
	if err == nil {
		t.Fatal("Add over a page with no worklog block succeeded")
	}
	page, _, _ := space.FindPageByTitle(ctx, "OPS", "Worklog 2026 - alice")
	if page.Body != "<p>my own notes</p>" || page.Version != 1 {
		t.Fatalf("page changed: version %d body %q", page.Version, page.Body)
	}
}

func TestAddAsksInsteadOfReplacingAnEditMadeInConfluence(t *testing.T) {
	ctx := context.Background()
	space := confluence.NewMemorySpace()
	settings := memSettings{}
	s := newStore(space, settings)
	if err := s.Add(ctx, "PROJ-1", draft("2026-12-10T09:00:00.000+0000", "1h", 3600, "")); err != nil {
		t.Fatal(err)
	}
	page, _, _ := space.FindPageByTitle(ctx, "OPS", "Worklog 2026 - alice")
	if _, err := space.UpdatePage(ctx, page.ID, page.Title, page.Body+"<p>edit</p>", page.Version+1); err != nil {
		t.Fatal(err)
	}
	err := s.Add(ctx, "PROJ-2", draft("2026-12-10T10:00:00.000+0000", "1h", 3600, ""))
	if err == nil || !strings.Contains(err.Error(), "edited") {
		t.Fatalf("Add after an outside edit = %v, want a refusal that names the edit", err)
	}
	got, _, _ := space.FindPageByTitle(ctx, "OPS", "Worklog 2026 - alice")
	if strings.Contains(got.Body, "PROJ-2") {
		t.Fatalf("the refused entry reached the page")
	}
}

func TestEntryTextSurvivesTheRoundTripThroughThePage(t *testing.T) {
	space := confluence.NewMemorySpace()
	s := newStore(space, memSettings{})
	comment := `<b>"fixed" & done</b>`
	if err := s.Add(context.Background(), "PROJ-1", draft("2026-12-10T09:00:00.000+0000", "1h", 3600, comment)); err != nil {
		t.Fatal(err)
	}
	got, _ := s.WorklogsBy(context.Background(), "2026-12-10", "2026-12-10")
	if len(got) != 1 || got[0].Log.Comment != comment {
		t.Fatalf("comment read back = %+v, want %q", got, comment)
	}
}
