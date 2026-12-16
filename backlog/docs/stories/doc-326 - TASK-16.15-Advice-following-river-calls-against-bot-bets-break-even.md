---
id: doc-326
title: 'TASK-16.15: Advice-following river calls against bot bets break even'
type: other
created_date: '2026-12-16T06:07:00Z'
updated_date: '2026-12-16T06:07:00Z'
---
# TASK-16.15: Advice-following river calls against bot bets break even

Status: Done · Completed: 2026-12-15 · Epic: TASK-16 — Play against bots that bluff · Milestone: m-6 · Requirements: REQ-114.3 · Branch: doit/TASK-16.15

## What was asked
REQ-114.3: a river call that the hint recommends should pay, on average, against the bluffing bots. The playtest needed a way to measure this. The story adds a `--check-river-calls` flag. With it, seat 1 plays the advice engine's recommended move (the same move the hint shows) instead of TAG. The run prints how many river calls seat 1 made against a bot's bet or raise, their mean result in big bets per call, and a 95% confidence interval. It exits 1 unless the mean is at least 0. Spec: doit/TASK-16.15/spec.md.

## Assumptions made without asking — please review
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| A-1 | Every river `call` by seat 1 is one counted call. Two calls in one hand count twice. | yes | REQ-114.3 says "mean per call". In limit hold'em a river call always faces another seat's bet or raise, and with `--lineup` every other seat is a bot. | Count one result per hand |
| A-2 | A call's result = (chips won at hand end − chips put in from the call on) ÷ the hand's big bet. Chips won include split shares and an uncalled bet returned to seat 1. | yes | REQ-114.3 v1.2 (Q-21) wording. It equals final stack minus stack before the call (0 mismatches in prototype and judge checks). | — |
| A-3 | Seat 1's observed-stats snapshot mirrors the hint. It counts each hand, ignores violating hands, and forgets a cash bot seat that ends a hand on 0 chips (the runner replaces that bot). | yes | The app keys observed stats by bot id, so a new bot starts with none. | Reuse `AdviceCheck`'s one-hand-late reset, or use no observed stats |
| A-4 | The flag needs `--lineup`. Without one the CLI exits 2. | yes | Without a line-up seat 1 would count as a TAG bot in the style and bot-result figures and pollute them. | Allow it and accept the polluted figures |
| A-5 | The flag works at every size and both games. With 0 calls the mean is `n/a` and the check fails. With 1 call the CI is `n/a` and only the mean is judged. | yes | Follows the existing "n/a is outside" judging rule. | Judge only Mixed 6-max cash runs |
| A-6 | No 100,000-hand slow test. AC#1 is covered by a fast 600-hand in-process acceptance test plus the Judge's 100,000-hand CLI run. | yes | Slow tests are opt-in. The run takes about 9.5 min alone. | Add a slow test with a long timeout |
| A-7 | The flag combines with `--check-styles` and `--check-advice`. Each prints as it does alone, and any failure exits 1. Bot figures under `--check-styles` are then measured against an advice-following seat 1. | yes | No reason to forbid it. | Forbid the combination |
| A-8 | Seat 1's `Bot:` row keeps the label `User, TAG`. The `River calls:` line says seat 1 follows the advice. | yes | Avoids changing locked `BotResults` formats. | Relabel the row |

## Clarifications and decisions
- Q-1 (CLI text: the flag name, the USAGE additions, the report lines and the three error messages): AUTO-ACCEPTED by autopilot as the recommended option. This was not a user decision, so please review the wording.
- D-2: new module `src/playtest/river-calls.ts` rather than extending `AdviceCheck`.
- D-3: the pass bar is the unrounded mean ≥ 0, and the CI is reported only. A mean that prints as `-0.00` still fails.
- D-4: CI = mean ± 1.96 · s / √n with s using n − 1, the same formula as the `Bot:` lines.

## What was built
- `src/playtest/river-calls.ts` (new):
  - `riverCallResults(hand)` returns seat 1's river-call results for one hand, in big bets.
  - `riverCallSummary(results)` returns the mean and 95% CI, using the existing Welford tally.
  - `RiverCallCheck` holds the advice-following seat-1 policy (`userPolicy`), the observed-stats snapshot and the running tally. The policy is `advise(view, observedSnapshot(counts, seat)).move`, with no bluff layer.
  - `formatRiverCallReport(summary)` returns the two report lines and the pass flag.
- `src/playtest/cli.ts`:
  - Parses `--check-river-calls`. Errors: given twice, with `--replay-code`, without `--lineup`, and with `--help` (the existing exclusivity error).
  - Sets `PlaytestOptions.userPolicy` only when the flag is given, so runs without it are byte-identical.
  - Echoes the flag in `Options:`.
  - Prints the report after any advice-check lines.
  - Adds the verdict to the exit code and extends `USAGE`.
- `tests/playtest/river-calls.acceptance.test.ts` (new, locked), `tests/playtest/river-calls.test.ts` (new), `tests/playtest/cli.test.ts` (USAGE literal and a second line-1 regex re-pinned, new error cases).
- `docs/advice/river-calls.md` (new): definition, formula, how to run, measured figure.
- No change to advice, bots, the engine, bluff tuning, CI, `package.json` or any locked test. No new dependency.

Output with the flag:
```
River calls: seat 1 follows the advice, 2687 river calls of a bot bet or raise, mean +2.28 big bets per call, 95% CI +2.10 to +2.46 (result = seat 1's net chips from the call to the end of the hand)
River call check: passed (REQ-114.3: mean at least 0)
```

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01 | AC#1 | acceptance: 600-hand run, line format, independent stack-difference recount, exit 0 | PASS | count, mean and CI match the recount |
| SPEC-02 | AC#2 | acceptance: exact failure text for mean −0.01; never-calling advise seam gives the no-calls failure and exit 1 | PASS | judge also saw real runs exit 1 |
| SPEC-03, SPEC-04 | AC#3, AC#4 | acceptance: only river calls count; results +9, −1; summary [9, −1] gives mean 4, CI −5.80 to +13.80 | PASS | judge holdouts: 1,757 calls, 0 mismatches against stack difference |
| SPEC-05 | AC#5 | acceptance: seat 1 plays the advice move where TAG would bluff | PASS | at least one spot where the two differ |
| SPEC-06 | AC#1, DoD#2 | acceptance: without the flag seat 1 never consults the advice | PASS | 200-hand output byte-identical to the base commit |
| SPEC-07..10 | AC#1..5 | unit: edge rules, summary and report edges, snapshot rules, flag parsing | PASS | — |
| SPEC-11 | AC#1, DoD#2 | unit: error messages and USAGE pin | PASS | — |
| SPEC-12 | DoD#5, 7, 9 | manual: doc and this story contain the 100,000-hand line | PASS | see below |
| SPEC-13 | AC#1, DoD#4 | command: 100,000-hand CLI run | PASS | see below |
| SPEC-14 | DoD#2, 3, 6, 8 | `npm run lint && npm run typecheck && npm test` | PASS | 2301 tests passed, `src/playtest/**` 100% lines |

- 100,000-hand run, `npm run -s playtest -- --hands 100000 --seed 42 --lineup mixed --size 6 --check-river-calls`:
  - Wall time: about 570 s alone.
  - River calls: 2687. Mean: +2.28 big bets per call. 95% CI: +2.10 to +2.46.
  - Result: check passed, exit 0, 0 invariant violations, 916 bots replaced.
  - The builder and the judge got identical figures. The spec-time prototype had 2688 calls and +2.27. The one-call difference comes from the A-3 bust reset.
- Combined 2000-hand run with all three checks:
  - Printed all three checks. River call check passed (+1.76, CI +0.59 to +2.93).
  - Exit 1 because the style check failed on 2000-hand sample noise.
- `--hands 100 --check-river-calls` exits 2 with the `needs --lineup` error.
- Gate build #1: PASS, 963 changed lines against a 700 budget (warning, mostly test volume).
- Judge round 1: PASS, 14/14 items, integrity PASS (no locked test edited, no advice/bot/engine change). There were no send-backs.
- Branch CI has not been run. Merge and main's CI come after this document.

## Review
Code review round 1: 0 blocking findings. Security review was skipped (reason in reviews/round-1/security.json). The code review passed all five rubric items.

### Non-blocking review notes (deliberately not fixed)
- MINOR: the CI half-width `1.96·√(m2/(n−1))/√n` in `river-calls.ts` repeats the computation in `winRateOfTally` in `winrate.ts`. A shared helper is optional.
- NIT: an extra USAGE regex in the `--check-styles` test in `tests/playtest/cli.test.ts` was re-pinned. It was not listed in spec §3 but is needed because USAGE changed.

## How to try it
```
npm run -s playtest -- --hands 100000 --seed 42 --lineup mixed --size 6 --check-river-calls   # about 9.5 min
npm run -s playtest -- --hands 600 --seed 42 --lineup mixed --size 6 --check-river-calls      # fast
npx vitest run tests/playtest/river-calls.acceptance.test.ts tests/playtest/river-calls.test.ts tests/playtest/cli.test.ts
```

## Run metrics
Questions asked: 1 (auto-accepted) · assumptions logged: 8 (A-1..A-8, written in the spec) · review rounds: 1 · judge rounds: 1 · gate runs: 1 · escalations: 0 · changed lines: 963 (budget 700).

## Known limitations and follow-ups
The orchestrator will create one spike task covering the two requirements-level observations below. Both need the user's decision.
1. [trainer] The REQ-114.3 bar is lenient. A result counts the whole pot won, so the break-even is the call's pot odds. A sabotaged river advisor that calls only the hands the advice would fold still scored +1.37 big bets per call (5,000 hands, spec prototype). The check cannot detect river over-folding. A stricter measure would need a requirements change.
2. [trainer] Judge J-1-01: outside the judged Mixed 6-max line-up, small samples lost on river calls.
   - Heads-up vs a Rock, 300 hands: 9 calls, all −1.00.
   - Soft 3-handed sit-and-go: 6 calls, mean −0.91.
   - The advice may call too much against the never-bluffing Rock. The samples are tiny, so the spike should size this up before anyone tunes advice.

Other limits: no river-call figures in replay mode or in the million-hand shard reports. The 100,000-hand run is manual only, not in `npm test`, CI or `test:slow`. Under `--check-styles` the bot bands were set with seat 1 as TAG, so combined runs measure the bots against an advice-following seat 1.

### Not tracked (below the value bar)
- MINOR: duplicated CI half-width formula (see above).

## Lessons for the factory (proposals — not applied)
- The spec prototype's call count was off by one against the real run (2688 against 2687) because the prototype omitted the A-3 bust reset. Proposal: have prototypes use the final spec rules, or state the expected difference in the spec.
- The first `npm test` failed on a second, unlisted USAGE regex in `cli.test.ts`. Proposal: when a spec changes `USAGE`, the Spec Detective greps for every test that reads `USAGE` and lists them all in §3.
