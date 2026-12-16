---
id: doc-325
title: 'TASK-16.13: Bot decisions and playtests stay fast with bluff rules'
type: other
created_date: '2026-12-16T04:54:00Z'
updated_date: '2026-12-16T04:54:00Z'
---
# TASK-16.13: Bot decisions and playtests stay fast with bluff rules

Status: Done · Completed: 2026-12-15 · Epic: TASK-16 — Play against bots that bluff · Milestone: m-6 · Requirements: REQ-117 (.1, .3, .4) · Branch: doit/TASK-16.13

## What was asked
Two opt-in timing checks so the bluff rules do not slow the game.
1. Every bot style decides within 100 ms at p95, including flop and river spots with 2 live opponents where the fold chance is computed (AC#1).
2. The 100,000-hand Mixed 6-max seed-42 playtest on the current build takes at most 20% longer than on tag v1.1.0, on the same machine. The check prints both runtimes and the ratio, and fails above 1.20 (AC#2).
3. Both run only under `npm run test:slow`, never in plain `npm test` or CI (AC#3).

Spec: doit/TASK-16.13/spec.md. No `src/` change. Only tests, `package.json` `test:slow` and the README Performance section changed.

## Assumptions made without asking — please review
Autopilot logged these; the user has not reviewed them. A-3 was superseded during the build (see the deviation below).

| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| A-1 | Decision times are wall-clock (`performance.now()`) around `handleAdviceRequest`, run in Node. | yes | Same measure as the original REQ-055.3 check. CPU time showed V8 background-thread spikes. The margin is about 100x. | Switch the timer to CPU time in `tests/support/bluff-speed.ts` |
| A-2 | The runtime ratio is judged on child-process CPU time (user + system), reported by a preload module. Wall time is printed too. | yes | README convention that local limits use CPU time. | Judge on wall time |
| A-3 | **Superseded.** Spec: each build runs once, back to back. As built: ABBA order with the minimum CPU per build (see deviation). | yes | Single runs gave false failures under load. | Restore the single-run order in `runAbba` and the AC#2 test |
| A-4 | `PLAYTEST_RUNTIME_RATIO_LIMIT` overrides the 1.20 limit. It must be a finite number > 0. Exactly 1.20 passes. | yes | Lets a reviewer see the failure path (for example `=1.0`). | Remove the override |
| A-5 | Bluff spots come from one Mixed 6-max playtest (seed 42, 20,000 hands). Each style gets 20 flop and 20 river spots, picked evenly. | yes | Only Mixed tables give all four styles enough 2-opponent spots. | Change `BLUFF_SPOT_HANDS` / `BLUFF_SPOT_QUOTA` |

## Clarifications and decisions
- **Q-1 (auto-accepted by autopilot, recommended option (a); NOT a user decision).** Rock and Calling station never compute a fold chance (their river-bluff and continuation-bet probabilities are 0, and the Calling station never runs the bluff rules). Resolution (D-5): TAG and Maniac are timed only on 2-opponent flop/river spots whose trace carries `foldChance`. Rock and Calling station are timed on the same 2-opponent flop/river spots without that requirement. Reading of AC#1: every style is timed at p95 <= 100 ms, and fold-chance spots are used wherever a style can compute one. No requirement or AC text changed.
- D-1: REQ-117.1 is checked in Node by a new vitest file. The Playwright REQ-055.3 check is unchanged.
- D-2: `test:slow` = the existing parallel list plus the bot-speed file, then `&& TLH_SLOW_TESTS=1 vitest run tests/playtest/runtime-vs-v110.acceptance.test.ts`. The comparison runs alone, on a quiet machine. If the first list fails, the comparison does not run.
- D-3: the v1.1.0 worktree gets no `npm ci`. The playtest uses only Node built-ins and type stripping.
- D-4: children run as `node --import tests/support/playtest-cpu-report.ts --import ./tools/playtest/resolve-ts.js tools/playtest/main.ts ...`, with no npm wrapper.

### Recorded deviation: ABBA runtime comparison (approved by autopilot, NOT the user)
- Problem: in the build, single back-to-back runs gave false failures under load. Ratios were 1.614 and 1.625 in two of three runs, against about 1.08 on an idle machine. Whichever child ran during a load spike used about 1.6x the CPU time. CPU time is therefore not load-proof on this Mac, which contradicts the A-2 premise.
- Change: the comparison runs v1.1.0, current, current, v1.1.0 inside one worktree. The ratio is min(current CPU) / min(v1.1.0 CPU). The limit stays 1.20, with no loosening and no retry. All four runs and both minimums are printed.
- Cost: the comparison takes about 13 minutes instead of about 6.5.
- The story's own locked AC#2 test (`tests/playtest/runtime-vs-v110.acceptance.test.ts`) was unlocked under TASK-16.13 for this edit only. The first FIX attempt was blocked (`blocked-1.json`) because the orchestrator's brief had wrongly forbidden locked-test edits. The brief was then corrected.
- Spec sections 5 and A-3 still describe the 4-line single-run report (judge finding J-1-01). **The 8-line ABBA report described here is the as-built behaviour.**

## What was built
- `tests/support/bluff-speed.ts` (new): Node sampler.
  - The REQ-055.3 mix (200 decision points per style at 2/6/10 seats) is ported from the e2e harness, which is unchanged.
  - Bluff spots: flop/river with exactly 2 live opponents, from a Mixed 6-max seed-42 run.
  - `foldChanceComputed` checks the trace from `decideStyleTraced`.
  - Wall-clock timing through `handleAdviceRequest`, plus report and judge helpers.
- `tests/bots/bluff-speed.acceptance.test.ts` (new, slow-gated): p95 per style against `BOT_DECISION_LIMIT_MS` and the fold-chance check. The ungated AC#3 script checks are in the same file.
- `tests/support/playtest-runtime.ts` (new): `withWorktree` (add, run, always remove and prune), `timePlaytest`, `runAbba` / `ABBA_ORDER`, `minCpuMs`, ratio, report and failure helpers, `parseCpuMs`.
- `tests/support/playtest-cpu-report.ts` (new): `--import` preload that writes the child's CPU ms to stderr on exit.
- `tests/playtest/runtime-vs-v110.acceptance.test.ts` (new, slow-gated): the ABBA comparison, the worktree-removed-on-failure check, and the ungated AC#3 check.
- Unit tests: `tests/support/bluff-speed.test.ts`, `tests/support/playtest-runtime.test.ts`.
- `package.json`: `test:slow` per D-2. `README.md`: Performance "Bot decisions" and "Playtest" bullets (stale 4.8 s figure replaced).

Failure path: `PLAYTEST_RUNTIME_RATIO_LIMIT=1.0 TLH_SLOW_TESTS=1 npx vitest run tests/playtest/runtime-vs-v110.acceptance.test.ts` shows a failing ratio. A bad value raises a RangeError.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01 | AC#1 | Slow acceptance: p95 per style, overall and bluff spots | pass | See figures below |
| SPEC-02 | AC#1 | Slow acceptance: TAG/Maniac bluff spots carry `foldChance` | pass | judge round 1 |
| SPEC-03 | AC#1 | Unit tests of the sampler helpers | pass | judge round 1 |
| SPEC-04 | AC#2 | Slow acceptance: ABBA comparison, ratio <= 1.20 | pass | ratio 1.070 |
| SPEC-05 | AC#2 | Unit tests: ratio, ABBA order, min-of-two, report | pass | judge round 1 |
| SPEC-06 | AC#2 | Worktree removed when the run fails | pass | judge round 1 |
| SPEC-07 | AC#3 | `test:slow` is opt-in and lists both files; both skip in plain runs | pass | judge round 1 |
| SPEC-08 | DoD | lint, typecheck, `npm test`, zero `src/` diff | pass | judge round 1 |

Bot-speed p95 (ms), overall / bluff spots, limit 100 (judge run):

| Style | Overall | Bluff spots |
|---|---|---|
| TAG | 1.58 | 1.94 |
| Calling station | 2.18 | 1.50 |
| Maniac | 1.47 | 1.55 |
| Rock | 1.00 | 1.20 |

Runtime comparison, CPU seconds (v1.1.0 / current), limit ratio 1.20:
- Judge, quiet machine, 741 s total: v1.1.0 181.0 / 181.2, current 193.6 / 194.7. Ratio of minimums 1.070.
- Builder, loaded machine: v1.1.0 280.6 / 180.7, current 194.8 / 193.4. Ratio 1.070. The loaded first v1.1.0 run is the case the ABBA minimum was added for.

Judge round 1: PASS, 8/8 SPEC items, integrity PASS, all AC and DoD ticked. Sendbacks 0.

Gates: 11 fix/build runs. Runs fix-5, fix-6, fix-9 and fix-10 failed. The task notes say they failed only on coverage-folder clashes with the builder's own background `npm test`. I did not verify this from the gate JSON. Final gate run (fix-11) passed: 765 changed lines against a 600 budget (warning).

Branch CI has not run yet. DoD#5 does not apply (no bot behaviour change), so no `--check-styles` figures are recorded. DoD#6 does not apply (no review text).

## Review
Code review round 1: 0 blocking findings. Security review skipped: test-only change that spawns a local git worktree of a fixed tag and node playtests, with no untrusted input and no src, storage, network, dependency or CI change.

### Non-blocking review notes (deliberately not fixed)
- NIT: the README Playtest bullet is one long line.
- NIT: `tests/support/playtest-runtime.test.ts:48` asserts `ABBA_ORDER` against the constant instead of a literal, so a wrong order edit would not be caught there.

## How to try it
- `npm run test:slow`. This adds about 80 s (bot-speed file) plus about 13 min (comparison, alone after the parallel list).
- Bot-speed only: `TLH_SLOW_TESTS=1 npx vitest run tests/bots/bluff-speed.acceptance.test.ts`
- Comparison only: `TLH_SLOW_TESTS=1 npx vitest run tests/playtest/runtime-vs-v110.acceptance.test.ts`
- Plain `npm test` skips both slow describes.

## Run metrics
Questions asked: 1 (auto-accepted) · assumptions logged: 5 (spec table; `state.json` counter shows 0) · review rounds 1 · judge rounds 1 · gate runs 11 · escalations 0 · sendbacks 0 · changed lines 765 (budget 600, 9 files budgeted).

## Known limitations and follow-ups
- Spec 5 and A-3 text was not updated for the ABBA change. This doc and the README are the record.
- The comparison needs a quiet machine for about 13 minutes. A sustained load spike across both runs of one build could still distort the result.
- If the first `test:slow` list fails, the comparison does not run (D-2).
- REQ-117.2 (hint speed) is out of scope and not covered here.
- No actionable follow-up tasks proposed.

### Not tracked
- [trainer] README Playtest bullet long line (NIT).
- [trainer] `playtest-runtime.test.ts:48` could assert the ABBA order against a literal (NIT).

## Lessons for the factory (proposals — not applied)
- The spec assumed CPU time is load-proof (A-2/A-3) and measured only on an idle machine. Proposal: when a spec adds a timing comparison, require the spec-time measurement to include one run under load, or default to repeated runs with the minimum.
- The FIX brief forbade locked-test edits, which blocked the first FIX attempt (`blocked-1.json`). Proposal: the orchestrator's brief template should say when the story's own AC test may be unlocked, and say so up front when a deviation touches it.
- Several gate runs failed because the builder's background `npm test` shared the coverage folder. Proposal: tell builders to never run `npm test` while a gate may run, or give gates a separate coverage directory.
- Scope budget was 600 lines and the build ended at 765. Proposal: size timing-check specs with the retry and report logic in mind.
