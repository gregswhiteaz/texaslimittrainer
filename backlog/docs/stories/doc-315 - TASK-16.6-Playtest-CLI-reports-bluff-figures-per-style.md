---
id: doc-315
title: 'TASK-16.6: Playtest CLI reports bluff figures per style'
type: other
created_date: '2026-12-15T11:42:00Z'
updated_date: '2026-12-15T11:42:00Z'
---
# TASK-16.6: Playtest CLI reports bluff figures per style

Status: Done · Completed: 2026-12-15 · Epic: TASK-16 — Play against bots that bluff · Milestone: m-6 · Requirements: REQ-111, REQ-112 (REQ-111.8 report part, REQ-112.2) · Branch: doit/TASK-16.6

## What was asked
As a maintainer tuning bot styles, print each seated style's bluff figures in every playtest run: counts of continuation-bet bluffs, semi-bluffs and river bluffs; river bluff share; heads-up continuation-bet rate; share of pure bluffs won without a showdown; mean break-even fold rate. Empty denominators read `n/a`. Mixed runs print the last two marked "reported, no pass bar", and they never change the exit code. Six ACs (AC#1-AC#6). Spec: doit/TASK-16.6/spec.md.

## Assumptions made without asking — please review
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| A-1 | River bets (share denominator) are bot bets on the river only, not raises | yes | Matches earlier measurements (TASK-16.5: 435 / 3,976) | Count raises too (TAG would read 11.65% vs 14.68%) |
| A-2 | Heads-up c-bet spot: last preflop raiser is a counted seat, acts first on the flop with no earlier flop bet, and exactly one other seat has not folded. All-in seats count as live. Computed from `final.actions` | yes | REQ-111.1 v1.2; reproduces TASK-16.5's 4,908 / 6,551 | Change the rule in `bluff-check.ts` |
| A-3 | A pure bluff "won without showdown" if the hand ended by fold and the bluffer is an award winner; each bluff counts on its own | yes | REQ-111.8 | Count hands instead |
| A-4 | Mean break-even fold rate is the plain mean over pure bluffs | yes | REQ-111.8 | Bet-weighted mean |
| A-5 | One-decimal percentages, `n/a` when the denominator is 0 (style lines use a dash, AC#5 requires `n/a`) | yes | AC#5 | Use the dash |
| A-6 | Seat and style counting follows `StyleCheck`: all seats TAG without `--lineup`; bot seats only with a line-up; violating or abandoned hands count nothing | yes | TASK-6.11 rules | Count the user seat |
| A-7 | Every bluff line ends `(reported, no pass bar)`, all-TAG runs included | yes | Leaves TASK-16.12 free to replace the marker without re-pinning this story's tests | Mark only line-up runs |
| A-8 | Block printed only when at least one style was counted; none in replay mode | yes | Keeps existing output-order tests true | Print an empty header |

## Clarifications and decisions
- Q-1 (auto-accepted, recommended): output is a `Bluff stats:` definitions line plus one `Bluffs: <style>, ...` line per seated style in style order, placed between the Table/Line-up lines and `Style stats:`. That is the only slot no locked test pins.
- Q-2 (auto-accepted, recommended): the builder was blocked. Locked `tests/bots/tag-playtest.acceptance.test.ts` AC#5 (owner TASK-6.1) compares real CLI output byte for byte with an in-process `main()` whose `makePolicy` seam drops the decision sink, so its bluff block read zeros. The seam was re-pinned to `(code, _seat, sink) => seededTagPolicy(code, sink)` with a `// TASK-16.6:` comment. The assertion is unchanged. This is a recorded deviation from SPEC-13 ("passes unedited").
- D-1 output text and placement as above. D-2 new module `bluff-check.ts` rather than extending `StyleCheck`. D-3 `countedSeatStyles(hand)` extracted from `StyleCheck.add` so both tallies use one seat rule. D-4 bluffs are always tallied in run mode, with or without `--check-styles`, and the formatter returns text only, so it cannot affect the exit code. D-5 two unlocked `toContain` strings in `tests/playtest/cli.test.ts` re-pinned from `Style stats:` to `Bluff stats:` adjacency.

## What was built
- `src/playtest/bluff-check.ts` (new): `BluffTally`, `EMPTY_BLUFF_TALLY`, `bluffFigures`, `BluffCheck` (buffers `onBet` records, counts per hand in `add`, including the heads-up c-bet spot rule), `formatBluffReport`.
- `src/playtest/style-check.ts`: exported `countedSeatStyles`; `StyleCheck` behaviour unchanged.
- `src/playtest/cli.ts`: run branch creates a `BluffCheck`, composes its `onBet` with any `seams.onBet`, calls `bluffs.add(hand)`, and prints the block before the style block. Exit-code expression unchanged. Replay mode untouched.
- Tests: `tests/playtest/bluff-report.acceptance.test.ts` (new, locked), `tests/playtest/bluff-check.test.ts` (new), `tests/playtest/cli.test.ts` (re-pin plus replay test), `tests/bots/tag-playtest.acceptance.test.ts` (Q-2 seam).
- Docs: `docs/stats/style-stats.md` paragraph defining the figures.
- Line format example: `Bluffs: TAG, continuation-bet bluffs 2810, semi-bluffs 1658, river bluffs 1174, river bluff share 11.3% (1174/10383), heads-up c-bet rate 72.2% (5914/8186), pure bluffs won without showdown 23.3% (928/3984), mean break-even fold rate 19.8% (reported, no pass bar)`.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01..06 | AC#1-AC#6 | One acceptance test each in `bluff-report.acceptance.test.ts` (AC#6 uses Mixed runs and checks the exit code) | pass | spec-items.json |
| SPEC-07 | AC#1-AC#4 | A real Mixed run's figures match an independent recomputation | pass | same file |
| SPEC-08..12 | DoD#1 | Unit tests: violating hands, line-up seats, heads-up spot rules, won-without-showdown rule, rounding and `n/a` | pass | `bluff-check.test.ts` |
| SPEC-13 | DoD#1, #2 | Replay mode prints no bluff block | pass | `cli.test.ts` |
| SPEC-14 | DoD#2, #3, #8 | lint, typecheck, `npm test` | pass | coverage lines 91.59% |
| SPEC-15 | DoD#4, #5 | Mixed 6-max `--check-styles`, 100,000 hands, seed 42 | pass | below |
| SPEC-16 | DoD#9 | Docs paragraph and story doc | pass | `style-stats.md` |

- Final run: `npm test` exit 0; `npm run e2e` 904 passed, 48 skipped; `npm run test:slow` 133 passed, 1 failed (`check-styles-three-seats.acceptance.test.ts`, expected, owned by TASK-16.7, not edited). The first `npm test` run failed twice: the AC#6 timeout under load (raised to 240 s, no assertion change) and the TASK-6.1 seam (Q-2).
- Mixed 6-max 100,000 hands seed 42: exit 0, "Style check: passed", 0 invariant violations, 3 min 4 s. Style figures are identical to TASK-16.5 (TAG 18.8/14.4/63.2, Calling station 59.7/7.1/16.6, Maniac 55.6/53.0/81.2, Rock 8.4/7.0/49.1; 39,840 showdowns; user BB/100 1.58). Bot play is unchanged.

| Style | Bluffs (c-bet / semi / river) | River bluff share | HU c-bet rate | Won w/o showdown | Mean break-even |
|---|---|---|---|---|---|
| TAG | 2810 / 1658 / 1174 | 11.3% (1174/10383) | 72.2% (5914/8186) | 23.3% (928/3984) | 19.8% |
| Calling station | 0 / 0 / 0 | 0.0% (0/5759) | 6.2% (68/1104) | n/a | n/a |
| Maniac | 0 / 0 / 0 | 0.0% (0/16893) | 69.2% (16523/23880) | n/a | n/a |
| Rock | 0 / 0 / 0 | 0.0% (0/1688) | 18.9% (413/2183) | n/a | n/a |

- Judge round 1: PASS, 16/16 items, all ACs and DoD proven.

## Review
Round 1: 0 blocking findings. Judge: PASS, no blocking findings. Judge LOW findings: J-1-01 (Q-2 deviation; the TASK-6.1 locked-test relock is pending until the next green gate) and J-1-02 (branch CI was not checked; main CI runs after merge).

### Non-blocking review notes (deliberately not fixed)
- NIT: an `as ReadonlyMap` cast at `src/playtest/style-check.ts:101`.
- NIT: `breakEvenFoldRate ?? 0` at `src/playtest/bluff-check.ts:87` (the value is always non-null for bluffs).
- NIT: 8 files / about 930 lines against the budget of 7 / 800; the extra file is the Q-2 re-pin.

## How to try it
`npm run playtest -- --hands 1000 --seed 42 --size 6 --lineup mixed` prints the `Bluff stats:` block; add `--check-styles` for the full 100,000-hand check (`--hands 100000`, about 3 min). Tests: `npx vitest run tests/playtest/bluff-report.acceptance.test.ts tests/playtest/bluff-check.test.ts`.

## Run metrics
Questions asked 2 (both auto-accepted) · assumptions logged 8 · review rounds 1 · judge rounds 1 · gate runs 1 · escalations 0 · changed lines 934 across 8 files (budget 800 / 7).

## Known limitations and follow-ups
- Figures are reported only. Band checks belong to TASK-16.7 (TAG), 16.8 (Maniac), 16.9 (Rock), 16.14 (Calling station); the REQ-112.1 pass bar belongs to TASK-16.12. [trainer] TASK-16.12 owns replacing the `(reported, no pass bar)` marker on all-TAG `--check-styles` runs (A-7).
- Mixed run, seed 42: TAG pure bluffs won without showdown 23.3% against mean break-even 19.8%. 300-hand Mixed runs fell below break-even in 4 of 10 seeds, which is expected noise at that size. No action here.
- [trainer] The slow test `tests/playtest/check-styles-three-seats.acceptance.test.ts` fails in the slow group; the builder recorded it as expected and owned by TASK-16.7. TASK-16.7 should confirm it is fixed there.
- Bluff figures are not in replay mode or in `playtest:million` shard combined reports; out of scope here.

## Lessons for the factory (proposals — not applied)
- The spec said no locked test needed re-pinning, yet a locked byte-identity test (TASK-6.1 AC#5) broke because its seam drops the decision sink. The spec stage should grep locked tests that call `main` with a `makePolicy` seam, as well as those that pin output order. This cost one builder block.
- The AC#6 test timed out at 60 s under full-suite load (70.5 s). Heavy playtest acceptance tests should get a generous timeout up front.
