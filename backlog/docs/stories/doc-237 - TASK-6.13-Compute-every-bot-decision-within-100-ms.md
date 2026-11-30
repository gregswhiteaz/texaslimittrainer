---
id: doc-237
title: 'TASK-6.13: Compute every bot decision within 100 ms'
type: other
created_date: '2026-11-30T09:02:00Z'
updated_date: '2026-11-30T09:02:00Z'
---
# TASK-6.13: Compute every bot decision within 100 ms

Status: Done · Completed: 2026-11-30 · Epic: TASK-6 — Face distinct opponents · Milestone: m-2 · Requirements: REQ-055 (REQ-055.3) · Branch: doit/TASK-6.13

## What was asked
As a learner, I want bots that decide within 100 ms, so hands keep moving at Rapid speed. REQ-055.3: a bot decision is computed in at most 100 ms at the 95th percentile on the reference machine (Apple-silicon Mac, latest Chrome), shown by an automated timing test that reports p95 over 200 samples across all streets and table sizes up to 10. Spec: doit/TASK-6.13/spec.md.

Result: this was a test-only story. The bots were already about 75 times faster than the limit, so no `src/` code changed.

## Assumptions made without asking — please review
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| A-1 | "Latest Chrome" means Playwright's bundled Chromium (159.0.8154.6) on the Apple M4 Pro. | yes | Earlier "measured in Chrome" stories did the same. | Use `channel: 'chrome'` (needs a local Chrome install). |
| A-2 | Each style is sampled from tables where every bot seat plays that style (`runPlaytest` with `seatStyles`, seed 42, sizes 2, 6, 10). The user seat is never sampled. | yes | Every sample is a real decision by that style. It is the only way to seat a non-TAG bot at size 2. | Sample from the Mixed/Soft/Tough presets. |
| A-3 | 200 samples per style = 12 cells (size 2/6/10 x preflop/flop/turn/river): 8 cells of 17 and 4 of 16, picked evenly in play order. Too few points throws a RangeError. | yes | Even and deterministic, with no randomness. | Seeded random or proportional sampling. |
| A-4 | Each decision is timed once with `performance.now()` around `handleAdviceRequest` on the main thread, using the app's own seed. No warm-up, and a fresh page per style. | yes | It is the worker's exact computation, and cold is the conservative choice. Message round-trip cost is excluded, because REQ-055.3 is about computing the decision. | Time inside a real worker. |
| A-5 | p95 is nearest-rank: the 190th of 200 sorted values. | yes | Standard, needs no interpolation. | Linear interpolation. |
| A-6 | The limit is 100 ms. `BOT_DECISION_LIMIT_MS` overrides it (positive finite number, otherwise a RangeError before any timing). | yes | It shows the failure path end to end. | Remove the override. |
| A-7 | No CI branch. The test is opt-in and never runs in CI. | yes | Same as the other slow e2e specs. | Add a CI print-only mode. |

## Clarifications and decisions
No questions were asked (qa.md: autopilot, no ask items).
- D-1: Time in Chromium through a Playwright and Vite IIFE harness, not in Node, because the AC names latest Chrome.
- D-2: No optimisation, because the measured p95 is at most 1.4 ms.
- D-3: Sampling runs in the page. The p95, report and verdict come from a pure helper that is unit-tested in Node on every push.

## What was built
- `tests/support/bot-speed.ts` (new): the constants, cell quotas, nearest-rank `p95`, `styleReport`, `slowStyles` and `decisionLimitMs`.
- `tests/support/bot-speed.test.ts` (new): 18 assertions. They cover the failure path with injected times, because real code is too fast to fail.
- `e2e/support/bot-speed-harness.ts` (new): the test-only IIFE. It samples decision points with `runPlaytest` and times each real `handleAdviceRequest` bot call.
- `e2e/support/table-harness-bundle.ts`: added `buildBotSpeedHarness()`.
- `e2e/bot-speed.spec.ts` (new): the opt-in, Chromium-only timing test. It skips unless `TLH_SLOW_TESTS=1`.
- `package.json`: added the spec to `e2e:slow` only. `README.md`: a "Bot decisions" bullet.
- 275 changed lines in 7 files, with no new dependencies and no `src/` changes.

## How it was verified
Measurement (SPEC-07). Machine: Apple M4 Pro. Browser: Playwright Chromium 159.0.8154.6. Sample: 200 decisions per style, across all streets and sizes 2, 6 and 10. Limit: 100 ms.

| Style | p95 (opt-in run) | Limit |
|---|---|---|
| TAG | 0.50 ms | 100 ms |
| Calling station | 1.40 ms | 100 ms |
| Maniac | 0.80 ms | 100 ms |
| Rock | 0.50 ms | 100 ms |

The judge also timed every decision point, not a sample, at sizes 2, 3, 6, 9 and 10. The slowest single decision was 4.2 ms.

| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01 | p95 within 100 ms per style | Opt-in Chromium run, plus the judge's all-points holdout | PASS | The four lines above, and a 4.2 ms max |
| SPEC-02 | Over-limit style is printed and fails | Unit test, plus the judge's boundary holdout (p95 of exactly 100 passes) | PASS | `Maniac: p95 150.00 ms > 100 ms` |
| SPEC-03 | Forced failure (AC#2) | `BOT_DECISION_LIMIT_MS=0.01` run | PASS | Exit 1, and every style's p95 printed |
| SPEC-04 | Nearest-rank p95 and report line | Unit test, plus 50 shuffles in the holdout | PASS | p95 of 1..200 is 190 |
| SPEC-05 | Limit override validation | Unit test, plus `abc` giving a RangeError | PASS | n/a |
| SPEC-06 | Never runs outside the slow group | Run without opt-in | PASS | 2 skipped (chromium, webkit) |
| SPEC-07 | Measured p95 recorded | This document | PASS | Table above |
| SPEC-08 | Standing DoD unchanged | `npm test`, lint, typecheck | PASS | 1770 tests passed, 66 skipped; coverage 90.5% statements |

- Gate run 1 passed. Judge round 1 passed 8 of 8, with integrity clean (no `src/` changes, no mocks of the timed handler). Every AC and DoD item is checked.
- Judge extras: a 1 ms limit named only the Calling station, and webkit skipped.

## Review
One round. The code reviewer's rubric was all pass, and the security reviewer had no findings. There were no blocking findings.

### Non-blocking review notes (deliberately not fixed)
- MINOR `duplicate-user-seat-constant`: `USER_SEAT = 1` in `e2e/support/bot-speed-harness.ts` duplicates `PLAYTEST_USER_SEAT` from `src/playtest/runner.ts`.

## How to try it
- `TLH_SLOW_TESTS=1 npx playwright test e2e/bot-speed.spec.ts --project=chromium`
- `npm run e2e:slow` (runs the whole opt-in group)
- Failure demo: `TLH_SLOW_TESTS=1 BOT_DECISION_LIMIT_MS=0.01 npx playwright test e2e/bot-speed.spec.ts --project=chromium`

## Run metrics
Questions 0 · assumptions logged 7 (A-1 to A-7) · review rounds 1 · judge rounds 1 · gate runs 1 · escalations 0 · changed lines 275 (7 files).

## Known limitations and follow-ups
- The message round trip (postMessage) is not timed. Responsiveness during compute is REQ-055.6, which `e2e/responsive-table.spec.ts` covers.
- Chromium only. There is no WebKit timing and no real installed Chrome.
- Not tracked (below the value bar): MINOR `duplicate-user-seat-constant` (see above).
- No follow-up tasks.

## Lessons for the factory (proposals — not applied)
Nothing went wrong in this run, so there are no proposals.
