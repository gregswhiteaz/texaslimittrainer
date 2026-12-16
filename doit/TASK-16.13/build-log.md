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
