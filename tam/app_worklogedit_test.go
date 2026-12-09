package main

import (
	"context"
	"testing"

	"agile-suite/tam/internal/backend"
	"agile-suite/tam/internal/issuerepo"
)

// The window sends the entry back as it showed it, so the binding checks it is
// the reader's own before journalling anything against it.
func TestChangingJirasEntryIsForTheReadersOwnAndFollowsTheChange(t *testing.T) {
	a, id, b := seedWorklogWeekApp(t)
	if err := a.repo.SetProfileSetting(context.Background(), id, settingJiraUsername, "demo"); err != nil {
		t.Fatal(err)
	}
	// The weeks a sync stored, Jira's 3h entry among them (#689).
	if err := a.repo.PutWorklogSpan(context.Background(), id, issuerepo.WorklogSpan{From: "2026-11-02", To: "2026-11-29", Entries: b.mine}); err != nil {
		t.Fatal(err)
	}
	mine := b.mine[0].Log
	b.held = []backend.Worklog{mine}
	theirs := mine
	theirs.Author = "someoneelse"
	if err := a.EditWorklog(id, "PLAT-2", theirs, "2h", "", ""); err == nil {
		t.Fatal("somebody else's entry was edited")
	}
	if err := a.DeleteWorklog(id, "PLAT-2", theirs); err == nil {
		t.Fatal("somebody else's entry was deleted")
	}

	if err := a.EditWorklog(id, "PLAT-2", mine, "2h", "Shorter", ""); err != nil {
		t.Fatal(err)
	}
	logs, err := a.ListWorklogs(id, "PLAT-2")
	if err != nil || len(logs) != 1 || !logs[0].Pending || logs[0].Seconds != 7200 {
		t.Fatalf("section = %+v, %v, want Jira's entry replaced by the pending change", logs, err)
	}
	// Moved to the week after: it leaves the old one and shows in the new,
	// although Jira's answer for the new one does not hold it yet.
	if err := a.EditWorklog(id, "PLAT-2", logs[0], "2h", "Shorter", "2026-11-24T09:00"); err != nil {
		t.Fatal(err)
	}
	old, err := a.WorklogWeek(id, "2026-11-16", "2026-11-22")
	if err != nil || len(old.Entries) != 0 {
		t.Fatalf("old week = %+v, %v", old.Entries, err)
	}
	b.mine = nil
	next, err := a.WorklogWeek(id, "2026-11-23", "2026-11-29")
	if err != nil || len(next.Entries) != 1 || next.Entries[0].Log.ID != "9" || next.Entries[0].Log.Seconds != 7200 {
		t.Fatalf("new week = %+v, %v", next.Entries, err)
	}
}
