---
id: doc-292
title: 'TASK-15.2: Open the Hand Review after a wrong lone preflop fold'
type: other
created_date: '2026-12-12T20:01:00Z'
updated_date: '2026-12-12T20:01:00Z'
---
# TASK-15.2: Open the Hand Review after a wrong lone preflop fold

Status: Done · Completed: 2026-12-12 · Epic: TASK-15 — Fold preflop and get feedback · Milestone: m-3 · Requirements: REQ-104 (amends REQ-024.3, REQ-043.11/.12) · Branch: doit/TASK-15.2

## What was asked
A lone preflop fold is a hand where the user's only decision is a preflop Fold. Before this story it never opened the Hand Review. Now the review is skipped only when that fold is graded Correct. A Minor or Major error opens the Hand Review when the hand ends, even with auto-open off. It has one entry showing the grade, advice and explanation. The next hand waits for Deal next hand with no auto-deal timer, and there is no check panel and no grade badge. Grading, error rates and leak statistics stay as in v1.0.0. The rule is the same in cash and Sit & Go, at Rapid and Realistic speed. Spec: doit/TASK-15.2/spec.md.

## Assumptions made without asking — please review
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| A-1 | "v1.0.0" for the AC#7 fixture is commit 6168bccf (package version 1.0.0, last commit before TASK-15.1 code). The fixture was captured once in a git worktree there and carries `"capturedAt": "6168bccf"`. | yes | There are no git tags. | Re-capture at another commit. |
| A-2 | AC#7 is checked headlessly through the worker-path functions (`handleAdviceRequest`, `decisionEntry`, `handWrite`, `sessionReport`, `rateTiles`), not by opening a real Session Report in e2e. A git-diff guard shows the write path is untouched. | yes | The story changes only display logic. A second e2e journey would add CI cost. | Add an e2e that opens the Session Report. |
| A-3 | The four game/speed cases are one parameterised e2e journey (4 cases x 2 browsers), each with a fresh profile. | yes | Avoids a resume prompt and leftover settings. | Four contexts in one test. |
| A-4 | `e2e/offline.spec.ts` "no Deal next hand after a fold" assertion is narrowed to hands with no user decision. | yes | It encoded the pre-REQ-104 rule and would fail once hand 5's Major fold holds. | Revert and skip lone-fold hands. |
| A-5 | The opt-in 200-hand Rapid check is left unchanged. Held hands are already clicked through by `toNextHand`, so pace is unchanged. | yes | Rescripting would be a locked-test edit. | Rescript to deal only Correct folds. |
| A-6 | After a Correct lone fold the deal is held until the grade is known, then dealt 1.5 s later (still within the 1.4–1.6 s window). | yes | It is the only way to never auto-deal past a wrong fold, even with a slow worker. | Decide at hand end and accept a race. |
| A-7 | A repeat `onHandGraded` for the same hand (retried save) never re-opens a review the user closed. | yes | Re-opening would surprise the user. | Re-open on every grading. |

## Clarifications and decisions
- Questions asked: 0. The autopilot detective accepted A-1 to A-7 and asked the builder to run the full `npm run e2e`.
- D-1: `opensReview` / `afterHandReview` keep their behaviour (the pre-grade, hand-end rule). Only their comments changed. This avoids editing the locked TASK-9.7 / TASK-4.x acceptance tests.
- D-2: The Table holds the deal with a new `foldWait` state that renders nothing. A pending `HeldReview` would flash Deal next hand for Correct folds.
- D-3: The deal waits for the grade, not for a timer race.
- Mid-build blocker (blocked-1, SPEC-11): the locked `e2e/save-failed.spec.ts:81` failed in both browsers. Hand 5 of its pinned words is a J♠9♠ small-blind lone fold graded Major. It now holds, and the shared helper `advanceToHand` never clicked Deal next hand. The options were (a) edit the unlocked shared helper, (b) unlock save-failed, (c) re-pin words in three locked specs. Auto-accepted (a). This is a recorded deviation in fix-brief.md.
- Second deviation: the e2e journey sets all five opponents to TAG so that the pinned words `[1353,1,2,3]` fold round to the user's small blind. This matches the default line-up used by the unit test. The assertions are unchanged.

## What was built
- `src/table/review.ts`: `isLonePreflopFold(hand)` and `afterGradedLoneFold(hand, decisions)`. The latter returns `'panel'` for a Minor/Major lone fold, `'deal'` for a Correct one, and `null` for any other hand. It throws a RangeError if a lone fold does not have exactly one stored decision. The doc comments on `opensReview` / `afterHandReview` now describe REQ-043.12 as amended by REQ-104.5.
- `src/ui/table/Table.tsx`: a `foldWait` hold is set in `onHandComplete` for a lone preflop fold. `onHandGraded` clears it. For a wrong fold it opens the review with the one stored entry. The deal hold is `holdNextHand || review !== null || foldWait !== null`. `foldWait` is also cleared on Deal next hand and when the hand number changes. The badge path is untouched, so no badge appears.
- `e2e/support/hand-records.ts`: `advanceToHand` clicks Deal next hand when it is shown (deviation).
- `e2e/offline.spec.ts`: one assertion narrowed (A-4).
- `docs/ui/review.md`: lone-fold row split and a new section "Review after a wrong lone preflop fold (TASK-15.2)".
- Tests: `tests/table/lone-fold-review.acceptance.test.ts`, `tests/table/lone-fold-stats.acceptance.test.ts`, the fixture `tests/table/lone-fold-session.v1.0.0.json`, and `e2e/lone-fold-review.spec.ts`.
- No change to grading, stats, storage, engine, bots or advice. No new dependencies or settings. The auto-open setting no longer affects lone preflop folds.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01 | AC#1, AC#8 | e2e journey, 4 cases x 2 browsers (aces fold, Major, one entry) | PASS | 8 passed; also a real-clock dev-server run |
| SPEC-02 | AC#1, 2, 8 | worker-path unit test of the pinned seeds | PASS | cards, position, grade, and `showsCheckPanel` false |
| SPEC-03 | AC#1, 2, 4, 5 | unit test of the graded rule | PASS | 1,200-hand holdout gave consistent results |
| SPEC-04 | AC#2 | e2e (Minor twos, auto-open off) | PASS | same journey |
| SPEC-05 | AC#3 | e2e: nothing deals for 5 s, then Deal next hand | PASS | same journey; manual run held 5.5 s |
| SPEC-06 | AC#4, 6 | e2e: no check panel, no badge | PASS | same journey |
| SPEC-07 | AC#5, 6 | existing `e2e/review.spec.ts` (Correct folds unchanged) | PASS | unchanged file, green |
| SPEC-08 | AC#7 | stats test against the v1.0.0 fixture | PASS | the test also passes in a worktree at 6168bccf |
| SPEC-09 | DoD#4, 5 | axe, network and both browsers in the journey | PASS | e2e green |
| SPEC-10 | DoD#6 | slow check stays opt-in | PASS | unchanged |
| SPEC-11 | DoD#2, 3, 7 | lint, typecheck, `npm test`, `npm run e2e`, write-path diff | PASS | see below |
| SPEC-12 | DoD#8 | this doc | PASS | published |

- `npm test`: 2060 passed, 69 skipped (526 files). Coverage thresholds held (statements 90.41%, branches 90.84%, lines 90.81%). Lint and typecheck are clean.
- `npm run e2e`: 879 passed, 47 skipped, 0 failed. The opt-in kill specs pass with `TLH_SLOW_TESTS=1`.
- Gates: build-1 failed on SPEC-11 (blocked-1), and fix-2 passed. Locked-test integrity check passed.
- Judge round 1: PASS on all 12 items. A headless dev-server run (cash Rapid, auto-open on; Sit & Go Realistic, auto-open off; Chromium and WebKit) saw every wrong fold hold for Deal next hand. Correct folds auto-dealt in about 1.5 s with the check panel only.

## Review
Code review round 1: no findings. Security review: skipped. Both deviations were accepted on substance.

### Non-blocking review notes (deliberately not fixed)
- J-1-01 (LOW): `advanceToHand` now always clicks Deal next hand. Journeys that mean to prove a hand deals by itself (such as the save-failed Retry "deals on" journeys) could pass despite a wrongly held hand. Nothing breaks today.
- J-1-02 (LOW): the Backlog doc was not published at judge time. It is published now.

## How to try it
- `npm test`, `npm run e2e`, `npx playwright test e2e/lone-fold-review.spec.ts`
- `TLH_SLOW_TESTS=1 npx playwright test e2e/session-kill.spec.ts e2e/hand-records-kill.spec.ts --project=chromium`
- By hand: `npm run dev`, start a game, and fold a strong hand (such as pocket aces). The Hand Review opens with a Major error, and the next hand waits for Deal next hand.

## Run metrics
Questions asked: 0 · assumptions logged: 7 · review rounds: 1 · judge rounds: 1 · gate runs: 2 · escalations: 0 · send-backs: 0 · blocked: 1 (resolved) · changed lines: about 720 across 9 files.

## Known limitations and follow-ups
- [infra] Make `advanceToHand` clicking Deal next hand opt-in (a parameter used only by the save-failed hand-9 and kill journeys), so other callers still detect an unexpected hold (J-1-01). Real failure risk: it can hide a regression in "deals on by itself" checks, so it is a weak but plausible miss. The owner is TASK-13.3's save-failed spec.
- Not tracked (infra, below the value bar): none.

## Lessons for the factory (proposals — not applied)
- The spec's A-4 found only `e2e/offline.spec.ts` as a test that encoded the old rule. It missed the shared helper `advanceToHand`, so SPEC-11 blocked mid-build. Proposal: the spec writer should grep every e2e helper and spec that plays on through pinned replay words for hands that may now hold (a lone fold graded wrong), not only specs with explicit "no Deal next hand" assertions.
