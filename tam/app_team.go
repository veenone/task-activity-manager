package main

import (
	"errors"
	"sort"
	"strings"

	"agile-suite/tam/internal/issuerepo"
	"agile-suite/tam/internal/worklogpage"
)

// settingTeamLeader is "1" on a profile whose user leads a team. It is a
// profile setting the leader switches on, not a Jira group check: Confluence
// still decides which member pages the leader can read.
const settingTeamLeader = "team_leader"

// TeamWorklogs is every member's entries for the days fromDay to toDay, read
// from the member's own Worklog pages, in the space this profile's pages go
// to. The members are the assignees in the profile's cached issues, sorted by
// name; a member not among them is not read. It writes nothing.
func (a *App) TeamWorklogs(profileID, fromDay, toDay string) ([]worklogpage.Member, error) {
	p, err := a.requireProfile(profileID)
	if err != nil {
		return nil, err
	}
	lead, err := a.repo.ProfileSetting(a.ctx, p.ID, settingTeamLeader)
	if err != nil {
		return nil, err
	}
	if lead != "1" {
		return nil, errors.New("team worklogs are for a team leader: turn on the Team leader setting for this profile")
	}
	cfg, pages, err := a.confluencePages(p)
	if err != nil {
		return nil, err
	}
	issues, err := a.repo.ListIssuesForExport(a.ctx, p.ID, issuerepo.IssueQuery{})
	if err != nil {
		return nil, err
	}
	seen := map[string]bool{}
	var users []string
	for _, iss := range issues {
		name := strings.TrimSpace(iss.AssigneeName)
		if name != "" && !seen[name] {
			seen[name] = true
			users = append(users, name)
		}
	}
	sort.Strings(users)
	space, _, err := a.profileWorklogDestination(p.ID, cfg)
	if err != nil {
		return nil, err
	}
	return worklogpage.Team(a.ctx, pages, space, users, fromDay, toDay)
}
