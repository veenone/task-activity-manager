# Exporting a view as a document (#702)

The sprint report already leaves the app as a Confluence page, a spreadsheet and a deck, all rendered from one `reportout.Document`. Releases and Sprints need the same, and the Release timeline (#692) after them, so the three bindings that were tied to a sprint are now generic.

## Decisions

- `ExportReportXLSX(kind, doc)`, `ExportReportPPTX(kind, doc)` and `PublishReportDocument(profileID, doc)` in `tam/app_reportdoc.go`. `kind` is looked up in `reportKinds`; an unknown kind is refused before the save dialog opens, so the string never reaches a file name.
- The sprint bindings stay and delegate. Publishing differs only in where the page hangs (under the sprint's own page), so `publishDocument` takes that as a function.
- The frontend builds all wording (`lib/releasesDocument.ts`, `lib/sprintsDocument.ts`). Go renders and words nothing.
- `DocumentOutputs` is the button row and status ribbon extracted from `ReportOutputs`; `ViewOutputs` binds it to a view's kind.
- A release's issues are fetched when a button is pressed, with the cache the view already uses.
- Long tables split across slides through `reportout`'s existing fitting (#690 covers measuring wrapped rows).

## Not done

The Release timeline image and sections are #692. `releaseSections` is exported for it.

## Release timeline (#692)

`timelineDocument` puts the timeline picture in a first section and reuses `releaseSections` for the rest. The picture comes from `graphImage`, the same off-screen G6 render the dependency export uses. If it cannot be drawn, the document says so in that section and still carries every release.
