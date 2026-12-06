package committer_test

import (
	"context"
	"strings"
	"testing"
	"time"

	"agile-suite/tam/internal/backend"
	"agile-suite/tam/internal/issuerepo"
)

// asRead is an entry as Jira answered it and the view showed it.
var asRead = backend.Worklog{ID: "10001", Author: "ranand", Started: "2026-09-28T09:00:00.000+0700", TimeSpent: "1h", Seconds: 3600, Comment: "Review"}

func TestCommitPushesAnEditAndADeleteOfJirasEntries(t *testing.T) {
	eng, repo, f := setup(t)
	ctx := context.Background()
	other := asRead
	other.ID = "10002"
	f.held = map[string][]backend.Worklog{"PLAT-1": {asRead}, "PLAT-2": {other}}
	if err := repo.ChangeWorklog(ctx, "p1", "PLAT-1", asRead, "2h", "Review and fixes", "", time.Now()); err != nil {
		t.Fatal(err)
	}
	if err := repo.DeleteWorklog(ctx, "p1", "PLAT-2", other); err != nil {
		t.Fatal(err)
	}

	res, err := eng.Commit(ctx, "p1", "PLAT")
	if err != nil {
		t.Fatalf("commit: %v", err)
	}
	want := "update PLAT-1 10001 2026-09-28T09:00:00.000+0700 2h Review and fixes|delete PLAT-2 10002"
	if got := strings.Join(f.worklogs, "|"); got != want {
		t.Fatalf("pushed = %q, want %q", got, want)
	}
	if len(res.Failures) != 0 || len(res.Logged) != 2 || res.Logged[0].Change != "edited" || res.Logged[1].Change != "deleted" {
		t.Errorf("result = %+v, failures = %+v", res.Logged, res.Failures)
	}
	if left, _ := repo.AllPendingWorklogs(ctx, "p1"); len(left) != 0 {
		t.Errorf("journal still holds %+v", left)
	}
}

func TestCommitDoesNotOverwriteAnEntryThatChangedOrWentAway(t *testing.T) {
	changed := asRead
	changed.Comment = "Edited on the web"
	for name, held := range map[string][]backend.Worklog{"changed": {changed}, "gone": {}} {
		t.Run(name, func(t *testing.T) {
			eng, repo, f := setup(t)
			ctx := context.Background()
			f.held = map[string][]backend.Worklog{"PLAT-1": held}
			if err := repo.ChangeWorklog(ctx, "p1", "PLAT-1", asRead, "2h", "Mine", "", time.Now()); err != nil {
				t.Fatal(err)
			}

			res, err := eng.Commit(ctx, "p1", "PLAT")
			if err != nil {
				t.Fatalf("commit: %v", err)
			}
			if len(f.worklogs) != 0 {
				t.Fatalf("pushed = %v, want nothing", f.worklogs)
			}
			if len(res.Failures) != 1 || res.Failures[0].EntityType != issuerepo.EntityWorklogChange || res.Failures[0].Retryable || !strings.Contains(res.Failures[0].Error, "Conflict") {
				t.Fatalf("failures = %+v, want one conflict that a retry cannot clear", res.Failures)
			}
			if left, _ := repo.AllPendingWorklogs(ctx, "p1"); len(left) != 1 {
				t.Errorf("journal = %+v, want the change kept", left)
			}
		})
	}
}
