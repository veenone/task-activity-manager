package sprintreport

import (
	"context"

	"agile-suite/tam/internal/donerule"
	"agile-suite/tam/internal/reports"
)

// Stored is the report as the last sync or rebuild left it, and what the
// Reports view opens on (#689). It never fetches, so it needs no backend: a
// series nobody has built yet, the sprint's own or any velocity row's, comes
// back as ReasonNotSynced rather than as a shorter table that would read as
// complete. A sync builds every row of each board's table, so after one the
// only rows missing are a sprint outside the table that Rebuild asks for.
//
// A sprint that closed since the sync before last can be served from a copy
// built while it ran. The sync that saw it close rebuilds it, since its
// report pass runs after the boards pass and the newest closed sprint is
// always in the table, so that copy lasts only until the sync that closed it
// finishes.
func (s *Service) Stored(ctx context.Context, profileID string, boardID, sprintID int) (Report, error) {
	cols, err := s.store.Columns(ctx, profileID, boardID)
	if err != nil {
		return Report{}, err
	}
	if donerule.Done(cols) == nil {
		return unavailable(ReasonBoardNotSynced), nil
	}
	cached, err := s.store.ListSprints(ctx, profileID, boardID)
	if err != nil {
		return Report{}, err
	}
	all := boardSprints(cached)
	sprint, reason := choose(all, sprintID)
	if reason != "" {
		return unavailable(reason), nil
	}
	if !reports.Walkable(sprint) {
		return unavailable(ReasonNoDates), nil
	}
	saved, ok, err := s.store.Report(ctx, profileID, boardID, sprint.ID)
	if err != nil {
		return Report{}, err
	}
	if !ok {
		return unavailable(ReasonNotSynced), nil
	}
	picked := reports.VelocitySprints(all)
	rows := make([]reports.VelocityRow, 0, len(picked))
	for _, sp := range picked {
		if sp.ID == sprint.ID {
			rows = append(rows, reports.Row(saved.Series))
			continue
		}
		row, ok, err := s.store.Report(ctx, profileID, boardID, sp.ID)
		if err != nil {
			return Report{}, err
		}
		switch {
		case ok:
			rows = append(rows, reports.Row(row.Series))
		case !reports.Walkable(sp):
			// Build drops it from the table for the same reason.
		default:
			return unavailable(ReasonNotSynced), nil
		}
	}
	heads, err := s.capacity(ctx, profileID, boardID, sprint)
	if err != nil {
		return Report{}, err
	}
	return Report{Series: saved.Series, Velocity: rows, BuiltAt: saved.BuiltAt, Capacity: heads}, nil
}
