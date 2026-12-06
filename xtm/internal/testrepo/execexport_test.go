package testrepo_test

import (
	"errors"
	"strings"
	"testing"

	"agile-suite/xtm/internal/backend"
	"agile-suite/xtm/internal/testrepo"
)

// seedExecExport turns the plan seed's execution into one with three members,
// run details on the first, and a link to the plan.
func seedExecExport(t *testing.T) *testrepo.Repository {
	t.Helper()
	repo := seedPlanExport(t)
	if err := repo.UpsertContainers("p1", []testrepo.Container{
		{Key: "QA-200", Kind: "testexec", Summary: "Nightly", Status: "Open", Environments: []string{"Chrome", "QA"}},
	}); err != nil {
		t.Fatalf("seed execution: %v", err)
	}
	if err := repo.UpsertContainerLinks("p1", []testrepo.ContainerLink{
		{ContainerKey: "QA-200", TestKey: "QA-1", RunStatus: "FAIL"},
		{ContainerKey: "QA-200", TestKey: "QA-2", RunStatus: "PASS"},
		{ContainerKey: "QA-200", TestKey: "OTHER-9", RunStatus: "PASS"},
	}); err != nil {
		t.Fatalf("seed members: %v", err)
	}
	if err := repo.ReplaceExecPlans("p1", "QA-200", []string{"QA-100"}); err != nil {
		t.Fatalf("seed exec plan: %v", err)
	}
	if err := repo.ReplaceRunsForExec("p1", "QA-200", []testrepo.TestRunRow{{
		ExecKey: "QA-200", TestKey: "QA-1", RunStatus: "FAIL", ExecutedBy: "kim", Environment: "Chrome",
		StartedAt: "2026-12-01T09:00:00Z", FinishedAt: "2026-12-01T09:05:00Z",
		Defects: `["QA-900","QA-901"]`, Comment: "button dead",
	}}); err != nil {
		t.Fatalf("seed runs: %v", err)
	}
	return repo
}

func TestExportExecutionWritesRunAndStepResults(t *testing.T) {
	repo := seedExecExport(t)
	results := func(_, execKey, testKey string) ([]backend.RunStepResult, error) {
		if execKey == "QA-200" && testKey == "QA-1" {
			return []backend.RunStepResult{
				{ID: "r1", Rank: 1, Status: "PASS", Action: "Open login page", Expected: "Form shown"},
				{ID: "r2", Rank: 2, Status: "FAIL", Action: "Submit", Data: "user / pass", Expected: "Logged in", Comment: "500 error"},
			}, nil
		}
		return nil, nil
	}
	var progress []int
	data, missing, err := repo.ExportExecutionResults("p1", "QA-200", repo.ListTestSteps, results,
		func(done, total int) { progress = append(progress, done*100+total) })
	if err != nil {
		t.Fatalf("export: %v", err)
	}
	if len(missing) != 0 {
		t.Fatalf("missing = %v", missing)
	}
	rows := exportedRows(t, data, "")
	h := rows[0]
	byKey := map[string]int{}
	for i, r := range rows[1:] {
		if k := cell(t, h, r, "Issue key"); k != "" {
			byKey[k] = i + 1
		}
	}
	first, second := rows[byKey["QA-1"]], rows[byKey["QA-1"]+1]
	for name, want := range map[string]string{
		"Run Status": "FAIL", "Executed By": "kim", "Started": "2026-12-01T09:00:00Z",
		"Finished": "2026-12-01T09:05:00Z", "Run Environment": "Chrome",
		"Defects": "QA-900, QA-901", "Run Comment": "button dead",
		"Action": "Open login page", "Step Status": "PASS", "Step Comment": "",
		"Test Repository Path": "/Auth", "Pre-Conditions": "QA-50",
	} {
		if got := cell(t, h, first, name); got != want {
			t.Errorf("%s = %q, want %q", name, got, want)
		}
	}
	if got := cell(t, h, second, "Step Status"); got != "FAIL" {
		t.Errorf("second step status = %q", got)
	}
	if got := cell(t, h, second, "Step Comment"); got != "500 error" {
		t.Errorf("second step comment = %q", got)
	}
	// A test with no step results keeps its rows, result columns empty.
	noResults := rows[byKey["QA-2"]]
	if cell(t, h, noResults, "Run Status") != "PASS" || cell(t, h, noResults, "Step Status") != "" {
		t.Errorf("QA-2 row = %v", noResults)
	}
	if _, ok := byKey["OTHER-9"]; !ok {
		t.Error("the member from another project is missing")
	}

	summary := exportedRows(t, data, "Test Execution")
	for name, want := range map[string]string{
		"Issue key": "QA-200", "Summary": "Nightly", "Status": "Open", "Environments": "Chrome, QA",
		"Test Plans": "QA-100", "Tests": "3", "Tests FAIL": "1", "Tests PASS": "2",
	} {
		if got := cell(t, summary[0], summary[1], name); got != want {
			t.Errorf("summary %s = %q, want %q", name, got, want)
		}
	}
	if len(progress) != 3 || progress[2] != 303 {
		t.Errorf("progress = %v, want one call per test ending at 3 of 3", progress)
	}
}

func TestExportExecutionFinishesWhenOneTestsResultsCannotBeRead(t *testing.T) {
	repo := seedExecExport(t)
	results := func(_, _, testKey string) ([]backend.RunStepResult, error) {
		switch testKey {
		case "QA-1":
			return nil, errors.New("xray 500")
		case "QA-2":
			return nil, backend.ErrUnsupported // nothing to read is not a failure
		}
		return nil, nil
	}
	data, missing, err := repo.ExportExecutionResults("p1", "QA-200", repo.ListTestSteps, results, nil)
	if err != nil {
		t.Fatalf("export: %v", err)
	}
	if strings.Join(missing, ",") != "QA-1" {
		t.Fatalf("missing = %v, want QA-1", missing)
	}
	rows := exportedRows(t, data, "")
	actions := 0
	for _, r := range rows[1:] {
		if a := cell(t, rows[0], r, "Action"); a == "Open login page" || a == "Submit" {
			actions++
		}
	}
	if actions != 2 {
		t.Errorf("QA-1 kept %d of its 2 step rows", actions)
	}
}

func TestExportExecutionRefusesAPlan(t *testing.T) {
	repo := seedExecExport(t)
	none := func(_, _, _ string) ([]backend.RunStepResult, error) { return nil, nil }
	if _, _, err := repo.ExportExecutionResults("p1", "QA-100", repo.ListTestSteps, none, nil); err == nil {
		t.Fatal("a Test Plan was exported as an execution")
	}
}
