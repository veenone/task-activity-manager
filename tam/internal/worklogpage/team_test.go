package worklogpage_test

import (
	"context"
	"testing"

	"agile-suite/core/confluence"
	"agile-suite/tam/internal/worklogpage"
)

func TestTeamReadsEachMembersPageForTheDays(t *testing.T) {
	ctx := context.Background()
	space := confluence.NewMemorySpace()
	for _, user := range []string{"alice", "bob"} {
		s := worklogpage.Store{Pages: space, Space: "OPS", UserKey: userKey, Settings: memSettings{userKey: user}, ProfileID: "p1"}
		if err := s.Add(ctx, "PROJ-"+user, draft("2026-12-10T09:00:00.000+0000", "1h", 3600, "")); err != nil {
			t.Fatal(err)
		}
	}
	members, err := worklogpage.Team(ctx, space, "OPS", []string{"alice", "bob", "carol"}, "2026-12-10", "2026-12-10")
	if err != nil {
		t.Fatalf("Team: %v", err)
	}
	if len(members) != 3 {
		t.Fatalf("members = %d, want 3", len(members))
	}
	byUser := map[string]worklogpage.Member{}
	for _, m := range members {
		byUser[m.User] = m
	}
	if got := byUser["alice"]; !got.Found || len(got.Entries) != 1 || got.Entries[0].Key != "PROJ-alice" {
		t.Fatalf("alice = %+v, want her one entry", got)
	}
	if got := byUser["bob"]; !got.Found || len(got.Entries) != 1 || got.Entries[0].Key != "PROJ-bob" {
		t.Fatalf("bob = %+v, want his one entry", got)
	}
	if got := byUser["carol"]; got.Found || len(got.Entries) != 0 {
		t.Fatalf("carol = %+v, want no page and no entries", got)
	}
}

func TestTeamKeepsReadingWhenOneMembersPageIsBroken(t *testing.T) {
	ctx := context.Background()
	space := confluence.NewMemorySpace()
	if _, err := space.CreatePage(ctx, "OPS", "", "Worklog 2026 - bob", "<p>hand edited</p>"); err != nil {
		t.Fatal(err)
	}
	s := worklogpage.Store{Pages: space, Space: "OPS", UserKey: userKey, Settings: memSettings{userKey: "alice"}, ProfileID: "p1"}
	if err := s.Add(ctx, "PROJ-1", draft("2026-12-10T09:00:00.000+0000", "1h", 3600, "")); err != nil {
		t.Fatal(err)
	}
	members, err := worklogpage.Team(ctx, space, "OPS", []string{"bob", "alice"}, "2026-12-10", "2026-12-10")
	if err != nil {
		t.Fatalf("Team: %v", err)
	}
	if members[0].User != "bob" || members[0].Problem == "" {
		t.Fatalf("bob = %+v, want a problem recorded", members[0])
	}
	if members[1].User != "alice" || len(members[1].Entries) != 1 || members[1].Problem != "" {
		t.Fatalf("alice = %+v, want her entry and no problem", members[1])
	}
}

func TestTeamRejectsAnUnreadableRange(t *testing.T) {
	if _, err := worklogpage.Team(context.Background(), confluence.NewMemorySpace(), "OPS", []string{"alice"}, "", "2026-12-10"); err == nil {
		t.Fatal("Team with a blank start day = nil error")
	}
}
