// Package report publishes a reporting cycle to Confluence. It never takes
// over a page PIE did not write, or writes over an edit made in Confluence,
// without the analyst saying so.
package report

import (
	"context"
	"time"

	"agile-suite/core/confluence"
	"agile-suite/pie/internal/cycles"
)

// Target is where a profile's reports go: a space, and the page they sit
// under, or "" for the top of the space.
type Target struct {
	Profile string
	Space   string
	Parent  string
}

// Outcome is a publish that wrote PageID, or one that stopped to Ask the
// analyst first. Nothing was written when Ask is set.
type Outcome struct {
	Title  string `json:"title"`
	PageID string `json:"pageId"`
	Ask    string `json:"ask"`
}

// Publish writes the cycle to its page and marks it published. The first
// publish creates the page; later ones update the page the cycle recorded.
// confirmed is the analyst's yes to the question an earlier call asked. The
// one-way rules are core/confluence's Publish, which XTM uses too.
func Publish(ctx context.Context, pages confluence.Pages, cy *cycles.Store, to Target, id int64, confirmed bool, at time.Time) (Outcome, error) {
	d, err := cy.Get(to.Profile, id)
	if err != nil {
		return Outcome{}, err
	}
	pub := confluence.Publication{App: "PIE", Space: to.Space, Parent: to.Parent, Title: "Impact report: " + d.Name, Body: Storage(d)}
	rec, ok, err := cy.Page(to.Profile, id)
	if err != nil {
		return Outcome{}, err
	}
	if ok {
		pub.Previous = &confluence.Record{ID: rec.ID, Version: rec.Version}
	}
	out, written, err := confluence.Publish(ctx, pages, pub, confirmed)
	if err != nil || written == nil {
		return Outcome(out), err
	}
	return Outcome(out), cy.MarkPublished(to.Profile, id, cycles.Page{ID: written.ID, Version: written.Version}, at)
}
