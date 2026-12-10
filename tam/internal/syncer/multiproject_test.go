package syncer_test

import (
	"context"
	"errors"
	"reflect"
	"testing"

	"agile-suite/tam/internal/backend"
	"agile-suite/tam/internal/issuerepo"
	"agile-suite/tam/internal/syncer"
)

// multiFake answers per project: what each project holds, its types,
// permissions, releases, components and boards. searches records the project
// list of every search, so a test can tell the one combined query from the
// per-project count queries.
type multiFake struct {
	*fake
	issues     map[string][]backend.Issue
	types      map[string][]backend.IssueType
	perms      map[string]map[string]bool
	versions   map[string][]backend.Version
	versionErr map[string]error
	comps      map[string][]backend.Component
	projBoards map[string][]backend.Board
	searches   [][]string
	keyScopes  [][]string
}

func (f *multiFake) SearchIssuesPage(_ context.Context, projects []string, _, _ string, startAt, maxResults int) ([]backend.Issue, int, error) {
	f.searches = append(f.searches, projects)
	var all []backend.Issue
	for _, p := range projects {
		all = append(all, f.issues[p]...)
	}
	if maxResults <= 0 || startAt >= len(all) {
		return []backend.Issue{}, len(all), nil
	}
	return all, len(all), nil
}

func (f *multiFake) IssueTypes(_ context.Context, p string) ([]backend.IssueType, error) {
	return f.types[p], nil
}

func (f *multiFake) Permissions(_ context.Context, p string) (map[string]bool, error) {
	return f.perms[p], nil
}

func (f *multiFake) ProjectVersions(_ context.Context, p string) ([]backend.Version, error) {
	return f.versions[p], f.versionErr[p]
}

func (f *multiFake) ProjectComponents(_ context.Context, p string) ([]backend.Component, error) {
	return f.comps[p], nil
}

func (f *multiFake) Boards(_ context.Context, p string) ([]backend.Board, error) {
	return f.projBoards[p], nil
}

func (f *multiFake) BoardIssueKeys(ctx context.Context, boardID int, sprintID string, projects ...string) ([]string, error) {
	f.keyScopes = append(f.keyScopes, projects)
	return f.fake.BoardIssueKeys(ctx, boardID, sprintID, projects...)
}

func twoProjects() *multiFake {
	return &multiFake{
		fake: &fake{},
		issues: map[string][]backend.Issue{
			"PLAT": {{Key: "PLAT-1", Project: "PLAT", Summary: "a"}, {Key: "PLAT-2", Project: "PLAT", Summary: "b"}},
			"OPS":  {{Key: "OPS-1", Project: "OPS", Summary: "c"}},
		},
		types: map[string][]backend.IssueType{
			"PLAT": {{ID: "1", Name: "Task"}},
			"OPS":  {{ID: "9", Name: "Incident"}},
		},
		perms: map[string]map[string]bool{
			"PLAT": {"CREATE_ISSUES": true},
			"OPS":  {"CREATE_ISSUES": false},
		},
		versions: map[string][]backend.Version{
			"PLAT": {{ID: 1, Project: "PLAT", Name: "plat 1.0"}},
			"OPS":  {{ID: 2, Project: "OPS", Name: "ops 1.0"}},
		},
		versionErr: map[string]error{},
		comps: map[string][]backend.Component{
			"PLAT": {{ID: 1, Project: "PLAT", Name: "Auth"}},
			"OPS":  {{ID: 2, Project: "OPS", Name: "Pager"}},
		},
	}
}

func TestSyncOfAProfileWithNoExtraProjectsSearchesItsOneProjectAlone(t *testing.T) {
	repo, ctx := newRepo(t), context.Background()
	b := twoProjects()
	if _, err := syncer.New(b, repo).Sync(ctx, "p1", "PLAT", "", false, nil); err != nil {
		t.Fatal(err)
	}
	for _, s := range b.searches {
		if !reflect.DeepEqual(s, []string{"PLAT"}) {
			t.Errorf("a search named %v; a profile with no extras asks for PLAT alone", s)
		}
	}
	if n, _ := repo.CountIssues(ctx, "p1"); n != 2 {
		t.Errorf("%d issues stored, want PLAT's 2", n)
	}
}

func TestSyncReadsEveryProjectInOneQueryAndStoresTheRestPerProject(t *testing.T) {
	repo, ctx := newRepo(t), context.Background()
	b := twoProjects()
	e := syncer.New(b, repo)
	e.ExtraProjects = []string{"OPS"}
	sum, err := e.Sync(ctx, "p1", "PLAT", "", false, nil)
	if err != nil {
		t.Fatal(err)
	}
	var combined, single int
	for _, s := range b.searches {
		switch {
		case reflect.DeepEqual(s, []string{"PLAT", "OPS"}):
			combined++
		case len(s) == 1:
			single++
		default:
			t.Errorf("unexpected search over %v", s)
		}
	}
	if combined == 0 || single != 2 {
		t.Errorf("searches = %v; want the page query over both and one count per project", b.searches)
	}
	if n, _ := repo.CountIssues(ctx, "p1"); n != 3 || sum.Fetched != 3 {
		t.Errorf("stored %d, fetched %d; want 3 from both projects", n, sum.Fetched)
	}
	state, _ := repo.SyncState(ctx, "p1")
	if state.ProjectTotals["PLAT"] != 2 || state.ProjectTotals["OPS"] != 1 || state.ProjectTotal != 3 || sum.ProjectTotal != 3 {
		t.Errorf("totals = %v (%d), summary %d; want PLAT 2 and OPS 1", state.ProjectTotals, state.ProjectTotal, sum.ProjectTotal)
	}
	for p, want := range map[string]string{"PLAT": "Task", "OPS": "Incident"} {
		if ty, _ := repo.ProjectTypes(ctx, "p1", p); len(ty) != 1 || ty[0].Name != want {
			t.Errorf("%s types = %+v, want %s", p, ty, want)
		}
		if vs, _ := repo.Versions(ctx, "p1", p); len(vs) != 1 || vs[0].Project != p {
			t.Errorf("%s versions = %+v", p, vs)
		}
		if cs, _ := repo.Components(ctx, "p1", p); len(cs) != 1 || cs[0].Project != p {
			t.Errorf("%s components = %+v", p, cs)
		}
	}
	perms, _ := repo.Permissions(ctx, "p1")
	if !perms["PLAT"]["CREATE_ISSUES"] || perms["OPS"]["CREATE_ISSUES"] || len(perms) != 2 {
		t.Errorf("permissions = %+v; want one answer per project", perms)
	}
}

func TestAFailedReadOfOneProjectsReleasesLeavesTheOthersAndItsOwn(t *testing.T) {
	repo, ctx := newRepo(t), context.Background()
	b := twoProjects()
	e := syncer.New(b, repo)
	e.ExtraProjects = []string{"OPS"}
	if _, err := e.Sync(ctx, "p1", "PLAT", "", false, nil); err != nil {
		t.Fatal(err)
	}
	b.versions["PLAT"] = []backend.Version{{ID: 1, Project: "PLAT", Name: "plat 1.1"}}
	b.versionErr["OPS"] = errors.New("jira: 500")
	if _, err := e.Sync(ctx, "p1", "PLAT", "", true, nil); err != nil {
		t.Fatal(err)
	}
	if vs, _ := repo.Versions(ctx, "p1", "PLAT"); len(vs) != 1 || vs[0].Name != "plat 1.1" {
		t.Errorf("PLAT versions = %+v, want the refresh", vs)
	}
	if vs, _ := repo.Versions(ctx, "p1", "OPS"); len(vs) != 1 || vs[0].Name != "ops 1.0" {
		t.Errorf("OPS versions = %+v, want the earlier ones kept", vs)
	}
}

func TestAFullSyncKeepsEveryProjectsRowsAndDrafts(t *testing.T) {
	repo, ctx := newRepo(t), context.Background()
	b := twoProjects()
	e := syncer.New(b, repo)
	e.ExtraProjects = []string{"OPS"}
	draft, err := repo.CreateDraftVersion(ctx, "p1", "OPS", issuerepoVersionFields("ops 2.0"))
	if err != nil {
		t.Fatal(err)
	}
	if _, err := e.Sync(ctx, "p1", "PLAT", "", true, nil); err != nil {
		t.Fatal(err)
	}
	if _, err := e.Sync(ctx, "p1", "PLAT", "", true, nil); err != nil {
		t.Fatal(err)
	}
	for _, key := range []string{"PLAT-1", "OPS-1"} {
		if _, err := repo.GetIssue(ctx, "p1", key); err != nil {
			t.Errorf("%s is gone after a full sync: %v", key, err)
		}
	}
	found := false
	vs, _ := repo.Versions(ctx, "p1", "OPS")
	for _, v := range vs {
		found = found || v.ID == draft.ID
	}
	if !found {
		t.Errorf("the OPS draft release did not survive a full sync: %+v", vs)
	}
}

func TestSyncBoardsReadsEachProjectKeepsAnyOfTheirBoardsAndRecordsTheProject(t *testing.T) {
	repo, boards := newBoardRepos(t)
	ctx := context.Background()
	b := twoProjects()
	b.projBoards = map[string][]backend.Board{
		"PLAT": {{ID: 1, Name: "Plat", Type: backend.BoardTypeScrum, ProjectKey: "PLAT"}, {ID: 3, Name: "Shared", Type: backend.BoardTypeScrum, ProjectKey: "OPS"}, {ID: 9, Name: "Other team", Type: backend.BoardTypeScrum, ProjectKey: "XYZ"}},
		"OPS":  {{ID: 2, Name: "Ops", Type: backend.BoardTypeKanban, ProjectKey: "OPS"}, {ID: 3, Name: "Shared", Type: backend.BoardTypeScrum, ProjectKey: "OPS"}},
	}
	b.fake.columns = map[int][]backend.BoardColumn{1: {{Name: "To Do"}}, 2: {{Name: "To Do"}}, 3: {{Name: "To Do"}}}
	e := syncer.New(b, repo)
	e.Boards = boards
	e.ExtraProjects = []string{"OPS"}
	sum, err := e.SyncBoards(ctx, "p1", "PLAT", nil)
	if err != nil {
		t.Fatal(err)
	}
	if sum.Boards != 3 || sum.Foreign != 1 {
		t.Errorf("summary = %+v; want 3 boards (Shared once) and the other team's left alone", sum)
	}
	got, _ := boards.ListBoards(ctx, "p1")
	if len(got) != 3 {
		t.Fatalf("boards = %+v", got)
	}
	for _, scope := range b.keyScopes {
		if !reflect.DeepEqual(scope, []string{"PLAT", "OPS"}) {
			t.Errorf("a board's cards were narrowed to %v; want every project of the profile", scope)
		}
	}
	if err := boards.RemoveProjectBoards(ctx, "p1", "OPS"); err != nil {
		t.Fatal(err)
	}
	left, _ := boards.ListBoards(ctx, "p1")
	if len(left) != 1 || left[0].Name != "Plat" {
		t.Errorf("after removing OPS the boards are %+v; want Plat only", left)
	}
}

func issuerepoVersionFields(name string) issuerepo.VersionFields {
	return issuerepo.VersionFields{Name: name}
}
