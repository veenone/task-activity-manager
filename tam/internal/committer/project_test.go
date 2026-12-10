package committer_test

import (
	"context"
	"strings"
	"testing"

	"agile-suite/tam/internal/backend"
)

// A draft made for one of the profile's extra projects is created in that
// project, not in the profile's main one (#699).
func TestADraftIsCreatedInTheProjectItWasMadeFor(t *testing.T) {
	eng, repo, _ := setup(t)
	ctx := context.Background()
	opsDraft, err := repo.CreateDraft(ctx, "p1", "OPS", backend.IssueDraft{Type: backend.TypeTask, Summary: "For ops"})
	if err != nil {
		t.Fatal(err)
	}
	platDraft, err := repo.CreateDraft(ctx, "p1", "PLAT", backend.IssueDraft{Type: backend.TypeTask, Summary: "For plat"})
	if err != nil {
		t.Fatal(err)
	}
	res, err := eng.Commit(ctx, "p1", "PLAT")
	if err != nil {
		t.Fatal(err)
	}
	got := map[string]string{}
	for _, c := range res.Created {
		got[c.TempKey] = c.Key
	}
	if !strings.HasPrefix(got[opsDraft], "OPS-") || !strings.HasPrefix(got[platDraft], "PLAT-") {
		t.Fatalf("created %v; the OPS draft belongs in OPS and the PLAT one in PLAT", got)
	}
}
