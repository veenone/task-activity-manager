// Test Executions held by other Test Executions (#688).
//
// The grouping lives in Jira as issue links, so exec_child is a cache of them
// plus whatever the user queued. Adds and removes go through the pending-change
// journal with the same add/remove pair test membership uses (readMembers and
// writeMembers), so adding a child and removing it again before a commit
// leaves nothing behind. syncer/commit_exec_children.go is the only writer to
// Jira.

package testrepo

import (
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"slices"
	"strings"
)

// ExecChildLink is one synced parent-to-child link between executions.
type ExecChildLink struct {
	ParentKey string
	ChildKey  string
	LinkID    string
}

// ExecChild is a child execution as the parent's card shows it. Rollup covers
// the child and everything under it.
type ExecChild struct {
	Key     string    `json:"key"`
	Summary string    `json:"summary"`
	Status  string    `json:"status"`
	Rollup  RunRollup `json:"rollup"`
}

// ExecChildRefusal names a child that was not added and why.
type ExecChildRefusal struct {
	Key    string `json:"key"`
	Reason string `json:"reason"`
}

// ExecChildResult reports an add or remove of child executions: the ones
// changed, the ones already in the wanted state, and the ones refused.
type ExecChildResult struct {
	Changed []string           `json:"changed"`
	Skipped []string           `json:"skipped"`
	Refused []ExecChildRefusal `json:"refused"`
}

// execTreeCTE names an execution and everything under it as "tree". UNION, not
// UNION ALL, so a loop someone linked by hand in Jira still terminates. Its two
// arguments are the root key and the profile id.
const execTreeCTE = `WITH RECURSIVE tree(k) AS (
	SELECT ?
	UNION
	SELECT e.child_key FROM exec_child e JOIN tree ON e.parent_key = tree.k WHERE e.profile_id = ?
) `

// ExecChildLinkType returns the Jira link type the profile reads as
// "contains", or "" when nesting is off.
func (r *Repository) ExecChildLinkType(profileID string) (string, error) {
	var linkType string
	err := r.db.QueryRow(`SELECT link_type FROM exec_child_link_type WHERE profile_id = ?`, profileID).Scan(&linkType)
	if errors.Is(err, sql.ErrNoRows) {
		return "", nil
	}
	if err != nil {
		return "", fmt.Errorf("read nested execution link type: %w", err)
	}
	return linkType, nil
}

// SetExecChildLinkType records the profile's containment link type. A blank
// name turns nesting off.
func (r *Repository) SetExecChildLinkType(profileID, linkType string) error {
	linkType = strings.TrimSpace(linkType)
	if linkType == "" {
		_, err := r.db.Exec(`DELETE FROM exec_child_link_type WHERE profile_id = ?`, profileID)
		return err
	}
	_, err := r.db.Exec(
		`INSERT INTO exec_child_link_type (profile_id, link_type) VALUES (?, ?)
		 ON CONFLICT(profile_id) DO UPDATE SET link_type = excluded.link_type`,
		profileID, linkType)
	return err
}

// ListExecChildren returns a parent's child executions in key order, each with
// the consolidated results of its own subtree.
func (r *Repository) ListExecChildren(profileID, parentKey string) ([]ExecChild, error) {
	rows, err := r.db.Query(
		`SELECT e.child_key, COALESCE(c.summary, ''), COALESCE(c.status, '')
		 FROM exec_child e
		 LEFT JOIN test_container c ON c.profile_id = e.profile_id AND c.jira_key = e.child_key
		 WHERE e.profile_id = ? AND e.parent_key = ?
		 ORDER BY e.child_key`,
		profileID, parentKey)
	if err != nil {
		return nil, fmt.Errorf("list child executions: %w", err)
	}
	out := []ExecChild{}
	for rows.Next() {
		var c ExecChild
		if err := rows.Scan(&c.Key, &c.Summary, &c.Status); err != nil {
			_ = rows.Close()
			return nil, err
		}
		out = append(out, c)
	}
	_ = rows.Close()
	if err := rows.Err(); err != nil {
		return nil, err
	}
	for i := range out {
		if out[i].Rollup, err = r.GetRunRollup(profileID, out[i].Key); err != nil {
			return nil, err
		}
	}
	return out, nil
}

// AddExecChildren queues child executions under a parent. A child that would
// make a loop, is the parent itself, or is not a committed execution is
// refused with a reason rather than failing the whole call.
func (r *Repository) AddExecChildren(profileID, parentKey string, childKeys []string) (ExecChildResult, error) {
	return r.changeExecChildren(profileID, parentKey, childKeys, true)
}

// RemoveExecChildren queues the removal of child executions. Removing a child
// that was only added locally cancels the add instead.
func (r *Repository) RemoveExecChildren(profileID, parentKey string, childKeys []string) (ExecChildResult, error) {
	return r.changeExecChildren(profileID, parentKey, childKeys, false)
}

func (r *Repository) changeExecChildren(profileID, parentKey string, childKeys []string, add bool) (ExecChildResult, error) {
	res := ExecChildResult{Changed: []string{}, Skipped: []string{}, Refused: []ExecChildRefusal{}}
	tx, err := r.db.Begin()
	if err != nil {
		return res, fmt.Errorf("begin transaction: %w", err)
	}
	defer func() { _ = tx.Rollback() }()

	if reason, err := execRefusal(tx, profileID, parentKey); err != nil {
		return res, err
	} else if reason != "" {
		return res, errors.New(reason)
	}
	adds, err := readMembers(tx, profileID, entityExecChildAdd, parentKey)
	if err != nil {
		return res, err
	}
	removes, err := readMembers(tx, profileID, entityExecChildRemove, parentKey)
	if err != nil {
		return res, err
	}
	queued, opposite := &removes, &adds
	entityType, action := entityExecChildRemove, "remove-child-local"
	if add {
		queued, opposite = &adds, &removes
		entityType, action = entityExecChildAdd, "add-child-local"
	}

	for _, child := range childKeys {
		child = strings.TrimSpace(child)
		if child == "" {
			continue
		}
		linked, err := isExecChild(tx, profileID, parentKey, child)
		if err != nil {
			return res, err
		}
		if linked == add {
			res.Skipped = append(res.Skipped, child)
			continue
		}
		if add {
			reason, err := childRefusal(tx, profileID, parentKey, child)
			if err != nil {
				return res, err
			}
			if reason != "" {
				res.Refused = append(res.Refused, ExecChildRefusal{Key: child, Reason: reason})
				continue
			}
			_, err = tx.Exec(`INSERT INTO exec_child (profile_id, parent_key, child_key, link_id) VALUES (?, ?, ?, '')`, profileID, parentKey, child)
			if err != nil {
				return res, fmt.Errorf("add child execution: %w", err)
			}
		} else if _, err := tx.Exec(`DELETE FROM exec_child WHERE profile_id = ? AND parent_key = ? AND child_key = ?`, profileID, parentKey, child); err != nil {
			return res, fmt.Errorf("remove child execution: %w", err)
		}
		if slices.Contains(*opposite, child) {
			*opposite = removeString(*opposite, child)
		} else if !slices.Contains(*queued, child) {
			*queued = append(*queued, child)
		}
		res.Changed = append(res.Changed, child)
	}
	if len(res.Changed) == 0 {
		return res, nil
	}
	if err := writeMembers(tx, profileID, entityExecChildAdd, parentKey, "testexec", adds); err != nil {
		return res, err
	}
	if err := writeMembers(tx, profileID, entityExecChildRemove, parentKey, "testexec", removes); err != nil {
		return res, err
	}
	before, after := strings.Join(res.Changed, " "), ""
	if add {
		before, after = after, before
	}
	if err := writeAudit(tx, profileID, entityType, parentKey, action, "members", before, after, ""); err != nil {
		return res, err
	}
	return res, tx.Commit()
}

// execRefusal says why key cannot take part in nesting, or "" when it can: it
// must be a cached Test Execution that already exists in Jira, because a link
// needs a real issue key on both ends.
func execRefusal(tx *sql.Tx, profileID, key string) (string, error) {
	var kind string
	err := tx.QueryRow(`SELECT kind FROM test_container WHERE profile_id = ? AND jira_key = ?`, profileID, key).Scan(&kind)
	if errors.Is(err, sql.ErrNoRows) || (err == nil && kind != "testexec") {
		return fmt.Sprintf("%s is not a synced Test Execution", key), nil
	}
	if err != nil {
		return "", fmt.Errorf("read execution: %w", err)
	}
	var one int
	err = tx.QueryRow(`SELECT 1 FROM pending_change WHERE profile_id = ? AND entity_type = ? AND entity_key = ?`,
		profileID, entityContainerAdd, key).Scan(&one)
	if err == nil {
		return fmt.Sprintf("%s is not in Jira yet; commit it first", key), nil
	}
	if !errors.Is(err, sql.ErrNoRows) {
		return "", fmt.Errorf("check pending create: %w", err)
	}
	return "", nil
}

// childRefusal says why child cannot go under parent, or "" when it can.
func childRefusal(tx *sql.Tx, profileID, parentKey, child string) (string, error) {
	if child == parentKey {
		return fmt.Sprintf("%s cannot hold itself", child), nil
	}
	if reason, err := execRefusal(tx, profileID, child); err != nil || reason != "" {
		return reason, err
	}
	below, err := queryColumn[string](tx, "read execution tree", execTreeCTE+`SELECT k FROM tree`, child, profileID)
	if err != nil {
		return "", err
	}
	if slices.Contains(below, parentKey) {
		return fmt.Sprintf("%s already holds %s, so adding it here would make a loop", child, parentKey), nil
	}
	return "", nil
}

func isExecChild(tx *sql.Tx, profileID, parentKey, child string) (bool, error) {
	var one int
	err := tx.QueryRow(`SELECT 1 FROM exec_child WHERE profile_id = ? AND parent_key = ? AND child_key = ?`,
		profileID, parentKey, child).Scan(&one)
	if errors.Is(err, sql.ErrNoRows) {
		return false, nil
	}
	if err != nil {
		return false, fmt.Errorf("check child execution: %w", err)
	}
	return true, nil
}

// ReplaceExecChildLinks swaps the profile's synced links for links, then lays
// the queued adds and removes back on top so a sync never drops a change the
// user has not committed.
func (r *Repository) ReplaceExecChildLinks(profileID string, links []ExecChildLink) error {
	tx, err := r.db.Begin()
	if err != nil {
		return fmt.Errorf("begin transaction: %w", err)
	}
	defer func() { _ = tx.Rollback() }()
	if _, err := tx.Exec(`DELETE FROM exec_child WHERE profile_id = ?`, profileID); err != nil {
		return fmt.Errorf("clear child executions: %w", err)
	}
	for _, l := range links {
		if _, err := tx.Exec(
			`INSERT OR IGNORE INTO exec_child (profile_id, parent_key, child_key, link_id) VALUES (?, ?, ?, ?)`,
			profileID, l.ParentKey, l.ChildKey, l.LinkID); err != nil {
			return fmt.Errorf("store child execution: %w", err)
		}
	}
	if _, err := tx.Exec(
		`INSERT OR IGNORE INTO exec_child (profile_id, parent_key, child_key, link_id)
		 SELECT p.profile_id, p.entity_key, m.value, ''
		 FROM pending_change p, json_each(p.after_val, '$.members') m
		 WHERE p.profile_id = ? AND p.entity_type = ? AND p.field = 'members'`,
		profileID, entityExecChildAdd); err != nil {
		return fmt.Errorf("reapply pending child adds: %w", err)
	}
	if _, err := tx.Exec(
		`DELETE FROM exec_child WHERE profile_id = ? AND EXISTS (
		   SELECT 1 FROM pending_change p, json_each(p.after_val, '$.members') m
		   WHERE p.profile_id = exec_child.profile_id AND p.entity_type = ? AND p.field = 'members'
		     AND p.entity_key = exec_child.parent_key AND m.value = exec_child.child_key)`,
		profileID, entityExecChildRemove); err != nil {
		return fmt.Errorf("reapply pending child removes: %w", err)
	}
	return tx.Commit()
}

// discardExecChildChange undoes a queued add or remove in the cache. The
// pending row itself is dropped by DiscardPendingChange.
func discardExecChildChange(tx *sql.Tx, profileID, entityType, parentKey, afterVal string) error {
	var p membershipPayload
	if err := json.Unmarshal([]byte(afterVal), &p); err != nil {
		return fmt.Errorf("decode child execution payload: %w", err)
	}
	stmt := `DELETE FROM exec_child WHERE profile_id = ? AND parent_key = ? AND child_key = ?`
	if entityType == entityExecChildRemove {
		stmt = `INSERT OR IGNORE INTO exec_child (profile_id, parent_key, child_key, link_id) VALUES (?, ?, ?, '')`
	}
	for _, child := range p.Members {
		if _, err := tx.Exec(stmt, profileID, parentKey, child); err != nil {
			return fmt.Errorf("undo child execution change: %w", err)
		}
	}
	return nil
}

// execScope returns the executions whose runs count toward key's consolidated
// results: key and everything under it when key is an execution, or nil for a
// plan or set, whose results span every execution.
func (r *Repository) execScope(profileID, key string) (map[string]bool, error) {
	var kind string
	err := r.db.QueryRow(`SELECT kind FROM test_container WHERE profile_id = ? AND jira_key = ?`, profileID, key).Scan(&kind)
	if errors.Is(err, sql.ErrNoRows) || (err == nil && kind != "testexec") {
		return nil, nil
	}
	if err != nil {
		return nil, fmt.Errorf("read container kind: %w", err)
	}
	keys, err := queryColumn[string](r.db, "read execution tree", execTreeCTE+`SELECT k FROM tree`, key, profileID)
	if err != nil {
		return nil, err
	}
	scope := make(map[string]bool, len(keys))
	for _, k := range keys {
		scope[k] = true
	}
	return scope, nil
}
