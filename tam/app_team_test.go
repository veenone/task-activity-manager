package main

import (
	"context"
	"strings"
	"testing"
	"time"

	"agile-suite/core/profile"
	"agile-suite/tam/internal/backend"
	"agile-suite/tam/internal/worklogpage"
)

// seedTeam gives the profile two members with assigned issues, and writes one
// worklog for each on their own page, the way each member's TAM would have.
func seedTeam(t *testing.T) (*App, profile.Profile) {
	t.Helper()
	ctx := context.Background()
	a, p := newTestAppWithRituals(t)
	if err := a.profiles.SetConfluenceConfig(p.ID, profile.ConfluenceConfig{BaseURL: "demo", SpaceKey: "DEMO", RootPageID: "demo-root"}); err != nil {
		t.Fatal(err)
	}
	issues := []backend.Issue{
		{Key: "PLAT-1", ID: "1", Project: "PLAT", Type: backend.TypeTask, Summary: "one", Status: "To Do", AssigneeName: "alice", Updated: "2026-09-01T00:00:00Z"},
		{Key: "PLAT-2", ID: "2", Project: "PLAT", Type: backend.TypeTask, Summary: "two", Status: "To Do", AssigneeName: "bob", Updated: "2026-09-01T00:00:00Z"},
		{Key: "PLAT-3", ID: "3", Project: "PLAT", Type: backend.TypeTask, Summary: "three", Status: "To Do", AssigneeName: "bob", Updated: "2026-09-01T00:00:00Z"},
	}
	if err := a.repo.UpsertPage(ctx, p.ID, issues, time.Now(), false); err != nil {
		t.Fatal(err)
	}
	_, pages, err := a.confluencePages(p)
	if err != nil {
		t.Fatal(err)
	}
	day := time.Now().Format("2006-01-02")
	for _, m := range []struct{ user, key string }{{"alice", "PLAT-1"}, {"bob", "PLAT-2"}} {
		s := worklogpage.Store{Pages: pages, Space: "DEMO", UserKey: "member_" + m.user, Settings: a.repo, ProfileID: p.ID}
		if err := a.repo.SetProfileSetting(ctx, p.ID, "member_"+m.user, m.user); err != nil {
			t.Fatal(err)
		}
		if err := s.Add(ctx, m.key, backend.WorklogDraft{Started: day + "T09:00:00.000+0000", TimeSpent: "1h", Seconds: 3600, Comment: m.user}); err != nil {
			t.Fatal(err)
		}
	}
	return a, p
}

func TestTeamWorklogsNeedsTheLeaderSetting(t *testing.T) {
	a, p := seedTeam(t)
	day := time.Now().Format("2006-01-02")
	if _, err := a.TeamWorklogs(p.ID, day, day); err == nil || !strings.Contains(err.Error(), "team leader") {
		t.Fatalf("TeamWorklogs without the setting = %v, want a refusal that names the leader setting", err)
	}
}

func TestTeamWorklogsLoadsEveryAssigneesEntries(t *testing.T) {
	a, p := seedTeam(t)
	if err := a.repo.SetProfileSetting(context.Background(), p.ID, settingTeamLeader, "1"); err != nil {
		t.Fatal(err)
	}
	day := time.Now().Format("2006-01-02")
	members, err := a.TeamWorklogs(p.ID, day, day)
	if err != nil {
		t.Fatalf("TeamWorklogs: %v", err)
	}
	if len(members) != 2 {
		t.Fatalf("members = %+v, want alice and bob once each", members)
	}
	got := map[string]int{}
	for _, m := range members {
		got[m.User] = len(m.Entries)
	}
	if got["alice"] != 1 || got["bob"] != 1 {
		t.Fatalf("entries per member = %v, want one each", got)
	}
}

// The members' pages are where the profile's own go (#753): a worklog space
// set on the profile is the one the team is read from, not the reports space.
func TestTeamWorklogsReadsTheWorklogSpace(t *testing.T) {
	a, p := seedTeam(t)
	if err := a.profiles.SetConfluenceConfig(p.ID, profile.ConfluenceConfig{BaseURL: "demo", SpaceKey: "DEMO", RootPageID: "demo-root", ReportsSpaceKey: "RPT"}); err != nil {
		t.Fatal(err)
	}
	for key, value := range map[string]string{settingTeamLeader: "1", settingWorklogSpace: "DEMO"} {
		if err := a.repo.SetProfileSetting(context.Background(), p.ID, key, value); err != nil {
			t.Fatal(err)
		}
	}
	day := time.Now().Format("2006-01-02")
	members, err := a.TeamWorklogs(p.ID, day, day)
	if err != nil {
		t.Fatalf("TeamWorklogs: %v", err)
	}
	got := map[string]int{}
	for _, m := range members {
		got[m.User] = len(m.Entries)
	}
	if got["alice"] != 1 || got["bob"] != 1 {
		t.Fatalf("entries per member = %v, want one each from the worklog space", got)
	}
}
