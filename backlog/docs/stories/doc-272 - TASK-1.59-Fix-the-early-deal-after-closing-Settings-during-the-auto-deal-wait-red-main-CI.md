---
id: doc-272
title: >-
  TASK-1.59: Fix the early deal after closing Settings during the auto-deal wait
  (red main CI)
type: other
created_date: '2026-12-02T02:28:00Z'
updated_date: '2026-12-02T02:28:00Z'
---
# TASK-1.59: Fix the early deal after closing Settings during the auto-deal wait (red main CI)

Status: Done · Completed: 2026-12-01 · Epic: TASK-1 · Milestone: m-2 · Requirements: n/a (guards TASK-12.3 SPEC-08 / REQ-050.7) · Branch: doit/TASK-1.59

## What was asked
Main CI run 46776932585 failed at `e2e/settings-overlay.spec.ts:337`. 950 ms after Settings closed, the header already read `Hand #2`. Find the cause, fix it without loosening the locked test, and prove it holds in Chromium and WebKit. Spec: doit/TASK-1.59/spec.md.

## Assumptions made without asking — please review
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| A-1 | `settle` gives up silently after 2 000 ms real time with requests still in flight, then lets the check run | yes | A hung worker must not turn a harness wait into a hang or a new failure | Throw on cap |
| A-2 | "React has committed" means three chained `MessageChannel` hops after the in-flight count reads 0, re-polled until a poll ends at 0 | yes | A reply's React commit and passive effects are queued before the hops. Measured 15/15 green per browser. rAF is faked, so it can't be used | Use another wait |
| A-3 | `settle` runs only inside `slicesUntil` (both branches), not in `runUntil`, `runUntilMyTurn` or `slices` | yes | Smallest blast radius. Only 3 spec files call `slicesUntil` | Settle in `runUntil` too (touches about 49 spec files) |
| A-4 | The counter is `postMessage` calls minus `message` events per Worker, clamped at 0, dropped on `terminate()`. Wrappers added later (e.g. `delayWorkerReplies`) are fine | yes | The advice worker answers every request with exactly one message | Count only the advice worker by URL |
| A-5 | The self-test simulates a slow runner with `delayWorkerReplies(20)` installed before `installPausedClock`, plus a check that waits 100 ms real after reading the DOM | yes | Reproduced the CI failure 15/15 in each browser. CPU stress was not deterministic | CPU-load stress |

## Clarifications and decisions
Autopilot: Q-1 to Q-4 were auto-accepted with the recommended option. Please review them, because they touch locked tests.
- Q-1: `e2e/settings-overlay.spec.ts` (TASK-12.3) now runs `slicesUntil` with settle. The file is unchanged.
- Q-2: `e2e/next-hand.spec.ts` (TASK-3.4) gets the same, so its auto-deal timing becomes exact. The file is unchanged.
- Q-3: `e2e/review.spec.ts` (TASK-9.1) gets the same. The file is unchanged.
- Q-4: about 24 locked specs that use `installPausedClock` get the passive worker-request counter, gated on a green full `npm run e2e` in both browsers (including `save-failed.spec.ts`, whose Worker overrides sit on top of the counter).

Decisions:
- D-1: classify as a test-harness race and fix only in `e2e/support/paused-clock.ts`. No product change.
- D-2: `slicesUntil` settles before each check.
- D-3: `installPausedClock` installs the counter, which is the only way to reach the locked test unchanged.

## What was built
Root cause: a test-harness race. The product timer is correct. It deals after 1 500 ms of unfrozen time (`useTableSession.ts`, `frozen-wait.ts`). The advice worker runs in real time, outside the fake clock. Its reply, and the React commit that records the wait's `startedAt`, can land between a `slicesUntil` check and the next `page.clock.runFor(50)`. The test then saw `Hand over` one slice late and opened Settings 550 ms into the wait. Only 950 ms then remained, so the deal came early. With forced lag the diagnosis gave `seen − start = 50`, a resume delay of 950 and `Hand #2` at C+950, in both browsers.

The fix is test-only, with no `src/` change:
- `e2e/support/paused-clock.ts`: `countWorkerRequests` is a page init script that counts in-flight Worker requests and exposes `window.__workerRequestsInFlight()`. `settle(page, maxRealMs = 2000)` polls until nothing is in flight, then runs three `MessageChannel` hops. It never advances the fake clock. `installPausedClock` installs the counter, and `slicesUntil` (bounded and unbounded) settles before every check. Review round 1 fix: the axe timer worker is saved as `window.__axeTimerWorker` and terminated in `restorePausedTimers`, so it no longer counts.
- `e2e/paused-clock-helper.spec.ts` (new self-test): SPEC-02 forces the race, SPEC-03 checks the silent-worker cap, SPEC-04 checks that terminated workers stop counting.
- `e2e/paused-clock-counter.spec.ts` (new, added in review fix): after an axe scan 0 requests are in flight, and bounded `slicesUntil` waits at least 2 s real for a silent worker without advancing the fake clock.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01 | The locked auto-deal resume test in both browsers | acceptance `settings-overlay.spec.ts` | PASS | Judge round 2 verdict; file hash unchanged |
| SPEC-02 | A late worker reply is seen at its fake time | `paused-clock-helper.spec.ts` | PASS | Red before the fix in both browsers (build-log), green after |
| SPEC-03 | Settle never hangs on a silent worker | `paused-clock-helper.spec.ts` | PASS | Judge round 2 |
| SPEC-04 | Terminated workers stop counting | `paused-clock-helper.spec.ts` | PASS | Judge round 2 |
| SPEC-05 | Full `npm run e2e` stays green | full e2e, both browsers | PASS | Gate fix-7: 779 passed, lint and typecheck green, test integrity green |
| SPEC-06 | 30 repeats per browser | manual `--repeat-each=30` | PASS | Judge round 2 (6 of 6 items passed) |

- Judge round 1 FAILED on SPEC-03 / J-1-01. The self-test's silent-worker setup raced with the app's own startup requests, so the in-flight count was not yet 0. This turned WebKit CI run 46786801683 red. The fix was a setup-only edit to the task's own locked test, made after an unlock with a reason. It waits for the Main menu to leave `data-paused="loading"` before polling the count. No assertion was removed or loosened. Judge round 2 passed all 6 items, including 60/60 runs of the helper spec at `--repeat-each=10`.
- Local gates failed 3 times only because the heavy vitest playtest files timed out under machine load (load average about 22). They passed on re-run on an idle machine.
- The orchestrator once committed in parallel with a gate that later failed. The re-gate passed on the same code.

## Review
Three rounds. Round 1 had one MAJOR (the axe timer worker leaked into the in-flight count, so a `slicesUntil` after an axe scan would wait 2 s per check). It was fixed and confirmed by a mutation check. A MINOR (no test of settle in the bounded branch) was fixed with the counter spec. A NIT (settle loop clarity) was fixed. Round 3 re-reviewed the J-1-01 fix with no new findings. Security review had no findings in any round (test-only code, nothing shipped).

### Non-blocking review notes (deliberately not fixed)
- MINOR `e2e/support/paused-clock.ts:22`: the double decrement when a later delay wrapper is installed is not documented (delay-wrapper-double-decrement).
- NIT `e2e/support/paused-clock.ts:229`: the "Copied from" comment is stale (axe-helper-copy-comment-stale).

## How to try it
- `npx playwright test e2e/paused-clock-helper.spec.ts e2e/paused-clock-counter.spec.ts e2e/settings-overlay.spec.ts --project=chromium --project=webkit`
- `npx playwright test e2e/settings-overlay.spec.ts --repeat-each=30 --project=chromium`, and the same with `--project=webkit`.
- `npm test && npm run e2e`

## Run metrics
Questions 4 (auto-accepted) · assumptions 5 · review rounds 3 · judge rounds 2 (1 FAIL, 1 PASS) · gate runs 7 · escalations 0 · changed: 3 files, 236 lines.

Recorded deviations: a third file, `e2e/paused-clock-counter.spec.ts`, was added because the helper spec was locked. Scope came to 3 files and 236 lines against a budget of 2 files and 180 lines (scope-budget warning, not a failure).

## Known limitations and follow-ups
- The same latent race may exist for other `runUntil` users. It is out of scope until it fails.
- No follow-ups to create.

Not tracked (infra, below the value bar):
- delay-wrapper-double-decrement (MINOR) and axe-helper-copy-comment-stale (NIT). Neither caused a real failure.
- Heavy vitest playtest files time out under heavy machine load. Idle re-runs passed, and it caused no CI failure.

## Lessons for the factory (proposals — not applied)
- Self-tests that count worker or app requests should wait for app startup to settle in their setup. The J-1-01 setup race cost a judge round and a red WebKit CI run. A check in the spec template for "setup waits for idle" would help.
- Do not commit in parallel with a running gate. The commit landed before the gate failed and had to be re-gated.
- Gate timeouts for the vitest playtest files under load produced 3 false failures. Consider running the gate only when the machine is idle, or a retry for timeout-only failures.
- The spec budget (2 files, 180 lines) did not anticipate a second self-test file after the helper spec was locked. Budget one extra file when a new test file will be locked.
