---
id: doc-225
title: 'TASK-4.3: Keep the action log collapsed or expanded as I left it'
type: other
created_date: '2026-11-29T18:35:00Z'
updated_date: '2026-11-29T18:35:00Z'
---
# TASK-4.3: Keep the action log collapsed or expanded as I left it

Status: Done · Completed: 2026-11-29 · Epic: TASK-4 — Follow the action at a glance · Milestone: m-2 · Requirements: REQ-023 (.4), REQ-057 (.2, .4) · Branch: doit/TASK-4.3

## What was asked
The Action log panel (TASK-4.1) gets a toggle next to its heading. Collapsed hides the entries and the button offers Expand. Expanding shows the current hand's entries in order. The choice holds across hands, sessions and app launches, and the button works from the keyboard as a 44 px native button. Spec: doit/TASK-4.3/spec.md.

## Assumptions made without asking — please review
Autopilot ran with no user questions. Q-1, Q-2 and the locked-test edits were auto-accepted at the recommended option, so please review them as well.

| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| Q-1 / D-1 | Stored in the IndexedDB `meta` store, key `'actionLog'`, value `{ collapsed: boolean }` (a persisted format). | yes | No schema change and no `DB_VERSION` bump. Locked e2e helpers open the DB at v5. TASK-12.4 already clears `meta`. | Move to a Settings field or a new store (needs a migration). |
| Q-2 / D-4 | Button text is "Collapse" / "Expand". | yes | The heading supplies the context. | Change `tests/ui/table-copy.ts` and `ActionLog.tsx`. |
| Locked edits | Four cross-story edits, counts kept exact: `table.acceptance` (TASK-3.1, 3.15) and `table-home.acceptance` (TASK-2.14) go from 6 to 7 buttons; `e2e/table.spec.ts` (TASK-3.1) `BUTTON_NAME` gains `\|Collapse\|Expand`; `action-log.acceptance` (TASK-4.1) "no button" becomes "exactly one button". | no | The new button is a real new control. | n/a |
| A-1 | A collapsed log keeps the 400 px column box with only the heading row. The table does not grow. | yes | Locked `e2e/action-log.spec.ts` pins both widths. | Let the table grow (layout rework). |
| A-2 | The default, with no record or an invalid one, is expanded. An invalid record is ignored silently and overwritten by the next toggle. | yes | Matches TASK-4.1 and every existing test. | Default collapsed. |
| A-3 | Nothing is written until the first toggle. | yes | Locked `e2e/last-config.spec.ts` expects `meta` to hold only `granted` after a launch. | Write the default at launch. |
| A-4 | A failed read or write is a `console.error` only. The log stays expanded after a failed read, and a toggle stays on screen for the run after a failed write. | yes | A cosmetic preference. Settings and last config do the same. | Show an on-screen error. |
| A-5 | If the launch read settles after the user has toggled, the user's choice wins. | yes | Same rule as last configuration. | Stored value always wins. |
| A-6 | The button stays enabled in every table state. | yes | It only changes display. | Disable it while leaving. |
| A-7 | Collapsed means the `<ol>` is not rendered. Expanding scrolls to the newest entry. | yes | Hidden for sight and assistive tech with no hidden DOM. | `hidden` attribute. |

## Clarifications and decisions
- Q-1, Q-2: auto-accepted at the recommendation (see above). Questions asked of the user: 0.
- D-2: `App` holds `logCollapsed` state (initially false), reads it once at launch and writes fire-and-forget on toggle.
- D-3: native `<button type="button" class="action-log-toggle">` with `aria-expanded`, no `aria-controls`, in a `div.action-log-head` row after the h2.
- Recorded deviation: `e2e/support/table-scenes.tsx` (not in the spec file list) wraps the `TableView` in a small stateful `Scene` so the toggle can be clicked in the `flop-bet` scene. Every scene still starts expanded.

## What was built
- `src/storage/action-log-preference.ts` (new): `ACTION_LOG_KEY`, `parseActionLogPreference` (boolean `collapsed`, else null), reader/writer interfaces.
- `src/storage/hand-store.ts`: `readActionLogCollapsed` / `writeActionLogCollapsed` on `meta`, strict durability. `AppStore` gains both.
- `src/ui/table/ActionLog.tsx`: heading row with the toggle. The list is not rendered while collapsed. The scroll/overflow effect also reruns on `collapsed`.
- `src/ui/App.tsx`, `TableScreen.tsx`, `Table.tsx`: `logCollapsed` and `onLogCollapsedChange` plumbed down. The launch read lets an earlier toggle win.
- `src/ui/styles.css`: head row and a 44 x 44 minimum toggle with a focus-visible outline.
- `docs/storage/persistent-storage.md`: `'actionLog'` added to the `meta` "Other keys" row. `tests/ui/table-copy.ts`: `'log-toggle'` entry.
- No new dependencies.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01 | AC#1, DoD#1 | `tests/ui/action-log-toggle.acceptance.test.tsx` markup test; e2e collapse/expand in order | pass | judge round 1 |
| SPEC-02 | AC#1 | acceptance: the toggle is the one new table button, hidden while a review is open | pass | judge round 1 |
| SPEC-03 | AC#2 | e2e: collapsed in hand 20 stays collapsed in hand 21 | pass | judge round 1 |
| SPEC-04 | AC#3, AC#4 | e2e: collapsed carries into a new session, expanded survives a relaunch | pass | judge round 1, plus relaunch checked in the built preview |
| SPEC-05 | AC#5 | e2e: 44 px native button, Tab, Enter and Space | pass | judge round 1 |
| SPEC-06 | AC#3, AC#4 | unit: parser accepts only a boolean `collapsed` | pass | judge round 1 |
| SPEC-07 | AC#3, AC#4 | unit: `meta` store keeps the flag across store instances | pass | judge round 1 |
| SPEC-08 | AC#4 | e2e: an invalid stored value shows the log expanded | pass | judge round 1 |
| SPEC-09 | DoD gates | `npm run lint && npm run typecheck && npm test` | pass | gates/fix-3.json |

- Unit suite: 1691 passed, 0 failed (401 files, 11 skipped opt-in slow suites). Full `npm run e2e`: 541 passed, 21 skipped, 0 failed (Chromium and WebKit). CI green on 4f1a3484 (runs 46294852465 and 46294852511).
- The builder's mutation spot-checks (App ignoring the stored value, a parser accepting any truthy value) were both caught by the tests, then reverted.
- Judge round 1: PASS 9/9, no blocking findings. The judge held the launch read back in the built preview. An early toggle won over the stored value, and a control run with no toggle applied it.

## Review
Round 1: no blocking findings. The four locked edits match spec §3 exactly and nothing else was loosened.

### Non-blocking review notes (deliberately not fixed)
- MINOR `src/ui/App.tsx:165`: the A-5 guard (`!logTouched.current`) has no shipped test. Deleting it leaves every test green. The judge verified it by hand.
- NIT `docs/storage/persistent-storage.md:21`: line budget 675 against 650. Prettier re-padded the whole doc table because one cell got long. Shortening the cell would shrink the diff to one row.

## How to try it
- `npm test`, then `npx playwright test e2e/action-log-toggle.spec.ts`.
- In the app: click Collapse on the Action log, play on or reload, and the log stays collapsed.

## Run metrics
Questions asked 0 · assumptions logged 7 (plus 2 auto-accepted decisions) · review rounds 1 · judge rounds 1 · gate runs 3 · escalations 0 · changed lines 675 across 17 files (budget 650 lines, 17 files).

## Known limitations and follow-ups
- [trainer] Add a test that holds `readActionLogCollapsed` and toggles first, then asserts the toggle wins (A-5). Today the guard can be deleted with all tests green. This is a real "test that can't fail" gap. No existing task owns it.
- No Settings screen control and no schema version on the record (TASK-13.6 covers versioning). Reset all data (TASK-12.4) clears `meta`, so it resets this preference.
- Below 1280 px there is no layout work, and the collapsed log keeps its column width (A-1).

Not tracked (infra, below the value bar): line budget 675 vs 650 from Prettier re-padding a docs table. It caused no failure.

## Lessons for the factory (proposals — not applied)
- The spec named no test for the A-5 race, so the review caught the gap late. A spec rule would help: every "X wins over Y" edge case listed in Edge cases gets a SPEC item.
- The spec's file list missed `e2e/support/table-scenes.tsx`, which gave a scope warning. The spec step could grep the e2e support scenes when a new interactive control is added to a table view.
