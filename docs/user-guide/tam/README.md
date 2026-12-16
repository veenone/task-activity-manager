# TAM user guide

Task Activity Manager (TAM) is a desktop app for planning and tracking work in Jira Data Center: the backlog, epics, boards, sprints, the numbers a sprint review needs, and the Confluence pages a team keeps around its ceremonies. It syncs a project into a local cache, so the grid and the board are instant, and your edits stay on this machine until you commit them.

It shares its connection profiles with Xray Test Manager, so a project set up in one is already set up in the other.

There is one guide for each entry in the **View** menu. Start with Getting started if you have not connected a profile yet.

| Guide | What it covers |
|---|---|
| [Getting started](00-getting-started.md) | Profiles, demo mode, syncing, the local-first loop, committing, conflicts, settings |
| [Backlog](01-backlog.md) | The issue grid, filters, the detail panel, creating issues one at a time or in bulk, importing, exporting |
| [Assigned to me](02-assigned.md) | The same grid, narrowed to your own issues |
| [Worklog](09-worklog.md) | A week of your own logged time, filling the days that came up short, the team's week, and worklogs kept in Confluence |
| [Epics](03-epics.md) | The epic to story to task tree, and what hangs off an epic |
| [Boards](04-boards.md) | Columns, cards, moving work, swimlanes, column limits, sprint ceremonies |
| [Sprints](05-sprints.md) | Every sprint a board has, what is in each, and creating, starting and completing them |
| [Releases](11-releases.md) | The project's fix versions, their progress and issues, and creating, releasing, archiving and deleting them |
| [Components](12-components.md) | The project's components, their lead and issues, and creating, editing and deleting them |
| [Reports](06-reports.md) | Sprint figures, charts, velocity, people, and publishing to Confluence |
| [Dashboards](07-dashboards.md) | Saved Jira filters, counted and kept so they read offline |
| [Rituals](08-rituals.md) | Sprint ritual pages in Confluence, and the done agreement |
| [Dependencies](10-dependencies.md) | How issues block each other as a graph, and adding, removing and retyping links |
| [Release timeline](13-release-timeline.md) | The project's releases by date, what each one holds, and exporting both |

## Switching views

Each view has a tab in the band under the top bar. The **View** menu lists the same thirteen. Ten have the shortcuts Ctrl+1 to Ctrl+9 and Ctrl+0; Releases, Components and Release timeline came after the numbers ran out and have none:

| Shortcut | View | Shortcut | View |
|---|---|---|---|
| Ctrl+1 | Backlog | Ctrl+6 | Sprints |
| Ctrl+2 | Assigned to me | Ctrl+7 | Reports |
| Ctrl+3 | Worklog | Ctrl+8 | Dashboards |
| Ctrl+4 | Epics | Ctrl+9 | Rituals |
| Ctrl+5 | Boards | Ctrl+0 | Dependencies |

The shortcuts do nothing while a dialog is open.

**Ctrl+\\** shows or hides the navigation rail down the left side, which lists the same views. The rail is off by default and its state is remembered.

## Nothing reaches Jira until you commit

TAM writes nothing to Jira until you press Commit. Editing a field, dragging a card, filling a sprint, starting one, completing one, releasing a release, even deleting one: each is written to the local cache and queued as a pending change. The count sits in the top bar, and the dialog behind it is where changes are reviewed, discarded and sent.

Everything else in these guides assumes that loop. [Getting started](00-getting-started.md) walks through it.

## One document instead of fourteen

[USER_GUIDE.md](USER_GUIDE.md) is the same material as one numbered document, which is what the PDF is built from. The pages here are the ones to read on screen and the ones to edit; the single file carries the same content for distribution.

## About the figures

The screenshots come from a demo profile, so the keys start with `PLAT-`, or `DEMO-` in older figures, and the data is generated. See [Try TAM without Jira](00-getting-started.md#try-tam-without-jira) for how to get the same window.
