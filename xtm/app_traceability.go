package main

import "agile-suite/xtm/internal/testrepo"

// GetTraceGraph returns the traceability view's graph (#711): requirements,
// their Tests, the executions those ran in and what holds them, narrowed by
// the filter. The cross-project filter compares each execution's project key
// against the profile's.
func (a *App) GetTraceGraph(profileID string, filter testrepo.TraceFilter) (testrepo.TraceGraph, error) {
	if err := a.requireStore(); err != nil {
		return testrepo.TraceGraph{Nodes: []testrepo.TraceNode{}, Edges: []testrepo.TraceEdge{}}, err
	}
	projectKey := ""
	if p, err := a.profiles.Get(profileID); err == nil {
		projectKey = p.ProjectKey
	}
	return a.repo.GetTraceGraph(profileID, projectKey, filter)
}
