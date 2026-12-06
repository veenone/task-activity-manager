package main

import (
	"errors"
	"strings"
	"time"

	"agile-suite/tam/internal/backend"
	"agile-suite/tam/internal/permission"
)

// EditPendingWorklog rewrites an entry Commit has not sent: its issue, time,
// start and comment. A blank started keeps the entry's own.
func (a *App) EditPendingWorklog(profileID string, id int64, key, timeSpent, comment, started string) error {
	p, err := a.requireProfile(profileID)
	if err != nil {
		return err
	}
	key = strings.TrimSpace(key)
	if err := a.allowOnIssue(p.ID, key, permission.WorkOnIssues); err != nil {
		return err
	}
	return a.repo.EditPendingWorklog(a.ctx, p.ID, id, key, timeSpent, comment, started, time.Now())
}

// EditWorklog journals an edit of the reader's own entry in Jira. was is the
// entry as the window showed it, which Commit holds Jira's against.
func (a *App) EditWorklog(profileID, key string, was backend.Worklog, timeSpent, comment, started string) error {
	id, err := a.ownWorklog(profileID, key, was, permission.EditOwnWorklogs)
	if err != nil {
		return err
	}
	return a.repo.ChangeWorklog(a.ctx, id, key, was, timeSpent, comment, started, time.Now())
}

// DeleteWorklog journals the removal of the reader's own entry in Jira.
func (a *App) DeleteWorklog(profileID, key string, was backend.Worklog) error {
	id, err := a.ownWorklog(profileID, key, was, permission.DeleteOwnWorklogs)
	if err != nil {
		return err
	}
	return a.repo.DeleteWorklog(a.ctx, id, key, was)
}

// ownWorklog checks that the permission is held and the entry is the connected
// user's, and answers the profile's id.
func (a *App) ownWorklog(profileID, key string, was backend.Worklog, perm string) (string, error) {
	p, err := a.requireProfile(profileID)
	if err != nil {
		return "", err
	}
	if err := a.allowOnIssue(p.ID, key, perm); err != nil {
		return "", err
	}
	me, err := a.repo.ProfileSetting(a.ctx, p.ID, settingJiraUsername)
	if err != nil {
		return "", err
	}
	if me == "" || !strings.EqualFold(was.Author, me) {
		return "", errors.New("only your own worklog entries can be changed")
	}
	return p.ID, nil
}
