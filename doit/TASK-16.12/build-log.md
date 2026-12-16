## BUILD (TASK-16.12)
- Code: `judgePureBluffProfit` + `pureBluffProfit` flag + pass-bar suffix in `src/playtest/bluff-check.ts`; CLI sets the flag for TAG on the all-TAG 6-max cash check run, adds the judge to `extraOutside`, help clause names REQ-112.1 (`src/playtest/cli.ts`).
- Tests: new `tests/playtest/tag-bluff-profit.acceptance.test.ts` (5 tests: SPEC-01, 03, 04, 05, 06); 2 unit tests in `tests/playtest/bluff-check.test.ts` (SPEC-02, SPEC-08). Re-pins: locked `tag-bluff-profile.acceptance.test.ts:56` suffix replaced one-for-one (with `// TASK-16.12 (Q-1):` comment); `cli.test.ts` help strings (2 places). Docs: `docs/stats/style-stats.md`.
- `npx vitest run` on tag-bluff-profit, tag-bluff-profile, bluff-check, cli tests: 4 files, 37 passed, 1 skipped (slow).
- `npm run format`, `npm run lint` (exit 0), `npm run typecheck` (exit 0).
- `npm test` (alone): 568 files passed / 12 skipped; 2278 tests passed / 72 skipped; exit 0. (Gate runs 1-2 failed only because the gate's `npm test` overlapped this run on the coverage folder.)
- `npm run -s playtest -- --hands 100000 --seed 42 --size 6 --check-styles` (alone, 104 s): exit 0, `Style check: passed`, `Invariant violations: 0`, no `Outside band:` line. TAG line:
  `Bluffs: TAG, continuation-bet bluffs 9978, semi-bluffs 3763, river bluffs 2214, river bluff share 11.0% (2214/20059) (band 8.0-20.0%), heads-up c-bet rate 74.3% (24281/32667) (band 60.0-80.0%), pure bluffs won without showdown 36.8% (4483/12192), mean break-even fold rate 17.9% (REQ-112.1 pass bar: won without showdown must be at least the mean)`
  Share 36.8% vs mean 17.9% (margin +18.9).
- REQ-112.2 (reported only): `npm run -s playtest -- --hands 100000 --seed 42 --size 6 --lineup mixed --check-styles` (alone, 193 s): exit 0, `Style check: passed`, `Invariant violations: 0`. TAG: pure bluffs won without showdown 21.8% (927/4251), mean break-even fold rate 19.6% (reported, no pass bar). (Maniac 35.6% (8791/24698) vs 15.1%.)
- Seeds 7 and 1234 and the optional slow test were not run by the builder (left for the Judge, SPEC-07).
