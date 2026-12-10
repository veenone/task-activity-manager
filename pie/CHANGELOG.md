# Changelog

All notable changes to **Project Issue Explorer** are documented here.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).
The version is single-sourced in `wails.json` (`info.productVersion`).

## [Unreleased]

### Added

- **Start from** offers a **Copy of** any PIE profile, with its Confluence settings, field names and saved queries. The token is reused only on the same Jira server (#698).

### Security

- Editing a profile so its Jira or Confluence URL points at another server asks for a new token unless you tick **Keep the current token for the new server**, which is off by default and meant for a mirror where the account is the same. A path change on the same server no longer asks for one. Copying a profile offers the same option (#714).

### Changed

- Publishing a cycle runs through the shared one-way publisher in core, which
  XTM uses too (#697). Nothing changes in how PIE publishes. The message for a
  Confluence URL without a space key now reads "enter the space key the pages
  go to".

## [0.2.0] - 2026-12-06

### Added

**The window**
- A menu bar like TAM's (File, View, Help) and a light or dark theme, from the
  View menu or the button in the top bar. PIE remembers the choice (#433).
- A status bar that shows how far a running query has got, and the result of
  an export (#452).
- The suite's About box, with the version, the database and the runtime to
  paste into a bug report (#450).
- Manage profiles as a dialog, a profile picker, sorting on the lists, and
  charts over a run (#453, #454, #455).
- The same first-run screen TAM and XTM show when there is no profile. Its
  button opens Manage profiles (#643).
- A new profile can reuse the Jira connection of a TAM or XTM profile: pick it
  under **Reuse connection from** and PIE copies its Jira URL and token. The
  project is not copied, and a token changed later in the other app has to be
  entered in PIE as well (#673).
- Each view keeps its filters, page, selection and sub-view when you switch
  tabs, until you switch profile (#546).

**Excel**
- Every view exports to Excel, Results included (#441, #450).

**Link map**
- An Issues level on the Network: issues and their links as a graph you can
  expand, walk back and forward through, filter and search. It works
  offline (#464).
- The project network, the flow and the grid. The network is drawn the same
  way as the issue graph and can be centred on any project; the flow is a
  layered diagram, From project › Link type › To project, coloured by link
  type (#437, #473).
- A chooser that narrows the map to the projects you pick, and links you can
  refresh on demand instead of on every run (#435, #444).

**Project map**
- A Baseline view: one baseline at the centre, what links into it, the blocker
  chains and impact through it, and its health for one Fix Version against
  another (#465).
- The Flow is a layered diagram, Baseline › Project › Fix state. Clicking a box
  lists its fix states and the issues missing a fix, each opening in
  Trace (#473).
- The Table becomes a Coverage matrix of baselines against projects (#473).
- Filters by baseline, project and key, with project filters you can type
  into (#439, #444).

**Cases**
- A case opened by mistake can be deleted, with its projects, verdicts and
  evidence (#549).

### Changed

- The Link map is fast on a run of a couple of thousand issues, to reach and to
  use (#431).
- The window cannot be made smaller than 1024 by 640, and the panes beside the
  graph shrink with the window so the canvas keeps its room (#552).
- Results, Cycles, Evidence and Cases say when they are empty or still
  loading, where they used to stay blank (#550).
- Labels are in sentence case, loading text uses a real ellipsis, and panels
  no longer carry a stripe down the left edge, as in TAM and XTM (#641, #642).
- Small fixes from the 2026-11-20 UI audit, among them Escape in a dialog no
  longer closing the issue panel behind it as well (#553).

### Fixed

- The graphs lay out when they first appear and again on every option change,
  instead of piling every node in one place (#469).
- The graphs redraw in the new colours when the theme switches (#551).
- Opening one saved query and then another quickly no longer leaves the first
  one's rows on screen under the second.
- Case notes and the evidence panel's typed text survive a switch to another
  case or tab.
- Choosing a saved query or a Jira filter asks before it replaces JQL you
  typed.
- Publish and Take again on a cycle can no longer be clicked twice while the
  first call is out, and Take again asks before it replaces the cycle's cases
  and verdicts (#548).
- The menu shortcuts check what their buttons check: Ctrl+R needs JQL, Manage
  profiles waits for a run, and nothing fires while a dialog is open (#547).
- Removing evidence you added by hand asks first (#549).

## [0.1.0] - 2026-11-09

The first release. PIE reads Jira and never writes to it. The only thing it
writes outside your computer is the Confluence page for a cycle you publish.

### Added

**Queries**
- A profile per Jira instance, with the token in the operating system's
  credential store (#381). A demo profile with seeded data needs no Jira (#390).
- Run a JQL filter across projects, then save it and keep its last run. PIE
  opens with the last run's rows and says which issues came or went since the
  run before (#394).
- Start from a starred or numbered Jira filter (#404). Fold the JQL field away
  once the query is set (#414).
- Results filters by project, status and priority (#400), long lists in pages,
  and project names next to their keys (#398).
- Name the client visibility, client impact and product base fields for each
  profile, and read an issue's details beside the list (#396, #402).

**Looking across projects**
- Trace linked issues across projects and see which sets are out of step:
  some issues finished and some still open (#392).
- Statistics over a run (#396).
- A Project map as a table, a flow and a tree (#418), with product baselines
  you map by hand (#416). A Link map by link type (#419).

**Cases**
- Open cases from Results rows (#406). A case page lists the projects to
  assess, each with a verdict and a reason (#408).
- Find evidence for a case, then accept or dismiss it (#410).
- A grid of cases against projects (#412).

**Reporting**
- Cycles keep a copy of every case and its verdicts, and show what changed
  since the last published cycle (#423).
- Publish a cycle to Confluence under a page you choose. PIE asks before it
  takes over a page it did not write, or writes over an edit made in
  Confluence (#425).
