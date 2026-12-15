# Build log — TASK-16.3

## BUILD
- `src/bots/style.ts`: `BLUFF_RULES` gains `continuation-bet`. `src/bots/bluff.ts`: `BLUFF_REASON['continuation-bet']`, `madeLastPreflopRaise`, `continuationBetTrace` (§5 order: flop + value check, no flop bet, legal bet + rule, last preflop raiser, Air, ≤ 2 live, one draw, fold chance + 1e-9 ≥ break-even), `bluffTrace` (flop → c-bet, else river bluff). `riverBluffTrace` / `riverBluff` unchanged. `src/bots/tag.ts` calls `bluffTrace`. `tag.json`: `continuation-bet` 0.6 with justification (Q-1).
- New `tests/bots/continuation-bet.acceptance.test.ts` (SPEC-01..SPEC-10, 10 tests) and `tests/support/cbet-oracle.ts` (`expectedFlopMove`: own last-raiser / no-flop-bet / Air / live-count checks, the seed's first draw vs the probability read from raw `tag.json`, TASK-16.1 `foldChance`/`breakEvenFoldRate`; never imports the c-bet code). SPEC-11 unit case in `tests/bots/style.test.ts`.
- Re-pins (one `// TASK-16.3:` comment each, no assertion removed or loosened):
  - `river-bluff.acceptance` AC#7: problem list now lists river-bluff and continuation-bet.
  - `tag-mixing.acceptance` and `tag-short-handed.acceptance`: flop moves expected from `expectedFlopMove(view, advice, seed)`; other streets keep `riverBluff(...)` with the same seed.
  - `bet-record.acceptance` AC#1 seat 4 flop `{ raise, 8 }`; AC#3 potBefore 98, break-even 8/106, fold chance 13/98.
- The 3 TASK-16.7-owned slow tests were not edited.
- `npm run format`, `npm run lint`, `npm run typecheck`: pass.
- `npm test` (alone): 544 files passed / 12 skipped; 2141 tests passed / 69 skipped; coverage lines 91.4%.
- All-TAG 6-max, seed 42, 20,000 hands (temporary scratch script, deleted): heads-up c-bet rate 69.0% (4,582 / 6,639 spots where TAG made the last preflop raise, one live opponent, no flop bet before its first flop action); 1,688 c-bet bluffs; river-bluff share 10.4% (429 / 4,116 river bets); 20.4 s. Matches the spec prototype.
- `npm run -s playtest -- --hands 100000 --seed 42 --size 6 --lineup mixed --check-styles` (alone): exit 0, "Style check: passed", 0 invariant violations.

  | Figure (VPIP / PFR / aggression) | Before (TASK-16.2) | After |
  |---|---|---|
  | TAG | 18.8 / 14.4 / 60.5 | 18.8 / 14.4 / 61.7 (band 45–66) |
  | Calling station | 59.7 / 7.1 / 17.7 | 59.7 / 7.1 / 17.2 |
  | Maniac | 55.6 / 53.0 / 82.3 | 55.6 / 53.0 / 82.0 |
  | Rock | 8.4 / 7.0 / 50.0 | 8.4 / 7.0 / 49.6 |
  | Ended at showdown | 40,280 | 40,027 |
  | User seat (TAG) BB/100 | 1.67 (CI 0.76 to 2.58) | 1.64 (CI 0.72 to 2.56) |

- `npm run e2e` (alone): 900 passed, 48 skipped, 0 failed.
- `npm run test:slow` (alone): 134 tests, 131 passed, 3 failed — exactly the TASK-16.7-owned checks, unedited: tag-short-handed-playtest WTSD 3 seats 42.10, 4 seats 42.02 (limit ≤ 42); check-styles-three-seats 3-seat TAG aggression 61.9 (needs > 65). No new failure.
- Gate run build-1 failed only on a 60 s timeout in `tests/playtest/check-styles.acceptance.test.ts` (mixed-spot counts) because it overlapped my `test:slow` run; my own standalone `npm test` earlier passed that file. Not a code failure; re-run alone.
