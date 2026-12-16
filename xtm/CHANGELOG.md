# Changelog

All notable changes to **Xray Test Manager** are documented here.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).
The version is single-sourced in `wails.json` (`info.productVersion`).

## [Unreleased]

## [1.13.0] - 2026-12-16

A release about reviewing tests and about seeing how they connect. Review
sessions take a batch of tests through approve or rework and queue the result
for Commit, Traceability is one graph from requirement to result, and the
Dashboard is laid out again around the questions it answers.

### Added

- A Test Execution can hold other Test Executions on an Xray profile. Pick the
  Jira link type that means "contains" in the profile; each child is saved as
  an issue link from the parent on commit and read back on sync. The parent's
  card lists its children with their results, its consolidated results cover
  them at any depth, and its member table can include their runs as read-only
  rows (#688).
- Review series (#697). A series is a template for a review that recurs: a
  scope filter picked from the saved Browse filters, the session defaults and a
  cadence label. **Start a session** from it fills the new session's tests from
  the filter and names the ones it left out. A series lists its sessions with
  approved, rework, deferred and undecided counts.
- Review sessions publish to Confluence (#697). A closed session has
  **Publish to Confluence**, and ticked sessions publish as an index page that
  links each one. Publishing is one way: XTM asks before it takes over a page
  it did not write or replaces an edit made in Confluence. The Confluence URL,
  space, parent page and token are set in the profile form and are the same
  settings TAM uses for the profile. Deleting a profile now also deletes its
  Confluence token.
- **Reviews**, a new view for review sessions (#697). A test leader prepares a
  session with the statuses it reviews, a Test Plan, and what approve and
  rework do (status, labels, fix versions); adds tests from Browse with
  **Add to review…** or by key, and a test in another status is refused with
  the reason; then walks through the tests with each one's detail beside the
  decision. Closing the session queues every decision as pending changes:
  the transition, labels, fix versions, a review comment with the remarks, and
  Test Plan membership for approved tests. A test whose status moved since it
  was added, or whose transition asks for fields, is skipped and listed. A
  closed session is read only and stays in the history, and sessions export
  to Excel.
- A test's fix versions can be edited as a pending change, which a review
  session's approve outcome uses.

### Changed

- **Start from: Copy of** also copies saved views, the Confluence settings and a
  Kiwi profile's bug tracker connection, and **Copy** on a row in Manage Profiles
  starts one (#698).
- Traceability is one graph instead of three Sankey tabs (#711). Columns run
  from requirement (grouped by epic) to test to execution to Held by: the
  story of a sub-task execution and the executions holding it (#688). Each
  run's result is on its line by colour and dash. Uncovered requirements and
  tests never run show as dashed **No test** and **Not run** boxes, and
  **Gaps only** hides the rest. A chosen box lights its whole chain, a list
  beside the graph reaches every box by keyboard, and **Focus on this** draws
  one chain alone. Above 300 boxes the view asks for a filter. **Export XLSX**
  takes the flow from the **Flow** list, and **Execution flow** there also draws
  a Sankey from plan to execution to run status above the graph (#771).
- The Dashboard is laid out again and its charts are drawn with AntV G2, the same
  way TAM's report charts are (#705). It opens with four figures (tests,
  executed, requirements passed, pending changes), then groups the charts under
  Progress, Quality and Coverage. Every tile and panel opens the list behind it.
  Each chart is named for a screen reader, carries a hidden table of its
  numbers, and reads a bar out on hover or focus; Left and Right step through
  the bars. The Statuses and Distinct labels tiles are gone; the By status and
  Top labels charts say the same.

### Fixed

- A copied profile reuses the stored token only on the same server; one pointed at another server asks for its own (#698).
- The requirement type badges (Story, Epic, Bug, Task) are readable in the
  light theme (#720).
- Manage Profiles shows long names and keys in full (#755).

### Security

- Editing a workspace connection now follows the same rule: moving its URL to another server needs a new token or the keep option, and the backend refuses a move with neither (#714).
- Editing a profile, its bug tracker or its Confluence settings so the URL points at another server now asks for a new token (or Kiwi login), and Save waits for it. The stored one used to stay and be sent to the new server. A **Keep the current token for the new server** option, off by default, keeps it for a mirror where the account is the same. Copying a profile to another server offers the same option, and the backend refuses a move with neither (#714).

## [1.12.0] - 2026-12-06

Rebuilt on 2026-12-06 with the changes marked below. The version number did not
change.

### Added

**Added after the first build**
- A dataset scan can be cancelled with **Cancel scan**. The last complete
  catalog is kept and the view says the scan was cancelled (#300).
- A Test Execution has **Export to Excel…** too, with each test's run and each
  step's result and comment, and a summary sheet of the execution. Importing
  the file does not upload run results (#661).

**Tests out to Excel and back**
- With a Test Plan or Test Set selected, Actions has Export to Excel. It writes
  every test with its fields, its combined run status and one row per step, and
  a second sheet that names the plan or set (#656, #657).
- The test import has a Key column. A row with the key of a synced test updates
  that test instead of creating a duplicate, steps included, and the edits wait
  for Commit. An empty cell leaves its field alone. Validate lists each row as a
  create, an update or unchanged, and says why a row is skipped (#658).
- Import template in the test list writes the checked or filtered tests in the
  layout the import reads, ready to edit and import back (#658).

**Commit shows how far it has got**
- While a commit runs, the pending changes dialog shows a bar with the rows
  done out of the rows being committed, and the key going out at the moment.
  A selective commit counts only the rows you picked (#602).

**A Zephyr test takes new steps**
- A Zephyr profile can add a step to a test, so publishing an Xray test to a
  Zephyr target is no longer blocked and the published test carries its steps.
  The other gaps listed for that pair are unchanged (#378).

**One first-run screen for the suite**
- With no profile, XTM keeps its top bar and status bar and shows the same
  first-run screen TAM and PIE now use. Its button opens the profile form in a
  dialog, so Save is no longer below the fold. Sync, Connections, Bridge,
  Import tests, Labels, Full resync and Sync history wait for a profile, and
  New Test is hidden until there is one (#643).

### Changed

- The Preconditions and Requirements lists have one row of controls instead of
  three: search, View (usage filter and sort), **⋯** (now with Sync) and a **+**
  button. Sync is a click further, and the create button shows its name on hover
  rather than on the button (#331).
- The spellcheck skips `${NAME}` dataset placeholders instead of reporting the
  parameter name as a typo (#267).

**XTM and TAM share their parts and their look**
- A Jira status is a chip coloured by its status category, the way TAM draws
  it, where every status used to be the same sky-blue pill. Dates read day
  first everywhere, so the status bar no longer shows 11/20 beside a field
  reading 20/11. A hovered row uses the same colour as TAM's (#539).
- The requirement and precondition cards open with the same dark bar as the
  test detail panel, the field grid wraps, the test table's filter bar is no
  longer a band of its own, and every view has the same 16px margin (#541).
- One pager everywhere, with first, previous, next and last, the page size,
  and a page box that jumps as soon as it holds a valid number. The bulk
  selection bar and the danger button come from the shared library (#542).
- Labels, badges and table heads are in sentence case instead of tracked
  capitals. Icons replace the emoji on the token toggle, the bug button and
  the warning lines. Arrows are no longer stuck to button text (#641).
- Disabled controls change colour and show a not-allowed cursor instead of
  only fading. Primary buttons in the dark theme get a fill that white text
  reads on. The sync bar and the coverage bar no longer animate their
  width (#640).
- Panels no longer mark themselves with a stripe down the left edge, loading
  text uses a real ellipsis, and headings wrap in balanced lines (#642).
- The dark theme's run, row and warning colours are tokens now, so a hovered
  selected row keeps its quiet selection colour (#641).

**Results of a data-driven test add up**
- A step result sets its iteration's result the way Xray does: one failed step
  fails the iteration, and it passes only when every step passed. The iteration
  result goes to Xray on Commit.
- While iteration results wait for Commit, the Execution column shows what they
  add up to beside the result Xray last reported, such as "PASS after
  Commit" (#301).

**Keyboard**
- The navigation rail toggles with Ctrl+\ instead of Ctrl+B. Ctrl+1 to Ctrl+9
  open the first nine tabs the profile actually shows, so on a Kiwi profile the
  numbers no longer point at hidden views. Shortcuts and the View menu do
  nothing while a dialog is open (#528).
- Escape closes the test panel, from inside it or from the row that opened it,
  and focus goes back to that row. Menus open on their first item, wrap with
  the arrow keys, and give focus back to their button when they close (#529).

**Narrow windows**
- The view tabs scroll instead of losing the first few off the left edge, and
  the window cannot be made narrower than 960 pixels (#531).

**Built with Wails 2.17.1**, with the CLI at the same version (#638).

### Fixed

**Work held for Commit survives a sync**
- A sync no longer undoes pending requirement changes on screen: new and
  deleted requirements, edited fields, and coverage links (#490).
- Pending links between requirements are kept across a sync, where each sync
  used to clear them while their rows stayed queued (#492).
- Pending precondition and container changes are kept across a sync in the
  same way (#496, #497).

**A new item keeps everything once Jira gives it a key**
- A requirement still on its `NEW-REQ-N` key can be deleted, linked and edited.
  Commit creates requirements before the steps that refer to them (#482).
- A test created in XTM carries its requirement links, custom fields, review
  and bugs over to its real key (#484).
- Cloning a step that calls another test keeps the called test, where the
  clone used to be an empty manual step (#487).

**Commit and Jira**
- A request Jira refuses with 429, or a 503 that says when to come back, is
  sent again after the wait Jira asks for, at most three times and 30 seconds
  per call (#606).
- A create that got no answer, from a timeout or a dropped connection, is
  looked up in Jira before the next commit sends it again, so the project does
  not end up with two copies. Xray profiles only; Kiwi and Zephyr keep the old
  behaviour (#607).

**Conflicts, discards and deletes**
- Resolving a conflict commits only the test you resolved. It used to push the
  whole journal, half-done edits on other tests included (#519).
- A failed Discard, Discard all, Keep remote or Recreate as new shows its error
  in the dialog. It used to fail silently, so the edits looked gone (#520).
- Discarding a row that creates something (a new test, bug, precondition,
  container or folder) asks first and names what will be lost. Each row's
  Commit and Discard buttons say which change they act on (#535).
- Deleting a profile says how many uncommitted changes go with it (#523).
- Deleting a coverage group asks first and counts the parameters and values
  that go with it (#522).

**Screens that said nothing**
- A list emptied by a filter says no item matches the filter, and a failed
  load shows the error with a Retry button.
- Commit results are announced to screen readers, failures and conflicts as an
  alert. The pending markers have names instead of reading as "black
  circle" (#537).
- The More actions menu in Requirements opens fully inside the panel (#591).

**Profiles**
- Creating a profile with **Copy of** a profile that has no stored token now
  says so, where it showed the credential store's own error (#676).

## [1.11.0] - 2026-11-13

### Added

**Zephyr Essential can be chosen as a backend, and connects**
- The profile form offers Zephyr Essential beside Xray and Kiwi TCMS. It takes
  the same Jira URL and the same personal access token an Xray profile does,
  stored in Windows Credential Manager as before (#371).
- Connecting checks two things, not one: that the token works, and that Zephyr
  is actually installed on the instance. A Zephyr profile pointed at a plain
  Jira is refused with that said plainly, rather than connecting and then
  showing an empty project.
- The profile reads this instance's own execution and step statuses when it
  connects. They are numeric ids configured per instance, so a status the
  instance defines and SmartBear does not still resolves.
- The form says which views stay empty, because Zephyr Essential has no test
  repository, preconditions, datasets or test plans at all.

**A Zephyr profile reads its tests, their steps and its test cycles**
- Tests, their fields, their workflow, the requirements they cover and the
  defects raised against them all come through the Jira path XTM already has,
  because a Zephyr test is an ordinary Jira issue (#371).
- A test's steps are read from Zephyr, which keeps them outside the issue.
- The Containers view lists the project's test cycles, including the bucket
  Zephyr keeps for executions that belong to no cycle, and shows each test's
  result in a cycle. Results read in this instance's own vocabulary, so a run
  can show UNEXECUTED or PASS WARNING rather than Xray's TODO.
- Setting a result, creating a cycle and editing a step are not available on a
  Zephyr profile yet. Editing a test's own fields and committing them works,
  since those are Jira writes.
- Connecting now also refuses an instance whose test issue type was renamed,
  naming what it is called. The searches look for an issue type named Test, so
  that profile would otherwise sync cleanly and report no tests at all.

**A Zephyr profile can set results, create cycles and add tests to them**
- Setting a test's result in a cycle, creating a cycle and adding tests to one
  all work on a Zephyr profile, journalled locally and pushed on Commit as on
  any other backend (#371).
- Adding tests to a cycle is a background job on Zephyr's side, so the commit
  waits for it. A job that fails leaves the change pending and says so; a job
  still running when the wait ends is reported as done, because the add was
  accepted and a retry would add every test twice.
- Editing a step, deleting a cycle, removing a test from one, and run-level
  defects and remarks are still unavailable on a Zephyr profile. Those
  endpoints have not been verified against an instance.

**Every step keeps its own result, where the backend has them**
- Expanding a test's row in a cycle on a Zephyr profile shows its steps with
  the result recorded against each one and the comment the executor left. Pick
  a result on one step, or tick several and apply one result to all of them;
  the picks are journalled and pushed on Commit like every other edit (#371).
- This is the one capability Zephyr Essential has and Xray does not. XTM only
  had step results inside a dataset iteration, which is the only place Xray
  has them, so a Zephyr step result had nowhere to go at all.
- The results offered come from the instance, as the run result's do. A result
  the instance has since renamed stays selectable rather than being shown as
  some other step's.
- An Xray profile is unchanged: the same expansion shows dataset iterations,
  and the two are never offered together.
- Commit reports rather than fails a step whose result the backend has stopped
  reporting. A step deleted from the test since it ran cannot be written by
  its old id, and nothing done locally would change that.

**The result dropdown offers your backend's own result names**
- It offered Xray's six on every profile, so a Zephyr or Kiwi user could pick
  a result their backend has no id for and only find out when the commit
  failed. Each backend now declares its own, and Zephyr's come from the
  instance, which configures them (#371).
- An Xray profile is unchanged. A Kiwi profile still shows Xray's names, which
  needs a Kiwi instance to read its own list from.

**Custom fields say where they live, on every backend**
- A Zephyr profile reads custom fields from both places they exist: Jira's own
  fields on the test issue, and Zephyr's fields on an execution and on a step
  (#371).
- The detail panel groups them under **On the test**, **On an execution** and
  **On a step**. Only the first is editable, because an edit here commits as a
  change to the Jira issue and there is nothing on the issue for the others to
  change. A profile with one set, which is every Xray and Kiwi profile, shows
  no group labels and looks exactly as it did.
- Editing a field that is not on the test is refused by name rather than
  accepted and then failing at commit.
- A Zephyr profile's sync no longer stops at the custom fields stage, which it
  did because that stage is a hard failure and the backend answered it with
  "unsupported". The stage ran after the containers, so the sync reported an
  error and never recorded its state.

**Set iteration and step results in bulk**
- Tick the iterations you mean and apply one result to all of them, with the
  header tick selecting every iteration and **Clear** dropping the selection
  (#365). An expanded iteration has the same for its steps.
- It earns its place on a combinatorial dataset: three parameters over three
  rows run as nine iterations, each with its own steps, so a run that went the
  same way everywhere was nine picks and more.
- A bulk apply is the same edit as a single pick, journalled and committed
  identically, rather than a second write path. A row that cannot take the
  result is named and the others still apply.
- The bar appears only once something is selected, and selection is dropped
  when the run changes, so ticks cannot carry over onto another execution's
  rows.

**Write a test's dataset, and see every dataset in one place**
- The test detail panel in Browse creates and edits a dataset the way Xray
  lays one out: Text and List parameters, rows in run order, and CSV import
  (#301). Each step field has a `${` button that inserts a parameter, so a
  macro is not typed by hand.
- **View → Datasets** scans the profile and lists each parameterized test
  once, with its Plan and Execution overrides and the containers that use it
  (#301, #307). It follows the app's layout and controls.
- A demo profile keeps the datasets it commits (#307).

**JUnit results reach dataset iterations**
- An imported testcase that carries the dataset's parameters as properties is
  matched to the iteration that ran with those values, and its result is
  queued for that iteration (#301). This works when importing into a new Test
  Execution too.
- A match that is unclear asks you to choose an iteration or leave the
  testcase out before anything applies.

**Filter an open container's tests by label and by JQL**
- **Label** keeps the tests that carry a label. It reads the local cache, so
  it works offline (#446).
- **JQL…** asks Jira which of the container's tests also match a query and
  keeps those. Jira's own message shows if the query is refused, and the
  dialog opens on the last query so it can be fixed (#446, #471).
- A query ending in ORDER BY, common in a saved filter's JQL, works: the
  clause is dropped before the query is wrapped. The filter clears when a
  sync changes the container's test list, so new tests are not hidden by an
  old answer. The demo profile and Kiwi profiles have no JQL, so the button
  is left out.

**The migration bridge reports datasets**
- Publishing to a target that cannot create datasets, such as Xray to Zephyr,
  now lists the datasets that would be lost as a gap. A target that cannot
  take steps at all blocks the publish (#378).

### Changed

**An open container gives its tests the room**
- At 1280 by 800 an open Test Execution showed about four test rows. The
  header is now one line, with Sync and Import JUnit under **Actions**, and
  the card is one line: kind, key, name, status, test count, a slim run bar,
  **Related bugs** and **+ Add tests** (#456). Parent, environments, fix
  versions and a plan's consolidated results fold behind the caret.
- One **Filters** row holds the container list's filters and, for the open
  container, Fix version, Result, Label and JQL. Closed, it counts them and
  shows each as a chip you can remove (#456).
- Clicking a segment of the run bar keeps the tests with that result, the
  same filter as **Filters › Result**, and a second click clears it. **+ Add
  tests** is the main action, with **Import results…** in the **▾** menu
  beside it on a Test Execution (#471).

**An iteration result is committed, not written on the pick**
- Picking a result for a dataset iteration no longer sends it to Xray straight
  away (#366). It updates the local store and is journalled, like every other
  edit in XTM, and Commit pushes it. Until then it carries a **not committed**
  mark, and it can be discarded from Pending changes.
- This was the only edit in XTM that reached the server without a Commit, so a
  mistaken pick could not be reviewed or undone, and it contradicted the
  contract that the store is a cache plus a journal while Jira is the system of
  record.
- The **Execution** column shows the result Xray last reported rather than
  being refreshed on every pick, because Xray derives a run's own result from
  its iterations by a rule XTM does not own.
- A step result is still local only on a live profile: Xray exposes no
  step-result id, so there is nothing to address a write to. Commit now reports
  it as skipped and leaves it pending, instead of failing it on every run.
- Picking a result marks it **not committed** immediately, rather than only
  after the run is read again. The optimistic update set the result without the
  mark that goes with it.

### Fixed

**Deleting a profile left most of its data behind**
- Purging a profile swept 15 of the 40 tables keyed by profile, so
  requirements, bugs, runs, execution plans, coverage and the publish map
  stayed on disk (#272). The same purge runs when a profile's project, URL or
  backend changes, so stale rows outlived that too. Every profile-keyed table
  is now swept, and a test seeded from the live schema keeps it that way.

**The container type picker offered kinds the backend does not have**
- The Containers view offered Test Set and Test Plan on every profile,
  although only Xray has them, and it remembered the chosen kind per profile.
  A Kiwi or Zephyr profile could therefore open on a kind that can never hold
  anything, which reads as a sync that did not run. Browse's Group by menu
  offered the same two (#371).

**A step result held its test in a conflict nothing could clear**
- Committing a step result could report a conflict that neither **Resolve &
  re-commit** nor **Discard mine** had any effect on, so the same conflict
  returned on the next Commit and there was no way out of it (#369).
- The commit was comparing the result against a value nobody can set. Xray
  publishes no status for an individual step, so XTM shows each step carrying
  its iteration's result. Once the iteration moved, that borrowed value matched
  neither the result the step started from nor the one picked for it, and the
  comparison read as a conflict. Whether a backend takes step results is now a
  stated capability, and a step result is set aside as skipped before any
  comparison happens.
- **Discard mine** found none of a test's results. It gathered pending edits by
  the test's own key, while a result is keyed by its execution first, so it
  reported success having deleted nothing. It now covers a test's run and
  iteration results too, and matches a project key exactly rather than reading
  its underscores as wildcards.
- Discarding a single result from **Pending changes** failed with "unknown
  entity_type" rather than reverting it, so the result the 1.11 notes said
  could be discarded could not be. Discarding one now restores the result the
  backend last reported.
- Keeping your own value on a conflicted iteration result left the conflict in
  place. These results are compared by value rather than by a version, so
  keeping mine now re-bases onto what Xray holds, as a dataset edit already
  did.

**A refresh overwrote a result set locally**
- Setting a step result and then the iteration's own result lost the step
  result (#364). Refreshing a run replaced the whole iteration tree with what
  Xray reports, and Xray reports no per-step status, so every step silently
  took the iteration's result while the journal still named the user's choice.
- The refresh now upserts and keeps any result that has a pending change, the
  way `UpsertTests` has always guarded an edited test field against a sync, so
  the store and the journal cannot disagree about what Commit would push.
- Iterations and steps the backend no longer reports are dropped, so a dataset
  that lost a row does not leave a result behind that nothing can commit.

**Live dataset iterations never appeared at all**
- A dataset test in a Test Execution showed no iterations on any live Xray
  profile, with no error and no log line (#362). The read itself worked; the
  store refused what it returned. `validateParameterizedRun` required every
  step to carry an id and a step-definition id, and the live reader leaves both
  empty because the Xray 2.0 iteration resource exposes neither. A live step
  now carries a local key built from its iteration and position, which the
  store keys it by and which is never sent to Xray.
- A one-row dataset was refused for the same reason, since Xray reports its
  single iteration with no id of its own. That absence is now allowed through,
  and still identifies a run no per-iteration write can address.
- A read that fails says "iterations unavailable" in the member row instead of
  rendering nothing, which is what made this invisible: the indicator had no
  error state, and it is the only control that can expand a row, so the error
  message the detail rows already carried could never be reached. A test with
  no dataset still shows nothing, because that answer is routine.
- The Go side logs a failed read and a refused store, so the next occurrence is
  visible in `xtm.log` rather than only in the database.

### Added

**Dataset iterations on a live Xray profile**
- A dataset test's row in a Test Execution expands on a live Xray profile and
  not only on a demo one (#334). The member table reads the run through
  `GetParameterizedRun`, which answered unsupported off demo and invented
  statuses from a PASS/FAIL/TODO cycle on it.
- Steps come only from the per-iteration resource, so reading a whole run
  costs one call per iteration. A step carries no status of its own, so it
  shows the iteration's, and Xray substitutes the row's values before it
  answers, so the text is left as it arrives rather than substituted twice.
- An iteration's result can be written back (#336), which was the last thing
  in XTM that worked on demo and refused on live. The status goes in the body
  of the iteration resource; the `.../status?status=PASS` route the run
  resource suggests does not exist.
- The run is re-read after a write rather than patched, because Xray derives
  the run's own status from its iterations by a rule XTM does not own. A
  failed re-read is logged instead of returned: the write reached Xray, so
  only the derived status is stale and the next read fixes it.
- A step result stays demo only. The read gives steps with no id and the write
  answers with an empty `stepResults` array, so nothing exposes a step-result
  id to address one to.
- Found on the live run and worth knowing: **a closed Test Execution refuses
  the write with 403**, `Current user does not have permissions to execute the
  Test Run`. The same write on an open execution from the same account
  succeeds, so the message names a permission when the cause is the
  execution's state.

**The status bar says whether the store is up, and which theme is in force**
- The left of the status bar carries a glyph and the words beside it, reading
  **Local store ready** or **Starting up** (#330), and the right says which
  theme is in force. Both are what TAM's status bar already showed.
- The theme reading is worth having on **System**, where the menu says System
  and the status bar says what System resolved to.

**Sync failure ribbon**
- A failed sync is drawn as a ribbon across the status bar rather than as red
  text in its corner (#313), coloured from the danger tokens and growing to
  fit the message instead of clipping it.

**Bulk step find and replace**
- **Replace step text…** in the Browse bulk toolbar finds a string in the
  steps of every selected test and replaces it across them (#311). Action,
  Data and Expected are each switchable, with optional case sensitivity and
  whole-word matching.
- The scan writes nothing. It lists every match as the test key, the step
  number, the field, the text now and the text after, and any row can be
  excluded before applying. Tests with no match are counted and left alone.
- Each kept row becomes one pending step edit through the same path a step
  edited in the detail panel takes, so coalescing, conflict detection, the
  audit log and discard all behave as they already do.
- A test whose steps have never been loaded has them fetched for the scan. A
  test holding uncommitted step edits is searched as the store has it, so the
  replacement applies to the text on screen rather than to what Jira still
  holds.
- The replacement is worked out from the stored step text at apply time, so a
  preview left open while something else changes cannot write stale text.

**Transition field metadata**
- Workflow transitions now carry the fields their screen asks for, fetched in
  the same request as the transitions themselves, and a queued transition
  stores the values it is given on its own pending row (schema 52) and sends
  them with the transition on commit. Discarding the row discards the
  transition and its fields together. No screen fills them in yet; that is a
  later phase.

**Precondition import**
- **Import…** in the Preconditions view reads a CSV or XLSX of preconditions
  (Summary, Type, Condition, Description, Labels) and queues the new rows as
  pending creates. A template is downloadable from the dialog.
- Validate reports the new and existing rows and the per-row errors without
  writing anything. Rows whose summary already exists are skipped, so a
  re-import creates nothing.
- An empty summary or an unknown Type stops the whole import, validated or
  not, and the rows that pass are queued in one transaction, so a partial
  import cannot happen. Required create fields (see below) are asked once and
  applied to every row.

**Required fields on precondition and test create**
- The New precondition dialog and the New Test panel ask for any field the
  Jira project marks required on its create screen, as Create Bug and New
  Requirement already did, and keep Create disabled until each is filled.
  The values travel with the queued create and are sent on commit, where
  their absence used to fail the create.

**Label admin**
- **More → Labels…** lists every label on synced tests with its test count,
  searchable and sortable, and renames, merges or deletes one across all the
  tests carrying it.
- Each action queues one pending change per carrying test and reaches Jira
  on Commit as that many issue updates. The confirmation states the count
  before anything is queued.
- Only synced tests change. A rename or delete is refused while pending
  label edits name the label, and a merge never leaves a label on a test
  twice.

**Bulk create components**
- **Bulk create…** in the Components view creates several Jira components in
  one go, from names typed one per line or from an `.xlsx` workbook with Name,
  Description, Lead username and Default assignee columns. A template with
  those columns can be downloaded from the same dialog.
- A preview marks each row that will be skipped before anything is sent:
  blank names, names the project already has, and names repeated within the
  batch, compared without regard to case. A row Jira refuses does not stop
  the others.
- The component list and the cached component options reload after the
  batch. Legacy `.xls` files are not supported.

**Label picker and Bulk Labels**
- The Labels field on a test is a picker rather than a space-separated text
  box. It suggests labels already on synced tests, so a typo no longer
  silently creates a new label, and an unknown value is created deliberately
  by pressing Enter. Chips are removed with a click or with Backspace.
- A **Labels…** button in the bulk toolbar adds and removes several labels
  across the selection at once, previewing how many tests each change
  touches. A label in both the add and remove lists is refused rather than
  applied in an order nobody chose.
- Bulk Edit's `add_label` and `remove_label` operations now accept several
  labels at once and use the same picker.
- A label containing a space, or longer than 255 characters, is refused with
  a message. Jira would reject it on commit otherwise.
- Every change is queued in the pending-change journal and reaches Jira on
  Commit, like every other edit.

This is part A of the labels and components work. Parts B and C, components
on tests and the Components view, are below.

**A Components view for the project's Jira components**
- The view lists a project's components with their description, lead and test
  count, and creates, edits and deletes them without leaving XTM.
- Deleting shows how many issues carry the component and offers to move them
  to another one, so a delete does not quietly strip them.
- A rename or a delete is refused while pending changes edit components on
  tests carrying that name. The queued edits name the component, and letting
  it be renamed underneath them would commit edits nobody wrote.
- Without project admin rights in Jira, the failure says so rather than
  reporting a generic error.
- Unlike every other write in XTM, these go straight to Jira rather than
  through the pending-change journal. The journal holds pending edits to
  issues, and a component belongs to the project; there is nothing local to
  preview for a component Jira has not created. After each write the list is
  re-fetched, the cached options refreshed, and for a rename or delete the
  components on cached tests rewritten.
- The view is hidden on a Kiwi profile, which has no components.

**Components on a test, edited like labels**
- A test's components are a picker below Labels, suggesting the project's
  components, and a **Components** bulk action adds, removes or replaces them
  across a selection with a preview of how many tests change.
- A component name with a space stays one name. The picker splits labels on
  whitespace, which is right for labels and wrong for "User Management", so
  component pickers do not split at all.
- An unknown component can be created from the picker. It asks first, and the
  option only appears where the profile can manage components.
- Edits are queued in the pending-change journal and commit as Jira component
  objects. An empty list clears the field.

**Preconditions show their workflow status**
- The Preconditions list shows each precondition's Jira status, and the list
  can be sorted and searched by it. A reviewer working through a batch can see
  which ones are still Draft without opening each in Jira.
- The precondition sync now reads `status` from Jira and stores it. Schema
  reaches v51. An existing database fills the column on its next precondition
  sync; the stage runs a full pass with a generation sweep rather than an
  incremental watermark, so nothing needs resyncing by hand.
- This is the prerequisite for transitioning a precondition
  (planned): there was no status to move one from.

### Fixed

- A sync against Jira 9 or newer failed outright with "Issue Does Not Exist"
  (#313). Those versions removed the classic create-metadata endpoint, so the
  request for the project's Test custom fields answered 404 and aborted the
  run. The custom field list now falls back to the instance's own field list,
  which is what it already did for instances that answer the endpoint with no
  Test fields. The same request backs the Create Bug and Create Requirement
  forms, which now open without the extra required fields instead of failing.
- A failed sync no longer reports every 404 as a wrong Jira URL, and the sync
  messages read as plain sentences rather than as notes about the app.
- A precondition created as Generic or Cucumber was created as Manual: the
  type was never sent. It now goes to Xray's Pre-Condition Type field.

## [1.10.0] - 2026-09-11

Stable **1.10.0**, finalizing the `1.10.0a` qualification build.

New features plus a large internal rework. **Bulk summary rename**, an
**onboarding tour**, **select-all when adding tests**, and a
**keyboard-operable, virtualized grid** are the additions, and **Kiwi
categories now read as Test Repository folders**. Two syncs are rebuilt: the
**precondition** stage keeps what it fetched when a first sync is interrupted,
and a large **Kiwi** product syncs in under a minute instead of eight.
Underneath, the frontend moved to a **server-data cache** and `App.tsx` was
decomposed into **contexts**, which together removed the full-view reloads that
made every mutation feel like a page refresh.

The **Preconditions** view is the area most changed by late fixes: its
definition text reads and writes for the first time, its list opens in
milliseconds instead of a minute on a large project, and it has its own Sync
button with a progress bar. Schema reaches v50.

### Added

**Kiwi TCMS bugs routed into a Jira project (RND_P_4TFINT_05-359)**
- A Kiwi profile can now be given a Jira bug tracker: URL, project key, issue
  type, and its own token, configured independently on the profile. A nested
  **Advanced: TLS / certificate settings (bug tracker)** disclosure holds a
  CA certificate and an untrusted-TLS option for that connection, separate
  from the main connection's own TLS settings. The token is stored in
  Windows Credential Manager, never the database.
- Filing a bug creates the issue in Jira and adds a hyperlink back on the Kiwi
  Test Execution the bug was raised from. Sync reads those hyperlinks,
  extracts the Jira keys, and fetches only those issues, so the project-wide
  bug search is skipped and the Bugs view shows what relates to this product
  rather than every defect in the Jira project.
- If Jira creates the issue but the link back fails, the issue is kept and the
  commit reports it. Retrying links the existing issue instead of filing a
  duplicate. A linked key Jira no longer returns (a deleted issue, or a
  malformed key) is dropped from the Bugs view rather than shown as a blank
  row, and the drop is logged.
- If the bug connection is configured but its credential cannot be loaded,
  the bug stage fails and names the connection rather than emptying the
  cached Bugs view; a Jira server that is genuinely unreachable fails the
  same way, during the key fetch. **Create Bug** is offered whenever the
  backend can create bugs itself or a bug tracker is configured, so it now
  appears on Kiwi profiles that have one set up.
- Removing a bug tracker requires clearing both the URL and the project key,
  and asks for confirmation before deleting the connection and its
  credential.

**A preconditions-only sync (#168)**
- The Preconditions view has its own **Sync** button, beside Requirements',
  Containers' and the Bugs panel's. The precondition stage is the slowest part
  of a full sync, one association read per precondition, so seeing a condition
  change no longer costs the test, folder and container passes as well.
- The status bar tracks it in two halves, **Finding preconditions** and
  **Linking preconditions to tests**, each with its own count. A single label
  across both made the bar fill, reset to zero and fill again.

**Jira links on a precondition (#168)**
- The key in the Preconditions detail header opens its Jira issue in your
  browser, the way the test key already did. Hidden for demo profiles and for a
  precondition that exists only locally. The test detail opened from a
  precondition's linked-test list gained the same link.

**Bulk summary rename (#147, #151, RND_P_4TFINT_05-354)**
- Add a common **prefix, suffix, or both** to the summaries of every selected
  test, with a **live before/after preview** of each one. The inserted text is
  highlighted, so a trailing space or a missing bracket is visible rather than
  something to spot by eye.
- A summary that already carries the affix is left alone, so the same rename is
  safe to run twice over a selection that mixes renamed and new tests. A result
  that would exceed Jira's 255-character limit is flagged and excluded, and the
  rest of the batch still applies.
- A rename computed before a sync moved the summary underneath it is rejected
  rather than silently reverting what the sync pulled.

**Onboarding tour (#94, #95, RND_P_4TFINT_05-335)**
- A seven-step walkthrough of the core loop: profile, sync, views, search, the
  grid, and the local-edit-then-commit model. It starts once after the first
  successful sync, so it never spotlights an empty grid, and can be replayed
  from **More -> Take the tour** or from **About**.

**Select all when adding tests (#94, RND_P_4TFINT_05-324)**
- The add-tests picker gains a page-level select-all and, when the page is
  fully selected, a banner that selects **every test matching the current
  folder and search**. Tests already in the container stay excluded from both.
  The Preconditions view reuses the same picker and gets it too.

**Kiwi: categories read as Test Repository folders (#152)**
- A Kiwi **Category** is the closest thing Kiwi has to an Xray folder: one per
  test case, scoped to the product, used to organise the repository. It now
  surfaces as a folder, so a Kiwi profile gets the same folder sidebar and
  grouping an Xray one has. Kiwi's `--default--` category means "not filed", so
  those tests show as unfiled rather than in a folder of that name.
- Folders are **read-only** for Kiwi. A category has no parent, so nesting
  cannot be represented and creating one would invent product-level structure.
  Capabilities now separate reporting folders from reshaping them, and the UI
  hides create / rename / delete rather than offering buttons that fail.

**Keyboard and accessibility (#97, #98)**
- The test grid is **keyboard-operable** and **virtualized**, so a large project
  scrolls without rendering every row.
- An **accessible modal layer**: dialogs trap focus, restore it on close, and
  are labelled. **Live regions** announce async results that were previously
  silent to assistive tech. Dark-mode tokens and spellcheck paging round it out.

### Fixed

**A precondition's Condition is read and written (#163, #168, RND_P_4TFINT_05-358)**
- The definition text on a Precondition was never fetched, so every one of them
  synced blank and the detail panel said "No condition defined" whatever Xray
  held. It is now read with the search and pushed back on edit.
- Resolving that field by its display name was not enough. An instance can
  carry two custom fields with the same name, and this one does: a generic
  select and Xray's own precondition editor, with the select listed first. Every
  Xray field XTM reads is now resolved by the key of the plugin that defines it,
  falling back to the display names Xray has used across versions. That covers
  Test Type, Cucumber Scenario, Cucumber Test Type, Generic Test Definition,
  Test Environments and Test Plan as well, none of which was broken here but
  each of which would fail the same silent way on an instance that duplicated
  one of those names.

**The Preconditions list no longer looks stuck on a large project (#169)**
- It was not stuck. It was a 57 second query, shown as "Loading...". The usage
  count was a join that re-scanned the profile's whole link table once per
  precondition and then grouped on five text columns including the full
  description. Measured on a live database, 6,028 preconditions against 19,658
  links: 57 seconds before, 48 milliseconds after. Schema v50 adds the index
  the new shape seeks.

**Views no longer inherit the previous profile's selection (#169)**
- A view read its remembered per-profile state only when it first mounted, and
  switching profiles does not remount it, so the Preconditions detail panel kept
  showing the profile you had just left. Every view now re-reads when the
  profile changes, and each profile gets its own selections back when you switch
  between them.

**The folder tree is shown for a repository with no folders (#166)**
- Xray reports no folders for a project whose tests were never filed into one.
  Browse replaced the tree with "No folders synced.", so there was no "All
  tests" row and those tests could not be reached from the Folder grouping at
  all. The tree is now always drawn, and its "All tests" count comes from the
  profile's own test count rather than the sum of the root folders, which only
  ever counted tests that were in a folder.

**The About dialog fits its window (#167)**
- The card stretched to the full height of the overlay, so it rendered 752px
  tall around 486px of content, and had no upper bound either: in a short window
  its footer sat below the fold with no way to reach it. Each readout row is
  also one line now, with a filesystem path shortened from the left so the
  filename stays visible, and the whole value on hover.

**Preconditions are no longer lost on a first sync (#94, RND_P_4TFINT_05-336)**
- The stage held every precondition in memory until the whole pass finished, so
  an interruption anywhere in that window saved nothing, and its failure was
  logged and swallowed while the sync reported success. Links now carry a sync
  generation and are swept only after a clean pass, so an interrupted run leaves
  stale links rather than deleting valid ones. Batches persist as they resolve.
- The per-item 150ms sleep is gone. It sat on top of a rate limiter that already
  paced every request, which was 15 minutes of dead time on a 6,000-precondition
  project. Association reads now run 8-way concurrent and retry on the
  intermittent 401 that used to drop a precondition's links silently.
- A failed stage is recorded on the sync log as a **partial** outcome and shown
  in sync history, instead of a run that stamps its watermark and claims success.

**Preconditions missing in the test panel (#91, RND_P_4TFINT_05-339)**
- Opening a test showed no preconditions when a sync had never managed to store
  them, with no way to recover short of a full resync. The panel now fetches
  from Jira on a cache miss and offers a **Refresh** control.

**Import blocked by an unknown component (#91, RND_P_4TFINT_05-340)**
- A CSV or XLSX import naming a component the project does not have reported
  success, then failed every test at commit. Unknown names are now reported
  before anything is queued, with a suggestion when the only difference is
  case, and an option to import without them.

**Kiwi: syncing a large product took minutes (#152)**
- Each page refetched the **entire product**, sorted it, kept 100 rows and threw
  the rest away, so the wasted work grew with the size of the product rather
  than the page. A product with 18,583 tests needed 186 full fetches, about
  eight minutes. Kiwi cannot page server-side, so the scope is now fetched once
  per sync and sliced locally: the same product syncs in **under a minute**.
- A product name typed with the wrong capitalisation synced nothing and said
  nothing, because Kiwi's filters are case-sensitive and an unknown product is
  indistinguishable from an empty one on the wire. An empty first page now
  reports the mismatch and suggests the real name, or lists the products the
  server actually has. A genuinely empty product still syncs clean.

**Modal fixes (#149, #151)**
- The Browse grid's sticky column header painted over every dialog opened from
  that view, covering its title and intercepting clicks meant for the dialog.
- The rename modal's body had no padding, its dialog was too narrow for two
  255-character summaries, and its footer buttons sat at opposite edges.

### Changed

**Server-data layer (#99, then #102-#133 in slices)**
- Every read moved onto a **query cache** with shared keys, replacing the
  hand-rolled `refreshKey` counters that forced whole views to reload after any
  mutation. Mutations now invalidate exactly what they changed. The counter
  itself is deleted.

**App shell decomposition (spec in #100, delivered in #135-#145)**
- `App.tsx` split into **ProfileContext, SyncContext, SelectionContext,
  NavContext and ModalProvider**, with the sync/commit mutual-exclusion rules
  moved into a pure reducer. The `profileId` prop no longer threads through the
  component tree.

**Toolchain**
- Wails **2.15.0** (#90), pinned in CI and the docs so the CLI cannot rewrite
  `go.mod` to a different version (#150).
- The frontend gains a **Vitest suite** (#146), 26 files at time of writing,
  plus `@tanstack/react-query`, `@tanstack/react-virtual`, `driver.js`, and
  Testing Library.
- Connection profiles, their connections, and app settings now live in a shared
  suite database at `%AppData%\agile-suite\profiles.db` (the user config
  directory on other platforms), so a Jira connection set up once is available
  to every suite app. On the first launch after upgrading, XTM copies its
  existing profiles across once and reads them from the shared file from then
  on; the rows in `xtm.db` are left in place as a backup and are no longer
  used. If you downgrade to an earlier version it reads that backup as it was
  at upgrade time, and any profile created while downgraded is not carried
  into the shared database later.
- The dialog system, the modal and menu primitives, the API call helpers,
  and the query client now come from the shared `@agile-suite/core`
  package. No behaviour change; XTM's own files re-export them.

## [1.9.0] - 2026-08-11

Major feature release for the 1.9.0 line, finalizing the `1.9.0a` test builds. The
headline is a **backend-agnostic core**: the local store is now a neutral hub that
can pull from and publish to more than one test-management backend, with **Kiwi
TCMS** as the first non-Xray target and a **migration bridge** between them. On top
of that: **coverage groups publish to Xray as Test Sets** with drift detection,
**cross-project linking** for preconditions / test calls / cloned steps, a new
**Misspellings** view, **duplicate-precondition** detection, **Cucumber / Generic**
test types, container and import refinements, and faster sync with clearer progress.
Schema reaches v48.

### Added

**Backend-agnostic core + Kiwi TCMS (#50)**
- The remote layer is now a **`Backend` interface** with a neutral hub identity, so
  the syncer and commit engine no longer bind to Xray directly. Each backend
  advertises **capabilities**, and the UI hides or degrades what a backend cannot do
  (Xray keeps every existing feature unchanged).
- **Kiwi TCMS backend (token auth):** read and write against a Kiwi instance
  (Products / Versions / Builds / TestPlans / TestCases / TestRuns), mapped into the
  neutral model (inline-text steps, settable status). A **migration bridge** pulls
  from one connection and publishes to another with a capability-gap pre-flight.

**Coverage: publish to Xray (#65, #67)**
- **Publish coverage groups to Xray as Test Sets**, with **drift detection** that
  flags when a published Test Set diverges from the local coverage group. Works on a
  `demo` profile for simulation, so the flow can be exercised offline.

**Cross-project linking (#80, #322)**
- **Link across projects:** the precondition picker, the call-test picker, and the
  clone-steps picker can now reach tests and preconditions in other configured
  projects, via a per-profile **cross-project source list**. The pickers show a
  project sidebar with a table of Key / Summary, pagination, and manual page input.
- **Test Calls: cross-project vs missing (#86).** An unresolved call is now split
  into **cross-project** (the target lives in another project — expected) and
  **missing** (deleted or not synced — worth attention), each with its own badge and
  count, a legend, and a description of cross-project calls at the bottom of the view.

**New views and detections**
- **Misspellings view (#72).** Scan every test case for spelling errors in its
  summary, description, and step text, and jump straight to the offending test.
- **Duplicate preconditions (#79, RND_P_4TFINT_05-323).** The Duplicates feature now
  also detects preconditions with matching content, alongside duplicate tests.

**Test types and executions**
- **Cucumber and Generic test types (#54).** The Xray Test Type field now supports
  Cucumber and Generic in addition to Manual / Automated, across Browse, filters,
  bulk edit, and detail edit.
- **Link an existing bug and add remarks on a Test Execution run (#53,
  RND_P_4TFINT_05-296).** From a run in a Test Execution, link a bug that already
  exists (not only raise a new one) and record a free-text remark on the run.

**Requirements**
- **Collect required custom fields on requirement create (#69).** Creating a
  requirement now discovers and prompts for the target project's required custom
  fields, so the create succeeds on instances that mandate them.
- **Keyboard navigation + collapsible custom fields (#78).** Arrow keys move between
  requirements, and the custom-fields block collapses to keep the panel compact.

**Import**
- **Imported tests land in their Test Repository folder (#57)** and the **folder
  hierarchy is created** for any new folders in the import (RND_P_4TFINT_05-305).

### Changed
- **Faster container sync (#82).** Container sync is rate-limited and concurrent, and
  cross-project execution discovery is scoped to the configured source projects,
  cutting sync time on large instances.
- **Bug sync shows a progress bar (#83).** The bug-sync phase reports item counts
  like the other phases, instead of a static label.
- **Containers refinements (#73, #74, #76, #77, RND_P_4TFINT_05-310, -311).** Filter
  the container list by **label**, with filters separated from the toolbar; status
  filters sit on one row and the run colorbar is **click-to-filter**; the execution
  detail card height is capped; the test detail is docked with collapsible panels and
  a shared pager; copy was humanized.
- **Manage Profiles: explicit modes (#60).** The Manage Profiles dialog distinguishes
  viewing, editing, and creating, so the active profile is not edited by accident.
- **`demo-pkcs` gains the PKCS#11 key-management family (#61)**, and the plain `demo`
  dataset seeds a **cross-project** and a **missing** test call so the Test Calls
  view's unresolved states are demonstrable offline.

### Fixed
- **Call-test steps commit with the real Xray body (#81, RND_P_4TFINT_05-322).** A
  call step now posts `callTestIssueKey` + `testCallStep` (verified against a live
  Xray step response) instead of an unknown field, so committing a call step
  (same-project or cross-project) no longer fails with "Step fields must be provided".
  Large numeric step ids are also formatted correctly instead of in scientific
  notation.
- **Requirement coverage links use the correct direction (#68, #70,
  RND_P_4TFINT_05-275).** Coverage is linked as **"tested by"** with the issue-link
  direction resolved correctly, and the requirement sources modal was redesigned.
- **Pending-changes modal scrolls (#71, RND_P_4TFINT_05-308).** The modal body
  scrolls so the import actions stay visible on smaller windows.
- Bridge-wizard cosmetic nits (#55).

## [1.8.0] - 2026-07-07

Major feature release for the 1.8.0 line: a **requirements-centric suite** (richer requirement detail, create / import / link requirements, a configurable Test <-> Requirement link type, and an Epic layer in the requirement Sankey) alongside a new **Coverage module** (parameter-level coverage, cross-project functional-requirement reuse, per-version coverage with change requests, a graphical **Coverage Map**, an enriched Excel report, and a `demo-pkcs` dataset), plus preconditions, dashboard, test-calls and containers refinements. Covers Jira -265..-280; schema reaches v39. All local; no Jira admin.

### Added

**Requirements suite (Jira -265..-280)**
- Requirement detail shows priority, component(s), fix version(s), sprint, and a collapsible markdown description; Edit mode edits every field, with Components and Fix Versions offering the project's available values (select-or-add).
- Create a requirement (local temp key, pushed to Jira on commit), import requirements from a CSV / XLSX file (summary-dedupe like Gap Analysis, with a downloadable template), and link a requirement to other requirements ("Requires").
- Configurable **Test <-> Requirement link type** (a setting, default **"Tested By"**, chosen from the instance's link types) applied on commit, replacing the previously hardcoded link type (-275).
- Requirements toolbar realigned to the Preconditions design; New-requirement is a left-docked panel with a markdown summary.

**Coverage module**
- **Coverage module (parameter-level test coverage + functional-requirement reuse).** A new **Coverage** tab adds a bounded, local-only capability beside test management: decompose a function into parameter *values* / error codes / boundaries, map existing Tests to each value, and measure coverage as *required values with ≥1 test* (the parameter-level definition — not combinatorial). Group equivalent requirement issues from many customer projects under a local **canonical functional requirement** so coverage is defined once and reused, and see which projects reuse it. Import the existing PKCS#11 parameter-extraction Excel workbook to seed a model, and export a styled coverage report (Summary + per-group + Gaps sheets) for Jira/Confluence. Run status reuses the existing requirement-coverage roll-up. Mappings that reference deleted Tests are flagged as stale (kept, never auto-pruned). All state is local (schema v35, `coverage_*`/`canonical_*` tables); nothing requires Jira admin.
- **Coverage module — versions & change requests (Topic 2).** Each functional requirement can now hold multiple **versions** (e.g. 2.40/stable, 3.0/beta) — coverage is measured per version, and a version can be **cloned** to start a new release line from an existing one. Customer requirements are **locked to a version**, and **change requests** track each customer's can-accept / cannot-accept / pending decision, with **version-distribution and CR-adoption dashboards**. All local (schema v36); no Jira admin needed.
- **Coverage module — Coverage Map view + project configuration.** A new **Coverage Map** sub-tab (reachable without selecting a function) graphically relates your in-scope projects to the canonical functional requirements: a **per-project coverage panel** (coverage %, requirements, functions reused) and a **Sankey** flowing *customer project → function → covered / gap*. The in-scope **project keys are now configuration** (a per-profile `source` / `customer` list, schema v37) that seeds itself from existing members and drives the view and the report. The coverage report gains **By-project** and **Reuse-map** sheets alongside Summary / per-group / Gaps. Coverage modals were restyled for a consistent centered/scrolling layout. All local; no Jira admin.
- **PKCS#11 demo dataset (`demo-pkcs` profile).** Create a profile with the Jira base URL **`demo-pkcs`** and a normal **Sync** now produces a complete PKCS#11 dataset across *every* view — **Browse** (tests like `C_Sign with RSA-2048`, foldered under Signing / Key management for **C_Sign, C_GenerateKeyPair, C_Verify**), **Requirements** (`FUNC-PKCS11-*` reused by `CUST-HSM-BANK/SAMSU-*`), **Preconditions** (HSM-themed), and **Containers** (PKCS Test Sets / Plans / Executions with run status). On top of that, the Coverage tab's **Load PKCS#11 coverage** action layers the parameter models, two versions (2.40 / 3.0), member version-locks, and change requests with per-customer decisions onto the synced tests — so a value in the Coverage matrix is the same test key you can open in Browse. The demo backend is theme-driven: `demo-pkcs` swaps the demo vocabulary to PKCS while the plain `demo` dataset is unchanged. The profile form and `isDemoURL` accept a `demo-` prefix (e.g. `demo-pkcs`).

**Preconditions, Dashboard, Test Calls, Containers, Traceability**
- Preconditions: read-only detail with explicit Edit / Save / Cancel, a new Condition definition field, collapsible Condition + Description, and a sort dropdown matching the filter box.
- Dashboard: a "By requirement" chart beside "By component".
- Test Calls: the pager moved to a fixed bottom footer.
- Containers: the Test-Execution filter is width-capped with ellipsis; the Test-Plan related-bugs list is collapsible so the test list stays visible.
- Traceability: the requirement Sankey gains an **Epic** layer (Requirement -> Epic -> Coverage -> ...), falling back to the current flow when a requirement has no epic.

### Changed
- **Gap Analysis file picker** now uses the app's standard button styling instead of the browser-native "Choose File" widget.
- **Profile switching is locked during a sync** — the top-bar profile selector is disabled while any sync (full or per-view) runs, so you can't switch projects mid-pull and race the in-flight writes.

### Fixed
- **Schema-collision fix.** The requirement / precondition / epic column ALTERs now run unconditionally and idempotently (not version-gated): reusing schema version numbers across two in-flight branches on a shared DB skipped the version-gated ALTERs and broke live sync ("table requirement has no column named priority"). A regression test reproduces the collision.

### Notes
- Live Jira paths that need a real Xray Server / DC 8.4.0 instance (requirement create / import / link push, sprint / precondition-condition / epic-link custom fields, coverage push) are marked `NOTE(xtm)` and are fully functional in demo mode.

## [1.7.1] - 2026-06-26

Patch release: a live-testing fix for Test Repository subfolder creation, plus a dedicated Sync button on the test-case view.

### Added
- **Dedicated Sync button on the Browse / test-case view** (RND_P_4TFINT_05-260). A tests-only partial sync refreshes just the test grid and folder membership, incremental against the last full sync's watermark, without running the requirement / container / bug passes. The global header Sync is unchanged.

### Fixed
- **Creating a Test Repository subfolder now commits to Jira** (RND_P_4TFINT_05-252). The folder-create call targeted `.../testrepository/{project}/folders/{parentID}/folders`, which a live Xray Server / DC instance rejects with a 404; it now posts to the correct parent folder resource `.../folders/{parentID}` (verified against the docs and the live error).

## [1.7.0] - 2026-06-26

Stable **1.7.0** release. Rolls up the `1.7.0a` through `1.7.0a-5` alpha iterations (full per-iteration history in the sections below) into one release: a dedicated **Bugs management view** (detail card, affected-test run-history breakdown with sub-task and cross-project executions, markdown detail fields, Excel export), **collapsible-outline and timestamped Excel exports** across the app, **collapsible Traceability export**, and **pill-based filters** with tighter Bugs / Preconditions / Containers layouts. Highlights of the final iteration on top of `1.7.0a-4`:

### Added
- **Select all bugs across pages.** The Bugs list has a second select-all control that checks every bug matching the current filter across all pages, not just the visible one — so the whole filtered set can be exported in one action.
- **Collapsible Traceability export.** The Traceability XLSX "Table" sheet is now a collapsible outline tree that stacks each thread by node (e.g. Test Plan > Test Execution > Test > Run status), de-duplicating shared parents and using Excel row grouping (+/− controls), matching the bug export. The Flow (Sankey edge list) sheet is unchanged.

### Changed
- **Styled bug Excel export.** The exported workbook is now banded by tier — bug, test, and execution rows each have their own fill — with cell borders and word-wrapped long-text columns (Details / Description / Defect Analysis / Correction Details) for readability.
- **Timestamped export filenames.** Every export's default filename is prefixed with a `YYYYMMDDHHMM_` timestamp (e.g. `202606261430_dashboard.xlsx`), so saved exports sort chronologically and a second export never silently overwrites an earlier one.
- **Pill-based filters.** The Bugs test-linkage filter (All / With tests / Without tests), the Preconditions usage filter (All / With tests / Without tests), and the Containers status filter (All statuses + one per status) are now labelled pills with live counts, matching the Requirements coverage filter, instead of dropdowns.
- **Tighter Bugs and Preconditions layout.** In the Bugs list the filter pills and sort control share one row, the Export button (now "Export…") sits beside Sync, and the pager places the page nav next to the rows-per-page selector. In the Preconditions list the filter pills moved to their own line below the sort / New row, so the New button no longer stretches.

### Fixed
- **Bug Excel export collapse controls.** The workbook now declares its outline depth, so Excel reliably renders the Bug > Test > Execution row-group collapse (+/−) controls; previously the grouping data was present but some Excel builds showed the report flat.
- Bug list (and the Containers Test Execution / Plan / Set member lists) now scroll with the pager pinned, instead of the list growing unbounded with a hidden scrollbar.
- Bug card status pills no longer overlap the card (wider list, wrapping layout).

## [1.7.0a-4] - 2026-06-25 (alpha)

Fourth alpha iteration of the 1.7.0 work: Bugs-view improvements, plus sub-task and cross-project execution sync fixes from live testing.

### Added
- **Bug detail panel.** Selecting a bug now shows a structured detail card above the affected tests: key, status, summary, a two-column facts grid (Type / Project / Priority / Updated / Reporter / Severity / Affects), and the bug **Description** (collapsible, collapsed by default), **Defect Origin**, **Defect Analysis**, and **Correction Details** (fetched lazily on selection).
- **Dynamic right sidebar.** The bug-view side panel is a placeholder for a test, a Test Plan, or a Test Execution: the affected-test open icon shows the test; the run-history **Plan** and **Execution** links open that container's detail (summary, run-status histogram, members) in the sidebar. The panel is width-resizable and all three share one persisted width.
- **Bug list test-linkage filter.** Filter bugs by All / With tests / Without tests, with a per-card cue (a test-count badge, or a "no tests" chip).
- **Sub-task executions in the run-history breakdown.** A test's run history and the bug breakdown now distinguish **Sub Test Executions** from standalone ones with a "Sub-task" badge and a link to the parent issue.
- **Cross-project execution discovery.** Executions that live in another project (notably sub-task executions, which inherit their parent issue's project) are now discovered per test and cached, both during a full sync and lazily when a test's run history is opened, so their runs appear in the breakdown.
- **Export bugs to Excel.** An "Export to Excel" action in the Bugs toolbar exports the checked bugs (or the open bug) to a single-sheet **collapsible outline** workbook that stacks **Bug > Test > Test Execution** using Excel row grouping (the +/- controls), so a bug collapses to hide its tests and a test collapses to hide its executions. Each level carries its own detail.
- **Markdown in detail views.** The bug **Description**, **Defect Analysis**, and **Correction Details**, and the container / Test Execution **Description** in the detail sidebar, now render as GitHub-flavoured markdown.

### Changed
- **Bug sync fetches ALL bugs in the project.** Previously only bugs linked to a synced test were found; the sync now also runs a project-wide `project = <bugProject> AND issuetype = <type>` search and merges it with the test-link harvest, so unlinked project bugs appear too.
- **Sub-task Test Execution issue type is discovered from the instance** (it defaults to "Sub Test Execution" but can be renamed / localised), instead of a hardcoded name that silently missed renamed types.
- **The Bugs-view sync also refreshes affected-test run data.** Clicking Sync in the Bugs view now refreshes the run/execution data for every bug-affected test (including newly discovered cross-project and sub-task executions), so the run-history breakdown updates without needing a full project sync.

### Fixed
- **"Latest result" now matches the run history.** The affected-tests "Latest result" reads the most recent run from the run table (the same source as the breakdown), falling back to the consolidated membership status, instead of a worst-wins value that could disagree with the runs shown.
- **Run-history breakdown columns.** The run-date column is renamed **Run Date** (to distinguish it from the execution timestamps) and **every column is now sortable**. The **Created / Updated / Resolved** columns show the Test Execution issue's own timestamps (created, updated, resolution date), fetched from the execution detail and cached on the container - the per-run Xray endpoint does not return them, so they were previously blank.
- **Defect Analysis is collapsible** in the bug detail card (collapsed by default), matching the Description field, so a long analysis no longer pushes the affected tests down.

## [1.7.0a-2] - 2026-06-25 (alpha)

Second alpha iteration of the 1.7.0 work: live-testing fixes and follow-on features on top of `1.7.0a`.

### Added
- **Import JUnit XML results.** Update a Test Execution's run results by importing a JUnit-compatible report, matching each `<testcase name>` to a test by summary. Import into the selected execution, or create a new Test Execution from the report (optionally creating tests it does not match). Queued as pending changes with a preview before commit.
- **Per-test Fix Version on executions.** Each member shows its own Jira Fix Version(s) in a column; the execution's Fix Version chips filter the member list.
- **Per-run timestamps.** Test runs carry created / updated timestamps; the run-history tables are sortable by result, created, or updated.
- **Run history nested by Test Plan.** A bug's per-test run breakdown groups runs under each Test Plan and adds Created / Updated columns.
- **Traceability detail.** The Requirement Sankey gains a Test column (requirement → coverage → plan → test → result); the Sub-task Sankey labels each parent with its summary.
- **Test connection while editing a profile** using the stored token.

### Changed
- **Live Xray run data (Server/DC).** Test runs are fetched from the `testexec/{key}/test` endpoint (paginated); the Test Plan association is read from the execution issue; the execution's environment is stamped onto its runs. Verified against a live instance.
- **Requirement test detail** opens as a right-side panel instead of a full-screen overlay.
- **Bugs panel.** Scrollable list with a select-all checkbox, working rows-per-page (default 5), full-colour run-status highlighting, and a two-row header so the Sync button is not clipped.
- **Clearer Jira errors.** A failed request surfaces the Jira error message instead of the raw query URL.

### Fixed
- Cross-project test detail no longer shows "test not found" — it falls back to a live fetch.
- Bulk-operation modal dropdowns are no longer clipped by the modal bounds.
- Pager Prev/Go/Next show a clear enabled vs disabled state in the Bugs view.
- Stability: a panic-recovery safety net so a backend error surfaces as a message instead of terminating the app.

## [1.7.0a] - 2026-06-23 (alpha)

Alpha build of the 1.7.0 work, for internal validation.

### Added
- **Per-view sessions.** Each view keeps its selection, filters, search,
  pagination, and sub-tab when you switch tabs and come back; state resets on
  app restart and profile change. (RND_P_4TFINT_05-238)
- **Test run information.** Xray test runs (result, date, who, environment, plan,
  fix versions, defects) are pulled during container sync and surfaced as a Run
  history section on a test, run columns on Test Executions, and a run roll-up on
  Test Plans / Sets.
- **Bug affected-tests breakdown.** The Bugs detail gains a Project column and an
  expandable per-test run breakdown (fix version / execution / plan / environment
  / date / tester / defects). (RND_P_4TFINT_05-240)
- **Read-only test detail.** A read-only mode for the test detail panel; from a
  bug's affected tests (and the Containers Test Execution list) a test opens
  read-only in a side panel beside the detail, and the test-key navigation now
  preserves the view's state. (RND_P_4TFINT_05-239, -245)
- **Add affected tests to an existing Test Execution** from the Bugs view.
  (RND_P_4TFINT_05-242)

### Notes
- Live Xray test-run shapes are marked `NOTE(xtm)` for verification against a real
  Xray Server / DC 8.4.0 instance; demo mode is fully populated.

## [1.6.0] - 2026-06-22

### Added
- **Cross-project Test Execution support.** Tests that live in another Jira
  project now appear on the execution board (cached locally), their linked bugs
  are harvested and shown, and an "include cross-project members" toggle controls
  whether they are drawn in the execution traceability flow. (RND_P_4TFINT_05-219)
- **Traceability XLSX export.** Export the active Traceability tab to an XLSX with
  a Sankey flow sheet and a flat table sheet. (RND_P_4TFINT_05-221)
- **Create a Test Execution from selected bugs**, to isolate a run that verifies
  only those bugs. (RND_P_4TFINT_05-222)
- **Execution Type field.** The Xray Test Type (Manual / Automated / Generic /
  Cucumber) on tests, with a Browse column, a filter, bulk edit and detail edit.
  (RND_P_4TFINT_05-230)
- **Test Environments on executions** (standalone and sub-task): chips, a filter,
  and single and bulk edit. (RND_P_4TFINT_05-229)
- **Fix Version(s) on executions.** Read-only display of the Jira Fix Version(s)
  field on Test Executions. (RND_P_4TFINT_05-234)
- **Dashboard filters and export.** Folder / component / status filters, and an
  Export to XLSX (summary plus per-breakdown sheets). (RND_P_4TFINT_05-228,
  RND_P_4TFINT_05-235)
- **Duplicates: compare summaries** side by side, plus a **scan-steps progress**
  bar. (RND_P_4TFINT_05-225, RND_P_4TFINT_05-226)
- **Multi-pick add** of requirements and preconditions on a test, and **swap
  (replace)** preconditions and requirements in one step, single and bulk.
  (RND_P_4TFINT_05-224, RND_P_4TFINT_05-231)
- **Add tests to a requirement** directly from the Requirements view.
  (RND_P_4TFINT_05-233)
- **Test Case Gap Analysis.** Compare a project or an imported CSV / XLSX file
  against a project, with a dashboard overview, three-way (complete-project) and
  folder comparison, create-tests-from-gaps, and a formatted Excel report.
  (RND_P_4TFINT_05-232)
- **Live Jira / Xray REST wiring (Phase 7).** Every call in the Jira client now
  has a real implementation behind the demo short-circuit (no demo-only stubs
  remain): bug list and defect create / link, cross-project member fetch, Test
  Type, Test Environments, requirement coverage links, generic custom fields,
  Test Repository folder create / rename / delete, and issue comments. Instance-
  specific shapes are flagged for verification against a live instance.
  (RND_P_4TFINT_05-236)
- **GNU GPL-3.0 license.**

### Changed
- **Test Calls** view shows per-caller sync progress and a toolbar aligned with
  the other views. (RND_P_4TFINT_05-227)
- **Dashboard** groups the Export / Refresh buttons and tiles the summary,
  coverage and trend panels into a compact layout. (RND_P_4TFINT_05-235)

### Fixed
- The requirement / precondition picker dropdown in the test detail was truncated
  by the panel's left border. (RND_P_4TFINT_05-223)
- The Bugs search returned an empty list on a live Jira, because the live bug
  list was not yet wired. (RND_P_4TFINT_05-220)

## [1.5.0] - 2026-06-19

### Added
- **Sub-task Test Executions.** Xray sub-task Test Executions (a Test Execution
  that is a Jira sub-task of a parent issue) now sync from Jira and sit alongside
  standalone executions: filter by Standalone or Sub-task, see the parent issue
  on the container card (it opens in the browser), and pick from a type-to-filter
  searchable dropdown that tints sub-task entries. (RND_P_4TFINT_05-216)
- **Jira color in text.** Description and step text containing Jira color macros
  (`{color:#hex}…{color}`) now renders in the proper color in the read view;
  editing still shows the raw macro so it round-trips back to Jira unchanged.
  (RND_P_4TFINT_05-217)
- **Defect tracking.** Raise a bug straight from a failed test in a Test
  Execution, browse every bug linked to the profile's tests in a new Bugs panel,
  and see a test's linked bugs (including ones in other projects) as clickable
  links on its detail panel. The defect project and issue type are configurable
  per profile. (RND_P_4TFINT_05-212)
- **Sort and filter controls.** The Requirements, Preconditions, and Bugs panels
  gain a sort control (pick a field, toggle ascending or descending). The Test
  Set / Plan / Execution picker can be filtered by keyword and status, and the
  execution member table sorts by column. (RND_P_4TFINT_05-213)
- **Cross-project traceability.** On the dashboard, the Execution filter narrows
  to the executions of the selected Test Plans, cross-project executions are
  surfaced by the cross-project filter, and a cross-project bugs list links
  defects filed in other projects to this project's tests. (RND_P_4TFINT_05-215)
- **Searchable pickers.** Adding a requirement or precondition (the bulk modals
  and the per-test "+ Link requirement" / "+ Add precondition" controls) and the
  dashboard traceability filters now have a type-to-filter search box, so long
  lists no longer mean scrolling. (RND_P_4TFINT_05-200)
- **Duplicate a step.** Each step in the detail panel has a Duplicate action that
  appends a copy on the same test, for both manual steps and call-test steps.
  (RND_P_4TFINT_05-204)
- **Clone a test.** A Clone action in the detail header drafts a new local test
  copying the source's fields and steps (call steps preserved) and opens the
  fresh draft for editing. (RND_P_4TFINT_05-206)
- **Spell check on test text.** The browser's native spell check is enabled on
  step Action / Data / Expected, descriptions, and summaries, flagging typos as
  you type, fully offline. (RND_P_4TFINT_05-201)
- **Sync Test Calls.** The Test Calls view has a Sync button that re-pulls steps
  for the known caller tests to refresh the call graph, without a full profile
  sync. (RND_P_4TFINT_05-207)
- **Open a test in Jira.** The test key in the detail panel header links to the
  test's real Jira issue, opened in the system browser. (RND_P_4TFINT_05-211)

### Fixed
- Committing changes no longer fails when a newly added step is reordered and
  then deleted before commit: the cancelled step's temporary id is pruned from
  the queued reorder, so the commit doesn't reorder a step Jira never created.
  (RND_P_4TFINT_05-203)

### Changed
- Lists sort Jira keys by their issue number numerically (KEY-2 before KEY-10
  before KEY-100) instead of as text, and the Browse grid defaults to newest
  first. The Preconditions and requirement lists, and the pickers they back,
  order newest first. (RND_P_4TFINT_05-202, RND_P_4TFINT_05-205)
- Bug sync now respects the profile's sync scope, pulling defects only for the
  in-scope tests instead of for every synced test. (RND_P_4TFINT_05-214)
- Per-view syncs (the Containers, Requirements, and Bugs tabs) now show their
  progress in the status bar with a stage label and item count, instead of
  appearing to do nothing while they run. (RND_P_4TFINT_05-218)

## [1.4.0] - 2026-06-14

### Added
- **Commit conflict management.** When a Test changed in Jira since you started
  editing it, commit now does a three-way merge: non-overlapping edits merge
  automatically and only genuinely overlapping fields stop you, resolved per
  field (keep mine / keep theirs) in a Base / Theirs / Mine table in the
  pending-changes dialog. Covers test fields, step content, step reorder/delete,
  and custom fields; a remotely deleted Test can be recreated as a new local
  Test. (RND_P_4TFINT_05-198)
- **macOS support.** Builds and runs on macOS as a universal `.app` (Apple
  Silicon + Intel) alongside Windows. The PAT is stored in the macOS Keychain
  (Windows Credential Manager on Windows). CI builds and publishes the `.app`
  on each release, with optional code-signing + notarization.
  (RND_P_4TFINT_05-199)
- **Manage Profiles modal.** A master-detail Manage Profiles dialog (with delete
  profile) in the top bar replaces the profile dropdown.

### Fixed
- **Create / Edit Profile** — the Project Key field accepts underscores, so Jira
  Data Center keys like `RND_P_4TFINT_05` / `RND_I_XXXXX_XX` validate correctly
  (previously only letters/digits were allowed). (RND_P_4TFINT_05-197)
- **Create / Edit Profile** — the Jira base URL is normalized (surrounding
  whitespace and trailing slashes stripped) and validated as a well-formed
  http(s) URL (or `demo`).

### Changed
- CI runs a build check (Windows + macOS + Go tests) on every pull request, and
  the release workflow now publishes both Windows and macOS artifacts.
- Frontend toolchain bumped (TypeScript 6, Vite) and GitHub Actions pin updates.

## [1.3.0] - 2026-06-12

### Added
- **Call-test steps.** A test step can now call another test (Xray "test call")
  instead of holding manual Action/Data/Expected content. Add one with
  **+ Call test** in the Steps header; it renders as "⮡ Calls KEY" and reorders,
  deletes, and commits like any other step. (Schema v19 adds `called_test_key`.)
- **Test Calls view.** A new tab mapping which tests call which: grouped by
  caller, broken/missing call targets flagged, call cycles detected (Tarjan SCC)
  and highlighted, a "calls" badge on caller rows in the Browse grid, plus
  pagination and expand-all / collapse-all controls.
- **Multi-select Sankey filters.** Both dashboard traceability diagrams filter by
  several requirements / Test Plans / Test Executions at once via a checkbox
  dropdown.
- **Cross-project execution filter.** The traceability Sankey gains a
  **Cross-project only** toggle that surfaces Test Plans in the current project
  whose runs live in a different project. Cross-project executions are
  auto-discovered during sync (seeded in demo; live wiring documented).
- **Per-view partial sync.** Requirements and Containers each get a **Sync**
  button to refresh just their data; the Dashboard gets a **Refresh**.
- **Open a covering test from Requirements.** Clicking a covering test in a
  requirement's coverage list opens its full detail in a slide-over.

### Fixed
- Committing a newly created test whose steps were reordered before commit no
  longer fails with a server error (HTTP 500); the steps are created in their
  final order and the stale reorder is cleared. Covered by a regression test.

### Changed
- The view tabs (Browse / Preconditions / … ) always sit on their own row,
  separate from New Test / More / Sync, at every window width.
- Installer switched from NSIS to **Inno Setup**.
- GitHub Actions pinned to commit SHAs and kept current via **Dependabot**
  (supply-chain hardening).

## [1.2.1] - 2026-06-11

### Fixed
- Step reorder failing with HTTP 400 — the reorder PUT now includes the step
  fields.

### Changed
- Requirements and Duplicates added to the View menu; themed "Discard all"
  confirmation dialog.

## [1.2.0] - 2026-06-11

### Added
- Duplicate detection with side-by-side step compare.
- Requirements & coverage (multi-phase): fetch requirements + coverage links,
  coverage view, link/unlink from the test detail, bulk-link from the grid,
  edit/delete requirement issues, sign-off audit export, dashboard coverage
  panel, and a dedicated requirement-traceability Sankey. (Store schema v17.)

## [1.1.1] - 2026-06-10

### Added
- Profile editing, bulk execution results, sample-data controls, and sync UX
  improvements.

## [1.1.0] - 2026-06-10

### Added
- Interactive test-case creation (the New Test panel).

### Changed
- CI release actions bumped to Node 24.

## [1.0.2] - 2026-06-09

Earlier baseline release (sync, fast browse/search/filter/sort, local editing
with on-commit sync, bulk operations, Test Sets/Plans/Executions, Test
Repository folders, preconditions, CSV/XLSX import & export, pytest scaffold,
statistics dashboard, diagnostics, light/dark themes, profile management).

[1.13.0]: https://github.com/veenone/task-activity-manager/releases/tag/xtm/v1.13.0
[1.12.0]: https://github.com/veenone/task-activity-manager/releases/tag/xtm/v1.12.0
[1.11.0]: https://github.com/veenone/task-activity-manager/releases/tag/xtm/v1.11.0
[1.10.0]: https://github.com/veenone/xray-testcase-manager/releases/tag/xtm/v1.10.0
[1.9.0]: https://github.com/veenone/xray-testcase-manager/releases/tag/v1.9.0
[1.8.0]: https://github.com/veenone/xray-testcase-manager/releases/tag/v1.8.0
[1.7.1]: https://github.com/veenone/xray-testcase-manager/releases/tag/v1.7.1
[1.7.0]: https://github.com/veenone/xray-testcase-manager/releases/tag/v1.7.0
[1.6.0]: https://github.com/veenone/xray-testcase-manager/releases/tag/v1.6.0
[1.5.0]: https://github.com/veenone/xray-testcase-manager/releases/tag/v1.5.0
[1.4.0]: https://github.com/veenone/xray-testcase-manager/releases/tag/v1.4.0
[1.3.0]: https://github.com/veenone/xray-testcase-manager/releases/tag/v1.3.0
[1.2.1]: https://github.com/veenone/xray-testcase-manager/releases/tag/v1.2.1
[1.2.0]: https://github.com/veenone/xray-testcase-manager/releases/tag/v1.2.0
[1.1.1]: https://github.com/veenone/xray-testcase-manager/releases/tag/v1.1.1
[1.1.0]: https://github.com/veenone/xray-testcase-manager/releases/tag/v1.1.0
[1.0.2]: https://github.com/veenone/xray-testcase-manager/releases/tag/v1.0.2
