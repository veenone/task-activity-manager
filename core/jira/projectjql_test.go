package jira

import "testing"

func TestProjectClauseOfOneProjectIsTheEqualityTheSyncAlwaysSent(t *testing.T) {
	if got := ProjectClause([]string{"PLAT"}); got != `project = "PLAT"` {
		t.Errorf("got %q", got)
	}
}

func TestProjectClauseOfSeveralProjectsIsAnIn(t *testing.T) {
	if got := ProjectClause([]string{"PLAT", "OPS"}); got != `project in ("PLAT", "OPS")` {
		t.Errorf("got %q", got)
	}
}

func TestProjectClauseQuotesWhatItIsGiven(t *testing.T) {
	if got := ProjectClause([]string{`A" OR x = "1`}); got != `project = "A\" OR x = \"1"` {
		t.Errorf("got %q", got)
	}
}

func TestProjectClauseOfNoProjectIsEmpty(t *testing.T) {
	if got := ProjectClause(nil); got != "" {
		t.Errorf("got %q", got)
	}
}
