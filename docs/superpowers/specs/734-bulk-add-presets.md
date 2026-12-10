# Bulk add and presets (#734)

Bulk add drafts many issues, sub-tasks included, from one list of text. A preset is a named copy of that text that a profile keeps. Both write drafts the way New issue does, so Commit sends them and the journal shows them. Nothing reaches Jira before Commit.

## Text format

One issue per line. A line indented under another (a tab, or two spaces) is a sub-task of the line above. `[type]` before the summary sets the line's type, matched without case against the project's type ids and names; a line without one takes the dialog's Type. A leading `-` or `*` is dropped and blank lines are skipped. Sub-tasks go one level deep. These are refused, each naming its line: an indented first line, nesting deeper than one level, a type on a sub-task, a sub-task under an epic, an unknown type, an empty summary, a summary over 255 characters.

The parser is `tam/frontend/src/lib/bulkIssues.ts`. It is the only copy of the grammar: the dialog parses, and the Go side validates the result it is sent. `{sprint}` is replaced by the chosen sprint's name before a line is read, and a line with `{sprint}` and no sprint chosen is an error.

## Saving

`CreateIssuesBulk(profileID, project, batch)`. A batch holds the shared epic, priority, labels, sprint, and items of `{type, summary, parent}`, where `parent` is the index of the item a sub-task belongs to, or -1. `internal/bulkissues` turns it into drafts and hands them to `issuerepo.CreateDrafts`, which inserts them in one transaction and already refuses an unknown type, an empty summary or a bad parent. The temporary keys are predicted from `NextDraftNumber`, as the importer does, so a sub-task's `ParentKey` names its parent's key before either exists. The project goes through `resolveProject` and Create Issues is checked once for it, before any write. The epic and sprint apply to top-level issues only: an epic has neither, and a sub-task follows its parent's sprint.

Commit already creates parents before sub-tasks (epics, then issues, then sub-tasks) and swaps a draft parent's key for the real one before the sub-task is sent; `committer/bulkissues_test.go` pins that for a batch.

## Presets

`profile_setting` key `task_presets`, a JSON array of `{name, text}`. That table is keyed by profile and swept by both `PurgeProfile` implementations, so the store schema contract needs no new table, and the key is in the list Copy profile (#698) carries over. `internal/presets` lists, saves and deletes. A name is at most 80 characters and unique per profile without regard to case; saving under an existing name replaces its text. Text is non-empty and at most 20 000 characters, and a profile holds at most 100 presets. A stored value that cannot be parsed lists as none.

Bindings: `ListTaskPresets`, `SaveTaskPreset`, `DeleteTaskPreset`.

## Dialog

Bulk add sits beside + New in the Backlog and is disabled under the same Create Issues check. Applying a preset is not a separate dialog: picking a preset in the Bulk add dialog loads its text, and choosing a sprint expands `{sprint}` in the preview and the saved drafts. Project shows only when the profile covers more than one project.

## Not in this change

Renaming a preset without saving a copy, nesting beyond one level, and fields per line beyond type (assignee, points, description).
