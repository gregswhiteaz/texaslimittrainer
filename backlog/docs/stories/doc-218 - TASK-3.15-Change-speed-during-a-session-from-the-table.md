---
id: doc-218
title: 'TASK-3.15: Change speed during a session from the table'
type: other
created_date: '2026-11-29T10:41:00Z'
updated_date: '2026-11-29T10:41:00Z'
---
# TASK-3.15: Change speed during a session from the table

Status: Done · Completed: 2026-11-29 · Epic: TASK-3 — Play hands at the table · Milestone: m-2 · Requirements: REQ-011.3 · Branch: doit/TASK-3.15

## What was asked
A learner can switch the bot pace (Rapid or Realistic) from the Table screen during a session. The change takes effect from the next bot action and is stored with the session. ACs: (1) Rapid to Realistic mid-hand makes the next bot action wait 0.8-3.0 s; (2) Realistic to Rapid shows the next bot action within 300 ms of the previous one; (3) the session saved after the hand holds the new speed. Spec: doit/TASK-3.15/spec.md.

## Assumptions made without asking — please review
All were decided automatically (autopilot) and are reversible.
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| Q-1 / D-3 | The Table control is a "Speed" radio group (Rapid / Realistic), placed before Home and Leave table, with 44 px labels. Same wording and form as Game Config. | yes | Both options visible, one tap, adds no button so button-count tests hold | Swap for a select or toggle button in `Table.tsx` |
| Q-2 / D-4 | Two locked TASK-3.1 tests were edited (unlocked under TASK-3.1): `tests/ui/table.acceptance.test.tsx` strips the Speed radiogroup before the "no other control" check; `e2e/table.spec.ts` `expectNoBuyInControl` now requires exactly 2 inputs, both Speed radios. Select/textarea/a stay 0, the 1-button count and `BUTTON_NAME` are unchanged. | yes | The old assertions forbade any form field | Revert the two edits together with the control |
| A-1 | A change while a bot wait is pending cancels it and restarts at the new speed (fresh delay). The bot's decision is the same because it is seeded from replay code and seat. | yes | Falls out of the existing effect; Rapid cuts a 3 s wait at once | Hold a second copy of the speed in a ref |
| A-2 | The new speed is stored by the next hand write, not on each click. | yes | AC#3 only asks for the save after the hand; avoids a second write path | Write the session record on every change |
| A-3 | A change while a result shows restarts the 1.5 s auto-deal wait. | yes | Same effect rerun; costs at most 1.5 s | Keep a per-hand deadline |
| A-4 | The control is disabled while leaving. | yes | Bots run at 0 ms then | Leave it enabled |
| A-5 | `SessionRecord.config.speed` now means the speed currently played at (doc comment only; stored format unchanged). | yes | AC#3 needs it; resume restores it already | Add a `currentSpeed` field (format change) |

Recorded deviation: `.table-header-actions` now wraps on narrow screens (reviewer and judge accepted it).

## Clarifications and decisions
Q-1 and Q-2 (above) were auto-accepted at the recommended option (doit/TASK-3.15/qa.md). D-1: the live speed lives only in `table.config.speed`, so the existing bot step and hand write pick it up. D-2: `TableView` shows the control only when `onSpeedChange` is given (as Home does with `onHome`); `Table` always passes it.

## What was built
- `src/table/session.ts`: `withSpeed(table, speed)` returns the same table if unchanged, else the table with `config.speed` replaced.
- `src/ui/table/useTableSession.ts`: returns a stable `setSpeed(speed)` (`setTable(withSpeed)`), a no-op while leaving.
- `src/ui/table/Table.tsx`: `onSpeedChange` prop and the Speed radiogroup at the start of the header actions, disabled while leaving; `Table` passes `setSpeed`.
- `src/ui/speed-labels.ts` (new): shared `SPEED_LABELS`, now used by `GameConfigScreen.tsx` too.
- `src/ui/styles.css`: `.table-speed` styles and header-actions wrapping.
- `src/table/session-record.ts`: doc comment only.
- Tests: `tests/table/table-speed.test.ts`, `tests/ui/table-speed.acceptance.test.tsx`, `e2e/table-speed.spec.ts` (new); the two locked edits above.
- No new dependencies and no stored-format change. Resume restores the stored speed through the existing path.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01 | withSpeed replaces only the speed | unit `tests/table/table-speed.test.ts` | PASS | Judge round 1 |
| SPEC-02 | Saved session holds new speed, round-trips on resume | unit, both directions | PASS | Mutation (record pinned to rapid) fails it |
| SPEC-03 | Control markup, checked state, disabled while leaving | `tests/ui/table-speed.acceptance.test.tsx` | PASS | Judge round 1 |
| SPEC-04 | Rapid to Realistic: next 3 bot actions wait 0.8-3.0 s (AC#1), axe clean | e2e paused clock, Chromium + WebKit | PASS | Judge round 1 |
| SPEC-05 | Realistic to Rapid: pending and later actions at once (AC#2) | e2e paused clock | PASS | Mutation (delay keyed on starting speed) fails it |
| SPEC-06 | Stored session holds new speed after the hand (AC#3) | e2e | PASS | Judge round 1 |
| SPEC-07 to SPEC-11 | Locked checks, lint/typecheck/coverage, playtest, CI, N/A DoD | gates and judge | PASS | See below |
- `npm test`: 1665 passed, 0 failed, coverage thresholds held; lint and typecheck exit 0.
- Full `npm run e2e` (Chromium + WebKit): 487 passed, 21 skipped (opt-in slow), 0 failed.
- 10,000-hand playtest: 0 invariant violations.
- Gates: build-1, build-2, fix-2, fix-3 all PASS. Branch CI green on 767c8385 (runs 46252590308 and 46252590322).
- Judge round 1: PASS, 11/11 spec items, no unproven AC or DoD. Holdout checks covered toggling back, keyboard arrows, Home then Resume, Leave now, layout at 1280x720, 390x844 and 320x640. The judge also pinned that the pending bot decision is identical after a mid-wait speed switch (A-1).

## Review
Round 1: no blocking findings from the code or security reviewers. The security reviewer confirmed that toggling speed cannot re-roll or reveal a bot decision (seed depends on replay code and view only).

### Non-blocking review notes (deliberately not fixed)
- NIT `a1-same-decision-not-pinned` (e2e/table-speed.spec.ts:270): no test compares the post-switch bot decision with the unswitched one. The judge's holdout pinned it.
- Judge LOW J-1-01: at 320 px width the board row is 6 px wider than the screen. Pre-existing, board CSS untouched; the app targets 1280x720+ (REQ-060).

## How to try it
`npm test`; `npm run e2e -- e2e/table-speed.spec.ts e2e/table.spec.ts`. In the app, start a session and use the Speed radios in the Table header.

## Run metrics
Questions 2 (auto-accepted) · assumptions logged 5 · review rounds 1 · judge rounds 1 · gate runs 4 · escalations 0 · sendbacks 0 · changed lines 554 (12 files).

## Known limitations and follow-ups
- A speed change between hands is saved only when the next hand ends (A-2); closing the browser first loses it.
- Not tracked: J-1-01 (320 px board overflow). Below the value bar: pre-existing, outside the supported 1280x720+ size, no user-visible failure at supported sizes. TASK-3.16 (branded table that fits 1280x720) is the nearest layout story, but its ACs target 1280x720, so no AC is added.
- No follow-ups created and no task or AC changes.

## Lessons for the factory (proposals — not applied)
None. The run had 0 sendbacks and 0 escalations.
