package issuerepo_test

import (
	"context"
	"reflect"
	"testing"
	"time"

	"agile-suite/tam/internal/backend"
	"agile-suite/tam/internal/issuerepo"
)

func TestSetExtraProjectsCleansAndRoundTrips(t *testing.T) {
	r := newRepo(t)
	ctx := context.Background()
	kept, removed, err := r.SetExtraProjects(ctx, "p1", "PLAT", []string{" ops ", "OPS", "plat", "web", ""})
	if err != nil {
		t.Fatalf("set: %v", err)
	}
	if want := []string{"OPS", "WEB"}; !reflect.DeepEqual(kept, want) || len(removed) != 0 {
		t.Fatalf("kept = %v, removed = %v; want %v and none", kept, removed, want)
	}
	got, err := r.ProjectKeys(ctx, "p1", "PLAT")
	if err != nil || !reflect.DeepEqual(got, []string{"PLAT", "OPS", "WEB"}) {
		t.Fatalf("project keys = %v, %v", got, err)
	}
	_, removed, err = r.SetExtraProjects(ctx, "p1", "PLAT", []string{"web"})
	if err != nil || !reflect.DeepEqual(removed, []string{"OPS"}) {
		t.Fatalf("removed = %v, %v; want [OPS]", removed, err)
	}
}

func TestProjectKeysOfAProfileWithNoExtrasIsItsMainKey(t *testing.T) {
	r := newRepo(t)
	got, err := r.ProjectKeys(context.Background(), "p1", "PLAT")
	if err != nil || !reflect.DeepEqual(got, []string{"PLAT"}) {
		t.Fatalf("project keys = %v, %v", got, err)
	}
}

func TestSetExtraProjectsRefusesAKeyThatIsNotAKey(t *testing.T) {
	r := newRepo(t)
	ctx := context.Background()
	for _, bad := range []string{`OPS" OR project = "X`, "O P", "1OPS", "OPS,WEB"} {
		if _, _, err := r.SetExtraProjects(ctx, "p1", "PLAT", []string{bad}); err == nil {
			t.Errorf("%q was accepted", bad)
		}
	}
	if got, _ := r.ExtraProjects(ctx, "p1"); len(got) != 0 {
		t.Errorf("a refused list was stored: %v", got)
	}
}

func TestReplaceVersionsOfOneProjectLeavesTheOthers(t *testing.T) {
	r := newRepo(t)
	ctx := context.Background()
	if err := r.ReplaceVersions(ctx, "p1", "A", []backend.Version{{ID: 1, Project: "A", Name: "a1"}}); err != nil {
		t.Fatal(err)
	}
	if err := r.ReplaceVersions(ctx, "p1", "B", []backend.Version{{ID: 2, Project: "B", Name: "b1"}}); err != nil {
		t.Fatal(err)
	}
	if got, _ := r.Versions(ctx, "p1", "A"); len(got) != 1 || got[0].Name != "a1" {
		t.Fatalf("project A lists %+v after a sync of B", got)
	}
	if err := r.ReplaceVersions(ctx, "p1", "A", nil); err != nil {
		t.Fatal(err)
	}
	if got, _ := r.Versions(ctx, "p1", "A"); len(got) != 0 {
		t.Fatalf("an empty answer for A left %+v", got)
	}
	if got, _ := r.Versions(ctx, "p1", "B"); len(got) != 1 {
		t.Fatalf("a sync of A emptied B: %+v", got)
	}
}

func TestReplaceComponentsOfOneProjectLeavesTheOthersAndTheirDrafts(t *testing.T) {
	r := newRepo(t)
	ctx := context.Background()
	if err := r.ReplaceComponents(ctx, "p1", "B", []backend.Component{{ID: 2, Project: "B", Name: "b-auth"}}); err != nil {
		t.Fatal(err)
	}
	draft, err := r.CreateDraftComponent(ctx, "p1", "B", issuerepo.ComponentFields{Name: "b-draft"})
	if err != nil {
		t.Fatal(err)
	}
	if err := r.ReplaceComponents(ctx, "p1", "A", []backend.Component{{ID: 1, Project: "A", Name: "a-auth"}}); err != nil {
		t.Fatal(err)
	}
	got, _ := r.Components(ctx, "p1", "B")
	names := map[string]bool{}
	for _, c := range got {
		names[c.Name] = true
	}
	if !names["b-auth"] || !names[draft.Name] {
		t.Fatalf("a sync of A changed B's components: %+v", got)
	}
}

func TestPurgeProjectDropsOnlyThatProjectsRows(t *testing.T) {
	r := newRepo(t)
	ctx := context.Background()
	page := append(sample(),
		backend.Issue{Key: "OPS-1", ID: "10", Project: "OPS", Type: "task", Summary: "ops one", Status: "To Do", Links: []backend.Link{{Type: "relates to", Direction: "outward", Key: "PLAT-412"}}},
		backend.Issue{Key: "OPS-2", ID: "11", Project: "OPS", Type: "task", Summary: "ops edited", Status: "To Do"})
	if err := r.UpsertPage(ctx, "p1", page, time.Now(), false); err != nil {
		t.Fatal(err)
	}
	if err := r.EditField(ctx, "p1", "OPS-2", "summary", "ops edited locally"); err != nil {
		t.Fatalf("edit: %v", err)
	}
	for _, p := range []string{"PLAT", "OPS"} {
		if err := r.ReplaceVersions(ctx, "p1", p, []backend.Version{{ID: map[string]int{"PLAT": 1, "OPS": 2}[p], Project: p, Name: p + " v1"}}); err != nil {
			t.Fatal(err)
		}
		if err := r.PutPermissions(ctx, "p1", p, map[string]bool{"CREATE_ISSUES": true}); err != nil {
			t.Fatal(err)
		}
		if err := r.PutProjectTypes(ctx, "p1", p, []backend.IssueType{{ID: "1", Name: p + " Task"}}); err != nil {
			t.Fatal(err)
		}
		if err := r.SetProjectTotal(ctx, "p1", p, 10); err != nil {
			t.Fatal(err)
		}
	}
	if err := r.PurgeProject(ctx, "p1", "OPS"); err != nil {
		t.Fatalf("purge: %v", err)
	}
	if _, err := r.GetIssue(ctx, "p1", "OPS-1"); err == nil {
		t.Error("OPS-1 survived the purge")
	}
	if _, err := r.GetIssue(ctx, "p1", "OPS-2"); err != nil {
		t.Errorf("OPS-2 has a pending edit and must stay: %v", err)
	}
	if _, err := r.GetIssue(ctx, "p1", "PLAT-412"); err != nil {
		t.Errorf("PLAT-412 went with OPS: %v", err)
	}
	if v, _ := r.Versions(ctx, "p1", "OPS"); len(v) != 0 {
		t.Errorf("OPS versions survived: %+v", v)
	}
	if v, _ := r.Versions(ctx, "p1", "PLAT"); len(v) != 1 {
		t.Errorf("PLAT versions = %+v", v)
	}
	perms, _ := r.Permissions(ctx, "p1")
	if _, ok := perms["OPS"]; ok || !perms["PLAT"]["CREATE_ISSUES"] {
		t.Errorf("permissions = %+v", perms)
	}
	if ty, _ := r.ProjectTypes(ctx, "p1", "OPS"); len(ty) != 0 {
		t.Errorf("OPS types survived: %+v", ty)
	}
	if ty, _ := r.ProjectTypes(ctx, "p1", "PLAT"); len(ty) != 1 {
		t.Errorf("PLAT types = %+v", ty)
	}
	if s, _ := r.SyncState(ctx, "p1"); s.ProjectTotal != 10 || s.ProjectTotals["PLAT"] != 10 {
		t.Errorf("totals after purge = %d %v; want PLAT 10 only", s.ProjectTotal, s.ProjectTotals)
	}
}

func TestProjectTotalsAddUpAcrossProjects(t *testing.T) {
	r := newRepo(t)
	ctx := context.Background()
	_ = r.SetProjectTotal(ctx, "p1", "PLAT", 40)
	_ = r.SetProjectTotal(ctx, "p1", "OPS", 2)
	_ = r.SetProjectTotal(ctx, "p1", "OPS", 5)
	s, err := r.SyncState(ctx, "p1")
	if err != nil || s.ProjectTotal != 45 || s.ProjectTotals["OPS"] != 5 {
		t.Fatalf("state = %+v, %v", s, err)
	}
}

func TestProjectTypesAreKeptPerProject(t *testing.T) {
	r := newRepo(t)
	ctx := context.Background()
	_ = r.PutProjectTypes(ctx, "p1", "PLAT", []backend.IssueType{{ID: "1", Name: "Task"}})
	_ = r.PutProjectTypes(ctx, "p1", "OPS", []backend.IssueType{{ID: "9", Name: "Incident"}})
	if got, _ := r.ProjectTypes(ctx, "p1", "OPS"); len(got) != 1 || got[0].Name != "Incident" {
		t.Fatalf("OPS types = %+v", got)
	}
	if got, _ := r.ProjectTypes(ctx, "p1", "PLAT"); len(got) != 1 || got[0].Name != "Task" {
		t.Fatalf("PLAT types = %+v", got)
	}
}

func TestSingleProjectProfileStillReadsTheTypesAnOlderSyncStored(t *testing.T) {
	r := newRepo(t)
	ctx := context.Background()
	if err := r.SetProfileSetting(ctx, "p1", "project_types", `[{"id":"1","name":"Task","subtask":false,"logical":"task"}]`); err != nil {
		t.Fatal(err)
	}
	if got, _ := r.ProjectTypes(ctx, "p1", "PLAT"); len(got) != 1 || got[0].Name != "Task" {
		t.Fatalf("legacy types = %+v", got)
	}
}
