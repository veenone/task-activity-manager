package main

import (
	"log"
	"strings"

	"agile-suite/core/profile"
	"agile-suite/pie/internal/demo"
	"agile-suite/pie/internal/pieprofile"
)

// CreateProfileCopy creates a profile as a copy of another PIE profile
// (#698): the name and Jira URL from the form, the Confluence settings, the
// custom field names and the saved queries. A blank token reuses the
// source's, which core only allows on the source's Jira host; a copy pointed
// at another server needs its own, or keepToken to carry the source's to a
// mirrored server (#714).
func (a *App) CreateProfileCopy(name, jiraURL, token, sourceID string, keepToken bool) (profile.Profile, error) {
	if err := a.requireStore(); err != nil {
		return profile.Profile{}, err
	}
	name, jiraURL = strings.TrimSpace(name), strings.TrimSpace(jiraURL)
	if err := pieprofile.ValidateFields(name, jiraURL); err != nil {
		return profile.Profile{}, err
	}
	src, err := a.profiles.Get(sourceID)
	if err != nil {
		return profile.Profile{}, err
	}
	p := src
	p.Name, p.JiraURL = name, jiraURL
	created, err := a.profiles.Copy(a.creds, src, p, token, !demo.Is(jiraURL), keepToken)
	if err != nil {
		return profile.Profile{}, err
	}
	if err := a.queries.CopyProfile(src.ID, created.ID); err != nil {
		if delErr := a.DeleteProfile(created.ID); delErr != nil {
			log.Printf("pie: roll back copy %s: %v", created.ID, delErr)
		}
		return profile.Profile{}, err
	}
	return created, nil
}
