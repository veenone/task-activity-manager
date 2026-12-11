package syncer

import (
	"context"
	"errors"
	"log"

	"agile-suite/tam/internal/backend"
	"agile-suite/tam/internal/boardrepo"
	"agile-suite/tam/internal/issuerepo"
	"agile-suite/tam/internal/sprintreport"
	"agile-suite/tam/internal/worklogweek"
)

// The reads a sync makes so the views never have to (#689): the lookups the
// forms and pickers draw from, the reader's own worklog for the weeks the
// Worklog view shows, and each board's current sprint report. None of them
// fails the sync. Each logs and keeps what was stored before, the rule the
// project types and the boards pass already follow.

// syncLookups stores the sub-task name, the link types, and the saved filters
// and Jira dashboards the Dashboards view picks from.
func (e *Engine) syncLookups(ctx context.Context, profileID, projectKey string) {
	keep := func(what string, err error) {
		if err != nil {
			log.Printf("tam: store the %s for %s: %v", what, profileID, err)
		}
	}
	if name, err := e.b.SubtaskTypeName(ctx, projectKey); err != nil {
		keep("sub-task type", err)
	} else {
		keep("sub-task type", e.repo.PutSubtaskTypeName(ctx, profileID, name))
	}
	if types, err := e.b.LinkTypes(ctx); err != nil {
		keep("link types", err)
	} else {
		keep("link types", e.repo.PutLinkTypes(ctx, profileID, types))
	}
	f, ok := e.b.(backend.FilterBackend)
	if !ok {
		return
	}
	if filters, err := f.Filters(ctx); err != nil {
		keep("saved filters", err)
	} else {
		keep("saved filters", e.repo.PutJiraFilters(ctx, profileID, filters))
	}
	if dashboards, err := f.JiraDashboards(ctx); err != nil {
		keep("Jira dashboards", err)
	} else {
		keep("Jira dashboards", e.repo.PutJiraDashboards(ctx, profileID, dashboards))
	}
}

// SyncWorklogs stores the connected user's own entries for the days
// worklogweek.SyncedRange names. Commit calls it too, once it has pushed an
// entry: the journal row that was laid over the cache is gone by then, and
// without a fresh read the entry would vanish until the next sync.
func (e *Engine) SyncWorklogs(ctx context.Context, profileID string) error {
	own, ok := e.b.(backend.OwnWorklogBackend)
	if !ok {
		return errors.New("this connection cannot read worklogs")
	}
	me, err := e.repo.ProfileSetting(ctx, profileID, settingJiraUsername)
	if err != nil {
		return err
	}
	if me == "" {
		return errors.New("the Jira user is not known yet")
	}
	from, to := worklogweek.SyncedRange(e.Now())
	entries, err := own.WorklogsBy(ctx, me, from, to)
	if errors.Is(err, backend.ErrWorklogsDisabled) {
		return e.repo.SetProfileSetting(ctx, profileID, settingWorklogsDisabled, "1")
	}
	if err != nil {
		return err
	}
	// Jira answered, so the feature is on: clear the refusal an earlier sync
	// recorded, as boards.go does for its own flag.
	if err := e.repo.SetProfileSetting(ctx, profileID, settingWorklogsDisabled, ""); err != nil {
		return err
	}
	return e.repo.PutWorklogSpan(ctx, profileID, issuerepo.WorklogSpan{From: from, To: to, Entries: entries})
}

// syncReports builds each scrum board's report and stores it: the active
// sprint's when the board has one, otherwise its newest closed sprint's. The
// velocity table comes with it, so a closed sprint no sync has built yet is
// fetched once here and served from the store from then on.
//
// It calls sprintreport directly and not the GetSprintReport binding, which
// takes the profile lock this sync already holds and would be refused.
func (e *Engine) syncReports(ctx context.Context, profileID string) {
	history, ok := e.b.(backend.HistoryBackend)
	if !ok || e.Boards == nil {
		return
	}
	boards, err := e.Boards.ListBoards(ctx, profileID)
	if err != nil {
		log.Printf("tam: list the boards to report on for %s: %v", profileID, err)
		return
	}
	service := sprintreport.New(history, e.Boards)
	service.Capacity = func(ctx context.Context, profileID string, boardID int, sprintID string) ([]boardrepo.ColumnView, error) {
		return e.Boards.ColumnHeads(ctx, e.repo, profileID, boardID, sprintID)
	}
	for _, board := range boards {
		if board.Type != backend.BoardTypeScrum || board.Draft {
			continue
		}
		sprints, err := e.Boards.ListSprints(ctx, profileID, board.ID)
		if err != nil {
			log.Printf("tam: list the sprints of board %d for %s: %v", board.ID, profileID, err)
			continue
		}
		for _, id := range reportedSprints(sprints) {
			if _, err := service.Build(ctx, profileID, board.ID, id, false); err != nil {
				log.Printf("tam: build the report of sprint %d on board %d for %s: %v", id, board.ID, profileID, err)
			}
		}
	}
}

// reportedSprints is the sprints a sync reports on for one board: every
// active one, or 0 (the newest closed sprint) when none is active.
func reportedSprints(sprints []boardrepo.Sprint) []int {
	var ids []int
	for _, sp := range sprints {
		if sp.State == "active" && !sp.Draft {
			ids = append(ids, sp.ID)
		}
	}
	if len(ids) == 0 {
		ids = []int{0}
	}
	return ids
}
