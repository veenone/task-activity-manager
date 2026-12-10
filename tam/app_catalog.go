package main

import (
	"agile-suite/core/profile"
	"agile-suite/tam/internal/backend"
	"agile-suite/tam/internal/issuerepo"
)

// GetVersions is the cached releases (Jira fix versions) of every project the
// profile covers, drafts included, each carrying its project. It reads the
// store only, so it answers offline.
func (a *App) GetVersions(profileID string) ([]backend.Version, error) {
	p, err := a.requireProfile(profileID)
	if err != nil {
		return nil, err
	}
	return a.allVersions(p)
}

// allVersions concatenates each project's releases, the profile's own first.
func (a *App) allVersions(p profile.Profile) ([]backend.Version, error) {
	keys, err := a.repo.ProjectKeys(a.ctx, p.ID, p.ProjectKey)
	if err != nil {
		return nil, err
	}
	out := []backend.Version{}
	for _, k := range keys {
		vs, err := a.repo.Versions(a.ctx, p.ID, k)
		if err != nil {
			return nil, err
		}
		out = append(out, vs...)
	}
	return out, nil
}

// allComponents is allVersions for components.
func (a *App) allComponents(p profile.Profile) ([]backend.Component, error) {
	keys, err := a.repo.ProjectKeys(a.ctx, p.ID, p.ProjectKey)
	if err != nil {
		return nil, err
	}
	out := []backend.Component{}
	for _, k := range keys {
		cs, err := a.repo.Components(a.ctx, p.ID, k)
		if err != nil {
			return nil, err
		}
		out = append(out, cs...)
	}
	return out, nil
}

// SetIssuesCatalog sets components or fix versions on every key, adding to
// what each issue has or replacing it, as pending edits. Issues from other
// projects are skipped and named in the result: the catalog an issue takes is
// the one of the project the chosen ids belong to.
func (a *App) SetIssuesCatalog(profileID string, keys []string, field string, ids []int, add bool) (issuerepo.CatalogSetResult, error) {
	p, err := a.requireProfile(profileID)
	if err != nil {
		return issuerepo.CatalogSetResult{}, err
	}
	if err := a.allowEdit(p.ID, keys, field); err != nil {
		return issuerepo.CatalogSetResult{}, err
	}
	project, err := a.repo.CatalogProject(a.ctx, p.ID, field, ids, p.ProjectKey)
	if err != nil {
		return issuerepo.CatalogSetResult{}, err
	}
	return a.repo.SetCatalog(a.ctx, p.ID, project, keys, field, ids, add)
}

// GetComponents is the cached components of every project the profile covers.
func (a *App) GetComponents(profileID string) ([]backend.Component, error) {
	p, err := a.requireProfile(profileID)
	if err != nil {
		return nil, err
	}
	return a.allComponents(p)
}
