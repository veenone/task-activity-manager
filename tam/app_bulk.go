package main

import (
	"agile-suite/tam/internal/bulkissues"
	"agile-suite/tam/internal/permission"
	"agile-suite/tam/internal/presets"
)

// CreateIssuesBulk drafts a whole batch, sub-tasks included, in one
// transaction under their temporary keys and returns the keys in order. The
// project and Create Issues permission are checked once, before any write.
func (a *App) CreateIssuesBulk(profileID, project string, batch bulkissues.Batch) ([]string, error) {
	p, err := a.requireProfile(profileID)
	if err != nil {
		return nil, err
	}
	if project, err = a.resolveProject(p, project); err != nil {
		return nil, err
	}
	if err := a.allow(p.ID, project, permission.CreateIssues); err != nil {
		return nil, err
	}
	return bulkissues.Create(a.ctx, a.repo, p.ID, project, batch)
}

// ListTaskPresets is the profile's Bulk add presets, by name.
func (a *App) ListTaskPresets(profileID string) ([]presets.Preset, error) {
	if err := a.requireStore(); err != nil {
		return nil, err
	}
	return presets.List(a.ctx, a.repo, profileID)
}

// SaveTaskPreset stores a preset under its name, replacing one of that name,
// and returns the profile's presets.
func (a *App) SaveTaskPreset(profileID, name, text string) ([]presets.Preset, error) {
	if err := a.requireStore(); err != nil {
		return nil, err
	}
	return presets.Save(a.ctx, a.repo, profileID, name, text)
}

// DeleteTaskPreset removes the preset of that name and returns what is left.
func (a *App) DeleteTaskPreset(profileID, name string) ([]presets.Preset, error) {
	if err := a.requireStore(); err != nil {
		return nil, err
	}
	return presets.Delete(a.ctx, a.repo, profileID, name)
}
