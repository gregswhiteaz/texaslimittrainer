# Build log — TASK-16.7

## BUILD (2026-12-15)

What I did:
- `StyleBands` gained optional `riverBluffShare` / `headsUpCbetRate`; `STYLE_BANDS.TAG` = `[8, 20]` / `[60, 80]` (D-2).
- `judgeBluffBands` + banded `formatBluffReport` in `src/playtest/bluff-check.ts` (A-3: one-decimal, inclusive, n/a outside).
- `formatStyleReport(..., extraOutside)` lists the bluff `Outside band` lines after its own and fails the check (D-3).
- `cli.ts` judges TAG only on all-TAG `--size 6` cash `--check-styles` runs (A-1, passing `bands.TAG`); help line per Q-2.
- `tag.json`: two justification clauses (A-2); values unchanged (D-1).
- Tests: new `tests/playtest/tag-bluff-profile.acceptance.test.ts` (SPEC-01..05, SPEC-10); unit cases in
  `tests/playtest/bluff-check.test.ts` (SPEC-06, SPEC-07, edges/order); help re-pin in `tests/playtest/cli.test.ts` (SPEC-08);
  D-5 re-pin of `tests/playtest/check-styles-three-seats.acceptance.test.ts` (`> 65` -> `>= 45`, comment replaced, nothing else).
- `package.json` `test:slow` lists the new file; `docs/stats/style-stats.md` bands paragraph and 3-seat sentence (62.0%).
- The fast AC#3 CLI test took 62.7 s under the coverage run's parallel load and timed out at 60 s; its timeout is now
  240 s (as `bluff-report.acceptance.test.ts`). It took 56.8 s in the green run.

Commands and results (all strictly one at a time):
- `npm run lint` exit 0; `npm run typecheck` exit 0; `npm run format` applied.
- `npm test`: exit 0 — 559 files passed, 12 skipped; 2236 tests passed, 70 skipped.
- `npm run e2e`: exit 0 — 906 passed, 48 skipped.
- `TLH_SLOW_TESTS=1 npm run test:slow`: exit 0 — 35 files, 159 tests passed, 0 failed (1146 s), including
  `check-styles-three-seats` (TAG 300000 hands, VPIP 23.6%, PFR 17.3%, aggression 62.0% (band 45.0-66.0%),
  `Style check: passed`, exit 0) and the new `tag-bluff-profile` AC#1/AC#2 run (252 s).
  All-TAG WTSD: 6-max 39.7, 3 seats 41.2, 4 seats 41.1 (healthy 30–42). Mixed style bands seeds 42 / 7 / 1234:
  TAG 18.8/14.4/63.2, 19.0/14.5/63.0, 19.0/14.5/63.2 (VPIP/PFR/AGG); all styles inside.
- `npm run playtest:million -- --strength`: exit 0, `Result: PASS`, invariant violations 0. TAG lower 95% bound:
  vs Calling stations 10.59 BB/100 PASS; vs Rocks 5.12 BB/100 PASS; vs Maniacs -5.04 BB/100 REPORTED (no pass bar).
- `npm run -s playtest -- --hands 100000 --seed 42 --size 6 --check-styles` (all-TAG): exit 0, invariant violations 0.
  `Bluffs: TAG, continuation-bet bluffs 9978, semi-bluffs 3763, river bluffs 2214, river bluff share 11.0% (2214/20059) (band 8.0-20.0%), heads-up c-bet rate 74.3% (24281/32667) (band 60.0-80.0%), pure bluffs won without showdown 36.8% (4483/12192), mean break-even fold rate 17.9% (reported, no pass bar)`
  `Style: TAG, 600000 hands, VPIP 21.0% (band 18.0-26.0%), PFR 16.0% (band 14.0-22.0%), aggression 61.7% (band 45.0-66.0%)`; `Style check: passed`.
- `npm run -s playtest -- --hands 100000 --seed 42 --lineup mixed --size 6 --check-styles`: exit 0, invariant violations 0,
  `Style check: passed`. TAG 18.8 / 14.4 / 63.2; Calling station 59.7 / 7.1 / 16.6; Maniac 55.6 / 53.0 / 81.2;
  Rock 8.4 / 7.0 / 49.1 (VPIP / PFR / AGG). Bluff lines unbanded (A-1): TAG river share 11.3% (1174/10383),
  HU c-bet 72.2% (5914/8186).
