# Testing playbook

Read before writing tests, UI work, or platform checks.

## Where tests live

| Area | Files | Run |
|---|---|---|
| Go, all four modules | `*_test.go` beside the source | `go test ./... -count=1` from the module |
| Frontend, four workspaces | `*.test.ts`, `*.test.tsx` beside the source | `npm test --workspaces --if-present` from the root |

`xtm` and `pie` run `go test ./internal/...` in CI rather than `./...`.

## Counts to beat, never lower

261 in `frontend/core`, 159 in `xtm/frontend`, 1072 in `tam/frontend`, 8 in
`pie/frontend`. A
change that lowers one has deleted coverage; say so in the commit message or
put it back. `frontend/core` is one lower than earlier on this branch, and
the reason is in the commit: StatusBadge's glyph override and the case that
exercised it both went, because no caller passes it. `tam/frontend` holds
at 1072 across a wider change: dayOfSprint's five cases went with the
function and sprintRelative's block already covered what they covered.
This line read 46, 159 and 507 until issue #62 refreshed it:
#60 and #61 landed the report charts, the family rows and three
stylesheet-reading suites without touching it, and a counter nobody can
trust is worse than none. C6 forbids assertions that cannot fail, so a count kept up by existence
checks is worse than a smaller honest one.

## What has actually caught bugs here

- A test that seeds the pre-change value explicitly, then asserts the
  post-change value. A migration test that lets the new schema create the
  column it is meant to migrate proves nothing; seed the old shape, rewind
  the recorded version, reopen, and assert the conversion ran.
- A regression test run once against the unfixed code. Several fixes in this
  repository were proven by reverting the fix, watching the named test fail
  with the exact symptom, then restoring it.
- Asserting both halves of a deletion: the rows that should go, and a second
  profile's or board's rows that should stay. A purge that deletes everything
  passes a one-sided test.

## Traps in this repository

- `waitFor(expect(select).toBeEnabled())` then selecting an option is a race.
  The control enables on its query's loading flag while the options come from
  that query's data, so there is a window where it is enabled and empty. It
  never opens on a developer's machine and opens on a loaded CI runner. Wait
  for the option, not the control.
- A query matches a disabled button, so `await user.click(await findByRole(
  "button", ...))` on a control that starts disabled is a no-op that leaves
  the dialog closed and fails later, at the timeout, somewhere else. The
  sibling of the trap above: there, the control was enabled and empty; here,
  it is present and disabled. Wait for `toBeEnabled()` before the click.
- A sentence shown in a banner and announced through `LiveRegion` is in the
  DOM twice once the region's timer fires, so an unscoped `findByText` throws
  "found multiple elements" only when the suite runs slowly enough. Scope the
  query to the banner.
- `getByText` finds content inside a collapsed `<details>`. "In the DOM" and
  "visible to a user" are different assertions; use the one you mean.
- A `<dd>` takes no accessible name from its `<dt>`, so
  `getByRole("definition", { name })` never matches. Query the container's
  `aria-label` instead.
- Mock factories that spread the real module and override named exports fail
  open: a binding added later reaches the real implementation and throws far
  from its cause.
- The ratchet counts only files git tracks. Every counter in
  `.ratchet-counters` except the four `eslint_*` ones takes its file list from
  `git ls-files`, so a new file you have not `git add`ed is invisible to it.
  `make lint ratchet` passes on that tree and fails after the commit. The
  review tables in #697 had 15 `a11y_markup` findings that no run reported
  until the files were committed. `git add` new files before you trust the
  ratchet; the `eslint_*` counters read `eslint-report.json` and do not have
  the problem.

## Demo mode

Both apps run without Jira through demo profiles. Demo data must never
fabricate state that only a real operation produces (see
`agents/project/domain-context.md`).
