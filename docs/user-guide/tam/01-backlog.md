# Backlog

The Backlog is the project's whole issue list: a filter bar, a grid in rank order, and a detail panel for whatever is selected. It is where issues are created, edited, imported and exported.

![The Backlog: filter bar, grid and pager](images/backlog-01-grid.png)

## Find issues

The filter bar sits above the grid, and every control in it narrows the same query.

- **Search** matches a summary, a key or a label. It waits for you to stop typing before it runs.
- **Type** is one dropdown, reading **All types** until you narrow it. Several types can be chosen at once, so "stories and bugs" is one filter rather than two passes. The list is one entry per issue type the project has, in Jira's order; types TAM models have short labels, and a type it does not know is listed under the project's own name for it.
- **Status** narrows to one workflow status. The list is the statuses this project's cached issues actually carry, so it never offers one the grid has nothing for.
- **Assignee** narrows to one person, read from the cache the same way. **Unassigned** is its own choice, for the work nobody has picked up.
- **Sprint** narrows to one sprint, or stays on **All sprints**.
- **Project** appears only when the profile covers more than one Jira project (see **Extra projects** in [Getting started](00-getting-started.md)). It narrows to one of them, or stays on **All projects**. The Epics, Boards and Sprints views have the same control.

Changing any of them goes back to page one, so a filter never lands you on a page that no longer exists.

### The grid

Eight columns: **Key**, **Type**, **Summary**, **Status**, **Assignee**, **Sprint**, **Pts** and **Time**. Click a header to sort by it. The first click sorts the way that column reads best, ascending for text and largest-first for a number, the second click reverses it, and the third returns to the project's rank order.

Subtasks stay under their parent rather than scattering through the list, and the toggle on a parent collapses them. The filters decide each row on its own, so a subtask that does not match is not drawn under a parent that does. The one row you see without it matching is the parent of a matching subtask, which is drawn so the subtask has something to sit under. The search box works the other way and brings the whole family, because finding a subtask usually means wanting to see where it sits.

### Paging

The pager under the grid carries the page size (25, 50, 100 or 250 groups), first, previous, next and last, and a page box you can type into. A parent and its subtasks count as one group, so a page of 25 holds 25 families rather than 25 rows.

The search, filters, sort, page and open issue stay put while you visit other views, and come back as you left them. A profile switch clears them. The page size is a reading preference and survives the switch.

## Read and edit an issue

Click a row and the detail panel opens on the right. Drag its left edge to resize it. The panel stays on that issue when a sort or a page step moves its row off the grid. Escape closes it, and focus goes back to the row you opened it from.

![The detail panel open beside the grid](images/backlog-02-detail.png)

The top of the panel carries the key, the type, the status, the sprint, the parent when there is one, the reporter and the updated date, with the time tracking figures under them: estimated, logged and remaining, with a bar. An issue Jira does not track time on says so rather than showing zeros. Click the parent's key to open the parent in the panel.

Below that are sections you can open and close:

- **Fields** is where editing happens. **Summary**, **Description**, **Priority**, **Labels**, **Story points**, **Assignee**, **Epic**, **Components** and **Fix versions** are editable; the rest of the panel is read-only. An edit is saved to the cache as you make it and queued for commit, which the panel says in as many words. Until you press **Save edit**, a changed field lives only in the panel, so opening another issue, closing the panel, switching view or switching profile asks before throwing it away.
- **Comments** lists the issue's comments, with a note saying how old the cached copy is. They are read-only here; add one in Jira.
- **Links** lists the issue's links and adds one. Click a linked key to open that issue in the panel; a key TAM has not synced says so and offers to open it in Jira. **Check** confirms the key you typed exists and shows its summary, and **Add** queues the link for the next commit.
- **Covered by tests** lists the Xray tests that cover this issue, for a project that uses XTM alongside TAM.
- **Work log** lists what has been logged and adds an entry: time spent, when the work started, and a comment. Started opens on the current date and time; change it to log work done earlier, such as yesterday.
- **Done agreement** shows the team's definition of done from the [Rituals](08-rituals.md) pages, so it is readable while the issue is.
- **Activity** is the issue's history.

Descriptions and comments are written in either Jira wiki markup or Markdown, and TAM works out which as you type. The field has a **Write** and a **Preview** tab.

An issue that can hold subtasks has a button under its fields to draft one beneath it, named after whatever your project calls a subtask.

An issue created here and not yet committed is marked **Draft**, and a field with an uncommitted edit carries a pending mark.

### Components and fix versions

**Components** and **Fix versions** each open a list of the project's components or releases, as the last sync found them. Tick as many as apply. A release that has been released or archived stays ticked on the issues that have it, but it can't be ticked on another one. Jira only lets you set a fix version if you also hold the **Resolve Issues** permission, so without it the field is turned off and the panel says why. An issue from another project shows both fields read-only, because the list belongs to your profile's project.

![Fix versions open in the detail panel, with v1.0 and v1.1 greyed out](images/backlog-03-fix-versions.png)

The Pending changes dialog shows the names of the components and releases you set.

### Attachments

The **Attachments** section, above Work log, lists the files Jira holds for the issue with each one's size, who attached it and when. **Save** downloads a file to a place you choose.

**Attach files** opens the file picker; pick one file or several. Each is queued as a pending change and shown as pending in the list, where it can be discarded. The files are uploaded when you commit.

![The Attachments section open in the detail panel, with Attach files](images/backlog-07-attachments.png)

TAM remembers where a picked file is and does not copy it, so the file has to stay at that path until the commit. If it has been moved or deleted by then, the commit says so for that file and uploads the rest; put the file back and commit again, or discard the change.

Jira decides what it accepts. A file over the instance's size limit, or an upload to an issue you may not attach to, comes back from the commit with Jira's own reason and stays pending.

Removing an attachment that is already in Jira is done in Jira.

## Create an issue

**+ New** opens the dialog. **Type** and **Summary** are required; **Description**, **Priority**, **Labels** (a comma list), **Components**, **Fix versions**, **Story points**, **Assignee**, **Epic**, **Parent** and **Sprint** are optional. TAM checks which fields your Jira project requires and says so while the dialog is open. If your project requires components, the dialog won't create the draft until you pick one.

![The New task dialog with the Components list open](images/backlog-06-new-issue-catalog.png)

When the profile covers several projects, the dialog also asks **Project**, which decides the types, required fields, components and fix versions it offers. A sub-task goes in its parent's project.

The new issue appears in the grid straight away, marked **Draft**, with a temporary key. Commit creates it in Jira and the real key replaces the temporary one.

## Set a release or components on several issues

Each Backlog row has a checkbox in its key cell. Check rows and a bar appears above the grid with the count, **Set release**, **Set components** and **Clear**. The checks stay as you page and filter.

![Three rows checked and the bar above the grid](images/backlog-04-selection-bar.png)

**Set release** and **Set components** each open a dialog. Pick the values, then choose **Add to what each issue has** (the default) or **Replace what each issue has**, and press **Set on N issues**. Each issue gets its own pending change, so you can discard one without the others. An issue that already has what you picked gets no change. Issues from another project are skipped, and the bar names them.

![The Set release dialog with its release list open](images/backlog-05-set-release.png)

## Import from a spreadsheet

**Import** reads a CSV or XLSX file. Map the file's columns to TAM's fields and the dialog dry-runs the mapping as you change it, saying how many rows are valid and how many will be skipped.

A row with an issue key updates that issue; a row without one creates a new issue. Both arrive as pending work, so nothing reaches Jira until you commit. A **Sprint** value on a row that updates an existing issue is reported as unused, because moving an issue between sprints is a board change rather than a field.

## Bulk add and presets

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

## Export what you filtered

**Export** writes the current filter to a workbook, not just the page on screen. Narrow the list first and the file holds exactly that list. The path it wrote to appears under the filter bar.
