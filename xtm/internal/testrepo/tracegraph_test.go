package testrepo_test

import (
	"strings"
	"testing"

	"agile-suite/xtm/internal/testrepo"
)

// seedTraceRepo is seedReqRepo plus an execution tree: QA-TE-1 (where the runs
// are) is a sub-task execution of story PRD-S-1 and is held by QA-TE-2, which
// QA-TE-3 holds in turn. QA-4 runs in QA-TE-9 and covers nothing.
func seedTraceRepo(t *testing.T) *testrepo.Repository {
	t.Helper()
	repo := seedReqRepo(t)
	if err := repo.UpsertContainers("p1", []testrepo.Container{
		{Key: "QA-TE-1", Kind: "testexec", Summary: "Cycle 1", ParentKey: "PRD-S-1", ParentSummary: "Story one"},
		{Key: "QA-TE-2", Kind: "testexec", Summary: "Release"},
		{Key: "QA-TE-3", Kind: "testexec", Summary: "Programme"},
		{Key: "QA-TE-9", Kind: "testexec", Summary: "Other"},
	}); err != nil {
		t.Fatalf("seed execs: %v", err)
	}
	if err := repo.ReplaceAllContainerLinks("p1", []testrepo.ContainerLink{
		{ContainerKey: "QA-TE-1", TestKey: "QA-1", RunStatus: "PASS"},
		{ContainerKey: "QA-TE-1", TestKey: "QA-2", RunStatus: "FAIL"},
		{ContainerKey: "QA-TE-1", TestKey: "QA-3", RunStatus: "EXECUTING"},
		{ContainerKey: "QA-TE-9", TestKey: "QA-4", RunStatus: "BLOCKED"},
	}); err != nil {
		t.Fatalf("seed runs: %v", err)
	}
	if err := repo.ReplaceExecChildLinks("p1", []testrepo.ExecChildLink{
		{ParentKey: "QA-TE-2", ChildKey: "QA-TE-1", LinkID: "1"},
		{ParentKey: "QA-TE-3", ChildKey: "QA-TE-2", LinkID: "2"},
	}); err != nil {
		t.Fatalf("seed exec tree: %v", err)
	}
	return repo
}

func edgeSet(g testrepo.TraceGraph) map[string]string {
	out := map[string]string{}
	for _, e := range g.Edges {
		out[e.Kind+" "+e.Source+">"+e.Target] = e.Status
	}
	return out
}

func nodeByID(g testrepo.TraceGraph) map[string]testrepo.TraceNode {
	out := map[string]testrepo.TraceNode{}
	for _, n := range g.Nodes {
		out[n.ID] = n
	}
	return out
}

func TestTraceGraphLinksRequirementsTestsRunsAndHolders(t *testing.T) {
	repo := seedTraceRepo(t)
	g, err := repo.GetTraceGraph("p1", "QA", testrepo.TraceFilter{CrossMembers: true})
	if err != nil {
		t.Fatalf("trace graph: %v", err)
	}
	nodes := nodeByID(g)
	for id, kind := range map[string]string{
		"req:PRD-10": "requirement", "req:PRD-12": "requirement",
		"test:QA-1": "test", "test:QA-4": "test",
		"exec:QA-TE-1": "execution", "exec:QA-TE-2": "execution", "exec:QA-TE-3": "execution",
		"story:PRD-S-1": "story",
	} {
		if nodes[id].Kind != kind {
			t.Errorf("node %s kind = %q, want %q", id, nodes[id].Kind, kind)
		}
	}
	// Key and summary come apart, so the frontend joins them without a dash.
	if n := nodes["req:PRD-10"]; n.Key != "PRD-10" || n.Summary != "Auth works" || n.Status != testrepo.CoverageFailed {
		t.Errorf("req:PRD-10 = %+v", n)
	}
	if n := nodes["story:PRD-S-1"]; n.Summary != "Story one" {
		t.Errorf("story summary = %q", n.Summary)
	}
	if n := nodes["test:QA-2"]; n.Status != "FAIL" {
		t.Errorf("test:QA-2 consolidated status = %q, want FAIL", n.Status)
	}
	for _, n := range g.Nodes {
		if strings.Contains(n.Summary, "—") {
			t.Errorf("node %s summary carries an em dash: %q", n.ID, n.Summary)
		}
	}
	edges := edgeSet(g)
	want := map[string]string{
		"covers req:PRD-10>test:QA-1":        "",
		"ran test:QA-2>exec:QA-TE-1":         "FAIL",
		"ran test:QA-4>exec:QA-TE-9":         "BLOCKED",
		"subtask exec:QA-TE-1>story:PRD-S-1": "",
		"holds exec:QA-TE-1>exec:QA-TE-2":    "",
		"holds exec:QA-TE-2>exec:QA-TE-3":    "",
	}
	for k, status := range want {
		got, ok := edges[k]
		if !ok {
			t.Errorf("missing edge %s; edges %v", k, edges)
			continue
		}
		if got != status {
			t.Errorf("edge %s status = %q, want %q", k, got, status)
		}
	}
	// The uncovered requirement is drawn with no edge; the view adds its gap.
	for k := range edges {
		if strings.Contains(k, "req:PRD-12") {
			t.Errorf("uncovered requirement has edge %s", k)
		}
	}
}

func TestTraceGraphFilters(t *testing.T) {
	repo := seedTraceRepo(t)

	byReq, err := repo.GetTraceGraph("p1", "QA", testrepo.TraceFilter{Requirements: []string{"PRD-11"}, CrossMembers: true})
	if err != nil {
		t.Fatalf("by requirement: %v", err)
	}
	nodes := nodeByID(byReq)
	if _, ok := nodes["test:QA-3"]; !ok {
		t.Errorf("requirement filter dropped its own test: %v", nodes)
	}
	for _, gone := range []string{"req:PRD-10", "test:QA-1", "test:QA-4", "exec:QA-TE-9"} {
		if _, ok := nodes[gone]; ok {
			t.Errorf("requirement filter kept %s", gone)
		}
	}

	byExec, err := repo.GetTraceGraph("p1", "QA", testrepo.TraceFilter{Executions: []string{"QA-TE-9"}, CrossMembers: true})
	if err != nil {
		t.Fatalf("by execution: %v", err)
	}
	nodes = nodeByID(byExec)
	if _, ok := nodes["test:QA-4"]; !ok {
		t.Errorf("execution filter dropped QA-4")
	}
	for _, gone := range []string{"req:PRD-10", "req:PRD-12", "exec:QA-TE-1", "exec:QA-TE-2"} {
		if _, ok := nodes[gone]; ok {
			t.Errorf("execution filter kept %s", gone)
		}
	}

	// A parent filter matches a story or any execution above the run's.
	for _, parent := range []string{"PRD-S-1", "QA-TE-3"} {
		byParent, err := repo.GetTraceGraph("p1", "QA", testrepo.TraceFilter{Parents: []string{parent}, CrossMembers: true})
		if err != nil {
			t.Fatalf("by parent %s: %v", parent, err)
		}
		nodes = nodeByID(byParent)
		if _, ok := nodes["exec:QA-TE-1"]; !ok {
			t.Errorf("parent %s dropped QA-TE-1", parent)
		}
		if _, ok := nodes["exec:QA-TE-9"]; ok {
			t.Errorf("parent %s kept QA-TE-9", parent)
		}
	}
}

func TestTraceGraphWithoutNestingHasNoHoldsEdges(t *testing.T) {
	repo := seedReqRepo(t)
	g, err := repo.GetTraceGraph("p1", "QA", testrepo.TraceFilter{CrossMembers: true})
	if err != nil {
		t.Fatalf("trace graph: %v", err)
	}
	for _, e := range g.Edges {
		if e.Kind == "holds" {
			t.Errorf("unexpected holds edge %+v", e)
		}
	}
	if len(g.Nodes) == 0 {
		t.Fatal("graph is empty")
	}
}
