package demo

import (
	"fmt"
	"hash/fnv"
	"time"

	"agile-suite/tam/internal/backend"
)

// An extra project is a second, smaller project on the same demo instance, so
// a demo profile that covers several projects has something in each. It is
// built from the project key alone, the way the main dataset is, and its ids
// sit in a range of their own so two projects never share one.

// extraIDBase gives each extra project its own block of ids, because versions,
// components and issues are keyed by id alone in the cache.
func extraIDBase(projectKey string) int {
	h := fnv.New32a()
	_, _ = h.Write([]byte(projectKey))
	return 40000 + int(h.Sum32()%500)*20
}

// ExtraIssues is eight issues of an extra project: an epic with a story and a
// task under it, a bug, and work in every status, filed under its releases
// and components.
func ExtraIssues(projectKey string) []backend.Issue {
	base0 := extraIDBase(projectKey)
	rows := []struct {
		typ, summary, status, assignee string
		parent                         int
		version, component             int
	}{
		{backend.TypeEpic, "On-call and incident handling", "In Progress", "S. Kim", 0, 0, 0},
		{backend.TypeStory, "Pager rotation for the weekend", "In Progress", "S. Kim", 1, 1, 0},
		{backend.TypeTask, "Archive last quarter's incident reports", "To Do", "R. Anand", 1, 2, 1},
		{backend.TypeBug, "Alert fires twice for one outage", "To Do", "R. Anand", 0, 1, 0},
		{backend.TypeTask, "Rotate the on-call phone numbers", "Done", "S. Kim", 0, 0, 1},
		{backend.TypeStory, "Runbook for database failover", "Done", "PO", 0, 0, 1},
		{backend.TypeBug, "Status page shows the wrong region", "In Progress", "PO", 0, 1, 0},
		{backend.TypeTask, "Review alert thresholds", "To Do", "", 0, 2, 0},
	}
	out := make([]backend.Issue, 0, len(rows))
	for i, r := range rows {
		parent := ""
		if r.parent > 0 {
			parent = fmt.Sprintf("%s-%d", projectKey, r.parent)
		}
		created := base.Add(-time.Duration(20+i) * 24 * time.Hour)
		out = append(out, backend.Issue{
			Key: fmt.Sprintf("%s-%d", projectKey, i+1), ID: fmt.Sprintf("%d", base0+i), Project: projectKey,
			Type: r.typ, Summary: r.summary, Status: r.status, Assignee: r.assignee, Reporter: "PO", Priority: "Medium",
			Labels: []string{}, ParentKey: parent,
			Components:  []int{base0 + r.component},
			FixVersions: []int{base0 + r.version},
			Rank:        fmt.Sprintf("0|j%04d:", i),
			Created:     created.Format(time.RFC3339),
			Updated:     base.Add(time.Duration(3*24-i) * time.Hour).Format(time.RFC3339),
		})
	}
	return out
}

// ExtraVersions is an extra project's releases: one shipped, one open, one
// not planned yet.
func ExtraVersions(projectKey string) []backend.Version {
	b := extraIDBase(projectKey)
	return []backend.Version{
		{ID: b, Project: projectKey, Name: "2026.3", ReleaseDate: demoDay(-30), Released: true},
		{ID: b + 1, Project: projectKey, Name: "2026.4", Description: "Incident tooling", StartDate: demoDay(-5), ReleaseDate: demoDay(21)},
		{ID: b + 2, Project: projectKey, Name: "2027.1"},
	}
}

// ExtraComponents is an extra project's components.
func ExtraComponents(projectKey string) []backend.Component {
	b := extraIDBase(projectKey)
	return []backend.Component{
		{ID: b, Project: projectKey, Name: "Alerting", AssigneeType: "PROJECT_DEFAULT"},
		{ID: b + 1, Project: projectKey, Name: "Runbooks", Description: "Procedures for the on-call", AssigneeType: "PROJECT_DEFAULT"},
	}
}
