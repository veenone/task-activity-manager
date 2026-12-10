package demo

import (
	"slices"
	"strconv"
	"strings"

	"agile-suite/tam/internal/backend"
)

// sprintScope reads a "sprint = N" query, the one narrowing the demo
// honours, and answers with the sprint id it names. Anything else, an empty
// scope included, is not one.
func sprintScope(jql string) (string, bool) {
	rest, ok := strings.CutPrefix(strings.TrimSpace(jql), "sprint")
	if !ok {
		return "", false
	}
	if rest, ok = strings.CutPrefix(strings.TrimSpace(rest), "="); !ok {
		return "", false
	}
	id := strings.TrimSpace(rest)
	if id == "" {
		return "", false
	}
	if _, err := strconv.Atoi(id); err != nil {
		return "", false
	}
	return id, true
}

// inProjects says whether the issue belongs to one of the projects a search or
// a board read names. No projects names every one.
func inProjects(iss backend.Issue, projects []string) bool {
	return len(projects) == 0 || slices.ContainsFunc(projects, func(p string) bool { return strings.EqualFold(p, iss.Project) })
}
