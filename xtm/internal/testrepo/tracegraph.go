package testrepo

import (
	"fmt"
	"sort"
)

// The traceability graph (#711) replaces the three Sankeys with one graph:
// requirements, the Tests covering them, the executions those Tests ran in
// with a status per run, and whatever holds those executions: the story a
// sub-task execution belongs to and the executions above it (#688). The view
// lays it out; this file only says what is connected.

// TraceFilter narrows the graph. Plans and Executions reach the runs through
// executionRunsFrom, the clause the XLSX export reads, so a filter cannot apply
// to one and not the other. Parents keeps runs in executions under one of the
// keys, a story or any execution above. CrossMembers keeps runs of Tests that
// live in another project; CrossProjectOnly keeps runs in executions of
// another project than the profile's.
type TraceFilter struct {
	Requirements     []string `json:"requirements"`
	Plans            []string `json:"plans"`
	Executions       []string `json:"executions"`
	Parents          []string `json:"parents"`
	CrossProjectOnly bool     `json:"crossProjectOnly"`
	CrossMembers     bool     `json:"crossMembers"`
}

// TraceNode is a requirement, test, execution or story. Status is the
// requirement's coverage, the Test's consolidated run result or the
// execution's workflow status. Epic is the requirement's epic key.
type TraceNode struct {
	ID      string `json:"id"`
	Kind    string `json:"kind"`
	Key     string `json:"key"`
	Summary string `json:"summary"`
	Status  string `json:"status"`
	Epic    string `json:"epic"`
}

// TraceEdge joins two nodes. Kind is "covers" (requirement to Test), "ran"
// (Test to the execution it ran in, Status the run's status), "subtask"
// (execution to its story) or "holds" (execution to the execution holding it).
type TraceEdge struct {
	Source string `json:"source"`
	Target string `json:"target"`
	Kind   string `json:"kind"`
	Status string `json:"status"`
}

// TraceGraph is the traceability view's whole graph.
type TraceGraph struct {
	Nodes []TraceNode `json:"nodes"`
	Edges []TraceEdge `json:"edges"`
}

type traceRun struct{ exec, test, status string }

// GetTraceGraph builds the graph from the local store. With a run filter
// (plans, executions, parents, cross-project only) the graph keeps the Tests
// that ran under it and the requirements covering them; without one it keeps
// every requirement, the Tests linked to them and every Test that ran.
func (r *Repository) GetTraceGraph(profileID, projectKey string, f TraceFilter) (TraceGraph, error) {
	out := TraceGraph{Nodes: []TraceNode{}, Edges: []TraceEdge{}}
	reqs, err := r.ListRequirementsWithCoverage(profileID)
	if err != nil {
		return out, err
	}
	testsByReq, err := r.requirementTestKeys(profileID)
	if err != nil {
		return out, err
	}
	runByTest, err := r.consolidatedRunByTest(profileID)
	if err != nil {
		return out, err
	}
	testSummary, err := r.testSummaries(profileID)
	if err != nil {
		return out, err
	}
	execs, err := r.traceExecs(profileID)
	if err != nil {
		return out, err
	}
	holders, err := r.execHolders(profileID)
	if err != nil {
		return out, err
	}
	runs, err := r.traceRuns(profileID, f)
	if err != nil {
		return out, err
	}

	parents := keySet(nonEmptyKeys(f.Parents))
	runFiltered := len(nonEmptyKeys(f.Plans)) > 0 || len(nonEmptyKeys(f.Executions)) > 0 || len(parents) > 0 || f.CrossProjectOnly
	kept := runs[:0]
	for _, run := range runs {
		if f.CrossProjectOnly && projectKey != "" && projectKeyOf(run.exec) == projectKey {
			continue
		}
		if len(parents) > 0 && !underAny(run.exec, parents, execs, holders) {
			continue
		}
		kept = append(kept, run)
	}

	reqFilter := keySet(nonEmptyKeys(f.Requirements))
	ranTests := map[string]bool{}
	for _, run := range kept {
		ranTests[run.test] = true
	}
	tests := map[string]bool{}
	nodes := map[string]TraceNode{}
	add := func(n TraceNode) {
		if _, ok := nodes[n.ID]; !ok {
			nodes[n.ID] = n
		}
	}
	for _, rq := range reqs {
		if len(reqFilter) > 0 && !reqFilter[rq.Key] {
			continue
		}
		var linked []string
		for _, tk := range testsByReq[rq.Key] {
			if !runFiltered || ranTests[tk] {
				linked = append(linked, tk)
			}
		}
		if runFiltered && len(linked) == 0 {
			continue
		}
		add(TraceNode{ID: "req:" + rq.Key, Kind: "requirement", Key: rq.Key, Summary: rq.Summary, Status: rq.Coverage, Epic: rq.EpicKey})
		for _, tk := range linked {
			tests[tk] = true
			out.Edges = append(out.Edges, TraceEdge{Source: "req:" + rq.Key, Target: "test:" + tk, Kind: "covers"})
		}
	}
	if len(reqFilter) == 0 {
		for tk := range ranTests {
			tests[tk] = true
		}
	}
	for tk := range tests {
		add(TraceNode{ID: "test:" + tk, Kind: "test", Key: tk, Summary: testSummary[tk], Status: runByTest[tk]})
	}

	held := map[string]bool{}
	var hold func(exec string)
	hold = func(exec string) {
		if held[exec] {
			return
		}
		held[exec] = true
		c := execs[exec]
		add(TraceNode{ID: "exec:" + exec, Kind: "execution", Key: exec, Summary: c.Summary, Status: c.Status})
		if c.ParentKey != "" {
			add(TraceNode{ID: "story:" + c.ParentKey, Kind: "story", Key: c.ParentKey, Summary: c.ParentSummary})
			out.Edges = append(out.Edges, TraceEdge{Source: "exec:" + exec, Target: "story:" + c.ParentKey, Kind: "subtask"})
		}
		for _, p := range holders[exec] {
			out.Edges = append(out.Edges, TraceEdge{Source: "exec:" + exec, Target: "exec:" + p, Kind: "holds"})
			hold(p)
		}
	}
	for _, run := range kept {
		if !tests[run.test] {
			continue
		}
		hold(run.exec)
		out.Edges = append(out.Edges, TraceEdge{Source: "test:" + run.test, Target: "exec:" + run.exec, Kind: "ran", Status: run.status})
	}

	for _, n := range nodes {
		out.Nodes = append(out.Nodes, n)
	}
	sort.Slice(out.Nodes, func(i, j int) bool { return out.Nodes[i].ID < out.Nodes[j].ID })
	sort.Slice(out.Edges, func(i, j int) bool {
		a, b := out.Edges[i], out.Edges[j]
		return a.Source+">"+a.Target+a.Kind < b.Source+">"+b.Target+b.Kind
	})
	return out, nil
}

// traceRuns reads the runs under the plan and execution filters through the
// export's own clause, dropping cross-project members unless asked for.
func (r *Repository) traceRuns(profileID string, f TraceFilter) ([]traceRun, error) {
	from, args := executionRunsFrom(profileID, f.Plans, f.Executions)
	if !f.CrossMembers {
		from += ` AND EXISTS (SELECT 1 FROM test_case t WHERE t.profile_id = l.profile_id AND t.jira_key = l.test_key)`
	}
	rows, err := r.db.Query(`SELECT l.container_key, l.test_key, l.run_status`+from, args...)
	if err != nil {
		return nil, fmt.Errorf("read trace runs: %w", err)
	}
	defer rows.Close()
	var out []traceRun
	for rows.Next() {
		var run traceRun
		if err := rows.Scan(&run.exec, &run.test, &run.status); err != nil {
			return nil, err
		}
		out = append(out, run)
	}
	return out, rows.Err()
}

// traceExecs returns every execution's summary, status and story.
func (r *Repository) traceExecs(profileID string) (map[string]Container, error) {
	rows, err := r.db.Query(
		`SELECT jira_key, summary, status, parent_key, parent_summary FROM test_container
		 WHERE profile_id = ? AND kind = 'testexec'`, profileID)
	if err != nil {
		return nil, fmt.Errorf("read executions: %w", err)
	}
	defer rows.Close()
	out := map[string]Container{}
	for rows.Next() {
		var c Container
		if err := rows.Scan(&c.Key, &c.Summary, &c.Status, &c.ParentKey, &c.ParentSummary); err != nil {
			return nil, err
		}
		out[c.Key] = c
	}
	return out, rows.Err()
}

// execHolders maps each execution to the executions holding it.
func (r *Repository) execHolders(profileID string) (map[string][]string, error) {
	rows, err := r.db.Query(`SELECT parent_key, child_key FROM exec_child WHERE profile_id = ? ORDER BY parent_key`, profileID)
	if err != nil {
		return nil, fmt.Errorf("read nested executions: %w", err)
	}
	defer rows.Close()
	out := map[string][]string{}
	for rows.Next() {
		var parent, child string
		if err := rows.Scan(&parent, &child); err != nil {
			return nil, err
		}
		out[child] = append(out[child], parent)
	}
	return out, rows.Err()
}

// underAny reports whether exec, its story, or any execution above it is in
// keys. seen stops a loop someone linked by hand in Jira.
func underAny(exec string, keys map[string]bool, execs map[string]Container, holders map[string][]string) bool {
	seen := map[string]bool{}
	queue := []string{exec}
	for len(queue) > 0 {
		e := queue[0]
		queue = queue[1:]
		if seen[e] {
			continue
		}
		seen[e] = true
		if keys[e] || keys[execs[e].ParentKey] {
			return true
		}
		queue = append(queue, holders[e]...)
	}
	return false
}
