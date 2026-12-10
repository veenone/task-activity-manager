package main

import (
	"errors"
	"fmt"
	"log"
	"strconv"
	"strings"

	"agile-suite/tam/internal/backend"
	"agile-suite/tam/internal/boardrepo"
	"agile-suite/tam/internal/issuerepo"
	"agile-suite/tam/internal/permission"
	"agile-suite/tam/internal/syncer"
)

// ListBoards returns the profile's cached boards, by name.
func (a *App) ListBoards(profileID string) ([]boardrepo.Board, error) {
	if err := a.requireStore(); err != nil {
		return nil, err
	}
	boards, err := a.boards.ListBoards(a.ctx, profileID)
	if err != nil {
		return nil, err
	}
	if boards == nil {
		boards = []boardrepo.Board{}
	}
	return boards, nil
}

// ListBoardSprints returns one board's cached sprints, active first, then
// future, then closed.
func (a *App) ListBoardSprints(profileID string, boardID int) ([]boardrepo.Sprint, error) {
	if err := a.requireStore(); err != nil {
		return nil, err
	}
	sprints, err := a.boards.ListSprints(a.ctx, profileID, boardID)
	if err != nil {
		return nil, err
	}
	if sprints == nil {
		sprints = []boardrepo.Sprint{}
	}
	return sprints, nil
}

// ListOpenSprints returns the profile's open sprints across every board it
// has synced, each carrying the board it came from. It is the sprint list
// for the surfaces that have no board on screen to scope one: the New issue
// dialog, the detail panel, and the importer.
//
// It takes no busy guard, like the other board reads: nothing here talks to
// Jira, and refusing a dropdown while a commit runs is not a thing any
// other local read does. A profile that has never refreshed its boards gets
// an empty list and no error, and the view says so.
func (a *App) ListOpenSprints(profileID string) ([]boardrepo.SprintChoice, error) {
	p, err := a.requireProfile(profileID)
	if err != nil {
		return nil, err
	}
	open, err := a.boards.OpenSprints(a.ctx, p.ID)
	if err != nil {
		return nil, err
	}
	if open == nil {
		open = []boardrepo.SprintChoice{}
	}
	return open, nil
}

// GetBoard composes the Boards view's data from the cache: the board's
// columns in order, the cached cards bucketed into them, and the lanes the
// chosen swimlane asks for. a.repo is the IssueSource: the cards themselves
// live in the issue cache, not in boardrepo's own tables.
func (a *App) GetBoard(profileID string, boardID int, sprintID, swimlane string) (boardrepo.BoardView, error) {
	if err := a.requireStore(); err != nil {
		return boardrepo.BoardView{}, err
	}
	return a.boards.Board(a.ctx, a.repo, profileID, boardID, sprintID, swimlane)
}

// The three board writes are shaped like EditIssue in app_writes.go: check
// the store, check what the caller sent, call the repository, return. None
// of them takes the busy guard. acquire covers the five long operations
// that talk to Jira, and a local journal write is not one of them: giving
// these one would refuse a drag while a commit runs, which no other write
// does. The race that leaves is the commit pass's to settle, in its
// conditional delete, rather than the board's to prevent by locking the
// user out of it.

// requireMove is the check every board write starts with: a profile to
// write against and an issue to write about.
func requireMove(profileID, key string) error {
	if strings.TrimSpace(profileID) == "" {
		return errors.New("no profile selected")
	}
	if strings.TrimSpace(key) == "" {
		return errors.New("issue key is empty")
	}
	return nil
}

// MoveIssueToColumn journals a card dragged into another column. statusID
// is the status that column collects; which transition reaches it is the
// backend's to resolve at Commit, from what Jira offers for that issue at
// that moment.
func (a *App) MoveIssueToColumn(profileID, key, statusID string) error {
	if err := a.requireStore(); err != nil {
		return err
	}
	if err := requireMove(profileID, key); err != nil {
		return err
	}
	if err := a.allowOnIssue(profileID, key, permission.TransitionIssues); err != nil {
		return err
	}
	return a.repo.MoveToColumn(a.ctx, profileID, key, statusID)
}

// SetColumnLimit stores the WIP limit a user typed for one board column, or
// clears it when they typed nothing. It writes to TAM's store alone: a limit
// Jira sets is Jira's, and nothing here ever pushes board configuration back.
//
// limit is the raw text from the editor. Checking it is the repository's, so
// a word, a negative number and one past the ceiling are refused in one place
// rather than once per caller, and the message comes back to the dialog the
// user typed it in.
func (a *App) SetColumnLimit(profileID string, boardID int, column, limit string) error {
	if err := a.requireStore(); err != nil {
		return err
	}
	return a.boards.SetColumnLimit(a.ctx, profileID, boardID, column, limit)
}

// RankIssue journals a card dropped before or after neighbourKey on the
// board the drop was made on. The repository refuses a neighbour the cache
// does not hold, so a rank can never be pushed against an issue nobody has
// seen.
func (a *App) RankIssue(profileID, key, neighbourKey string, before bool, boardID int) error {
	if err := a.requireStore(); err != nil {
		return err
	}
	if err := requireMove(profileID, key); err != nil {
		return err
	}
	if err := a.allowOnIssue(profileID, key, permission.ScheduleIssues); err != nil {
		return err
	}
	return a.repo.RankIssue(a.ctx, profileID, key, strings.TrimSpace(neighbourKey), before, boardID)
}

// MoveIssueToSprint journals a card dropped on another sprint, or on the
// backlog, and moves it in the local cache. The destination's name comes
// from boardrepo, which owns the sprint list; the issue repository writes
// it into the row and the journal but does not read another package's
// tables to learn it. This is the one method that holds both repositories,
// which is why the lookup is here.
//
// A sprint id that is not a number is refused here rather than at Commit:
// it ends up in a URL path, and the only honest answer to "sprint fourteen"
// is that it is not a sprint id at all.
func (a *App) MoveIssueToSprint(profileID, key, sprintID string) error {
	if err := a.requireStore(); err != nil {
		return err
	}
	if err := requireMove(profileID, key); err != nil {
		return err
	}
	if err := a.allowOnIssue(profileID, key, permission.ScheduleIssues); err != nil {
		return err
	}
	sprintID = strings.TrimSpace(sprintID)
	if sprintID != "" {
		if _, err := strconv.Atoi(sprintID); err != nil {
			return fmt.Errorf("sprint id %q is not a number", sprintID)
		}
	}
	name, err := a.boards.SprintName(a.ctx, profileID, sprintID)
	if err != nil {
		return err
	}
	return a.repo.MoveToSprint(a.ctx, profileID, key, sprintID, name)
}

// JournalSprintMoves journals a whole selection of cards onto one sprint,
// or onto the backlog. It is the board's bulk move, and it only ever writes
// journal rows: what reaches Jira is the Commit that follows, which is why
// it takes no busy guard, exactly like the single move above.
//
// It keeps the single move's two guards, the numeric sprint id and the
// destination's name read from the sprint list, and the repository writes
// every card in one transaction. A key the cache does not hold is logged
// and skipped rather than allowed to take the rest of the selection down
// with it; a card already sitting on the destination journals nothing at
// all, so a selection of twenty rarely produces twenty rows.
//
// It answers with how many of the selected cards were moved, which is every
// one the cache holds: a card already on the destination is where it was
// asked to go and counts, whether or not it needed a journal row. A partly
// uncached selection used to return a nil error, so the only place the fact
// was recorded was the Go log and the UI could not say "18 of 20 moved".
func (a *App) JournalSprintMoves(profileID string, keys []string, sprintID string) (int, error) {
	if err := a.requireStore(); err != nil {
		return 0, err
	}
	if strings.TrimSpace(profileID) == "" {
		return 0, errors.New("no profile selected")
	}
	if len(keys) == 0 {
		return 0, errors.New("no cards are selected")
	}
	if err := a.allowOnIssues(profileID, keys, permission.ScheduleIssues); err != nil {
		return 0, err
	}
	sprintID = strings.TrimSpace(sprintID)
	if sprintID != "" {
		if _, err := strconv.Atoi(sprintID); err != nil {
			return 0, fmt.Errorf("sprint id %q is not a number", sprintID)
		}
	}
	name, err := a.boards.SprintName(a.ctx, profileID, sprintID)
	if err != nil {
		return 0, err
	}
	missing, err := a.repo.MoveManyToSprint(a.ctx, profileID, keys, sprintID, name)
	if err != nil {
		return 0, err
	}
	moved := len(keys) - len(missing)
	if len(missing) == 0 {
		return moved, nil
	}
	log.Printf("tam: %d of %d selected cards are not in the cache and were not moved: %s",
		len(missing), len(keys), strings.Join(missing, ", "))
	if moved == 0 {
		return 0, fmt.Errorf("none of the %d selected cards is in the cache; sync first", len(keys))
	}
	return moved, nil
}

// CreateDraftBoard journals a new board, created locally on a negative id
// until Commit creates it in Jira, and answers with that id, which the
// picker uses at once to add issues to it before it is real. Like the board
// writes above, it is a local write: no lock, no Jira call.
func (a *App) CreateDraftBoard(profileID, name, boardType, filterName, jql string) (int, error) {
	if err := a.requireStore(); err != nil {
		return 0, err
	}
	if strings.TrimSpace(profileID) == "" {
		return 0, errors.New("no profile selected")
	}
	made, err := a.repo.CreateDraftBoard(a.ctx, profileID, issuerepo.DraftBoard{
		Name: name, Type: boardType, FilterName: filterName, JQL: jql,
	})
	if err != nil {
		return 0, err
	}
	return made.ID, nil
}

// AddIssuesToBoard journals "put these issues on this board", one row per
// key, for the picker that follows CreateDraftBoard or offers an existing
// one. Like the board writes above, it is a local write: no lock, no Jira
// call, and it returns as soon as the journal rows are written.
func (a *App) AddIssuesToBoard(profileID string, keys []string, boardID int, scope string) error {
	if err := a.requireStore(); err != nil {
		return err
	}
	if strings.TrimSpace(profileID) == "" {
		return errors.New("no profile selected")
	}
	if len(keys) == 0 {
		return errors.New("no issues are selected")
	}
	return a.repo.AddToBoard(a.ctx, profileID, keys, boardID, scope)
}

// CanTransition asks Jira whether the card can reach statusID from where it
// sits right now, and what it can reach instead. It is the one board
// binding that touches the network, and it is best effort: an error means
// the check could not be made, never that the move is illegal, so the
// caller shows nothing rather than a warning it cannot stand behind.
func (a *App) CanTransition(profileID, key, statusID string) (backend.TransitionCheck, error) {
	if err := requireMove(profileID, key); err != nil {
		return backend.TransitionCheck{}, err
	}
	_, b, err := a.backendForProfile(profileID)
	if err != nil {
		return backend.TransitionCheck{}, err
	}
	// The same set the commit will try: the whole column, the dropped-on
	// status first, so the optimistic check and the push agree about what
	// the drop means. A local read, so a failure only costs the siblings.
	targets, terr := a.boardOrder().ColumnStatuses(a.ctx, profileID, statusID)
	if terr != nil || len(targets) == 0 {
		targets = []string{statusID}
	}
	check, err := b.CanTransition(a.ctx, key, targets)
	if err != nil {
		return backend.TransitionCheck{}, err
	}
	check.Reachable = backend.NonNil(check.Reachable)
	return check, nil
}

// SyncBoards pulls the profile's boards, sprints, and issue keys. It runs
// under the same busy guard as SyncIssues, so a sync, a commit, and a
// boards sync never overlap for one profile.
//
// Unlike SyncIssues, it emits no progress frames. The frontend's sync
// reducer only understands a run that its own SYNC_START opened; a frame
// arriving with no such run behind it would be a second, undeclared way
// into shared state. The Refresh button that calls this owns its own
// pending label instead.
func (a *App) SyncBoards(profileID string) (syncer.BoardSummary, error) {
	p, err := a.requireProfile(profileID)
	if err != nil {
		return syncer.BoardSummary{}, err
	}
	// Acquired under its own name, not "sync": this holds the same per-profile
	// lock a sync does, so whichever runs second is refused, and the refusal
	// has to say which one is actually running.
	if err := a.acquire(p.ID, "boards refresh"); err != nil {
		return syncer.BoardSummary{}, err
	}
	defer a.release(p.ID)

	log.Printf("tam: boards refresh started for %s (%s)", p.Name, p.ProjectKey)
	b, err := a.backendFor(p)
	if err != nil {
		return syncer.BoardSummary{}, err
	}
	eng := syncer.New(b, a.repo)
	eng.Boards = a.boards
	eng.AllProjectBoards = a.allProjectBoards(p.ID)
	if eng.ExtraProjects, err = a.repo.ExtraProjects(a.ctx, p.ID); err != nil {
		return syncer.BoardSummary{}, err
	}
	// The pass reports per board. It used to be given no progress sink at
	// all, so a refresh that walks every board's sprints, which takes
	// minutes on a real project, showed nothing anywhere and read as a
	// frozen app.
	sum, err := eng.SyncBoards(a.ctx, p.ID, p.ProjectKey, a.emitProgress)
	sum.EnsureDropped()
	if err != nil {
		log.Printf("tam: sync boards %s (%s) failed: %v", p.Name, p.ProjectKey, err)
		return sum, err
	}
	log.Printf("tam: synced boards %s (%s): %d boards, %d columns, %d sprints, %d distinct cards, %d dropped in %s",
		p.Name, p.ProjectKey, sum.Boards, sum.Columns, sum.Sprints, sum.Cards, len(sum.Dropped), sum.Elapsed)
	return sum, nil
}
