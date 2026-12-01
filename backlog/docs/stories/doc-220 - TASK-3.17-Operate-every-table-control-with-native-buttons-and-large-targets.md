---
id: doc-220
title: 'TASK-3.17: Operate every table control with native buttons and large targets'
type: other
created_date: '2026-11-29T13:08:00Z'
updated_date: '2026-11-29T13:08:00Z'
---
# TASK-3.17: Operate every table control with native buttons and large targets

Status: Done · Completed: 2026-11-29 · Epic: TASK-3 — Play hands at the table · Milestone: m-2 · Branch: doit/TASK-3.17

## What was asked
Every control on the Table screen must work from the keyboard alone, using native buttons, and must have a click target of at least 44 x 44 CSS px. That covers the action bar, Rebuy, Home, Hint, the speed control, the dialog buttons and the opponent stats target. Spec: doit/TASK-3.17/spec.md (SPEC-01..08).

## Assumptions made without asking — please review
Autopilot ran, so these were auto-accepted. The Q items are in qa.md.

| ID | Assumption | Reversible? | To reverse |
|---|---|---|---|
| Q-1 | Each bot seat gets a native overlay `<button class="seat-stats-target" aria-expanded>`, named "<Name>'s stats" (visually hidden text). | yes | Use a different name or markup. |
| Q-2 | Tab focus alone opens nothing. Enter or Space toggles the stats panel and pins it, as a tap does. Escape on the button closes it. Focus leaving the button closes it. | yes | Change the handlers in Table.tsx. |
| Q-3 | Three locked tests that count table buttons were edited. TASK-3.1 `tests/ui/table.acceptance.test.tsx` and TASK-2.14 `tests/ui/table-home.acceptance.test.tsx` go from 1 button to 6. TASK-3.1 `e2e/table.spec.ts` adds the stats name to its `BUTTON_NAME` allow-list. | yes | Revert the three edits; the stats buttons would then fail them. |
| A-1 | The speed control's target is each radio's `<label>`. Arrow keys move within the group (native radio behaviour). | yes | |
| A-2 | "Dialog buttons" means the bust dialog (Rebuy, Leave table) and the Leave-now dialog (Cancel, Confirm). | yes | |
| A-3 | A pointer press on a bot seat does not move focus (`onMouseDown` calls `preventDefault`). Clicks and taps behave as in TASK-3.14. | yes | Remove the handler. |
| A-4 | Keyboard open pins the panel like a tap does. Mouse hover or leave does not close it. | yes | |
| A-5 | Escape closes only the focused seat's panel. It is not a global shortcut (REQ-022.3). | yes | |
| A-6 | Tab tests use `buttonTabKey(page)`, because WebKit on macOS needs Alt+Tab to reach buttons. | yes | |

Recorded deviations: the overlay uses `inset: -1px` to cover the seat's border box. SPEC-04 plays on to the next hand before it checks the rebuys.

## What was built
- `src/ui/table/Table.tsx`: every bot seat gets a native stats button. Escape and blur close that seat's panel, `onMouseDown` prevents focus moves, and `closeStats` uses the functional `setOpen` form.
- `src/ui/styles.css`: the `.seat-stats-target` overlay (transparent, `z-index: 1`, `border-radius: inherit`) with a `:focus-visible` outline. `.seat-stats` gets `z-index: 2`.
- New tests: `e2e/table-controls.spec.ts` (SPEC-01..06, locked) and `tests/ui/seat-stats-target.test.tsx` (SPEC-07).
- Edited tests: `tests/table/opponent-stats.test.ts` (exactly 5 stats buttons, all `aria-expanded="false"`, no tabindex), plus the three locked edits in Q-3.
- No new dependencies.

## How it was verified
| SPEC | Covers | Verification | Result |
|---|---|---|---|
| 01 | Tab reaches every control, all native | e2e (Chromium and WebKit) | pass |
| 02, 03 | Enter on Call, Space on Fold | e2e | pass |
| 04 | Rebuy by keyboard; bust dialog targets at least 44 x 44 | e2e | pass |
| 05 | Targets at least 44 x 44 at 1280 x 720, also with 10 seats | e2e | pass |
| 06 | Keyboard open and close of the stats panel | e2e | pass |
| 07 | Stats button markup | unit | pass |
| 08 | Earlier suites, lint, typecheck, coverage, boundaries | gates | pass |

- Branch CI was green on f6fc69a6 (runs 46264739751 and 46264739733). The full e2e run had 511 passing.
- Judge round 1 gave PASS with 8 of 8 items. The judge also checked keyboard-only play in the built preview. Item failures: 0.
- Gate runs: 2 (build-1, fix-2).

## Review
One review round with no blocking findings. Judge round 1 passed, so there were no sendbacks.

### Non-blocking review notes (deliberately not fixed)
- MINOR / judge LOW J-1-01: on a to-act bot seat the overlay is 2 px smaller because of that seat's 2 px border. Targets are still at least 130 x 56. The only effect is a slightly smaller focus ring.
- MINOR A-3: the mouse-down `preventDefault` has no test of its own. The judge's holdout verified that a mouse click does not move focus.
- MINOR: `bustSeed` is duplicated from `rebuy.spec`, because the file budget was full.
- NIT: the Escape-on-body case is not covered.
- Judge note: after a keyboard open, mouse-clicking the panel text leaves it pinned. This is the existing TASK-3.14 hover-then-click behaviour and was not caused by this task.

## How to try it
`npm run build && npm run preview`, then Tab through the table and press Enter or Space on "<Name>'s stats". Automated: `npx playwright test e2e/table-controls.spec.ts` and `npm test`.

## Run metrics
Questions asked: 0 (3 auto-accepted). Assumptions logged: 9 (state.json counts 0). Review rounds: 1. Judge rounds: 1. Gate runs: 2. Escalations: 0. Sendbacks: 0.

## Known limitations and follow-ups
No follow-ups. The notes above are below the value bar. None is a real bug or a user-visible defect, and the `bustSeed` duplication is test housekeeping. The pinned-panel behaviour belongs to TASK-3.14 and was not changed here.

## Lessons for the factory (proposals — not applied)
- Nothing went wrong or slow in this run.
- Minor: `state.json` `assumptions` and `questions` stayed at 0 although autopilot logged 3 Q items and 6 assumptions. The counters could be filled from qa.md and spec.md.
