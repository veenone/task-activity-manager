package main

import (
	"errors"
	"time"

	"agile-suite/core/confluence"
	"agile-suite/core/profile"
	"agile-suite/pie/internal/report"
)

// The bindings for publishing cycles to Confluence. The settings live in
// core's confluence_profile table and the token in the credential store.

// ConfluenceSettings returns where the profile's reports are published.
func (a *App) ConfluenceSettings(profileID string) (profile.ConfluenceConfig, error) {
	if err := a.requireStore(); err != nil {
		return profile.ConfluenceConfig{}, err
	}
	return a.profiles.ConfluenceConfig(profileID)
}

// SetConfluenceSettings stores the settings, and the token when one is given.
// An empty token keeps the stored one, which on another host needs keepToken
// (#714).
func (a *App) SetConfluenceSettings(profileID string, c profile.ConfluenceConfig, token string, keepToken bool) error {
	if err := a.requireStore(); err != nil {
		return err
	}
	if _, err := a.profiles.Get(profileID); err != nil {
		return err
	}
	return a.profiles.SaveConfluence(a.creds, profileID, c, token, keepToken, func() error { return a.cycles.ForgetPages(profileID) })
}

// PublishCycle writes the cycle to Confluence. An Outcome with Ask set wrote
// nothing; calling again with confirmed true goes ahead.
func (a *App) PublishCycle(profileID string, id int64, confirmed bool) (report.Outcome, error) {
	if err := a.requireStore(); err != nil {
		return report.Outcome{}, err
	}
	p, err := a.profiles.Get(profileID)
	if err != nil {
		return report.Outcome{}, err
	}
	c, err := a.profiles.ConfluenceConfig(profileID)
	if err != nil {
		return report.Outcome{}, err
	}
	if c.BaseURL == "" {
		return report.Outcome{}, errors.New("set up Confluence for this profile first, in Manage profiles")
	}
	token, err := a.creds.Load(profile.ConfluenceCredentialID(profileID))
	if err != nil {
		return report.Outcome{}, errors.New("this profile has no Confluence token yet. Add one in Manage profiles")
	}
	pages := confluence.NewClient(c.BaseURL, token, p.CACert, p.AllowUntrustedTLS)
	to := report.Target{Profile: profileID, Space: c.SpaceKey, Parent: c.RootPageID}
	return report.Publish(a.ctx, pages, a.cycles, to, id, confirmed, time.Now())
}
