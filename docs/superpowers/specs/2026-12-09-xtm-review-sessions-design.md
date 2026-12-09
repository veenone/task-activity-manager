# XTM review sessions

Issue: [#697](https://github.com/veenone/task-activity-manager/issues/697)

XTM could record one test's review verdict (`test_review`, committed as a Jira
comment) but had nothing around it: no scope, no walk-through, and no record
of the meeting. A review session adds those. This document covers Phase 1:
sessions, the run view, close, and the Excel export, and Phase 2, Confluence
publishing, and Phase 3, series.

## Goals

- A test leader scopes tests into a session; a test in a status the session
  does not review is refused with the reason.
- The run view shows one test's detail beside its decision: approve, needs
  rework, or defer, with the outcome fields.
- Closing the session queues every decision as pending changes in one step.
  Nothing reaches Jira until Commit, the same as any other edit.
- A closed session is a read-only record and exports to Excel.

## Non-goals

- Editing a session from more than one machine. A session lives in the
  facilitator's local store; participants are names on the record.
- Outline. See `agents/project/out-of-scope.md`.
- Sending decisions to Jira as they are made. Decisions are reversible until
  close, and close is the only path into the journal.

## Data

Two profile-keyed tables, created by the v59 migration from `reviewSchema` in
`xtm/internal/store/review_schema.go` and listed in `profileScopedTables`
(the Store schema and purge contract):

- `review_session`: title, state (`draft`, `running`, `closed`), facilitator,
  participants, eligible statuses, target plan, the approve and rework
  defaults, notes, and timestamps. List columns hold JSON string arrays.
- `review_item`: one row per scoped test, keyed by session and test key. It
  keeps the summary and status from when the test was scoped, the decision
  and its fields, `applied_at`, and `apply_error`.

The per-profile default that a new session starts from is the profile's most
recent session (`Service.Defaults`). That avoids a settings table that would
also need a purge entry, at the cost that deleting every session forgets it.

## Where the code is

- `xtm/internal/reviewsession`: `Service` with `Create`, `Update`, `Delete`,
  `List`, `Get`, `Defaults`, `AddTests`, `RemoveTest`, `Start`, `Decide`,
  `Close` and `Export`. It writes the journal only through
  `testrepo.Repository`.
- `xtm/app_review.go`: Wails bindings. `CloseReviewSession` supplies the
  transition check, the only part that needs the backend.
- `xtm/frontend/src/components/reviews`: `ReviewsView` (history and new
  session), `SessionPanel` (switches on state), `SessionForm`,
  `SessionScope`, `SessionRun`, `SessionRecord`, and `AddToReviewModal` for
  the Browse bulk toolbar.

## Close

`Service.Close` runs in two passes so that a failure partway does not leave a
half-closed session.

1. Check every approve and rework item. The test's current status must equal
   the status snapshot taken at scoping. If the target status differs from
   the current one, the `TransitionCheck` the app passes in asks the backend
   for the test's transitions (`backend.GetTransitions`) and
   `TransitionReason` refuses a missing transition or one with a required
   field. A check that errors, such as Jira being unreachable, returns before
   anything is written, and the session stays running.
2. Apply each item that passed through existing repository calls:
   `TransitionTest`, `BulkEditLabels` for labels the test lacks,
   `EditTestField` with `fix_versions` for the union of old and new versions,
   `SetTestReview` with `approved` or `rejected` and the remarks, and
   `AllocateTests` into the session's Test Plan for an approval.
3. In one transaction, record each item's `applied_at` or `apply_error` and
   set the session to closed.

An item that fails in step 2 is listed with the error, and the calls made for
it before the failure stay in the journal, where the Pending list can discard
them. Each repository call opens its own transaction, so a cross-call rollback
would need a repository-level transaction that does not exist today.

`EditTestField` accepts `fix_versions` for this (a JSON array), and
`jira.FieldsForJira` sends it as `fixVersions` on commit.

## Confluence (Phase 2)

Three pieces moved to core so that PIE and XTM run one copy:

- `confluence.Publish` is PIE's one-way publisher. The app passes a
  `Publication` with the `Record` it stored, or none, and gets back the
  `Record` to store. It asks rather than writes when a page with the title
  exists that the app did not write, or the recorded page's version moved
  since the app wrote it. A recorded page that Confluence no longer has is
  written again. PIE's `report.Publish` delegates to it, and PIE's publish
  tests pass unchanged.
- `Manager.SaveConfluence` holds the settings rules from PIE's
  `SetConfluenceSettings`. A new URL needs its own token and calls the app's
  `forgetPages`, since recorded page ids mean nothing on another Confluence.
- `confluence.Escape` is PIE's storage-format escape.

`confluence.MemorySpace` is an in-memory space for tests and for XTM's demo
mode, where `App.reviewPages` keeps one per demo profile.

XTM records a session's page in `review_session.confluence_page_id` and
`confluence_version`, and an index page in `review_index_page` by title (schema
v60, in the purge list). `Service.Publish` refuses a session that is not
closed. Its page title carries the close date, so the sessions of a recurring
review do not collide. `Service.PublishIndex` links each session's page by title
with an `ac:link`, and refuses while any of them is unpublished.
`Service.ForgetPages` clears both records.

The settings are core's `confluence_profile` row, shared with TAM. The form
saves the whole row, so TAM's reports space survives an edit made in XTM.
XTM's `DeleteProfile` now deletes the Confluence token too.

## Series (Phase 3)

`review_series` holds a template: title, cadence, a `filter` column with a JSON
`testrepo.Query`, and the same default columns as `review_session`.
`review_session.series_id` is a plain id and not a constraint, so a session
outlives its series (schema v61, `review_series` in the purge list).

`Service.StartFromSeries` reads the series, resolves the filter through
`Repository.ListMatchingKeys`, creates a draft session from the defaults with
`series_id` set, and passes the keys to `AddTests`, which already refuses a
test the session does not review. The refusals come back with the session so
the UI can name them. An empty title becomes the series title and the date.

The filter is a copy of a saved view's query, not a reference to the view. A
saved view can be renamed or deleted, and a series that followed it would
change or break without being edited. The form offers a filter that is no
longer saved as its own option, so editing a series does not drop it.

`GetSeries` counts decisions per session in one query over `review_item`.
Undecided counts items with no decision, so a running session shows how far it
has got. Updating a series does not touch its sessions, and deleting one clears
`series_id` on them in the same transaction.

Not built: a series cannot schedule or remind (the issue's out-of-scope list),
and a session cannot be moved between series.

## Tests

- `xtm/internal/reviewsession/*_test.go` use a real store and repository:
  scoping refusals, defaults, decisions, every close outcome, skipped items
  leaving the journal untouched, read-only after close, and the workbook.
- `TestPurgeProfileLeavesNoProfileRowBehind` names both tables, and the store
  gate in `frontend/core/src/instruction-gate.store.test.ts` now reads every
  schema file in `xtm/internal/store`, not only `store.go`.
- `xtm/frontend/src/components/reviews/reviews.test.tsx` covers the decision
  defaults, the close confirmation, the closed record, the export, and
  adding from Browse, and publishing with and without the user's yes.
- Phase 2: `core/confluence/publish_test.go`, `escape_test.go`,
  `core/profile/confluence_settings_test.go`,
  `xtm/internal/reviewsession/publish_test.go`,
  `xtm/app_review_confluence_test.go` (the token goes with the profile), and
  `ProfileForm.confluence.test.tsx`.
- Phase 3: `xtm/internal/reviewsession/series_test.go` and
  `xtm/frontend/src/components/reviews/series.test.tsx`.
