---
id: doc-323
title: 'TASK-16.14: The Calling station never bluffs'
type: other
created_date: '2026-12-16T01:54:00Z'
updated_date: '2026-12-16T01:54:00Z'
---
# TASK-16.14: The Calling station never bluffs

Status: Done (merge and CI pending) · Completed: 2026-12-15 · Epic: TASK-16 — Play against bots that bluff · Milestone: m-6 · Requirements: REQ-110, REQ-111 (.5, .6, .8) · Branch: doit/TASK-16.14

## What was asked
Make "the Calling station never bluffs" explicit and measurable (REQ-111.5). The station already never bluffs, because its decision code has no bluff layer. The story asks for four things:
1. `calling-station.json` authors zero continuation-bet, semi-bluff and river-bluff probabilities, each with a justification of at least 10 words (AC#1).
2. The station's move equals its value decision in every spot that meets a bluff rule's conditions, with 1, 2 and 3 live opponents (AC#2).
3. The Mixed 6-max 100,000-hand `--check-styles` run shows 0 station bluffs, with VPIP, PFR and aggression inside their REQ-027 bands (AC#3).
4. A station bluff count of 1 makes `--check-styles` print an `Outside band` line and exit 1 (AC#4).

Spec: doit/TASK-16.14/spec.md.

## Assumptions made without asking — please review
The run was autopilot-driven. There were no questions to the user.

| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| A-1 | The station keeps its current decision path (`decideCallingStation`, `bluff: null`) and is not routed through `bluffTrace`. The zeros are data read by the audit and tests. | yes | No behaviour or RNG change, so no replay, banter or e2e re-pin. | Route it through `bluffTrace` like the Rock. Same moves, one extra random draw per postflop decision. |
| A-2 | No `bluffFactors` in `calling-station.json`. | yes | A factor times a probability of 0 does nothing. It keeps the locked `bluff-factors` pin (size 0) unchanged. | Author scare-card and acting-last factors at 1, each with a justification. |
| A-3 | No new 100,000-hand test. AC#3 is covered by the locked slow Rock and Maniac profile tests (same command, they fail on any new Outside line), a fast 3,000-hand test, and the Judge's three-seed CLI runs. | yes | Slow tests are opt-in, and the slow group already has five 100k runs. | Add a slow test (about +190-300 s to `test:slow`). |
| A-4 | Justification texts are the builder's wording, at least 10 words each. | yes | Matches the zero entries in rock.json. | Edit the JSON text. |
| A-5 | `NO_BLUFFS` judging runs wherever `judgeForbiddenBluffs` runs today: every `--check-styles` run with a station seat, any line-up, size or game. | yes | REQ-111.5 is absolute. | Limit it to Mixed 6-max cash. |

## Clarifications and decisions
- **Q-1: how should `--check-styles` judge a station bluff?** Option (a) was **auto-accepted by autopilot as the recommended option. It was not a user decision.** (a) means a new `NO_BLUFFS` map run through `judgeForbiddenBluffs`, one `Outside band: Calling station <kind> <n> (must be 0)` line per non-zero count, no `Bluff limits:` line, and the help clause ", and the Calling station never bluffs". It includes three locked-test re-pins, one-for-one (below). Rejected options: (b) add the station to `FORBIDDEN_BLUFFS`, which breaks six assertions in the locked rock-bluff-profile test; (c) an audit line only, which fails the AC#4 wording.
- **D-1:** zeros live only in the JSON; decision code is unchanged.
- **D-2:** station bluffs are judged with `NO_BLUFFS`. The Outside lines come after the Rock's forbidden lines and before the audit violation lines. Material; covered by Q-1.
- **D-3:** locked-test re-pins, each commented `// TASK-16.14:`, keeping check counts and exact values and never loosening. Material; covered by Q-1.

Locked re-pins (auto-accepted under Q-1, not a user decision). Each swaps one "no rule entry" check for one "probability === 0" check:
- semi-bluff (TASK-16.4)
- continuation-bet (TASK-16.3)
- river-bluff (TASK-16.1)

The unit test `style.test.ts` was re-pinned too, to `bluffs.size` 3.

## What was built
- `src/bots/styles/calling-station.json`: a `bluffs` list with continuation-bet, semi-bluff and river-bluff at probability 0, each justified. No `bluffFactors`.
- `src/playtest/bluff-check.ts`: `ForbiddenBluff` gains `'semiBluffs'` (label `semi-bluffs`). New exported `NO_BLUFFS` map: Calling station → continuation-bet bluffs, semi-bluffs, river bluffs. `FORBIDDEN_BLUFFS` (Rock only) is unchanged.
- `src/playtest/cli.ts`: check-mode `extraOutside` also gets `judgeForbiddenBluffs(bluffs.tallies(), NO_BLUFFS)`. The `--check-styles` help names the Calling station.
- `docs/stats/style-stats.md`: the bluff-limits paragraph covers the station.
- No decision code, random draw, engine, UI, storage or CI change. Playtest output is byte-identical to base for a 3,000-hand Mixed run and a 2,000-hand Soft Sit & Go run.
- New tests:
  - `tests/bots/calling-station-bluff.acceptance.test.ts`
  - `tests/playtest/calling-station-bluff-profile.acceptance.test.ts`
- Updated tests: `tests/playtest/bluff-check.test.ts`, `tests/playtest/cli.test.ts` (help strings), and the four re-pins above.

Example failing output when a station bluff is recorded: `Outside band: Calling station semi-bluffs 1 (must be 0)`, then `Style check: failed`, exit 1.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01 | AC#1 | New acceptance test: sorted [rule, 0] pairs, at least 10 words, no factors, parse round-trip, exact rejection messages | PASS | Holdout: raw JSON has 3 bluffs and no factors; a 9-word justification is rejected |
| SPEC-02 | AC#2 | 18 spots (c-bet, semi-bluff flop bet, turn bet and flop raise, river Air, river missed draw; each with 1, 2 and 3 live opponents), 20 seeds plus the lowest seed and 0xffffffff. The decision is `{v, v, null}`. TAG or Maniac bluffs the same spot. | PASS | The test proves the spots are real bluff spots |
| SPEC-03 | no behaviour change | Repeated calls are identical; the advice handler returns the same value | PASS | Byte-identical playtest vs base |
| SPEC-04 | AC#4 | Unit judging per count; CLI relabel seam gives exit 1, `Style check: failed`, the exact Outside line and an audit violation | PASS | Holdout relabels of c-bet, semi-bluff raise and river bet each give exactly one station Outside line |
| SPEC-05 | AC#3 (fast) | 3,000-hand Mixed 6-max check: exit 0, no Outside line, station 0/0/0, TAG bluffs > 0 | PASS | Holdout covers Sit & Go and heads-up |
| SPEC-06 | no new slow test | `test:slow` lists only the Rock and Maniac profile tests; `npm test` has no slow flag | PASS | — |
| SPEC-07 | AC#3 (100k) | Judge CLI runs, one at a time (see below) | PASS | — |
| SPEC-08 | label and map | Unit: `semi-bluffs` label, `NO_BLUFFS` lines, no limits line | PASS | — |
| SPEC-09 | help | Both cli tests and `--help` output | PASS | — |
| SPEC-10 | gates | lint, typecheck and `npm test` exit 0 | PASS | No CI run yet (J-1-01) |
| SPEC-11 | docs | style-stats paragraph; this document | PASS | — |

**Test suite:** `npm test` has 567 files passed (12 skipped) and 2271 tests passed (72 skipped), exit 0, about 263 s. Coverage is 91.36 / 91.46 / 87.96 / 91.81 (statements / branches / functions / lines). Lint and typecheck exit 0. Test integrity PASS.

**100,000-hand Mixed 6-max `--check-styles` (Judge J-1-02).** All three runs exit 0 with `Style check: passed`, no `Outside band:` line and 0 invariant violations. TAG, Maniac and Rock were in band on every seed.

| Seed | Station bluffs (c-bet / semi / river) | River bluff share | VPIP / PFR / AGG (%) | Bluff audit |
|---|---|---|---|---|
| 42 | 0 / 0 / 0 | 0/6303 | 59.7 / 7.1 / 18.6 | 36032 bluffs, 0 violations |
| 7 | 0 / 0 / 0 | 0/6194 | 59.4 / 6.7 / 18.3 | 35860 bluffs, 0 violations |
| 1234 | 0 / 0 / 0 | 0/6218 | 59.4 / 7.0 / 18.1 | 35811 bluffs, 0 violations |

The station bands are VPIP 45-65, PFR 3-10 and aggression 10-25.

**Gate:** build #1 PASS. 574 changed lines against the 520 budget, a warning only. The excess is mostly test code.

**Judge:** round 1 PASS: 11 of 11 SPEC items, holdout 17 of 17, integrity PASS. Two LOW process findings: J-1-01 (no CI run, since the branch is not pushed) and J-1-02 (record the figures above, done here).

## Review
Code review round 1: 0 blocking findings. Security review skipped (style data JSON and playtest CLI reporting; no storage, network, URL parsing, HTML, dependency or CI change).

### Non-blocking review notes (deliberately not fixed)
- NIT: the "stays in the opt-in slow group" test in `calling-station-bluff-profile.acceptance.test.ts` (line 175) scans `package.json` and its own source for the digits 100000. It is brittle and only guards a convention.
- NIT: in `river-bluff.acceptance.test.ts` (line 378) the old size-0 check became a river-bluff probability-0 check, so that locked test no longer notices extra station rules. This is the spec'd re-pin, and `style.test.ts` pins size 3.

## How to try it
```
npm run -s playtest -- --hands 100000 --seed 42 --lineup mixed --size 6 --check-styles
npm run -s playtest -- --hands 3000 --seed 42 --lineup mixed --size 6 --check-styles
npx vitest run tests/bots/calling-station-bluff.acceptance.test.ts tests/playtest/calling-station-bluff-profile.acceptance.test.ts
```

## Run metrics
Questions asked: 0 (Q-1 auto-accepted) · assumptions logged: 5 (A-1 to A-5; state.json counter shows 0) · review rounds: 1 · judge rounds: 1 · gate runs: 1 · escalations: 0 · sendbacks: 0 · changed lines: 574 (budget 520) across 12 files.

## Known limitations and follow-ups
- The station is not routed through `bluffTrace` (A-1). If it ever gets a bluff layer, the zeros become live probabilities and the audit and NO_BLUFFS check already guard them.
- Branch CI has not run. It is expected after push and merge (J-1-01). No CI result is claimed here.
- No follow-up tasks.

Not tracked: the two review NITs above (test-style only, no failure caused).

## Lessons for the factory (proposals — not applied)
- The `assumptions` counter in state.json stayed 0 although the spec lists five assumptions. Proposal: have the orchestrator count the Assumptions table rows into state.json.
- The build went 54 lines over the scope budget (574 vs 520), because the spec estimated about 360 lines for new tests. Proposal: the spec template should count duplicated test helpers (test files cannot export) when it estimates test lines.
