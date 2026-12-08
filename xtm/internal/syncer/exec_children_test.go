// Syncing and committing nested Test Executions (#688).

package syncer_test

import (
	"context"
	"testing"

	"agile-suite/xtm/internal/backend"
	"agile-suite/xtm/internal/syncer"
	"agile-suite/xtm/internal/testrepo"
)

// nestingBackend implements ExecChildLinker beside Backend, with just enough
// of the container sync to run it.
type nestingBackend struct {
	backend.Backend
	execs  []string
	links  []backend.ExecChildLink
	linked []string
	unlink []string
}

func (b *nestingBackend) Capabilities() backend.Capabilities {
	return backend.Capabilities{SupportsExecChildren: true}
}

func (b *nestingBackend) ListContainers(context.Context, string, func(int, int)) ([]backend.Container, []backend.ContainerLink, error) {
	cs := make([]backend.Container, len(b.execs))
	for i, k := range b.execs {
		cs[i] = backend.Container{Key: k, Kind: backend.KindTestExec, Summary: k}
	}
	return cs, nil, nil
}

func (b *nestingBackend) GetTestRuns(context.Context, string) ([]backend.TestRun, error) {
	return nil, nil
}

func (b *nestingBackend) ExecPlans(context.Context, string) ([]string, error) { return nil, nil }

func (b *nestingBackend) ListExecChildLinks(_ context.Context, keys []string, _ string) ([]backend.ExecChildLink, error) {
	in := map[string]bool{}
	for _, k := range keys {
		in[k] = true
	}
	var out []backend.ExecChildLink
	for _, l := range b.links {
		if in[l.ParentKey] {
			out = append(out, l)
		}
	}
	return out, nil
}

func (b *nestingBackend) LinkExecChild(_ context.Context, parent, child, linkType string) error {
	b.linked = append(b.linked, parent+">"+child+":"+linkType)
	return nil
}

func (b *nestingBackend) UnlinkIssue(_ context.Context, id string) error {
	b.unlink = append(b.unlink, id)
	return nil
}

func children(t *testing.T, repo *testrepo.Repository, profileID, parent string) []string {
	t.Helper()
	cs, err := repo.ListExecChildren(profileID, parent)
	if err != nil {
		t.Fatalf("list children: %v", err)
	}
	var keys []string
	for _, c := range cs {
		keys = append(keys, c.Key)
	}
	return keys
}

// TestSyncStoresOnlyLinksBetweenCachedExecutions: a link whose child is not a
// cached execution (another issue type, or another project) is not a child.
func TestSyncStoresOnlyLinksBetweenCachedExecutions(t *testing.T) {
	repo, profileID := newSyncerRepoWithProfile(t)
	if err := repo.SetExecChildLinkType(profileID, "Hierarchy"); err != nil {
		t.Fatalf("set link type: %v", err)
	}
	b := &nestingBackend{
		execs: []string{"QA-1", "QA-2"},
		links: []backend.ExecChildLink{
			{ParentKey: "QA-1", ChildKey: "QA-2", LinkID: "10"},
			{ParentKey: "QA-1", ChildKey: "QA-77", LinkID: "11"},
		},
	}
	if err := syncer.New(b, repo).SyncContainers(context.Background(), profileID, "QA", nil); err != nil {
		t.Fatalf("sync: %v", err)
	}
	if got := children(t, repo, profileID, "QA-1"); len(got) != 1 || got[0] != "QA-2" {
		t.Fatalf("children = %v, want [QA-2]", got)
	}

	// Turning nesting off clears what the last sync stored.
	if err := repo.SetExecChildLinkType(profileID, ""); err != nil {
		t.Fatalf("clear link type: %v", err)
	}
	if err := syncer.New(b, repo).SyncContainers(context.Background(), profileID, "QA", nil); err != nil {
		t.Fatalf("sync: %v", err)
	}
	if got := children(t, repo, profileID, "QA-1"); len(got) != 0 {
		t.Fatalf("children with nesting off = %v, want none", got)
	}
}

// TestCommitWritesChildLinksReadingTheParentFirst: an add creates the link, a
// remove deletes it by the id Jira holds now, and both clear their rows.
func TestCommitWritesChildLinksReadingTheParentFirst(t *testing.T) {
	repo, profileID := newSyncerRepoWithProfile(t)
	if err := repo.SetExecChildLinkType(profileID, "Hierarchy"); err != nil {
		t.Fatalf("set link type: %v", err)
	}
	b := &nestingBackend{
		execs: []string{"QA-1", "QA-2", "QA-3"},
		links: []backend.ExecChildLink{{ParentKey: "QA-1", ChildKey: "QA-2", LinkID: "10"}},
	}
	engine := syncer.New(b, repo)
	if err := engine.SyncContainers(context.Background(), profileID, "QA", nil); err != nil {
		t.Fatalf("sync: %v", err)
	}
	if _, err := repo.RemoveExecChildren(profileID, "QA-1", []string{"QA-2"}); err != nil {
		t.Fatalf("remove: %v", err)
	}
	if _, err := repo.AddExecChildren(profileID, "QA-1", []string{"QA-3"}); err != nil {
		t.Fatalf("add: %v", err)
	}

	result, err := engine.CommitChanges(context.Background(), profileID, "QA")
	if err != nil {
		t.Fatalf("commit: %v", err)
	}
	if len(result.Failed) != 0 || len(result.Skipped) != 0 {
		t.Fatalf("result = %+v, want a clean commit", result)
	}
	if len(b.linked) != 1 || b.linked[0] != "QA-1>QA-3:Hierarchy" {
		t.Errorf("linked %v, want QA-1>QA-3 with the profile's type", b.linked)
	}
	if len(b.unlink) != 1 || b.unlink[0] != "10" {
		t.Errorf("unlinked %v, want link 10", b.unlink)
	}
	if pending, _ := repo.ListPendingChanges(profileID); len(pending) != 0 {
		t.Errorf("rows still pending after commit: %+v", pending)
	}
}
