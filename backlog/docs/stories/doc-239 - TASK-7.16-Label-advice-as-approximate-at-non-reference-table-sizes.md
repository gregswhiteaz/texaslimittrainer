---
id: doc-239
title: 'TASK-7.16: Label advice as approximate at non-reference table sizes'
type: other
created_date: '2026-11-30T10:35:00Z'
updated_date: '2026-11-30T10:35:00Z'
---
# TASK-7.16: Label advice as approximate at non-reference table sizes

Status: Done · Completed: 2026-11-30 · Epic: TASK-7 — Get trustworthy advice · Milestone: m-2 · Requirements: REQ-041 (approximate part) · Branch: doit/TASK-7.16

## What was asked
Advice at table sizes that have no chart of their own should say so. A recommendation made at 3, 4, 5 or 7 players carries the label `approximate (based on 6-max)`. At 8 players it carries `approximate (based on full ring)`. At 2, 6, 9 or 10 players it carries no label. A grade result for the review entry carries the same label as the recommendation it was based on. Showing the label on screen belongs to TASK-8.4 (hint card) and TASK-9.9 (review entries). Spec: doit/TASK-7.16/spec.md.

## Assumptions made without asking — please review
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| A-1 | "Table size" means the dealt-in seats in the decision's view (`view.players.length`), not the size chosen on the setup screen. In a sit-and-go that shrinks from 9 to 7 players, advice is labelled `approximate (based on 6-max)`. TASK-8.4 and TASK-9.9 will display this, so check that they should show the live size. | yes | The advice engine already picks its chart from `view.players.length`, so the label names the reference chart actually used. | Pass the configured session size into the advice layer, which today only sees a `PlayerView`. |
| A-2 | The grade carries the label through `result.recommendation.approximateLabel`, not a new top-level `GradeResult` field. | yes | `GradeResult.recommendation` is already the recommendation the grade was based on. A top-level field would break locked `toStrictEqual` checks in `tests/advice/grade.acceptance.test.ts` (TASK-7.4). | Add a top-level field to `GradeResult`, which needs a locked-test edit. |
| A-3 | The field is `approximateLabel: ApproximateLabel \| null`. `ApproximateLabel` is a union of the two literal strings. | yes | A literal union makes a misspelt label a type error. `null` is the codebase's convention for absent values. | Use `string \| null`, or `{ approximate, reference }`. |

## Clarifications and decisions
No questions were put to the user. Two build blocks were auto-accepted (autopilot, recommended option) and are listed here for review.
- **Q-1** Locked test `tests/ui/review-numbers.acceptance.test.tsx` (TASK-9.3/7.43) cast `recommend(...)` to `PreflopRecommendation` and passed it to `hintCard(Recommendation)`. Once `Recommendation` gained the required `approximateLabel`, `tsc` failed. The cast is now `as Recommendation & PreflopRecommendation`. This is a type-only change and no assertion changed.
- **Q-2** Locked tests that deep-compared `recommend()` with the bare leaf result were re-pinned. They are `tests/advice/table-sizes.acceptance.test.ts:219` (TASK-7.6) and `tests/advice/postflop.test.ts:567,570`. The expected value is now the leaf result plus `approximateLabel: approximateLabel(view.players.length)`. `toEqual` and `toStrictEqual` are unchanged and the assert counts are the same.
- **Build deviation 1 (accepted):** `approximateLabel` also rejects non-integers. `referenceSizeOf(4.5)` returns `'6-max'`, and SPEC-05 needs a RangeError.
- **Build deviation 2 (accepted):** the SPEC-03 "no approximate text" scan checks string values only. The key name `approximateLabel` itself contains the word.
- **Build deviation 3 (accepted):** 7 files changed against a budget of 4 (275 lines against 230). The extra 3 are forced by the type and equality change.

## What was built
- `src/advice/recommend.ts`
  - Adds the `ApproximateLabel` type and the `APPROXIMATE_LABELS` table.
  - Adds `approximateLabel(dealtIn)`. It maps 3, 4, 5 and 7 to the 6-max label and 8 to the full-ring label, and returns `null` for 2, 6, 9 and 10. It throws `RangeError` for non-integers and for sizes outside 2-10.
  - Widens `Recommendation` with the field. `recommend()` spreads the leaf result and adds `approximateLabel(view.players.length)`.
- The label reaches every user-facing path with no other source change. The worker `recommend` reply, the worker `grade` reply and `gradeView` (used by review) all go through `recommend()`. The grade result carries it inside `recommendation`. The golden suite and the playtest call the leaf recommenders directly and are unaffected.
- Tests
  - New `tests/advice/approximate-label.acceptance.test.ts` covers SPEC-01 to SPEC-04.
  - New `tests/advice/approximate-label.test.ts` covers SPEC-05.
  - `tests/table/hint.test.ts`: the `postflop()` helper now returns a `Recommendation` with `approximateLabel: null`.
  - The three locked-test edits are described under Q-1 and Q-2.
- No new dependencies, no configuration and no UI changes.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01 | AC#1 | Acceptance test: literal 6-max label at 3, 4, 5 and 7 seats. Preflop, flop at 4 and 7, and worker reply. | PASS | Judge holdout played hands at every size through recommend, worker and gradeView. |
| SPEC-02 | AC#2 | Acceptance test: full-ring label at 8 seats, preflop and flop, and worker reply. | PASS | Holdout agreed on every street. |
| SPEC-03 | AC#3 | Acceptance test: `null` at 2, 6, 9 and 10, with no `approximate` in any string value. | PASS | Holdout agreed. |
| SPEC-04 | AC#4 | Acceptance test: gradeView (preflop and flop) and worker grade (preflop) at 5 seats. The label equals the recommendation's, and grade, rule id and margin match `gradeDecision`. | PASS | Judge also ran a flop worker grade at 5 seats, and the label matched. |
| SPEC-05 | AC#1-3 | Unit test: exact values for 2-10, RangeError for 1, 11 and 4.5, and result minus label strictly equals the leaf. | PASS | Holdout also threw for 0, -3, 100, 2.5, 7.9, NaN and ±Infinity. |
| SPEC-06 | DoD#2-5, 7-12 | `npm run lint && npm run typecheck && npm test` | PASS | 1780 tests passed, 0 failed, 66 pre-existing skips. Coverage thresholds met (gate: lines 90.87%). Golden and boundary suites pass. |
| SPEC-07 | DoD#6 | `npm run -s playtest -- --hands 10000 --seed 42 --size 5 --check-advice` | PASS | 73,212 advice decision points, 0 mismatches, `Invariant violations: 0`. |

- Build gate run 1: PASS (scope warning: 275 changed lines against a budget of 230, fail above 460).
- Judge round 1: PASS 7/7. All 4 ACs and all 12 DoD items are proven. The judge's integrity check found no input sniffing, hard-coded values or loosened matchers.
- The build was blocked twice before it passed. First, `tsc` failed in the locked `review-numbers` test (Q-1). Then 2 locked equality tests failed (Q-2). Both were resolved with auto-accepted edits.

## Review
One round, 0 blocking findings. The code reviewer passed every rubric item. The security reviewer had no findings. The input comes from the engine's `PlayerView`, and the output is one of two constant strings or `null`.

### Non-blocking review notes (deliberately not fixed)
- MINOR: `tests/advice/approximate-label.acceptance.test.ts:127`. The worker `grade` reply is checked only for the preflop view. The flop case goes through `gradeView` with stubbed equity, because the worker can't take an equity stub. The judge closed this in its holdout by running a flop worker grade at 5 seats.
- NIT: `tests/advice/table-sizes.acceptance.test.ts:219` and `tests/advice/postflop.test.ts:567-576`. The re-pinned expected values compute the label with `approximateLabel()` itself, so those two assertions don't check the label value independently. The new tests pin the literal strings.

## How to try it
- `npm test -- tests/advice/approximate-label`
- `npm run lint && npm run typecheck && npm test`
- `npm run -s playtest -- --hands 10000 --seed 42 --size 5 --check-advice` (about 5.5 min)

## Run metrics
Questions asked: 0 · assumptions logged: 3 (A-1 to A-3) plus 2 auto-accepted build questions (Q-1, Q-2) · review rounds: 1 · judge rounds: 1 · gate runs: 1 · escalations: 0 · changed lines: 275 across 7 files (261 insertions, 14 deletions in src and tests).

## Known limitations and follow-ups
- The label is data only. Showing it is owned by TASK-8.4 (hint card) and TASK-9.9 (review entries). Both need to read `recommendation.approximateLabel` (A-1, A-2).
- The short-stack note in REQ-041 is a separate story and is not part of this one.
- Scope concern, not tracked: the reference-size display names are now defined in 3 places.

Not tracked: the MINOR flop worker-grade check (closed by the judge's holdout) and the NIT about re-pinned expectations (see Non-blocking review notes).

## Lessons for the factory (proposals — not applied)
- The build was blocked twice by locked tests that the spec writer's grep missed. When a spec changes a type or return shape, the spec-time grep should also look for:
  - `toEqual` and `toStrictEqual` comparisons of the changed function's output;
  - casts to the old type, such as `as PreflopRecommendation`.
  Any hit should be listed in the spec as a planned locked-test edit, so it is decided up front and not through a build block.
