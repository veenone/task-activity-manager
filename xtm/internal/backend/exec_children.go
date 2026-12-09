// Test Executions held by other Test Executions (#688).

package backend

import "context"

// ExecChildLink is one parent-to-child link between two Test Executions,
// recorded in Jira as an issue link. LinkID is what a removal deletes by.
type ExecChildLink struct {
	ParentKey string `json:"parentKey"`
	ChildKey  string `json:"childKey"`
	LinkID    string `json:"linkId"`
}

// ExecChildLinker is the optional capability for nesting executions. Only a
// backend whose executions are Jira issues with issue links can answer it, and
// of those only Xray does today: Zephyr's executions are not issues, and Kiwi
// has no issue links. It stays off Backend for the reason RunStepResultManager
// does. Callers gate on Capabilities().SupportsExecChildren and type-assert.
type ExecChildLinker interface {
	// ListExecChildLinks reads the links of linkType among execKeys, each
	// reported once from its parent.
	ListExecChildLinks(ctx context.Context, execKeys []string, linkType string) ([]ExecChildLink, error)
	// LinkExecChild records childKey as a child of parentKey.
	LinkExecChild(ctx context.Context, parentKey, childKey, linkType string) error
	// UnlinkIssue deletes one issue link by its id.
	UnlinkIssue(ctx context.Context, linkID string) error
}
