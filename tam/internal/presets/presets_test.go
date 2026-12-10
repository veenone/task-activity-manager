package presets_test

import (
	"context"
	"path/filepath"
	"strings"
	"testing"

	"agile-suite/tam/internal/issuerepo"
	"agile-suite/tam/internal/presets"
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

func names(ps []presets.Preset) string {
	var out []string
	for _, p := range ps {
		out = append(out, p.Name)
	}
	return strings.Join(out, ",")
}

func TestSaveListAndDeleteStayWithinOneProfile(t *testing.T) {
	repo, ctx := newRepo(t), context.Background()
	if _, err := presets.Save(ctx, repo, "p1", "Sprint kickoff", "[task] Plan {sprint}"); err != nil {
		t.Fatal(err)
	}
	if _, err := presets.Save(ctx, repo, "p1", "Release checklist", "Cut branch\n  Tag"); err != nil {
		t.Fatal(err)
	}
	if _, err := presets.Save(ctx, repo, "p2", "Other", "x"); err != nil {
		t.Fatal(err)
	}
	got, err := presets.List(ctx, repo, "p1")
	if err != nil || names(got) != "Release checklist,Sprint kickoff" {
		t.Fatalf("list = %v, %v", names(got), err)
	}
	got, err = presets.Delete(ctx, repo, "p1", "release checklist")
	if err != nil || names(got) != "Sprint kickoff" {
		t.Fatalf("after delete = %v, %v", names(got), err)
	}
	if other, _ := presets.List(ctx, repo, "p2"); names(other) != "Other" {
		t.Errorf("p2 = %v", names(other))
	}
	if _, err := presets.Delete(ctx, repo, "p1", "Nope"); err == nil {
		t.Error("deleting a preset that is not there said nothing")
	}
}

func TestSavingUnderAnExistingNameReplacesItsText(t *testing.T) {
	repo, ctx := newRepo(t), context.Background()
	_, _ = presets.Save(ctx, repo, "p1", "Kickoff", "old")
	got, err := presets.Save(ctx, repo, "p1", " kickoff ", "new")
	if err != nil || len(got) != 1 || got[0].Text != "new" || got[0].Name != "kickoff" {
		t.Fatalf("got %+v, %v", got, err)
	}
}

func TestSaveRefusesWhatCannotBeKept(t *testing.T) {
	repo, ctx := newRepo(t), context.Background()
	for name, c := range map[string][2]string{
		"no name":   {"  ", "x"},
		"long name": {strings.Repeat("n", presets.MaxName+1), "x"},
		"no text":   {"A", " \n "},
		"long text": {"A", strings.Repeat("t", presets.MaxText+1)},
	} {
		if _, err := presets.Save(ctx, repo, "p1", c[0], c[1]); err == nil {
			t.Errorf("%s: saved", name)
		}
	}
	if got, _ := presets.List(ctx, repo, "p1"); len(got) != 0 {
		t.Errorf("refused saves left %v", names(got))
	}
}

func TestAStoredValueNothingCanParseListsAsNone(t *testing.T) {
	repo, ctx := newRepo(t), context.Background()
	_ = repo.SetProfileSetting(ctx, "p1", presets.Setting, "{not json")
	got, err := presets.List(ctx, repo, "p1")
	if err != nil || len(got) != 0 {
		t.Fatalf("got %v, %v", got, err)
	}
}
