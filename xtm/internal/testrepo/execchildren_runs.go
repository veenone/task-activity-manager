package testrepo

import "fmt"

// ChildExecRun is one run of a child execution, shown read-only in the
// parent's member table with the execution it belongs to (#688).
type ChildExecRun struct {
	ExecMemberRun
	ExecKey     string `json:"execKey"`
	ExecSummary string `json:"execSummary"`
}

// GetChildExecutionRuns returns the runs of every execution under parentKey,
// at any depth, each tagged with its execution. The parent's own runs are not
// included.
func (r *Repository) GetChildExecutionRuns(profileID, parentKey string) ([]ChildExecRun, error) {
	type execRef struct{ key, summary string }
	rows, err := r.db.Query(execTreeCTE+
		`SELECT t.k, COALESCE(c.summary, '') FROM tree t
		 LEFT JOIN test_container c ON c.profile_id = ? AND c.jira_key = t.k
		 WHERE t.k <> ? ORDER BY t.k`,
		parentKey, profileID, profileID, parentKey)
	if err != nil {
		return nil, fmt.Errorf("read child executions: %w", err)
	}
	var execs []execRef
	for rows.Next() {
		var e execRef
		if err := rows.Scan(&e.key, &e.summary); err != nil {
			_ = rows.Close()
			return nil, err
		}
		execs = append(execs, e)
	}
	_ = rows.Close()
	if err := rows.Err(); err != nil {
		return nil, err
	}
	out := []ChildExecRun{}
	for _, e := range execs {
		members, err := r.GetExecutionMembersWithRuns(profileID, e.key)
		if err != nil {
			return nil, err
		}
		for _, m := range members {
			out = append(out, ChildExecRun{ExecMemberRun: m, ExecKey: e.key, ExecSummary: e.summary})
		}
	}
	return out, nil
}
