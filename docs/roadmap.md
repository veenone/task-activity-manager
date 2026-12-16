# Roadmap

What each app's next version is planned to carry. This page is rolled forward
every time a version ships: the items that went out move to the app's
CHANGELOG, the heading moves to the next version, and what did not make it
stays listed. The roadmap gate (`frontend/core/src/instruction-gate.roadmap.test.ts`)
fails while a heading still names a version that is already released.

The state column says where each item stood when this page was last updated.
GitHub is the live record; follow the issue for anything newer. Each version
below is also a GitHub milestone of the same name. An issue holds one
milestone, so the shared work sits in the TAM milestone and the other two name
it in their descriptions.

Released last: XTM 1.12.0, TAM 1.2.0 and PIE 0.2.0, all on 2026-12-06.

## Shared by all three apps

| Feature | Issue | PR | State |
|---|---|---|---|
| Start a new profile as a copy of an existing one, reusing the token only on the same Jira host | #698 | #713 | Merged |
| Ask for a new token when a profile moves to another Jira or Confluence host, with an opt-in to keep the current one | #714 | #739, #740 | Merged |

## XTM 1.13.0

| Feature | Issue | PR | State |
|---|---|---|---|
| Test case review sessions | #697 | #710 | Merged |
| A Test Execution holds other Test Executions, linked in Jira, with child runs shown flattened | #688 | #696 | Merged |
| G6 traceability view (layered requirement, test, execution, parent execution) replaces the Sankey | #711 | #737 | Merged |
| Dashboard rebuilt on AntV G2 with a layout grouped by progress, quality and coverage | #705 | #735 | Merged |
| Parameterized tests: datasets and iterations, carried on from the phases already shipped | #267 | | In progress |
| Zephyr Essential as a third backend, carried on from the partial support in 1.12.0 | #371 | | In progress |
| Migrate an Xray project into Zephyr Essential across two instances | #378 | | Not started |
| Copy a profile; new token on a host change | #698, #714 | #713, #739, #740 | See shared |

## TAM 1.3.0

| Feature | Issue | PR | State |
|---|---|---|---|
| Deck export measures wrapped rows before splitting a table across slides | #690 | #693 | Merged |
| Views read the cache on open and refresh after Sync instead of asking Jira | #689 | #695 | Merged |
| Release timeline: releases in date order, drawn with G6, with what each implemented grouped by issue type | #691 | #694 | Merged |
| Export the Release timeline to Confluence, Excel and a deck | #692 | #732 | Merged |
| Releases view stays readable with many releases; the release list scrolls | #701 | #727 | Merged |
| Export the Releases and Sprints views to Confluence, Excel and a deck | #702 | #729 | Merged |
| Sprints view redesigned for reading a sprint at a glance | #704 | #708 | Merged |
| Report charts drawn with AntV G2 | #703 | #712 | Merged |
| Dependencies graph grouped by project, with cross-project links and their status | #700 | #709 | Merged |
| One profile covers several Jira projects | #699 | #728, #733 | Merged |
| Create issues in bulk, with sub-tasks and presets | #734 | #736 | Merged |
| Release contents by Jira status, with an Excel export | #719, #723 | #722, #724 | Merged |
| Worklogs kept on Confluence while Jira's worklog feature is off, the team's week, and the tally back to Jira | #745, #747, #773 | #746, #748, #774 | Merged |
| Copy a profile; new token on a host change | #698, #714 | #713, #739, #740 | See shared |

## PIE 0.3.0

| Feature | Issue | PR | State |
|---|---|---|---|
| Copy a profile; new token on a host change | #698, #714 | #713, #739, #740 | See shared |

PIE has no app-specific work planned yet.
