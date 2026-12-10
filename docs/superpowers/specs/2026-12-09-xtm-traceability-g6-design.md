# XTM traceability view on G6: design proposal

Issue: #706. Status: option A approved and built in #711. The "Built" section at the end records what the implementation does differently from this proposal.

Mockup: [2026-12-09-xtm-traceability-mockup.html](2026-12-09-xtm-traceability-mockup.html). Open it in a browser. It loads G6 5.1.1 from jsDelivr (`dist/g6.min.js`, checked to exist for that version) and uses the token values from `frontend/core/styles/tokens.css` for both themes.

## Goal

One view that shows how requirements, tests, executions and the executions or stories above them connect, and where coverage or results are missing. Today that answer is split across three hand-drawn Sankeys behind the Requirement, Execution and Sub-task tabs of `TraceabilityTabs`. None of them can show a single test's path from requirement to result, because a Sankey adds threads into buckets: the Execution tab's first column is a plan bucket ("Multiple plans", "No plan"), and run status is a column of totals rather than a property of a run.

G6 already draws PIE's maps and TAM's Dependencies view through `G6Canvas` in `frontend/core/src/g6`. PIE's `LayeredFlow` is close to what the layered option below needs.

## What the Sankeys show today

Three charts, all built in `xtm/internal/testrepo` from the local store and bound through `app.go`:

| Tab | Go builder | Layers | Unit of flow |
|---|---|---|---|
| Requirement | `GetRequirementTraceability` (requirementsankey.go) | requirement, epic (optional), coverage status, Test plan bucket, Test, consolidated run result | one requirement-to-Test coverage link; an uncovered requirement adds one "No plan" / "No test" thread |
| Execution | `GetTraceabilitySankey` (sankey.go) | plan bucket, Test Execution, run status | one run, a row of `test_container_test` |
| Sub-task | `GetSubTaskTraceability` (subtasksankey.go) | parent issue (`test_container.parent_key`), sub-task execution, run status | one run in a sub-task execution |

`CoverageMap` also renders `SankeyChart` for the project, function and coverage flow (`GetCoverageRelationSankey`). That chart is out of scope here, so `SankeyChart.tsx` stays until it has its own replacement.

The new view must keep:

- A count on every node (runs, tests or requirements behind it) and a status legend with totals per run status.
- Hover to trace a node's threads, fading the rest.
- Two different empty states: no data synced yet, and a filter that matched nothing, with a Clear filter button.
- Every current filter, kept per profile through `useViewState`: requirements, Test Plans, Test Executions, "Cross-project only", parent issues, "Include cross-project members".
- The cross-project bugs list on the Execution tab and the cross-project members hint on the Sub-task tab.
- The optional epic grouping of requirements.
- Uncovered requirements as a visible "No test" end, the way the Requirement Sankey's synthetic thread shows them.
- XLSX export through `ExportTraceability` with the same filters. The Flow and Table sheets stay as they are.

## Data the new view reads

All of it is already in the store. No new tables.

- Requirements and coverage: `ListRequirementsWithCoverage`, with `EpicKey`.
- Requirement to Test: `requirementTestKeys` (the `test_requirement` links).
- Test to Execution, with a status per run: `test_container_test.run_status`.
- Consolidated Test result: `consolidatedRunByTest`.
- Execution to Plan: `exec_plan`, the real many-to-many link Xray returns. The Sankey never used it and bucketed by the Test's plan memberships instead.
- Sub-task execution to its story: `test_container.parent_key` and `parent_summary`.
- Execution held by another execution: `exec_child` from #696 (issue #688). That PR has not landed. The nested part of this design depends on it, and the demo profile does not seed `exec_child`, so the mockup invents three parent executions (DEMO-TE-10, -11, -12).
- Requirement to requirement: `requirement_link`. Not drawn in either option; listed under open questions.

Two kinds of "parent" appear and must stay apart in the UI. A sub-task execution's parent is a Jira story. A nested execution's parent is another Test Execution. The mockup draws the first as a dashed blue line ("Sub-task execution of a story") and the second as a solid line ("Execution holds execution").

The backend would return one graph instead of three Sankeys: nodes with a kind, key, summary and status, and edges with a kind and, for runs, a status. A new `testrepo` function builds it through the same `executionRunsFrom` and `subTaskRunsFrom` clauses the export uses, so a filter cannot reach the graph and miss the export. Labels come back as key and summary in separate fields; the frontend joins them. `orKey` joins them with an em dash today, which the UI copy contract forbids.

## Where results and status go

In a Sankey, coverage and run status are columns. In a graph they move onto the things they describe:

- A run status belongs to the edge from a Test to the execution it ran in, since it is stored per membership. The edge takes the status colour and a dash pattern: solid for pass, thicker solid for fail, dotted for blocked, long dash for executing, short dash for to do. The pattern keeps a result readable without colour.
- A Test's consolidated result is its node border and the word next to its key ("Fail", "Pass", "Not run").
- A requirement's coverage is its node border and the word next to its key ("Failed", "Uncovered").
- A parent execution shows its rollup as text: "7 runs, 2 failed", counted over everything under it, the same rollup #696 shows on the execution card.
- The legend lists each run status with its total, as the Sankey legend does.

`G6Canvas` needs two additions for this. `statusColour` knows only Jira's `done` and `indeterminate`, so it needs the run statuses mapped to `--ok-solid`, `--danger-solid`, `--warn-solid`, `--chart-carried` and `--text-muted`. `CanvasEdge` needs a dash pattern per edge rather than the single `dashed` flag.

## Gaps

Three kinds, each drawn and filterable:

- Uncovered requirement: dashed red border, the word "Uncovered", and a dashed edge to a ghost "No test" node in the Test column.
- Test never run (in no execution): dashed border and a dashed edge to a ghost "Not run" node in the Execution column. A Test whose only runs are "to do" is "Not run" too, but it keeps its real edge to the execution it waits in.
- Failing chain: any requirement, Test, execution and parent on the path of a failed run. Failed edges are red and thicker.

A "Gaps only" switch hides everything outside those chains. Three checkboxes under it pick which kinds count. The status line above the graph says what is shown: "11 requirements, 2 uncovered. 13 tests, 1 never run. 3 failed runs."

## Option A: layered, left to right (recommended)

Columns: Requirement, Test, Execution (where it ran), Held by (parent execution or story), and one more Held by column per level of nesting. Screenshot: `706-layered-light.png`, `706-layered-dark.png`.

The direction is Test to the execution it ran in, then to whatever holds that execution. Runs live on the leaf execution, so drawing a parent execution before its children would draw a Test running somewhere it did not. A parent's column is one right of its deepest child.

Placement:

- The view computes x from the column and y from the rows, and hands both to G6, rather than asking `antv-dagre` to lay it out. Dagre does not keep strict columns once combos and gap nodes are in, and fixed columns let the column headers sit in the canvas as plain label nodes that pan and zoom with the graph.
- Rows in the requirement column follow epic order. Every other column sorts by the mean y of its incoming nodes and then pushes rows apart, which keeps most lines short and straight.
- `CanvasNode` gains optional `x` and `y`; `G6Canvas` skips the layout when they are set. The placement is a plain function, tested without a canvas, like `flowLayers.layered`.
- Filtering keeps positions. A hidden row leaves a gap rather than moving the rest, so a chain the analyst was looking at stays put.

Grouping: epics are dashed combos around their requirements, as in the mockup. An execution tree could also be a nested combo (G6 combos nest through `parent`), but an execution can be in a tree and be a sub-task of a story at once, and a node has only one combo. The tree stays as edges.

Focus: hover lights a node's chain (everything upstream and downstream of it) and fades the rest. Click keeps it lit and fills the details panel on the right with the chain grouped by column, plus each run of a selected Test. Clicking the canvas clears it.

Reuse: this is `LayeredFlow` with fixed columns and status-coloured edges. The proposal is to move `LayeredFlow` and `flowLayers` from PIE into `frontend/core`, as `G6Canvas` moved in #612, and give it a placement hook and a status per line.

## Option B: requirement-centred (radial, drill-down)

One node at the centre, its neighbours out to three steps in rings around it, using the `radial` layout PIE's `radialAround` already uses. A "Centre on" picker chooses the requirement; clicking any node in the graph re-centres on it, so the analyst walks from a requirement to a failing Test to the execution and up to its parent. Screenshot: `706-radial-dark.png`, `706-radial-light.png`.

It is easy to read at any profile size, because it never draws more than one neighbourhood. It does not give an overview: there is no picture of which requirements are uncovered until each one is visited, and the "Gaps only" filter can only trim one neighbourhood. Ring layouts also move every node when the centre changes, so there is no stable place to come back to.

## Option C: matrix with a graph on demand (not mocked)

Requirements as rows, executions (or plans) as columns, each cell coloured by the worst run of the requirement's Tests in that execution; an empty row is an uncovered requirement. Clicking a cell opens the chain as a small G6 graph. A matrix scales to thousands of cells and shows gaps as blank rows, but it loses the Test layer and the execution tree in the grid, and it is two views to build rather than one. Not mocked, since it is mostly a table and the G6 part is option A on a few nodes.

## Comparison

| | A: layered | B: requirement-centred | C: matrix plus graph |
|---|---|---|---|
| Overview of all requirements at once | Yes | No, one neighbourhood | Yes |
| Follow one Test from requirement to parent execution | Yes, hover or click | Yes, by re-centring | Only after opening a cell |
| Gaps visible without searching | Ghost nodes, Gaps only | Only near the centre | Blank rows and cells |
| Nested executions and stories | Extra Held by columns | Outer ring | Lost in the grid |
| Stable positions while filtering | Yes | No, the layout moves | Yes |
| Size before it needs aggregation | About 300 nodes | Any, one neighbourhood at a time | Thousands of cells |
| Existing code to reuse | `LayeredFlow`, `flowLayers`, `G6Canvas` | `radialAround`, `G6Canvas` | A new table plus `G6Canvas` |
| Replaces all three Sankey tabs | Yes | Partly; Execution and Sub-task have no centre | Requirement tab only |

## Recommendation

Option A. The issue asks for one overview, and A is the only option that shows every requirement, its Tests, where they ran and what holds those executions on one canvas, with gaps visible before anyone goes looking. It replaces the three tabs with one view and reuses the most code. B is better at a single requirement in a profile too large to draw, so its drill-down becomes A's "Focus on this" action at scale (below) rather than a separate view.

## Filtering

- Requirements, Test Plans and Test Executions, as multi-selects with the current labels. The plan filter goes through `exec_plan`, so it keeps executions in the plan rather than Tests that happen to be in it.
- Parent issues (stories) and parent executions, one multi-select each.
- Cross-project only and include cross-project members, with the existing hint and bugs list under the graph.
- Gaps only, with its three kinds.
- Status: show only edges and chains with the chosen run statuses.

All persist through `useViewState` under the existing "traceability" keys where they exist.

## Scaling

The mockup has 11 requirements and 13 Tests. A real profile has hundreds of requirements and thousands of runs. Three rules keep the canvas readable:

1. Collapse by default past a node budget. Above 300 drawn nodes (PIE's `MAX_NODES` cap), Tests fold into one node per requirement ("12 tests: 9 pass, 2 fail, 1 not run") and executions fold into one node per plan, each edge carrying a count and a width from `countWidth`. Clicking a folded node opens it. Gap ghosts never fold.
2. Focus plus context. Selecting a requirement or execution and choosing "Focus on this" redraws only its chain plus one step around it, with the rest listed in the details panel. This is option B's strength inside option A.
3. Edges with fewer runs than a threshold hide, as `LayeredFlow`'s "Hide lines with fewer" input does.

The graph comes from one store query per view. Building it is linear in runs, so the backend is not the limit; G6's draw time is. Whether 300 is the right budget for XTM's 132 by 44 boxes is the first thing to measure on a large profile.

## Accessibility

The canvas is `role="img"` with a label, so it is not keyboard reachable. The left panel is the keyboard path: a tree of requirements with their Tests, each a button that selects and lights the same chain on the canvas. The tree follows the Family rows contract (`RowLead` and `--subtask-indent`), since a Test under a requirement is a family row. The details panel lists the chain as text. Status is always a word as well as a colour, and edges also differ by dash. The status line is a live region, so a screen reader hears the counts change when a filter changes.

## Export

- XLSX: `ExportTraceability` and its Flow and Table sheets unchanged, with a new kind for the merged view that writes one row per requirement, Test, execution and parent chain.
- PNG: `graphImage` in `G6Canvas` already renders a whole graph off screen; the view adds an "Export PNG" button that passes the current nodes and filters.

## Open questions for review

- Should requirement-to-requirement links (`requirement_link`) be drawn, for example as edges inside the requirement column?
- Does the Test Plan need to be its own column, between Test and Execution, or is it enough as a filter and as text on the execution node ("Plan DEMO-TP-1")? The mockup shows it as text.
- When #696 has not landed, the Held by columns hold stories only. Should the view ship before or after it?

## Mockup notes

- Data is demo-shaped, not read from the demo profile: keys and summaries follow the demo seed (DEMO-TE-n "Cycle n execution", "Sub-execution for story n") and the PKCS#11 and eUICC requirement themes. The parent executions are invented.
- Hover or click a node, or a row in the left tree, to light its chain. "Gaps only" applies the gap filter. The tab bar switches to option B, where clicking a node re-centres the graph. The theme button switches token sets.
- Verified in Edge through Playwright at 1440 by 900: both options render with no console errors, page errors or failed requests.

## Built (#711)

### Node limit

Measured on the demo profile (5,000 tests, every requirement, plan and execution the demo seeds) through `wails dev` in Chromium at 1920 by 1080, three runs each. The whole profile draws 244 boxes (24 requirements, 204 Tests, 14 executions, 2 stories) and 338 lines, plus 2 "No test" placeholders.

| Step | Time |
|---|---|
| `GetTraceGraph` store read | 170 to 505 ms |
| Click on the tab to the graph's data on screen | 1.1 to 1.3 s |
| Data to the first canvas, G6's chunk loaded on demand | 3.1 to 4.2 s |
| Choosing a box: chain lit, styles redrawn, camera moved | 2.7 s, of which 0.5 s is the camera's move |

These are development-build numbers (unbundled modules, React's development checks), so a release build is faster. The store read is not the limit; the redraw on every selection is, and it grows with boxes and lines. The view keeps the 300-box budget: above it, it says how many boxes the filters match and asks for a filter, Gaps only, or Focus on this from the list, which still lists every box. The demo stays under the budget, so it draws whole.

Readability limits before draw time does. 204 Tests in one column fitted whole are too small to read, so the canvas fits the graph to its width and starts at its top (`fit="top"` on `G6Canvas`) and the analyst pans down.

### Differences from the proposal

- Folding past the budget (rule 1 under Scaling) is not built. The view asks for a filter instead, which is what the acceptance asked for.
- "Focus on this" draws the chosen box's chain alone, without the extra step around it.
- Hover does not light a chain; G6Canvas reports clicks only. Click, or Enter on a list item, does.
- The parent filter lists stories. The backend matches an execution above the run's as well, but the view has no list of holding executions to offer yet.
- "Gaps only" is one switch covering all three kinds; the three checkboxes are not built.
- XLSX export keeps the three existing kinds, picked next to the button. The merged kind and the PNG export are not built.
- The minimap is off: on a tall column it was a white strip in the dark theme.
