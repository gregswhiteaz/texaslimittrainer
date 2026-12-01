---
id: doc-236
title: 'TASK-5.11: Leave a sit-and-go early and get my finishing position'
type: other
created_date: '2026-11-30T08:26:00Z'
updated_date: '2026-11-30T08:26:00Z'
---
# TASK-5.11: Leave a sit-and-go early and get my finishing position

Status: Done · Completed: 2026-11-30 · Epic: TASK-5 — Play a sit-and-go · Milestone: m-2 · Requirements: REQ-008.10, REQ-008.6 · Branch: doit/TASK-5.11

## What was asked
When the user leaves a running sit-and-go with "Leave table", the session should still end with a result: "Nth of 6", where N is 1 + the bots still holding chips. Three acceptance criteria:
1. Between hands, with the user and 3 bots holding chips, Leave ends the session, deals nothing more and the Session Report shows "4th of 6".
2. Mid-hand (hand 40, user plus 2 bots with chips), after the user confirms Leave and a bot busts as the hand completes, no hand 41 is dealt and the result is "2nd of 6".
3. The stored session record holds the finishing position and the starting player count, and no hand record exists after the hand in which the user left.

Spec: doit/TASK-5.11/spec.md.

## Assumptions made without asking — please review
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| Q-1 (was A-3) | "End session and start" from Home also gives a paused sit-and-go a finishing position. This was a question, auto-accepted with the recommended answer. | yes | It ends through the same `ended()` path as Leave, and ending a running sit-and-go from Home is leaving it with chips (REQ-008.10). One rule for every end path is the smallest change. Effect: that session's Result counts in Statistics and can show on Home. | Add a flag to `SessionEnder` so only Leave table records a position. |
| A-1 | The position is worked out when the session ends, from the stored session record (the stacks after the last completed hand), not from the live table. | yes | Between hands, Leave ends at once with no write. Mid-hand, `onLeft` fires only after the hand's write settles, and App ends the session only after `tableWritesSettled()`. So the stored record already shows the bot that busted in the last hand on 0. | Write the position from the hook with an extra `putSession` before `onLeft` (more writes, a new race). |
| A-2 | One formula: position = 1 + other seats holding chips. It equals `sitAndGoFinishingPosition` when the game is over. It applies only when the record has no position yet, so TASK-5.7/5.8 values are never overwritten. | yes | `src/table/session.ts` already uses the same count. | Two formulas, one for "over" and one for "left". |
| A-4 | If the write of the hand the user left in fails, the position is counted from the last stored record (the hand before). That hand has no record, so the stored data stay consistent. | yes | Same rule as TASK-5.7 A-5: a failed write is logged and the end goes ahead. | Block the end (the user would have no way out of the table). |
| A-5 | AC#2 is checked at two levels: a store acceptance test with deterministic final stacks, and a Playwright test with pinned replay words in which the user confirms Leave mid-hand and a short-stacked bot busts. | yes | The store test pins the rule, the e2e pins the real flow, as TASK-5.7 and 5.8 did. | Store test only. |

## Clarifications and decisions
- Q-1 (above): auto-accepted in autopilot, recommended answer. No other questions were asked.
- Decision: no change to the Leave button, its dialog, `useTableSession`, `Table.tsx` or `App.tsx`. The between-hands and mid-hand leave flows (TASK-10.1, TASK-10.2) already end the session and deal nothing more. This story only adds the position at the end.

## What was built
- `src/table/session-record.ts`: new pure `withLeftFinishingPosition(session)`. A sit-and-go record with no `finishingPosition` gets `1 + other seats with stack > 0`. Any other record (already has a position, or cash) is returned as the same object. The doc comment of `finishingPosition` was updated.
- `src/storage/hand-store.ts`: `ended()` (behind `endSession` and `endPausedSessions`) applies it before building the report. The position is written with `endedAt` in the same strict transaction as the report, and only when it was added, so an abort writes nothing.
- Tests added: `tests/table/sit-and-go-leave.test.ts` (unit), `tests/storage/sit-and-go-leave.acceptance.test.ts` (fake IndexedDB), `e2e/sit-and-go-leave.spec.ts` (Chromium and WebKit, axe). Pinned replay words for the mid-hand case are [1, 1, 2, 3]: the user folds, seat 6 raises and wins at showdown, seat 4 busts, giving 2nd of 6.
- No new dependencies. 369 changed lines.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01 | AC#1 | Store test: leave between hands, stacks [0,2500,2500,2500,1500,0] | Pass | report and record show 4, tile "4th of 6", no paused session |
| SPEC-02 | AC#2 | Store test: fold to leave, hand played out, seat 4 busts | Pass | position 2, "2nd of 6", no hand 41 |
| SPEC-03 | AC#3 | Record re-parse | Pass | position 4, players 6, no hand after 40 |
| SPEC-04 | AC#1, AC#3 | Existing position kept; cash session untouched | Pass | position 3 kept; cash has no position key |
| SPEC-05 | AC#1-3 | Unit test of the rule (2, 6 and 10 players, edited record, same-object cases) | Pass | every result passes `parseSessionRecord` |
| SPEC-06 | AC#1, AC#3 | Playwright, Chromium and WebKit, axe | Pass | "4th of 6", no dialog, hands stay [40], no `$` or "prize", 0 axe violations |
| SPEC-07 | AC#2 | Playwright, pinned words, Chromium and WebKit | Pass | "2nd of 6", hands [40], seat 4 on 0 |
| SPEC-08 | DoD | lint, typecheck, `npm test` | Pass | 425 files, 1767 tests passed (66 opt-in skipped); coverage thresholds hold |
| SPEC-09 | DoD | golden suite and full Playwright | Pass | 300 golden tests; 607 Playwright passed, 21 skipped |
| SPEC-10 | DoD | CI, doc, diff scope | Pass | `src` diff touches only the two files above |

- Build gate: 1 run, PASS.
- Judge round 1: PASS, 10 of 10 SPEC items, all ACs and DoD items checked. The judge also played real games in Chromium and WebKit and tested both routes. Leave table between hands gave "6th of 6" (all 5 bots had chips), with the stored record, report, Home "Last session" tile and Statistics row agreeing. "End session and start" from Home gave the sit-and-go record the same position. Mid-hand Leave plus Confirm finished the hand first. A holdout check stored a position of 2 against stacks that give 6th, and the stored 2 was kept.

## Review
One round, nothing blocking. The code reviewer passed all 10 SPEC items on correctness and test strength. The security reviewer had no findings: the stored record goes through `parseSessionRecord` before the new function runs, so the computed value is always a valid whole number in 1..players.

### Non-blocking review notes (deliberately not fixed)
- MINOR `keep-existing-position-indistinguishable-from-recompute` (acceptance test line 112): the "keeps an existing position" store case uses stacks whose recomputed value (3) equals the stored one, so an `ended()` that always overwrote would pass that case. The unit test (`toBe` identity) still pins the rule, and the judge's holdout (stored 2 vs. stacks giving 6th, 2 kept) confirmed it. Not changed because the file is locked.

## How to try it
- `npm test`, `npx vitest run tests/golden`, `npx playwright test e2e/sit-and-go-leave.spec.ts`
- By hand: start a 6-player sit-and-go, play a hand or two, click "Leave table" at the hand result. The Session Report shows "Nth of 6". Or pause, go Home, start a new game and choose "End session and start"; Home then shows the Result for the ended sit-and-go.

## Run metrics
Questions asked 0 (1 auto-accepted Q-1) · assumptions logged 5 (A-1 to A-5, A-3 became Q-1) · review rounds 1 · judge rounds 1 · gate runs 1 · escalations 0 · sendbacks 0 · changed lines 369.

## Known limitations and follow-ups
- No follow-ups from this story.
- Related, already tracked: TASK-5.12 (a finished sit-and-go left within 1.5 s). Not affected by this story, because such a record already has a position.

### Not tracked (below the value bar)
- [infra] none. The MINOR test-strength note above is closed by the judge's holdout check.

## Lessons for the factory (proposals — not applied)
None. The run had no send-backs, no failed items and no escalations.
