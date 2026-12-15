package main

import (
	"log"
	"strings"

	"agile-suite/core/profile"
	"agile-suite/tam/internal/issuerepo"
	"agile-suite/tam/internal/presets"
	"agile-suite/tam/internal/suiteprofiles"
)

// userSettings are the profile_setting keys a user chooses, which a copy
// takes. The others (the Jira user, sprint draft counters) are filled by a
// sync or a connection test and would describe the source.
var userSettings = []string{
	settingRequirementType, settingAllProjectBoards, settingTransitionResolution, settingDetailCacheMinutes, issuerepo.SettingExtraProjects, presets.Setting,
	settingWorklogSpace, settingWorklogRoot,
}

// CreateProfileCopy creates a profile as a copy of another (#698): the form's
// fields, the fields TAM's form does not show (bug filing, backend,
// cross-project sources), the Confluence settings and TAM's own per-profile
// settings. A blank token reuses the source's, which core only allows on the
// source's Jira host; a copy pointed at another server needs its own, or
// keepToken to take the source's there (#714).
func (a *App) CreateProfileCopy(name, jiraURL, projectKey, scopeJQL, token, caCert string, allowUntrustedTLS bool, sourceProfileID string, keepToken bool) (profile.Profile, error) {
	if err := a.requireStore(); err != nil {
		return profile.Profile{}, err
	}
	if err := suiteprofiles.ValidateFields(name, jiraURL, projectKey); err != nil {
		return profile.Profile{}, err
	}
	src, err := a.profiles.Get(sourceProfileID)
	if err != nil {
		return profile.Profile{}, err
	}
	p := src
	p.Name, p.JiraURL = strings.TrimSpace(name), strings.TrimSpace(jiraURL)
	p.ProjectKey, p.ScopeJQL = strings.TrimSpace(projectKey), strings.TrimSpace(scopeJQL)
	p.CACert, p.AllowUntrustedTLS = strings.TrimSpace(caCert), allowUntrustedTLS
	created, err := a.profiles.Copy(a.creds, src, p, token, !suiteprofiles.IsDemoURL(p.JiraURL), keepToken)
	if err != nil {
		return profile.Profile{}, err
	}
	if err := a.repo.CopyProfileSettings(a.ctx, src.ID, created.ID, userSettings...); err != nil {
		if delErr := a.DeleteProfile(created.ID); delErr != nil {
			log.Printf("tam: roll back copy %s: %v", created.ID, delErr)
		}
		return profile.Profile{}, err
	}
	return created, nil
}
