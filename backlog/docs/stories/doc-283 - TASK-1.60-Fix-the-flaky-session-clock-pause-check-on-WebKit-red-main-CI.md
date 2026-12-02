---
id: doc-283
title: 'TASK-1.60: Fix the flaky session-clock pause check on WebKit (red main CI)'
type: other
created_date: '2026-12-02T18:34:00Z'
updated_date: '2026-12-02T18:34:00Z'
---
# TASK-1.60: Fix the flaky session-clock pause check on WebKit (red main CI)

Status: Done · Completed: 2026-12-02 · Epic: TASK-1 — Prove the game headlessly · Milestone: m-2 · Requirements: n/a (guards TASK-4.9 REQ-072.1 / REQ-072.2) · Branch: doit/TASK-1.60

## What was asked
Main CI run 46930793036 failed at `e2e/session-clock.spec.ts:183` ("a 1-hour pause is left out of the time and the pace") on WebKit. The failure message was `clock never read Played 30:00 · 100 hands/hr`. The same test also failed once on the TASK-13.8 branch. The task asked for three things:
1. Reproduce the failure under forced lag, then show it passes after the fix, in Chromium and WebKit.
2. Fix the harness if that is the cause, with no assertion weakened. If it is a product bug, write a failing test first.
3. Run the spec 30 times in a row per browser, and keep the full e2e suite green.

Spec: doit/TASK-1.60/spec.md.

## Assumptions made without asking — please review
Autopilot run. Q-1 to Q-3 were auto-accepted at the recommended option (see next section). The build logged A-1 to A-5 in the spec. state.json counts 0 questions and 0 assumptions, so those counters under-report.

| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| A-1 | `flush(page)` is one `page.evaluate` of three chained MessageChannel hops. It reuses `flushAndCount` and ignores the count | yes | React queues a commit's passive effects as a scheduler task, and the scheduler is MessageChannel-driven. FIFO hops queued afterwards run after it. Measured: fixes the reproduction 10/10 per browser | Use a full `settle`. It is slower and also waits for worker replies |
| A-2 | Only `runUntilMyTurn`'s success path and `runUntil`'s bound path flush. The per-slice loop is unchanged | yes | Smallest blast radius. A per-slice flush would add a round trip to every slice of every `runUntil` caller | Flush before every `runUntil` check |
| A-3 | Forced lag means a slow page task queue. `delayMessageChannels(20)` delivers every MessageChannel message 20 real ms late, in order, through a blob-worker timer | yes | It reproduced the CI symptom every time (5/5 WebKit, 1/1 Chromium). Delayed worker replies alone did not (5/5 green) | CPU-load stress, which is not deterministic |
| A-4 | `TLH_E2E_MC_LAG=<ms>` (unset by default) makes `installPausedClock` add `delayMessageChannels(ms)` first | yes | The locked `session-clock.spec.ts` can only be run under lag through an env knob. It mirrors the `TLH_SLOW_TESTS` opt-in | Copy the scenario only into the new spec |
| A-5 | SPEC-01 runs the fake clock 10 s, not the locked 15 min | yes | Under 20 ms lag 900 ticks cost about 18 s real, near the 30 s test timeout. The race only needs the long `runFor` to start before the turn's effects run | Keep 15 min and raise `test.setTimeout` |

## Clarifications and decisions
- Q-1 (auto-accepted): `runUntilMyTurn` flushes before returning. This changes timing for 38 locked specs. It was gated on a green full `npm run e2e` in both browsers.
- Q-2 (auto-accepted): `runUntil` flushes and re-checks once at its bound before throwing. It reaches 68 locked files. Behaviour changes only for runs that would otherwise fail. Bounds, defaults and message are unchanged.
- Q-3 (auto-accepted, recorded deviation): SPEC-03 used a single queued message. That could not fail before the fix, because Playwright's clock queues its own MessageChannel yield ahead of the test message, and it passed 20/20 on the old harness. SPEC-03 now uses a two-hop form, which was red 10/10 before the fix and green after, in both browsers. The judge was told to assess it on substance.
- D-1: Classified as a test-harness race, not a product bug. The product shows the right time on every render. The fix lives in `e2e/support/paused-clock.ts`, and the locked spec is not edited.
- D-2 and D-3: These follow from Q-1 and Q-2.

Cause: `runUntilMyTurn` returned before React's passive effect re-armed the SessionClock's 1 s interval. A long `runFor` then jumped past the deadline with no tick, so the failure snapshot showed "Played 15:00".

## What was built
Test-only. There is no change under `src/` (191 lines added in 2 files).
- `e2e/support/paused-clock.ts` (+46):
  - New `flush(page)`: three MessageChannel hops, with no fake time and no wait for workers.
  - `runUntilMyTurn` calls `flush` before returning.
  - `runUntil` flushes and checks once more at its bound, then throws exactly as before.
  - New `delayMessageChannels(ms)`, which delays every MessageChannel message in order.
  - `installPausedClock` honours `TLH_E2E_MC_LAG` when it is set to a positive integer.
- `e2e/paused-clock-turn.spec.ts` (new, +145): harness self-tests for SPEC-01 to SPEC-04.
  - SPEC-01 is the 1-hour pause scenario under lag.
  - SPEC-02 checks that the 1 s interval is re-armed when `runUntilMyTurn` returns.
  - SPEC-03 checks that `runUntil` sees a render queued by its last slice.
  - SPEC-04 checks that `runUntil` still throws at its bound when the condition never holds.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01 | Resumed clock check under lag | New self-test | Red before the fix, green after, both browsers | judge/round-1.json |
| SPEC-02 | `runUntilMyTurn` returns after the turn's effects | New self-test | Red before the fix, green after | reviews/round-1/code.json |
| SPEC-03 | `runUntil` sees the last slice's render | New self-test (two-hop form, Q-3) | Red 10/10 before the fix, green after | qa.md |
| SPEC-04 | Bound failure unchanged | New self-test | Passes before and after | judge/round-1.json |
| SPEC-05 | Locked `session-clock.spec.ts` under `TLH_E2E_MC_LAG` | Run unchanged | Failed before the fix, 10/10 after | build-log.md |
| SPEC-06 | 30 repeats per browser, plus the full suite | `--repeat-each` with `--workers 1`, plus full e2e | 180/180 per browser at 30x. Full e2e: 864 passed | gates/build-*.json |

- Gate runs: 4. Judge round 1: PASS (6/6, no failed or unproven items, no escalation). `paused-clock-turn.spec.ts` is hash-locked in state.json.

## Review
Round 1 had a code reviewer and a security reviewer. Neither raised a blocking finding. Security: the only external input is `TLH_E2E_MC_LAG`, which is checked with `Number.isInteger` and `> 0` before it reaches page code, so there is no injection path.

### Non-blocking review notes (deliberately not fixed)
- NIT, `e2e/paused-clock-turn.spec.ts:31`: `spyOnSecondIntervals` records every 1000 ms `setInterval`, not only SessionClock's. SessionClock is the only 1 s interval today, so the test is accurate. A future unrelated 1 s interval could make SPEC-02's last-entry assertion pass or fail for the wrong reason.

## How to try it
- `npx playwright test e2e/paused-clock-turn.spec.ts`
- `TLH_E2E_MC_LAG=20 npx playwright test e2e/session-clock.spec.ts --project=webkit` runs the locked spec under forced lag.
- `npx playwright test e2e/session-clock.spec.ts --repeat-each=30 --workers=1 --project=webkit`

## Run metrics
Questions: 3 (all auto-accepted; state.json shows 0) · assumptions: 5 (state.json shows 0) · review rounds: 1 · judge rounds: 1 · gate runs: 4 · escalations: 0 · sendbacks: 0 · changed lines: +191 in 2 files, none in `src/`.

## Known limitations and follow-ups
- The 20 ms MessageChannel lag is a model of a slow runner, not a measurement of the CI machine. The cause was confirmed by reproducing the symptom and by the fix removing it.
- Other `runUntil` callers' per-slice renders are not flushed (A-2). If another WebKit flake shows the same shape, flush per slice.
- No follow-up fixes an actual failure, so no task is needed. The interval-spy NIT is below the value bar.

### Not tracked (infra, below the value bar)
- [infra] Gate runs collided on port 4173 with the builder's own e2e runs. It did not cause a real failure, since gates were re-run.
- [infra] A GitHub Actions outage delayed and cancelled main's CI earlier. It is unrelated to this fix.

## Lessons for the factory (proposals — not applied)
- The spec's SPEC-03 could not fail on the old harness, so the builder was blocked and Q-3 was needed. When a spec item is a red-first test of a race, the spec stage should prove the item is red on the current code before approval.
- Gate runs and builder runs share port 4173. Give gate runs their own port, or have the builder avoid the port while a gate is running.
- state.json `questions` and `assumptions` stayed at 0 although 3 and 5 were logged. The counters should be updated when autopilot auto-accepts, or removed.
