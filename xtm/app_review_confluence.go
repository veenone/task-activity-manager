package main

import (
	"errors"

	"agile-suite/core/confluence"
	"agile-suite/core/profile"
	"agile-suite/xtm/internal/jira"
	"agile-suite/xtm/internal/reviewsession"
)

// Publishing review sessions to Confluence (#697 Phase 2). The settings live in
// core's confluence_profile table, shared with TAM, and the token in the
// credential store. The one-way rules are core/confluence's Publish.

// ConfluenceSettings returns where the profile's review pages are published.
func (a *App) ConfluenceSettings(profileID string) (profile.ConfluenceConfig, error) {
	if err := a.requireStore(); err != nil {
		return profile.ConfluenceConfig{}, err
	}
	return a.profiles.ConfluenceConfig(profileID)
}

// SetConfluenceSettings stores the settings, and the token when one is given.
// An empty token keeps the stored one, except on another host, where it needs
// keepToken (#714). A new URL forgets the pages recorded at the old one.
func (a *App) SetConfluenceSettings(profileID string, c profile.ConfluenceConfig, token string, keepToken bool) error {
	svc, err := a.reviews()
	if err != nil {
		return err
	}
	if _, err := a.profiles.Get(profileID); err != nil {
		return err
	}
	return a.profiles.SaveConfluence(a.creds, profileID, c, token, keepToken, func() error { return svc.ForgetPages(profileID) })
}

// PublishReviewSession writes a closed session to its Confluence page. An
// Outcome with Ask set wrote nothing; calling again with confirmed true goes
// ahead.
func (a *App) PublishReviewSession(profileID, id string, confirmed bool) (confluence.Outcome, error) {
	svc, pages, to, err := a.reviewPages(profileID)
	if err != nil {
		return confluence.Outcome{}, err
	}
	return svc.Publish(a.ctx, pages, to, profileID, id, confirmed)
}

// PublishReviewIndex writes an index page titled title that links the pages
// of the given sessions, each of which must have been published.
func (a *App) PublishReviewIndex(profileID, title string, ids []string, confirmed bool) (confluence.Outcome, error) {
	svc, pages, to, err := a.reviewPages(profileID)
	if err != nil {
		return confluence.Outcome{}, err
	}
	return svc.PublishIndex(a.ctx, pages, to, profileID, title, ids, confirmed)
}

// reviewPages is the profile's Confluence and where its review pages go. A
// demo profile publishes into a space held in memory for this run.
func (a *App) reviewPages(profileID string) (*reviewsession.Service, confluence.Pages, reviewsession.Target, error) {
	svc, err := a.reviews()
	if err != nil {
		return nil, nil, reviewsession.Target{}, err
	}
	p, err := a.profiles.Get(profileID)
	if err != nil {
		return nil, nil, reviewsession.Target{}, err
	}
	if jira.IsDemoURL(p.JiraURL) {
		space, _ := a.demoSpaces.LoadOrStore(profileID, confluence.NewMemorySpace())
		return svc, space.(*confluence.MemorySpace), reviewsession.Target{Space: "DEMO"}, nil
	}
	c, err := a.profiles.ConfluenceConfig(profileID)
	if err != nil {
		return nil, nil, reviewsession.Target{}, err
	}
	if c.BaseURL == "" {
		return nil, nil, reviewsession.Target{}, errors.New("set up Confluence for this profile first, in Manage profiles")
	}
	token, err := a.creds.Load(profile.ConfluenceCredentialID(profileID))
	if err != nil {
		return nil, nil, reviewsession.Target{}, errors.New("this profile has no Confluence token yet. Add one in Manage profiles")
	}
	pages := confluence.NewClient(c.BaseURL, token, p.CACert, p.AllowUntrustedTLS)
	return svc, pages, reviewsession.Target{Space: c.SpaceKey, Parent: c.RootPageID}, nil
}
