package committer_test

import (
	"context"
	"strings"
	"testing"

	"agile-suite/tam/internal/bulkissues"
)

// A bulk batch lists each sub-task right after its parent, so the sub-task's
// number is lower than the next parent's. Commit still has to create both
// parents first and send the sub-tasks real parent keys.
func TestABulkBatchCommitsParentsBeforeTheirSubtasks(t *testing.T) {
	h := newHarness(t)
	ctx := context.Background()
	_, err := bulkissues.Create(ctx, h.repo, "p1", "PLAT", bulkissues.Batch{Items: []bulkissues.Item{
		{Type: "story", Summary: "A", Parent: -1}, {Type: "subtask", Summary: "A1", Parent: 0},
		{Type: "story", Summary: "B", Parent: -1}, {Type: "subtask", Summary: "B1", Parent: 2},
	}})
	if err != nil {
		t.Fatal(err)
	}
	res, err := h.eng.Commit(ctx, "p1", "PLAT")
	if err != nil {
		t.Fatal(err)
	}
	if len(res.Failures) != 0 || len(res.Held) != 0 || res.Remaining != 0 {
		t.Fatalf("result = %+v", res)
	}
	if got := strings.Join(summaries(h.jira.creates), ","); got != "A,B,A1,B1" {
		t.Fatalf("create order = %s", got)
	}
	if p := h.jira.creates; p[2].ParentKey != "PLAT-501" || p[3].ParentKey != "PLAT-502" {
		t.Errorf("parents sent = %q, %q, want the real keys of A and B", p[2].ParentKey, p[3].ParentKey)
	}
}
