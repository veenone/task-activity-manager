// Xray's side of nested Test Executions (#688): plain Jira issue links, so the
// adapter only converts between the client's type and the neutral one.

package xray

import (
	"context"

	"agile-suite/xtm/internal/backend"
)

var _ backend.ExecChildLinker = (*Adapter)(nil)

// ListExecChildLinks reads the parent-to-child links of linkType among execKeys.
func (a *Adapter) ListExecChildLinks(ctx context.Context, execKeys []string, linkType string) ([]backend.ExecChildLink, error) {
	links, err := a.c.ListExecChildLinks(ctx, execKeys, linkType)
	if err != nil {
		return nil, err
	}
	out := make([]backend.ExecChildLink, len(links))
	for i, l := range links {
		out[i] = backend.ExecChildLink{ParentKey: l.ParentKey, ChildKey: l.ChildKey, LinkID: l.LinkID}
	}
	return out, nil
}

// LinkExecChild records childKey as a child of parentKey.
func (a *Adapter) LinkExecChild(ctx context.Context, parentKey, childKey, linkType string) error {
	return a.c.LinkExecChild(ctx, parentKey, childKey, linkType)
}

// UnlinkIssue deletes one issue link by its id.
func (a *Adapter) UnlinkIssue(ctx context.Context, linkID string) error {
	return a.c.UnlinkIssue(ctx, linkID)
}
