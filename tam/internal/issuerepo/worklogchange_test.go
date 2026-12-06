package issuerepo_test

import (
	"context"
	"strings"
	"testing"
	"time"

	"agile-suite/tam/internal/backend"
	"agile-suite/tam/internal/issuerepo"
)

var wib = time.FixedZone("WIB", 7*60*60)

func TestEditPendingWorklogKeepsOneRow(t *testing.T) {
	repo := newRepo(t)
	ctx := context.Background()
	seedOne(t, repo, "p1")
	seedKey(t, repo, "p1", "PLAT-2")
	now := time.Date(2026, 9, 29, 17, 0, 30, 0, wib)
	d, _ := backend.NewWorklogDraft("1h", "First", now)
	other, _ := backend.NewWorklogDraft("30m", "Other", now.Add(time.Hour))
	for _, x := range []backend.WorklogDraft{d, other} {
		if err := repo.LogWork(ctx, "p1", "PLAT-1", x); err != nil {
			t.Fatal(err)
		}
	}
	before, _ := repo.PendingWorklogs(ctx, "p1", "PLAT-1")
	id := before[0].PendingID

	// The same minute keeps the stamp, seconds and offset and all.
	if err := repo.EditPendingWorklog(ctx, "p1", id, "PLAT-1", "3h", "Better", "2026-09-29T17:00", now); err != nil {
		t.Fatal(err)
	}
	logs, _ := repo.PendingWorklogs(ctx, "p1", "PLAT-1")
	if len(logs) != 2 || logs[0].PendingID != id || logs[0].Seconds != 10800 || logs[0].Comment != "Better" || logs[0].Started != d.Started {
		t.Fatalf("after editing in place = %+v", logs)
	}

	// Another issue and another start move the same row.
	if err := repo.EditPendingWorklog(ctx, "p1", id, "PLAT-2", "3h", "Better", "2026-09-28T09:15", now); err != nil {
		t.Fatal(err)
	}
	moved, _ := repo.PendingWorklogs(ctx, "p1", "PLAT-2")
	if len(moved) != 1 || moved[0].PendingID != id || !strings.HasPrefix(moved[0].Started, "2026-09-28T09:15:") {
		t.Fatalf("after moving = %+v", moved)
	}

	// Moving onto another entry's exact start would lose one of the two.
	if err := repo.EditPendingWorklog(ctx, "p1", id, "PLAT-1", "3h", "", "2026-09-29T18:00", now); err == nil {
		t.Fatal("an edit replaced another pending entry")
	}
}

func TestAChangeToJirasEntryIsOneRowThatCanBeUndone(t *testing.T) {
	repo := newRepo(t)
	ctx := context.Background()
	seedOne(t, repo, "p1")
	was := backend.Worklog{ID: "10001", Author: "ranand", Started: "2026-09-28T09:00:00.000+0700", TimeSpent: "1d", Seconds: 21600, Comment: "Review"}

	if err := repo.ChangeWorklog(ctx, "p1", "PLAT-1", was, "1d", "New words", "2026-09-28T09:00", time.Now()); err != nil {
		t.Fatal(err)
	}
	logs, _ := repo.PendingWorklogs(ctx, "p1", "PLAT-1")
	// An untouched duration keeps Jira's seconds, which a six-hour day made.
	if len(logs) != 1 || logs[0].ID != "10001" || !logs[0].Pending || logs[0].Seconds != 21600 || logs[0].Comment != "New words" {
		t.Fatalf("pending change = %+v", logs)
	}
	if err := repo.DeleteWorklog(ctx, "p1", "PLAT-1", logs[0]); err != nil {
		t.Fatal(err)
	}
	logs, _ = repo.PendingWorklogs(ctx, "p1", "PLAT-1")
	if len(logs) != 1 || !logs[0].Deleted || logs[0].Seconds != 0 || logs[0].TimeSpent != "1d" {
		t.Fatalf("pending delete = %+v, want one row that counts for nothing", logs)
	}
	if err := repo.DiscardPendingChange(ctx, "p1", logs[0].PendingID); err != nil {
		t.Fatal(err)
	}
	// Editing back to what Jira holds leaves nothing to commit.
	if err := repo.ChangeWorklog(ctx, "p1", "PLAT-1", was, "2h", "Review", "", time.Now()); err != nil {
		t.Fatal(err)
	}
	logs, _ = repo.PendingWorklogs(ctx, "p1", "PLAT-1")
	if err := repo.ChangeWorklog(ctx, "p1", "PLAT-1", logs[0], "1d", "Review", "", time.Now()); err != nil {
		t.Fatal(err)
	}
	if logs, _ = repo.PendingWorklogs(ctx, "p1", "PLAT-1"); len(logs) != 0 {
		t.Fatalf("after editing back = %+v, want no row", logs)
	}
}

func seedKey(t *testing.T, repo *issuerepo.Repository, profileID, key string) {
	t.Helper()
	rows := []backend.Issue{{Key: key, ID: key, Project: "PLAT", Type: backend.TypeTask, Summary: key, Status: "To Do", Updated: "2026-09-01T00:00:00Z"}}
	if err := repo.UpsertPage(context.Background(), profileID, rows, time.Now(), false); err != nil {
		t.Fatalf("seed %s: %v", key, err)
	}
}
