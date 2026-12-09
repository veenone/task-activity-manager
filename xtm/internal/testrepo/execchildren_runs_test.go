package testrepo_test

import (
	"testing"

	"agile-suite/xtm/internal/testrepo"
)

// TestChildRunsComeTaggedWithTheirExecution: QA-1 holds QA-2, which holds
// QA-3, and QA-3 links back to QA-1 by hand in Jira. The parent's flattened
// read lists the runs of QA-2 and QA-3, each naming its execution, never its
// own runs, and terminates on the loop.
func TestChildRunsComeTaggedWithTheirExecution(t *testing.T) {
	repo := newRepo(t)
	seedExecs(t, repo, "QA-1", "QA-2", "QA-3")
	if err := repo.ReplaceAllContainerLinks("p1", []testrepo.ContainerLink{
		{ContainerKey: "QA-1", TestKey: "T-1", RunStatus: "PASS"},
		{ContainerKey: "QA-2", TestKey: "T-2", RunStatus: "FAIL"},
		{ContainerKey: "QA-3", TestKey: "T-1", RunStatus: "BLOCKED"},
	}); err != nil {
		t.Fatalf("seed members: %v", err)
	}
	if err := repo.ReplaceExecChildLinks("p1", []testrepo.ExecChildLink{
		{ParentKey: "QA-1", ChildKey: "QA-2", LinkID: "10"},
		{ParentKey: "QA-2", ChildKey: "QA-3", LinkID: "11"},
		{ParentKey: "QA-3", ChildKey: "QA-1", LinkID: "12"},
	}); err != nil {
		t.Fatalf("seed links: %v", err)
	}

	runs, err := repo.GetChildExecutionRuns("p1", "QA-1")
	if err != nil {
		t.Fatalf("child runs: %v", err)
	}
	got := map[string]string{}
	for _, r := range runs {
		got[r.ExecKey+"/"+r.TestKey] = r.RunStatus
		if r.ExecSummary != r.ExecKey+" summary" {
			t.Errorf("run %s/%s carries summary %q", r.ExecKey, r.TestKey, r.ExecSummary)
		}
	}
	want := map[string]string{"QA-2/T-2": "FAIL", "QA-3/T-1": "BLOCKED"}
	if len(got) != len(want) || len(runs) != len(want) {
		t.Fatalf("child runs = %v, want %v", got, want)
	}
	for k, v := range want {
		if got[k] != v {
			t.Errorf("run %s = %q, want %q", k, got[k], v)
		}
	}
}
