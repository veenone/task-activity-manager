package bulkissues_test

import (
	"context"
	"path/filepath"
	"reflect"
	"strings"
	"testing"

	"agile-suite/tam/internal/backend"
	"agile-suite/tam/internal/bulkissues"
	"agile-suite/tam/internal/issuerepo"
	"agile-suite/tam/internal/tamstore"
)

func newRepo(t *testing.T) *issuerepo.Repository {
	t.Helper()
	db, err := tamstore.Open(filepath.Join(t.TempDir(), "tam.db"))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = db.Close() })
	return issuerepo.New(db.DB())
}

func item(typ, summary string, parent int) bulkissues.Item {
	return bulkissues.Item{Type: typ, Summary: summary, Parent: parent}
}

func TestDraftsPointEachSubtaskAtItsParentsTemporaryKey(t *testing.T) {
	b := bulkissues.Batch{
		Epic: "PLAT-350", Priority: "High", Labels: []string{"q4"}, SprintID: "42", SprintName: "Sprint 42",
		Items: []bulkissues.Item{
			item("story", "A", -1), item("subtask", "A1", 0), item("subtask", "A2", 0),
			item("bug", "B", -1), item("subtask", "B1", 3), item("epic", "E", -1),
		},
	}
	got, err := bulkissues.Drafts(b, 7)
	if err != nil {
		t.Fatal(err)
	}
	var parents, sprints []string
	for _, d := range got {
		parents = append(parents, d.ParentKey)
		sprints = append(sprints, d.SprintID)
		if d.Priority != "High" || !reflect.DeepEqual(d.Labels, []string{"q4"}) {
			t.Errorf("%s lost the shared priority or labels: %+v", d.Summary, d)
		}
	}
	wantParents := "PLAT-350,TAM-NEW-7,TAM-NEW-7,PLAT-350,TAM-NEW-10,"
	if strings.Join(parents, ",") != wantParents {
		t.Errorf("parents = %v, want %s", parents, wantParents)
	}
	// A sub-task follows its parent's sprint and an epic has none.
	if strings.Join(sprints, ",") != "42,,,42,," {
		t.Errorf("sprints = %v", sprints)
	}
}

func TestDraftsRefuseABatchThatCannotBeKept(t *testing.T) {
	cases := map[string][]bulkissues.Item{
		"empty summary":             {item("task", "  ", -1)},
		"nothing":                   {},
		"subtask with no parent":    {item("subtask", "S", -1)},
		"parent after the child":    {item("subtask", "S", 1), item("task", "T", -1)},
		"parent is a subtask":       {item("task", "T", -1), item("subtask", "S", 0), item("subtask", "S2", 1)},
		"parent is an epic":         {item("epic", "E", -1), item("subtask", "S", 0)},
		"task with a parent":        {item("task", "T", -1), item("task", "U", 0)},
		"parent index out of range": {item("subtask", "S", 5)},
	}
	for name, items := range cases {
		if _, err := bulkissues.Drafts(bulkissues.Batch{Items: items}, 1); err == nil {
			t.Errorf("%s: accepted", name)
		}
	}
	many := make([]bulkissues.Item, bulkissues.MaxItems+1)
	for i := range many {
		many[i] = item("task", "T", -1)
	}
	if _, err := bulkissues.Drafts(bulkissues.Batch{Items: many}, 1); err == nil {
		t.Error("a batch over the cap was accepted")
	}
}

func TestCreateSavesEveryDraftOrNone(t *testing.T) {
	repo := newRepo(t)
	ctx := context.Background()
	good := []bulkissues.Item{item("story", "A", -1), item("subtask", "A1", 0), item("task", "B", -1)}

	keys, err := bulkissues.Create(ctx, repo, "p1", "PLAT", bulkissues.Batch{Items: good})
	if err != nil {
		t.Fatal(err)
	}
	if strings.Join(keys, ",") != "TAM-NEW-1,TAM-NEW-2,TAM-NEW-3" {
		t.Fatalf("keys = %v", keys)
	}
	sub, err := repo.GetIssue(ctx, "p1", keys[1])
	if err != nil || sub.ParentKey != keys[0] || sub.Type != backend.TypeSubtask {
		t.Fatalf("sub-task row = %+v, %v", sub, err)
	}

	// The third item has a type nothing offers: the first two must not stay.
	bad := []bulkissues.Item{item("story", "C", -1), item("subtask", "C1", 0), item("nonsense", "D", -1)}
	if _, err := bulkissues.Create(ctx, repo, "p1", "PLAT", bulkissues.Batch{Items: bad}); err == nil {
		t.Fatal("a batch with an unknown type was saved")
	}
	rows, err := repo.ListPendingChanges(ctx, "p1")
	if err != nil {
		t.Fatal(err)
	}
	if len(rows) != 3 {
		t.Errorf("%d pending changes after the refused batch, want the first batch's 3", len(rows))
	}
}
