package testrepo_test

import (
	"os"
	"path/filepath"
	"reflect"
	"strings"
	"testing"

	"agile-suite/xtm/internal/testrepo"
)

// allureMapping is what the import dialog maps for an allure-code file.
var allureMapping = testrepo.ImportMapping{
	Key: "Issue key", Summary: "Summary", Description: "Description", Priority: "Priority",
	Labels: "Labels", Folder: "Test Repo", TestType: "Test type", Requirements: "Requirement",
	Action: "Action", Data: "Data", Expected: "Result",
}

// allureFile reads a file the allure-code extension generated.
func allureFile(t *testing.T, layout string) [][]string {
	t.Helper()
	data, err := os.ReadFile(filepath.Join("testdata", "allure", layout+".csv"))
	if err != nil {
		t.Fatalf("read fixture: %v", err)
	}
	recs, err := testrepo.ParseRecords(data, false)
	if err != nil {
		t.Fatalf("parse fixture: %v", err)
	}
	return recs
}

func importAllure(t *testing.T, repo *testrepo.Repository, recs [][]string, existing string) testrepo.ImportResult {
	t.Helper()
	m := allureMapping
	m.Existing = existing
	res, err := repo.ImportTests("p1", "SHOP", recs, m, false, false, nil)
	if err != nil {
		t.Fatalf("import: %v", err)
	}
	return res
}

func testBySummary(t *testing.T, repo *testrepo.Repository, summary string) testrepo.TestCase {
	t.Helper()
	page, err := repo.ListTests("p1", testrepo.Query{})
	if err != nil {
		t.Fatalf("list tests: %v", err)
	}
	for _, tc := range page.Tests {
		if tc.Summary == summary {
			full, err := repo.GetTest("p1", tc.Key)
			if err != nil {
				t.Fatalf("get %s: %v", tc.Key, err)
			}
			return full
		}
	}
	t.Fatalf("no test %q", summary)
	return testrepo.TestCase{}
}

func actionsOf(res testrepo.ImportResult) map[string]int {
	out := map[string]int{}
	for _, r := range res.Rows {
		out[r.Action]++
	}
	return out
}

func requirementSets(t *testing.T, repo *testrepo.Repository) map[string]string {
	t.Helper()
	changes, err := repo.ListPendingChanges("p1")
	if err != nil {
		t.Fatalf("pending: %v", err)
	}
	out := map[string]string{}
	for _, c := range changes {
		if c.EntityType == "requirement_set" {
			out[c.EntityKey] = c.AfterVal
		}
	}
	return out
}

func TestImportAllureFileFillsTests(t *testing.T) {
	for layout, wantType := range map[string]string{"cloud": "Manual", "server": ""} {
		t.Run(layout, func(t *testing.T) {
			repo := newRepo(t) // never synced
			res := importAllure(t, repo, allureFile(t, layout), "skip")
			if res.Created != 5 || len(res.Errors) != 0 || res.Skipped != 0 {
				t.Fatalf("created=%d skipped=%d errors=%v, want 5 created", res.Created, res.Skipped, res.Errors)
			}

			tc := testBySummary(t, repo, "Customer orders a book that is in stock")
			if !strings.HasPrefix(tc.Key, "NEW-") {
				t.Errorf("key = %q, want a NEW- key", tc.Key)
			}
			if tc.Priority != "High" || tc.FolderID != "/Ordering" || tc.ExecType != wantType {
				t.Errorf("priority=%q folder=%q type=%q", tc.Priority, tc.FolderID, tc.ExecType)
			}
			if want := []string{"smoke", "orders"}; !reflect.DeepEqual(tc.Labels, want) {
				t.Errorf("labels = %q, want %q", tc.Labels, want)
			}
			if !strings.Contains(tc.Description, "\nAutomated test: tests/test_std_example.py::test_order_in_stock") {
				t.Errorf("description = %q", tc.Description)
			}
			if got := requirementSets(t, repo)[tc.Key]; got != `["SHOP-10"]` {
				t.Errorf("requirements = %s, want SHOP-10", got)
			}

			steps, err := repo.ListTestSteps("p1", testBySummary(t, repo, "Customer uses up the stock in two orders").Key)
			if err != nil || len(steps) != 3 {
				t.Fatalf("steps = %+v (err %v), want 3", steps, err)
			}
			if s := steps[1]; s.Action != "Look up the stock" || s.Data != "item = book" || s.Expected != "1 book is left" {
				t.Errorf("step 2 = %+v", s)
			}
		})
	}
}

func TestImportAllureFileTwiceKeepsOneTestEach(t *testing.T) {
	repo := newRepo(t)
	recs := allureFile(t, "cloud")
	importAllure(t, repo, recs, "skip")
	key := testBySummary(t, repo, "Order confirmation is printed").Key
	// The node ID identifies a test whose summary was adjusted locally.
	if err := repo.EditTestField("p1", key, "summary", "Confirmation prints"); err != nil {
		t.Fatalf("edit: %v", err)
	}

	res := importAllure(t, repo, recs, "skip")
	if res.Created != 0 || res.Skipped != 5 || actionsOf(res)["skip"] != 5 {
		t.Fatalf("skip: created=%d skipped=%d rows=%v", res.Created, res.Skipped, actionsOf(res))
	}
	if got := testBySummary(t, repo, "Confirmation prints").Key; got != key {
		t.Errorf("skip changed the adjusted test: %s", got)
	}

	res = importAllure(t, repo, recs, "update")
	if res.Created != 0 || res.Updated != 1 || res.Unchanged != 4 || len(res.Errors) != 0 {
		t.Fatalf("update: %+v", res)
	}
	if got := testBySummary(t, repo, "Order confirmation is printed").Key; got != key {
		t.Errorf("updated %s, want %s", got, key)
	}
}

func TestImportAllureFileMatchesSyncedTests(t *testing.T) {
	seed := func(t *testing.T, tests ...testrepo.TestCase) *testrepo.Repository {
		repo := newRepo(t)
		if err := repo.UpsertTests("p1", tests); err != nil {
			t.Fatalf("seed: %v", err)
		}
		return repo
	}
	const summary = "Order confirmation is printed"

	t.Run("one test has the summary", func(t *testing.T) {
		repo := seed(t, testrepo.TestCase{Key: "SHOP-7", ID: "7", Summary: "order confirmation is printed "})
		res := importAllure(t, repo, allureFile(t, "cloud"), "update")
		if res.Created != 4 || res.Updated != 1 {
			t.Fatalf("created=%d updated=%d, want 4 and 1", res.Created, res.Updated)
		}
		if got := testBySummary(t, repo, summary); got.Key != "SHOP-7" || got.FolderID != "/Order confirmation" {
			t.Errorf("updated %+v", got)
		}
	})

	t.Run("several tests have the summary", func(t *testing.T) {
		repo := seed(t, testrepo.TestCase{Key: "SHOP-7", ID: "7", Summary: summary}, testrepo.TestCase{Key: "SHOP-8", ID: "8", Summary: summary})
		res := importAllure(t, repo, allureFile(t, "cloud"), "update")
		if res.Created != 4 || res.Updated != 0 || len(res.Errors) != 1 {
			t.Fatalf("result = %+v", res)
		}
		if msg := res.Errors[0].Message; !strings.Contains(msg, "SHOP-7, SHOP-8") {
			t.Errorf("error = %q, want both keys", msg)
		}
	})

	t.Run("the summary belongs to another test of the file", func(t *testing.T) {
		repo := seed(t, testrepo.TestCase{Key: "SHOP-7", ID: "7", Summary: summary,
			Description: "Automated test: tests/test_std_example.py::test_order_in_stock"})
		importAllure(t, repo, allureFile(t, "cloud"), "update")
		if got := testBySummary(t, repo, "Customer orders a book that is in stock").Key; got != "SHOP-7" {
			t.Errorf("node ID matched %s, want SHOP-7", got)
		}
		if got := testBySummary(t, repo, summary).Key; !strings.HasPrefix(got, "NEW-") {
			t.Errorf("summary matched %s, want a new test", got)
		}
	})
}

func TestImportRequirementsKeepsOtherLinks(t *testing.T) {
	repo := newRepo(t)
	if err := repo.UpsertTests("p1", []testrepo.TestCase{{Key: "SHOP-7", ID: "7", Summary: "A"}}); err != nil {
		t.Fatalf("seed: %v", err)
	}
	if err := repo.SetTestRequirements("p1", "SHOP-7", []string{"SHOP-1"}); err != nil {
		t.Fatalf("seed link: %v", err)
	}
	m := testrepo.ImportMapping{Key: "Key", Summary: "Summary", Requirements: "Requirement", Action: "Action"}
	csv := "Key,Summary,Requirement,Action\nSHOP-7,A,SHOP-2,\n,B,not a key,Step 1\n,,,Step 2\n"

	res, err := repo.ImportTests("p1", "SHOP", recordsOf(t, csv), m, false, false, nil)
	if err != nil {
		t.Fatalf("import: %v", err)
	}
	if got := requirementSets(t, repo)["SHOP-7"]; got != `["SHOP-1","SHOP-2"]` {
		t.Errorf("requirements = %s, want both", got)
	}
	if res.Created != 0 || len(res.Errors) != 1 || res.Errors[0].Row != 3 {
		t.Errorf("result = %+v, want row 3 rejected with its steps", res)
	}
}

// Without the Existing choice a file imports as it always has.
func TestImportWithoutExistingChoiceCreates(t *testing.T) {
	repo := newRepo(t)
	importAllure(t, repo, allureFile(t, "cloud"), "")
	if res := importAllure(t, repo, allureFile(t, "cloud"), ""); res.Created != 5 {
		t.Errorf("created = %d, want 5", res.Created)
	}
}
