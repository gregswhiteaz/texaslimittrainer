---
id: doc-207
title: 'TASK-7.38: Review the heads-up and full-ring preflop charts with the user'
type: other
created_date: '2026-11-28T23:36:00Z'
updated_date: '2026-11-28T23:36:00Z'
---
# TASK-7.38: Review the heads-up and full-ring preflop charts with the user

Status: Done (pending orchestrator) · Completed: 2026-11-28 · Epic: TASK-7 — Get trustworthy advice · Milestone: m-1 · Requirements: n/a (follow-up from TASK-7.27, doc-164) · Branch: doit/TASK-7.38

This is the last MVP story.

## What was asked
AC#1: given the printed heads-up and full-ring charts, when the user reviews them, each requested change is recorded on the task and applied, or the charts are approved as they are. Claude wrote these charts in TASK-7.6 and nobody had reviewed them. 22 of the 52 full-ring spots were already signed off (18 re-raise spots in TASK-7.41, 4 blind-defence spots in TASK-7.42). That left the 6 heads-up spots and 30 full-ring spots. Spec: doit/TASK-7.38/spec.md.

## Assumptions made without asking — please review
The spec has three assumptions (A-1 to A-3). The run's state.json counts 0 assumptions, so these come from spec.md. All three are reversible.
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| A-1 | The new test pins each reviewed grid with a SHA-256 of its 13 rows. That covers 36 spots plus `full-ring BB blind-defence`, 37 in all. | yes | It records the sign-off in code in about 40 lines, not about 470 lines of literal rows. | Replace the hashes with literal rows, or drop SPEC-04. |
| A-2 | A fix removes a dominance inversion with the fewest cell edits and keeps widths in band. A tie goes to the fix that fits the spot's own "Why:" text, which for heads-up means high cards over offsuit connectors. | yes | Small diffs are easy to review. | Re-author whole spots. |
| A-3 | "Earlier seat never wider" is checked on continue sets for full-ring unopened, limpers, raise and raise-and-calls, from UTG (UTG+1 for limpers) to BTN. SB and BB are excluded. | yes | They are out of position and may be narrower than BTN, as in the approved 6-max chart. | Include SB and BB in the check. |

## Clarifications and decisions
- Q-1 (user, A): apply change list C-1 to C-7 and the 2 new texts. Approve the other 29 in-scope spots as they are. Any re-pin of a locked test follows the TASK-7.40 A-8 method.
- Q-2 (user, A): fold 98o and 87o in full-ring BB blind-defence (C-8). This spot was signed off unchanged in TASK-7.42. It had 13 dominance inversions, and continue drops from 36.3% to 35.4%.
- D-1: apply C-1 to C-7. D-2: C-8. D-3: any needed re-pin is pre-approved. None was needed.
- Seat for seat, the full-ring opens are 0.5 to 3.3 points tighter than 6-max. This matches the chart text, so it was approved as is.

## What was built
Only static data and one test changed. There is no code change and no format change. 19 cells and 2 texts changed.
- `src/advice/charts/heads-up.json`
  - C-1, HU BTN unopened: 94o F to C, 84o F to C, 63o F*/C to F, 53o C to F, 43o C to F.
  - C-2, HU BTN raise: 76o, 65o and 54o C to F.
  - C-3, HU BTN re-raise: 87o C to F.
  - C-4, HU BB blind-defence: 94o F to C, 84o F to C, 74o C*/F to C, 53o C to F, 43o C to F.
- `src/advice/charts/full-ring.json`
  - C-5, BTN limpers: QTo F*/C to F.
  - C-6, SB limpers: AQo C to R. Raise goes from 3.8% to 4.7% and continue stays at 16.7%.
  - C-7, UTG+1 raise: AQo F*/C to C*/F. Continue goes from 4.2% to 5.1%. UTG+1 is no longer narrower than UTG.
  - C-8, BB blind-defence: 98o C to F, 87o F*/C to F.
  - Rewritten `UTG+1 raise` and `SB limpers` justification texts.
- `tests/advice/chart-review.acceptance.test.ts` (new, 4 tests)
  - No dominance inversions in the 37 reviewed spots.
  - Full-ring seat order.
  - The applied change list, the widths and the 2 texts.
  - SHA-256 pins of the 37 signed-off grids.
- Result: inversions went from 87 to 0 across the 37 spots, and the seat-order break is fixed.
- The sign-off package is at `/private/tmp/claude-501/-Users-gregwhite-Documents-claudeworkspaces-limitholdem/4f7a755b-7d9f-4f95-8508-90fc0fabf0c8/scratchpad/t738/signoff.md`. It is outside the repo and may be cleared on reboot.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01 | no inversions | acceptance test | PASS | judge round 1 |
| SPEC-02 | seat order | acceptance test | PASS | judge round 1 |
| SPEC-03 | cells, widths, texts | acceptance test | PASS | judge round 1 |
| SPEC-04 | grid pins | acceptance test | PASS | judge round 1 |
| SPEC-05 | other charts untouched | diff against 6089250e | PASS | six-max.json unchanged; only the 2 chart files and the new test changed |
| SPEC-06 | applied list equals approved list | cell diff plus signoff.md | PASS | 19 cells and 2 texts match; no blocked.json |
| SPEC-07 | all checks | npm test, lint, typecheck, test:slow | PASS | 1599 tests passed (360 files); test:slow 27 files and 114 tests; lint and typecheck exit 0 |

- End to end (judge): 26 advice cases through the real engine and `recommend()`. They cover all 19 changed cells plus 7 unchanged control cells, in both heads-up and full-ring games. All gave the expected action, borderline flag and alternative. Both `chart:print` commands show the new cells and texts.
- Integrity: the new test fails 4 of 4 against the base charts, so it guards the fixes. Re-pins: none.
- Judge: PASS in round 1, 7 of 7 items, no blocking findings.
- Gate runs: 4. Runs 1 and 2 failed only on playtest timeouts (check-styles and bot-results). The builder had run `test:slow` at the same time. No assertions failed, and runs 3 and 4 passed.

## Review
Round 1, code and security. No blocking findings. The security reviewer found nothing, because the change is static data plus a test.

### Non-blocking review notes (deliberately not fixed)
- NIT, `tests/advice/chart-review.acceptance.test.ts:191`: the `before` column of the change list is only checked with `expect(before).not.toBe(after)`. That compares two literals and never reads the chart. It fails only if the table itself has a typo. The reviewer suggested keeping the column as documentation or leaving it as a self-check.

## How to try it
- `npm run chart:print -- heads-up` and `npm run chart:print -- full-ring` show the new cells and texts.
- `npx vitest run tests/advice/chart-review.acceptance.test.ts` runs the new test.
- `npm test` and `npm run test:slow` run the full suites.

## Run metrics
Questions: 2 (Q-1 and Q-2, both asked before the build) · assumptions logged: 3 in the spec (state.json shows 0) · review rounds: 1 · judge rounds: 1 · gate runs: 4 · escalations: 0 · changed lines: 257 (3 files).

## Known limitations and follow-ups
- Full-ring re-raise-not-mine: UTG continues AQs while UTG+1 folds it. This was signed off in TASK-7.41 and was left alone here, because those spots were out of scope. The user may want to look at it.
- The sign-off package lives in the scratchpad and is not in the repo. The signed-off record in code is the SHA-256 pins and qa.md.
- No other follow-ups.

## Lessons for the factory (proposals — not applied)
- The builder ran `npm run test:slow` at the same time as the gate runs. That caused 2 spurious timeout failures (gate runs 1 and 2). Proposal: the builder prompt should say never to run test:slow while a gate is running or about to run.
