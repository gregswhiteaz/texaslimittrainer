# Build log — TASK-16.9

## BUILD 1
- Code: `semiBluffMayRaise` + raise-branch guard in `src/bots/bluff.ts` (D-1); `decideRockTraced` /
  `RockOptions.random` in `src/bots/rock.ts` (D-2, A-1), wired through `decideStyleTraced`; `rock.json` bluffs
  (river 0, c-bet 0, semi 0.5), factors (scare 1.2, last 1.5), description sentence (A-2), thresholdPct 85 with its
  justification rewritten ("more than five times in six"); `bluff-check.ts` `semiBluffRaises`, `FORBIDDEN_BLUFFS`,
  `bluffLimitLines`, `judgeForbiddenBluffs` (D-4); `formatStyleReport` `extraLines`; `cli.ts` wiring and help clause.
- Re-pins: exactly the §5 table (8 locked files, each commented `// TASK-16.9:`, same check counts, exact values),
  plus unit `style.test.ts` and `cli.test.ts` help strings. No other locked file failed (unit or e2e).
- New tests: `tests/bots/rock-bluff.acceptance.test.ts` (6 tests, SPEC-01..06),
  `tests/playtest/rock-bluff-profile.acceptance.test.ts` (4 tests, SPEC-07..10; SPEC-07 `it.runIf(SLOW)`, 600 s;
  fast ones 240 s), `bluff-check.test.ts` SPEC-11 unit test. `test:slow` lists the profile test.
  - SPEC-08 relabel seam reached n ≥ 1 at the first step (300 hands) for all three relabels.
  - SPEC-09's no-Rock run uses `--size 3 --lineup tag,tag,tag` (a per-seat list must match the size); the Soft run
    uses all-[0,100] bands so a 300-hand sample can't fail a REQ-027 band.
- Commands (all foreground, one at a time):
  - `npm run lint`, `npm run typecheck`, `npm run format`: pass.
  - `npm test`: 563 files passed, 12 skipped; 2254 tests passed, 72 skipped.
  - `npm run e2e`: 906 passed, 48 skipped, 0 failed.
  - Gate runs overlapped my own long runs (the harness moves runs over 180 s to the background and the stop hook
    then starts the gate): build-1 hit the coverage-folder lock (my `npm test` still running); fix-5 had one 5 s
    timeout in `tests/playtest/million-strength.acceptance.test.ts` while `playtest:million` used every core.
    Alone that file passes (3 tests; the timed-out test takes 792 ms).
- 100,000-hand Mixed 6-max `--check-styles` (all exit 0, `Style check: passed`, `Invariant violations: 0`, no
  `Outside band:` line; every seed printed
  `Bluff limits: Rock, continuation-bet bluffs 0, river bluffs 0, semi-bluff raises 0 (each must be 0)` directly
  after `Style: Rock`):

  | Seed | Rock semi-bluffs | Rock VPIP / PFR / AGG | TAG V / P / AGG | CS V / P / AGG | Maniac V / P / AGG | Maniac river share / HU c-bet | time |
  |---|---|---|---|---|---|---|---|
  | 42 | 381 | 8.4 / 7.0 / 50.7 | 18.8 / 14.4 / 65.2 | 59.7 / 7.1 / 18.6 | 55.6 / 53.0 / 77.7 | 47.2 / 82.0 | 203 s |
  | 7 | 379 | 8.5 / 7.1 / 49.5 | 19.0 / 14.5 / 65.2 | 59.4 / 6.7 / 18.3 | 55.6 / 53.0 / 77.5 | 46.9 / 81.5 | 326 s (machine busy) |
  | 1234 | 419 | 8.5 / 7.1 / 51.9 | 19.0 / 14.5 / 65.6 | 59.4 / 7.0 / 18.1 | 55.3 / 52.7 / 77.3 | 47.6 / 82.0 | 194 s |

  Rock c-bet bluffs 0 and river bluffs 0 on every seed; Rock heads-up c-bet rate 13.1 / 11.9 / 13.5% (value only).
- 100,000-hand all-TAG 6-max `--check-styles` (seed 42): exit 0, passed; TAG VPIP 21.0, PFR 16.0, AGG 61.7; river
  bluff share 11.0% (band 8-20), heads-up c-bet rate 74.3% (band 60-80); 0 invariant violations.
- `npm run playtest:million -- --strength`: Result PASS, 3 of 3 shards, 0 invariant violations. TAG vs 5 Calling
  stations 11.75 BB/100 (lower bound 10.59, PASS); vs 5 Maniacs -2.24 (lower -3.44, reported); vs 5 Rocks 5.71
  (lower 5.18, PASS; Rock -1.14 BB/100). 1,188 s.
- `TLH_SLOW_TESTS=1 npm run test:slow` (full group, 37 files): 164 passed, 4 failed, all four timeouts, no
  assertion failure (style-bands seed 42, check-styles 3 seeds, Maniac and Rock 100k profiles). Two gate `npm test`
  runs (fix-7, fix-8) ran at the same time, so each 100k run took 830-960 s instead of about 200 s.
- Re-run of the SPEC-13 slow files alone (`TLH_SLOW_TESTS=1 npx vitest run` check-styles, maniac-bluff-profile,
  tag-bluff-profile, style-bands, rock-bluff-profile): 5 files, 30 tests passed, 970 s. Rock 100k profile 313 s;
  check-styles 3 seeds 878 s (timeout 1,200 s).
