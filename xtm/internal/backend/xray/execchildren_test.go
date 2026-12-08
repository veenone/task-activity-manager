package xray

import (
	"context"
	"testing"

	"agile-suite/xtm/internal/backend"
	"agile-suite/xtm/internal/jira"
)

// TestAdapterNestsExecutionsThroughIssueLinks: Xray declares nested
// executions and answers them through the Jira client, here in demo mode.
func TestAdapterNestsExecutionsThroughIssueLinks(t *testing.T) {
	a := New(jira.NewClient("demo", "t"))
	if !a.Capabilities().SupportsExecChildren {
		t.Fatal("SupportsExecChildren is false on Xray")
	}
	var b backend.Backend = a
	linker, ok := b.(backend.ExecChildLinker)
	if !ok {
		t.Fatal("xray adapter does not implement ExecChildLinker")
	}
	links, err := linker.ListExecChildLinks(context.Background(), []string{"DEMO-TE-1", "DEMO-TE-2", "DEMO-TE-3"}, "Hierarchy")
	if err != nil {
		t.Fatalf("ListExecChildLinks: %v", err)
	}
	if len(links) != 2 || links[0] != (backend.ExecChildLink{ParentKey: "DEMO-TE-1", ChildKey: "DEMO-TE-2", LinkID: "demo-child-1"}) {
		t.Fatalf("links = %+v, want the demo nesting under DEMO-TE-1", links)
	}
}
