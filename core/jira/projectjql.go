package jira

import (
	"fmt"
	"strconv"
	"strings"
)

// ProjectClause is the JQL that limits a search to projects: an equality for
// one, so a caller that has one project sends the query it always did, an `in`
// for several, and nothing for none. Each key is quoted.
func ProjectClause(projects []string) string {
	switch len(projects) {
	case 0:
		return ""
	case 1:
		return fmt.Sprintf("project = %s", strconv.Quote(projects[0]))
	}
	quoted := make([]string, len(projects))
	for i, p := range projects {
		quoted[i] = strconv.Quote(p)
	}
	return fmt.Sprintf("project in (%s)", strings.Join(quoted, ", "))
}
