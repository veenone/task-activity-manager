package confluence

import (
	"context"
	"errors"
	"fmt"
)

// Record is a page an app published one way: its id and the version the app
// wrote. The app stores it and hands it back on the next publish.
type Record struct {
	ID      string `json:"id"`
	Version int    `json:"version"`
}

// Publication is one page an app owns in Confluence. App names the app in the
// questions Publish asks. Previous is what the app recorded when it last
// published the page, or nil when it never has.
type Publication struct {
	App      string
	Space    string
	Parent   string
	Title    string
	Body     string
	Previous *Record
}

// Outcome is a publish that wrote PageID, or one that stopped to Ask the
// user first. Nothing was written when Ask is set.
type Outcome struct {
	Title  string `json:"title"`
	PageID string `json:"pageId"`
	Ask    string `json:"ask"`
}

// Publish writes the page one way: it never takes over a page the app did not
// write, or writes over an edit made in Confluence, unless confirmed is the
// user's yes to the question an earlier call asked. The first publish creates
// the page; later ones update the recorded page. The returned Record is what
// the app should store, and is nil when nothing was written.
func Publish(ctx context.Context, pages Pages, p Publication, confirmed bool) (Outcome, *Record, error) {
	out := Outcome{Title: p.Title}
	page, wrote, err := recordedPage(ctx, pages, p.Previous)
	if err != nil {
		return Outcome{}, nil, err
	}
	if page == nil {
		found, exists, err := pages.FindPageByTitle(ctx, p.Space, p.Title)
		if err != nil {
			return Outcome{}, nil, fmt.Errorf("Confluence did not say whether %q is in %s: %w", p.Title, p.Space, err)
		}
		if exists && !confirmed {
			out.Ask = fmt.Sprintf("A page named %q already exists in %s, and %s did not write it. Publish over it?", p.Title, p.Space, p.App)
			return out, nil, nil
		}
		if exists {
			page = &found
		}
	} else if page.Version != wrote && !confirmed {
		out.Ask = fmt.Sprintf("Someone edited %q in Confluence since %s published it. Publish anyway and replace their edit?", p.Title, p.App)
		return out, nil, nil
	}

	var written StoredPage
	if page == nil {
		written, err = pages.CreatePage(ctx, p.Space, p.Parent, p.Title, p.Body)
	} else {
		written, err = pages.UpdatePage(ctx, page.ID, p.Title, p.Body, page.Version+1)
	}
	if err != nil {
		return Outcome{}, nil, fmt.Errorf("Confluence did not take %q: %w", p.Title, err)
	}
	out.PageID = written.ID
	return out, &Record{ID: written.ID, Version: written.Version}, nil
}

// recordedPage reads the page the app recorded, with the version the app
// wrote. A page deleted in Confluence counts as none, so the next publish
// writes it again.
func recordedPage(ctx context.Context, pages Pages, rec *Record) (*StoredPage, int, error) {
	if rec == nil {
		return nil, 0, nil
	}
	now, err := pages.GetPageStorage(ctx, rec.ID)
	if errors.Is(err, ErrNotFound) {
		return nil, 0, nil
	}
	if err != nil {
		return nil, 0, fmt.Errorf("Confluence did not return page %s: %w", rec.ID, err)
	}
	return &now, rec.Version, nil
}
