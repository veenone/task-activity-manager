package sprintreport_test

import (
	"context"
	"testing"

	"agile-suite/tam/internal/reports"
	"agile-suite/tam/internal/sprintdate"
	"agile-suite/tam/internal/sprintreport"
)

// Stored is what the view opens on (#689): what the last sync or rebuild
// left, and never a request.

func TestStoredServesTheLiveSprintASyncBuiltWithoutAFetch(t *testing.T) {
	history := newHistory()
	history.issues[1] = held(1, 3, 1, points(2))
	store := newStore(columns(), liveSprint(1))
	if _, err := service(history, store).Build(context.Background(), testProfile, testBoard, 1, false); err != nil {
		t.Fatalf("Build: %v", err)
	}
	asked := history.pages

	got, err := service(history, store).Stored(context.Background(), testProfile, testBoard, 1)
	if err != nil {
		t.Fatalf("Stored: %v", err)
	}
	if got.Unavailable != "" || got.Series.Committed != 6 || got.BuiltAt == "" {
		t.Errorf("report = %+v, want the series the sync stored, with its stamp", got)
	}
	if history.pages != asked {
		t.Errorf("fetched %d page(s) on open, want none", history.pages-asked)
	}
}

func TestStoredSaysNotSyncedForASeriesNobodyBuilt(t *testing.T) {
	store := newStore(columns(), closedSprint(1), liveSprint(2))
	// No backend at all: a fetch here would be a nil dereference.
	s := sprintreport.New(nil, store)
	for _, id := range []int{0, 2} {
		got, err := s.Stored(context.Background(), testProfile, testBoard, id)
		if err != nil {
			t.Fatalf("Stored(%d): %v", id, err)
		}
		if got.Unavailable != sprintreport.ReasonNotSynced {
			t.Errorf("Stored(%d) unavailable = %q, want %q", id, got.Unavailable, sprintreport.ReasonNotSynced)
		}
	}
}

func TestStoredSaysNotSyncedWhenAVelocityRowIsMissing(t *testing.T) {
	store := newStore(columns(), closedSprint(1), closedSprint(2))
	store.hold(reports.Series{SprintID: 2, SprintName: "Sprint 2", Unit: reports.UnitPoints}, reports.AlgoVersion, "2026-12-01T12:00:00Z")
	got, err := sprintreport.New(nil, store).Stored(context.Background(), testProfile, testBoard, 2)
	if err != nil {
		t.Fatalf("Stored: %v", err)
	}
	if got.Unavailable != sprintreport.ReasonNotSynced {
		t.Errorf("unavailable = %q, want %q: a table short a sprint would read as complete", got.Unavailable, sprintreport.ReasonNotSynced)
	}
}

func TestBuildRefetchesAClosedSprintStoredWhileItWasLive(t *testing.T) {
	history := newHistory()
	history.issues[1] = held(1, 3, 1, points(2))
	sprint := closedSprint(1)
	sprint.CompleteDate = sprintdate.Format(firstMonday.AddDate(0, 0, 11))
	store := newStore(columns(), sprint)
	// Stored by a sync on the sprint's first day, before it closed.
	store.hold(reports.Series{SprintID: 1, SprintName: "Sprint 1", Unit: reports.UnitPoints, Committed: 99},
		reports.AlgoVersion, firstMonday.Format("2006-01-02T15:04:05Z07:00"))

	got, err := service(history, store).Build(context.Background(), testProfile, testBoard, 1, false)
	if err != nil {
		t.Fatalf("Build: %v", err)
	}
	if history.asked[1] != 1 || got.Series.Committed != 6 {
		t.Errorf("asked %d time(s), committed %v: want the closed sprint fetched again, not the half-sprint copy", history.asked[1], got.Series.Committed)
	}
}
