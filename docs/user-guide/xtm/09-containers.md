# Containers

Containers are the Xray issues that group tests: Test Sets, Test Plans and Test Executions. This view lets you pick one, see its tests and their results, create and rename containers, record run results, import JUnit reports, and work with the bugs found during testing. Open it with the **Containers** tab, or Ctrl+9 when every view is showing.

![The Containers view](images/containers-01-view.png)

The toggle at the top left switches between **Containers** and [Bugs](#work-with-bugs).

## Pick a container

1. Set **Type** to Test Set, Test Plan or Test Execution.
2. Optionally narrow the list with **Status**, and with **Label** when containers have labels.
3. Open the picker next to the filters (it is named after the type, for example **Test Execution**) and choose a container. Type to filter the list. Each entry reads `KEY · summary`.

![Picking a Test Execution](images/containers-02-pick-execution.png)

The card under the filters is one line: the container's type, key, name, status, test count and a small bar of its results, then **Related bugs** and **+ Add tests**. On an execution, the **▾** beside **+ Add tests** also offers **Import results…**. A long name is cut short; hover over it to read it whole. **Related bugs** shows how many defects are linked through its tests, and opens their list under the card. Click **▸** at the start of the card to show the details: the parent issue, the **Environments** and **Fix version(s)** of an execution, the result counts, and a plan's or set's consolidated results. Click a colour on the bar to show only the tests with that result, and click it again to show them all; it sets the same filter as **Result** under **Filters**. The result counts in the details only show. The view remembers whether you left the details open.

![A Test Execution and its runs](images/containers-03-execution-card.png)

The table lists the member tests. For a Test Execution it adds the run columns: Execution, Date, By, Environment, Fix Version, Defects and Remarks.

Above the table, **Filters** opens every filter for the view, on one row:

- the filters for the container list: **All executions**, **All environments**, the sort, and **Set env on shown**
- **Fix version** and **Result**, for the tests of the container you opened
- **Label** and **JQL**, which narrow the tests the way Jira's Test Execution page does, for any container type. Label keeps the tests that carry the label you pick, from the local cache, so it works offline. **JQL…** opens a box for the query, and asks Jira which of the container's tests also match it; those are kept. It opens again on your last query, so you can fix one Jira refused. It needs a connection, Jira's own message shows when the query is refused, and **Clear JQL** shows every test again. The demo profile and Kiwi profiles have no JQL, so the button is left out.

With the panel closed, the button says how many filters are in force, for example **Filters (2)**, and each one shows beside it as a chip. Click **✕** on a chip to remove that filter.

**Actions** at the right of the header holds **Sync**, which refreshes only the containers from Jira, and for executions **Import JUnit**, beside rename, pytest and delete.

## Record run results

These steps apply to Test Executions.

### One test at a time

Pick a result in the test's **Execution** column: TODO, EXECUTING, PASS, FAIL, ABORTED or BLOCKED. The change is a pending change.

![Setting one test's result](images/containers-04-set-result.png)

In the same row you can:

- Type in **Add remark…** to record a note on the run.
- Click **+** under **Defects** to link an existing bug to the run.
- On a FAIL row, click the bug button to create a bug for the failed test.
- Click **✕** to remove the test from the execution.

### A test with a dataset

When a test uses a dataset, expand its row to see one result for each parameter
combination. This reads from a live Xray profile as well as from a demo one.
The header says how many iterations are finished and which dataset the run took
its rows from. Steps arrive one call per iteration, so a long dataset takes a
moment to fill in.

Each iteration row carries the values it ran with and its result, and expanding
one shows its steps with those values already substituted. Pick a result in an
iteration's **Result** column to record it.

To set several at once, tick the iterations you mean and a bar appears above the
table: choose a result, then **Apply**. The tick in the header row selects every
iteration, and **Clear** drops the selection without applying anything. An
expanded iteration has the same for its steps. Bulk apply saves the most clicks
on a combinatorial dataset, where three parameters over three rows run as nine
iterations rather than three.

A bulk apply is the same edit as picking each row by hand, so it journals the
same way and commits the same way. If one row cannot take the result the others
still apply, and the message above the table names the ones that did not.

- A result is recorded locally and sent to Jira when you commit, like every
  other edit. Nothing reaches Xray as you pick it, so a result picked by
  mistake can be discarded from Pending changes instead of having to be put
  back.
- An uncommitted result is marked **not committed** beside it. Once committed,
  the mark goes.
- Committing a result Xray already holds clears the row without writing again.
  If somebody moved that iteration to a third result in between, your change is
  held as a conflict labelled **Dataset iteration result** rather than
  overwriting theirs.
- A step result sets its iteration's result the way Xray does: one failed step
  fails the iteration, and it passes only when every step passed. Xray takes a
  result per iteration and not per step, so that iteration result is journalled
  with the step and is what Xray receives when you commit.
- Xray sets the test's own run result from its iterations when you commit.
  Until then the **Execution** column keeps what Xray last reported and, beside
  it, shows what your uncommitted results add up to, such as **PASS after
  Commit**.
- A step's result is recorded locally on any profile, but only a demo profile
  can send one. Xray gives a step inside an iteration no id of its own, so
  there is nothing for a step write to address, and committing one on a live
  profile reports it as skipped and leaves it pending. The iteration result it
  set is sent as usual.
- A dataset of one row produces no iterations. Xray keeps that run's parameters
  on the run itself, so record the result in the test's own **Execution**
  column.
- Refreshing or syncing the run brings Xray's results for everything you have
  not touched, and leaves an uncommitted result alone.

A backend that reports no write support at all marks the panel **Read-only
results** and shows each result as a badge instead of a dropdown, keeping any
local pending data.

### Many tests at once

1. Tick the tests to update.
2. A bar appears above the table with the number selected.
3. Pick a result under **Set result:** and click **Apply to selected**.

![Setting a result for three tests](images/containers-05-bulk-result.png)

**Clear** deselects the tests.

### Set environments

Type in **Add environment…** on the card to add an environment to the execution, and click **✕** on an environment to remove it. To change many executions at once, filter them with **All executions** and **All environments**, then use **Set env on shown**. All three are under **Filters**.

## See results across a Test Plan or Set

Pick a Test Plan or Test Set and open the card's details with **▸**. **Consolidated results across N executions** shows a badge per result. Click a badge to see which tests and executions it counts. The table shows each test's latest result.

![A Test Plan with results from 13 executions](images/containers-11-plan-rollup.png)

## Group executions under an execution

A Test Execution can hold other Test Executions, for example a release
execution that gathers the per-platform ones. Xray has no field for this, so
XTM records each child as a Jira issue link from the parent. Everyone who
syncs the profile sees the same grouping, and it shows in Jira as an
ordinary link.

This is available on Xray profiles only. Zephyr and Kiwi profiles do not show
it.

### Turn it on

1. Open **Manage profiles** and edit the profile.
2. Under **Nested executions link type**, pick the Jira link type that means
   "contains". The list comes from your Jira instance and shows both
   descriptions of each type. The parent reads the first one, so with a type
   described as "contains / is part of", Jira shows "TE-1 contains TE-2".
3. Save the profile and sync.

Pick **Off** to turn it off again. The next sync clears the children XTM
shows, and nothing in Jira changes.

### Add and remove children

Pick a Test Execution. Its card lists **Child executions**, each with its key,
name, status and a bar of its results. The bar counts the child's own tests
and those of the executions under it.

![An execution with its child executions and the consolidated results](images/containers-15-child-executions.png)

- Click a child's key to open it.
- Click **+ Add child execution…**, tick one or more synced executions, and
  click **Add**.
- Click **✕** beside a child to remove it.

Both are queued like any other change and written to Jira as issue links when
you commit. XTM refuses a child that would make a loop, such as putting an
execution under one of its own children, and says why. An execution that has
not been committed to Jira yet cannot be a parent or a child until it is.

### Results across the children

An execution with children shows **Consolidated results across N
executions** in its card details, the same as a Test Plan. It counts every
test in the execution and in the executions under it, at any depth, and
the worst result wins. Click a badge to see the tests behind it.

To see the child runs themselves, open **Filters** and change **Tests shown**
to **Including child executions**. The member table then lists the runs of
every execution under this one after its own tests. Each row names the
execution it belongs to; click that name to open it. These rows are read-only:
set a result, a defect or a remark on the child's own card.

## Create, rename and delete containers

1. Click **New Test Set**, **New Test Plan** or **New Test Execution** (the button follows the type).
2. Enter a name and click **Create**.

![Creating a Test Execution](images/containers-07-new-container.png)

To add tests to the selected container, click **+ Add tests** on its card. Find tests by folder or search, tick them, and click **Add tests**.

![Adding tests to an execution](images/containers-08-add-tests.png)

The **Actions** menu holds the rest:

- **Rename Test Execution…** (or Set or Plan). Clicking the container's title on the card renames it too.
- **Export to Excel…**, for a Test Set or Test Plan, writes every test in it to an XLSX workbook: its fields, its combined run status and one row per step, with a second sheet that names the plan or set. You can edit the workbook and import it back; see [Update existing tests from a spreadsheet](01-browse.md#update-existing-tests-from-a-spreadsheet).
- **Export to Excel…**, for a Test Execution (sub-task executions included), writes its results: the same columns, with **Run Status** holding the test's result in this execution, plus who ran each test and when, its environment, defects and run comment, and each step's result and comment. A second sheet names the execution, its environments and Test Plans, and counts the tests by result. A bar shows how far it has got, because results XTM hasn't cached cost one request per test. If some can't be read, the file is still written and a message names those tests. Importing this file does not upload run results; use [Import JUnit](#import-junit-results) for that.
- **Generate pytest…** and **Generate pytest (unittest class)…** save a pytest skeleton with one test per member. XTM asks where to save the file, then shows its path.
- **Delete Test Execution…** deletes the container after you confirm.

On a demo profile, **Regenerate sample data** and **Clean sample data…** reset the generated containers.

![The Actions menu](images/containers-06-actions-menu.png)

![The Actions menu of a Test Plan, with Export to Excel](images/containers-13-export-excel.png)

![The Actions menu of a Test Execution, with Export to Excel](images/containers-14-export-execution.png)

## Import JUnit results

### Into an existing execution

1. Pick the Test Execution.
2. On its card, click **▾** beside **+ Add tests**, choose **Import results…**, and choose the report.
3. Check the preview. It lists the results it will apply and the testcases it skipped, with the reason.
4. Click **Apply N results**.

### Into a new execution

1. Set **Type** to Test Execution and choose **Actions** > **Import JUnit**.
2. Enter the **Execution summary**, for example `Nightly run 2026-10-15`.
3. Tick **Create missing tests** if testcases with no matching test should become new tests.
4. Click **Choose JUnit XML file…** and pick the report.

   ![The new execution dialog](images/containers-09-junit-new-exec.png)

5. Check the preview. New tests are marked NEW. An existing parameterized test
   shows the dataset iteration its JUnit properties point to, such as
   `USER=bob`. If the properties do not match exactly one iteration, choose
   the right iteration or exclude the testcase. New tests get one overall
   run result, because they have no dataset yet. **Skipped testcases**
   lists names XTM could not match to one test.

   ![The preview, with three testcases skipped as ambiguous](images/containers-10-junit-preview.png)

6. Click **Create execution and apply N results**.

XTM matches each testcase to a test by its summary. For an existing
parameterized test, add one JUnit `<property>` for every dataset parameter.
The property names and values must match the full parameter combination.
The new execution has no server run IDs until it exists, so XTM stores the
parameter values (the signature) as a pending result. On commit, XTM creates
the execution, adds the tests, looks up the server's stable iteration ID for
the signature, and then writes the result. If the dataset changed or the
signature matches more than one iteration, XTM keeps the result as a conflict
so it never writes to the wrong iteration. Both import flows end as pending changes, so commit them from the
Pending list.

## Work with bugs

Click **Bugs** in the toggle at the top left to list the defects linked to your tests.

![The Bugs list and one bug's detail](images/containers-12-bugs.png)

- Filter with **Filter bugs by key, summary, project, status…** and the pills **All bugs**, **With tests** and **Without tests**.
- Click a bug to see its details and the **Affected tests** with their latest results. The arrow on a test opens its detail.
- Tick bugs and click **Create Test Execution** to build an execution from the tests they affect, or **Add to execution** to add those tests to an existing one.
- **Export…** saves the list.

## Troubleshooting

- **"You don't have any Test Sets yet."** Create one, or sync, or generate sample data on a demo profile.
- **The run columns are missing.** They only show for Test Executions.
- **A JUnit testcase is skipped as ambiguous.** Several tests share that summary. Rename the duplicates (see [Duplicates](04-duplicates.md)) and import again.
- **An iteration result is refused with 403, "Current user does not have permissions to execute the Test Run".** Check whether the Test Execution is closed. The same account writes to an open execution without trouble, so the message names a permission when the cause is usually the execution's state.
- **A step result is reported as skipped by Commit.** Only a demo profile can send one. Xray exposes no id for a step result, so XTM has nothing to address the write to. The result stays recorded locally and stays pending, so nothing is lost, but it does not reach Jira.
- **A row reads "iterations unavailable".** The run was found but could not be read or kept. Hover the marker for the reason, and look in `xtm.log` for the line naming the test and the execution. A test with no dataset shows nothing at all instead, which is not a fault.
