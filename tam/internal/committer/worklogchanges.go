package committer

import (
	"context"
	"encoding/json"
	"slices"

	"agile-suite/core/journal"
	"agile-suite/tam/internal/backend"
)

// pushWorklogChange edits or deletes one entry Jira holds, after reading it
// again: an entry that is no longer what the reader saw is a conflict, and the
// row stays for them to discard.
func (r *commitRun) pushWorklogChange(ctx context.Context, p journal.PendingChange) {
	fail := func(message string, retryable bool) {
		r.res.Failures = append(r.res.Failures, worklogFailure(p, message, retryable))
	}
	var was backend.Worklog
	var d backend.WorklogDraft
	if err := json.Unmarshal([]byte(p.BeforeVal), &was); err != nil {
		fail("the worklog change could not be decoded: "+err.Error(), false)
		return
	}
	if p.AfterVal != "" {
		if err := json.Unmarshal([]byte(p.AfterVal), &d); err != nil {
			fail("the worklog change could not be decoded: "+err.Error(), false)
			return
		}
	}
	read, canRead := r.e.b.(backend.WorklogBackend)
	write, canWrite := r.e.b.(backend.WorklogEditBackend)
	if !canRead || !canWrite {
		fail("this connection cannot change worklogs", false)
		return
	}
	held, err := read.Worklogs(ctx, p.EntityKey)
	if err != nil {
		fail(err.Error(), true)
		return
	}
	i := slices.IndexFunc(held, func(w backend.Worklog) bool { return w.ID == was.ID })
	if i < 0 {
		fail("Conflict: the "+was.TimeSpent+" entry is no longer in Jira. Discard this change", false)
		return
	}
	if now := held[i]; now.Started != was.Started || now.Seconds != was.Seconds || now.Comment != was.Comment {
		fail("Conflict: the "+was.TimeSpent+" entry was changed in Jira after you read it. Discard this change and make it again", false)
		return
	}
	done := Logged{Key: p.EntityKey, TimeSpent: d.TimeSpent, Change: "edited"}
	if p.AfterVal == "" {
		done.TimeSpent, done.Change = was.TimeSpent, "deleted"
		err = write.DeleteWorklog(ctx, p.EntityKey, was.ID)
	} else {
		err = write.UpdateWorklog(ctx, p.EntityKey, was.ID, d)
	}
	if err != nil {
		fail(err.Error(), true)
		return
	}
	if err := r.e.repo.MarkCommitted(ctx, r.profileID, []journal.PendingChange{p}); err != nil {
		fail(done.Change+" in Jira but the journal could not be cleared: "+err.Error(), true)
		return
	}
	r.res.Logged = append(r.res.Logged, done)
}
