---
id: doc-324
title: 'TASK-16.12: TAG pure bluffs pay for themselves'
type: other
created_date: '2026-12-16T02:48:00Z'
updated_date: '2026-12-16T02:48:00Z'
---
# TASK-16.12: TAG pure bluffs pay for themselves

Status: Done · Completed: 2026-12-15 · Epic: TASK-16 — Play against bots that bluff · Milestone: m-6 · Requirements: REQ-112.1, REQ-112.2 · Branch: doit/TASK-16.12

## What was asked
Make REQ-112.1 a pass bar. On an all-TAG 6-max cash `--check-styles` run, the share of TAG's pure bluffs (continuation-bet and river bluffs) that won without a showdown must be at least their mean break-even fold rate. If it is not, the run prints an `Outside band:` line and exits 1. Mixed runs and every other run keep reporting the two figures only (REQ-112.2). Bot behaviour does not change. Spec: doit/TASK-16.12/spec.md.

## Assumptions made without asking — please review
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| A-1 | The pass bar applies to exactly the runs where TAG's REQ-111.1 bands are judged: `--check-styles`, `--size 6`, `--game cash`, no `--lineup`, at any `--hands`. A short run could fail from sample noise, as the bands can. | yes | Same run as REQ-111.1, one rule for a "judged all-TAG run" | Judge only at `--hands >= 100000` |
| A-2 | The comparison uses the printed one-decimal values: pass when `round1(share) >= round1(mean)`. Equal passes. `n/a` (no pure bluffs) fails. | yes | Matches how bands are judged, so the verdict matches what the reader sees | Compare unrounded values |
| A-3 | No new 100,000-hand test. AC#1 is covered by the existing locked slow test `tag-bluff-profile` (same command, seed 42), a fast 2,000-hand acceptance test, and the Judge's three-seed CLI runs. `test:slow` is unchanged. | yes | Slow tests stay opt-in and lean | Add a slow test |
| A-4 | The forced-failure end-to-end test uses a policy seam that records each pure bluff's break-even as 0.99. The bluff audit then also reports record mismatches, so the test checks the REQ-112.1 line is among the `Outside band:` lines and the exit is 1. The "only this line" check is the unit test. | yes | Share can't be lowered without changing play | A test-only threshold knob in `STYLE_BANDS` |

## Clarifications and decisions
- Q-1 (wording and re-pins): AUTO-ACCEPTED by autopilot as the recommended option (a). This was not a user decision. Option (a): the judged TAG `Bluffs:` line ends `(REQ-112.1 pass bar: won without showdown must be at least the mean)`, a miss adds a REQ-112.1 `Outside band:` line, and the help clause names REQ-112.1. It re-pins locked `tag-bluff-profile.acceptance.test.ts:56` (owner TASK-16.7) one-for-one and the unit `cli.test.ts` help strings. Rejected: (b) keep "(reported, no pass bar)" everywhere, which would contradict the verdict; (c) add a separate `Bluff profit:` line.
- D-1: the flag is a per-style `pureBluffProfit?: true` on a judged-style entry set by the CLI, not a field of `STYLE_BANDS`. Tests that pass their own band table still get the check.
- D-2: failure line `Outside band: TAG pure bluffs won without showdown <share> (<won>/<pure>), must be at least the mean break-even fold rate <mean> (REQ-112.1)`, placed after the bluff-band lines and before the forbidden-bluff and audit lines.
- D-3: the pass-bar suffix appears only on the flagged (judged) line. All other lines keep `(reported, no pass bar)`.
- No TAG re-tune was needed: measured margin is about 18.5 points.

## What was built
- `src/playtest/bluff-check.ts`: `pureBluffProfit` flag on `JudgedBluffBands` entries; new `judgePureBluffProfit(tallies, judged)` returning the REQ-112.1 line; the flagged style's `Bluffs:` line gets the pass-bar suffix.
- `src/playtest/cli.ts`: TAG on the all-TAG 6-max cash check run gets `pureBluffProfit: true`; `judgePureBluffProfit` joins `extraOutside` (so it fails the check and exits 1); the `--check-styles` help clause names REQ-112.1 and "(REQ-027, REQ-111, REQ-112)".
- Tests: new `tests/playtest/tag-bluff-profit.acceptance.test.ts` (5 tests); 2 unit tests in `tests/playtest/bluff-check.test.ts`; re-pins in locked `tag-bluff-profile.acceptance.test.ts:56` and `cli.test.ts` (2 help lines).
- Docs: `docs/stats/style-stats.md` bluff-figures paragraph and the "pass bar comes with TASK-16.12" sentence.
- Bot behaviour, `tag.json`, figure computation and CI are untouched. No new dependencies.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01 | AC#1, DoD#1 | acceptance: all-TAG check run prints suffix, share >= mean, exit 0 | PASS | Judge holdout: all-TAG 1000 hands seed 99 also passes |
| SPEC-02 | AC#2, DoD#1 | unit: 19.9% vs 20.0% fails, equal passes, n/a fails | PASS | Holdout: rounded compare, STYLE_ORDER, flag-only cases |
| SPEC-03 | AC#2 | acceptance: forced share below mean, exact line, exit 1 | PASS | Holdout: independent seam (break-even 0.95), exit 1 |
| SPEC-04 | AC#3, DoD#1 | acceptance: Mixed run with TAG below mean exits 0, reported only | PASS | Mixed 2000 seed 42: TAG 18.9% vs 19.8%, no REQ-112.1 line |
| SPEC-05 | AC#3 | acceptance: judged only on all-TAG 6-max cash check runs | PASS | |
| SPEC-06 | DoD#4 | acceptance: 100k run is the opt-in slow test; `test:slow` unchanged | PASS | |
| SPEC-07 | AC#1, DoD#5 | CLI 100,000 hands, seeds 42, 7, 1234 | PASS | table below |
| SPEC-08 | AC#1, AC#3 | unit: only flagged styles get the suffix | PASS | |
| SPEC-09 | DoD#2,3,6-9 | `npm run lint && npm run typecheck && npm test` | PASS | 568 files passed / 12 skipped; 2278 tests passed / 72 skipped; coverage 91.38/91.47/87.96/91.82 |

All-TAG 6-max 100,000 hands `--check-styles` (all exit 0, `Style check: passed`, 0 invariant violations, pass-bar suffix printed):

| Seed | Won without showdown | Mean break-even | Margin |
|---|---|---|---|
| 42 | 36.8% (4483/12192) | 17.9% | +18.9 |
| 7 | 36.4% (4410/12106) | 17.9% | +18.5 |
| 1234 | 36.4% (4475/12304) | 17.9% | +18.5 |

REQ-112.2 (reported only): Mixed 6-max seed 42, TAG 21.8% (927/4251) vs mean 19.6%, exit 0. The locked slow test `tag-bluff-profile` run alone with `TLH_SLOW_TESTS=1`: 6/6 pass. Judge holdout 26/26; integrity PASS.

Gate history: builds #1 and #2 failed because the gate's `npm test` overlapped the builder's own background `npm test` on the coverage folder. Build #3 passed (331 changed lines, 7 files). Judge round 1: PASS, no send-backs. Branch CI has not run yet; merge and main's CI come after this doc.

## Review
Code review round 1: 0 blocking findings. Security review skipped: the change is playtest CLI reporting and judging only (no storage, network, URL parsing, HTML, dependency or CI change).

### Non-blocking review notes (deliberately not fixed)
- NIT: `docs/stats/style-stats.md` ~line 134, the TASK-16.12 sentence wraps awkwardly ("is described" / "under Bluff figures above"). Reflow only.

## How to try it
```
npm run -s playtest -- --hands 100000 --seed 42 --size 6 --check-styles
npm run -s playtest -- --hands 2000 --seed 42 --size 6 --lineup mixed --check-styles   # TAG reported only
TLH_SLOW_TESTS=1 npx vitest run tests/playtest/tag-bluff-profile.acceptance.test.ts
```

## Run metrics
Questions: 1 (auto-accepted) · assumptions logged: 4 · review rounds: 1 · judge rounds: 1 · gate runs: 3 (2 failed on infrastructure overlap) · escalations: 0 · changed lines: 331 across 7 files.

## Known limitations and follow-ups
- A short all-TAG judged run could in theory fail from sample noise (A-1); the help text already warns of this for bands.
- Not tracked (infra, below the value bar): doit/TASK-16.7/state.json lists the tag-bluff-profile file twice in `relock_pending` (tooling bookkeeping; re-locks happen on that owner's next green gate; no failure caused).
- Not tracked (NIT): the docs line-wrap above.
- No follow-up tasks.

## Lessons for the factory (proposals — not applied)
- Builder's background `npm test` collided with the gate's `npm test` on the coverage folder, costing two gate runs. Proposal: the builder prompt should say never to leave a test run in the background when calling the gate, or the gate should use its own coverage directory. [infra] It did cause real (false) gate failures, but no product failure.
