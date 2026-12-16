# Traceability

Traceability draws one graph that follows work from requirement to result. It reads left to right in columns:

| Column | What it holds |
|---|---|
| Requirement | Each requirement, grouped under its epic, with its coverage: Passed, Failed, Not run or Uncovered |
| Test | The tests covering it, each with its latest result |
| Execution | The test executions the tests ran in, with how many runs sit in each and how many failed |
| Held by | The story a sub-task execution belongs to, and the execution that holds another one. A deeper nesting adds another Held by column |

Open it with the **Traceability** tab or Ctrl+8.

![The traceability graph](images/traceability-01-graph.png)

## Read a run's result

The line from a test to an execution is one run, and its result is drawn two ways at once, so it reads without colour too:

| Result | Line |
|---|---|
| Pass | Solid green |
| Fail | Thicker solid red |
| Blocked | Dotted amber |
| Executing | Long dashes |
| To do | Short grey dashes |

The legend under the filters totals each result. The line above it counts what is shown, for example "11 requirements, 2 uncovered. 13 tests, 1 never run. 3 failed runs."

A sub-task execution joins its story with a dashed line. An execution held by another execution joins it with a solid, heavier line. With no nested executions in the profile the Held by column holds stories only, or stays empty.

## Find the gaps

Gaps are drawn as dashed placeholder boxes:

- **No test** beside a requirement nothing covers.
- **Not run** beside a test that is in no execution.

Tick **Gaps only** to hide everything except those gaps and the chains of failed runs, from requirement to what holds the execution. The boxes keep their places, so a chain you were looking at stays where it was.

## Follow one chain

Click a box, or an item in the list on the left. Its whole chain lights up, everything before and after it, and the rest fades. The panel on the right lists the chain column by column.

The list on the left holds every box the graph draws: each requirement with its tests under it, then tests no requirement covers, the executions and what holds them. Use Tab and Enter to move through it without a mouse.

**Focus on this** in the right panel redraws only the chosen box's chain. **Show everything** goes back to the whole graph.

## Narrow the graph

The lists and boxes under the title narrow what is drawn. Each list opens with a search box and a checkbox per item.

- **All requirements** picks requirements.
- **All plans** picks test plans. **All executions (N)** only lists executions in the plans you picked.
- **All parents (N)** picks the stories sub-task executions belong to.
- **Cross-project only** keeps runs in executions of another project. A **Cross-project bugs** list appears under the graph. Click a bug key to open it in Jira.
- **Include cross-project members** is on by default. Untick it to keep only tests from this project.

**Clear filters** resets them. If the graph cannot be built, its error appears under the filters with a **Retry** button.

The graph draws up to 300 boxes. Above that it asks you to narrow it: pick some requirements, plans or executions, tick **Gaps only**, or pick an item in the list and use **Focus on this**.

## The execution flow chart

Set **Flow** to **Execution flow** and a Sankey appears above the graph: Test Plans on the left, the executions their tests ran in, and the run statuses on the right. Band widths are run counts. It follows the plan, execution and **Cross-project only** filters. The other two flows draw no chart of their own; the graph below stays for all three.

![The execution flow chart above the graph](images/traceability-02-execution-flow.png)

## Export a flow

Pick **Requirement flow**, **Execution flow** or **Sub-task flow** under **Flow**, next to **Export XLSX**, and click the button. The workbook holds that flow and its table, with the current filters. A message shows where the file was saved.

## Troubleshooting

- **"No tests cached yet."** Run a sync.
- **No requirements in the graph.** Add requirement sources in [Requirements](03-requirements.md#tell-xtm-where-your-requirements-are) and sync.
- **No executions in the graph.** Sync the executions from [Containers](09-containers.md).
- **The Held by column is empty.** Nothing holds the executions shown. Nested executions need the containment link type set in the profile.
- **A cross-project bug key does nothing when clicked.** That happens on demo profiles and for bugs not yet created in Jira.
