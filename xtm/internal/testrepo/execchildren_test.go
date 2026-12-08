package testrepo_test

import (
	"strings"
	"testing"

	"agile-suite/xtm/internal/testrepo"
)

// seedExecs caches the given Test Executions with no members.
func seedExecs(t *testing.T, repo *testrepo.Repository, keys ...string) {
	t.Helper()
	cs := make([]testrepo.Container, len(keys))
	for i, k := range keys {
		cs[i] = testrepo.Container{Key: k, Kind: "testexec", Summary: k + " summary"}
	}
	if err := repo.UpsertContainers("p1", cs); err != nil {
		t.Fatalf("seed executions: %v", err)
	}
}

func childKeys(t *testing.T, repo *testrepo.Repository, parent string) []string {
	t.Helper()
	children, err := repo.ListExecChildren("p1", parent)
	if err != nil {
		t.Fatalf("list children of %s: %v", parent, err)
	}
	keys := make([]string, len(children))
	for i, c := range children {
		keys[i] = c.Key
	}
	return keys
}

func pendingTypes(t *testing.T, repo *testrepo.Repository) []string {
	t.Helper()
	changes, err := repo.ListPendingChanges("p1")
	if err != nil {
		t.Fatalf("list pending: %v", err)
	}
	var out []string
	for _, c := range changes {
		out = append(out, c.EntityType+":"+c.EntityKey+"="+c.AfterVal)
	}
	return out
}

func TestExecChildLinkTypeIsPerProfile(t *testing.T) {
	repo := newRepo(t)
	if got, err := repo.ExecChildLinkType("p1"); err != nil || got != "" {
		t.Fatalf("unset link type = %q, %v; want empty", got, err)
	}
	if err := repo.SetExecChildLinkType("p1", "Hierarchy"); err != nil {
		t.Fatalf("set: %v", err)
	}
	if got, _ := repo.ExecChildLinkType("p1"); got != "Hierarchy" {
		t.Errorf("p1 link type = %q, want Hierarchy", got)
	}
	if got, _ := repo.ExecChildLinkType("p2"); got != "" {
		t.Errorf("p2 link type = %q, want empty: the setting is per profile", got)
	}
}

// TestAddingThenRemovingAChildBeforeCommitLeavesNothing: the add and the
// remove cancel in the journal, the way test membership does.
func TestAddingThenRemovingAChildBeforeCommitLeavesNothing(t *testing.T) {
	repo := newRepo(t)
	seedExecs(t, repo, "QA-1", "QA-2")

	res, err := repo.AddExecChildren("p1", "QA-1", []string{"QA-2"})
	if err != nil {
		t.Fatalf("add: %v", err)
	}
	if len(res.Changed) != 1 {
		t.Fatalf("add result = %+v, want QA-2 changed", res)
	}
	if got := childKeys(t, repo, "QA-1"); len(got) != 1 || got[0] != "QA-2" {
		t.Fatalf("children after add = %v, want [QA-2]", got)
	}
	if got := pendingTypes(t, repo); len(got) != 1 || !strings.HasPrefix(got[0], "exec_child_add:QA-1=") || !strings.Contains(got[0], "QA-2") {
		t.Fatalf("pending after add = %v, want one exec_child_add on QA-1 naming QA-2", got)
	}

	if _, err := repo.RemoveExecChildren("p1", "QA-1", []string{"QA-2"}); err != nil {
		t.Fatalf("remove: %v", err)
	}
	if got := childKeys(t, repo, "QA-1"); len(got) != 0 {
		t.Errorf("children after remove = %v, want none", got)
	}
	if got := pendingTypes(t, repo); len(got) != 0 {
		t.Errorf("pending after add+remove = %v, want none", got)
	}
}

// TestAddingAChildThatMakesALoopIsRefused: QA-1 holds QA-2 holds QA-3, so QA-1
// under QA-3 would make QA-1 its own descendant. An execution is also never
// its own child.
func TestAddingAChildThatMakesALoopIsRefused(t *testing.T) {
	repo := newRepo(t)
	seedExecs(t, repo, "QA-1", "QA-2", "QA-3")
	if err := repo.ReplaceExecChildLinks("p1", []testrepo.ExecChildLink{
		{ParentKey: "QA-1", ChildKey: "QA-2", LinkID: "10"},
		{ParentKey: "QA-2", ChildKey: "QA-3", LinkID: "11"},
	}); err != nil {
		t.Fatalf("seed links: %v", err)
	}

	res, err := repo.AddExecChildren("p1", "QA-3", []string{"QA-1", "QA-3"})
	if err != nil {
		t.Fatalf("add: %v", err)
	}
	if len(res.Changed) != 0 || len(res.Refused) != 2 {
		t.Fatalf("result = %+v, want both refused", res)
	}
	for _, r := range res.Refused {
		if r.Reason == "" {
			t.Errorf("refusal of %s carries no message", r.Key)
		}
	}
	if got := childKeys(t, repo, "QA-3"); len(got) != 0 {
		t.Errorf("QA-3 children = %v, want none", got)
	}
	if got := pendingTypes(t, repo); len(got) != 0 {
		t.Errorf("pending = %v, want none after refusals", got)
	}
}

// TestASyncKeepsPendingChildChanges: a sync replaces the synced links, then
// lays the queued add and remove back on top.
func TestASyncKeepsPendingChildChanges(t *testing.T) {
	repo := newRepo(t)
	seedExecs(t, repo, "QA-1", "QA-2", "QA-3")
	if err := repo.ReplaceExecChildLinks("p1", []testrepo.ExecChildLink{{ParentKey: "QA-1", ChildKey: "QA-2", LinkID: "10"}}); err != nil {
		t.Fatalf("seed links: %v", err)
	}
	if _, err := repo.RemoveExecChildren("p1", "QA-1", []string{"QA-2"}); err != nil {
		t.Fatalf("remove: %v", err)
	}
	if _, err := repo.AddExecChildren("p1", "QA-1", []string{"QA-3"}); err != nil {
		t.Fatalf("add: %v", err)
	}

	if err := repo.ReplaceExecChildLinks("p1", []testrepo.ExecChildLink{{ParentKey: "QA-1", ChildKey: "QA-2", LinkID: "10"}}); err != nil {
		t.Fatalf("resync: %v", err)
	}
	if got := childKeys(t, repo, "QA-1"); len(got) != 1 || got[0] != "QA-3" {
		t.Errorf("children after resync = %v, want [QA-3]", got)
	}
}

// TestDiscardingAQueuedChildPutsTheSyncedStateBack covers both directions.
func TestDiscardingAQueuedChildPutsTheSyncedStateBack(t *testing.T) {
	repo := newRepo(t)
	seedExecs(t, repo, "QA-1", "QA-2", "QA-3")
	if err := repo.ReplaceExecChildLinks("p1", []testrepo.ExecChildLink{{ParentKey: "QA-1", ChildKey: "QA-2", LinkID: "10"}}); err != nil {
		t.Fatalf("seed links: %v", err)
	}
	if _, err := repo.RemoveExecChildren("p1", "QA-1", []string{"QA-2"}); err != nil {
		t.Fatalf("remove: %v", err)
	}
	if _, err := repo.AddExecChildren("p1", "QA-1", []string{"QA-3"}); err != nil {
		t.Fatalf("add: %v", err)
	}
	if _, err := repo.DiscardAllPendingChanges("p1"); err != nil {
		t.Fatalf("discard: %v", err)
	}
	if got := childKeys(t, repo, "QA-1"); len(got) != 1 || got[0] != "QA-2" {
		t.Errorf("children after discard = %v, want [QA-2]", got)
	}
}

// TestAnExecutionsRollupIncludesItsChildrenAllTheWayDown: QA-1 holds QA-2,
// which holds QA-3. QA-9 shares a test but sits outside the tree, so its FAIL
// must not reach QA-1's results.
func TestAnExecutionsRollupIncludesItsChildrenAllTheWayDown(t *testing.T) {
	repo := newRepo(t)
	seedExecs(t, repo, "QA-1", "QA-2", "QA-3", "QA-9")
	if err := repo.ReplaceAllContainerLinks("p1", []testrepo.ContainerLink{
		{ContainerKey: "QA-1", TestKey: "T-1", RunStatus: "PASS"},
		{ContainerKey: "QA-2", TestKey: "T-2", RunStatus: "PASS"},
		{ContainerKey: "QA-3", TestKey: "T-1", RunStatus: "FAIL"},
		{ContainerKey: "QA-9", TestKey: "T-2", RunStatus: "FAIL"},
	}); err != nil {
		t.Fatalf("seed members: %v", err)
	}
	if err := repo.ReplaceExecChildLinks("p1", []testrepo.ExecChildLink{
		{ParentKey: "QA-1", ChildKey: "QA-2", LinkID: "10"},
		{ParentKey: "QA-2", ChildKey: "QA-3", LinkID: "11"},
	}); err != nil {
		t.Fatalf("seed links: %v", err)
	}

	roll, err := repo.GetRunRollup("p1", "QA-1")
	if err != nil {
		t.Fatalf("rollup: %v", err)
	}
	want := testrepo.RunRollup{Passed: 1, Failed: 1, Total: 2, ExecCount: 3}
	if roll != want {
		t.Errorf("QA-1 rollup = %+v, want %+v (T-1 fails in QA-3, T-2 passes in QA-2)", roll, want)
	}

	children, err := repo.ListExecChildren("p1", "QA-1")
	if err != nil {
		t.Fatalf("children: %v", err)
	}
	if len(children) != 1 || children[0].Summary != "QA-2 summary" || children[0].Rollup.Total != 2 || children[0].Rollup.Failed != 1 {
		t.Errorf("QA-1 children = %+v, want QA-2 with its own subtree's results", children)
	}

	breakdown, err := repo.GetRunRollupBreakdown("p1", "QA-1")
	if err != nil {
		t.Fatalf("breakdown: %v", err)
	}
	for _, m := range breakdown {
		for _, run := range m.Runs {
			if run.ExecKey == "QA-9" {
				t.Errorf("breakdown of %s reaches QA-9, which is outside QA-1's tree", m.TestKey)
			}
		}
	}
	if len(breakdown) != 2 {
		t.Errorf("breakdown has %d members, want 2", len(breakdown))
	}
}

// TestALoopAlreadyInJiraDoesNotHangTheRollup: someone can link a cycle by hand
// in Jira, so the read side must terminate on one.
func TestALoopAlreadyInJiraDoesNotHangTheRollup(t *testing.T) {
	repo := newRepo(t)
	seedExecs(t, repo, "QA-1", "QA-2")
	if err := repo.ReplaceAllContainerLinks("p1", []testrepo.ContainerLink{{ContainerKey: "QA-2", TestKey: "T-1", RunStatus: "PASS"}}); err != nil {
		t.Fatalf("seed members: %v", err)
	}
	if err := repo.ReplaceExecChildLinks("p1", []testrepo.ExecChildLink{
		{ParentKey: "QA-1", ChildKey: "QA-2", LinkID: "10"},
		{ParentKey: "QA-2", ChildKey: "QA-1", LinkID: "11"},
	}); err != nil {
		t.Fatalf("seed links: %v", err)
	}
	roll, err := repo.GetRunRollup("p1", "QA-1")
	if err != nil {
		t.Fatalf("rollup: %v", err)
	}
	if roll.Passed != 1 || roll.Total != 1 || roll.ExecCount != 1 {
		t.Errorf("rollup over a loop = %+v, want T-1 passed in the one execution that ran it", roll)
	}
}
