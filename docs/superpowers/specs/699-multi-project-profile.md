# One TAM profile, several Jira projects (#699)

A profile has one `project_key` in the shared `profiles` table, which XTM and PIE also read. TAM adds a list of extra project keys on top of it. The shared table does not change.

## What is keyed by project today

| Data | Keyed by project today | Change |
|---|---|---|
| Sync query | one key, `project = "X"` | `project in (...)` when there are extras; one key builds the same JQL as before |
| Issue rows | `issue.project` | none |
| Versions, components | `project` column, but a sync deleted every synced row of the profile | a sync replaces only its own project's rows |
| Permissions | one entry per project in the `jira_permissions` setting | none |
| Issue types | one list per profile (`project_types`) | one list per project (`project_types:KEY`) |
| Project total | one number per profile (`project_total`) | a map per project (`project_totals`); the status bar shows the sum |
| Boards | no project on the row | a `board.project` column (migration 30) holding the project whose board list returned it |
| Issue drafts | row carries `project`, the committer created every draft in the profile key | the draft carries its project, the committer creates it there |

## Where the extras live

`profile_setting` key `extra_projects`, a JSON array, in TAM's own store. That table is already keyed by profile and swept by both `PurgeProfile` implementations, so the store schema contract needs no new name. `core/profile` and the shared `profiles` table are untouched, so XTM and PIE see the same profile they always did. A profile with no extras stores nothing.

Keys are upper-cased, trimmed, deduplicated, and the main key is dropped from the list. A key must match `[A-Za-z][A-Za-z0-9_]*`, so nothing that could alter the JQL reaches it.

## Removing an extra project

`PurgeProject` deletes the project's synced issues (and their links), versions, components, boards, edit screens, permissions, issue types and total. Rows with a pending change, and every draft, stay: they are the user's unsaved work. Changing the main key or the URL still purges the whole profile, as before, and keeps the extras.

## Sync

The engine takes the extras through `Engine.ExtraProjects`, the way it takes `AllProjectBoards`. Issue types, permissions, catalog and the project total run once per project. The issue search is one query for all projects. Boards are read per project and a board is kept when its location is any of the profile's projects.

## Writes

A bound call that takes a project (`CreateIssue` through `IssueDraft.Project`, `CreateVersion`, `CreateComponent`, `ListProjectTypes`, `GetCreateFields`) treats blank as the profile's own project and refuses a key that is not one of the profile's (`App.resolveProject`). A write to a release or component already cached is gated on the project that row belongs to, so Administer Projects is checked where the release lives. `SetIssuesCatalog` takes the project from the chosen ids and refuses ids of two projects in one call. Sprint reads go across every project of the profile.

## Release split

The work lands as two pull requests. The first holds storage, sync, purge, the bindings and a demo second project, and keeps the frontend compiling by passing the profile's own project. The second holds the form, the project filters and the project prompts, and the user guide.

## Frontend

The profile form takes the extra keys as a comma-separated field. Lists of issues, releases and components get a project filter shown when the profile has more than one project. New issue, New release and New component ask which project when there is more than one.
