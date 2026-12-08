// Test Executions held by other Test Executions (#688).
//
// Xray has no API for an execution inside an execution, so the parent records
// each child as a plain Jira issue link of a type the profile picks. The
// direction is fixed once, here: the parent is the link's inwardIssue and the
// child its outwardIssue, so in Jira the parent reads the type's outward label
// ("QA-1 contains QA-2") and the child the inward one. That is the same rule
// UpdateTestRequirements was verified against on a live instance.

package jira

import (
	"context"
	"fmt"
	"net/http"
	"sort"
	"strings"
)

// ExecChildLink is one parent-to-child link between two Test Executions.
// LinkID is Jira's issueLink id, which a removal deletes by.
type ExecChildLink struct {
	ParentKey string
	ChildKey  string
	LinkID    string
}

// demoContainsLinkType is the demo instance's containment link type, listed in
// demoIssueLinkTypes so the profile picker offers it.
const demoContainsLinkType = "Hierarchy"

// ListExecChildLinks reads the parent-to-child links of linkType among the
// given executions, through the same batched issuelinks search the bug harvest
// uses. Only the outward side of each link is kept, so a link is reported once,
// from its parent. The caller decides whether the child is an execution it
// knows.
func (c *Client) ListExecChildLinks(ctx context.Context, execKeys []string, linkType string) ([]ExecChildLink, error) {
	if strings.TrimSpace(linkType) == "" || len(execKeys) == 0 {
		return nil, nil
	}
	if isDemoURL(c.baseURL) {
		return demoExecChildLinks(execKeys, linkType), nil
	}
	var out []ExecChildLink
	for _, chunk := range chunkKeys(execKeys, bugSearchKeyChunk) {
		issues, err := c.searchBugIssueLinks(ctx, chunk)
		if err != nil {
			return nil, err
		}
		out = append(out, parseExecChildLinks(issues, linkType)...)
	}
	return out, nil
}

// parseExecChildLinks keeps each issue's links of linkType whose other end is
// the outward issue: from the parent's side that is the child. The type name
// compares case-insensitively, as Jira's own JQL does.
func parseExecChildLinks(issues []bugSearchIssue, linkType string) []ExecChildLink {
	out := []ExecChildLink{}
	for _, iss := range issues {
		for _, lk := range iss.Fields.IssueLinks {
			if lk.OutwardIssue == nil || lk.OutwardIssue.Key == "" || lk.Type == nil {
				continue
			}
			if !strings.EqualFold(strings.TrimSpace(lk.Type.Name), strings.TrimSpace(linkType)) {
				continue
			}
			out = append(out, ExecChildLink{ParentKey: iss.Key, ChildKey: lk.OutwardIssue.Key, LinkID: lk.ID})
		}
	}
	return out
}

// demoExecChildLinks gives the demo one nested execution: the first execution
// in key order holds the next two. Only under the demo containment type, so a
// profile that has not picked it sees no nesting, as on a real instance.
func demoExecChildLinks(execKeys []string, linkType string) []ExecChildLink {
	if !strings.EqualFold(linkType, demoContainsLinkType) || len(execKeys) < 3 {
		return nil
	}
	keys := append([]string(nil), execKeys...)
	sort.Strings(keys)
	return []ExecChildLink{
		{ParentKey: keys[0], ChildKey: keys[1], LinkID: "demo-child-1"},
		{ParentKey: keys[0], ChildKey: keys[2], LinkID: "demo-child-2"},
	}
}

// LinkExecChild records childKey as a child of parentKey with linkType. Jira
// answers 201 with no body, so the new link's id is only known after a read.
func (c *Client) LinkExecChild(ctx context.Context, parentKey, childKey, linkType string) error {
	if isDemoURL(c.baseURL) {
		return nil
	}
	if strings.TrimSpace(linkType) == "" {
		return fmt.Errorf("no link type is set for nested executions")
	}
	body := map[string]any{
		"type":         map[string]string{"name": linkType},
		"inwardIssue":  map[string]string{"key": parentKey},
		"outwardIssue": map[string]string{"key": childKey},
	}
	return c.writeJSONReturning(ctx, http.MethodPost, "/rest/api/2/issueLink", body, nil)
}

// UnlinkIssue deletes one issue link by its id.
func (c *Client) UnlinkIssue(ctx context.Context, linkID string) error {
	if isDemoURL(c.baseURL) {
		return nil
	}
	if strings.TrimSpace(linkID) == "" {
		return fmt.Errorf("issue link id is required")
	}
	return c.delete(ctx, "/rest/api/2/issueLink/"+linkID)
}
