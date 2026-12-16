# TASK-16.13 changes

- `tests/support/bluff-speed.ts` (new): Node sampler for bot decision points (REQ-055.3 mix ported from the e2e harness, 2-opponent flop/river bluff spots from a Mixed 6-max run), fold-chance predicate, even spacing, wall-clock timing through `handleAdviceRequest`, bluff-spot report and judge.
- `tests/support/bluff-speed.test.ts` (new): unit tests for `isBluffSpot`, `evenlySpaced`, `bluffSpotReport`, `slowBluffSpots` (SPEC-03).
- `tests/bots/bluff-speed.acceptance.test.ts` (new): slow-gated AC#1 bot-speed check and fold-chance check (SPEC-01, SPEC-02); ungated AC#3 script/workflow checks (SPEC-07).
- `tests/support/playtest-runtime.ts` (new): `withWorktree`, `timePlaytest`, ratio limit/ratio/report/failure helpers and `parseCpuMs` for the v1.1.0 comparison.
- `tests/support/playtest-cpu-report.ts` (new): `--import` preload that writes the child's CPU time to stderr on exit.
- `tests/support/playtest-runtime.test.ts` (new): unit tests for the runtime helpers (SPEC-05).
- `tests/playtest/runtime-vs-v110.acceptance.test.ts` (new): slow-gated AC#2 comparison and worktree cleanup check (SPEC-04, SPEC-06); ungated AC#3 check (SPEC-07).
- `package.json` (modified): `test:slow` lists the bot-speed file and appends `&& TLH_SLOW_TESTS=1 vitest run tests/playtest/runtime-vs-v110.acceptance.test.ts` (D-2).
- `README.md` (modified): Performance section, "Playtest" bullet (v1.1.0 ratio check, measured figures, replaces the stale 4.8 s figure) and "Bot decisions" bullet (Node slow check with bluff spots).

FIX (ABBA deviation from spec A-3, approved by autopilot):
- `tests/support/playtest-runtime.ts` (modified): `ABBA_ORDER`, `runAbba`, `minCpuMs`; `runtimeReport` now prints the four labelled runs, both minimums and the min/min ratio.
- `tests/support/playtest-runtime.test.ts` (modified): unit tests for the ABBA order, the min-of-two selection and the new report.
- `tests/playtest/runtime-vs-v110.acceptance.test.ts` (modified, locked file unlocked for this edit only): AC#2 runs v1.1.0, current, current, v1.1.0 inside one worktree, checks the worktree is gone afterwards, checks every run is clean, judges min(current)/min(v1.1.0) against the unchanged 1.20 limit; `COMPARISON_TIMEOUT_MS` raised to 3,600 s.
- `README.md` (modified): Performance "Playtest" bullet describes ABBA/min-of-two, new measured figures, about 13 minutes.

No new dependencies. No `src/` changes.
