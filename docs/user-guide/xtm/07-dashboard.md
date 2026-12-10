# Dashboard

The Dashboard summarises the project from your local cache: how many tests you have, their statuses and priorities, where they live, how much is covered by executions and requirements, and how recently tests changed. Open it with the **Dashboard** tab or Ctrl+7.

![The Dashboard](images/dashboard-01-overview.png)

## Read the dashboard

The top row has the four figures to check first. Each tile opens the list behind it:

| Tile | Meaning | Opens |
|---|---|---|
| Tests | Tests in the cache, or the tests matching the filters | Browse, all tests |
| Executed | Tests in at least one Test Execution, and the share of all tests | Containers |
| Requirements passed | Requirements whose tests passed, of all requirements. Hidden when no requirements are synced | Requirements |
| Pending changes | Edits not committed yet. The tile is highlighted when there are any | The pending changes dialog |

Below the tiles the charts are grouped by the question they answer:

- **Progress**: **Execution results** counts runs by result, and **Updated by month** counts the tests changed each month.
- **Quality**: **By status**, **By priority**, **Top labels**, and the [Duplicates](04-duplicates.md) card.
- **Coverage**: **Requirement coverage** (passed, failed, not run, uncovered), **Tests per requirement**, **By folder (top-level)**, **By component**, and **Test Sets & Plans**, which counts the containers and the tests they cover.

Each panel has a link on the right to the list it summarises, such as **Open tests**, **Open folders** or **Open gap analysis**.

![Execution and requirement coverage](images/dashboard-03-panels.png)

Hover over a bar, or Tab to a chart, to read its name and count. Left and Right move to the next bar. Run results and coverage are coloured, but every bar is also named and its count written beside it.

The execution panel and Test Sets & Plans only fill in once executions are synced.

## Filter the dashboard

The three lists at the top left limit every chart to part of the project:

- **All folders** picks a top-level folder.
- **All components** picks a component.
- **All statuses** picks a status.

**Clear** appears once a filter is set and resets all three.

![The dashboard limited to Approved tests](images/dashboard-02-filtered.png)

## Export and refresh

- **Export XLSX** saves the statistics to a workbook. It uses the current filters. When it finishes, a message shows where the file was saved.
- **↻ Refresh** recalculates the charts from the cache. The dashboard does not contact Jira, so sync first if you need current data.

## Troubleshooting

- **"No tests cached yet."** Run a sync.
- **"No tests match the current filter."** Clear one or more filters.
- **An error with Retry.** The statistics could not be computed. The filters stay on screen, so you can change one and press **Retry**.
- **"No executions synced."** Sync the executions from [Containers](09-containers.md).
