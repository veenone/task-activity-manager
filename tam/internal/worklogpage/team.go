package worklogpage

import (
	"context"

	"agile-suite/core/confluence"
	"agile-suite/tam/internal/backend"
)

// Member is one team member's entries for a range, as a leader reads them.
// Found is whether a page for the range's years exists that the reader can see.
// Problem says why a page that exists could not be read; it is "" otherwise.
type Member struct {
	User    string               `json:"user"`
	Found   bool                 `json:"found"`
	Problem string               `json:"problem"`
	Entries []backend.LoggedWork `json:"entries"`
}

// Team reads each member's entries for the days from their own pages. One
// member's broken page is that member's Problem, not an error for the team, so
// the rest of the team still loads. Nothing is written.
func Team(ctx context.Context, pages confluence.Pages, space string, users []string, fromDay, toDay string) ([]Member, error) {
	if _, err := yearOf(fromDay); err != nil {
		return nil, err
	}
	if _, err := yearOf(toDay); err != nil {
		return nil, err
	}
	out := make([]Member, 0, len(users))
	for _, u := range users {
		entries, found, err := readEntries(ctx, pages, space, u, fromDay, toDay)
		m := Member{User: u, Found: found, Entries: entries}
		if err != nil {
			m.Problem = err.Error()
			m.Entries = []backend.LoggedWork{}
		}
		out = append(out, m)
	}
	return out, nil
}
