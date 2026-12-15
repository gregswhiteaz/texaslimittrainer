---
id: doc-319
title: 'TASK-16.7: TAG meets its bluff profile and keeps its bands and strength'
type: other
created_date: '2026-12-15T17:17:00Z'
updated_date: '2026-12-15T17:17:00Z'
---
# TASK-16.7: TAG meets its bluff profile and keeps its bands and strength

Status: Done (pending orchestrator close) · Completed: 2026-12-15 · Epic: TASK-16 — Play against bots that bluff · Milestone: m-6 · Requirements: REQ-111 (REQ-111.1, .6, .7, .8) · Branch: doit/TASK-16.7

## What was asked
TAG already bluffs with all three rules and the playtest prints its bluff figures (TASK-16.6), but nothing judged them. The story gives TAG's two REQ-111.1 figures bands on an all-TAG 6-max cash `--check-styles` run: river bluffs 8-20% of river bets, and heads-up continuation-bet rate (value and bluff) 60-80%. A miss prints an `Outside band` line and exits 1 (REQ-111.8). It also asks that the Mixed 6-max bands, TAG's strength and all-TAG WTSD (<= 42) still hold. Spec: doit/TASK-16.7/spec.md.

## Assumptions made without asking — please review
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| A-1 | TAG's bluff bands are judged only on `--check-styles` runs with no `--lineup`, `--size 6`, `--game cash`. Other runs print the bluff line as TASK-16.6 did. | yes | REQ-111.1 defines the bands on an all-TAG 6-max run; the locked 3-seat all-TAG test is unaffected. | Judge at every all-TAG size. |
| A-2 | `tag.json` values stay (river 0.35, c-bet 0.6, semi 0.3, scare 1.5, last 1.3). Only the river-bluff and c-bet justifications gain one clause naming the band they keep TAG in. | yes | Current values already meet every band, so no value is tuned (D-1). | Edit the two clauses. |
| A-3 | A judged figure is compared after one-decimal rounding with inclusive edges (7.9 and 80.1 outside; 8.0 and 80.0 inside). A null figure is outside and prints `n/a`. | yes | Same rule as the REQ-027 style bands. | Compare unrounded values. |
| A-4 | The new 100,000-hand test runs in-process (seed 42), is opt-in (`TLH_SLOW_TESTS=1`) and is listed in `test:slow`. | yes | Existing slow-test pattern (REQ-117.4). | Run by hand only. |

## Clarifications and decisions
- Q-1 (USER-APPROVED, 2026-12-15, option a): the former AC#7 (3-seat all-TAG aggression above 65) cannot be reached by any `tag.json` bluff setting. Spec-time prototype: every setting from bluffing off to the maximum gave 62.0-62.6 at 3 seats, because each bluff a TAG opponent calls adds a call to the same aggression total. The drop from 65.2 came from TAG calling more after REQ-113, not from bluffing. Re-pin: `check-styles-three-seats.acceptance.test.ts` now asserts TAG aggression 45-66 (was `> 65`); measured 62.0. AC#7 was reworded in Backlog to match. The locked test belongs to TASK-7.46 and was unlocked under it.
- Q-2 (auto-accepted, recommended): a judged figure prints ` (band 8.0-20.0%)` after its `(part/whole)`. Failures print `Outside band: TAG river bluff share 7.9% (band 8.0-20.0%)` in the style Outside-band list, which makes `Style check: failed` and exits 1. The `--check-styles` help line gains the all-TAG 6-max clause.
- D-1: keep every `tag.json` value. D-2: bands live in `STYLE_BANDS` as optional `riverBluffShare` / `headsUpCbetRate`. D-3: bluff failures reuse the style `Outside band` list and exit path. D-4: help-line re-pin in `cli.test.ts`. D-5: the Q-1 re-pin (only the `> 65` line and its comment changed).
- Deviation (SPEC-03): the fast CLI test's timeout went from 60 s to 240 s (as `bluff-report.acceptance.test.ts`). It took 62.7 s under the coverage run's parallel load and timed out; 56.8 s in the green run, 11.9 s alone. No assertion changed (the judge's integrity check confirmed this).

## What was built
- `src/playtest/style-check.ts`: optional bluff bands on `StyleBands`; `STYLE_BANDS.TAG` gets `[8, 20]` and `[60, 80]`; `bandText` exported; `formatStyleReport(..., extraOutside)` prints the extra lines and counts them in its verdict.
- `src/playtest/bluff-check.ts`: `JudgedBluffBands`, `judgeBluffBands` (rounding, inclusive edges, n/a outside) and `formatBluffReport(tallies, judged)`. The line still ends `(reported, no pass bar)`; TASK-16.12 owns that.
- `src/playtest/cli.ts`: the A-1 judging condition, passing the lines to the style report, and the new help line. The exit-code expression is unchanged.
- `src/bots/styles/tag.json`: two justification clauses; values unchanged.
- Tests: new `tests/playtest/tag-bluff-profile.acceptance.test.ts` (SPEC-01..05, SPEC-10); new unit cases in `bluff-check.test.ts`; help re-pin in `cli.test.ts`; Q-1 re-pin in `check-styles-three-seats.acceptance.test.ts`.
- `package.json` `test:slow` lists the new file. `docs/stats/style-stats.md` gets the bluff-bands paragraph and the 3-seat sentence updated to 62.0%.
- Size: 10 files under src, tests, docs and package.json, +482/-24 lines. No new dependencies.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01 | AC#1, AC#2 | Opt-in 100k all-TAG run (seed 42) | PASS | River bluff share 11.0% (2214/20059), HU c-bet 74.3% (24281/32667), bluffs 9978 / 3763 / 2214; `Style check: passed`, exit 0 |
| SPEC-02..08 | AC#3 | Unit and fast CLI tests | PASS | Edges 7.9 / 8.0 / 20.0 / 80.0 / 80.1 / 59.9, n/a, verdict counting, help line |
| SPEC-09 | AC#4 | 100k Mixed `--check-styles` | PASS | TAG 18.8 / 14.4 / 63.2, Station 59.7 / 7.1 / 16.6, Maniac 55.6 / 53.0 / 81.2, Rock 8.4 / 7.0 / 49.1 (VPIP / PFR / AGG), `Style check: passed`. Mixed TAG river share 11.3% (1174/10383), HU c-bet 72.2% (5914/8186), unbanded (A-1). |
| SPEC-10 | DoD#4 | Test is opt-in and listed | PASS | Fast check in the new file |
| SPEC-11 | AC#5 | `playtest:million -- --strength` | PASS | TAG lower 95% bound 10.59 BB/100 vs Calling stations, 5.12 vs Rocks; vs Maniacs -5.04 reported, no bar; 0 invariant violations |
| SPEC-12 | AC#6 | Slow all-TAG WTSD tests | PASS | WTSD 39.7 (6-max), 41.2 (3 seats), 41.1 (4 seats), all <= 42 |
| SPEC-13 | AC#7 | Re-pinned 3-seat test | PASS | TAG 300000 hands, VPIP 23.6, PFR 17.3, aggression 62.0 (band 45.0-66.0), exit 0 |
| SPEC-14 | DoD | lint, typecheck, `npm test`, e2e, slow group | PASS | `npm test` 2236 passed, 70 skipped; e2e 906 passed; `test:slow` 35 files, 159 tests, 0 failed (1146 s) |
| SPEC-15 | DoD#5 | Docs and figures in this document | PASS | All figures above |
| SPEC-16 | Scope | No review text, network or storage change | PASS | Diff review |

- Gates: 3 build gate runs. All-TAG end-to-end `playtest --hands 100000 --seed 42 --size 6 --check-styles` exits 0 and the bluff line prints both bands. All-TAG VPIP / PFR / AGG 21.0 / 16.0 / 61.7.
- Judge round 1: PASS, all 16 SPEC items PASS, holdout 36 checks passed (rounding edges, n/a, line order, unjudged sizes, line-ups, Sit & Go). Integrity: the only locked-test edit is the approved Q-1 re-pin. Judge findings were LOW only: CI not yet run on the build commit (J-1-01), story doc not yet written (J-1-02, done here), console.log cleanup (J-1-03).

## Review
Round 1: code review 0 blocking; security review skipped (no storage, network, rendering, dependency or CI change).

### Non-blocking review notes (deliberately not fixed)
- MINOR: two leftover `console.log` calls in the slow AC#1 test, `tests/playtest/tag-bluff-profile.acceptance.test.ts:84`.
- NIT: the `banded` closure in `src/playtest/bluff-check.ts:195` is redefined inside the per-style loop and could be hoisted.

## How to try it
- All-TAG judged run: `npm run -s playtest -- --hands 100000 --seed 42 --size 6 --check-styles`
- Mixed run (bluff line unbanded): `npm run -s playtest -- --hands 100000 --seed 42 --lineup mixed --size 6 --check-styles`
- Slow tests: `TLH_SLOW_TESTS=1 npx vitest run tests/playtest/tag-bluff-profile.acceptance.test.ts`

## Run metrics
Questions asked 2 (Q-1 user, Q-2 auto-accepted) · assumptions logged 4 · review rounds 1 · judge rounds 1 · gate runs 3 · escalations 1 (the AC#7 decision, resolved by Q-1) · changed lines +482/-24 across 10 files.

## Known limitations and follow-ups
- Maniac, Rock and Calling station bluff bands and the REQ-112.1 pass bar are owned by TASK-16.8, TASK-16.9, TASK-16.14 and TASK-16.12; no new follow-up from this run.
- The build commit had not been pushed when judged; confirm CI is green after pushing (J-1-01).

### Not tracked (below the value bar)
- Two leftover `console.log` calls in the slow AC#1 test (MINOR).
- The `banded` closure in `bluff-check.ts` could be hoisted (NIT).

## Lessons for the factory (proposals — not applied)
- The original AC#7 was written before anyone measured whether tuning could reach it, and it parked the story for a user decision. Proposal: when a story AC names a numeric target on a figure the story only tunes, run the spec-time prototype before approving the AC.
- A fast CLI test that runs thousands of hands timed out at 60 s under the coverage run's parallel load. Proposal: spec any in-process playtest test with a 240 s timeout from the start. [infra] It caused a real failure in the coverage run, fixed here.
