# Fix brief — TASK-16.13 (recorded mid-build deviation, approved by autopilot; not a user decision)

## Problem (from the build)
The v1.1.0 runtime comparison (tests/playtest/runtime-vs-v110.acceptance.test.ts) gave false failures under load: ratios 1.614 and 1.625 in 2 of 3 runs, 0.676 in the third, while the idle ratio is about 1.06–1.11. Spec A-2 assumed per-child CPU time is robust to load; it is not on this Mac (whichever child runs during a load spike takes ~1.6x the CPU time). A-3 (each build run once, back to back) therefore makes the check flaky.

## Required change (deviation from spec A-3; A-2 kept)
1. Run the two builds in ABBA order: v1.1.0, current, current, v1.1.0 (4 × 100k Mixed 6-max seed 42).
2. Judge on the MINIMUM CPU time per build (min of its two runs). Ratio = min(current) / min(v1.1.0). The limit stays 1.20 (PLAYTEST_RUNTIME_RATIO_LIMIT default unchanged; exactly 1.20 passes). Do NOT loosen the limit.
3. Print all four runs (CPU and wall, labelled with build and order) plus both minimums and the ratio.
4. Raise the comparison test's timeout to cover 4 runs (e.g. 3,600 s); per-child timeout stays 900 s. The worktree is still created once and always removed (try/finally).
5. Keep the unit tests for the ratio maths; add/adjust unit tests for the min-of-two selection and the ABBA order (fast, no real playtests).
6. Update README Performance and the test:slow runtime note (~13 min for the comparison on an idle machine).

## Rules
- Run the comparison file alone once with TLH_SLOW_TESTS=1 after the change and record the four runs and the ratio in build-log.md. Run npm test once. Never overlap heavy runs with each other or a gate run; leave nothing running when you stop.
- No src/ change. The ONLY locked-test edit allowed is builder option 1 from blocked-1.json: tests/playtest/runtime-vs-v110.acceptance.test.ts (this story's own AC#2 test) is unlocked under TASK-16.13 for it. In the AC#2 test: open one worktree, run v1.1.0, current, current, v1.1.0 inside it, then check the worktree is gone after withWorktree returns (keep that check); print all four runs plus both minimums; judge min(current)/min(v1.1.0) against the unchanged 1.20 limit; raise COMPARISON_TIMEOUT_MS to 3,600 s. The cleanup test and the AC#3 test stay unchanged. Keep every existing assertion (move, don't drop). Helper and unit-test changes go in tests/support/playtest-runtime.ts and tests/support/playtest-runtime.test.ts. No other locked file may change.
