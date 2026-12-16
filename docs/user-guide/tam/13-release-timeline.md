# Release timeline

This view lays the project's releases (Jira fix versions) out by date, so you can see what shipped when and what is coming, and what each release implemented. It reads only the local cache: run a sync to bring in releases or issues changed in Jira. Nothing here changes anything; to create, edit or release a release, use the [Releases](11-releases.md) view.

![The Release timeline with v1.1 picked](images/timeline-01-view.png)

Until a sync has brought in the project's releases, the view says so and points at **Sync**.

![The Release timeline before the first sync](images/timeline-02-empty.png)

## The graph

Each release is a box placed by its release date, earliest on the left. A release with both a start date and a release date runs from its start date to its release date, so its edges sit on those dates; when the span is short, its name may run past the box. One with only a release date is a box centred on that date. A start date later than the release date is ignored. Releases whose boxes would overlap take the next lane down.

The axis along the top labels each month, starting with the month of the earliest date, and each label is centred on the first of its month. When the releases span more than about a year and a half, it labels quarters instead (**Q3 2026**). A dashed vertical line marks today, labelled **Today** at the bottom. The graph is only as tall as its lanes need, up to a limit, and scrolls or zooms past that.

The second line of each box says where the release stands:

| Line | Meaning | Outline |
|---|---|---|
| **Released 2026-08-15** | Released in Jira | Solid green |
| **Due 2026-10-01** | Not released, release date today or later | Dashed |
| **Overdue, due 2026-09-01** | Not released, release date already past | Solid red |
| **No release date** | No release date set | Dashed |

An archived release that was never released counts as not released, but it is never called overdue. A release you drafted in TAM and have not committed wears a **Draft** badge.

Releases with no release date share one lane at the bottom of the graph, below the dated ones.

Drag the background to pan, scroll or use **+** and **−** to zoom. The graph follows the dark theme too.

![The Release timeline in the dark theme](images/timeline-03-dark.png)

## The list

Under the graph the same releases are listed as a table, in the same order: by release date, then the undated ones. Each row shows the name, the status (**Released**, **Unreleased**, **Overdue**, **Archived** or **Draft**), the dates and how many of the release's synced issues are finished. The name is a button, so the list can be used from the keyboard and with a screen reader.

## What a release implemented

Pick a release on the graph or in the list. The section under the list shows:

- its finished issues, one table per issue type, largest group first, with the count in the heading, for example **Story (12)**
- how many of its issues are still open, next to the release name

An issue counts as finished when its status is in Jira's Done category, the same rule the Releases view's progress uses. Click an issue to open it in the issue panel. When the profile has a scope JQL, a line at the top says the counts can be short, since the scope keeps some issues out of the cache.

## Publish or export the timeline

In Timeline mode, the three buttons under the title publish a Confluence page, save a spreadsheet or save a deck. The first section holds the timeline as a picture; after it comes one section per release, with its status, dates, progress and issues grouped by type. TAM draws the picture and reads each release's issues when you press a button.

If the picture cannot be drawn, the output says so in its first section and still holds every release. The page goes under the profile's reports root, and a long release is split across several slides in the deck. Release contents mode keeps its own Export to Excel button.

## Release contents

Choose **Release contents** in the Release timeline header. The cards run
from the latest release date to the earliest, with undated releases at
the end. Each card shows the release date or state and the number of
linked issues in the local cache.

The latest dated release opens with its open status groups expanded.
Select a release header to show or hide its Jira status groups, then
select a status to show its issue keys and summaries. Each status shows
its issue count while collapsed. Select an issue to open the issue panel.
Choose **Timeline** to return to the date chart.

![Release contents with v1.2 open and its issues grouped by Jira status](images/timeline-04-contents.png)

### Export release contents

Choose **Export to Excel** in Release contents, then pick where to save the
workbook. The sheet uses the same release and Jira status order as the
chart. It includes the issues in collapsed groups and releases. Use the
outline controls at the left of the worksheet to hide or show the rows
under a release or status.

![The exported workbook in Excel, with the outline controls at the left](images/release-excel-workbook.png)
