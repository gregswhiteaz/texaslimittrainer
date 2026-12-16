---
id: doc-327
title: 'TASK-17.3: Hints stay within 1 second with bluff-aware ranges'
type: other
created_date: '2026-12-16T06:38:00Z'
updated_date: '2026-12-16T06:38:00Z'
---
# TASK-17.3: Hints stay within 1 second with bluff-aware ranges

Status: Done · Completed: 2026-12-15 · Epic: TASK-17 — Get hints and grades that account for bluffs · Milestone: m-6 · Requirements: REQ-117 (REQ-117.2, REQ-117.4) · Branch: doit/TASK-17.3

## What was asked
As a player, I want the hint card to keep appearing within a second now that bet ranges include bluffs (TASK-17.1 and TASK-17.2). Acceptance criteria:
1. Timing scenarios where one and two opponents bet on the flop, turn and river. At scale 1 the p95 of the hint's advice is at most 1.0 s for every scenario, and the run prints each p95 against its bound (REQ-117.2).
2. A plain `npm test` or CI push skips these scenarios. They run under `npm run test:slow` (REQ-117.4).

Spec: doit/TASK-17.3/spec.md. Result: test and README only. No `src/` change was needed, because the worst p95 is about 15 ms against the 1000 ms bound.

## Assumptions made without asking — please review
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| A-1 | "Two opponents bet" means a 3-way pot where the hero faces one bet. The engine offers `bet` only while `currentBet` is 0, so a second aggressor can only raise, and raise narrowing keeps no bluff share. In the 3-way turn and river lines, seat 2 also bets the earlier streets and seat 6 calls. | yes | AC#1 needs scenarios the bluff-share narrowing can reach. A prototype river line where seat 2 only called left it 4 missed draws, so it proved nothing. | Write lines where both opponents hold a `bet` record. They can't also keep bluffs. |
| A-2 | The new scenarios use a fixed 1000 ms bound whatever `ADVICE_PERF_SCALE` is. They are not multiplied by the 20x `test:slow` slack. | yes | 1.0 s is the user-facing budget (REQ-117.2). A 20 s bound would check nothing. On CI (`CI=true`) the file only prints. | Scale 1000 ms by `SCALE` like the other scenarios. |
| A-3 | The proof that the narrowing ran is part of the same opt-in test, before the timing. Plain `npm test` reports the file as `5 skipped (5)`. | yes | Keeps the file's "every test opt-in" convention and its zero shard weight. The narrowing itself is already pinned in every push by the TASK-17.1/17.2 acceptance tests. | Add a separate always-on proof test. |
| A-4 | The proof checks properties, not counts. The bettor's range must equal `narrowRange(prev, board, 'bet', P)`, hold at least 1 bluff-pool combo, and differ from the plain bet filter. | yes | Counts change with every range or bot change and needed many re-pins in TASK-17.1/17.2. | Pin the counts from spec §3. |
| A-5 | Deck layout is the `spotDeck` layout of `bluff-share.acceptance.test.ts`: 6 seats, button 1, hero seat 3 holds Ah Qd, board Kc 8d 4s 2h 9c. | yes | A K-high board with straight and flush draws. The pool has Air on every street and missed draws on the river. | Use other boards. |
| A-6 | The timed call is `recommendPostflop(view, ACTION_RANGE_ADVICE)`, as the existing actions scenarios do. | yes | It is the hint's advice path. `recommend` only adds labels. | Time `recommend(view, userAdviceOptions())`. |

Autopilot locked the spec and made these choices. No user approval was given.

## Clarifications and decisions
- **Q-1 (not a user decision).** The scale-1 headroom check for `actions: 6-max flop facing a bet, one opponent` already failed on `main`. It measured about 21 ms against an 18.75 ms headroom (75% of its 25 ms target). TASK-17.1's bluff share caused this: the spot went from 10.15 ms to about 21 ms, because a second equity run now applies. Options were (a) raise the target 25 to 50 ms (the spec writer's recommendation), (b) speed up `recommendPostflop` in `src/`, (c) leave it and track it. Autopilot chose (c), because (a) loosens an existing check and needs the user's approval. It is tracked in user-decision task **TASK-17.4**. This story did not touch the check or the target.
- **D-1.** Add the scenarios to the existing perf file as one new opt-in test. The file is already in `test:slow`, so there is no `package.json` edit and no locked-test re-pin.
- **D-2.** No `src/` change, and no memoisation. The measured margins are 98.5% or better. The cost that grew is the second equity run, and `callingRange` already memoises the per-combo class per board (estimating ranges is about 1.7 ms of a 21 to 23 ms spot).
- **D-3.** Leave the headroom failure untouched (see Q-1).

## What was built
- `tests/advice/postflop.perf.test.ts`:
  - `stateAfter(seats, steps, deck)` is split out of `viewAfter`. The deck is optional, so existing callers are unchanged.
  - `bluffDeck(hero, board)` builds the `spotDeck` layout.
  - `slowScenarios(…, scale = SCALE)` gets a new `scale` parameter. Existing output is unchanged.
  - `BLUFF_HINT_BOUND_MS = 1000`.
  - Six `BLUFF_SCENARIOS`: flop, turn and river, each with 1 and 2 opponents. Seat 2 is the facing bettor, the hero is seat 3, and the 2-opponent lines add seat 6 as a caller.
  - A new `it.runIf(OPT_IN)` test, `bluff-share hint advice within 1.0 s at p95 (REQ-117.2)`. Per scenario it first proves the narrowing: the hero faces seat 2's bet on that street, the opponent count matches, and seat 2's range equals `narrowRange(prev, board, 'bet', P)`. The range must also hold at least 1 bluff-pool combo and differ from the plain bet filter. It then times 15 warmup and 20 timed runs, takes the 19th of 20 as p95 (CPU time), and prints `<name>: <n> opponents, <method>, p95 <x> ms (target 1000 ms x 1 = 1000 ms)`.
  - `ACTION_SCENARIOS`, all existing targets and the headroom test are not edited.
- `README.md`: the "Postflop advice" perf bullet now names the bluff-share check, its fixed 1000 ms bound and its command.
- No `src/`, `package.json` or workflow change. No new dependencies, network requests or storage format change.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01 | AC#1 (proof that narrowing runs) | New test proof, plus the judge's independent check through the public API for all six lines, plus two mutations in a throwaway worktree | PASS | Disabling the P argument to `narrowRange` fails the test (flop 1 opp, 224 vs expected 298). Forcing the bluff share to 0 fails the bluff-pool assert. |
| SPEC-02 | AC#1 (p95 within 1.0 s, printed) | `env -u CI ADVICE_PERF_SCALE=1 npx vitest run tests/advice/postflop.perf.test.ts -t bluff-share`, 3 runs | PASS | Each run: `1 passed, 4 skipped (5)` with 6 `bluff share:` lines. The bound stays 1000 ms at `ADVICE_PERF_SCALE=20`. With `CI=true` it prints and does not enforce. |
| SPEC-03 | AC#2 (skipped in plain runs, run in `test:slow`) | Plain run, `TLH_SLOW_TESTS=1` run, `test:slow` script check, `git diff` on `package.json` and `.github` | PASS | Plain run `5 skipped (5)` with no `bluff share:` output. `package.json` and `.github` untouched. Locked `bluff-speed` opt-in check still passes. |
| SPEC-04 | Existing scenarios unchanged | `TLH_SLOW_TESTS=1` whole file, removed-line grep, comparison with the base commit's output | PASS | `Tests 5 passed (5)`. 0 removed lines touch targets or the headroom test. All 17 non-bluff print lines are identical to the base apart from the p95 values. |
| SPEC-05 | DoD (lint, typecheck, `npm test`, README, figures) | `npm run lint`, `npm run typecheck`, `npm test` | PASS | `Tests 2301 passed, 77 skipped`, `Test Files 574 passed, 12 skipped`. Coverage thresholds hold (lines 91.89%). |

### p95 figures per scenario (Apple M4 Pro, Node 22.18.0, CI unset, scale 1, bound 1000 ms)
| Scenario | Opp. | Method | Spec-time worst (ms) | Build-time worst (ms) | Judge worst (ms) |
|---|---|---|---|---|---|
| flop bet | 1 | sampled | 9.49 | 9.34 | 9.79 |
| flop bet | 2 | sampled | 14.54 | 14.87 | 15.30 |
| turn bet | 1 | exact | 3.64 | 3.48 | 3.55 |
| turn bet | 2 | sampled | 13.88 | 13.71 | 14.07 |
| river bet | 1 | exact | 0.54 | 0.85 | 0.89 |
| river bet | 2 | exact | 5.79 | 4.13 | 4.26 |

The worst case is 15.30 ms, which leaves about 98.5% of the bound unused.

### `test:slow` runtime
The perf file took about 10.0 s under `TLH_SLOW_TESTS=1` before this task. It now takes about 11.2 to 11.5 s (build 11.24 s, judge 11.45 s). That is about +1.2 to +1.5 s, a little under the spec's estimate of 2 s.

### Gates and judge
- Gate build #1 failed. My own `npm test` still held the coverage folder lock when the gate started. It was not a code failure. Gate build #2 passed with 165 changed lines against a 150 budget (a warning, not a failure).
- Judge round 1: PASS. 5 of 5 SPEC items passed and integrity passed. The mutation tests show the proof can fail. All AC and DoD are ticked.
- Branch CI has not run yet (the branch is not pushed). The CI-green item is a post-push check. This document makes no claim about a CI run.
- DoD#5 is N/A: no bot behaviour changed, so no Mixed 6-max `--check-styles` run was needed.
- DoD#6 is N/A: no review text was added.

## Review
Code review round 1: 0 blocking findings. Security review skipped (test-only change). Judge finding J-1-01 (MEDIUM, documentation) asked for the per-scenario figures, the runtime change and the N/A notes for DoD#5 and DoD#6. They are recorded above.

### Non-blocking review notes (deliberately not fixed)
- NIT: the header comment wraps awkwardly at `tests/advice/postflop.perf.test.ts` line 8.

## How to try it
```
env -u CI ADVICE_PERF_SCALE=1 npx vitest run tests/advice/postflop.perf.test.ts -t bluff-share
npm run test:slow
npx vitest run tests/advice/postflop.perf.test.ts      # plain run: 5 skipped (5)
```
Run the first command to see the six `bluff share:` lines with each p95 against 1000 ms.

## Run metrics
Questions asked: 1 (Q-1, answered by autopilot, not the user) · assumptions logged: 6 (A-1 to A-6) · review rounds: 1 · judge rounds: 1 · gate runs: 2 (1 fail from a coverage-folder clash, 1 pass) · escalations: 0 · changed lines: 165 (budget 150, warning) in 2 files.

## Known limitations and follow-ups
- A full scale-1 run of the perf file (`ADVICE_PERF_SCALE=1`, whole file) stays red on `actions: 6-max flop facing a bet, one opponent` (about 21 ms against an 18.75 ms headroom) until TASK-17.4 is decided. `npm run test:slow` (scale 20) passes, and the new scenarios pass at scale 1 on their own.
- [trainer] Decide the headroom of the `actions: 6-max flop facing a bet, one opponent` spot: raise its target 25 to 50 ms, or speed up the second equity run in `recommendPostflop`. Owner: TASK-17.4 (already exists).
- The 2-opponent scenarios cover one bettor plus a caller. A line with two `bet` records is not possible in the engine (A-1).

### Not tracked (infra, below the value bar)
- The NIT on the header comment wrap at `tests/advice/postflop.perf.test.ts` line 8 (cosmetic).
- The gate's coverage-folder clash (build #1) came from running `npm test` and the gate at once. It caused one spurious gate failure and no wrong result.

## Lessons for the factory (proposals — not applied)
- Gate build #1 failed because the builder's own `npm test` still held the coverage directory lock. Proposal: the builder prompt should say to wait for any running `npm test` to exit before finishing, or the gate should retry once when it finds a coverage lock.
- The scope budget (150 lines) was exceeded (165) by test-file comments and helpers. Proposal: when the spec estimate counts comments, add a 15 to 20% margin, or exclude comment-only lines from the budget.
- The spec ran the perf file at scale 1 and found a failure already present on `main`. The orchestrator then had to create a separate user-decision task. Proposal: run the opt-in perf files at scale 1 when a bluff or range story is specced, so such regressions are found in the story that caused them (TASK-17.1).
