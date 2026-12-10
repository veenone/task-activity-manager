package main

import (
	"context"
	"reflect"
	"strings"
	"testing"
	"time"

	"agile-suite/tam/internal/backend"
	"agile-suite/tam/internal/permission"
)

// twoProjectApp is a profile on PLAT with OPS as an extra project, one
// synced issue, release and component in each, and a board for OPS.
func twoProjectApp(t *testing.T, perms map[string]map[string]bool) (*App, string) {
	t.Helper()
	a := newTestApp(t)
	p := newTestProfile(t, a)
	if _, err := a.SetExtraProjects(p.ID, []string{"ops"}); err != nil {
		t.Fatal(err)
	}
	rows := []backend.Issue{
		{Key: "PLAT-1", ID: "1", Project: "PLAT", Type: backend.TypeTask, Summary: "plat one", Status: "To Do"},
		{Key: "OPS-1", ID: "2", Project: "OPS", Type: backend.TypeTask, Summary: "ops one", Status: "To Do"},
	}
	if err := a.repo.UpsertPage(a.ctx, p.ID, rows, time.Now(), false); err != nil {
		t.Fatal(err)
	}
	for project, set := range perms {
		if err := a.repo.PutPermissions(a.ctx, p.ID, project, set); err != nil {
			t.Fatal(err)
		}
	}
	for i, project := range []string{"PLAT", "OPS"} {
		if err := a.repo.ReplaceVersions(a.ctx, p.ID, project, []backend.Version{{ID: 100 + i, Project: project, Name: project + " 1.0"}}); err != nil {
			t.Fatal(err)
		}
		if err := a.repo.ReplaceComponents(a.ctx, p.ID, project, []backend.Component{{ID: 200 + i, Project: project, Name: project + " core"}}); err != nil {
			t.Fatal(err)
		}
	}
	if err := a.boards.ReplaceBoard(a.ctx, p.ID, backend.Board{ID: 7, Name: "Ops board", Type: backend.BoardTypeScrum, ProjectKey: "OPS"}, nil, nil, nil); err != nil {
		t.Fatal(err)
	}
	return a, p.ID
}

func TestSetExtraProjectsIsReadBackWithTheMainProjectFirst(t *testing.T) {
	a := newTestApp(t)
	p := newTestProfile(t, a)
	got, err := a.SetExtraProjects(p.ID, []string{" ops", "WEB", "plat"})
	if err != nil || !reflect.DeepEqual(got, []string{"PLAT", "OPS", "WEB"}) {
		t.Fatalf("SetExtraProjects = %v, %v", got, err)
	}
	if got, err := a.GetProfileProjects(p.ID); err != nil || !reflect.DeepEqual(got, []string{"PLAT", "OPS", "WEB"}) {
		t.Fatalf("GetProfileProjects = %v, %v", got, err)
	}
	if _, err := a.SetExtraProjects(p.ID, []string{"bad key"}); err == nil {
		t.Error("a key with a space was accepted")
	}
	if got, _ := a.GetProfileProjects(p.ID); len(got) != 3 {
		t.Errorf("a refused list changed the projects: %v", got)
	}
}

func TestAProfileWithNoExtraProjectsCoversItsMainProjectOnly(t *testing.T) {
	a := newTestApp(t)
	p := newTestProfile(t, a)
	if got, err := a.GetProfileProjects(p.ID); err != nil || !reflect.DeepEqual(got, []string{"PLAT"}) {
		t.Fatalf("GetProfileProjects = %v, %v", got, err)
	}
}

func TestRemovingAnExtraProjectPurgesItsCachedRowsAndNoOthers(t *testing.T) {
	a, id := twoProjectApp(t, nil)
	draft, err := a.CreateIssue(id, backend.IssueDraft{Project: "OPS", Type: backend.TypeTask, Summary: "unsent ops work"})
	if err != nil {
		t.Fatal(err)
	}
	if _, err := a.SetExtraProjects(id, nil); err != nil {
		t.Fatal(err)
	}
	if _, err := a.repo.GetIssue(a.ctx, id, "OPS-1"); err == nil {
		t.Error("OPS-1 survived removing OPS")
	}
	if _, err := a.repo.GetIssue(a.ctx, id, "PLAT-1"); err != nil {
		t.Errorf("PLAT-1 went with OPS: %v", err)
	}
	if _, err := a.repo.GetIssue(a.ctx, id, draft); err != nil {
		t.Errorf("an unsent draft for OPS was deleted: %v", err)
	}
	vs, _ := a.GetVersions(id)
	cs, _ := a.GetComponents(id)
	if len(vs) != 1 || vs[0].Project != "PLAT" || len(cs) != 1 || cs[0].Project != "PLAT" {
		t.Errorf("catalog after the removal: %+v %+v", vs, cs)
	}
	if bs, _ := a.boards.ListBoards(a.ctx, id); len(bs) != 0 {
		t.Errorf("OPS's board survived: %+v", bs)
	}
}

func TestReleasesAndComponentsListEveryProjectAndCarryTheirProject(t *testing.T) {
	a, id := twoProjectApp(t, nil)
	sums, err := a.ListVersionSummaries(id)
	if err != nil || len(sums) != 2 || sums[0].Project == sums[1].Project {
		t.Fatalf("release summaries = %+v, %v", sums, err)
	}
	comps, err := a.ListComponentSummaries(id)
	if err != nil || len(comps) != 2 {
		t.Fatalf("component summaries = %+v, %v", comps, err)
	}
}

func TestNewIssueIsDraftedInTheProjectChosenAndRefusesAStranger(t *testing.T) {
	a, id := twoProjectApp(t, nil)
	key, err := a.CreateIssue(id, backend.IssueDraft{Project: "ops", Type: backend.TypeTask, Summary: "for ops"})
	if err != nil {
		t.Fatal(err)
	}
	if iss, _ := a.repo.GetIssue(a.ctx, id, key); iss.Project != "OPS" {
		t.Errorf("the draft landed in %q, want OPS", iss.Project)
	}
	key, err = a.CreateIssue(id, backend.IssueDraft{Type: backend.TypeTask, Summary: "no project named"})
	if err != nil {
		t.Fatal(err)
	}
	if iss, _ := a.repo.GetIssue(a.ctx, id, key); iss.Project != "PLAT" {
		t.Errorf("a draft with no project landed in %q, want the main one", iss.Project)
	}
	if _, err := a.CreateIssue(id, backend.IssueDraft{Project: "NOPE", Type: backend.TypeTask, Summary: "x"}); err == nil || !strings.Contains(err.Error(), "NOPE") {
		t.Errorf("a project outside the profile: %v", err)
	}
}

func TestNewIssueIsGatedOnTheChosenProjectsPermission(t *testing.T) {
	a, id := twoProjectApp(t, map[string]map[string]bool{
		"PLAT": {permission.CreateIssues: true},
		"OPS":  {permission.CreateIssues: false},
	})
	if _, err := a.CreateIssue(id, backend.IssueDraft{Project: "PLAT", Type: backend.TypeTask, Summary: "ok"}); err != nil {
		t.Errorf("PLAT allows creating: %v", err)
	}
	if _, err := a.CreateIssue(id, backend.IssueDraft{Project: "OPS", Type: backend.TypeTask, Summary: "no"}); err == nil || !strings.Contains(err.Error(), "Create Issues") {
		t.Errorf("OPS denies creating, got %v", err)
	}
}

func TestReleaseWritesAreGatedOnTheProjectTheReleaseBelongsTo(t *testing.T) {
	a, id := twoProjectApp(t, map[string]map[string]bool{
		"PLAT": {permission.AdministerProjects: true},
		"OPS":  {permission.AdministerProjects: false},
	})
	if _, err := a.CreateVersion(id, "OPS", "ops 2.0", "", "", ""); err == nil || !strings.Contains(err.Error(), "Administer Projects") {
		t.Errorf("creating an OPS release without the permission: %v", err)
	}
	if _, err := a.CreateVersion(id, "PLAT", "plat 2.0", "", "", ""); err != nil {
		t.Errorf("creating a PLAT release: %v", err)
	}
	if err := a.ArchiveVersion(id, 101, true); err == nil || !strings.Contains(err.Error(), "Administer Projects") {
		t.Errorf("archiving release 101 of OPS without the permission: %v", err)
	}
	if err := a.ArchiveVersion(id, 100, true); err != nil {
		t.Errorf("archiving release 100 of PLAT: %v", err)
	}
}

func TestComponentWritesAreGatedOnTheProjectToo(t *testing.T) {
	a, id := twoProjectApp(t, map[string]map[string]bool{
		"PLAT": {permission.AdministerProjects: true},
		"OPS":  {permission.AdministerProjects: false},
	})
	if _, err := a.CreateComponent(id, "OPS", ComponentForm{Name: "pager"}); err == nil {
		t.Error("creating an OPS component without the permission was allowed")
	}
	if err := a.DeleteComponent(id, 201, 0); err == nil {
		t.Error("deleting an OPS component without the permission was allowed")
	}
	if err := a.DeleteComponent(id, 200, 0); err != nil {
		t.Errorf("deleting a PLAT component: %v", err)
	}
}

func TestSetIssuesCatalogUsesTheProjectTheChosenReleaseBelongsTo(t *testing.T) {
	a, id := twoProjectApp(t, nil)
	res, err := a.SetIssuesCatalog(id, []string{"PLAT-1", "OPS-1"}, "fixVersions", []int{101}, true)
	if err != nil {
		t.Fatal(err)
	}
	if !reflect.DeepEqual(res.Changed, []string{"OPS-1"}) || !reflect.DeepEqual(res.Skipped, []string{"PLAT-1"}) {
		t.Errorf("result = %+v; release 101 is OPS's, so only the OPS issue takes it", res)
	}
	if _, err := a.SetIssuesCatalog(id, []string{"OPS-1"}, "fixVersions", []int{100, 101}, true); err == nil {
		t.Error("releases of two projects in one set was accepted")
	}
}

func TestProjectTypesAreAskedPerProject(t *testing.T) {
	a, id := twoProjectApp(t, nil)
	_ = a.repo.PutProjectTypes(a.ctx, id, "OPS", []backend.IssueType{{ID: "9", Name: "Incident"}})
	got, err := a.ListProjectTypes(id, "OPS")
	if err != nil || len(got) != 1 || got[0].Name != "Incident" {
		t.Fatalf("OPS types = %+v, %v", got, err)
	}
	if got, _ := a.ListProjectTypes(id, ""); len(got) != 0 {
		t.Errorf("the main project has none recorded, got %+v", got)
	}
	if _, err := a.ListProjectTypes(id, "NOPE"); err == nil {
		t.Error("a project outside the profile was answered")
	}
}

func TestChangingTheMainProjectKeepsTheExtraProjects(t *testing.T) {
	a, id := twoProjectApp(t, nil)
	if _, err := a.UpdateProfile(id, "Test", "https://jira.example.com", "NEWP", "", "", "", false, false); err != nil {
		t.Fatal(err)
	}
	got, _ := a.GetProfileProjects(id)
	if !reflect.DeepEqual(got, []string{"NEWP", "OPS"}) {
		t.Errorf("projects after the main key changed = %v", got)
	}
	if _, err := a.repo.GetIssue(a.ctx, id, "OPS-1"); err == nil {
		t.Error("the old project's rows were not purged")
	}
}

// searchRecorder is a backend whose searches are all empty and which records
// the projects each was asked for.
type searchRecorder struct {
	stubIssueBackend
	searches [][]string
}

func (s *searchRecorder) TestConnection(context.Context) (backend.User, error) {
	return backend.User{Name: "u"}, nil
}

func (s *searchRecorder) SearchIssuesPage(_ context.Context, projects []string, _, _ string, _, _ int) ([]backend.Issue, int, error) {
	s.searches = append(s.searches, projects)
	return []backend.Issue{}, 0, nil
}

func TestSyncSearchesTheMainProjectAndTheExtrasTogether(t *testing.T) {
	a, id := twoProjectApp(t, nil)
	rec := &searchRecorder{}
	a.backends[id] = rec
	if _, err := a.SyncIssues(id, false); err != nil {
		t.Fatal(err)
	}
	found := false
	for _, s := range rec.searches {
		found = found || reflect.DeepEqual(s, []string{"PLAT", "OPS"})
	}
	if !found {
		t.Errorf("searches = %v; one of them should name PLAT and OPS together", rec.searches)
	}
}

func TestACopyOfAProfileCarriesItsExtraProjects(t *testing.T) {
	a, id := twoProjectApp(t, nil)
	created, err := a.CreateProfileCopy("Copy", "https://jira.example.com", "PLAT", "", "tok", "", false, id, false)
	if err != nil {
		t.Fatal(err)
	}
	if got, _ := a.GetProfileProjects(created.ID); !reflect.DeepEqual(got, []string{"PLAT", "OPS"}) {
		t.Errorf("the copy covers %v", got)
	}
}

func TestADemoProfileSyncsItsExtraProjectAndLosesItsRowsWhenItIsRemoved(t *testing.T) {
	a := newTestApp(t)
	p, err := a.CreateProfile("Demo", "demo", "PLAT", "", "", "", false)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := a.SetExtraProjects(p.ID, []string{"OPS"}); err != nil {
		t.Fatal(err)
	}
	if _, err := a.SyncIssues(p.ID, true); err != nil {
		t.Fatal(err)
	}
	if _, err := a.repo.GetIssue(a.ctx, p.ID, "OPS-1"); err != nil {
		t.Fatalf("OPS-1 was not synced: %v", err)
	}
	if vs, _ := a.ListVersionSummaries(p.ID); len(vs) != 7 {
		t.Errorf("releases after a sync = %d, want PLAT's 4 and OPS's 3", len(vs))
	}
	state, _ := a.GetSyncState(p.ID)
	if state.ProjectTotals["OPS"] != 8 || state.ProjectTotals["PLAT"] != 60 {
		t.Errorf("project totals = %v", state.ProjectTotals)
	}
	if _, err := a.SetExtraProjects(p.ID, nil); err != nil {
		t.Fatal(err)
	}
	if _, err := a.repo.GetIssue(a.ctx, p.ID, "OPS-1"); err == nil {
		t.Error("OPS-1 survived the removal")
	}
	if n, _ := a.repo.CountIssues(a.ctx, p.ID); n != 60 {
		t.Errorf("%d issues left after the removal, want PLAT's 60", n)
	}
	if _, err := a.SyncIssues(p.ID, true); err != nil {
		t.Fatal(err)
	}
	if n, _ := a.repo.CountIssues(a.ctx, p.ID); n != 60 {
		t.Errorf("after the next sync %d issues are cached, want PLAT's 60 and none of OPS", n)
	}
}
