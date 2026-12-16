# Getting started

This guide covers what every other guide assumes: connecting TAM to a Jira project, syncing it into the local cache, and the loop that takes a change from your screen to Jira.

## How TAM handles your data

Jira is the source of truth. TAM keeps a local copy of your project's issues, boards, sprints and reports, and reads from that copy, which is why the backlog and the board open instantly on a project of thousands of issues.

Nothing you do reaches Jira on its own. Editing a field, dragging a card, filling a sprint, drafting one, starting one, completing one, deleting one, drafting or releasing a release, drafting or deleting a component: each writes to the local cache and queues a pending change. Commit is what sends them.

A sync goes the other way, pulling what changed in Jira into the cache. Run one when you start work, and whenever someone else may have changed the project.

## Connect your first profile

A profile is one connection to one Jira project, and it is shared with Xray Test Manager: a project set up in either app is already set up in the other.

Until there is a profile, TAM shows a first-run screen in place of the views. Press **Create a profile** there, open **File → Profiles…**, or press **Manage** next to the profile picker, then fill in the form:

![The first-run screen, before any profile exists](images/getting-started-02-first-run.png)

- **Profile name**: any name you will recognise, for example `Platform team`.
- **Jira base URL**: the address of your Jira server, for example `https://jira.example.com`. Type `demo` here for a profile that runs on sample data.
- **Project key**: the key of the project you plan in, for example `PLAT`.
- **Personal Access Token**: a Jira personal access token. TAM stores it in the Windows Credential Manager, never in its database. **Show token** reveals what you typed.

To start a profile from one you already have, click **Copy** on its row in Manage Profiles, or pick it under **Start from** at the top of the new-profile form. The form opens with the name **Copy of <profile>** and fills in its Jira URL, project key, scope JQL, TLS settings, requirement issue type, detail freshness and Confluence settings, all of which you can change before saving. The copy also takes the settings the form does not show: the bug filing fields and cross-project sources XTM uses, the board and transition choices, and the Confluence token. Things a sync fills in, such as the Jira user, are not copied; the first sync fetches them.

The stored token is reused only while the copy points at the same Jira server, meaning the same scheme, host and port. Change the URL to another server and a **New token** field appears with a note that the copy needs its own token, and TAM refuses to save without one. If the other server is a mirror where your account and token are the same, tick **Keep the current token for the new server** instead. The option is off until you tick it. The Confluence URL and its token work the same way.

Editing a profile follows the same rule. Point its Jira or Confluence URL at another server and the form asks for a new token, and Save stays off until you enter one or tick the keep option. **Test connection** does not send the stored token to the new server either. Moving to another path on the same server keeps the token.

The rest are optional:

- **Scope JQL** narrows what syncs, for example `labels = team-a`. Anything the clause excludes never reaches the cache.
- **Extra projects** lists other Jira project keys this profile also covers, separated by commas, for example `OPS, WEB`. A sync then reads all of them: issues, issue types, releases, components, boards and permissions are kept per project. Removing a key drops that project's cached issues, releases and components, but keeps your drafts and any change you have not committed. A key that is not letters, digits and underscores starting with a letter stops the profile from saving. The other views are unchanged for a profile with no extra projects.
- **Requirement issue type** is the Jira issue type TAM treats as a requirement. Blank means `Requirement`. Changing it makes the next sync pull everything again.
- **Issue detail freshness (minutes)** is how long a cached issue detail is used before TAM asks Jira for it again. Blank means 10 minutes. **0** keeps details cached until you press Refresh, which is what to set if you work with no connection.
- **Confluence Rituals** and **Reports root page** are for the [Rituals](08-rituals.md) and [Reports](06-reports.md) views. Both can be added later.
- **Worklog space key** and **Worklog root page id** say where TAM keeps your worklog pages while Jira's worklog feature is turned off. Blank means the same place as the reports. See [Worklog](09-worklog.md#when-jiras-worklog-feature-is-off).

Press **Test connection** to check the URL and the token, then **Create profile**.

### Try TAM without Jira

A profile whose **Jira base URL** is `demo` runs on generated data and contacts no server. The profile name, project key and token can be anything. A yellow **DEMO** chip sits next to the app name while that profile is active.

Demo mode is a safe place to learn the loop: syncing, editing, dragging cards, committing and completing a sprint all work, on data nobody minds you breaking.

## Sync the project

Press **Sync** at the right of the top bar to pull what changed since the last sync. This is the everyday one, and it is also **File → Sync** or **Ctrl+R**.

**More → Full sync** fetches every issue again and drops the ones Jira no longer returns. It asks first, and if it fails partway the issues cached before it stay. Use it after changing the scope JQL or the requirement issue type, or when the cache looks wrong. It is **Ctrl+Shift+R**.

The status bar at the bottom shows progress while it runs, then the issue count and when it last finished. A count like `38 of 2,943 issues` means the scope JQL, or an issue type TAM does not sync, keeps the rest out.

When a sync fails, the whole bar turns into a red ribbon saying what Jira answered and what to change: the token, the Jira URL and project key, or nothing at all when Jira itself failed. It stays until the next sync, and **Help → Diagnostics** has the log.

**Refresh**, next to Sync, is narrower: it re-reads the view you are on and fetches issue details again. It takes the same lock a sync does, so the two cannot run at once.

### What your account may do

A sync also asks Jira what your token is allowed to do in the project. An action you do not have the Jira permission for is disabled, and hovering it names the permission to ask a Jira administrator for. When any permission is missing, the Backlog, Assigned to me, Worklog, Epics, Boards and Sprints views also say so in a line of text at the top, listing each missing permission and its project, so the reason is readable without a mouse:

| Jira permission | What it controls in TAM |
|---|---|
| Manage Sprints | Creating, editing, starting, completing and deleting a sprint |
| Schedule Issues | Ranking a card and moving it to a sprint |
| Create Issues | New issue, new subtask, bulk add and import |
| Edit Issues | Saving field edits in the detail panel |
| Transition Issues | Moving a card to another board column |
| Assign Issues | Changing the assignee |
| Link Issues | Adding a link |
| Work On Issues | Logging work |
| Edit Own Worklogs | Editing a worklog entry Jira holds |
| Delete Own Worklogs | Deleting a worklog entry Jira holds |
| Create Attachments | Attaching files |

TAM only disables what Jira said no to. Before the first sync, in demo mode, and for a card that belongs to another project, everything stays enabled and Jira decides at commit. If an administrator changes your permissions, sync again to pick the change up.

Column limits and creating a board are not covered: Jira does not report board administration through this check.

## The loop: edit, review, commit

When you have uncommitted work, a **N pending** button appears in the top bar.

1. Press it to open **Pending changes (N)**. Rows are grouped by issue, and each shows the field, the value before and the value after. A sprint drafted here, a card moved between columns, a sprint waiting to be completed, a release waiting to be created, edited, released, archived or deleted, and a component waiting to be created, edited or deleted all appear as rows of their own.

   ![The Pending changes dialog over the board, holding one status move](images/getting-started-01-pending.png)
2. **Discard** on a row throws that one change away. Nothing in Jira is touched. A draft issue, sprint or board asks first, because discarding it loses everything typed into it.
3. **Discard all** reverts everything, after a confirmation.
4. **Commit (N)** sends everything that can be sent. The number counts the changes Commit will push, the same unit as the count in the dialog title.

While Commit runs, a bar at the top of the dialog counts the changes sent so far against the total and names the issue it is pushing, so a long list shows how far it has got.

![The Pending changes dialog partway through a commit of 206 changes](images/getting-started-03-commit-progress.png)

After a commit, a banner reports what happened: what went, what failed, and what was held back.

### When Jira has moved on

If somebody changed an issue in Jira after you edited it here, Commit holds that issue back rather than overwriting their work, and shows a card with three columns: **Base** is the value when you edited, **Mine** is your edit, **Remote** is Jira now, and a Remote value that differs from Base reads "(changed)".

- **Override** pushes your value over theirs.
- **Keep remote** drops your edit, including a move of that card.

Changes to other issues in the same commit still go.

## Settings and housekeeping

- **File → Settings…** holds the **Report export folder**, where spreadsheets and decks are written.
- **More** in the top bar switches the theme between light, dark and the system setting.
- **Help → Diagnostics** shows the database paths, the build and the recent log, which is the first thing to collect when something misbehaves.
- **More → Take the tour** walks through the view you are on. **Take the first-run tour** walks through the whole loop: sync, plan, commit.
- **Ctrl+\\** shows or hides the navigation rail.
