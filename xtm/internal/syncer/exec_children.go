// Nested Test Executions (#688): the sync reads the parent-to-child links of
// the profile's chosen type, and the commit writes queued adds and removes.
//
// Both go through backend.ExecChildLinker, which only Xray implements. A
// commit reads the parent's links from Jira before writing, because a create
// returns no link id and a stored one may be stale: an add whose link already
// exists and a remove whose link is already gone are both satisfied, which
// also makes a retried commit safe.

package syncer

import (
	"context"
	"encoding/json"
	"log"

	"agile-suite/xtm/internal/backend"
	"agile-suite/xtm/internal/testrepo"
)

const (
	skipReasonExecChildren       = "backend cannot nest Test Executions"
	skipReasonExecChildrenNoType = "no link type is set for nested executions in the profile"
	entityExecChildAdd           = "exec_child_add"
	entityExecChildRemove        = "exec_child_remove"
)

// execChildLinker returns the backend's linker when it declares nesting.
func (e *Engine) execChildLinker() (backend.ExecChildLinker, bool) {
	if !e.backend.Capabilities().SupportsExecChildren {
		return nil, false
	}
	linker, ok := e.backend.(backend.ExecChildLinker)
	return linker, ok
}

// syncExecChildren replaces the cached links with the ones Jira holds between
// cached executions. With nesting off the cache is cleared. Best-effort: a
// failed read keeps what the last sync stored.
func (e *Engine) syncExecChildren(ctx context.Context, profileID string) {
	linker, ok := e.execChildLinker()
	if !ok {
		return
	}
	linkType, err := e.repo.ExecChildLinkType(profileID)
	if err != nil {
		log.Printf("xtm: read nested execution link type: %v (skipping)", err)
		return
	}
	var keep []testrepo.ExecChildLink
	if linkType != "" {
		execs, err := e.repo.ListContainers(profileID, backend.KindTestExec)
		if err != nil {
			log.Printf("xtm: list executions for nesting: %v (skipping)", err)
			return
		}
		cached := make(map[string]bool, len(execs))
		keys := make([]string, len(execs))
		for i, c := range execs {
			cached[c.Key] = true
			keys[i] = c.Key
		}
		links, err := linker.ListExecChildLinks(ctx, keys, linkType)
		if err != nil {
			log.Printf("xtm: read nested execution links: %v (skipping)", err)
			return
		}
		for _, l := range links {
			// A link of this type to anything but a cached execution (another
			// issue type, another project) is not a child.
			if cached[l.ChildKey] && cached[l.ParentKey] {
				keep = append(keep, testrepo.ExecChildLink{ParentKey: l.ParentKey, ChildKey: l.ChildKey, LinkID: l.LinkID})
			}
		}
	}
	if err := e.repo.ReplaceExecChildLinks(profileID, keep); err != nil {
		log.Printf("xtm: store nested execution links: %v (skipping)", err)
	}
}

// commitExecChildren pushes queued child adds and removes, one parent row at a
// time. A row that fails stays pending for the next commit.
func (e *Engine) commitExecChildren(ctx context.Context, profileID string, rows []testrepo.PendingChange, result *CommitResult) {
	if len(rows) == 0 {
		return
	}
	linker, ok := e.execChildLinker()
	if !ok {
		e.skipRows(rows, skipReasonExecChildren, result)
		return
	}
	linkType, err := e.repo.ExecChildLinkType(profileID)
	if err != nil || linkType == "" {
		e.skipRows(rows, skipReasonExecChildrenNoType, result)
		return
	}
	for _, row := range rows {
		var payload struct {
			Members []string `json:"members"`
		}
		if err := json.Unmarshal([]byte(row.AfterVal), &payload); err != nil {
			result.Failed = append(result.Failed, FailedCommit{TestKey: row.EntityKey, Error: "malformed child execution change"})
			continue
		}
		if err := e.writeExecChildren(ctx, linker, linkType, row, payload.Members); err != nil {
			result.Failed = append(result.Failed, FailedCommit{TestKey: row.EntityKey, Error: "child executions: " + sanitizeError(err.Error())})
			continue
		}
		if err := e.clearPending(profileID, []int64{row.ID}); err != nil {
			result.Failed = append(result.Failed, FailedCommit{TestKey: row.EntityKey, Error: "Jira accepted the child executions but local cleanup failed: " + err.Error()})
			continue
		}
		result.Succeeded = append(result.Succeeded, row.EntityKey)
	}
}

// writeExecChildren applies one parent's queued children against the links
// Jira holds for that parent now.
func (e *Engine) writeExecChildren(ctx context.Context, linker backend.ExecChildLinker, linkType string, row testrepo.PendingChange, children []string) error {
	live, err := linker.ListExecChildLinks(ctx, []string{row.EntityKey}, linkType)
	if err != nil {
		return err
	}
	existing := make(map[string]string, len(live))
	for _, l := range live {
		if l.ParentKey == row.EntityKey {
			existing[l.ChildKey] = l.LinkID
		}
	}
	for _, child := range children {
		id, linked := existing[child]
		switch {
		case row.EntityType == entityExecChildAdd && !linked:
			err = linker.LinkExecChild(ctx, row.EntityKey, child, linkType)
		case row.EntityType == entityExecChildRemove && linked:
			err = linker.UnlinkIssue(ctx, id)
		}
		if err != nil {
			return err
		}
	}
	return nil
}
