package testrepo_test

import (
	"testing"
)

// #301: a step result decides its iteration's result, as it does in Xray. The
// iteration's result is the one Xray accepts, so the roll-up is journalled
// beside the step and reaches Xray on Commit.
func TestStepResultRollsUpToItsIteration(t *testing.T) {
	repo := newRepo(t)
	if err := repo.ReplaceParameterizedRun("p1", parameterizedRun("QA-1")); err != nil {
		t.Fatalf("seed: %v", err)
	}
	if err := repo.SetIterationStepStatus("p1", "QA-EXEC-1", "QA-1", "iteration-1", "result-1", "FAIL"); err != nil {
		t.Fatalf("step edit: %v", err)
	}
	run, _, _ := repo.ParameterizedRun("p1", "QA-EXEC-1", "QA-1")
	if got := run.Iterations[0]; got.Status != "FAIL" || !got.Uncommitted {
		t.Fatalf("iteration after a failed step = %q (uncommitted %v), want FAIL, uncommitted", got.Status, got.Uncommitted)
	}
	changes, _ := repo.ListPendingChanges("p1")
	var iterationChange bool
	for _, c := range changes {
		if c.EntityType == "test_run_iteration" && c.BeforeVal == "PASS" && c.AfterVal == "FAIL" {
			iterationChange = true
		}
	}
	if len(changes) != 2 || !iterationChange {
		t.Fatalf("pending changes = %+v, want the step and its iteration", changes)
	}

	if err := repo.SetIterationStepStatus("p1", "QA-EXEC-1", "QA-1", "iteration-1", "result-1", "PASS"); err != nil {
		t.Fatalf("step revert: %v", err)
	}
	run, _, _ = repo.ParameterizedRun("p1", "QA-EXEC-1", "QA-1")
	changes, _ = repo.ListPendingChanges("p1")
	if run.Iterations[0].Status != "PASS" || len(changes) != 0 {
		t.Fatalf("after the revert: iteration %q, changes %+v; want PASS and none", run.Iterations[0].Status, changes)
	}
}

// #301: the run's own result is Xray's to derive, so XTM never writes it. While
// iteration results wait for Commit, the store reports what they roll up to
// beside the last value read from Xray, and nothing once they are gone.
func TestUncommittedIterationsPreviewTheRunStatus(t *testing.T) {
	repo := newRepo(t)
	if err := repo.ReplaceParameterizedRun("p1", parameterizedRun("QA-1")); err != nil {
		t.Fatalf("seed: %v", err)
	}
	if err := repo.SetIterationStatus("p1", "QA-EXEC-1", "QA-1", "iteration-2", "PASS"); err != nil {
		t.Fatalf("edit: %v", err)
	}
	run, _, _ := repo.ParameterizedRun("p1", "QA-EXEC-1", "QA-1")
	if run.Status != "FAIL" || run.PendingStatus != "PASS" {
		t.Fatalf("run = status %q, pending %q; want FAIL from Xray and PASS pending", run.Status, run.PendingStatus)
	}

	if err := repo.SetIterationStatus("p1", "QA-EXEC-1", "QA-1", "iteration-2", "FAIL"); err != nil {
		t.Fatalf("revert: %v", err)
	}
	run, _, _ = repo.ParameterizedRun("p1", "QA-EXEC-1", "QA-1")
	if run.PendingStatus != "" {
		t.Fatalf("pending status with nothing uncommitted = %q, want none", run.PendingStatus)
	}
}
