# TASK-5.4 Q&A (autopilot, 2026-11-30)

## Q-1 Playtest CLI `--level <1-10>` replay option, printed on the violation `Replay:` line (public CLI option, help text)
Recommended: **yes**. It is accepted only together with `--replay-code` and `--game sng`. This lets a later-level sit-and-go hand be replayed exactly.
**Answer: auto-accepted (recommended).** Listed for the user's review.

## Q-2 Reword the playtest `Table:` line to show that the limits rise?
Recommended: **keep it unchanged**. The line names the starting limits, and two locked tests pin it.
**Answer: auto-accepted (recommended).** Listed for the user's review.

## Q-3 Edit TASK-1.16's locked tests/playtest/games.acceptance.test.ts:112
The test expects every sit-and-go hand at 10/20/20/40. Recommended: unlock it under TASK-1.16 and re-pin line 112 to `sitAndGoStakes(sitAndGoLevel(hand within its sit-and-go))`. Also correct the stale comment. No other assertion changes.
**Answer: auto-accepted (recommended).** Listed for the user's review.

## Q-4 (raised in build) Re-pin sit-and-go e2e seeds that no longer play the same way at level 3/4
- e2e/sit-and-go-see-results.spec.ts (TASK-5.8): the bust tests time out at hand 30, now level 3.
- e2e/sit-and-go-leave.spec.ts (TASK-5.11): the mid-hand test fails in WebKit at hand 40, now level 4.

Recommended: unlock both under their owners, plus TASK-5.8's matching acceptance test that pins the same words. Re-pin the seed stacks or replay words so each scenario plays the same way at its new level. Keep every asserted result (3rd of 6, 2nd of 6, and so on) and every assertion. Do not move the hands to level 1.
**Answer: auto-accepted (recommended).** Listed for the user's review.
