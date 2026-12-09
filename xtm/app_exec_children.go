// The Wails bindings for Test Executions held by other Test Executions (#688).
//
// Adds and removes are journalled locally; syncer/exec_children.go is the
// only thing that writes the links to Jira, on commit.

package main

import (
	"errors"
	"strings"

	"agile-suite/xtm/internal/backend"
	"agile-suite/xtm/internal/testrepo"
)

// GetExecChildLinkType returns the Jira link type the profile reads as
// "contains", or "" when nesting is off.
func (a *App) GetExecChildLinkType(profileID string) (string, error) {
	if err := a.requireStore(); err != nil {
		return "", err
	}
	return a.repo.ExecChildLinkType(profileID)
}

// SetExecChildLinkType records the profile's containment link type. A blank
// name turns nesting off; the next sync then clears the cached children.
func (a *App) SetExecChildLinkType(profileID, linkType string) error {
	if err := a.requireStore(); err != nil {
		return err
	}
	if strings.TrimSpace(linkType) != "" {
		if err := a.requireExecNesting(profileID); err != nil {
			return err
		}
	}
	return a.repo.SetExecChildLinkType(profileID, linkType)
}

// ListExecChildren returns a parent execution's children with their results.
func (a *App) ListExecChildren(profileID, parentKey string) ([]testrepo.ExecChild, error) {
	if err := a.requireStore(); err != nil {
		return nil, err
	}
	return a.repo.ListExecChildren(profileID, parentKey)
}

// GetChildExecutionRuns returns the runs of every execution under a parent,
// each tagged with its execution, for the parent's read-only flattened rows.
func (a *App) GetChildExecutionRuns(profileID, parentKey string) ([]testrepo.ChildExecRun, error) {
	if err := a.requireStore(); err != nil {
		return nil, err
	}
	return a.repo.GetChildExecutionRuns(profileID, parentKey)
}

// AddExecChildren queues child executions under a parent. Children that would
// make a loop come back in Refused with the reason.
func (a *App) AddExecChildren(profileID, parentKey string, childKeys []string) (testrepo.ExecChildResult, error) {
	if err := a.requireExecNestingOn(profileID); err != nil {
		return testrepo.ExecChildResult{}, err
	}
	return a.repo.AddExecChildren(profileID, parentKey, childKeys)
}

// RemoveExecChildren queues the removal of child executions.
func (a *App) RemoveExecChildren(profileID, parentKey string, childKeys []string) (testrepo.ExecChildResult, error) {
	if err := a.requireExecNestingOn(profileID); err != nil {
		return testrepo.ExecChildResult{}, err
	}
	return a.repo.RemoveExecChildren(profileID, parentKey, childKeys)
}

// requireExecNesting checks the profile's backend can nest executions at all.
func (a *App) requireExecNesting(profileID string) error {
	if err := a.requireStore(); err != nil {
		return err
	}
	b, err := a.backendFor(profileID)
	if err != nil {
		return err
	}
	if _, ok := b.(backend.ExecChildLinker); !ok || !b.Capabilities().SupportsExecChildren {
		return backend.ErrUnsupported
	}
	return nil
}

// requireExecNestingOn also checks the profile has picked a link type.
func (a *App) requireExecNestingOn(profileID string) error {
	if err := a.requireExecNesting(profileID); err != nil {
		return err
	}
	linkType, err := a.repo.ExecChildLinkType(profileID)
	if err != nil {
		return err
	}
	if linkType == "" {
		return errors.New("pick the link type for nested executions in the profile first")
	}
	return nil
}
