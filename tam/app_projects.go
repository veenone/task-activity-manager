package main

import (
	"fmt"
	"log"
	"strings"

	"agile-suite/core/profile"
	"agile-suite/tam/internal/backend"
	demobackend "agile-suite/tam/internal/backend/demo"
	"agile-suite/tam/internal/syncer"
)

// app_projects.go holds what lets one profile cover several Jira projects
// (#699): the extra keys, the check that a project named by the frontend is
// one of the profile's, and the purge that follows removing one. The extras
// are TAM's own state in profile_setting; the shared profile row, which XTM
// and PIE read, carries the main project only.

// GetProfileProjects is every project the profile covers, its own first.
func (a *App) GetProfileProjects(profileID string) ([]string, error) {
	p, err := a.requireProfile(profileID)
	if err != nil {
		return nil, err
	}
	return a.repo.ProjectKeys(a.ctx, p.ID, p.ProjectKey)
}

// SetExtraProjects stores the profile's extra projects and returns every
// project it now covers. A project the list no longer holds has its cached
// rows purged, boards included. The profile's lock is held for it, so a sync
// cannot write the project's rows back while they are being removed.
func (a *App) SetExtraProjects(profileID string, keys []string) ([]string, error) {
	p, err := a.requireProfile(profileID)
	if err != nil {
		return nil, err
	}
	if err := a.acquire(p.ID, "projects"); err != nil {
		return nil, err
	}
	defer a.release(p.ID)
	kept, removed, err := a.repo.SetExtraProjects(a.ctx, p.ID, p.ProjectKey, keys)
	if err != nil {
		return nil, err
	}
	// A demo backend is built with the extras, so it is built again.
	a.forgetBackend(p.ID)
	for _, project := range removed {
		if err := a.repo.PurgeProject(a.ctx, p.ID, project); err != nil {
			return nil, fmt.Errorf("clear the cached rows of %s: %w", project, err)
		}
		if err := a.boards.RemoveProjectBoards(a.ctx, p.ID, project); err != nil {
			return nil, fmt.Errorf("clear the cached boards of %s: %w", project, err)
		}
		log.Printf("tam: removed project %s from %s and purged its cached rows", project, p.Name)
	}
	return append([]string{p.ProjectKey}, kept...), nil
}

// resolveProject is the project a bound call names: "" is the profile's own,
// anything else must be one of the profile's projects, in whatever case the
// frontend sent it. Answering with Jira's casing keeps a typed "ops" from
// writing rows no query for OPS finds.
func (a *App) resolveProject(p profile.Profile, project string) (string, error) {
	project = strings.TrimSpace(project)
	if project == "" {
		return p.ProjectKey, nil
	}
	keys, err := a.repo.ProjectKeys(a.ctx, p.ID, p.ProjectKey)
	if err != nil {
		return "", err
	}
	for _, k := range keys {
		if strings.EqualFold(k, project) {
			return k, nil
		}
	}
	return "", fmt.Errorf("%s is not one of the projects of %s", project, p.Name)
}

// projectOrMain is the project a cached release or component belongs to, the
// profile's own when none is recorded.
func projectOrMain(p profile.Profile, project string) string {
	if project == "" {
		return p.ProjectKey
	}
	return project
}

// demoBackend is the offline backend for a demo profile, with a small dataset
// for each extra project it covers.
func (a *App) demoBackend(p profile.Profile) (backend.IssueBackend, error) {
	extras, err := a.repo.ExtraProjects(a.ctx, p.ID)
	if err != nil {
		return nil, err
	}
	return demobackend.New(p.ProjectKey, extras...), nil
}

// syncEngine is the sync engine for a profile: its boards, whether it keeps
// other projects' boards, and the extra projects it covers.
func (a *App) syncEngine(p profile.Profile, b backend.IssueBackend) (*syncer.Engine, error) {
	eng := syncer.New(b, a.repo)
	eng.Boards = a.boards
	eng.AllProjectBoards = a.allProjectBoards(p.ID)
	var err error
	eng.ExtraProjects, err = a.repo.ExtraProjects(a.ctx, p.ID)
	return eng, err
}
