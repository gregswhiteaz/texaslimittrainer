---
id: doc-229
title: 'TASK-3.30: Make the slow 200-rapid-hands pace test survive the user busting'
type: other
created_date: '2026-11-30T01:13:00Z'
updated_date: '2026-11-30T01:13:00Z'
---
# TASK-3.30: Make the slow 200-rapid-hands pace test survive the user busting

Status: Done · Completed: 2026-11-29 · Epic: TASK-3 — Play hands at the table · Milestone: m-2 · Requirements: REQ-007.2, REQ-024.3 (test only, no new requirement) · Branch: doit/TASK-3.30

## What was asked
The opt-in slow test `200 rapid hands with a folding user finish in under 60 minutes` (`e2e/rapid-pace.spec.ts`) plays an always-folding user. That user loses about one blind per hand and busts around hand 160-200. The "Out of chips" dialog opens and the test's hand-to-hand step waits forever (found as TASK-4.6 judge finding J-1-01). The task: make the test click Rebuy through the real UI and reach hand 201, with every assertion, bound and count unchanged. Two ACs: the test survives a bust, and it passes three times in a row. Spec: doit/TASK-3.30/spec.md.

## Assumptions made without asking — please review
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| Q-1 (auto-accepted) | Edit the locked `e2e/rapid-pace.spec.ts` (owners TASK-3.13 and TASK-3.27). The file was unlocked under both owners, with the reason recorded in each owner's history. | yes | The fix lives in this file's helper. Autopilot took the recommended option (qa.md). | Revert the commit. The lock is re-recorded by the integrity check. |
| A-1 | Before clicking Rebuy the test waits `holdMs` (1.5 s in the 200-hand test), as it already does before `Deal next hand`. | yes | The rebought hand still takes at least the 1.5 s next-hand pause, so the `200 * NEXT_HAND_DELAY_MS` lower bound keeps its meaning. Cost is about 1.5 s per bust. | Click Rebuy at once. |
| A-2 | The rebuy count goes into the existing `hands-per-hour` annotation as `rebuys`. No assertion is made on it. | yes | It shows that the Rebuy path really ran, and it adds no check. | Drop the field. |
| A-3 | "Three times in a row" is proved with one Chromium run, `--repeat-each=3 --workers=1`, and at least one run must show `rebuys >= 1`. | yes | Sequential repeats and one JSON report. The test skips WebKit. | Three separate invocations. |

## Clarifications and decisions
- Q-1: see the table. No questions went to the user (state: 0 questions, 0 escalations).
- D-1 (recorded deviation from spec rule 3): the spec said to click Rebuy whenever the dialog is seen. That raced (see fix-brief.md). Auto-deal starts hand n+1, a blind puts the user all-in, and hand n+1 busts before the wait in `toNextHand(n)` returns. The `Hand #n+1` header and the dialog are then both visible. Clicking Rebuy deals n+2, and the wait for `#n+1` times out. This happened in 3 of 3 runs in the second slow proof. The fix: click Rebuy only when the next hand's header is not yet visible. Otherwise return as usual, and the next call, `toNextHand(n+1)`, handles that hand's dialog. The orchestrator approved it under autopilot.

## What was built
Test-only change in one file, `e2e/rapid-pace.spec.ts` (29 of a 30-line budget):
- New locator `rebuyButton(page)`: the `Rebuy` button in the dialog named `Out of chips`.
- `toNextHand(page, n, holdMs)` also waits for the Rebuy button. If the user is out of chips and `Hand #n+1` is not yet visible, it waits `holdMs`, clicks Rebuy and waits for the next header. It now returns true if it rebought.
- The 200-hand test counts rebuys and adds `rebuys` to the `hands-per-hour` annotation, for example `{"hands":200,"elapsedMs":...,"handsPerHour":...,"rebuys":1}`.
- No change to `src/`, assertions, constants or timeouts. The `expect` count stays at 27 and the test keeps its 6 in-test expects. No new dependencies. The other two callers of `toNextHand` (10- and 5-hand slow tests, 6-max and 10-player 300 ms checks) are unaffected.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01 | The test clicks Rebuy in the bust dialog and reaches hand 201 | Slow 200-hand run plus a judge holdout | PASS | The judge's 3 runs passed with rebuys 1/1/1, and all six assertions held. In the holdout, a user on $4 busts, and the same step rebuys and shows Hand #14. A second holdout reproduced the auto-deal-then-bust race. The guarded step returned false at n=13 and rebought at n=14. Headers stayed in order through #33. |
| SPEC-02 | No assertion, bound or timeout loosened | 3x slow run and diff check | PASS | 3/3 passed. The diff touches no `expect(` line. The `expect` count is 27 at base and at head. `doit.py test-integrity` was clean. |
| SPEC-03 | Normal runs unchanged, lint and typecheck clean | `npx playwright test e2e/rapid-pace.spec.ts` | PASS | 4 passed (paused-clock tests, Chromium and WebKit) and 6 skipped (slow tests). Lint and typecheck were clean. The other two callers passed with `TLH_SLOW_TESTS=1`. |

- Slow proof command: `TLH_SLOW_TESTS=1 npx playwright test e2e/rapid-pace.spec.ts -g "200 rapid hands" --project=chromium --repeat-each=3 --workers=1`.
- Builder's runs: 3/3 passed, rebuys 0, 1 and 1.
- Judge's runs: 3/3 passed in 18.7 min, rebuys 1, 1 and 1. Pace was about 1930 hands per hour (elapsed about 371-373 s).
- `npm test`: 1716 passed, 62 skipped, 0 failed. Lint and typecheck clean. Branch CI and Visual were green on head 37f1aeab.
- Gates: 4 runs (build-1, fix-2, fix-3, fix-4). Judge round 1: PASS. Both ACs are checked.
- Judge rounds: one. The spec-rule-3 race was found in the build phase by the builder's slow proof and fixed through the fix brief before review.

## Review
One round. The code reviewer's rubric all passed and the security reviewer had no findings. The reviewer confirmed the guard logic. Auto-deal is suppressed while the user is busted (`useTableSession.ts:86-89`). A dialog seen while `#n+1` is hidden belongs to hand n. A dialog seen while `#n+1` is visible belongs to n+1 and is handled by the next call, so there is no double rebuy and no skipped hand. The only remaining stall window is an n+2 auto-deal landing between `waitFor` and `isVisible`. That needs more than 1.5 s to pass within a few CDP round trips, and it predates this change.

### Non-blocking review notes (deliberately not fixed)
- MINOR `e2e/rapid-pace.spec.ts:189` (`rebuy-guard-undocumented`): the doc comment of `toNextHand` does not explain the `!(await next.isVisible())` guard. Someone could remove it and bring the race back. The suggested fix is a short clause such as "If hand n + 1 is already showing (it was auto-dealt and busted at once), its Rebuy is left to the next call." The file had 1 line of budget left.

## How to try it
```
TLH_SLOW_TESTS=1 npx playwright test e2e/rapid-pace.spec.ts -g "200 rapid hands" --project=chromium
npx playwright test e2e/rapid-pace.spec.ts   # normal run, slow tests skipped
```
A slow run takes about 6 minutes per repeat. The `hands-per-hour` annotation shows `rebuys`.

## Run metrics
Questions asked 0 · assumptions logged: Q-1 plus A-1 to A-3 (state counter shows 0) · review rounds 1 · judge rounds 1 · gate runs 4 · escalations 0 · changed lines 29 in 1 file.

## Known limitations and follow-ups
- The 200-hand test stays on a random deal. A random deal can rarely avoid a bust, so `rebuys` may be 0 in a run. The builder saw 0 once, and the test still passed.
- Follow-ups to track: none.

Not tracked (below the value bar):
- The MINOR comment note on the undocumented guard above. This task is itself a follow-up, so the no-follow-up-of-a-follow-up rule applies, and the behaviour is covered by the passing test and this doc.

## Lessons for the factory (proposals — not applied)
- The spec's rule 3 was written without checking the auto-deal timing, and the race cost a fix round and an extra ~19-minute slow proof. When a spec describes a test helper that races UI state, the spec author should list the possible orderings (here: dialog for hand n versus hand n+1 already dealt). The spec should also say that the builder runs the slow proof early.
