# Task Activity Manager User Guide

**Version:** 1.3.0 · **Platform:** Windows 10/11 (64-bit) · **Audience:** scrum
masters, product owners, and anyone planning work in Jira Data Center.

Task Activity Manager (TAM) is a Windows desktop app for planning and tracking
work in **Jira Data Center**: the backlog, epics, boards, sprints, the numbers
a sprint review needs, and the Confluence pages a team keeps around its
ceremonies. It syncs a project into a local cache, so the grid and the board
open instantly on a project of thousands of issues, and it holds your changes
on this machine until you commit them. **Jira is always the system of record;**
nothing reaches it until you press Commit.

TAM shares its connection profiles with Xray Test Manager, so a project set up
in one app is already set up in the other.

> **About the figures in this guide.** They are captured from a demo profile,
> so the keys start with `PLAT-`, or `DEMO-` in older figures, and the data is
> generated. Your field set and
> issue types will differ.
>
> **Reading this on screen.** The same material is split one page per view in
> [this folder](README.md), which is easier to navigate and is where edits are
> made.

---

## What's new in 1.3.0

- **Several projects in one profile.** **Extra projects** in the profile form
  adds other Jira projects to the sync. Lists gain a **Project** filter, and
  the Dependencies graph groups issues by project. See
  [Connecting to Jira](#2-connecting-to-jira-profiles).
- **A Release timeline view.** Releases by date, what each one implemented, and
  **Release contents** by Jira status with an Excel export. See
  [Release timeline](#18-release-timeline).
- **More to publish.** The Releases, Sprints and Release timeline views go to
  Confluence, a spreadsheet or a deck, like the sprint report.
- **Worklogs without Jira's worklog feature.** Entries are kept on a Confluence
  page while an administrator has the feature off, and **Tally with Jira** adds
  them to Jira when it is back. A team leader can read the team's week. See
  [Worklog](#8-worklog).
- **Bulk add.** Draft many issues and sub-tasks from a list of text, and keep
  the list as a preset for the next sprint. See
  [Creating, importing, exporting](#creating-importing-exporting).
- **Start a profile from another one** with **Copy** in Manage Profiles.
- **A new token for a new server.** Pointing a profile at another Jira or
  Confluence server asks for that server's token and no longer sends it the
  stored one.
- **Views open from the cache.** Nothing waits for Jira when you open a view;
  Sync brings the data and every view refreshes after it.
- **Sprints are easier to read**, with the goal, the days left and a bar of the
  work done on each. See [Sprints](#11-sprints).

See [`CHANGELOG.md`](../../../tam/CHANGELOG.md) for the full history.

---

## What's new in 1.2.0

- **Releases and Components views.** Fix versions with dates and progress,
  released and archived through Commit, and components with their issues.
  The issue panel and the Backlog selection bar set both on issues. See
  [Releases](#12-releases) and [Components](#13-components).
- **A Dependencies view.** Linked issues as a graph you can add links to,
  retype and remove. See [Dependencies](#17-dependencies).
- **Your time.** Log work against when it started. The
  [Worklog](#8-worklog) view shows a week of your own time, opens a day on its
  entries, and lists the workdays still to fill.
- **Attachments** in the issue panel, and linked or parent issues that open
  in the same panel.
- **Commit shows its progress**, and a create that timed out is looked up in
  Jira before it is sent again.
- **One-click Sync.** Full sync, the tours, Diagnostics, About and the theme
  are under **More**, in the order XTM uses.
- **Disabled where the token cannot act.** Actions your Jira token has no
  permission for are disabled, and the view says which permissions are
  missing.
- **Views keep their state** when you switch tabs: filters, page, sort, open
  issue and board.

See [`CHANGELOG.md`](../../../tam/CHANGELOG.md) for the full history.

---

## What's new in 1.1.0

- **Filters on every issue view.** Backlog, Assigned to me, Epics, Boards and
  Sprints narrow by **Type**, **Status** and **Assignee** from the same three
  controls. The status and assignee lists come from the cached issues, so
  neither offers a value the grid has nothing for. See
  [Finding issues](#finding-issues).
- **Epics splits in two.** **Under epics** holds the tree, **No epic** holds
  every issue that sits under none, as a flat list with its own pager. Each tab
  is labelled with the count of its own side. See [Epics](#9-epics).
- **Dashboards says who wrote each filter.** The **Saved filter** picker groups
  what you have starred in Jira under **Your filters** and **Shared with you**.
  See [Dashboards](#15-dashboards).
- **One dropdown for the issue type filter**, where a project with five types
  used to spend five controls and push the action buttons onto a second row.
- **A failed sync says what to change.** The status bar becomes a red ribbon
  carrying a sentence, not Jira's raw status code. See
  [The main window](#4-the-main-window).

See [`CHANGELOG.md`](../../../tam/CHANGELOG.md) for the full history.

---

## Contents

1. [Installation and first launch](#1-installation-and-first-launch)
2. [Connecting to Jira (profiles)](#2-connecting-to-jira-profiles)
3. [Demo mode: try it without Jira](#3-demo-mode-try-it-without-jira)
4. [The main window](#4-the-main-window)
5. [The loop: edit, review, commit](#5-the-loop-edit-review-commit)
6. [Backlog](#6-backlog)
7. [Assigned to me](#7-assigned-to-me)
8. [Worklog](#8-worklog)
9. [Epics](#9-epics)
10. [Boards](#10-boards)
11. [Sprints](#11-sprints)
12. [Releases](#12-releases)
13. [Components](#13-components)
14. [Reports](#14-reports)
15. [Dashboards](#15-dashboards)
16. [Rituals](#16-rituals)
17. [Dependencies](#17-dependencies)
18. [Release timeline](#18-release-timeline)
19. [Syncing](#19-syncing)
20. [Settings and profile management](#20-settings-and-profile-management)
21. [Diagnostics and troubleshooting](#21-diagnostics-and-troubleshooting)
22. [Glossary](#22-glossary)

---

## 1. Installation and first launch

TAM ships as a single Windows executable. A release carries two artifacts:

| Artifact | Use it when |
| --- | --- |
| `task-activity-manager-<version>-windows-amd64.exe` | **Portable.** Run it directly, no install. |
| `task-activity-manager-<version>-windows-amd64-installer.exe` | **Installer.** Adds a Start-menu entry and an uninstaller. |

**Prerequisite:** the Microsoft **WebView2** runtime, which is already present
on up-to-date Windows 10 and 11. If the window is blank on first launch,
install the Evergreen WebView2 runtime from Microsoft and start TAM again.

On first launch there is no profile, so the first thing to do is make one.
Until you do, TAM shows a first-run screen in place of the views, and its
**Create a profile** button opens Manage Profiles.

## 2. Connecting to Jira (profiles)

A profile is one connection to one Jira project. Open **File → Profiles…**, or
press **Manage** beside the profile picker, and fill in the form.

| Field | What it is |
| --- | --- |
| **Profile name** | Any name you will recognise, for example `Platform team`. |
| **Jira base URL** | Your Jira server, for example `https://jira.example.com`. Type `demo` for sample data. |
| **Project key** | The project you plan in, for example `PLAT`. |
| **Personal Access Token** | A Jira PAT. TAM stores it in the Windows Credential Manager, never in its database. |

**Show token** reveals what you typed.

Closing the dialog with Escape, a click outside it or the close button asks
first when the form holds something you have not saved.

To start a profile from one you already have, click **Copy** on its row in Manage Profiles, or pick it under **Start from** at the top of the new-profile form. The form opens with the name **Copy of <profile>** and fills in its Jira URL, project key, scope JQL, TLS settings, requirement issue type, detail freshness and Confluence settings, all of which you can change before saving. The copy also takes the settings the form does not show: the bug filing fields and cross-project sources XTM uses, the board and transition choices, and the Confluence token. Things a sync fills in, such as the Jira user, are not copied; the first sync fetches them.

The stored token is reused only while the copy points at the same Jira server, meaning the same scheme, host and port. Change the URL to another server and a **New token** field appears with a note that the copy needs its own token, and TAM refuses to save without one. If the other server is a mirror where your account and token are the same, tick **Keep the current token for the new server** instead. The option is off until you tick it. The Confluence URL and its token work the same way.

Editing a profile follows the same rule. Point its Jira or Confluence URL at another server and the form asks for a new token, and Save stays off until you enter one or tick the keep option. **Test connection** does not send the stored token to the new server either. Moving to another path on the same server keeps the token.

The rest are optional:

- **Scope JQL** narrows what syncs, for example `labels = team-a`. Anything the
  clause excludes never reaches the cache.
- **Extra projects** lists other Jira project keys this profile also covers,
  separated by commas, for example `OPS, WEB`. A sync then reads all of them:
  issues, issue types, releases, components, boards and permissions are kept per
  project. Removing a key drops that project's cached issues, releases and
  components, but keeps your drafts and any change you have not committed.
- **Requirement issue type** is the Jira issue type TAM treats as a
  requirement. Blank means `Requirement`. Changing it makes the next sync pull
  everything again.
- **Issue detail freshness (minutes)** is how long a cached issue detail is
  used before TAM asks Jira for it again. Blank means 10 minutes. **0** keeps
  details cached until you press **Refresh**, which is what to set if you work
  with no connection.
- **Confluence Rituals** and **Reports root page** are for the
  [Rituals](#16-rituals) and [Reports](#14-reports) views, and can be added
  later.
- **Worklog space key** and **Worklog root page id** say where worklog pages go
  while Jira's worklog feature is off. Blank means the same place as the
  reports. See [Worklog](#8-worklog).

**Test connection** checks the URL and the token. **Create profile** saves it.

Profiles are shared with Xray Test Manager through one database, so a profile
made in either app appears in both. The Xray-only fields XTM shows are left
untouched when a profile is edited here.

## 3. Demo mode: try it without Jira

A profile whose **Jira base URL** is `demo` runs on generated data and contacts
no server. The profile name, project key and token can be anything. A yellow
**DEMO** chip sits beside the app name while that profile is active.

Demo mode is a safe place to learn the loop: syncing, editing, dragging cards,
committing, completing a sprint and publishing a report all work, on data
nobody minds you breaking.

## 4. The main window

| Part | What is in it |
| --- | --- |
| Top bar | The app name, the DEMO chip, the profile picker, **Manage**, the pending count, **Refresh**, **More** and **Sync**. **More** holds Full sync, the tours, Diagnostics, About and the theme. |
| Tab band | The thirteen views. |
| Navigation rail | An optional list of the same views down the left, toggled with **Ctrl+\\**. |
| Main area | The active view. |
| Status bar | Whether the local store is ready, the cached issue count, when the last sync finished, and sync progress while one runs. A failed sync takes the whole bar as a red ribbon. |

The native menu bar carries the same things:

| Menu | Items |
| --- | --- |
| **File** | Profiles…, Settings…, Sync (**Ctrl+R**), Full Sync (**Ctrl+Shift+R**), Quit (**Ctrl+Q**) |
| **View** | The thirteen views (**Ctrl+1** to **Ctrl+9** and **Ctrl+0** for ten of them; Releases, Components and Release timeline have no shortcut; ignored while a dialog is open), and Navigation Rail (**Ctrl+\\**) |
| **Help** | Diagnostics…, About |

The views, in menu order: Backlog, Assigned to me, Worklog, Epics, Boards, Sprints,
Releases, Components, Reports, Dashboards, Rituals, Dependencies, Release timeline.

A status bar reading `38 of 2,943 issues` means the scope JQL, or an issue type
TAM does not sync, keeps the rest of the project out of the cache.

## 5. The loop: edit, review, commit

Nothing you do in TAM reaches Jira on its own. Editing a field, dragging a
card, filling a sprint, drafting one, starting one, completing one, deleting
one, drafting or releasing a release: each writes to the local cache and
queues a pending change.

When there is uncommitted work, a **N pending** button appears in the top bar.

1. Press it to open **Pending changes (N)**. Rows are grouped by issue, and
   each shows the field, the value before and the value after. A drafted
   sprint, a moved card, a sprint waiting to be completed and a release
   waiting to be created, edited, released, archived or deleted each appear
   as rows of their own.
2. **Discard** on a row throws that one change away. Jira is not touched. A
   draft issue, sprint or board asks first, because discarding it loses
   everything typed into it.
3. **Discard all** reverts everything, after a confirmation.
4. **Commit (N)** sends what can be sent. The number counts the changes Commit will push, as the dialog title does.

![The Pending changes dialog over the board, holding one status move](images/getting-started-01-pending.png)

While Commit runs, a bar at the top of the dialog counts the changes sent so
far against the total and names the issue it is pushing.

A banner afterwards says what went, what failed and what was held back.
Commit again to retry the failures. When Jira answers that it is getting too
many requests, TAM waits as long as Jira asks and sends the change again, up
to three times and for half a minute at most, before it counts the change as
failed.

If creating a draft timed out, or the connection dropped before Jira answered,
Jira may have made the issue anyway. The next Commit searches for an issue you
reported since then with the same summary and type before it creates the draft
again. If it finds exactly one, it takes that issue as the draft's key. Edits
you made to the draft after the timeout are not applied to that issue, so check
it. If it finds two or more, it sends nothing and names them, so you can delete
the extra ones in Jira or discard the draft.

### When Jira has moved on

If somebody changed an issue in Jira after you edited it here, Commit holds
that issue back rather than overwriting their work, and shows a card with three
columns: **Base** is the value when you edited, **Mine** is your edit, and
**Remote** is Jira now. A Remote value that differs from Base reads "(changed)".

- **Override** pushes your value over theirs.
- **Keep remote** drops your edit, including a move of that card.

Changes to other issues in the same commit still go.

## 6. Backlog

The project's whole issue list: a filter bar, a grid in rank order, and a
detail panel for whatever is selected.

![The Backlog: filter bar, grid and pager](images/backlog-01-grid.png)

### Finding issues

- **Search** matches a summary, a key or a label, and waits for you to stop
  typing before it runs.
- **Type** is one dropdown, reading **All types** until you narrow it. Several
  types can be chosen at once. The list is one entry per issue type the project
  has, in Jira's order.
- **Status** narrows to one workflow status, and **Assignee** to one person.
  Both lists are read from this project's cached issues, so neither offers a
  value the grid has nothing for. **Unassigned** is its own choice.
- **Sprint** narrows to one sprint, or stays on **All sprints**.
- **Project** narrows to one project. It appears when the profile covers several.

Changing any filter returns to page one.

### The grid

Eight columns: **Key**, **Type**, **Summary**, **Status**, **Assignee**,
**Sprint**, **Pts** and **Time**. A header click sorts by that column: first
the way it reads best, then the other way, then back to the project's rank
order.

Subtasks stay under their parent rather than scattering through the list. The
filters decide each row on its own, so a subtask that does not match is not
drawn under a parent that does, and the parent of a matching subtask is drawn
so the subtask has something to sit under. The search box brings the whole
family instead, because finding a subtask usually means wanting to see where it
sits. The pager counts families rather than rows, so a page of 25 holds 25
parents and everything beneath them.

### Reading and editing an issue

Select a row and the detail panel opens on the right; its left edge drags to
resize. The head carries the key, type, status, sprint, parent, reporter and updated
date, with the time tracking figures and bar under them. Escape closes the
panel and puts focus back on the row you opened it from.

| Section | What it does |
| --- | --- |
| **Fields** | **Summary**, **Description**, **Priority**, **Labels**, **Story points**, **Assignee**, **Epic**, **Components** and **Fix versions** are editable. Everything else in the panel is read-only. |
| **Comments** | Lists the issue's comments, with a note saying how old the cached copy is. |
| **Links** | Lists the issue's links and adds one. A linked key opens that issue in the panel, or offers Jira when TAM has not synced it. **Check** confirms the key exists and shows its summary; **Add** queues the link. |
| **Covered by tests** | The Xray tests covering this issue, for a project that uses XTM alongside TAM. |
| **Work log** | What has been logged, and a form to log time, when the work started, and a comment. |
| **Done agreement** | The team's definition of done from the ritual pages, readable while the issue is. |
| **Activity** | The issue's history. |

Descriptions and comments are written in either Jira wiki markup or Markdown,
and TAM works out which as you type. The field has **Write** and **Preview**
tabs.

An issue that can hold subtasks has a button to draft one beneath it, named
after whatever your project calls a subtask. An issue created here and not yet
committed is marked **Draft**, and a field with an uncommitted edit carries a
pending mark.

**Components** and **Fix versions** list the project's components and releases
as the last sync found them; tick as many as apply. A released or archived
release stays on the issues that have it but can't be added to another. Setting
a fix version also needs Jira's **Resolve Issues** permission, and without it
the field is turned off with the reason. An issue from another project shows
both read-only.

To set a release or components on several issues at once, check their rows in
the Backlog. A bar appears with **Set release**, **Set components** and
**Clear**. Each action asks for the values and whether to add them to what each
issue has or replace it, and queues one pending change per issue. Issues from
another project are skipped and named on the bar.

The **Attachments** section lists the files Jira holds for the issue, with
size, author and date, and **Save** downloads one. **Attach files** picks one
file or several and queues each as a pending change; they are uploaded on
commit. TAM keeps the path of a picked file and not a copy, so the file has to
stay where it is until then. A file that has gone, or one Jira refuses, is
named in the commit result and stays pending while the others upload. Removing
an attachment already in Jira is done in Jira.

### Creating, importing, exporting

**+ New** opens the create dialog. **Type** and **Summary** are required;
Description, Priority, Labels, Components, Fix versions, Story points,
Assignee, Epic, Parent and Sprint are optional. TAM checks which fields your project requires and says so. The
issue appears in the grid with a temporary key and a **Draft** mark; Commit
creates it in Jira and the real key replaces the temporary one. When the
profile covers several projects, the dialog also asks which **Project** it
belongs to.

**Import** reads a CSV or XLSX file. Map the columns to TAM's fields and the
dialog dry-runs the mapping as you change it, saying how many rows are valid
and how many will be skipped. A row with an issue key updates that issue; a row
without one creates a new issue. A **Sprint** value on a row that updates an
existing issue is reported as unused, because moving an issue between sprints
is a board change rather than a field.

**Bulk add and presets.**

**Bulk add**, beside **+ New**, drafts many issues from one list of text. Each line is an issue. A line indented under another (a tab or two spaces) is a sub-task of the line above it. A leading `-` or `*` is ignored, and blank lines are skipped. Start a line with a type in brackets, such as `[bug] Fix the login crash`, to give that line its own type; the dialog's **Type** applies to lines without one. Sub-tasks go one level deep and take no type of their own.

```
Write the spec
  Outline
  Review with the team
[bug] Fix the login crash
```

![The Bulk add dialog with a list for Sprint 13 and the issues it makes](images/backlog-08-bulk-add.png)

Below the text the dialog says how many issues and sub-tasks the list makes, and lists each problem with its line number, for example `Line 2: unknown type "chore"`. **Create drafts** stays off until the list has no problems. **Project** (only when the profile covers several), **Type**, **Epic**, **Sprint**, **Priority** and **Labels** apply to the whole batch. The epic and sprint go on the issues; a sub-task follows its parent's sprint. Everything is saved as drafts in one step, so a failure leaves none of them behind, and Commit creates each issue before its sub-tasks. It needs the Create Issues permission, like **+ New**.

A preset is a name and the same text, kept for the profile and copied with it by **Start from: Copy of**. Pick one under **Presets** to load its text into the list, edit it, and **Save preset** to store it again under its name; saving under an existing name replaces that preset's text. **Delete preset** removes the one picked. Write `{sprint}` anywhere in the text and choose a sprint: the sprint's name takes its place in every line, so one preset such as `Plan {sprint}` with `Retro for {sprint}` under it drafts the same set for each sprint. With `{sprint}` in the text and no sprint chosen, the dialog reports the line.

**Export** writes the current filter to a workbook, not just the page on
screen, and says where it saved it.

## 7. Assigned to me

The Backlog grid narrowed to the issues assigned to you in Jira. The filter
bar, sort, pager, detail panel and editing all work the same way.

The line above the grid names the account it matched and counts what it found.

TAM learns your Jira username when it syncs or when you test the connection.
Before that it cannot narrow anything, so the view says so and offers **Sync**
and **Test connection** rather than listing the whole project. An issue synced
before TAM knew your username is matched on your display name instead, and a
note says so until the next sync.

There is no **+ New** or **Import** here: an issue you create is not assigned
to you until somebody assigns it. Both live in the Backlog.

## 8. Worklog

A week of your own logged time: your issues down the side, the days across the
top, and what you logged in each cell. Only your own entries are counted.

![The Worklog week: two issues, six pending entries and the day headers](images/worklog-01-week.png)

The first group of rows is the issues you logged time on in the week shown.
Under it are your other open issues, grouped by sprint. A group folds when you
press its name. A cell adds Jira's entries to the pending ones. A dot marks a
cell with a pending entry, and `×2` one that holds two.

Each workday header measures the day against the **Day target**, 8 hours by
default and kept per profile. It takes 0.5 to 24 hours and says so when
you leave a value outside that. A day that reached it reads `8h, complete`. A
past day that did not reads `2h 30m short` or `nothing logged`. Today and the
days ahead read as a running total, `2h of 8h`. Weekends have no target.

Press a cell to open its day: how it stands, and every entry you logged on it
in the order they started, with overlaps and unlogged stretches pointed out.
An empty cell opens with the form ready, and **Add entry** brings it up on a
cell that has time. In a narrow window the day takes the grid's place. Started
is filled in with the time the day's last entry ended, or 09:00. **Fill the
day** puts the missing time into the form. The entry is journalled and reaches
Jira on Commit.

A strip above the grid lists the workdays in the last 14 days that are under
the target. Days that do not fit are under a button at its end, such as
**+6 more**. Picking a day opens it, and **Log and go to next gap** logs the
entry and moves on to the next.

**Edit** in the day panel corrects a pending entry in place, its issue
included. On an entry Jira holds, **Edit** and **Delete** queue a change that
Commit sends and **Discard** takes back; deleting asks first. The day totals
and the strip follow the pending change. If the entry changed or went away in
Jira since you read it, Commit reports a conflict and writes nothing. These
need Edit Own Worklogs and Delete Own Worklogs.

### When Jira's worklog feature is off

When an administrator has turned the feature off and the profile has Confluence
set up, TAM keeps your entries on one Confluence page per year, named
`Worklog 2026 - ` and your Jira username. You log work the same way, and Commit
writes to the page. Entries already synced from Jira are copied there first.
The pages go to the **Worklog space key** and **Worklog root page id** of the
profile, or to the same place as the sprint reports when both are blank. An
entry already on the page cannot be edited or deleted from TAM, and TAM refuses
to write over a page someone changed in Confluence.

**Tally with Jira** is for when the feature comes back. It lists the entries on
your pages that Jira does not have, from the start of last year to today.
**Add to Jira** logs the listed entries under your name at once, without a
commit; **Cancel** sends nothing. Read the list first, since anyone who can edit
the page could have added one.

### The team's week

Tick **Team leader** and the view gets **My week** and **Team** tabs. **Team**
has a row per person assigned to a synced issue, with the hours they logged each
day, `0h` on a past workday with none, and their entries behind the arrow. The
hours come from each person's own worklog page, in the space your profile uses
for its worklog pages, so someone with no page there is listed without hours. See [Worklog](09-worklog.md)
for the details.

### What it leaves out

The grid shows only your own entries, and it does not know about holidays or
leave. An issue you logged on that TAM has not synced
is listed with its time but cannot be logged on from here.

## 9. Epics

Two tabs: the work under each epic, and the work filed under none. Each is
labelled with the number of issues on its side, for example
`Under epics 2,238` and `No epic 5,988`, and between them they account for
every issue in the cache that is not itself an epic. The labels count the
whole side, so they hold still while a filter narrows what the tab shows.

**Under epics** is the tree. An epic row carries its key, its summary and
its progress, for example `7 of 12 done, 21 of 34 pts`. The points half
appears only when the issues carry estimates. The line above the tree counts
the epics and the issues currently drawn.

**No epic** is a flat list, so it is the same grid, filter bar and pager the
Backlog uses. Every issue on it is reachable by paging, however many there
are. Giving an issue an epic moves it to the other tab on the next read.

**Search** matches across epics and children, **Type**, **Status** and
**Assignee** narrow the children the same way the Backlog's do, **Sprint**
narrows to one sprint, and **Show done** includes completed work, which is off
by default. An epic the filter leaves nothing under drops out of the tree
rather than sitting there empty. **Expand all** and **Collapse all** work on
everything listed.

Selecting any row opens the same detail panel the Backlog uses. Changing an
issue's **Epic** moves it in the tree as soon as the change is saved, and the
row flashes where it lands. **+ New epic** opens the create dialog with the
type fixed to epic.

## 10. Boards

Your Jira board: its columns, the cards in them, and the sprint ceremonies.

The bar above the board carries **Board**, **Filter** (a key, an assignee or a
type), **Sprint** on a scrum board, and **Swimlanes** (None, Assignee or
Epic). **Refresh** re-reads the board from Jira. Under it is the same
**Type**, **Status** and **Assignee** row the Backlog has, so narrowing the
board needs no guessing at a substring. It and the Filter box both have to
match, and neither takes a column or a lane off the board.

![A board with its columns, cards and limits](images/boards-01-view.png)

### Moving a card

Drag it to another column, to another place in the same column, or onto a
sprint. By keyboard:

| Key | What it does |
| --- | --- |
| Arrows | Move focus |
| **Ctrl** with an arrow | Move the focused card: left and right between columns, up and down within one |
| **Enter** | Open the card in the detail panel |
| **Space** | Select the card |
| **Shift** with an arrow | Extend the selection |
| **Context menu** or **Shift+F10** | The card's own menu: move to a column, to a sprint, or to the backlog |

When the board cannot make a move, it says so, and nothing moves while a
commit is running.

Selecting cards raises a bar with the count, a destination picker and
**Clear**. The selection follows what the board draws, so a card a filter or a
refresh removes leaves the selection with it.

### Column limits

Under each column name is its work-in-progress limit, for example
`4 of 6, from Jira` or `3, minimum 2, set in TAM`. A column over its limit, or
under its minimum, says so and is marked.

**from Jira** is the board's own configuration, which TAM prints and never
changes. **set in TAM** is a limit this team set here, for a column Jira does
not limit; press the limit to set or clear one. A column with neither reads
**No limit, set one**.

### Filling a board, and ceremonies

**Add issues** opens a picker: search by key, summary or assignee, then choose
whether they go into the board's backlog or one of its sprints. Issues already
on the board are left out.

**New board** drafts a board, which exists locally until Commit creates it.

On a scrum board the toolbar grows the ceremony that fits the sprint:

- **New sprint** drafts one, marked as a draft in the picker.
- **Start sprint** appears for a future sprint, with a name, a goal and dates
  suggested from the board's history.
- **Complete sprint** appears for an active one, listing the cards that are not
  in the last column and saying where they will go.

All three are queued. The unfinished list in the Complete dialog is a
preview built from the cache; Commit reads Jira again and moves whatever is
unfinished then. Where the board is not drawing every card, the dialog says how
many it cannot name. Completing a sprint with other changes pending asks you to
commit first.

## 11. Sprints

Where the board answers "where is this card", this view answers "what is in
this sprint, and what happens to it next".

Pick a **Board** and its sprints appear as a tree, with the issues in each
beneath and the board's unassigned work folded in. Each sprint takes two lines:
its name, state, dates and days left, then its goal and a bar of the work done
with the points done, points left and cards done beside it. A thin line on the
bar marks today, so a fill that reaches past it is ahead of the calendar. A
planned sprint says what it holds and draws no bar. A closed sprint whose cards
have not been read yet says so rather than drawing a bar at zero. **Show closed
sprints** brings closed sprints back.

![The Sprints view: a board's sprints with the work in each](images/sprints-01-view.png)

**Publish to Confluence**, **Export a spreadsheet** and **Export a deck** write
the sprints on screen, one section each: state, dates, goal, points and the
issues the filter keeps.

The **Type**, **Status** and **Assignee** row below the board picker narrows
the cards drawn under every sprint at once, which is how you read what one
person is carrying across a release. Every sprint stays listed whether or not
the filter left it anything, and each sprint's own figures go on describing the
sprint rather than this view of it. A checked card the filter hides leaves the
selection with it, so a move can never touch a card you cannot see.

Select issues with **Space** or the checkbox, extend with **Shift** and an
arrow, and a bar offers a destination: another sprint, or the backlog. An issue
the cache does not hold is skipped, and the bar says how many actually moved.

Each sprint's menu carries what its state allows: **New sprint**, **Edit
sprint…**, **Start sprint…**, **Complete sprint…** and **Delete sprint…**.
Everything is queued. A deletion says plainly that Commit deletes the sprint in
Jira, that Jira then moves its issues back to the backlog, and that the issues
themselves are not deleted; until you commit it can be discarded. Deleting a
**draft** touches nothing in Jira and returns its cards to where they came
from.

Where TAM cannot be sure of a sprint's size it says "at least" rather than
quoting a number that might be low.

## 12. Releases

A release is a Jira fix version of the profile's project. The view lists the
releases with their status, dates and progress, filtered by **Show** to
**Unreleased** (the default), **Released**, **Archived** or **All**. Progress
counts the synced issues that carry the release and how many are done, by
Jira's status category. Picking a row shows the release's issues in the usual
issue table and panel. The list scrolls on its own, so the issues keep their
room in a project with many releases. When the profile covers several projects,
a **Project** control narrows the list to one.

![The Releases view with v1.2 picked](images/releases-01-view.png)

**Publish to Confluence**, **Export a spreadsheet** and **Export a deck** write
the releases the filter shows, one section each: status, dates, progress and the
issues grouped by type.

**New release** drafts one: pickers offer it at once, and Commit creates it
before the issue changes that name it. **Edit** rewrites a draft, or queues an
edit of a release Jira holds. **More** holds **Archive** or **Unarchive** and
**Delete…**; a delete can move the release's issues to another release.

**Release…** lists the release's unfinished issues. Each is carried over to
another unreleased release (the next one by date to start with) or descoped,
which takes this release off the issue and changes nothing else. **Set all**
sets every row, and **New release** appears when no other release is open.
Commit sends those issue changes first and the release last. It holds the
release while any of them has not reached Jira, and asks Jira just before
releasing for unfinished issues the dialog never saw: they go to the **Set
all** release, or with **Descope** there the release waits and says which.

Every one of these needs Jira's **Administer Projects**; without it the buttons
are off and say why. A draft's edit and delete stay open. See
[Releases](11-releases.md) for the details.

## 13. Components

A component is one of the groups a Jira project files its issues under. The
view has Xray Test Manager's layout: a filtered, paged list of components
with their issue counts beside the picked one's description, lead and default
assignee, and the issues filed under it in the usual issue table and panel.
When the profile covers several projects, a **Project** control narrows the list
to one, and **New component** asks which project it belongs to.

**New component** drafts one with a name, description, lead and default
assignee; pickers offer it at once, and Commit creates it before the issue
changes that name it. **Edit** rewrites a draft, or queues an edit of a
component Jira holds. **Delete** can move the component's issues to another
one; a draft goes at once, and a component Jira holds is deleted on Commit,
after the issue changes.

Each of these needs Jira's **Administer Projects**; without it the buttons
are off and say why. A draft's edit and delete stay open. See
[Components](12-components.md) for the details.

## 14. Reports

What a sprint review starts with, rebuilt from Jira's own history rather than
read from a chart endpoint.

Pick a **Board** and a **Sprint**. A board defaults to its most recently closed
sprint, or to the active one when none has closed.

The summary names the sprint and gives the figures: committed, added, removed,
completed and carried over, with the completion rate. Under it is the method
line, which says how the numbers were counted:

> Done means the board's last column. TAM uses Jira history, so its totals can
> differ from Jira's own, and a removed card counts only once it comes back.

**Committed is a minimum**: a card added and removed before anyone looked
leaves no trace to count. Where Jira returned only part of a card's history,
the report names the cards and says those figures are not exact.

![A closed sprint's report, with its figures and burndowns](images/reports-01-sprint.png)

Four charts, each with its numbers written beside it: **burndown** over the
sprint's days in points, **burndown in hours** against logged and remaining
time, **sprint outcome** as bars, and **velocity** across recent closed
sprints. A velocity table lists those sprints with what each committed and
completed, and a column capacity table sits beside it. Scroll the report to
reach them.

A stored report opens instantly, including with Jira unreachable. **Sync** builds
each scrum board's current report, and a sprint no sync has built says so and
offers a rebuild. **Rebuild
from Jira** reconstructs it from the changelog, holds the profile's lock while
it runs, and can be cancelled.

The **People** tab shows the same sprint by person, with time bars opening to
the cards behind each row. A report stored before TAM counted people asks for a
rebuild rather than showing an empty panel.

A kanban board has no sprint to report on, so the view shows its columns
against their limits and the open work per assignee instead.

**Actions**, at the top right, takes the report off the screen in three ways, all
writing the same document:
**Publish to Confluence** (under the profile's reports root), **Export a
spreadsheet** and **Export a deck**. Exports go to the folder in **File →
Settings…**. None of them touches Jira.

## 15. Dashboards

A dashboard is one of your saved Jira filters, counted and kept.

Pick a filter from **Saved filter** and add it. The list is your starred
filters, grouped: the ones you wrote under **Your filters** and the rest under
**Shared with you**. An empty heading is not drawn. Starring a filter in Jira
is what puts it here, because Data Center has no way to list the filters you
own. A Jira that cannot say who you are gives one ungrouped list instead.

**Filter id** is the way in for a filter that list cannot offer, which is any
you have not starred: type the number out of the filter's Jira URL and press
**Add by id**, and Jira supplies the name and the search. An id that does not
resolve, or one your account cannot see, is reported beside the box and adds
nothing.

**Jira dashboard** lists the dashboards your account can see, and **Open in
Jira** opens the chosen one in your browser. TAM does nothing else with it. A Jira
dashboard is a page of gadgets and Data Center offers no way to read which
gadgets one holds, so TAM cannot turn it into panels here.

Each panel shows **Issues**, **Points**, **Estimated** and **Logged**,
rankings **By status**, **By type** and **By assignee**, and when it was last
counted. A panel that has never run says **Not counted yet**. A ranking draws
its top six rows and says how many more it left out.

![Two dashboards, each counting one saved filter](images/dashboards-01-view.png)

The figures are a snapshot from the last count, so a dashboard says the same
thing with Jira unreachable and the same thing again a week later. **Refresh**
re-runs that filter and restamps it; nothing refreshes on its own. **Remove**
takes the panel off the view and leaves the Jira filter alone. A failed read
of the saved dashboards shows the error and a **Retry** button, not the empty
list.

## 16. Rituals

The Confluence pages a team keeps around its ceremonies, per sprint. It needs
the **Confluence Rituals** settings on the profile; without them the view says
so and does nothing else.

Pick a **Board** and a **Sprint** and the documents appear: **Overview**, and
beneath it **Planning**, **Standup**, **Review** and **Retrospective**.
Alongside them is the **Done agreement**, the team's definition of done, kept
at board level with any additions this sprint made.

Each document in the sidebar carries its name, whether it is synced and when
it last was, so what Confluence has and what it does not is readable at a
glance. One TAM has created but never pushed says **Not synced yet**.
**Filter documents** narrows the list by name and nothing else: the page you
are reading stays open.

![The Rituals view: the sprint's pages and the editor](images/rituals-01-view.png)

The editor has headings, bullet and numbered lists, tables and links. A
Confluence macro the editor cannot safely change, such as a Jira issue list, is
shown as it renders and kept exactly as it is. On the Standup page, **Add
today's entry** adds a dated heading under the daily log, and refuses with a
message saying why when today already has one.

What you type is local. **Sync rituals** is the one control here that talks to
a server: it creates the pages a sprint lacks, sends your edits, brings back
what changed, and reports what it did. **Open in Confluence** opens the page in
your browser.

A page edited in both places is held as a conflict, with **Keep mine** and
**Take theirs**. A page deleted or moved in Confluence is marked **Gone from
Confluence**, with **Recreate on next Sync** and **Remove local copy**.

Every ritual page lives under a root page set in the profile. Changing the root
re-syncs straight afterwards.

## 17. Dependencies

A graph of how the project's issues wait on each other: each issue is a box and
each link an arrow from the issue that blocks to the one it holds up, laid out
left to right. The sync reads every issue's links, so the graph covers the whole
cached project. Issues sit in a box per project, and an issue TAM has not synced,
such as one in another project, has a dashed border and shows its status. The
graph starts on Jira's **Blocks** type; the sprint, status, assignee and link
type filters narrow it, keeping a link while either of its issues matches.
**Cross-project links only** keeps the links between two projects.

![The Dependencies view with PLAT-412 picked and its chain lit, including an issue in another project](images/dependencies-01-view.png)

Pressing an issue lights what it waits on and what waits on it, and opens the
issue panel. Dragging from one issue to another asks for the link's wording and
journals the link; a **Blocks** link that would close a loop asks first.
Pressing an arrow offers **Remove link** and **Change type to**. A link waiting
for Commit is drawn dashed and labelled **pending** or **removal pending**.

**Export chain** writes the picked issue and its chain to an Excel workbook, and
**Export all** writes every synced issue, linked or not, with every link of every
type, whatever the filters. Each workbook has an Issues sheet, a Links sheet and
a picture of the graph. See [Dependencies](10-dependencies.md) for the details.

## 18. Release timeline

The project's releases laid out by date, so a lead can see what shipped when
and what is coming. Each release is a box placed by its release date, as wide
as its start to release span when it has both dates. Releases that overlap in
time take the next lane down, and releases with no release date share a lane
at the bottom. An axis along the top labels months (quarters over a long
span), and a dashed line marks today. The second line of each box says where
the release stands:
**Released**, **Due** or **Overdue** (not released and past its date). A
released box is solid green, an overdue one solid red, and one not released
yet is dashed. A release you drafted in TAM wears a **Draft** badge.

![The Release timeline with v1.1 picked](images/timeline-01-view.png)

Under the graph the same releases are listed as a table, so the view works
from the keyboard and with a screen reader. Picking a release in either shows
what it implemented: its finished issues, one table per issue type with the
count in the heading, and how many of its issues are still open. The view
reads the local cache only, and a sync refreshes it. See
[Release timeline](13-release-timeline.md) for the details.

Choose **Release contents** in the header to see versions vertically, with
linked issues grouped and counted by Jira status. Open a version, then
open any status group to see its issue keys and summaries. **Export to Excel**
writes every release, status and issue to one sheet, whatever is open on screen.

![Release contents with v1.2 open and its issues grouped by Jira status](images/timeline-04-contents.png)

In **Timeline** mode, **Publish to Confluence**, **Export a spreadsheet** and
**Export a deck** write the timeline as a picture followed by one section per
release.

## 19. Syncing

**Sync** at the right of the top bar pulls what changed since the last sync in
one click. Also **File → Sync** or **Ctrl+R**. Views read what the last sync
stored and ask Jira nothing when you open them, and each one refreshes when a
sync finishes. Data no sync has stored yet says so and points at Sync.

**More → Full sync** fetches every issue again and drops the ones Jira no
longer returns. Also **Ctrl+Shift+R**. It asks before it starts, since it can
take a while on a large project. Use it after changing the scope JQL or the
requirement issue type, or when the cache looks wrong. If it fails partway,
the issues cached before it stay until a full sync finishes.

The status bar shows progress while a sync runs, then the issue count and when
it finished. A failed sync is reported there too.

**Refresh**, beside Sync, re-reads the view you are on and fetches issue
details again. It takes the same lock a sync does, so the two never run at
once, and neither does a report rebuild or a ritual sync.

A sync also asks Jira what your token may do in the project. An action you
lack the Jira permission for is disabled, and hovering it names the
permission. When any is missing, the views with gated actions also list the
missing permissions in a line of text at the top, so the reason is readable
without a mouse. The permissions are Manage Sprints for the sprint actions, Schedule Issues for ranking
and sprint moves, Create Issues for new issues and import, Edit Issues for
field edits, Transition Issues for column moves, Assign Issues for the
assignee, Link Issues, Work On Issues for logging work, Edit Own Worklogs and
Delete Own Worklogs for changing it, and Create Attachments. TAM disables only what Jira said no to, so before the first sync,
in demo mode, and for a card from another project, everything stays enabled
and Jira decides at commit. Sync again after an administrator changes your
permissions. Column limits and creating a board are not covered.

## 20. Settings and profile management

**File → Settings…** holds the **Report export folder**, where spreadsheets and
decks are written.

**More** in the top bar switches the theme between light, dark and the system
setting.
**Ctrl+\\** shows or hides the navigation rail. Both are remembered.

**Manage**, beside the profile picker, edits, copies, exports and deletes
profiles.
Deleting a profile also discards its pending changes; when it has any, the
confirmation says how many will be lost.
Switching profiles is blocked while a sync or a commit is running.

**More → Take the tour** walks through the view you are on; **Take the
first-run tour** walks through the whole loop.

## 21. Diagnostics and troubleshooting

**Help → Diagnostics** shows the database paths, the build and the recent log.
It is the first thing to collect when something misbehaves.

| Symptom | What to check |
| --- | --- |
| The window is blank on first launch | Install the Evergreen WebView2 runtime and restart. |
| "The local store could not be opened" | The path and error are on screen, with the log path. Another copy of TAM holding the same database is the usual cause. |
| The grid is empty after a sync | A **Scope JQL** on the profile may exclude everything. The status bar says how much of the project is cached. |
| Issue details look stale | **Refresh** re-reads them. **Issue detail freshness** on the profile controls how long they are reused. |
| A commit reports failures | The banner names them. Commit again to retry; a held-back issue is a conflict, resolved with **Override** or **Keep remote**. |
| Sync, Commit or Refresh is disabled | Another of them, a report rebuild or a ritual sync holds the profile's lock. |
| The Rituals view says it cannot sync | Add the Confluence settings to the profile. |

## 22. Glossary

| Term | What it means |
| --- | --- |
| **PAT** | Personal Access Token, how TAM authenticates to Jira DC. |
| **Pending change** | A local edit queued in TAM, not yet in Jira. |
| **Commit** | Push pending changes to Jira. |
| **Sync** | Pull the latest from Jira into the local cache. |
| **Draft** | An issue, sprint, board or release that exists only in TAM until Commit creates it. |
| **Release** | A Jira fix version of the profile's project. |
| **Descope** | Take the release being closed off an unfinished issue, and change nothing else about it. |
| **Carried over** | Work a sprint did not finish, counted in its report. |
| **Committed** (report) | What the sprint held when it started, counted as a minimum. |
| **Swimlane** | A horizontal split of a board, by assignee or by epic. |
| **WIP limit** | The most cards a column should hold, set in Jira or in TAM. |
| **Ritual page** | A Confluence page for a ceremony, kept per sprint. |
| **Demo profile** | A profile with Jira URL `demo`, running offline on generated data. |

---

*This guide is distributed with Task Activity Manager. Your field set and
issue types may differ by Jira configuration.*
