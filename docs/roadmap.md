# Roadmap

What each app's next version is planned to carry. This page is rolled forward
every time a version ships: the items that went out move to the app's
CHANGELOG, the heading moves to the next version, and what did not make it
stays listed. The roadmap gate (`frontend/core/src/instruction-gate.roadmap.test.ts`)
fails while a heading still names a version that is already released.

The state column says where each item stood when this page was last updated.
GitHub is the live record; follow the issue for anything newer. Each version
below is also a GitHub milestone of the same name.

Released last: XTM 1.13.0 and TAM 1.3.0 on 2026-12-17, and PIE 0.2.0 on
2026-12-06.

## XTM 1.14.0

| Feature | Issue | PR | State |
|---|---|---|---|
| Parameterized tests: datasets and iterations, carried on from the phases already shipped | #267 | | In progress |
| Zephyr Essential as a third backend, carried on from the partial support in 1.12.0 | #371 | | In progress |
| Migrate an Xray project into Zephyr Essential across two instances | #378 | | Not started |

## TAM 1.4.0

TAM has no features planned yet.

## PIE 0.3.0

Both features are merged, and already out in XTM 1.13.0 and TAM 1.3.0.

| Feature | Issue | PR | State |
|---|---|---|---|
| Start a new profile as a copy of an existing one, reusing the token only on the same Jira host | #698 | #713 | Merged |
| Ask for a new token when a profile moves to another Jira or Confluence host, with an opt-in to keep the current one | #714 | #739, #740 | Merged |
