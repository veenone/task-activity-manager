package testrepo_test

import (
	"testing"

	"agile-suite/xtm/internal/testrepo"
)

func seedTemplateTests(t *testing.T) *testrepo.Repository {
	t.Helper()
	repo := seedUpdateTarget(t)
	if err := repo.UpsertTests("p1", []testrepo.TestCase{
		{Key: "QA-2", ID: "2", Summary: "Logout works", Status: "Done", Priority: "Low", Components: []string{"Frontend"}, ExecType: "Manual"},
	}); err != nil {
		t.Fatalf("seed: %v", err)
	}
	return repo
}

func templateKeys(t *testing.T, data []byte) []string {
	t.Helper()
	rows := exportedRows(t, data, "")
	keys := []string{}
	for _, r := range rows[1:] {
		if k := cell(t, rows[0], r, "Issue key"); k != "" {
			keys = append(keys, k)
		}
	}
	return keys
}

func TestBuildImportTemplateFollowsTheGridFilter(t *testing.T) {
	repo := seedTemplateTests(t)

	data, err := repo.BuildImportTemplate("p1", testrepo.Query{Status: "Done"}, nil, repo.ListTestSteps)
	if err != nil {
		t.Fatalf("template: %v", err)
	}

	if keys := templateKeys(t, data); len(keys) != 1 || keys[0] != "QA-2" {
		t.Errorf("template keys = %v, want [QA-2]", keys)
	}
}

func TestBuildImportTemplateWritesOnlyTheCheckedTests(t *testing.T) {
	repo := seedTemplateTests(t)

	data, err := repo.BuildImportTemplate("p1", testrepo.Query{}, []string{"QA-1"}, repo.ListTestSteps)
	if err != nil {
		t.Fatalf("template: %v", err)
	}

	if keys := templateKeys(t, data); len(keys) != 1 || keys[0] != "QA-1" {
		t.Errorf("template keys = %v, want [QA-1]", keys)
	}
}

func TestBuildImportTemplateHasNoRunStatusColumn(t *testing.T) {
	repo := seedTemplateTests(t)

	data, err := repo.BuildImportTemplate("p1", testrepo.Query{}, nil, repo.ListTestSteps)
	if err != nil {
		t.Fatalf("template: %v", err)
	}

	for _, h := range exportedRows(t, data, "")[0] {
		if h == "Run Status" {
			t.Errorf("template header carries Run Status, which the import cannot use")
		}
	}
}

func TestImportingAnUnchangedTemplateQueuesNothing(t *testing.T) {
	repo := seedTemplateTests(t)
	data, err := repo.BuildImportTemplate("p1", testrepo.Query{}, nil, repo.ListTestSteps)
	if err != nil {
		t.Fatalf("template: %v", err)
	}
	records, err := testrepo.ParseRecords(data, true)
	if err != nil {
		t.Fatalf("parse: %v", err)
	}

	res, err := repo.ImportTests("p1", "PROJ", records, sheetMapping, false, false, repo.ListTestSteps)
	if err != nil {
		t.Fatalf("import: %v", err)
	}

	if res.Created != 0 || res.Updated != 0 || res.Unchanged != 2 {
		t.Errorf("result = %+v, want both tests unchanged", res)
	}
	if p := pendingOf(t, repo); len(p) != 0 {
		t.Errorf("pending = %v, want nothing queued", p)
	}
}
