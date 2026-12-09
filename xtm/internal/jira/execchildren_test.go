package jira

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"testing"
)

// TestLinkExecChildPutsTheParentOnTheOutwardLabel pins the write direction: the
// parent is the inwardIssue, so in Jira it reads the type's outward label
// ("QA-1 contains QA-2"), the same rule UpdateTestRequirements was verified
// against.
func TestLinkExecChildPutsTheParentOnTheOutwardLabel(t *testing.T) {
	var body map[string]any
	var method, path string
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		method, path = r.Method, r.URL.Path
		raw, _ := io.ReadAll(r.Body)
		_ = json.Unmarshal(raw, &body)
		w.WriteHeader(http.StatusCreated)
	}))
	defer srv.Close()

	if err := newTestClient(srv).LinkExecChild(context.Background(), "QA-1", "QA-2", "Hierarchy"); err != nil {
		t.Fatalf("LinkExecChild: %v", err)
	}
	if method != http.MethodPost || path != "/rest/api/2/issueLink" {
		t.Fatalf("request = %s %s, want POST /rest/api/2/issueLink", method, path)
	}
	in, _ := body["inwardIssue"].(map[string]any)
	out, _ := body["outwardIssue"].(map[string]any)
	typ, _ := body["type"].(map[string]any)
	if in["key"] != "QA-1" || out["key"] != "QA-2" || typ["name"] != "Hierarchy" {
		t.Fatalf("body = %v, want parent QA-1 inward, child QA-2 outward, type Hierarchy", body)
	}
}

// TestUnlinkIssueDeletesByID checks a removal addresses the link, not an issue.
func TestUnlinkIssueDeletesByID(t *testing.T) {
	var method, path string
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		method, path = r.Method, r.URL.Path
		w.WriteHeader(http.StatusNoContent)
	}))
	defer srv.Close()

	if err := newTestClient(srv).UnlinkIssue(context.Background(), "9001"); err != nil {
		t.Fatalf("UnlinkIssue: %v", err)
	}
	if method != http.MethodDelete || path != "/rest/api/2/issueLink/9001" {
		t.Fatalf("request = %s %s, want DELETE /rest/api/2/issueLink/9001", method, path)
	}
}

// TestParseExecChildLinksKeepsTheOutwardSideOfTheType reads the shape Jira
// returns in a parent's issuelinks: the child under outwardIssue. A link of
// another type, and the same type seen from the child (inwardIssue), are not
// a parent-to-child pair of this issue.
func TestParseExecChildLinksKeepsTheOutwardSideOfTheType(t *testing.T) {
	raw := `[{"key":"QA-1","fields":{"issuelinks":[
		{"id":"10","type":{"name":"Hierarchy"},"outwardIssue":{"key":"QA-2"}},
		{"id":"11","type":{"name":"Relates"},"outwardIssue":{"key":"QA-3"}},
		{"id":"12","type":{"name":"Hierarchy"},"inwardIssue":{"key":"QA-9"}}
	]}}]`
	var issues []bugSearchIssue
	if err := json.Unmarshal([]byte(raw), &issues); err != nil {
		t.Fatalf("decode fixture: %v", err)
	}
	got := parseExecChildLinks(issues, "hierarchy")
	if len(got) != 1 || got[0] != (ExecChildLink{ParentKey: "QA-1", ChildKey: "QA-2", LinkID: "10"}) {
		t.Fatalf("links = %+v, want only QA-1 -> QA-2 (10)", got)
	}
}

// TestDemoExecChildLinksNeedTheDemoType: demo nesting exists only under the
// demo instance's containment type, so an unset or other type shows none.
func TestDemoExecChildLinksNeedTheDemoType(t *testing.T) {
	demo := newClientWith("demo", "t", http.DefaultClient)
	keys := []string{"DEMO-TE-1", "DEMO-TE-2", "DEMO-TE-3"}
	if got, _ := demo.ListExecChildLinks(context.Background(), keys, "Relates"); len(got) != 0 {
		t.Fatalf("Relates links = %+v, want none", got)
	}
	got, err := demo.ListExecChildLinks(context.Background(), keys, demoContainsLinkType)
	if err != nil {
		t.Fatalf("ListExecChildLinks: %v", err)
	}
	if len(got) != 2 || got[0].ParentKey != "DEMO-TE-1" || got[0].ChildKey != "DEMO-TE-2" || got[1].ChildKey != "DEMO-TE-3" {
		t.Fatalf("demo links = %+v, want DEMO-TE-1 holding DEMO-TE-2 and DEMO-TE-3", got)
	}
}
