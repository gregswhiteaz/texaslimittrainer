---
id: doc-307
title: 'TASK-17.1: Flop and turn bet ranges keep the balanced bluff share'
type: other
created_date: '2026-12-14T19:52:00Z'
updated_date: '2026-12-14T19:52:00Z'
---
# TASK-17.1: Flop and turn bet ranges keep the balanced bluff share

Status: Done · Completed: 2026-12-14 · Epic: TASK-17 — Get hints and grades that account for bluffs · Milestone: m-5 · Requirements: REQ-113, REQ-114 · Branch: doit/TASK-17.1

## What was asked
Advice used to treat every flop or turn bet as pure value, so it told the player to fold to every bet. Now that bots bluff, a bettor's range must keep some Air. For a flop or turn street whose opponent's most aggressive action was a bet, the narrowed range keeps every Strong, Pair and Draw combo (k of them) plus a = floor(k / (P + 1)) Air combos. P is the pot before the bet divided by that street's bet size, used unrounded. Air is chosen lowest showdown value first (lower high card, lower second card, then suit c < d < h < s). Check, call, raise, river and the 'nothing left' rule do not change. Bots share the same function, so bot decisions change too. The golden suite must still pass at 100% with every moved spot re-pinned and listed (REQ-114.1), and the grading rules are unchanged (REQ-114.2). Spec: doit/TASK-17.1/spec.md.

## Assumptions made without asking — please review
Autopilot ran with no live user. Q-1..Q-8 below were auto-accepted at the recommended option. Please review all of them.

| ID | Assumption / answer | Reversible? | Why | To reverse |
|---|---|---|---|---|
| A-1 | `narrowRange(range, board, action, potInBets?)`: the Air share applies only for `'bet'` with P given. Without P a bet keeps today's filter. | yes | Today's rule stays callable for the "every Air dropped" comparison (AC#6) and for the river (TASK-17.2). | Make P required, or split into `narrowBet` |
| A-2 | P = sum of `added` over every `view.actions` record before the bet, divided by the street's limit bet size (small on flop, big on turn). Dead blinds and side pots count. A short all-in bet still divides by the full bet size. | yes | Matches the task note and AC#2 ($8 into $20 = 2.5). | Change `potInBetsBefore` |
| A-3 | The result keeps input order. "Identical range" for a reordered input means the same set of combos. | yes | Callers pass ascending `expandRange` output. Sorting would move every seeded equity sample. | Sort the result |
| A-4 | Air order key: higher rank, lower rank, higher card's suit, lower card's suit (`cdhs`). | yes | REQ-113.3 and v1.1 Q-20. | Change the key |
| A-5 | `RangeError` for an invalid P and for `potInBetsBefore` with no bet record. | yes | Same style as the module. Neither can happen from `estimateOpponentRanges`. | Clamp |
| A-6 | The golden change log is a new section in `docs/advice/golden-spots.md`. | yes | One place for every golden change, like TASK-7.32. | Story doc only |
| A-7 | Playtest figures live in the build log and this document, not in `range-model.md`. | yes | Keeps the doc change to the rule. | Add a subsection |
| D-1 | a = `Math.floor(k / (P + 1) + 1e-9)`. | yes | Absorbs float error. With integer chips the true quotient is never within 1e-9 of an integer boundary. | Use exact rational arithmetic |
| D-2 | The river passes no P and is unchanged. | yes | REQ-113.2 gives the river its own rule (TASK-17.2). | Apply to the river |
| Q-1 | 7 golden fold spots were no longer clear-cut. Auto-accepted: re-author each (same street, size, position, action), and list each in the new golden-spots section with a reason. | yes | Keeps the clear-cut rule and the suite at 100%. | Loosen the rule, or drop the spots |
| Q-2 | The gutshot graded example moved Minor 4.6 to Major 13.2. Auto-accepted: re-author with new hole cards so it is again a Minor fold. Done with Td 4c, margin 8.4. | yes | Keeps the claim "a gutshot fold is a Minor error". | Re-pin as Major 13.2 |
| Q-3 | Unlock earlier stories' tests that pin moved numbers, indices or fixtures. Auto-accepted: re-pins only, one-line comment each, no assertion removed or loosened. | yes | The only way to keep `npm test` green without weakening any check. | Revert the re-pins |
| Q-4 | All-TAG WTSD is now above 42 in 2 opt-in slow tests. Auto-accepted (a): build per REQ-113.7, leave both tests unedited, record the figures. | yes | The bot narrowing is shared by design. | Narrow bots separately (needs a spec change) |
| Q-5 | Hole cards alone cannot make 3 of the 7 spots clear-cut. Two more are barely possible: 10.0 and 10.4. Auto-accepted (a): where hole cards cannot reach a margin of 10.5, the line and/or board may also change. The id pattern, street, table size, position and action stay. | yes | Same precedent as TASK-7.32 (6max-flop-co-raise-jj). Supersedes the "hole cards only" part of D-3. | Re-author with different spots |
| Q-6 | Trips graded example moved margin 29 to 29.2, same grade. Auto-accepted: re-pin to 29.2 plus an "Id kept" change-log row. | yes | Same grade and recommendation. | Revert |
| Q-7 | The re-pin of `check-styles-three-seats` (`>65` to 62) was denied by the permission classifier as weakening a test. Decision: file left unedited, not routed around. It is the third expected failure in the opt-in slow group (aggression 62.1, still inside its 45-66 band, run exits 0). | yes | Respects the denial. | Edit the bound under TASK-16.7 |
| Q-8 | Judge round 1 (J-1-01): `e2e/review.spec.ts` hand-1 grades changed. Auto-accepted: re-point the test to a deal that still gives the Fold-Minor / Major / Major pattern. Replay code `9e3779b9 00000001 00000002 00000139`. | yes | Keeps the test's claim. The spec's SPEC-16 "no e2e change" wording was superseded by this re-point. | Re-pin grades and badge colours instead |

## Clarifications and decisions
Questions Q-1..Q-8 and their auto-accepted answers are in the table above (source: doit/TASK-17.1/qa.md). Decisions D-1..D-6 are in spec.md §4. D-3 (hole cards only) was amended by Q-5. D-4 (re-author the gutshot) is Q-2. D-5 (re-pin only) is Q-3. D-6 (build per REQ-113.7, slow tests left failing) is Q-4.

## What was built
- `src/advice/ranges.ts` is the only product change. `narrowRange` gains the optional `potInBets`. Air combos are sorted by the A-4 key and the first floor(k / (P + 1)) are kept. A new exported `potInBetsBefore(view, seat, street)` computes P. `estimateOpponentRanges` passes P for flop and turn bets only. The observed basis uses the same function. The module still imports nothing from `src/bots`.
- Docs: `docs/advice/range-model.md` (bet rows split flop/turn vs river, a "balanced bluff share" paragraph, and a worked-example bullet). `docs/advice/postflop-rules.md` (the "They never bluff" note now says the hero's bets stay value only and opponents' flop/turn bet ranges include the balanced bluff share).
- New tests: `tests/advice/bluff-share.acceptance.test.ts` (AC#1..AC#8, locked) and `tests/advice/bluff-share.test.ts` (invalid P, river unchanged, P counts every chip, all-Air nothing-left).
- Not changed: `grade.ts`, `golden.ts`, `package.json`, `src/ui|table|storage|engine|bots`. No dependencies, no network, no stored-format change.

### Golden change table (docs/advice/golden-spots.md, "Changes from TASK-17.1")
Recommended actions changed: none.

| Old id | New id | What changed and why |
|---|---|---|
| `6max-flop-sb-fold-64s` | `6max-flop-sb-fold-96s` | Margin 5.2 and no hole cards reach 10.5 on the old line. Line and hole cards changed (SB limps, BB checks, SB bets, BB raises). Now 9c 6c, margin 11.6. |
| `6max-flop-bb-fold-95o` | `6max-flop-bb-fold-62s` | Margin 6.6. Same line and board, hole cards now 6d 2d, margin 14.2. |
| `hu-flop-btn-fold-73s` | `hu-flop-btn-fold-32s` | Margin 8.0 and no hole cards reach 10.5. Line changed (BTN limps, BB checks then bets). Now 3d 2d, margin 11.0. |
| `fr-flop-btn-fold-66` | same id | Margin 9.8, only 6s 6h reaches 10.0. Id kept, board now 9s Kd Jh (the 5s became the 9s), margin 13.9. |
| `6max-turn-utg-fold-a7s` | same id | Margin 4.5 and no hole cards reach 10.5. Id kept. BB now re-raises preflop and the hero calls. Margin 20.5. |
| `6max-turn-co-fold-22` | `6max-turn-co-fold-k8s` | Margin 7.0. Same line and board, hole cards now Kd 8d, margin 18.6. |
| `fr-river-utg-fold-jts` | same id | Margin 7.6, only Jd Td reaches 10.4. Id kept, river card now 2s instead of 2d, margin 11.5. |
| `graded-postflop-fold-minor-6max-flop-gutshot` | same id | Was Minor 4.6, became Major 13.2. Hole cards now Td 4c, `minor call-fold-margin 8.4`. |
| `graded-postflop-check-major-6max-turn-trips` | same id | Margin 29 became 29.2, same grade. Re-pinned only (Q-6). |

### Full re-pin list (Q-3, Q-6, Q-8). Each edit has a TASK-17.1 comment and no assertion was removed or loosened.
Owner task is the task whose build commit created the file (an inference from git history, not stated in the spec). Each was unlocked under its owner with reason "TASK-17.1 Q-3 re-pin for balanced bluff share".

| File | Owner task | Re-pin |
|---|---|---|
| `tests/advice/size-ranges.acceptance.test.ts` | TASK-7.26 | `expectOpponent` uses the P-aware narrowing for a flop bet |
| `tests/advice/small-table-ranges.acceptance.test.ts` | TASK-7.35 | same |
| `tests/advice/ranges.test.ts` | TASK-7.5 | P-aware flop-bet expectation. The river-view fixture's CO now re-raises the flop so the turn check still empties the range (A-5 skip kept). |
| `tests/advice/postflop-ranges.test.ts` | TASK-7.5 | heads-up and five-seat flop-bet expectations P-aware |
| `tests/advice/postflop-calling-run.test.ts` | TASK-7.39 | the spot's BB now raises the flop (a raise range has no Air), keeping the identical-calling-range precondition |
| `tests/bots/calling-station.acceptance.test.ts` | TASK-6.3 | Example B: same 6d 8h flop hand, now point 286 = fold[106] |
| `tests/bots/maniac.acceptance.test.ts` | TASK-6.4 | Examples C (call[22]), D (point 188), H (point 98) re-pinned |
| `tests/playtest/cli.test.ts` | TASK-1.6 | seed-42 first replacement now at hand 18 |
| `tests/table/hinted.acceptance.test.ts` | TASK-8.2 | junk deck now user 3c 2c on Ah Ks 8d, so the hinted call is still 10 or more points short |
| `tests/table/next-hand.acceptance.test.ts` | TASK-3.4 | hand-43 seat-2 stack 62 to 70 |
| `tests/ui/review-numbers.acceptance.test.tsx` | TASK-9.3 | equity strings 37.1 to 40.2, 28.3 to 30.1, 54.5 to 55.7, 34.4 to 37.0, 33.7 to 36.3 (three more than the spec predicted) |
| `tests/golden/graded-lines.acceptance.test.ts` | TASK-7.36 | gutshot row (Td 4c, 8.4) and trips row (29 to 29.2) |
| `e2e/review.spec.ts` (Q-8) | TASK-9.1 and TASK-15.2 | The "after a played hand" test now deals `9e3779b9 00000001 00000002 00000139` (`REVIEW_WORDS`). It still gives Preflop Major / Flop Fold Minor / Turn Major / River Major, and Cal still wins $50. Only the board cards in `PINNED_ENTRIES` changed (Qs Js 8c, Qh, Kc). Grades, badge colours, winner line and hand-2 stacks are unchanged. |

Deliberately not edited: `tests/playtest/check-styles-three-seats.acceptance.test.ts` (Q-7), `tests/advice/postflop-folding.acceptance.test.ts` and `tests/bots/tag-short-handed-playtest.acceptance.test.ts` (Q-4).

### Mixed 6-max `--check-styles` (100,000 hands, seed 42, exit 0, "Style check: passed")
| | Before (base 630bc01) | After |
|---|---|---|
| TAG VPIP / PFR / aggression | 18.8 / 14.4 / 61.2 | 18.8 / 14.4 / 59.1 |
| Calling station | 59.7 / 7.1 / 19.0 | 59.7 / 7.1 / 18.6 |
| Maniac | 55.6 / 53.0 / 82.6 | 55.6 / 53.0 / 82.6 |
| Rock | 8.4 / 7.0 / 51.3 | 8.4 / 7.0 / 49.8 |
| Ended at showdown | 38,610 | 41,482 |
| User seat (TAG) BB/100 | 1.17 (CI 0.27 to 2.06) | 2.10 (CI 1.18 to 3.03) |

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01..07 | AC#1..AC#7 | `bluff-share.acceptance.test.ts` plus judge holdouts (P near boundaries, an independent oracle over 1,326 combos) | pass | Judge rounds 1 and 2 |
| SPEC-08, 12, 13 | edge cases | `bluff-share.test.ts` | pass | judge |
| SPEC-09, 10 | AC#8, AC#9 | golden suite, graded examples, grading rules unchanged | pass | `npm test` |
| SPEC-11 | DoD#1 | docs greps | pass | judge |
| SPEC-14 | DoD#3..5, 9 | `npm test`, lint, typecheck, coverage (90.83% statements, 91.06% branches, 91.28% lines), `npm run e2e` | pass | round 2 |
| SPEC-15 | DoD#6 | check-styles figures above | pass | judge round 1 re-ran it and the figures matched |
| SPEC-16 | DoD#7, 8 | no review text, network or format change | pass, with the Q-8 e2e re-point | judge |

- `npm test`: 539 files passed, 12 skipped. 2106 tests passed, 69 skipped (opt-in slow), 0 failed. Lint and typecheck pass.
- `npm run e2e` (Chromium and WebKit): 900 passed, 48 skipped (opt-in slow), 0 failed.
- `npm run test:slow`: 4 failed, 130 passed, the 3 expected files. Postflop-folding AC#2 WTSD 46.9 (limit 42). Tag-short-handed 3 seats WTSD 49.0 and 4 seats 48.5. Check-styles-three-seats aggression 62.1, not above 65.
- Judge round 1 FAIL: SPEC-14, J-1-01. `e2e/review.spec.ts` hand-1 grades had moved (Fold Minor became Call $4 Correct, Major became Minor). Fixed by the Q-8 re-point after a Playwright search of about 560 replay codes. Judge round 2 PASS with all ACs and DoD items proven.
- Gate runs: 5. fix-2 and fix-3 failed only because `npm test` ran at the same time as the full e2e run and the heavy playtest files timed out. Re-run alone they passed (fix-4, fix-5).

## Review
Round 1 code review: no blocking findings. Security review skipped (pure advice logic, tests, data and docs). Round 2: no findings.

### Non-blocking review notes (deliberately not fixed)
- MINOR: `tests/advice/postflop-calling-run.test.ts` re-pin changed the scenario (added a BB raise), so the spot now exercises a raise range rather than a bet range. The purpose (calling-range wiring) is unchanged, and the bet path is covered by `bluff-share.test.ts`.
- MINOR: `tests/advice/ranges.test.ts` river-view fixture now uses a flop re-raise and `narrowRange(…, 'raise')`, so the bet-plus-Air-then-check path is not covered there. SPEC-12 in `bluff-share.test.ts` covers the all-Air case.

## How to try it
- `npm test`, `npm run lint`, `npm run typecheck`
- `npx vitest run tests/advice/bluff-share.acceptance.test.ts tests/golden`
- `npm run e2e`
- `npm run test:slow` (expect exactly the 3 failures listed above)
- `npm run -s playtest -- --hands 100000 --seed 42 --size 6 --lineup mixed --check-styles`

## Run metrics
Questions asked: 0 live (8 auto-accepted Q-n) · assumptions logged: 7 plus decisions D-1..D-6 · review rounds: 2 · judge rounds: 2 (1 FAIL, 1 PASS) · gate runs: 5 (2 FAIL from overlapping test runs) · escalations: 0 · changed lines: 773 per gate (70 files incl. work folder).

## Known limitations and follow-ups
- [trainer] TASK-16.7: add an AC to bring all-TAG WTSD back to 42 or less at 6-max, 3 and 4 seats, with `tests/advice/postflop-folding.acceptance.test.ts` AC#2 and `tests/bots/tag-short-handed-playtest.acceptance.test.ts` passing unedited. Current figures: 46.9, 49.0 and 48.5.
- [trainer] TASK-16.7: add an AC to restore `tests/playtest/check-styles-three-seats.acceptance.test.ts` (3-seat TAG aggression above 65, currently 62.1) unedited, or to make a deliberate, reviewed change to its bound.
- [trainer] TASK-16.15: the user-seat result moved from 1.17 to 2.10 BB/100 and Mixed TAG aggression fell from 61.2 to 59.1. Pin the river-call break-even check against the new bet ranges (REQ-114.3).
- [trainer] TASK-17.2: the river bet rule is still today's value-only filter. It owns the Air and missed-draw share.

Not tracked (infra, below the value bar): the gate's `npm test` and full e2e overlapped in time and caused two spurious gate FAILs (timeouts). They passed when run alone and no product failure was involved.

## Lessons for the factory (proposals — not applied)
- The spec-time prototype missed the trips graded example (29 to 29.2) and 3 review-numbers strings. Run the full golden suite and all number-pinned files in the prototype, not only the expected ones.
- The spec assumed hole-card-only re-authoring (D-3) without checking feasibility. Check that a fix is reachable (an exhaustive search) before locking the decision.
- The spec said "no e2e change" (SPEC-16) but the review e2e pinned grades that depended on the ranges. When a story changes advice or bot behaviour, grep e2e for pinned grades and replay codes at spec time.
- Pre-approve, or flag at spec time, re-pins of locked slow-test bounds. The classifier denied the check-styles-three-seats edit and the spec had assumed it.
- The gate should not run `npm test` while `npm run e2e` is running. Serialise them, or document it, to avoid timeout false failures.
