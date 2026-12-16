# Changelog

All notable changes to **Task Activity Manager** are documented here.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).
The version is single-sourced in `wails.json` (`info.productVersion`).

## [Unreleased]

## [1.3.0] - 2026-12-16

A release about planning beyond one project and one sprint. A profile can cover
several Jira projects, a Release timeline lays the releases out by date, and
the Releases, Sprints and timeline views go out to Confluence, Excel or a deck
the way the sprint report does. The Worklog view keeps working when an
administrator turns Jira's worklog feature off, and no view waits for Jira to
open.

### Added

**Several projects in one profile**
- **Extra projects** in the profile form lists the keys of other Jira projects; a sync reads all of them and keeps issue types, permissions, releases, components, the issue count and boards per project. Removing a key purges that project's cached rows and keeps drafts and uncommitted changes. The list views, Releases and Components gain a **Project** filter, and New issue, New release and New component ask which project when there is more than one (#699).
- The Dependencies view groups issues by project, shows the status of a linked issue in another project, and can show only cross-project links. The export gains project columns (#700).

**Releases over time**
- A **Release timeline** view lays the project's releases out by date on a graph, marks each one released, due or overdue, and lists the same releases as a table. Picking one shows its finished issues by type and how many are still open (#691).
- **Release contents** in that view lists the releases from latest to earliest, each with its issues grouped and counted by Jira status (#719), and exports them to an Excel sheet with the same groups (#723).

**Publishing and exports**
- The Release timeline publishes to Confluence and saves as a spreadsheet or a deck: the timeline as a picture, then one section per release with its issues by type (#692).
- The Releases and Sprints views publish to Confluence and save as a spreadsheet or a deck, one section per release or sprint (#702).

**Worklogs when Jira's worklog feature is off**
- The Worklog view failed with an error from Jira on an instance whose administrator turned the feature off (#743). With Confluence set up in the profile, TAM now keeps your entries on one Confluence page per year and reads them back from there. The page shows them as a table (#745, #751).
- Entries already synced from Jira are written to the page before a sync replaces them, so turning the feature off loses none (#749).
- **Worklog space key** and **Worklog root page id** in the profile form say where those pages go. Left blank, they go where the sprint reports go (#753).
- **Team leader** in the Worklog view adds a **Team** tab: every assignee in the synced issues, with the hours each logged per day, read from their own pages (#747, #764).
- **Tally with Jira** adds the entries kept on the pages to Jira once the feature is back on. It lists every entry Jira lacks and adds only those, after you agree (#773).

**Creating issues and profiles**
- **Bulk add** in the Backlog drafts many issues from a list of text: an indented line is a sub-task of the line above, `[type]` sets a line's type, and the whole batch is saved as drafts or not at all. Per-profile presets store the same text, and `{sprint}` in a preset becomes the chosen sprint's name, so one preset drafts the same set for every sprint (#734).
- **Start from: Copy of** in the profile form, and **Copy** on a row in Manage Profiles, start a new profile from an existing one, with its settings, per-profile choices and Confluence settings. The stored token is reused only on the same Jira server (#698).

### Changed

- Opening a view no longer asks Jira for its data. Sync stores the sub-task
  type name, the link types, your saved filters and Jira dashboards, your
  worklog for this week and the two before it, and each scrum board's current
  sprint report, and the Backlog, Assigned to me, Epics, Dependencies,
  Dashboards, Worklog and Reports views read that. Each one refreshes when a
  sync finishes, and data no sync has stored yet says so and points at Sync.
  Rebuild from Jira, a dashboard's Refresh, Boards' Refresh and Sync rituals
  still go to Jira when pressed (#689).
- The Rituals view picks up a board or sprint a sync brings in without being
  reopened (#689).
- Each sprint in the Sprints view takes two lines: its name, state, dates and
  days left, then its goal and a bar of the work done with a mark for today
  (#704).
- The report charts are drawn with AntV G2. They show the same figures (#703).
- In Reports, **Publish to Confluence**, **Export a spreadsheet** and **Export
  a deck** are in one **Actions** menu beside Rebuild (#768).

### Fixed

- The sprint report scrolls, so the Velocity and Column capacity tables can be
  read at the default window size. They were cut off below the charts (#768).
- The Releases view keeps the release list in a pane that scrolls on its own, so the picked release's issues keep a usable height however many releases there are (#701).
- A table in a deck starts a new slide when the next row would not fit, by its
  wrapped height. Rows with long text used to run off the bottom (#690).
- The Board, Sprint and Show pickers look like the app's other lists (#767).
- A profile started from another one keeps its TLS settings (#698).
- Manage Profiles shows long names and keys in full (#755).

### Security

- Editing a profile so its Jira or Confluence URL points at another server now asks for a new token, and Save waits for it. The stored token used to stay and be sent to the new server. A **Keep the current token for the new server** option, off by default, keeps it for a mirror where the account is the same. Copying a profile to another server offers the same option, and the backend refuses a move with neither (#714).

## [1.2.0] - 2026-12-06

Rebuilt on 2026-12-06 with the worklog editing marked below. The version number
did not change.

A release about the parts of Jira a team plans around beyond the backlog:
releases, components, the links between issues, attachments and time logged.
Commit shows its progress and no longer creates an issue twice when Jira's
answer to the first try never arrived. TAM and XTM now share their dialogs,
pager, status chips, dates and top bar, so the two apps work the same way.

### Added

**Added after the first build**
- The Worklog view corrects entries. A pending one is edited in place. Your own
  entries in Jira can be edited or deleted as pending changes, and Commit
  reports a conflict instead of overwriting one that changed in Jira (#664).

**Releases and components (#605)**
- Sync caches the project's fix versions and components, and each issue's.
- The issue panel, New issue and the Backlog selection bar set an issue's
  components and fix versions as pending edits that Commit sends to Jira.
- A **Releases** view lists the fix versions with dates, status and done out
  of total, and shows the issues in the selected release. Versions are
  created, edited, released, archived and deleted through Commit. Releasing
  one asks what happens to each unfinished issue: carry it to another
  unreleased version, or clear its fix version.
- A **Components** view lists the components with their issues, and creates,
  edits and deletes them through Commit.

**A Dependencies view (#612)**
- The project's linked issues as a graph read left to right, so a chain and
  what it waits on can be followed at a glance. Selecting an issue lights its
  chain and opens it in the panel. Drag between two issues to add a link, or
  remove and retype one from the link itself; each change waits for Commit.
  A "blocks" link that would close a loop asks first.

**Your time (#510, #512, #662, #663, #667)**
- The Log work form has a **Started** field, so work done earlier is logged
  against when it happened. It opens on the current date and time, as Jira's
  own dialog does.
- A **Worklog** view shows a week of your own logged time as a grid. Issues
  with time come first and your other open issues are grouped by sprint.
- Pressing a cell opens the day: every entry in the order it started, with
  overlaps and unlogged stretches pointed out, and a form that adds another.
- Workdays in the last 14 days under your day target are listed above the
  grid. The ones that do not fit the window are in a menu at the end.

**Attachments in the issue panel (#514)**
- An **Attachments** section lists the files Jira holds for the issue, saves
  one to disk, and queues new files for Commit to upload.

**Actions the token may not take are disabled (#516, #533)**
- Sync reads what the token may do in the project, and TAM disables the
  actions it has no permission for. Each view with such actions says in one
  line at the top which permissions are missing and in which project, since a
  disabled button's tooltip never reaches the keyboard.

**Linked and parent issues open in the panel (#530)**
- A linked key and the parent's key open that issue in the same panel. A key
  TAM has not cached offers to open it in Jira instead.

**Commit shows how far it has got (#601)**
- The pending changes dialog shows a bar while Commit runs, counting journal
  rows, with the issue going out at the moment.

**A first-run screen (#526, #643)**
- With no profile, TAM shows one screen with a button that creates a profile,
  where every view used to draw its own unhelpful empty state. XTM and PIE now
  show the same screen.

**Each view keeps its state (#524)**
- Switching tabs keeps each view's search, filters, page, sort, open issue and
  board. Boards, Sprints and Reports share one board choice, so **Open Boards**
  from a report opens the board the report was about. A profile switch clears
  it.

**A dashboard from a filter id, and a pointer to Jira's own dashboards (#349)**
- **Filter id** takes the number out of a saved filter's Jira URL and pins that
  filter as a dashboard. Data Center lists only the filters somebody has
  starred, so a filter you wrote and never starred could not be reached from
  the picker at all. The name and the JQL come back from Jira, so a dashboard
  cannot end up labelled one thing and counting another, and an id nobody can
  see adds nothing and says so.
- **Jira dashboard** names the dashboards Jira holds and opens the chosen one
  in your browser. TAM draws none of their contents: Data Center has no route
  that enumerates a dashboard's gadgets, so there is nothing it could count
  without guessing. The row appears only when Jira answers with at least one
  dashboard.

### Changed

**The top bar in XTM's order, with one-click Sync (#540)**
- **Sync** is a plain button and syncs changes on one click. Full sync, the
  tours, Diagnostics, About and the theme moved into **More**, after the
  pending count and **Refresh**.

**TAM and XTM share their parts and their look (#538, #539, #541, #542, #640, #641, #642)**
- Every dialog has the same header, padded body and footer, with the buttons
  grouped at the right. Settings and the report and ritual root dialogs used
  to have no title bar and no padding.
- One status chip, one pager and one selection bar for both apps. Dates read
  day first everywhere. The page margin is 16px, down from 20.
- Labels are in sentence case, disabled controls change colour instead of only
  fading, icons replace the emoji on the token toggle, loading text uses a
  real ellipsis, and the report notes no longer carry a stripe down the left
  edge.
- The rail's Suite section, with its disabled "Tests (XTM)" button, is gone.

**Keyboard (#528, #529)**
- The navigation rail toggles with Ctrl+\ instead of Ctrl+B, which in the
  ritual editor also made the text bold. View shortcuts do nothing while a
  dialog is open.
- Escape closes the issue panel and puts focus back on the row that opened it.
  Menus work from the keyboard: arrow keys, Home and End, and Escape back to
  the button.

**Narrow windows (#531)**
- The view tabs scroll instead of losing the first few off the left edge, and
  the window cannot be made narrower than 960 pixels.

**Built with Wails 2.17.1** (#638).

### Fixed

**The issue filters narrow inside a family (#353)**
- A filter on type, status or assignee decides each row on its own. The
  Backlog, Assigned to me, the Epics tabs, Boards and Sprints no longer draw
  a subtask that does not match under a parent that does, and a matching
  parent no longer brings along the subtasks that did not match.
- The parent of a matching subtask is still drawn, matching or not, so the
  subtask has a root to sit under. It is the only row any of these views
  draws without it matching.
- The Epics tree had the opposite fault and dropped a subtask it had matched
  when the subtask's own parent did not match, which emptied the tab for a
  filter only subtasks carry. It draws the parent as context instead.
- The search box still selects whole families, and the sprint filter still
  reads a subtask as belonging to its parent's sprint, which is where Jira
  keeps it.

**Commit and Jira (#606, #608)**
- A request Jira refuses with 429, or a 503 that says when to come back, is
  sent again after the wait Jira asks for, at most three times and 30 seconds
  per call.
- A create that got no answer, from a timeout or a dropped connection, is
  looked up in Jira before the next Commit posts it again, so the project does
  not end up with two issues.

**Full sync (#534)**
- Full sync asks first, from the menu and from Ctrl+Shift+R.
- A full sync that fails partway keeps the previous cache, where it used to
  leave a few pages of issues that looked complete.

**Edits that could be lost (#521, #523, #535)**
- Moving away from the issue panel with an edit not yet saved asks first,
  whether by another row, the close button, a view tab or the profile select.
- Discarding a draft issue, sprint or board asks first and quotes what will be
  lost.
- Deleting a profile says how many uncommitted changes go with it.

**Screens that said the wrong thing (#525, #527, #537)**
- A failed dashboards read shows the error and a Retry button instead of "No
  dashboards yet".
- The Backlog's issue panel stays open when a sort or a page step moves the
  issue off the page.
- A board or the Worklog emptied by a filter says no item matches the filter.
- The conflict card marks a remote value that changed since Base with
  "(changed)" as well as red.

**Ritual pages are cleaned with an allowlist**
- The read-only ritual view rebuilds a Confluence page body from an allowlist
  of tags and attributes. The denylist before it let some markup through.

**Profiles**
- Creating a profile with **Reuse token from** a profile that has no stored token now
  says so, where it showed the credential store's own error (#676).

## [1.1.0] - 2026-10-23

A release about finding issues and trusting what the window says. Every view
that lists issues narrows by the same three controls. Epics splits into the
work that sits under an epic and the work that sits under none, so the issues
an epic cannot account for are a tab of their own rather than rows a cap
withheld. Dashboards says which saved filters you wrote and which somebody
shared with you. A failed sync is a sentence across the status bar instead of a
status code in the corner of a footer.

### Added

**Type, status and assignee filters on every issue view (#321)**
- Backlog, Assigned to me, Epics, Boards and Sprints narrow by **Type**,
  **Status** and **Assignee** from one shared control, so the five views cannot
  drift apart on labels, order or behaviour, which is what #321 found them
  doing.
- The status and assignee lists are read from the cached issues, so neither
  offers a value the grid has nothing for. **Unassigned** is a choice of its
  own rather than the absence of one, and it is offered whether or not the
  cache holds an unassigned row.
- Each view keeps its own filters, because the filters belong to the view you
  set them on, and clears them along with its page and selection when you
  switch profile.
- Changing a filter returns to page one, so narrowing never lands you on a page
  that no longer exists.

**Epics splits into the issues under an epic and the issues under none (#341)**
- Epics has two tabs, each labelled with the count of its own side, for example
  `Under epics 2,238` and `No epic 5,988`. Between them they account for every
  cached issue that is not itself an epic. The labels count the whole side, so
  they hold still while a filter narrows what the tab shows.
- **No epic** is a flat list with the same grid, filter bar and pager the
  Backlog has, so an orphaned issue is reachable however many of them there
  are. It was previously only visible through whatever the epic tree had room
  for.

**Dashboards says who wrote each saved filter (#346, #348)**
- The **Saved filter** picker groups the filters you have starred in Jira under
  **Your filters** for the ones you wrote and **Shared with you** for the rest.
  A heading with nothing under it is not drawn.
- The owner is read from each filter in the starred list and compared with the
  username Jira answers `/myself` with. Jira Data Center has no route that
  lists the filters a user owns, so the scope is a per-filter answer rather
  than a per-list one.
- When the owner or the reader cannot be named, which is what a Jira that
  identifies its users another way does, the list stays flat and unlabelled
  rather than guessing a heading.

### Changed

**One dropdown for the issue type filter, not one chip per type (#323)**
- The type filter is a single dropdown reading **All types** until you narrow
  it. A project with five types used to spend five controls on one filter, and
  the view's action buttons were what fell to the second row.
- Several types at once still works, because "stories and bugs" is a real
  question to ask of a backlog.

**The Rituals sidebar reads like the other views (#324)**
- The document list in the left sidebar carries each document's name, whether
  it is synced and when it last was, with a name filter above it, which is the
  treatment the other list views already had.

**The frontend API layer is nine modules instead of one file (#318)**
- `api.ts` was 1,763 lines. Its shapes and bindings live in nine modules under
  `src/api/` (core, issues, boards, reports, edits, pending, importer, rituals,
  dashboards), the largest 365 lines, and `api.ts` re-exports them. No import
  site changed.

### Fixed

**A failed sync says what it means (#315)**
- The status bar showed Jira's raw error, for example `jira: 401 : Unauthorized`:
  an internal step name, a status code with stray punctuation, and on a 404
  Jira's generic "Issue Does Not Exist" for a call that never mentioned an
  issue. Both of TAM's error surfaces now read as sentences naming what to
  change: the token, the Jira URL and project key, or nothing at all when Jira
  itself failed.
- A failure takes the whole status bar as a red ribbon rather than sitting as
  red text beside the health dot, the issue count and the theme label, where it
  read as one more value instead of the one thing to act on. A running sync
  supersedes the previous failure.

**The epic tree no longer loses children to the issues that have no epic (#338)**
- The tree read every non-epic issue in one capped pass, and the issues with no
  epic crowded out the ones under epics through the read they shared. On a
  profile of 8,226 non-epic issues, 38 of the 56 epics with children reported a
  wrong total and most reported none at all, drawing as "0 of 0" and opening
  empty. The two halves are read and capped separately.
- The notice over the no-epic list no longer reports a ratio. "Showing 761 of
  5,988" was true word by word and read as though a cap had withheld 5,227
  issues when it withheld 988 and the **Show done** checkbox hid the rest.

**The ritual cards sit on a ground of their own (#329)**
- A card's fill was its container's fill, so only its border separated the two
  and the card read as bleeding into the page. The list had also lost its
  horizontal padding to a duplicate rule, leaving each card flush against the
  panel border.

**The filter bar stops cutting the bottom off its own text (#323)**
- The `detail-input` controls truncated descenders. The whole class is sized
  from one set of rules now, matching XTM.

## [1.0.0] - 2026-10-20

First release. Backlog, Assigned to me, Epics, Boards, Sprints, Reports,
Dashboards and Rituals, over a local cache of a Jira Data Center project that
holds every edit as a pending change until you commit it. Connection profiles
shared with Xray Test Manager, demo mode, CSV and XLSX import and export,
sprint reports published to Confluence, the sprint ritual pages and the done
agreement, diagnostics, and light and dark themes.

[1.3.0]: https://github.com/veenone/task-activity-manager/releases/tag/tam/v1.3.0
[1.2.0]: https://github.com/veenone/task-activity-manager/releases/tag/tam/v1.2.0
[1.1.0]: https://github.com/veenone/task-activity-manager/releases/tag/tam/v1.1.0
