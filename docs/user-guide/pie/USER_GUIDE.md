# Project Issue Explorer: User Guide

**Version:** 0.2.0 · **Platform:** Windows 10/11 (64-bit) and macOS ·
**Audience:** analysts who follow an issue across many Jira Data Center
projects.

Project Issue Explorer (PIE) is a desktop app for people whose work spans
several Jira projects. You give it a JQL filter and it lists what matches,
whichever projects those issues are in. PIE reads from Jira and never writes
to it. The one place it writes is Confluence, when you publish a cycle.

## What's new in 0.2.0

- **A menu bar, a light or dark theme, and a status bar** that shows how far a
  query has got.
- **Excel export** from every view, Results included.
- **New graphs on the Link map:** an issue graph you can walk through, a
  project network, and a layered flow by link type. The map can be narrowed
  to the projects you pick.
- **More on the Project map:** a Baseline view, a layered flow down to fix
  state, a Coverage matrix, and filters by baseline, project and key.
- **Views keep their state** when you switch tabs, and a case opened by
  mistake can be deleted.
- **Fewer surprises:** PIE asks before a saved query or filter replaces typed
  JQL, and keeps case notes when you move to another case.

See [`CHANGELOG.md`](../../../pie/CHANGELOG.md) for the full history.

## Menu bar and theme

The menu bar has three menus:
- **File** has Manage profiles, Jira fields, Run query (Ctrl+R) and Quit (Ctrl+Q).
- **View** switches tabs, from Ctrl+1 for Results to Ctrl+7 for Cycles. Its
  **Theme** submenu picks Light, Dark, or System to follow your operating
  system.
- **Help** has About. It shows PIE's version, the database it uses, the
  runtime and the number of profiles, in the same box TAM and XTM use. Paste
  it into a bug report.

![The Project map in the dark theme](images/window-01-dark-theme.png)

A menu item does nothing when the button it stands for would be disabled:
Run query needs JQL in the field, and Manage profiles and Jira fields wait
for a run to finish. While a dialog is open the menu items are ignored, so
close the dialog first.

The moon or sun button at the right of the top bar switches between light and
dark. PIE remembers the theme you pick, from either place, for the next time
it starts.

The window can't be made narrower than 1024 pixels or shorter than 640.
In a window narrower than 1280 pixels, the Link map's side panes get narrower
so the graph keeps its room.

## Status bar

The bar along the bottom of the window shows the profile in use, how many
issues the last run returned, when a saved query last ran, and the theme. While
a query runs, a progress bar takes the place of the count. It says what PIE is
doing, **Fetching issues** and then **Following links**, and how many of how
many it has done so far.

## Add a profile

A profile is how PIE reaches Jira. Choose **Manage profiles** in the top bar,
then **Create new profile**, and enter a name, your Jira URL and a personal
access token. PIE keeps the token in your operating system's credential
manager, not in its database. The same form has a Confluence part, used when
you publish a cycle (see Publishing to Confluence below).

![The first-run screen, before any profile exists](images/getting-started-01-first-run.png)

![Manage profiles with a demo profile open](images/getting-started-02-profile.png)

PIE's profiles are separate from the ones Task Activity Manager and Xray Test
Manager share, because they have no project key. You don't have to type the
connection again, though. When either app has a profile, the form for a new
PIE profile has a **Start from** list, and its **TAM and XTM connections**
group holds them. Pick one and PIE copies its Jira URL and token; you only give
the profile a name. The project is not copied, because PIE has none.

The copy is made once. If you later change the token in TAM or XTM, open the
PIE profile and enter the new one there too. Kiwi profiles and demo profiles
are not in the list, as they hold no Jira token.

The same list has a **PIE profiles** group for starting a new profile as a
**Copy of** one you already have; **Copy** on a profile's row in Manage
Profiles opens the form with that choice made and the name **Copy of <name>**. The copy takes its Jira URL, Confluence
settings, custom field names and saved queries, with their Keep links for
offline choice. A saved query's last run is not copied, because it came from
the source's Jira. The stored token is reused only while the copy's Jira URL
points at the same server, meaning the same scheme, host and port. Type
another server's URL and the form asks for a token of its own; **Keep the
current token for the new host** is unticked, and ticking it takes the source's
token for a mirrored server where the same account works.

Editing a profile follows the same rule. Change the Jira URL or the Confluence
URL to another host and Save stays off until you enter a token for it or tick
**Keep the current token for the new host**. A different path on the same host
is not a move, and PIE refuses a save that does neither.

![A new profile reusing the connection of a TAM profile](images/getting-started-03-reuse-connection.png)

You can keep several profiles, for example one for each Jira account, and switch
between them from the list at the top of the window. Manage profiles is the
same dialog TAM and XTM have:
- Pick a profile on the left to edit it. Its saved queries, cases and cycles
  stay. Leave a token field empty to keep the token already saved.
- The star marks the profile PIE opens when it starts. Click it again to clear.
- **Export** writes the profile to a file without its tokens. **Import from
  file** reads one back; open the imported profile and enter a token before
  running a query.
- **Delete** removes the profile, its tokens, saved queries, cases and cycles
  from this computer.

## Try PIE without Jira

Enter `demo` as the Jira URL to make a demo profile. It needs no token, and
the header shows a yellow DEMO chip while it is selected. A demo profile never
contacts Jira and saves nothing in the credential manager.

Demo answers every query with the same 63 invented issues in six invented
projects, because it has no JQL engine. There are two exceptions. `key in
(...)` returns just the issues it names, including one linked issue that a
plain query never lists. `filter = 99999` is refused, so you can see how PIE
shows Jira's message. Dates are counted back from today, so ages look the
same whenever you run it.

## Run a query

Every project filter in PIE is a box you can type into: Trace, Project map,
Statistics, Results, and the Network centre on the Link map. As you type, the
suggestions narrow to the projects whose key or name contains it, and picking
one applies it. The suggestion list opens when you click into the box. Use the
arrow keys and Enter to pick from it, or Escape to close it. Clear the box to
see every project again. Text that names no
project applies no filter, and the box says "No project matches".

![Results: the saved query bar, the folded JQL, the filters and the table](images/results-01-grid.png)

Paste JQL into the box and choose **Run**. The table shows each issue's key,
project, type, summary, status, priority and last update. A run that matches
nothing says so in place of the table.

The JQL box folds away. When you open a saved query it folds, and the query
shows on one line beside **JQL**. Click that line to edit it. **Run** works
either way. With no JQL yet, the box stays open.

The **Project**, **Status** and **Priority** filters above the table narrow
the rows without contacting Jira. Each lists only the values in the run, and
they combine. **Search** keeps the rows whose key, summary or project name
contains what you type. While any filter hides rows, PIE says how many it shows
of how many. A filter set to a value the next run no longer holds goes back to
All.

Click a column header to sort the rows by it, across every page. Click it again
to reverse the order. Empty values stay at the bottom either way. Export to
Excel writes the rows in the order on screen. The tables in Statistics sort the
same way.

Wherever PIE names a project, it gives the project's name with its key in
brackets, for example "Card Platform (ALPHA)". A saved query's run from before
PIE read project names shows the key alone until the query runs again.

Long lists come a page at a time: Results, the linked sets and project groups
in Trace, the Project map and the per-project table in Statistics. Below each
list, choose how many rows a page holds, move to the first, previous, next or
last page, or type a page number. When a filter or a new run leaves fewer
pages, PIE shows the last page that is left.

Each tab keeps what you set in it while you visit another: the filters,
search, page and ticked rows in Results, the view and filters in the Project
map and the Link map, the issue graph as far as you expanded it, and the case
or cycle left open. A new run keeps them too, where its rows still allow.
Switching to another profile starts every tab clean, and closing PIE forgets
them.

If Jira refuses the query, PIE shows Jira's own message and leaves the previous
results on screen. A query that names a saved filter with `filter = 12345` fails
as a whole if your account cannot see that filter, even when the filter is only
one part of the query.

When a query matches more than 2,000 issues, PIE asks before fetching them.
If you decline, it fetches nothing and the previous rows stay on screen. PIE
fetches at most 5,000 issues from one run. When a query matches more, the count
in the status bar says how many of the total it fetched, so narrow the query to
see the rest.

## Start from a Jira filter

**From a Jira filter** lists the filters you have starred in Jira, with their
JQL. Choose one to put `filter = <id>` into the JQL box. A run then follows
the filter as its owner changes it. Nothing runs until you choose **Run**, and
the JQL counts as unsaved until you save it.

![From a Jira filter, listing the starred filters and the Filter id box](images/query-01-jira-filter.png)

Jira lists only starred filters. To use a filter you have not starred, type
the number from its Jira address into **Filter id** and choose **Open**. If
Jira has no filter with that id that your account can see, PIE says so.
Demo has two starred filters and one more with the id 4300.

## Save a query

**Save as...** keeps the JQL in the box under a name, for the selected profile.
Pick it from **Saved query** later to get its JQL back, along with the rows,
Trace and Project map from its last run and the time of that run. Opening a
saved query does not contact Jira, so it works offline.

Running a saved query replaces its stored run. If you edited the JQL first, the
saved query keeps the edited JQL. Below the form, PIE says how many issues the
run added and dropped compared with the previous run; open the line to see
their keys. After an edit there is no comparison, because the two runs asked
Jira different questions. Only issues the query matched count, not the ones reached through
links.

JQL run while **Unsaved query** is selected is not stored. **Delete query**
removes a saved query and its last run, and deleting a profile removes all of
its saved queries.

Opening a saved query or a Jira filter puts its JQL in the box. If the box
holds JQL you typed and have not saved, PIE asks before replacing it. Choose
**Cancel** to keep your JQL and the query that was selected.

## Follow linked issues across projects

A run also follows the links your results have to issues in other projects,
and the links those have in turn, until no new issue turns up. PIE fetches
those issues even when your query did not match them. Links between issues in
the same project are not followed.

Issues joined this way form a linked set. **Results** lists only the issues
your query matched. The two other pages show the sets:

- **Trace** lists the linked sets on the left. **Key** above the list keeps
  the sets with an issue key that contains what you type. Pick one to see its issues
  project by project, with status, age and how each issue links to the others
  (for example "clones ALPHA-101"). An issue your query did not match is
  marked "Not in the query".
- **Project map** shows the same sets as a flow, a tree, a baseline graph
  and a coverage matrix, described below. Choose a key in any of them to open
  its set in Trace, where the set list opens on the page that holds it.

  ![Trace: the linked sets on the left and the set of ALPHA-101 by project](images/trace-01-linked-set.png)

A set is **out of step** when at least one of its issues is finished in Jira
(its status is in Jira's done category) and at least one is not. PIE is built
to find these sets, where a fix was made in one project but not in another. A Rejected
issue counts as finished, so a Rejected clone beside an open one is out of
step. A set is **in step** when its issues agree: all finished, or all still
open. Both pages can show only the sets that are out of step.

On a large run the Project map can also be narrowed to the sets you care
about:
- **Baseline** keeps the sets that reach a project under that baseline, or
  under none.
- **Project** keeps the sets that reach that project. Its list shows only the
  chosen baseline's projects.
- **Key** keeps the sets with a key that contains what you type.

The filters apply to Flow, Tree and Coverage together. A line says how many sets
are showing out of the whole run, and **Clear filters** brings them all back.
The counts above the map always describe the whole run.

Above the map, PIE counts the sets out of step, the issues in them that are
still open, the issues in linked sets and the baselines. **Flow**, **Tree** and **Coverage**
show the same sets three ways, and **Baseline** shows one baseline and what links to it.

![The Project map as a flow, from baseline to project to fix state](images/project-map-01-flow.png)

Both Flow diagrams work the same way. Boxes stand in layers from left to
right, and a line joins two boxes for the issues or links that pass through
both, its width and number giving the count.
- Choose a box to light every path through it and fade the rest. The panel
  on the right names the boxes it comes from and goes to, with counts.
  **Show everything** clears the choice.
- **Layers** on the left hides a layer, and the layers either side of it are
  joined directly. **Hide lines with fewer issues than** (or **links**) drops
  thin lines and any box left without one.
- Drag to pan, hold Ctrl and turn the wheel or use **+** and **−** to zoom,
  **Fit** to see everything, and **Re-layout** to lay the boxes out again.

- **Flow** draws each issue as a line from its baseline to its project to
  one of four states. *Fix missing* is an open issue in a set out of step: the
  fix was made elsewhere and still has to be made here. *Fixed, others behind*
  is a finished issue in such a set. *Fixed everywhere* and *Open
  everywhere* are issues in sets that are in step. The *Fix missing* box is
  outlined in red. The panel on the right counts the fix states of the box
  you chose, or of everything, and lists the issues still missing a fix;
  choose one to open it in Trace.
- **Tree** branches each baseline into its projects and each project into its
  issues, and says how many of a project's issues are finished. Choose a set
  in the list beside it to mark its issues in the tree. Tick **Group by
  status** to fold each project's issues under one node per status, with its
  count. Click a status to open it. Untick it to list every issue again.
- **Baseline** puts one baseline in the middle. Its issues sit inside a
  dashed boundary, each derived project in a smaller group inside it, and the
  issues of other projects linked to them sit outside, grouped by project.
  - Pick the baseline, a **Version** (its Fix Versions) and, to compare, a
    second version under **Compared with**. A run saved before PIE read Fix
    Versions shows none until you run it again.
  - **Inside the baseline**, **Crossing its boundary** or **Both** chooses which
    links are drawn, and the list below hides a link type.
  - Click an issue to trace it. **Blocker chain** lights up every issue that
    blocks it, then what blocks those, and so on; **Impact** lights up what it
    holds up instead. Only "blocks" links are followed: clones, duplicates and
    relates-to say nothing about which issue waits for which. The chain is
    listed on the right; **Clear the trace** ends it.
  - With **Only issues with links out** ticked, issues inside with no link out
    of the baseline fold into "+ N more" per project. Click one to open it.
  - The right-hand panel counts the baseline's health for the version: issues
    inside, the share finished, issues blocked from outside the baseline,
    external dependencies, linked sets out of step and the median age of open
    issues. With a second version chosen, each number shows its change, in red
    when it is worse.
- **Coverage** has a row for each set and a column for each project, the
  projects grouped under their baselines.
  - A cell holds the set's issue in that project: green when it is finished,
    amber when it is open. Hover over a key to see its status.
  - A red hatched **gap** is a project of a baseline the set reaches through
    another of its projects, with no issue of its own. That is usually a fix
    still to be made there. A dot means the set never reaches that baseline,
    so nothing is missing. Projects under no baseline never show a gap.
  - The **Coverage** row gives each baseline project's share of the sets that
    reach its baseline. **Covered** says how many of a set's baseline
    projects it has an issue in.
  - **State** is *Fix missing* when the set has a gap, *Fixed, others behind*
    when it is out of step, and otherwise *Fixed everywhere* or *Open
    everywhere*.
  - **Gaps only** keeps the sets with a gap. **Sort** puts the least covered
    sets first.
  - With no baselines set there are no gaps, and the matrix lists each set's
    issues by project.

  ![The Coverage matrix, with gaps hatched in red](images/project-map-04-coverage.png)

  ![The Baseline view with its health figures on the right](images/project-map-03-baseline.png)

  ![The Project map as a tree](images/project-map-02-tree.png)

Following links stops when a run reaches 5,000 issues in all, and PIE says so.
If Jira refuses one of the searches for linked issues, PIE shows Jira's
message and keeps your results, but the sets may be incomplete.

### Baselines

**Baselines** on the Project map keeps your own mapping of Jira projects for
the selected profile: which projects are product baselines, and which projects
were derived from each. Type a project key (the list offers Jira's projects by
key and name) and choose **Add baseline**, then add descendants under it. A
project sits under one baseline at most, and a baseline cannot be a
descendant; PIE says where a project already sits if you try. **Remove
baseline** asks first and takes its descendants out of the mapping with it.
Nothing in Jira changes.

![The Baselines dialog with two baselines and their descendants](images/project-map-05-baselines.png)

With at least one baseline, the Project map orders its columns by baseline:
each baseline, then its descendants, under a header naming the baseline.
Projects under no baseline come last, under **No baseline**. The mapping is
separate from the Product base field, which Statistics still reads from each
issue.

### Link map

The **Link map** tab counts the links between projects by type. Each row is
the project a link starts from and each column the project it points to, read
in Jira's outward wording: a row of Reader Firmware with "Cloners 2" under
Card Platform means two Reader Firmware issues clone Card Platform issues. A
type worded the same both ways, such as "relates to", has no direction, so
its link shows under whichever end Jira calls outward.

The list on the left names every link type in the run with its outward and
inward wording and its count. Untick a type to hide it, or use **All** and
**None**. Links between issues of one project are hidden until you tick
**Show links inside one project**. Links to issues PIE did not fetch are
hidden while **Only links where both ends are in the run** is ticked; untick
it to count them under the project in their key.

Choose a cell to list its links below the grid, with each end's status and
the summary of the issue the link starts from. The button beside the title
switches to the other direction and says how many links it has. Choose a key
to open it in Trace. A run saved before PIE kept link direction asks you to
run the query again.

The grid's top-left cell has **Key** and **Name**. They put the rows and
columns in order of project key or project name. Click the same one again to
reverse the order. The export follows it.

To narrow the Link map, type into **Add a project** above the link types and
press Enter, or pick from the suggestions. Once you have chosen some projects,
the grid, Flow and Network keep only the links between them. Remove a project
with the × on its chip. **Key** keeps the links with an end whose issue key
contains what you type.

On a large run the grid scrolls both ways. The column headers and the project
column stay in view. A column shows the project key, and hovering over it
shows the name. A cell gets darker the more links it holds, and the last
column totals each row.

**Grid**, **Flow** and **Network** at the top right switch how the links
are drawn. The link type filters and the two tick boxes on the left apply to
all three views.
- **Flow** runs each link from the project it starts in, through its link type,
  to the project it points to. Its lines take the colour of their link type.
  Type into **Left side** to keep only the links starting in the projects you
  choose.
- **Network** puts one project in the middle, the busiest at first, with the
  projects it links to in a ring around it. Each box shows the project's key,
  how many of its issues are in the run, and its name. There is one line per
  link type between two projects, coloured by type, with its count on it; a
  thicker line has more links, and the arrow points the way the links go. A
  type worded the same both ways, such as "relates to", has no arrow.
  - Type a key or name in **Centre on a project**, or choose a project and
    then **Centre here**, to move the centre. **‹ Back** and **Forward ›**
    step through the projects you centred on.
  - Choosing a project shows on the right how many of its issues are in the
    run, its links out and in, and every project it links to by type.
    Choose one of those linked projects to centre on it, with the mouse or
    the keyboard.
    **Show its issues** opens **Issues** at that project's busiest issue, and
    **Open in Grid** shows the grid for it and the projects it links to.
  - **Relationships** hides a link type and counts each one. **Two rings**
    adds the projects linked to the ring, dashed. **Hide lines with fewer
    links than** drops thin lines. On a busy project each ring draws the 24
    projects with the most links; the panel on the right names them all.
  - Drag to pan, hold Ctrl and turn the wheel or use **+** and **−** to zoom,
    and **Fit** to see everything. Changing a filter lays the graph out again.

  ![The project network centred on ALPHA](images/link-map-03-network.png)

  ![The issue graph centred on ALPHA-104, with its details on the right](images/link-map-04-issues.png)

  ![The Link map flow, coloured by link type](images/link-map-02-flow.png)

![The Link map grid: links counted from one project to another](images/link-map-01-grid.png)

  **Projects** and **Issues** above the diagram switch between projects and
  the issues themselves. **Issues** draws each issue as a box with its key, a
  short summary and a border coloured by status. Each relationship is one
  line, coloured by link type, with an arrow from the issue that does it to
  the one it is done to ("blocks", "clones", "parent of"). "relates to" is
  dashed and has no arrow. A dashed box is an issue outside the run, and
  **+3** on a box says three of its links are not drawn yet.
  - The graph is laid out in rings around a centre issue, at first the run's
    issue with the most links. Press Enter on a key in **Find an issue**, or
    choose **Centre here** in the panel, to lay it out around that issue
    instead.
  - Click an issue to move to it. The panel on the right shows its fields, its
    links by type and, for an issue fetched from Jira, when it was fetched.
    **Expand links** draws its linked issues, 50 at a time. **Open in Trace**
    and **Open in Jira** open it there.
  - **‹ Back** and **Forward ›** step through the issues you visited, and the
    line beside them shows the path.
  - **Find an issue** looks among the issues drawn by key or summary. Type a
    full key, such as ABC-120, and press Enter to fetch one that is not drawn
    and put it at the centre.
  - The **Relationships** list hides a link type, and **Show** hides issues
    outside the run or finished issues.
  - Drag to pan, hold Ctrl and turn the wheel or use **+** and **−** to zoom,
    and use **Fit** to see everything. **Re-layout** arranges the boxes again.
    Changing a filter lays the graph out again and fits it to the window.
  - The graph holds at most 300 issues and says so when it is full.

  Issues outside the run are fetched from Jira and kept on this computer.
  When Jira cannot be reached, the graph opens and expands from what is kept,
  each issue says when it was fetched, and the status bar says PIE is offline
  until Jira answers again. To have a saved query's linked issues ready before
  you go offline, open it and tick **Keep links for offline**: each run then
  also fetches the issues one link away. It is off by default, because on a
  large run it costs more Jira searches.

**Refresh links** at the top of the list fetches the linked issues again
without running the query. Your query's own rows stay as they were. For a
saved query the refreshed run is stored, so it is what PIE shows next time.
If Jira fails partway, PIE keeps the run it had and says why.

## Statistics

The **Statistics** page counts the run on screen without contacting Jira. Only
issues your query matched are counted. Issues reached through links count only
towards how far an issue reaches.

![Statistics over a run: the four figures, the charts and the per-project table](images/statistics-01-view.png)

The numbers at the top are:

- how many issues are not finished, and their median age in days
- how many issues reach more than one project, meaning their linked set spans
  more than one project
- how many reach more than one product base (see below)
- how many linked sets are out of step

Three charts show issues created per month, the ages of unfinished issues, and
how many projects each issue reaches. A table below them gives each project's
issues, unfinished issues and median age. Another table lists each finished
status with its issue count and its median time from creation to resolution.
Closed and Rejected are listed apart, because a rejection is not a fix. Jira
gives Corrected issues no resolution date, so Corrected is counted but has no
time. An issue with no resolution date never enters a median, and a median
with nothing to measure shows as a dash.

The **Project** and **Created** filters apply to every number on the page.

## Jira fields

Jira has no product base or client fields of its own, so you tell PIE which
custom fields hold them. Choose **Jira fields** and enter each field's name as
Jira shows it:

![The Jira fields dialog](images/settings-01-jira-fields.png)

- **Product base**, counted on the Statistics page. A field with several
  options gives an issue several product bases.
- **Client visibility**, an option such as how likely a customer is to see
  the problem. Results gets a column and a filter for it.
- **Client impact**, free text about what the customer saw. It shows in the
  issue's details.

PIE checks every name against Jira's field list when you save. If one is
missing in Jira, or two custom fields share it, PIE says which and saves none
of them. Leave a name empty if the profile doesn't use that field. Each
profile keeps its own names, and deleting the profile deletes them.

The fields are read when a query runs, so run the query again after a change.
Until a product base field is set, Statistics leaves product bases out. Demo
has invented fields named **Product base**, **Client visibility** and
**Client impact**.

## Open cases

A case is an issue you have picked for analysis. PIE never opens one by
itself. Tick the rows you want in Results, or the box in the header for every
row on the page, and choose **Open N as cases**. An issue that already has a
case keeps it, with the date it was first opened.

![Three rows ticked in Results and the Open 3 as cases button](images/cases-01-open-from-results.png)

Rows with a case show **Case**, and the **Case** filter shows all rows, only
those with a case, or only those without. Cases are kept on this computer for
the profile and survive a restart and a new run. When a run doesn't match an
issue that has a case, the case stays, and PIE lists its key above the views.
Deleting the profile deletes its cases.

## Work on a case

The **Cases** tab lists your cases, with or without a run on screen. Each one
shows its summary when the run on screen holds the issue, and how many of its
projects have a verdict and how many are affected. Choose a case to open it;
until you do, the right side asks you to.

![A case with its notes and a verdict for each project](images/cases-02-case-page.png)

A case has notes and a list of projects to assess. PIE saves the notes when
you leave their box, so they are kept if you open another case or tab, and
**Save notes** saves them on the spot. **Add projects** searches Jira's project list by key or name.
Tick the projects you want and add them. A project starts at *not assessed*.

![Add projects, with three projects ticked](images/cases-03-add-projects.png)

For each project, pick a verdict: *not assessed*, *investigating*,
*affected* or *not affected*, and give a reason if you like. PIE stores the
verdict as soon as you pick it, and a reason when you leave its box, with the
time either was set. **Remove** takes a project and its verdict off the case,
after asking.

Projects you often assess together can be saved as a group: tick them and
choose **Save as group...**. Choosing a group in the picker ticks all its
projects. Deleting a group leaves the cases that used it as they are.

**Delete case** removes a case opened by mistake, after asking. Its verdicts
and evidence go with it, and its key leaves the list above the views. Cycles
taken before keep their own copy of it.

Cases, verdicts and groups stay on this computer until you delete them or the
profile. PIE never sets a verdict by itself and writes nothing to Jira.

### Evidence

Below the projects, **Find evidence** reads the case's issue from Jira and
suggests evidence for other projects:

![Suggested evidence for a case, grouped by project](images/cases-04-evidence.png)

- its links to issues in other projects, labelled with the link's own words
  (for example "is cloned by"). These are strong evidence.
- other projects with a component or fix version of the same name. A shared
  name may be a coincidence, so these are marked weak.
- issues of the same type that match the phrases you type, one phrase per
  line. Each phrase is searched in quotes. These are marked weak too, and a
  phrase can't contain a double quote.

Accept or dismiss each suggestion. Running **Find evidence** again adds what
is new and keeps what you decided about the rest. You can also add a note or
an issue key by hand for any project on the case, and remove what you added;
PIE asks before it removes one.
Phrases and a note or key you have typed but not added stay with the case
when you open another case or tab, until you close PIE.
Evidence for a project not yet on the case shows a button that adds it.

Evidence helps you decide a verdict but never changes one. Demo has links,
components, a fix version and summaries for every kind to find: try
ALPHA-101 with the phrase "retry counter".

### Cases by project

**Grid** on the Cases tab puts every case against every project on any case.
Each cell gives that case's verdict for the project, or a dash when the
project is not on the case. The last row counts how many cases have affected
each project. Choose a case's key to open it in the list. **List** goes back.

![The grid of cases against projects](images/cases-05-grid.png)

## Export to Excel

Results, Trace, the Project map, the Link map, Statistics, Cases and a cycle
on the Cycles tab each have **Export to Excel**. It asks where to save, then writes
an .xlsx of what the view is showing, with its filters applied:
- **Results** writes every row its filters leave, across all pages, in the
  table's columns.
- **Trace** writes the linked sets it lists, one issue per row.
- **Project map** writes its coverage matrix, with the coverage row first,
  and the same sets one issue per row. Gaps only and Sort do not change it.
- **Link map** writes its grid and every link the grid counts.
- **Statistics** writes the headline numbers and both tables, for the project
  and time range you chose.
- **Cases** writes every case with each project's verdict and reason.
- **A cycle** writes what changed since the last published cycle, and its
  cases.

Each sheet has a bold header row that stays in view and a filter on every
column. Counts are stored as numbers, so Excel can sum and sort them. If you
cancel the Save dialog, nothing is written.

When the file is written, the status bar says where it went. If writing fails,
the status bar turns red and says why. Choose **Dismiss** to clear either.

## Cycles

A cycle is one reporting period, such as a week or a release. **New cycle**
on the Cycles tab asks for a name and keeps a copy of every case with its
projects, verdicts and reasons. Verdicts you change afterwards do not change
the cycle, so it still says what was true when you took it.

![A cycle: what changed, and its grid of cases against projects](images/cycles-01-view.png)

Choose a cycle in the list to see what changed since the last cycle published
before it: the cases that are new, the cases that are gone, and each project
whose verdict moved, with what it was and what it is now. A project taken off
a case shows as removed. A cycle with no
published cycle before it counts every case as new. Below the changes is the
cycle's own grid of cases against projects.

Until a cycle is published, **Take again** replaces its copy with the cases as
they are now, and **Delete** removes it. Both ask first, because neither can be
undone.

### Publishing to Confluence

The Confluence part of the profile's form in **Manage profiles** takes the Confluence URL, the space
key and the id of the page the reports go under. Leave the page id empty to put
them at the top of the space. The token goes to the operating system's
credential store, never to PIE's database. Leave the token field empty to keep
the token you saved before. A new URL needs its own token, and PIE
forgets the pages it wrote on the old one.

**Publish** writes the cycle to a page called "Impact report:" followed by the
cycle's name. The page has the change counts, the cases by project grid, and
each case's verdicts with their reasons. After that the cycle is published:
**Take again** and **Delete** go away, and the next cycle is compared with
this one.

PIE asks before it writes in two cases. The first is a page with that title
that PIE did not write. The second is a page someone edited in Confluence
after PIE published it. Say no and nothing changes. **Publish again** updates
the same page. If the page was deleted in Confluence, PIE writes a new one.

## Issue details

Choose an issue's key in Results to open its details beside the table: its
summary, project, status, priority, client visibility and the full client
impact text. **Close details** or Escape closes them.

![Issue details open beside the Results table](images/results-02-issue-details.png)

Only a saved query's last run is kept. Other results are gone when you close
PIE or run another query, and PIE needs a connection to Jira to run one.
