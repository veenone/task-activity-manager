package demo_test

import (
	"context"
	"testing"

	"agile-suite/tam/internal/backend"
	demobackend "agile-suite/tam/internal/backend/demo"
)

func projectsOf(issues []backend.Issue) map[string]int {
	out := map[string]int{}
	for _, iss := range issues {
		out[iss.Project]++
	}
	return out
}

// A search names the projects it wants, and a demo profile with no extra
// project still answers with its own project's rows alone (#699).
func TestDemoSearchAnswersOnlyTheProjectsNamed(t *testing.T) {
	b := demobackend.New("PLAT", "OPS")
	ctx := context.Background()
	both, _, _ := b.SearchIssuesPage(ctx, []string{"PLAT", "OPS"}, "", "", 0, 1000)
	if got := projectsOf(both); got["PLAT"] != 60 || got["OPS"] != 8 || len(got) != 2 {
		t.Errorf("both projects = %v", got)
	}
	opsOnly, total, _ := b.SearchIssuesPage(ctx, []string{"OPS"}, "", "", 0, 1000)
	if got := projectsOf(opsOnly); len(got) != 1 || got["OPS"] != 8 || total != 8 {
		t.Errorf("OPS only = %v (total %d)", got, total)
	}
	alone, _, _ := demobackend.New("PLAT").SearchIssuesPage(ctx, []string{"PLAT"}, "", "", 0, 1000)
	if got := projectsOf(alone); got["PLAT"] != 60 || len(got) != 1 {
		t.Errorf("a profile with no extras = %v", got)
	}
}

func TestDemoReleasesAndComponentsAreAnsweredPerProject(t *testing.T) {
	b := demobackend.New("PLAT", "OPS")
	ctx := context.Background()
	ops, _ := b.ProjectVersions(ctx, "OPS")
	plat, _ := b.ProjectVersions(ctx, "PLAT")
	if len(ops) != 3 || len(plat) != 4 {
		t.Fatalf("OPS releases %d, PLAT releases %d", len(ops), len(plat))
	}
	opsC, _ := b.ProjectComponents(ctx, "OPS")
	platC, _ := b.ProjectComponents(ctx, "PLAT")
	if len(opsC) != 2 || len(platC) != 5 {
		t.Fatalf("OPS components %d, PLAT components %d", len(opsC), len(platC))
	}
}

func TestDemoBoardCardsStayWithinTheProjectsAsked(t *testing.T) {
	b := demobackend.New("PLAT", "OPS")
	keys, err := b.BoardIssueKeys(context.Background(), 1, "", "PLAT")
	if err != nil {
		t.Fatal(err)
	}
	for _, k := range keys {
		if len(k) > 4 && k[:4] == "OPS-" {
			t.Errorf("an OPS card %s was on PLAT's board read", k)
		}
	}
}
