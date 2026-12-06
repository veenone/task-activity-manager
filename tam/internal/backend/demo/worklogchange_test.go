package demo_test

import (
	"context"
	"testing"

	"agile-suite/tam/internal/backend"
	demobackend "agile-suite/tam/internal/backend/demo"
)

func TestDemoUpdatesAndDeletesAWorklog(t *testing.T) {
	b := demobackend.New("ACME")
	ctx := context.Background()
	for _, spent := range []string{"1h", "2h"} {
		if err := b.AddWorklog(ctx, "ACME-409", backend.WorklogDraft{Started: "2026-09-29T0" + spent[:1] + ":00:00.000+0700", TimeSpent: spent}); err != nil {
			t.Fatal(err)
		}
	}
	logs, _ := b.Worklogs(ctx, "ACME-409")
	if err := b.UpdateWorklog(ctx, "ACME-409", logs[0].ID, backend.WorklogDraft{Started: logs[0].Started, TimeSpent: "3h", Seconds: 10800}); err != nil {
		t.Fatal(err)
	}
	if err := b.DeleteWorklog(ctx, "ACME-409", logs[1].ID); err != nil {
		t.Fatal(err)
	}
	if err := b.AddWorklog(ctx, "ACME-409", backend.WorklogDraft{Started: "2026-09-29T05:00:00.000+0700", TimeSpent: "5h"}); err != nil {
		t.Fatal(err)
	}
	after, _ := b.Worklogs(ctx, "ACME-409")
	if len(after) != 2 || after[0].TimeSpent != "3h" || after[0].Seconds != 10800 || after[1].ID == after[0].ID || after[1].ID == logs[1].ID {
		t.Fatalf("worklogs = %+v", after)
	}
	if err := b.DeleteWorklog(ctx, "ACME-409", "nope"); err == nil {
		t.Error("an entry that is not there was deleted")
	}
}
