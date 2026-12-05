# Agile Suite: overview (draft)

Status: draft. The name and the place of each app are decided (see
Decisions); the wording below is still a proposal. The repository has been
called `agile-suite` since the monorepo was set up, but nothing so far says
what the suite is to a user. This page is that definition. It is the source for
the suite landing video and, later, for a landing page.

Every statement under "What is true today" comes from the app READMEs, user
guides and changelogs. The statements under "Proposed wording" are new and
need a decision.

## What is true today

### The three apps

| App | Version | Who it is for | What it does |
|---|---|---|---|
| Task Activity Manager (TAM) | 1.2.0 | Scrum masters, product owners, team members | A project's backlog, epics, boards, sprints, releases, components, reports, dashboards, rituals, dependencies and your own worklog |
| Xray Test Manager (XTM) | 1.12.0 | QA teams whose projects hold 10,000 or more Xray test cases | Browse, bulk edit, import and export tests; test sets, plans and executions; requirements, coverage and traceability |
| Project Issue Explorer (PIE) | 0.2.0 | The Quality team: analysts who follow an issue across many projects | Run a JQL filter across projects, trace linked issues, map them by project and link type, assess cases, publish cycles |

All three are desktop apps for Jira Data Center, on Windows and macOS.

### What they have in common

- **Jira stays the source of truth.** Each app reads from Jira into a local
  store on the user's machine and works from that copy.
- **TAM and XTM write only on Commit.** An edit is kept as a pending change,
  reviewed in one dialog, and sent when the user commits. A conflict holds
  back only the issue it concerns. XTM's Components view is the one exception
  and writes at once.
- **PIE never writes to Jira.** The only thing it writes outside the computer
  is the Confluence page of a cycle the user publishes.
- **Tokens live in the operating system's credential store**, never in the
  database or an exported profile.
- **Demo mode.** In each app, a profile whose Jira URL is `demo` runs on
  generated data and contacts no server.
- **One look.** Since TAM 1.2.0, XTM 1.12.0 and PIE 0.2.0 the apps share their
  dialogs, pager, status chips, top bar, first-run screen, About box and the
  light and dark themes.
- **Excel and Confluence.** Every app exports to Excel. TAM and XTM also import
  from it. TAM publishes rituals and reports to Confluence, and PIE publishes
  cycles.

### Where they connect

- TAM and XTM share their profiles: a project set up in one is set up in the
  other.
- A TAM issue lists the Xray tests that cover it, for a project that uses XTM
  alongside TAM.
- PIE keeps its own profiles. It starts from a JQL filter, not from one
  project, so a profile there has no project key. A new PIE profile can copy
  the Jira URL and token of a TAM or XTM profile (PIE 0.2.0, #673).

### Where they differ

- TAM and XTM each work inside one Jira project per profile. PIE works across
  projects.
- XTM also reads Kiwi TCMS and Zephyr as test backends. TAM and PIE read Jira
  only.
- Each app is released on its own, under its own tag prefix and version.

## Proposed wording

These lines are what the landing video says. Change them here first.

- **Name:** Agile Suite (decided).
- **One line:** Three desktop apps for teams who run their work in Jira Data
  Center.
- **The three jobs:** plan the work (TAM), test it (XTM), follow issues across
  projects (PIE).
- **The shared promise:** fast local views, Jira as the source of truth, and
  nothing sent until you commit.

## Decisions

Confirmed by the maintainer on 2026-12-05.

- **Agile Suite is the name users see.** When the three apps are integrated,
  the suite becomes the entry point a user starts from. Until then each app
  is still installed and opened on its own.
- **PIE is an equal third app**, presented with the same weight as TAM and
  XTM.
- **XTM is part of the product**, not a companion to it.
- **The suite gets its own version**, later. Until then the apps keep their
  own versions and release tags.
- **The entry point holds what the apps share**, such as profiles and the
  theme. It is more than a launcher.
- **PIE shares the Jira connection** with the other two: the URL and the
  token. It does not share the project, because PIE starts from a JQL filter
  and has no root project to save.

## Open questions

1. What does the suite version count: the entry point alone, or a set of app
   versions released together? The maintainer expects it soon.
2. PIE copies the connection once. Following a token changed in TAM or XTM
   needs a profile's connection stored apart from its project, which is work
   for the entry point.

## Material for the landing video

- The storyboard, diagram and built video are kept outside the repository,
  because the video files are too large for it.
- Screenshots: taken from the three user guides under `docs/user-guide/`. No
  new screenshots were needed.
- Each app has its own onboarding video built the same way. The suite video
  ends by pointing to them.
