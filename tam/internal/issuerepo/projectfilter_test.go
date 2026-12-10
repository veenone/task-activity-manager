package issuerepo_test

import (
	"context"
	"reflect"
	"sort"
	"testing"
	"time"

	"agile-suite/tam/internal/backend"
	"agile-suite/tam/internal/issuerepo"
)

func twoProjectIssues() []backend.Issue {
	return append(sample(),
		backend.Issue{Key: "OPS-1", ID: "10", Project: "OPS", Type: "epic", Summary: "ops epic", Status: "In Progress"},
		backend.Issue{Key: "OPS-2", ID: "11", Project: "OPS", Type: "story", Summary: "ops story", Status: "To Do", ParentKey: "OPS-1"},
		backend.Issue{Key: "OPS-3", ID: "12", Project: "OPS", Type: "task", Summary: "ops task", Status: "To Do"})
}

func sortedKeys(issues []backend.Issue) []string {
	out := keysOf(issues)
	sort.Strings(out)
	return out
}

func TestListIssuesNarrowsToTheProjectsAsked(t *testing.T) {
	r := newRepo(t)
	ctx := context.Background()
	if err := r.UpsertPage(ctx, "p1", twoProjectIssues(), time.Now(), false); err != nil {
		t.Fatal(err)
	}
	page, err := r.ListIssues(ctx, "p1", issuerepo.IssueQuery{Projects: []string{"OPS"}, Limit: 50})
	if err != nil {
		t.Fatal(err)
	}
	if got := sortedKeys(page.Issues); !reflect.DeepEqual(got, []string{"OPS-1", "OPS-2", "OPS-3"}) || page.Total != 3 {
		t.Errorf("OPS only = %v (total %d)", got, page.Total)
	}
	all, _ := r.ListIssues(ctx, "p1", issuerepo.IssueQuery{Limit: 50})
	if all.Total != 7 {
		t.Errorf("no project filter listed %d, want all 7", all.Total)
	}
}

func TestEpicTreeNarrowsToTheProjectsAsked(t *testing.T) {
	r := newRepo(t)
	ctx := context.Background()
	if err := r.UpsertPage(ctx, "p1", twoProjectIssues(), time.Now(), false); err != nil {
		t.Fatal(err)
	}
	tree, err := r.EpicTree(ctx, "p1", issuerepo.TreeQuery{Projects: []string{"OPS"}, ShowDone: true})
	if err != nil {
		t.Fatal(err)
	}
	for _, n := range tree.Epics {
		if n.Issue.Project != "OPS" {
			t.Errorf("epic %s of %s is in an OPS-only tree", n.Issue.Key, n.Issue.Project)
		}
	}
	if len(tree.Epics) != 1 || tree.Epics[0].Issue.Key != "OPS-1" {
		t.Errorf("epics = %+v, want OPS-1 alone", tree.Epics)
	}
}
