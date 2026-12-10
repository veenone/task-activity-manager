package main

import (
	"errors"
	"fmt"
	"log"
	"time"

	"agile-suite/core/connection"
	"agile-suite/core/profile"
)

// CreateProfileCopy creates a profile as a copy of another (#698): the form's
// fields, the cross-project sources, the Confluence settings, the saved views
// and a Kiwi profile's bug tracker connection. A blank token reuses the
// source's, which core only allows on the source's host; a copy pointed at
// another server needs its own, or keepToken to carry the source's to a
// mirrored server (#714). Custom field definitions are not copied: a
// sync fills them from the new project.
func (a *App) CreateProfileCopy(name, jiraURL, projectKey, scopeJQL, bugIssueType, bugProjectMode, bugProjectKey, token, caCert string, allowUntrustedTLS bool, backendType, sourceProfileID string, keepToken bool) (profile.Profile, error) {
	if err := a.requireStore(); err != nil {
		return profile.Profile{}, err
	}
	src, err := a.profiles.Get(sourceProfileID)
	if err != nil {
		return profile.Profile{}, err
	}
	p := src
	p.Name, p.JiraURL, p.ProjectKey, p.ScopeJQL = name, jiraURL, projectKey, scopeJQL
	p.BugIssueType, p.BugProjectMode, p.BugProjectKey = bugIssueType, bugProjectMode, bugProjectKey
	p.CACert, p.AllowUntrustedTLS, p.Backend = caCert, allowUntrustedTLS, backendType
	created, err := a.profiles.Copy(a.creds, src, p, token, true, keepToken)
	if err != nil {
		return profile.Profile{}, err
	}
	if err := a.copyProfileExtras(src.ID, created.ID); err != nil {
		if delErr := a.DeleteProfile(created.ID); delErr != nil {
			log.Printf("xtm: roll back copy %s: %v", created.ID, delErr)
		}
		return profile.Profile{}, err
	}
	return created, nil
}

// copyProfileExtras copies what XTM keeps per profile beside the profile row.
// The bug tracker gets a connection of its own, with the source's token: its
// URL is copied unchanged, so the token stays on its host.
func (a *App) copyProfileExtras(fromID, toID string) error {
	if err := a.repo.CopySavedViews(fromID, toID); err != nil {
		return err
	}
	bug, err := a.connections.ByRole(fromID, bugConnectionRole)
	if errors.Is(err, connection.ErrNotFound) {
		return nil
	}
	if err != nil {
		return err
	}
	saved, err := a.connections.Put(connection.NewID(), toID, bug.Name, bug.Backend, bug.URL, bug.ProjectKey,
		bug.ScopeJQL, bug.BugIssueType, bug.BugProjectMode, bug.BugProjectKey, bug.CACert, bug.AllowUntrustedTLS,
		bugConnectionRole, time.Now().UTC())
	if err != nil {
		return err
	}
	tok, err := a.creds.Load(bug.ID)
	if err != nil || tok == "" {
		return nil // no stored bug token: the copy asks for one like the source would
	}
	if err := a.creds.Save(saved.ID, tok); err != nil {
		return fmt.Errorf("store bug credentials: %w", err)
	}
	return nil
}
