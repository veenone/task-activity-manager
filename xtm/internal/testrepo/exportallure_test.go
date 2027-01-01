package testrepo_test

import (
	"encoding/csv"
	"strings"
	"testing"

	"agile-suite/xtm/internal/testrepo"
)

const stockTest = "Customer orders a book that is in stock"

func exportAllure(t *testing.T, repo *testrepo.Repository, keys ...string) ([]byte, testrepo.AllureExport) {
	t.Helper()
	data, res, err := repo.BuildAllureExport("p1", testrepo.Query{}, keys, repo.ListTestSteps)
	if err != nil {
		t.Fatalf("export: %v", err)
	}
	return data, res
}

// allureRows maps the export's tests by summary to their first row's cells.
func allureRows(t *testing.T, data []byte) map[string]map[string]string {
	t.Helper()
	text, ok := strings.CutPrefix(string(data), "\ufeff")
	if !ok {
		t.Fatal("no byte order mark")
	}
	r := csv.NewReader(strings.NewReader(text))
	r.Comma = ';'
	recs, err := r.ReadAll()
	if err != nil {
		t.Fatalf("read export: %v", err)
	}
	out := map[string]map[string]string{}
	for _, rec := range recs[1:] {
		cells := map[string]string{}
		for i, h := range recs[0] {
			cells[h] = strings.TrimSpace(cells[h] + " " + rec[i])
		}
		if cells["Summary"] != "" {
			out[cells["Summary"]] = cells
		}
	}
	return out
}

// commitAll gives every NEW- test a real key, as a commit does.
func commitAll(t *testing.T, repo *testrepo.Repository) {
	t.Helper()
	page, err := repo.ListTests("p1", testrepo.Query{})
	if err != nil {
		t.Fatal(err)
	}
	for _, tc := range page.Tests {
		if n, ok := strings.CutPrefix(tc.Key, "NEW-"); ok {
			if err := repo.RenameTest("p1", tc.Key, "SHOP-10"+n); err != nil {
				t.Fatal(err)
			}
		}
	}
}

func importExport(t *testing.T, repo *testrepo.Repository, data []byte, existing string) testrepo.ImportResult {
	t.Helper()
	recs, err := testrepo.ParseRecords(data, false)
	if err != nil {
		t.Fatal(err)
	}
	return importAllure(t, repo, recs, existing)
}

func TestAllureExportRoundTrip(t *testing.T) {
	for _, layout := range []string{"cloud", "server"} {
		t.Run(layout, func(t *testing.T) {
			repo := newRepo(t)
			importAllure(t, repo, allureFile(t, layout), "skip")

			data, res := exportAllure(t, repo)
			if res.Tests != 5 || res.Pending != 5 || res.Changed != 0 {
				t.Fatalf("before commit: %+v, want 5 tests, all pending, none changed", res)
			}
			if strings.Contains(string(data), "NEW-") {
				t.Error("the export holds a temporary key")
			}

			commitAll(t, repo)
			data, res = exportAllure(t, repo)
			if res.Tests != 5 || res.Pending != 0 || res.Changed != 0 {
				t.Fatalf("after commit: %+v, want 5 tests, none pending or changed", res)
			}
			row := allureRows(t, data)[stockTest]
			for col, want := range map[string]string{
				"Test Repo": "Ordering", "Requirement": "SHOP-10", "Changed in XTM": "",
				"Automated test": "tests/test_std_example.py::test_order_in_stock",
			} {
				if row[col] != want {
					t.Errorf("%s = %q, want %q", col, row[col], want)
				}
			}
			if !strings.HasPrefix(row["Issue key"], "SHOP-10") {
				t.Errorf("Issue key = %q", row["Issue key"])
			}
			if _, has := row["Test type"]; has != (layout == "cloud") {
				t.Errorf("Test type column present = %v in the %s layout", has, layout)
			}

			again := importExport(t, repo, data, "update")
			if again.Unchanged != 5 || again.Updated+again.Created != 0 || len(again.Errors) != 0 {
				t.Errorf("importing it again = %+v, want 5 unchanged", again)
			}
		})
	}
}

// The snapshot taken at import tells an edit in XTM from one in the script, and
// only a new file from the scripts replaces it.
func TestAllureExportListsChangesSinceImport(t *testing.T) {
	repo := newRepo(t)
	importAllure(t, repo, allureFile(t, "cloud"), "skip")
	commitAll(t, repo)
	key := testBySummary(t, repo, stockTest).Key
	// Jira returns Windows line ends and its own label order: not a change.
	tc := testBySummary(t, repo, stockTest)
	tc.Description, tc.Labels = strings.ReplaceAll(tc.Description, "\n", "\r\n"), []string{"orders", "smoke"}
	if err := repo.UpsertTests("p1", []testrepo.TestCase{tc}); err != nil {
		t.Fatal(err)
	}
	if _, res := exportAllure(t, repo); res.Changed != 0 {
		t.Fatalf("a sync counts as %d changes", res.Changed)
	}

	steps, err := repo.ListTestSteps("p1", key)
	if err != nil {
		t.Fatal(err)
	}
	for _, err := range []error{
		repo.EditTestField("p1", key, "description", "Rewritten, without the pytest name"),
		repo.EditTestField("p1", key, "summary", "Order a book"),
		repo.EditTestStepField("p1", key, steps[0].XrayID, "action", "Order 2 books"),
	} {
		if err != nil {
			t.Fatal(err)
		}
	}
	check := func(when, want string) []byte {
		t.Helper()
		data, _ := exportAllure(t, repo)
		row := allureRows(t, data)["Order a book"]
		if row["Changed in XTM"] != want || row["Issue key"] != key ||
			row["Automated test"] != "tests/test_std_example.py::test_order_in_stock" {
			t.Errorf("%s: changed %q, key %q, node %q", when, row["Changed in XTM"], row["Issue key"], row["Automated test"])
		}
		return data
	}
	const edited = "Summary, Steps, Description"
	data := check("after editing", edited)

	importExport(t, repo, data, "update")
	check("after importing XTM's own file", edited)

	// The recorded node ID finds the test, though its text and summary differ.
	if res := importAllure(t, repo, allureFile(t, "cloud"), "skip"); res.Skipped != 5 || res.Created != 0 {
		t.Errorf("import again = %+v, want 5 skipped", res)
	}
	check("after skipping it in a new file", edited)

	importAllure(t, repo, allureFile(t, "cloud"), "update")
	data, res := exportAllure(t, repo)
	if row := allureRows(t, data)[stockTest]; res.Changed != 0 || row["Issue key"] != key {
		t.Errorf("after taking the script's version: %+v, key %q", res, row["Issue key"])
	}
}

func TestAllureExportTakesOnlyAllureTests(t *testing.T) {
	repo := newRepo(t)
	if err := repo.UpsertTests("p1", []testrepo.TestCase{{Key: "SHOP-7", ID: "7", Summary: "By hand"}}); err != nil {
		t.Fatal(err)
	}
	if _, _, err := repo.BuildAllureExport("p1", testrepo.Query{}, nil, repo.ListTestSteps); err == nil {
		t.Error("want an error when no test came from allure-code")
	}
	importAllure(t, repo, allureFile(t, "server"), "skip")
	if _, res := exportAllure(t, repo); res.Tests != 5 || res.Left != 0 {
		t.Errorf("all = %+v, want the 5 imported tests", res)
	}
	key := testBySummary(t, repo, stockTest).Key
	if _, res := exportAllure(t, repo, "SHOP-7", key); res.Tests != 1 || res.Left != 1 {
		t.Errorf("checked = %+v, want 1 test and 1 left out", res)
	}

	// Discarding a pending test drops its record, so a later NEW- test with the
	// same key does not inherit it.
	if _, err := repo.DiscardAllPendingChanges("p1"); err != nil {
		t.Fatal(err)
	}
	if _, _, err := repo.BuildAllureExport("p1", testrepo.Query{}, nil, repo.ListTestSteps); err == nil {
		t.Error("discarded tests are still exported")
	}
}
