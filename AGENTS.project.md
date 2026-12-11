# agile-suite Project Instructions

Read `AGENTS.md` first. Contracts, project rules, verification, playbooks.
The sanctioned path is the only path; a bypass is a bug even when it works.

Monorepo: four Go modules (`core`, `tam`, `xtm`, `pie`) tied by `go.work`, four npm
workspaces (`frontend/core`, `tam/frontend`, `xtm/frontend`, `pie/frontend`).

## Architecture contracts

### Credentials
Owns: storage and retrieval of every backend token (Jira PAT, Confluence PAT, Kiwi).
Path: the credential store reached through `core/profile`; ids from `ConfluenceCredentialID` and its siblings.
Never: a token in SQLite, in profile JSON, in an exported profile, or in a log line.
Gate: `frontend/core/src/instruction-gate.test.ts` (no token literal written to a database or log call); review for the rest.

### Store schema and purge
Owns: SQLite schema, migration order, and everything a profile owns locally.
Path: migrations in `core/store`. TAM deletes a profile through two `PurgeProfile` implementations that partition its tables (`tam/internal/issuerepo/state.go` sweeps issue data, `tam/internal/boardrepo/boardrepo.go` sweeps board data), and a board through `RemoveBoards`. XTM has one list, `profileScopedTables` in `xtm/internal/testrepo/purge.go`, and no board.
Never: a profile-keyed table named in no purge list of its own app; a board-keyed table absent from `RemoveBoards`, `ritual_document` excepted for the reason recorded on it; a column added to an existing table without a migration entry.
Gate: `frontend/core/src/instruction-gate.test.ts`, which reads both apps' schemas. It checks the list, not the deleting: XTM also has `TestPurgeProfileLeavesNoProfileRowBehind`, which seeds every profile-keyed table from the live schema and proves the rows go. The gate covered TAM alone until #272, by which time 25 of XTM's 40 profile-keyed tables had never been swept.

### Generated bindings
Owns: the Wails binding layer, `tam/frontend/wailsjs` and `xtm/frontend/wailsjs`.
Path: regenerate with wails generate module from the app directory.
Never: hand-edit a file under a `wailsjs` directory.
Gate: CI regenerates and runs git diff --exit-code; three of the six most fix-churned files in this repo live here.

### Module privacy
Owns: what one module may import from another.
Path: shared code goes through `core`; an app module's `internal/` is private to it.
Never: importing `tam/internal` from `xtm`, or `xtm/internal` from `tam` or `core`.
Gate: `frontend/core/src/instruction-gate.test.ts` (zero cross-module internal imports).

### Frontend logging
Owns: diagnostics reaching a developer from the frontends.
Path: surface failures through component state and the error text the view already renders; the Go side logs through `log`.
Never: `console` calls in a workspace `src` tree.
Gate: the ratchet holds eslint_no_console.

### UI copy
Owns: user-visible strings in both frontends.
Path: plain text in the component that renders it.
Never: an em dash in a user-visible string.
Gate: the ratchet holds ui_em_dashes; comments and docs are exempt.

### Colour and type in CSS
Owns: the colours and font sizes a stylesheet sets.
Path: the tokens in `frontend/core/styles/tokens.css`, through `var(--token)`.
Never: a hex colour or a `px` font size written into a rule. A colour that is
not a token cannot follow the theme, and one of the two themes will be wrong.
Gate: the ratchet holds hardcoded_hex and hardcoded_px_font. Both strip CSS
comments before counting, so an issue reference like `(#170)` is not read as a
colour; it was, six times, before anyone noticed.

### Modals
Owns: dialogs, overlays, and their stacking against the app chrome.
Path: the primitives in `frontend/core/src/components/Modal.tsx` and the `useConfirm`, `usePrompt`, `useNotice` hooks beside it.
Never: bespoke modal, overlay, or backdrop markup in an app workspace.
Gate: the ratchet holds bespoke_modals; four fixes have been spent on modal layering and backgrounds.

### Worklog record
Owns: the history of a user's worklogs on a profile whose Jira instance has the worklog feature disabled. Jira cannot hold these entries, so the user's own time records must live elsewhere.
Path: the `worklog_entry` table in the local store, written by the worklog write paths and mirrored to one Confluence page per user per year through `core/confluence.Publish`. Jira remains the record for worklogs on instances where the feature is on.
Never: a worklog kept only in the journal or the local store when the feature is on and Jira is reachable, unless its push is still pending; a page write that did not parse the page it replaces; a worklog page holding a token.
Gate: review. The page codec and the merge get their own tests when they land (P2).

### Family rows
Owns: how a row shows that it is a subtask of another row, in every table and tree.
Path: `RowLead` in `frontend/core/src/components`, the `--subtask-indent` token, and `familyPlace` in `tam/frontend/src/lib/issueFamilies.ts` for deciding whether a row is a root, a child, or a child whose parent is not drawn.
Never: an indent, a branch glyph, or a parent marker written into one table's own rules or markup.
Gate: `tam/frontend/src/styles.test.ts` (no table indents a subtask with a literal of its own, and the toggle does not size itself). Four tables each invented an indent, and the toggle was wider than it, so a subtask rendered less indented than its parent.

### Class names
Owns: the classes components set on elements.
Path: a rule in a stylesheet for every class, or no class.
Never: a class name no stylesheet defines. It renders unstyled and nothing reports it.
Gate: `frontend/core/src/instruction-gate.test.ts` (every class a component sets is defined in a stylesheet). `.row` left the rituals conflict buttons touching, and `.ritual-page-body` left an error fallback as bare HTML.

## Project rules

- Run Go commands from the module directory (`core`, `tam`, `xtm`); run npm commands from the repo root. Run `git config core.hooksPath .githooks` once per clone so the pre-commit gates exist. The `make` targets shell out to `sh`, which PowerShell does not provide: run them from Git Bash, or put Git's `usrin` on PATH.
- Prose people read (docs, commit bodies, PR and issue bodies, review comments)
  is written with the humanizer skill: embedded mode for text going straight
  into a commit or PR body, file mode for a doc already on disk. Reviews of
  prose run its audit step on Opus or newer, because the audit is what names
  the tells a writer has stopped seeing. Gate: review.
- Jira is the system of record for every entity except worklogs on an instance whose admin has disabled the worklog feature (see Worklog record). Elsewhere the local store is a cache plus a pending-change journal, never authoritative. Gate: review.
- Backend logic lives in `internal/`; `app.go` only adapts it to Wails bindings. Gate: review.
- Planned work is marked `TODO(tam)` or `TODO(xtm)` and names its phase or FR. Gate: the ratchet holds unscoped_todos.
- Go source is gofmt-clean. Gate: CI only — `core.autocrlf` makes `gofmt -l` flag every file on a Windows checkout.
- Release tags carry the app name: `xtm/v1.10.0`, `tam/v0.1.0`. The release
  workflow filters on each app's prefix and resolves the app, product name and
  binary name from the tag, so one tag releases one app. Gate:
  `frontend/core/src/instruction-gate.test.ts` (every app with a `wails.json`
  has a matching tag prefix in `release.yml`).
- A `feat` PR links its spec or says in its `## Spec` section why it needs none. Gate: the `pr-acceptance` CI job.
- No commit message, PR description or comment carries AI attribution: no `Co-Authored-By` naming an AI, no session link, no "Generated with" footer. Gate: `.githooks/commit-msg`, and the `no-ai-attribution` CI job over every commit in a PR and over its body.

## Verification

```
make gates                                  # tests, typecheck, vet, instruction gate, ratchet
go test ./... -count=1                      # from core, tam, or xtm
npm test --workspaces --if-present          # from the repo root
npm run typecheck --workspaces --if-present
npm run lint                                # writes eslint-report.json for the ratchet
go vet ./...                                # from each module
```

Per commit, run what the change touches; the full set before push or PR.
Ratchet baselines lower with `bash scripts/ratchet.sh --update`; raising one
needs a reason in the commit message (C7). CI also runs proven red (P2) and
`pr-acceptance`. State completed checks in handoff.

`sm swab` (slop-mop, configured by `.sb_config.json`) reads the same tree and
is advisory, not a gate: its file-size check is looser than C2's 400 lines and
its a11y check overlaps eslint_a11y, so a finding it reports that no counter in
`.ratchet-baseline` holds is a suggestion. Set `PYTHONUTF8=1` to run it on
Windows. It is not in `make gates` and failing it does not block a commit.

## Playbooks

Read each listed playbook before work in that area.

| Work | Read first |
|---|---|
| Naming, briefs, docs, proposing work | `agents/project/glossary.md`, `agents/project/out-of-scope.md` |
| Tests, UI, or platform checks | `agents/project/testing.md` |
| Developer or user documentation | `agents/project/documentation.md` |
| Jira and Confluence APIs and quirks | `agents/project/domain-context.md` |
| TAM feature history, phase by phase | `agents/project/tam-phases.md` |
| XTM architecture and demo mode | `agents/project/xtm-architecture.md` |

Portable playbooks live in `agents/generic/`; project ones in
`agents/project/`.
