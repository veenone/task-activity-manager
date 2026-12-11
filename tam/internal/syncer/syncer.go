// Package syncer pulls a profile's issues from its backend into the store,
// one page per transaction, and keeps the per-profile sync state. It has
// no Wails dependency: the app forwards Progress as events.
package syncer

import (
	"context"
	"fmt"
	"log"
	"time"

	corejira "agile-suite/core/jira"
	"agile-suite/tam/internal/backend"
	"agile-suite/tam/internal/boardrepo"
	"agile-suite/tam/internal/issuerepo"
)

// Progress is one frame of a running sync. Its JSON shape matches XTM's so
// the shared sync reducer understands it: Done marks the terminal frame.
type Progress struct {
	Phase   string `json:"phase"`
	Fetched int    `json:"fetched"`
	Total   int    `json:"total"`
	Done    bool   `json:"done"`
	Stage   string `json:"stage"`
}

// Summary is what a finished sync reports.
type Summary struct {
	Fetched  int `json:"fetched"`
	Upserted int `json:"upserted"`
	// There is no skipped count. It counted the rows the type guard dropped,
	// and now that every row a page carried is stored there is nothing left
	// for it to count; reporting a number that is structurally zero invites
	// a reader to trust it as evidence nothing was lost (#100).
	//
	// ProjectTotal is how many issues the project holds, counted with no
	// scope and no cut-off, so the summary says what it fetched against
	// what was there. Zero when the count could not be read. Without it
	// "38 fetched, 38 upserted, 0 skipped" read as a project of 38 when
	// the project held 2,943 (#68).
	ProjectTotal int    `json:"projectTotal"`
	Full         bool   `json:"full"`
	Elapsed      string `json:"elapsed"`
	// Boards is the boards pass's own summary. It is nil when the engine
	// has no Boards repository, which is what "the pass did not run"
	// means; a failed pass still fills it in, since the issues it landed
	// are real even when the boards afterward were not.
	Boards *BoardSummary `json:"boards,omitempty"`
}

// settingJiraUsername and settingJiraDisplayName are the per-profile keys
// for the connected Jira user, written from the connection test every sync
// already makes. They mirror the same-named keys app_profiles.go writes
// from TestProfileConnection; the two packages do not share an import, so
// each defines its own copy of the string.
const (
	settingJiraUsername    = "jira_username"
	settingJiraDisplayName = "jira_display_name"
	// settingWorklogsDisabled is "1" while the last sync's worklog search was
	// refused because the admin turned the feature off. Every sync asks Jira
	// again and clears it once Jira answers.
	settingWorklogsDisabled = "worklogs_disabled"
)

// PartialSyncError says a sync stopped after some pages had already been
// written. The rows stay; the sync state is not advanced.
type PartialSyncError struct {
	Pages int
	Err   error
}

func (e *PartialSyncError) Error() string {
	return fmt.Sprintf("sync stopped after %d page(s): %v", e.Pages, e.Err)
}

func (e *PartialSyncError) Unwrap() error { return e.Err }

// Engine syncs one backend into one store.
type Engine struct {
	b    backend.IssueBackend
	repo *issuerepo.Repository
	// PageSize is how many issues one search asks for. Fifty keeps a page
	// well under Jira DC's response limits with the fields the grid needs.
	PageSize int
	// Now is the clock, replaceable in tests.
	Now func() time.Time
	// Boards is the board repository the boards pass writes into. New
	// leaves it nil, and a nil Boards means the pass does not run: every
	// issue-only test builds an engine without touching it, and a second
	// constructor would only multiply with the next optional dependency.
	Boards *boardrepo.Repository
	// AllProjectBoards keeps the boards that belong to another project.
	// Jira's board list answers with every board whose filter mentions the
	// project, so the default is to sync only the project's own; a profile
	// that genuinely works across a programme board sets this.
	AllProjectBoards bool
	// ExtraProjects are the profile's projects beyond the main one the sync
	// is called with. Nil, which every single-project profile and every test
	// that never sets it has, syncs the main project alone, and the issue
	// search then names it with `project = "X"` as it always has.
	ExtraProjects []string
}

// projects is the main project followed by the profile's extra ones.
func (e *Engine) projects(main string) []string {
	return append([]string{main}, e.ExtraProjects...)
}

// New builds an engine with the default page size and clock.
func New(b backend.IssueBackend, repo *issuerepo.Repository) *Engine {
	return &Engine{b: b, repo: repo, PageSize: 50, Now: time.Now}
}

// Sync pulls the profile's issues. An incremental sync (full=false) asks
// the backend for issues updated since the last sync; a full sync pulls
// everything and, once every page has landed, drops the rows no page wrote
// (FinishFullSync), so one that fails partway keeps the previous cache
// (#534). The sync's start time becomes the new last_synced so an
// issue updated during the sync is picked up next time.
func (e *Engine) Sync(ctx context.Context, profileID, projectKey, scopeJQL string, full bool, onProgress func(Progress)) (Summary, error) {
	emit := func(p Progress) {
		if onProgress != nil {
			onProgress(p)
		}
	}
	start := e.Now().UTC()
	sum := Summary{Full: full}

	emit(Progress{Phase: "issues", Stage: "Checking the connection"})
	state, err := e.repo.SyncState(ctx, profileID)
	if err != nil {
		return sum, err
	}
	user, err := e.b.TestConnection(ctx)
	if err != nil {
		return e.fail(ctx, profileID, state, 0, sum, err, emit)
	}
	// A failure here must not fail the sync: the user's issues are not lost
	// because bookkeeping about who "me" is could not be written.
	//
	// An answer with no username is not written at all. Overwriting a good
	// value with "" would leave a filter that matches nothing, and unlike a
	// write failure it would leave no trace to find it by.
	if user.Name == "" {
		log.Printf("tam: jira user for %s carries no username; keeping the stored one", profileID)
	} else {
		if err := e.repo.SetProfileSetting(ctx, profileID, settingJiraUsername, user.Name); err != nil {
			log.Printf("tam: save jira username for %s: %v", profileID, err)
		}
		if err := e.repo.SetProfileSetting(ctx, profileID, settingJiraDisplayName, user.DisplayName); err != nil {
			log.Printf("tam: save jira display name for %s: %v", profileID, err)
		}
	}

	// The project's own issue types, cached for the New issue dialog, which
	// must not reach Jira when the user presses New (issue #65 item 2). A
	// failure here must not fail the sync and must not empty what is
	// stored: PutProjectTypes ignores an empty list for the same reason the
	// username write ignores an empty name.
	projects := e.projects(projectKey)
	for _, p := range projects {
		if types, terr := e.b.IssueTypes(ctx, p); terr != nil {
			log.Printf("tam: read the issue types of %s for %s: %v", p, profileID, terr)
		} else if err := e.repo.PutProjectTypes(ctx, profileID, p, types); err != nil {
			log.Printf("tam: store the issue types of %s for %s: %v", p, profileID, err)
		}
		e.syncPermissions(ctx, profileID, p)
		e.syncCatalog(ctx, profileID, p)
	}
	e.syncLookups(ctx, profileID, projectKey)

	// What the project holds, before the profile's scope JQL and the
	// incremental cut-off narrow it. maxResults of zero asks for the count
	// alone, so this is one cheap request and not a second pass. A failure
	// leaves the total at zero and does not fail the sync: a count nobody
	// could read is not a reason to lose the issues.
	for _, p := range projects {
		if _, n, cerr := e.b.SearchIssuesPage(ctx, []string{p}, "", "", 0, 0); cerr != nil {
			log.Printf("tam: count the issues of %s for %s: %v", p, profileID, cerr)
		} else {
			sum.ProjectTotal += n
			if err := e.repo.SetProjectTotal(ctx, profileID, p, n); err != nil {
				log.Printf("tam: store the issue count of %s for %s: %v", p, profileID, err)
			}
		}
	}

	since := ""
	if !full {
		since = state.LastSynced
	}
	pages, startAt, total := 0, 0, -1
	for total < 0 || startAt < total {
		page, n, err := e.b.SearchIssuesPage(ctx, projects, scopeJQL, since, startAt, e.PageSize)
		if err != nil {
			return e.fail(ctx, profileID, state, pages, sum, err, emit)
		}
		total = n
		// Every row the page carried is stored. What belongs in the scope is
		// the JQL's business since #70 moved Xray exclusion into it, and a
		// type TAM does not model already arrives under the project's own
		// name for it, so the guard that stood here only ever dropped rows:
		// an Improvement before #70, and afterwards a row Jira answered with
		// no issuetype field at all. Either one has a key, a summary and work
		// behind it, and the grid draws both (#100).
		if err := e.repo.UpsertPage(ctx, profileID, page, start, false); err != nil {
			return e.fail(ctx, profileID, state, pages, sum, err, emit)
		}
		pages++
		sum.Fetched += len(page)
		sum.Upserted += len(page)
		startAt += len(page)
		emit(Progress{Phase: "issues", Fetched: sum.Fetched, Total: total, Stage: "Fetching issues"})
		if len(page) == 0 {
			break
		}
	}

	next := issuerepo.SyncState{LastSynced: start.Format(time.RFC3339), LastFull: state.LastFull}
	if full {
		if err := e.repo.FinishFullSync(ctx, profileID, start); err != nil {
			return e.fail(ctx, profileID, state, pages, sum, err, emit)
		}
		next.LastFull = next.LastSynced
	}
	if err := e.repo.SetSyncState(ctx, profileID, next); err != nil {
		return e.fail(ctx, profileID, state, pages, sum, err, emit)
	}

	// The boards pass runs after the issues have landed and their
	// watermark is written, so a boards failure never costs the sync its
	// last_synced and never refetches the world next time. Its own
	// failure does not fail this sync: it is logged and carried in the
	// summary instead.
	if e.Boards != nil {
		bsum, err := e.SyncBoards(ctx, profileID, projectKey, emit)
		if err != nil {
			log.Printf("tam: sync boards for %s: %v", profileID, err)
		}
		sum.Boards = &bsum
	}
	// After the boards pass, so a sprint that closed since the last sync is
	// already closed in the cache and its report is rebuilt as one. The
	// worklog read needs the username the connection test above stored.
	emit(Progress{Phase: "issues", Fetched: sum.Fetched, Total: total, Stage: "Reading your worklog and sprint reports"})
	if err := e.SyncWorklogs(ctx, profileID); err != nil {
		log.Printf("tam: store the worklog for %s: %v", profileID, err)
	}
	e.syncReports(ctx, profileID)

	sum.Elapsed = e.Now().Sub(start).Round(time.Millisecond).String()
	emit(Progress{Phase: "issues", Fetched: sum.Fetched, Total: total, Done: true, Stage: "Done"})
	return sum, nil
}

// fail records the error without advancing last_synced, sends the terminal
// frame, and wraps the cause as a PartialSyncError when pages had landed.
// The state write drops the cancellation, since a cancelled sync is exactly
// the case where the status bar needs to say what went wrong.
//
// What it records is the human sentence, not the raw error: the status bar
// reads last_error back on the next launch, so a relaunch would otherwise show
// "jira: 401 : Unauthorized" where the run that failed had shown a sentence
// (#315). The cause is returned unchanged, because the caller logs it and
// support needs the step that failed.
func (e *Engine) fail(ctx context.Context, profileID string, state issuerepo.SyncState, pages int, sum Summary, cause error, emit func(Progress)) (Summary, error) {
	state.LastError = cause.Error()
	if human := corejira.Humanize(cause); human != "" {
		state.LastError = human
	}
	_ = e.repo.SetSyncState(context.WithoutCancel(ctx), profileID, state)
	emit(Progress{Phase: "issues", Fetched: sum.Fetched, Done: true, Stage: "Failed"})
	if pages > 0 {
		return sum, &PartialSyncError{Pages: pages, Err: cause}
	}
	return sum, cause
}
