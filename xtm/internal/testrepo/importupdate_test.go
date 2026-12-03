package testrepo_test

import (
	"testing"

	"agile-suite/xtm/internal/testrepo"
)

// sheetMapping maps every column of the test sheet layout, as the import
// dialog does when it auto-maps an exported workbook.
var sheetMapping = testrepo.ImportMapping{
	Key: "Issue key", Summary: "Summary", Description: "Description", Priority: "Priority",
	Labels: "Labels", Components: "Component/s", Folder: "Test Repository Path",
	TestType: "Test Type", Action: "Action", Data: "Data", Expected: "Expected Result",
}

const sheetHeader = "Issue key,Summary,Description,Priority,Labels,Component/s,Test Repository Path,Test Type,Action,Data,Expected Result\n"

// seedUpdateTarget caches QA-1 with two steps, as a sync and a detail-panel
// open would leave it.
func seedUpdateTarget(t *testing.T) *testrepo.Repository {
	t.Helper()
	repo := newRepo(t)
	if err := repo.UpsertTests("p1", []testrepo.TestCase{{
		Key: "QA-1", ID: "1", Summary: "Login works", Description: "Check login",
		Status: "Open", Priority: "High", Labels: []string{"smoke"}, FolderID: "/Auth", ExecType: "Manual",
		Updated: "2026-01-01T00:00:00Z",
	}}); err != nil {
		t.Fatalf("seed test: %v", err)
	}
	if err := repo.SetTestSteps("p1", "QA-1", []testrepo.Step{
		{XrayID: "s1", Index: 1, Action: "Open login page", Expected: "Form shown"},
		{XrayID: "s2", Index: 2, Action: "Submit", Expected: "Logged in"},
	}); err != nil {
		t.Fatalf("seed steps: %v", err)
	}
	return repo
}

func importSheet(t *testing.T, repo *testrepo.Repository, csv string, dryRun bool) testrepo.ImportResult {
	t.Helper()
	res, err := repo.ImportTests("p1", "PROJ", recordsOf(t, sheetHeader+csv), sheetMapping, dryRun, false, repo.ListTestSteps)
	if err != nil {
		t.Fatalf("import: %v", err)
	}
	return res
}

func pendingOf(t *testing.T, repo *testrepo.Repository) map[string]int {
	t.Helper()
	changes, err := repo.ListPendingChanges("p1")
	if err != nil {
		t.Fatalf("pending: %v", err)
	}
	out := map[string]int{}
	for _, c := range changes {
		out[c.EntityType+":"+c.Field]++
	}
	return out
}

func TestImportRowWithExistingKeyQueuesAFieldEditNotACreate(t *testing.T) {
	repo := seedUpdateTarget(t)

	res := importSheet(t, repo, "QA-1,Login still works,,,,,,,,,\n", false)

	if res.Created != 0 || res.Updated != 1 {
		t.Errorf("created %d, updated %d; want 0 and 1", res.Created, res.Updated)
	}
	got, _ := repo.GetTest("p1", "QA-1")
	if got.Summary != "Login still works" {
		t.Errorf("summary = %q, want Login still works", got.Summary)
	}
	if p := pendingOf(t, repo); p["test_case:summary"] != 1 || p["test_create:test"] != 0 {
		t.Errorf("pending = %v, want one summary edit and no create", p)
	}
}

func TestImportUpdateLeavesFieldsWithEmptyCellsAlone(t *testing.T) {
	repo := seedUpdateTarget(t)

	importSheet(t, repo, "QA-1,Login works,,Low,,,,,,,\n", false)

	got, _ := repo.GetTest("p1", "QA-1")
	if got.Description != "Check login" || got.Priority != "Low" {
		t.Errorf("description %q, priority %q; want Check login kept and Low set", got.Description, got.Priority)
	}
}

func TestImportUpdateDiffsStepsByPosition(t *testing.T) {
	repo := seedUpdateTarget(t)
	csv := "QA-1,Login works,,,,,,,Open login page,,Form shown\n" +
		",,,,,,,,Submit,user / pass,Logged in\n" +
		",,,,,,,,Log out,,Login page shown\n"

	res := importSheet(t, repo, csv, false)

	if len(res.Rows) != 1 || res.Rows[0].StepsChanged != 1 || res.Rows[0].StepsAdded != 1 || res.Rows[0].StepsRemoved != 0 {
		t.Fatalf("rows = %+v, want one update with 1 changed and 1 added step", res.Rows)
	}
	steps, _ := repo.ListTestSteps("p1", "QA-1")
	if len(steps) != 3 || steps[1].Data != "user / pass" || steps[2].Action != "Log out" {
		t.Errorf("steps = %+v, want step 2 data set and Log out appended", steps)
	}
	if p := pendingOf(t, repo); p["test_step:data"] != 1 || p["test_step_add:step"] != 1 {
		t.Errorf("pending = %v, want one step edit and one step add", p)
	}
}

func TestImportUpdateDeletesStepsPastTheEndOfTheSheet(t *testing.T) {
	repo := seedUpdateTarget(t)

	res := importSheet(t, repo, "QA-1,Login works,,,,,,,Open login page,,Form shown\n", false)

	if res.Rows[0].StepsRemoved != 1 {
		t.Errorf("row plan = %+v, want 1 step removed", res.Rows[0])
	}
	if p := pendingOf(t, repo); p["test_step_delete:step"] != 1 {
		t.Errorf("pending = %v, want one step delete", p)
	}
}

func TestImportUpdateWithoutStepRowsKeepsTheSteps(t *testing.T) {
	repo := seedUpdateTarget(t)

	importSheet(t, repo, "QA-1,Login works,,Low,,,,,,,\n", false)

	steps, _ := repo.ListTestSteps("p1", "QA-1")
	if len(steps) != 2 {
		t.Errorf("steps = %d, want the 2 existing steps kept", len(steps))
	}
}

func TestImportDryRunPlansWithoutQueuing(t *testing.T) {
	repo := seedUpdateTarget(t)
	csv := "QA-1,Login works,,Low,,,,,Open login page,,Form shown\n" +
		",New test,Fresh,Medium,,,,,,,\n"

	res := importSheet(t, repo, csv, true)

	if len(res.Rows) != 2 || res.Rows[0].Action != "update" || res.Rows[1].Action != "create" {
		t.Fatalf("rows = %+v, want an update then a create", res.Rows)
	}
	if f := res.Rows[0].Fields; len(f) != 1 || f[0] != "Priority" {
		t.Errorf("changed fields = %v, want [Priority]", f)
	}
	if res.Rows[0].StepsRemoved != 1 {
		t.Errorf("planned removals = %d, want 1", res.Rows[0].StepsRemoved)
	}
	if p := pendingOf(t, repo); len(p) != 0 {
		t.Errorf("pending = %v, want nothing queued on a dry run", p)
	}
}

func TestImportUpdateRejectsUnknownAndUncommittedKeys(t *testing.T) {
	repo := seedUpdateTarget(t)
	if _, err := repo.ImportTests("p1", "PROJ", recordsOf(t, "Summary\nDraft\n"), testrepo.ImportMapping{Summary: "Summary"}, false, false, nil); err != nil {
		t.Fatalf("seed draft: %v", err)
	}

	res := importSheet(t, repo, "QA-404,Ghost,,,,,,,,,\nNEW-1,Draft edit,,,,,,,,,\n", false)

	if res.Updated != 0 || res.Skipped != 2 || len(res.Errors) != 2 {
		t.Errorf("result = %+v, want both rows skipped with an error each", res)
	}
}

func TestImportUpdateSkipsATestThatCallsAnother(t *testing.T) {
	repo := seedUpdateTarget(t)
	if err := repo.SetTestSteps("p1", "QA-1", []testrepo.Step{{XrayID: "s1", Index: 1, CalledTestKey: "QA-9"}}); err != nil {
		t.Fatalf("seed called step: %v", err)
	}

	res := importSheet(t, repo, "QA-1,Login works,,,,,,,Open login page,,Form shown\n", false)

	if res.Updated != 0 || len(res.Errors) != 1 || res.Errors[0].Row != 2 {
		t.Errorf("result = %+v, want row 2 reported and skipped", res)
	}
}

func TestImportUpdateRejectsAKeyListedTwice(t *testing.T) {
	repo := seedUpdateTarget(t)

	res := importSheet(t, repo, "QA-1,Login works,,Low,,,,,,,\nQA-1,Again,,,,,,,,,\n", false)

	if res.Updated != 1 || len(res.Errors) != 1 || res.Errors[0].Row != 3 {
		t.Errorf("result = %+v, want the second QA-1 row (row 3) rejected", res)
	}
}

func TestImportUpdateReadsStepsThroughTheSource(t *testing.T) {
	repo := seedUpdateTarget(t)
	// The cache holds no steps for QA-1 until the source is asked, as when the
	// detail panel was never opened. Reading the empty cache would add every
	// sheet step on top of the ones Jira already has.
	if err := repo.SetTestSteps("p1", "QA-1", nil); err != nil {
		t.Fatalf("clear steps: %v", err)
	}
	fetch := func(profileID, key string) ([]testrepo.Step, error) {
		if err := repo.SetTestSteps(profileID, key, []testrepo.Step{{XrayID: "s1", Index: 1, Action: "Open login page", Expected: "Form shown"}}); err != nil {
			return nil, err
		}
		return repo.ListTestSteps(profileID, key)
	}

	res, err := repo.ImportTests("p1", "PROJ", recordsOf(t, sheetHeader+"QA-1,Login works,,,,,,,Open login page,,Form shown\n"), sheetMapping, false, false, fetch)
	if err != nil {
		t.Fatalf("import: %v", err)
	}

	if res.Rows[0].Action != "unchanged" {
		t.Errorf("row plan = %+v, want unchanged once the fetched step matches", res.Rows[0])
	}
}
