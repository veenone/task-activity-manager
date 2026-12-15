package worklogpage_test

import (
	"context"
	"strings"
	"testing"

	"agile-suite/core/confluence"
	"agile-suite/tam/internal/backend"
)

func synced(id, author, started, comment string) backend.LoggedWork {
	return backend.LoggedWork{Key: "PROJ-1", Log: backend.Worklog{
		ID: id, Author: author, AuthorName: author, Started: started, TimeSpent: "1h", Seconds: 3600, Comment: comment,
	}}
}

func TestCarryKeepsTheUsersSyncedEntriesOnThePage(t *testing.T) {
	ctx := context.Background()
	space := confluence.NewMemorySpace()
	s := newStore(space, memSettings{})
	carried := []backend.LoggedWork{
		synced("10001", "alice", "2026-12-10T09:00:00.000+0000", "before the admin switched it off"),
		synced("10002", "bob", "2026-12-10T10:00:00.000+0000", "bob's, not alice's"),
	}
	if err := s.Carry(ctx, carried); err != nil {
		t.Fatalf("Carry: %v", err)
	}
	got, err := s.WorklogsBy(ctx, "2026-12-10", "2026-12-10")
	if err != nil {
		t.Fatalf("WorklogsBy: %v", err)
	}
	if len(got) != 1 || got[0].Log.ID != "jira-10001" || got[0].Log.Comment != "before the admin switched it off" {
		t.Fatalf("page holds %+v, want only alice's entry as jira-10001", got)
	}
}

func TestCarryTwiceAddsEachEntryOnce(t *testing.T) {
	ctx := context.Background()
	space := confluence.NewMemorySpace()
	s := newStore(space, memSettings{})
	carried := []backend.LoggedWork{synced("10001", "alice", "2026-12-10T09:00:00.000+0000", "")}
	for i := 0; i < 2; i++ {
		if err := s.Carry(ctx, carried); err != nil {
			t.Fatalf("Carry %d: %v", i, err)
		}
	}
	got, _ := s.WorklogsBy(ctx, "2026-12-10", "2026-12-10")
	if len(got) != 1 {
		t.Fatalf("entries after two carries = %d, want 1", len(got))
	}
}

func TestCarryRefusesAPageItCannotReadAndLeavesItAlone(t *testing.T) {
	ctx := context.Background()
	space := confluence.NewMemorySpace()
	if _, err := space.CreatePage(ctx, "OPS", "", "Worklog 2026 - alice", "<p>my own notes</p>"); err != nil {
		t.Fatal(err)
	}
	s := newStore(space, memSettings{})
	err := s.Carry(ctx, []backend.LoggedWork{synced("10001", "alice", "2026-12-10T09:00:00.000+0000", "")})
	if err == nil {
		t.Fatal("Carry over a page with no worklog block succeeded")
	}
	page, _, _ := space.FindPageByTitle(ctx, "OPS", "Worklog 2026 - alice")
	if page.Body != "<p>my own notes</p>" || strings.Contains(page.Body, "jira-") {
		t.Fatalf("page changed: %q", page.Body)
	}
}

func TestCarryKeepsTheSummaryJiraGave(t *testing.T) {
	ctx := context.Background()
	s := newStore(confluence.NewMemorySpace(), memSettings{})
	w := synced("10001", "alice", "2026-12-10T09:00:00.000+0000", "")
	w.Summary = "Checkout flow"
	if err := s.Carry(ctx, []backend.LoggedWork{w}); err != nil {
		t.Fatalf("Carry: %v", err)
	}
	got, _ := s.WorklogsBy(ctx, "2026-12-10", "2026-12-10")
	if len(got) != 1 || got[0].Summary != "Checkout flow" {
		t.Fatalf("summary read back = %+v, want Checkout flow", got)
	}
}

func TestAddKeepsTheSummaryTheIssueCacheGives(t *testing.T) {
	ctx := context.Background()
	s := newStore(confluence.NewMemorySpace(), memSettings{})
	s.Summaries = func(_ context.Context, key string) string {
		if key == "PROJ-1" {
			return "Checkout flow"
		}
		return ""
	}
	if err := s.Add(ctx, "PROJ-1", draft("2026-12-10T09:00:00.000+0000", "1h", 3600, "")); err != nil {
		t.Fatalf("Add: %v", err)
	}
	got, _ := s.WorklogsBy(ctx, "2026-12-10", "2026-12-10")
	if len(got) != 1 || got[0].Summary != "Checkout flow" {
		t.Fatalf("summary read back = %+v, want Checkout flow", got)
	}
}

// A sync in page mode stores what the page holds, and the next sync hands
// that back to Carry. Those entries are already on the page.
func TestCarryDoesNotAddAgainWhatWasReadFromThePage(t *testing.T) {
	ctx := context.Background()
	s := newStore(confluence.NewMemorySpace(), memSettings{})
	if err := s.Carry(ctx, []backend.LoggedWork{synced("10001", "alice", "2026-12-10T09:00:00.000+0000", "from Jira")}); err != nil {
		t.Fatalf("Carry: %v", err)
	}
	if err := s.Add(ctx, "PROJ-2", draft("2026-12-10T11:00:00.000+0000", "2h", 7200, "on the page")); err != nil {
		t.Fatalf("Add: %v", err)
	}
	for range 3 {
		onPage, err := s.WorklogsBy(ctx, "2026-12-10", "2026-12-10")
		if err != nil {
			t.Fatalf("WorklogsBy: %v", err)
		}
		if err := s.Carry(ctx, onPage); err != nil {
			t.Fatalf("Carry: %v", err)
		}
	}
	got, err := s.WorklogsBy(ctx, "2026-12-10", "2026-12-10")
	if err != nil {
		t.Fatalf("WorklogsBy: %v", err)
	}
	if len(got) != 2 {
		t.Fatalf("page holds %d entries after carrying its own back, want 2: %+v", len(got), got)
	}
}
