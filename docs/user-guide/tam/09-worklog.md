# Worklog

A week of your own logged time. Your issues run down the side, the days run across the top, and each cell holds what you logged on that issue on that day. The Log work form opens beside the grid, so a day can be filled without opening each issue in turn.

The grid shows only your own time. Entries other people logged on the same issues are left out. A team leader can read the whole team's week in a [tab of its own](#the-team-tab).

The view reads no Jira data when it opens. **Sync** in the topbar stores your entries for this week and the two weeks before it, and a commit that sends a worklog reads them again. An entry you log, edit or delete here shows at once, before any sync. A week further back says **These days are not synced yet**.

![The Worklog week: two issues, six pending entries and the day headers](images/worklog-01-week.png)

## The grid

**Rows.** The first group, **Logged in these days**, is every issue you logged time on in the week shown, also one that is finished or belongs to someone else. Under it are the other issues assigned to you that are not done, grouped by sprint, with **No sprint** last. Press a group's name to fold it. An issue moves to the first group once it has time in the week. The filter box narrows the rows by key or summary. If the filter hides every row, the grid says **No issues match the current filter.**

**Cells.** A cell shows the time you logged, adding Jira's entries to the ones still pending. A dot marks a cell with a pending entry, and `×2` a cell that holds two. An empty cell shows `+` when you point at it or reach it with the keyboard.

**Day headers.** Each workday has a bar and a line of text measuring the day against the day target:

| Text | Meaning |
|---|---|
| `8h, complete` | The day reached the target. |
| `2h 30m short` | The day is over and came in under the target. |
| `nothing logged` | The day is over and has no entries. |
| `2h of 8h` | Today or a day ahead. It is not counted as short yet. |

Saturday and Sunday have no target. They are narrow, and widen to show a total when something was logged.

**Day target.** The number of hours you mean to log on a workday, 8 by default. It is kept per profile. It takes 0.5 to 24 hours; a value outside that is refused with a line saying so, and the target stays what it was. The week total in the filter bar is measured against five times this.

**Moving around.** The arrows either side of the dates step a week at a time, and **This week** comes back to today. With a cell focused, the arrow keys move between cells and Enter opens the day. Tab reaches the grid once, on the cell you were last on. Escape closes the day and returns to the cell. Changing the week closes it too.

## Logging work

Press a cell. The panel on the right opens on that day and shows:

- How the day stands against the target.
- Every entry you logged that day, on any issue, in the order they started. The entries of the issue you pressed are outlined. Each can be corrected here; see [Changing an entry](#changing-an-entry).
- The form that adds an entry: issue, time spent, started, comment.

An empty cell opens with the form ready. A cell that has time on it opens on the entries, and **Add entry** brings up the form.

![The day panel open on Monday, listing both entries logged that day](images/worklog-02-day.png)

A stretch between two entries with nothing logged is written between them. An entry that started while another was still running says **Overlaps** and the other issue's key. Overlapping entries are allowed, and both count towards the day.

In a window 1100 pixels wide or less the panel takes the grid's place. Close it to go back to the week.

**Started** is filled in for you. It is the time the day's last entry ended, or 09:00 on a day with no entries, and it can be changed.

![The Add entry form, with Started set to the end of the last entry](images/worklog-03-log-work.png)

The buttons under **Time spent** fill the field in one press. **Fill the day** puts in exactly what the day is missing.

**Log work** journals the entry. Like every other change in TAM it reaches Jira when you [commit](00-getting-started.md).

The **Issue** list in the form changes which issue the entry goes on and keeps what you have typed. Pressing another cell starts an empty form.

## Changing an entry

Every entry in the day panel has **Edit**. For an entry that is still pending, you can change its issue, time, start and comment, and it stays one pending change. **Discard** drops it.

An entry Jira already holds has **Edit** and **Delete**. Editing changes its time, start and comment; Jira cannot move an entry to another issue. Deleting asks first and names the entry. Both are pending changes: the day totals and **Days to fill** count them straight away, **Discard** takes them back, and they reach Jira when you commit. An entry waiting to be deleted says **To be deleted on Commit**.

![The day panel, with Edit and Delete on an entry and one waiting to be deleted](images/worklog-04-entries.png)

![Editing an entry's time and comment](images/worklog-05-edit.png)

Before sending a change, Commit reads the entry again. If its time, start or comment changed in Jira since you read it, or the entry is gone, nothing is written and the commit reports a conflict. Discard the change, then make it again on the entry as it now stands.

**Edit** and **Delete** need the Jira permissions Edit Own Worklogs and Delete Own Worklogs. Without one, its button is disabled and says why.

## Days to fill

When a workday in the last 14 days is under the target, a strip above the grid lists it, newest first. The days that do not fit the window are under a button at the end of the strip, such as **+6 more**. When the day you have open is one of those, the button names it. Picking a day moves the grid to that week and opens the panel on it, keeping the issue you were logging on.

**Log and go to next gap** logs the entry and moves the panel to the next day in the strip, so several days can be filled in a row.

## When Jira's worklog feature is off

A Jira administrator can turn the worklog feature off, and Jira then refuses to read or log time. TAM notices on the next sync. What happens next depends on the profile:

- **With Confluence set up**, TAM keeps your entries on a Confluence page instead. You log work the same way, and Commit writes the entry to the page rather than to Jira.
- **Without it**, the view says your administrator has turned worklogs off, and nothing can be logged.

There is one page per year, named `Worklog 2026 - ` and your Jira username. It holds a table with the date, issue, summary, time and comment of each entry. **Worklog space key** and **Worklog root page id** in the profile form say where the pages go. With both blank they go where the sprint reports go: the reports space, under the reports root. With only a space they go to the top of that space.

Entries TAM had already synced from Jira are copied to the page before the sync replaces them, so this week and the two before it are not lost. Older entries stay in Jira only.

Three things work differently while entries are on the page:

- An entry already on the page cannot be edited or deleted from TAM.
- Don't edit the page by hand. TAM refuses to write over a page someone changed in Confluence, and the commit says so.
- Anyone who can open the page can read your entries, including the comments.

## The Team tab

Tick **Team leader** in the filter bar and the view gets two tabs, **My week** and **Team**. The setting is kept per profile. TAM does not check whether you lead the team; Confluence decides which pages you can read.

**Team** has a row for each person assigned to a synced issue, with the hours they logged on each day and their total for the week. A past workday with nothing logged shows `0h`. Press the arrow beside a name to list that person's entries by day.

The hours come from each person's own worklog page in Confluence, so the tab needs Confluence set up and covers only people whose TAM keeps such a page. Someone without one is listed with **No readable worklog page was found for this member.** Nothing in this tab can be changed.

The tab looks for the pages in the space your own profile uses: its **Worklog space key**, or the reports space when that is blank. Members who keep their pages in another space show up without hours, so a team should use the same space.

## Tally with Jira

When Jira's worklog feature comes back, the entries logged while it was off are on the [Confluence page](#when-jiras-worklog-feature-is-off) only. **Tally with Jira** in the filter bar adds them to Jira.

It compares your pages with Jira from the start of last year to today and lists the entries Jira does not have, with the issue, day, time and comment of each. Read the list: they are logged under your name, and anyone who can edit the page could have added one. **Add to Jira** sends the listed entries at once, without waiting for a commit. **Cancel** sends nothing. The pages are not changed.

The result gives both totals and names each entry Jira refused. An entry that changed on the page after you saw the list is left out; tally again to see it. Sync afterwards to see the added entries in the week.

An entry whose time or start you change in Jira after a tally no longer matches the page, and the next tally lists it again.

## What it does not do

- It does not edit or delete other people's entries.
- It does not know about public holidays or leave. A day off shows as short until 14 days have passed.
- An issue you logged on that TAM has not synced, such as one in another project, is listed with its time but cannot be logged on from here.

## If the view cannot load

TAM learns your Jira username when it syncs or when you test the connection, and a sync reads your entries only once it knows it. Until then every week says **These days are not synced yet**. Sync once.
