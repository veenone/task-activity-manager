# Release contents Excel export (#723)

`ReleaseTimelineView` offers `ReleaseContentsExport` in contents mode.
On export, the component reads every release's issues through
`versionIssuesOptions`. The requests use the chart's existing query keys
and cached TAM data. The chart and export share the release ordering,
date and state labels, and Jira status grouping in `releaseContents.ts`.

`ExportReleaseContents` accepts the ordered release sections and hands
them to `releaseexport.Workbook`. The writer validates the sections,
writes text and numeric counts to a single sheet, and adds nested row
outlines. The existing save dialog writes the workbook to the path the
user chooses and returns an empty path on cancellation.
