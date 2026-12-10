package main

import (
	"log"
	"strings"

	"agile-suite/tam/internal/backend"
	"agile-suite/tam/internal/issuerepo"
)

// app_people.go answers the two lookups the create and edit forms need from
// the instance rather than from the user's memory: who can be assigned an
// issue, and what the priorities are called.

// SearchUsers lists the people assignable on this profile whose username or
// display name matches query. Jira is asked first and its answer is cached;
// when Jira cannot be reached the cache answers on its own, so the picker
// keeps working offline and on a demo profile. A blank query is the picker's
// opening list.
func (a *App) SearchUsers(profileID, query string) ([]backend.User, error) {
	p, b, err := a.backendForProfile(profileID)
	if err != nil {
		return nil, err
	}
	users, err := b.SearchUsers(a.ctx, p.ProjectKey, strings.TrimSpace(query))
	if err != nil {
		cached, cacheErr := a.repo.SearchCachedUsers(a.ctx, profileID, query)
		if cacheErr != nil {
			return nil, err // the live failure is the one worth reporting
		}
		log.Printf("tam: user search for %s fell back to the cache: %v", p.Name, err)
		return cached, nil
	}
	if err := a.repo.CacheUsers(a.ctx, profileID, users); err != nil {
		// A cache write failing only costs the next offline lookup.
		log.Printf("tam: cache users for %s: %v", p.Name, err)
	}
	return users, nil
}

// ListPriorities is the instance's priority names, highest first. The forms
// fall back to a free-text field when this fails, so the error is theirs to
// render rather than something to swallow here.
func (a *App) ListPriorities(profileID string) ([]string, error) {
	_, b, err := a.backendForProfile(profileID)
	if err != nil {
		return nil, err
	}
	return b.Priorities(a.ctx)
}

// GetSubtaskTypeName is what this profile's project calls its sub-task level,
// "" when it has none. The forms use it to name what they are creating,
// because the instance chooses the word: "Sub-task" by default, "Technical
// task" on some. It reads what the last sync stored and asks Jira nothing,
// like ListProjectTypes below (#689); "" also covers a profile never synced.
func (a *App) GetSubtaskTypeName(profileID string) (string, error) {
	if err := a.requireStore(); err != nil {
		return "", err
	}
	return a.repo.SubtaskTypeName(a.ctx, profileID)
}

// ListProjectTypes is the issue types one of the profile's projects offers (its own when project is blank), as the
// last sync recorded them, each under the project's own name and carrying
// the logical type TAM maps it onto. It reads the local store and asks Jira
// nothing: the New issue dialog opens on it, and this app is local-first
// (issue #65 item 2). An empty list is a profile that has never synced, and
// the dialog falls back to TAM's own types and says so.
func (a *App) ListProjectTypes(profileID, project string) ([]backend.IssueType, error) {
	p, err := a.requireProfile(profileID)
	if err != nil {
		return nil, err
	}
	if project, err = a.resolveProject(p, project); err != nil {
		return nil, err
	}
	return a.repo.ProjectTypes(a.ctx, p.ID, project)
}

// ListFilterOptions is the statuses and assignees the filter bar offers on
// every view that lists issues. It sits beside ListProjectTypes because it is
// the same kind of thing: the values a picker is built from, read out of the
// local store rather than asked of Jira. The issue types come from
// ListProjectTypes, so they are not repeated here.
//
// Empty lists are a profile that has never synced. The bar still draws, with
// only its All options, which is the truth: there is nothing cached to narrow.
func (a *App) ListFilterOptions(profileID string) (issuerepo.FilterOptions, error) {
	if err := a.requireStore(); err != nil {
		return issuerepo.FilterOptions{}, err
	}
	return a.repo.ListFilterOptions(a.ctx, profileID)
}
