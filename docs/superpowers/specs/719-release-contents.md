# Release contents (#719)

`ReleaseTimelineView` switches between the date chart and
`ReleaseContentsView`. Both start with `useVersionSummaries`. Opening a
release card calls `useVersionIssues` with its version ID. The query
shares the release cache and sync invalidation with the timeline. The
card groups those rows by Jira status name and uses the category to
decide which groups start open. Selecting an issue passes its version ID
and key to the timeline shell, which opens `IssueDetailPanel` from the
same cached query after checking for unsaved edits.

The cards are HTML. `ResizeObserver` measures their positions whenever
they change size. The resulting coordinates feed the shared `G6Canvas`,
whose fixed viewport keeps the markers aligned with the cards while the
pane scrolls. The controls and issue buttons stay in the document's
reading and tab order.
