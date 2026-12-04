package testrepo_test

import (
	"bytes"
	"testing"

	"github.com/xuri/excelize/v2"

	"agile-suite/xtm/internal/testrepo"
)

// seedPlanExport builds a Test Plan with two local member Tests (one with
// steps and a precondition, one without steps) and one member from another
// project that only the external cache knows, plus an execution that ran the
// first Test so the plan has a consolidated result.
func seedPlanExport(t *testing.T) *testrepo.Repository {
	t.Helper()
	repo := newRepo(t)
	if err := repo.UpsertTests("p1", []testrepo.TestCase{
		{
			Key: "QA-1", ID: "1", Summary: "Login works", Description: "Check login",
			Status: "Open", Priority: "High", Labels: []string{"smoke", "auth"},
			Components: []string{"Frontend", "User Management"}, FolderID: "/Auth",
			ExecType: "Manual", FixVersions: []string{"1.0", "1.1"},
		},
		{Key: "QA-2", ID: "2", Summary: "Logout works", Status: "Done", Priority: "Low", ExecType: "Manual"},
	}); err != nil {
		t.Fatalf("seed tests: %v", err)
	}
	if err := repo.SetTestSteps("p1", "QA-1", []testrepo.Step{
		{XrayID: "s1", Index: 1, Action: "Open login page", Expected: "Form shown"},
		{XrayID: "s2", Index: 2, Action: "Submit", Data: "user / pass", Expected: "Logged in"},
	}); err != nil {
		t.Fatalf("seed steps: %v", err)
	}
	if err := repo.UpsertPreconditions("p1", []testrepo.Precondition{{Key: "QA-50", Summary: "User exists"}}); err != nil {
		t.Fatalf("seed precondition: %v", err)
	}
	if err := repo.CacheTestPreconditionLinks("p1", "QA-1", []string{"QA-50"}); err != nil {
		t.Fatalf("seed precondition link: %v", err)
	}
	if err := repo.UpsertContainers("p1", []testrepo.Container{
		{Key: "QA-100", Kind: "testplan", Summary: "Release 1 plan", Status: "Open"},
		{Key: "QA-200", Kind: "testexec", Summary: "Nightly"},
	}); err != nil {
		t.Fatalf("seed containers: %v", err)
	}
	if err := repo.UpsertContainerLinks("p1", []testrepo.ContainerLink{
		{ContainerKey: "QA-100", TestKey: "QA-1"},
		{ContainerKey: "QA-100", TestKey: "QA-2"},
		{ContainerKey: "QA-100", TestKey: "OTHER-9"},
		{ContainerKey: "QA-200", TestKey: "QA-1", RunStatus: "PASS"},
	}); err != nil {
		t.Fatalf("seed links: %v", err)
	}
	return repo
}

func exportedRows(t *testing.T, data []byte, sheet string) [][]string {
	t.Helper()
	recs, err := testrepo.ParseRecords(data, true)
	if err != nil {
		t.Fatalf("parse export: %v", err)
	}
	if sheet == "" {
		return recs
	}
	f, err := excelize.OpenReader(bytes.NewReader(data))
	if err != nil {
		t.Fatalf("open export: %v", err)
	}
	defer func() { _ = f.Close() }()
	rows, err := f.GetRows(sheet)
	if err != nil {
		t.Fatalf("read sheet %q: %v", sheet, err)
	}
	return rows
}

// cell returns the value under header name in row, or "" when the row is
// shorter than the header (excelize trims trailing empty cells).
func cell(t *testing.T, header, row []string, name string) string {
	t.Helper()
	for i, h := range header {
		if h == name {
			if i < len(row) {
				return row[i]
			}
			return ""
		}
	}
	t.Fatalf("header %v has no column %q", header, name)
	return ""
}

func TestExportContainerTestsWritesOneRowPerStep(t *testing.T) {
	repo := seedPlanExport(t)

	data, err := repo.ExportContainerTests("p1", "QA-100", repo.ListTestSteps)
	if err != nil {
		t.Fatalf("export: %v", err)
	}
	rows := exportedRows(t, data, "")
	// header, then the board's key order: OTHER-9 (external), QA-1 (two
	// steps), QA-2 (no steps).
	if len(rows) != 5 {
		t.Fatalf("got %d rows, want 5: %v", len(rows), rows)
	}
	h := rows[0]
	first, second := rows[2], rows[3]
	if got := cell(t, h, first, "Issue key"); got != "QA-1" {
		t.Errorf("first row key = %q, want QA-1", got)
	}
	if got := cell(t, h, first, "Action"); got != "Open login page" {
		t.Errorf("first step action = %q, want Open login page", got)
	}
	if got := cell(t, h, second, "Issue key"); got != "" {
		t.Errorf("step row key = %q, want empty so import reads it as a step", got)
	}
	if got := cell(t, h, second, "Data"); got != "user / pass" {
		t.Errorf("second step data = %q, want user / pass", got)
	}
	if got := cell(t, h, second, "Expected Result"); got != "Logged in" {
		t.Errorf("second step expected = %q, want Logged in", got)
	}
}

func TestExportContainerTestsCarriesFullTestDetail(t *testing.T) {
	repo := seedPlanExport(t)

	data, err := repo.ExportContainerTests("p1", "QA-100", repo.ListTestSteps)
	if err != nil {
		t.Fatalf("export: %v", err)
	}
	rows := exportedRows(t, data, "")
	h, first := rows[0], rows[2]
	want := map[string]string{
		"Summary":              "Login works",
		"Description":          "Check login",
		"Status":               "Open",
		"Run Status":           "PASS",
		"Priority":             "High",
		"Labels":               "smoke auth",
		"Component/s":          "Frontend, User Management",
		"Fix Version/s":        "1.0, 1.1",
		"Test Repository Path": "/Auth",
		"Test Type":            "Manual",
		"Pre-Conditions":       "QA-50",
	}
	for col, v := range want {
		if got := cell(t, h, first, col); got != v {
			t.Errorf("%s = %q, want %q", col, got, v)
		}
	}
}

func TestExportContainerTestsKeepsStepLessAndExternalMembers(t *testing.T) {
	repo := seedPlanExport(t)

	data, err := repo.ExportContainerTests("p1", "QA-100", repo.ListTestSteps)
	if err != nil {
		t.Fatalf("export: %v", err)
	}
	rows := exportedRows(t, data, "")
	h := rows[0]
	if got := cell(t, h, rows[4], "Summary"); got != "Logout works" {
		t.Errorf("step-less test summary = %q, want Logout works", got)
	}
	if got := cell(t, h, rows[1], "Issue key"); got != "OTHER-9" {
		t.Errorf("external member key = %q, want OTHER-9", got)
	}
}

func TestExportContainerTestsNamesTheContainerOnASummarySheet(t *testing.T) {
	repo := seedPlanExport(t)

	data, err := repo.ExportContainerTests("p1", "QA-100", repo.ListTestSteps)
	if err != nil {
		t.Fatalf("export: %v", err)
	}
	rows := exportedRows(t, data, "Test Plan")
	if len(rows) != 2 {
		t.Fatalf("summary sheet rows = %v, want header + one row", rows)
	}
	h, r := rows[0], rows[1]
	if cell(t, h, r, "Issue key") != "QA-100" || cell(t, h, r, "Summary") != "Release 1 plan" || cell(t, h, r, "Tests") != "3" {
		t.Errorf("summary row = %v (header %v), want QA-100 / Release 1 plan / 3", r, h)
	}
}

func TestExportContainerTestsLabelsATestSetSummarySheet(t *testing.T) {
	repo := seedPlanExport(t)
	if err := repo.UpsertContainers("p1", []testrepo.Container{{Key: "QA-300", Kind: "testset", Summary: "Smoke set"}}); err != nil {
		t.Fatalf("seed set: %v", err)
	}
	if err := repo.UpsertContainerLinks("p1", []testrepo.ContainerLink{{ContainerKey: "QA-300", TestKey: "QA-2"}}); err != nil {
		t.Fatalf("seed set link: %v", err)
	}

	data, err := repo.ExportContainerTests("p1", "QA-300", repo.ListTestSteps)
	if err != nil {
		t.Fatalf("export: %v", err)
	}
	rows := exportedRows(t, data, "Test Set")
	if got := cell(t, rows[0], rows[1], "Summary"); got != "Smoke set" {
		t.Errorf("set summary = %q, want Smoke set", got)
	}
}

func TestExportContainerTestsFetchesStepsThroughTheSource(t *testing.T) {
	repo := seedPlanExport(t)
	fetched := []string{}
	source := func(profileID, key string) ([]testrepo.Step, error) {
		fetched = append(fetched, key)
		return repo.ListTestSteps(profileID, key)
	}

	if _, err := repo.ExportContainerTests("p1", "QA-100", source); err != nil {
		t.Fatalf("export: %v", err)
	}
	// The external member is not asked for: its steps belong to another project.
	if len(fetched) != 2 || fetched[0] != "QA-1" || fetched[1] != "QA-2" {
		t.Errorf("fetched steps for %v, want [QA-1 QA-2]", fetched)
	}
}
