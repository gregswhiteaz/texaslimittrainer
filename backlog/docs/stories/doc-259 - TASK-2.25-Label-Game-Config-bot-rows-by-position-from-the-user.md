---
id: doc-259
title: 'TASK-2.25: Label Game Config bot rows by position from the user'
type: other
created_date: '2026-12-01T06:58:00Z'
updated_date: '2026-12-01T06:58:00Z'
---
# TASK-2.25: Label Game Config bot rows by position from the user, not fixed seat numbers

Status: Done · Completed: 2026-11-30 · Epic: TASK-2 — Launch and set up a session · Milestone: m-2 · Requirements: REQ-009 (Opponents rows) · Branch: doit/TASK-2.25

## What was asked
Since TASK-2.13 the user sits at a random seat, but Game Config still labelled bot rows `Seat N` using the fixed composition seat (user at `min(5, n)`). Label row k by clockwise position from the user (`Seat 1` = first seat to the user's left) so it matches the table. Row order, names and styles are unchanged. Spec: doit/TASK-2.25/spec.md.

## Assumptions made without asking — please review
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| Q-1 | (auto-accepted) Label wording is `Seat k`, k = 1 the first seat to the user's left, clockwise (storyboard Config.dc.html:66). | yes | Matches the storyboard. | Change the one label expression |
| Q-2 | (auto-accepted) Amend nine locked tests from earlier stories: label re-pins only; `e2e/lineup-choice.spec.ts` gains a position-to-seat mapping; two Vitest files drop now-unused locals. No assertion dropped. | yes | Old labels no longer exist. | Revert those files and the label |
| A-1 | AC#2 is checked by an exhaustive render test (every size 2..10, preset and seating word pair, clockwise order computed independently) plus two pinned-seating browser runs (6-max Mixed with a style edit, 9-player Tough). | yes | Covers every reachable seating without randomness; the browser runs cover the real Start path. | Browser only, or unit test on `botsClockwise` |
| A-2 | The render test passes the same `configForLineUp(...)` to `GameConfigScreen` and to the seating functions. | yes | `renderToString` cannot click Start. | Capture `onStart` via a DOM renderer |
| A-3 | Comments in old tests that say "Seat n" stay as written. | yes | Still accurate. | Reword them |

## Clarifications and decisions
- Q-1, Q-2: see above (autopilot, qa.md).
- D-1: label is `Seat {i + 1}` from the row index. The internal style-edit key (`s.seat`) and `<li>` key stay on the composition seat and are never shown.

## What was built
- `src/ui/config/GameConfigScreen.tsx`: bot-row label is `Seat {i + 1}`. No other production change, no new dependencies.
- New: `tests/ui/game-config-row-position.acceptance.test.tsx` (SPEC-01, SPEC-02), `e2e/config-row-order.spec.ts` (SPEC-03).
- Locked-test amendments (nine, label text only):
  1. `tests/ui/home.acceptance.test.tsx` (TASK-2.1)
  2. `tests/ui/game-config-lineup.acceptance.test.tsx` (TASK-2.5)
  3. `tests/ui/game-config-players.acceptance.test.tsx` (TASK-2.2; unused `userSeat`/`botSeats` removed)
  4. `tests/ui/game-config-random-seat.acceptance.test.tsx` (TASK-2.13; unused `userSeat` removed)
  5. `e2e/lineup-choice.spec.ts` (TASK-2.5; position-to-seat mapping in the join)
  6. `e2e/seat-style.spec.ts` (TASK-2.8)
  7. `e2e/last-config.spec.ts` (TASK-2.10)
  8. `e2e/players-choice.spec.ts` (TASK-2.2, TASK-1.57)
  9. `e2e/randomise-lineup.spec.ts` (TASK-2.9)

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01..02 | Labels and clockwise order across all sizes/presets/seatings; You row | Vitest render acceptance test | Pass | judge/round-1.json |
| SPEC-03 | Real Start path with pinned seating | Playwright `config-row-order.spec.ts` | Pass | judge/round-1.json |
| SPEC-04..05 | Existing tests still pass with label amendments | Full suite, e2e | Pass | gates/build-2.json |

- Gate run 1 FAILED only because a parallel Vitest process held the coverage directory lock (infrastructure collision, not a code failure). Run 2 passed all checks: tests, lint, typecheck, spec unchanged, scope budgets, changes listed, tests locked.
- Judge round 1: PASS (test suite PASS, end-to-end PASS, no failed items, no blocking findings, all ACs proven).

## Review
Round 1: no blocking findings.

### Non-blocking review notes (deliberately not fixed)
- NIT: `tests/ui/game-config-row-position.acceptance.test.tsx:39` seat formula has a cancelling `-1 + 1`; equivalent to `((config.userSeat + i) % config.players) + 1`. Kept because it mirrors the spec's k = i + 1 wording.

## How to try it
`npm test`, `npx playwright test e2e/config-row-order.spec.ts`, or open Game Config and compare row labels with the table after Start.

## Run metrics
Questions 2 (auto-accepted) · assumptions 3 · review rounds 1 · judge rounds 1 · gate runs 2 · escalations 0 · changed lines 374.

## Known limitations and follow-ups
None.

## Lessons for the factory (proposals — not applied)
- Gate run 1 failed from a concurrent Vitest coverage-directory lock; running gates while another Vitest process is alive wastes a run. Consider having the gate script wait for or use a per-run `coverage.reportsDirectory`.
