## BUILD (TASK-16.13)

What I did: added the Node bot-speed sampler and check (`tests/support/bluff-speed.ts`, `tests/bots/bluff-speed.acceptance.test.ts`), the v1.1.0 runtime comparison (`tests/support/playtest-runtime.ts`, `tests/support/playtest-cpu-report.ts`, `tests/playtest/runtime-vs-v110.acceptance.test.ts`), unit tests for both helper modules, the `test:slow` change (D-2) and the README Performance bullets. No `src/` change.

Commands and results (one at a time):
- `npm run format`, `npm run lint`, `npm run typecheck`: pass.
- `TLH_SLOW_TESTS=1 npx vitest run tests/bots/bluff-speed.acceptance.test.ts`: 3/3 pass, 79 s.
  Printed: TAG 1.61 ms over 240 (bluff spots 1.96 ms over 40); Calling station 2.23 (1.50); Maniac 1.48 (1.70); Rock 1.04 (1.20). Limit 100 ms.
- p95 per style and street on the 20 selected bluff spots (separate scratch run, script deleted afterwards):

  | Style | Flop p95 | River p95 |
  |---|---|---|
  | TAG | 1.01 ms | 1.13 ms |
  | Calling station | 0.77 ms | 1.01 ms |
  | Maniac | 0.93 ms | 0.95 ms |
  | Rock | 0.73 ms | 0.78 ms |

- Runtime comparison file run alone (`TLH_SLOW_TESTS=1`), 3 times. Outside load was heavy (1-min load average 17–27 on 14 cores, from processes not visible in `ps`):
  1. FAIL: ratio 1.614 (report lines were cut off by `tail`). 2 of 3 tests passed (the cleanup and AC#3 tests).
  2. FAIL: v1.1.0 182.2 s CPU (179.3 s wall); current 296.1 s CPU (342.5 s wall); ratio 1.625 (limit 1.20).
  3. PASS 3/3 (528 s): v1.1.0 286.4 s CPU (334.9 s wall); current 193.5 s CPU (190.5 s wall); ratio 0.676 (limit 1.20).
  - Current build timed on its own with an idle machine (`/usr/bin/time -p node --import ./tools/playtest/resolve-ts.js tools/playtest/main.ts --hands 100000 --seed 42 --size 6 --lineup mixed`): real 202.0 s, user 199.8 s, sys 2.4 s, `Invariant violations: 0`.
  - Every run, idle or loaded, gave about 182–202 s CPU, which matches the spec's ratio of about 1.08–1.11. Under heavy outside load, whichever child ran during the load spike took about 1.6× more CPU time (P/E-core scheduling). So judging on CPU time (A-2) does not hold up under heavy load on this machine. The check is reliable only when nothing else heavy is running.
  - After every run, `git worktree list` showed only the main checkout, and no `tlh-baseline-*` directory was left in `$TMPDIR`.
- `npm test`: 572 files passed, 12 skipped; 2289 tests passed, 76 skipped. Both slow describes were reported as skipped.
  - My first `npm test` was in the background when the stop-hook gate ran. The two collided on the coverage directory lock (gates fix-5/fix-6). Not a code failure.

## FIX (TASK-16.13, fix-brief ABBA deviation)

Blocked, no code changed. Brief items 1, 2 and 4 (ABBA order, min-of-two judging, 3,600 s timeout, one worktree for all four runs) need edits to the locked `tests/playtest/runtime-vs-v110.acceptance.test.ts`: the timeout constant, the single-run order and the assertion that the worktree is gone before the current build runs are all in that file. The brief's Rules forbid locked-test edits. Items 3, 5 and 6 depend on 1, 2 and 4, so they were not started. Details and options are in `blocked.json`. No heavy runs were started, and `git worktree list` shows only the main checkout.

## FIX (TASK-16.13, fix-brief ABBA deviation, second run after unlock)

- Item 1 (ABBA order): fixed. `runAbba` in `tests/support/playtest-runtime.ts` runs `ABBA_ORDER` (v1.1.0, current, current, v1.1.0). AC#2 calls it inside one `withWorktree`, so the worktree is created once and removed in `finally`. The "worktree gone" checks now run after `withWorktree` returns.
- Item 2 (min-of-two): fixed. `minCpuMs` picks the smallest CPU time per build. AC#2 judges `runtimeRatio(min v1.1.0, min current)` against the unchanged limit (1.20 default; exactly 1.20 passes, unit test kept).
- Item 3 (report): fixed. `runtimeReport(runs, limit)` prints four labelled runs (CPU and wall), both minimums and the ratio.
- Item 4 (timeout): fixed. `COMPARISON_TIMEOUT_MS` 2,000,000 -> 3,600,000. `PLAYTEST_TIMEOUT_MS` stays 900 s.
- Item 5 (unit tests): fixed. Kept the ratio, limit, failure and parse tests. Added ABBA order, min-of-two and four-run report tests (fake timings, no playtests).
- Item 6 (README): fixed. The Performance "Playtest" bullet now covers ABBA and min-of-two, the new figures and about 13 minutes.
- The locked-test edit is limited to the AC#2 test of the runtime comparison file: every old assertion is kept (clean-run checks for all four runs, worktree gone, ratio within limit), plus one new check that the build order equals ABBA_ORDER. The cleanup test and the AC#3 test are unchanged.

Commands and results:
- `npm run format`, lint, `tsc --noEmit`: pass. `vitest run` on the unit tests and the comparison file (no slow flag): 9 passed, 2 skipped.
- Comparison file alone with `TLH_SLOW_TESTS=1` (load average 17 at start, 8 at end): PASS 3/3, 890 s.
  - Run 1 v1.1.0: 280.6 s CPU (327.3 s wall)
  - Run 2 current: 194.8 s CPU (191.9 s wall)
  - Run 3 current: 193.4 s CPU (190.5 s wall)
  - Run 4 v1.1.0: 180.7 s CPU (177.9 s wall)
  - Minimum v1.1.0 180.7 s, minimum current 193.4 s, ratio 1.070 (limit 1.20). Run 1 was slowed by load, and min-of-two absorbed it as intended.
- `npm test`: 572 files passed, 12 skipped; 2291 tests passed, 76 skipped.
  - Gates fix-9 and fix-10 collided with this `npm test` (it had moved to the background) on the coverage directory lock. Not a code failure. I waited for it to exit before stopping.
- `git worktree list`: only the main checkout. No `tlh-baseline-*` in `$TMPDIR`.
