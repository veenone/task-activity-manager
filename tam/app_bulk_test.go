package main

import (
	"reflect"
	"strings"
	"testing"

	"agile-suite/tam/internal/bulkissues"
	"agile-suite/tam/internal/permission"
)

func bulkItems() []bulkissues.Item {
	return []bulkissues.Item{{Type: "story", Summary: "A", Parent: -1}, {Type: "subtask", Summary: "A1", Parent: 0}}
}

func TestBulkAddDraftsInTheChosenProjectAndRefusesAStranger(t *testing.T) {
	a, id := twoProjectApp(t, nil)
	keys, err := a.CreateIssuesBulk(id, "ops", bulkissues.Batch{Items: bulkItems()})
	if err != nil || len(keys) != 2 {
		t.Fatalf("keys = %v, %v", keys, err)
	}
	for _, k := range keys {
		if iss, _ := a.repo.GetIssue(a.ctx, id, k); iss.Project != "OPS" {
			t.Errorf("%s landed in %q, want OPS", k, iss.Project)
		}
	}
	if _, err := a.CreateIssuesBulk(id, "NOPE", bulkissues.Batch{Items: bulkItems()}); err == nil || !strings.Contains(err.Error(), "NOPE") {
		t.Errorf("a project outside the profile: %v", err)
	}
}

func TestBulkAddIsGatedOnCreateIssuesAndSavesNothingWhenDenied(t *testing.T) {
	a, id := twoProjectApp(t, map[string]map[string]bool{"OPS": {permission.CreateIssues: false}})
	if _, err := a.CreateIssuesBulk(id, "OPS", bulkissues.Batch{Items: bulkItems()}); err == nil || !strings.Contains(err.Error(), "Create Issues") {
		t.Fatalf("OPS denies creating, got %v", err)
	}
	if rows, _ := a.ListPendingChanges(id); len(rows) != 0 {
		t.Errorf("a denied batch left %d pending changes", len(rows))
	}
}

func TestPresetsAreListedPerProfileAndCopiedWithIt(t *testing.T) {
	a, id := twoProjectApp(t, nil)
	if _, err := a.SaveTaskPreset(id, "Kickoff", "Plan {sprint}"); err != nil {
		t.Fatal(err)
	}
	got, err := a.ListTaskPresets(id)
	if err != nil || len(got) != 1 || got[0].Name != "Kickoff" {
		t.Fatalf("list = %+v, %v", got, err)
	}
	created, err := a.CreateProfileCopy("Copy", "https://jira.example.com", "PLAT", "", "tok", "", false, id, false)
	if err != nil {
		t.Fatal(err)
	}
	if copied, _ := a.ListTaskPresets(created.ID); !reflect.DeepEqual(copied, got) {
		t.Errorf("the copy holds %+v", copied)
	}
	if left, err := a.DeleteTaskPreset(id, "Kickoff"); err != nil || len(left) != 0 {
		t.Errorf("delete = %+v, %v", left, err)
	}
	if copied, _ := a.ListTaskPresets(created.ID); len(copied) != 1 {
		t.Errorf("deleting in the source changed the copy: %+v", copied)
	}
}
