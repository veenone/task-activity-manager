package jira

import (
	"encoding/json"
	"slices"
	"testing"

	corejira "agile-suite/core/jira"
	"agile-suite/tam/internal/backend"
)

// The sync reads every issue's links, with Jira's link id, so the store can
// draw the project's dependencies and remove a link later (#612).
func TestTheSyncAsksForAndKeepsEveryIssuesLinks(t *testing.T) {
	if !slices.Contains(baseFields, "issuelinks") {
		t.Fatalf("baseFields = %v, want issuelinks among them", baseFields)
	}
	raw := corejira.RawIssue{ID: "1", Key: "PLAT-1", Fields: map[string]json.RawMessage{
		"summary":    json.RawMessage(`"Checkout"`),
		"issuelinks": json.RawMessage(`[{"id":"10431","type":{"name":"Blocks"},"outwardIssue":{"key":"PLAT-2","fields":{"summary":"Pay","issuetype":{"name":"Story"}}}},` +
			`{"id":"10432","type":{"name":"Blocks"},"inwardIssue":{"key":"OPS-9","fields":{"summary":"Firewall","issuetype":{"name":"Task"},"status":{"name":"En cours","statusCategory":{"key":"indeterminate"}}}}},` +
			`{"id":"10433","type":{"name":"Relates"},"inwardIssue":{"key":"OPS-10","fields":{"summary":"Odd","issuetype":{"name":"Task"},"status":{"name":"Parked","statusCategory":{"key":"stalled"}}}}}]`),
	}}
	iss := parseIssue(raw, fieldIDs{}, "Requirement", projectTypes{})
	// The far end's status rides on the link (#700); a category key Jira does
	// not define is dropped, as it is for the issue's own status.
	want := []backend.Link{
		{ID: "10431", Direction: "outward", Type: "Blocks", Key: "PLAT-2", Summary: "Pay", IssueType: "Story"},
		{ID: "10432", Direction: "inward", Type: "Blocks", Key: "OPS-9", Summary: "Firewall", IssueType: "Task", Status: "En cours", StatusCategory: "indeterminate"},
		{ID: "10433", Direction: "inward", Type: "Relates", Key: "OPS-10", Summary: "Odd", IssueType: "Task", Status: "Parked"},
	}
	if !slices.Equal(iss.Links, want) {
		t.Errorf("links = %+v, want %+v", iss.Links, want)
	}
	// A response without the field says nothing about the issue's links.
	none := parseIssue(corejira.RawIssue{Key: "PLAT-3", Fields: map[string]json.RawMessage{}}, fieldIDs{}, "Requirement", projectTypes{})
	if none.Links != nil {
		t.Errorf("links without the field = %#v, want nil", none.Links)
	}
}
