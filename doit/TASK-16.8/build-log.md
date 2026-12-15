# Build log — TASK-16.8

## BUILD 1
- Code: `maxBluffOpponents` / `needsFoldChance` in `src/bots/bluff.ts`; `decideManiacTraced` in `src/bots/maniac.ts`
  wired through `decideStyleTraced`; `maniac.json` (check→bet removed, bluffs 0.8 / 1 / 1, factors 1.3 / 1.2,
  description per A-2); `STYLE_BANDS.Maniac` bluff bands; `cli.ts` judged map + help line; style-stats doc.
- One full `npm test` after the code change, before new tests: 16 failing tests in 11 files, exactly the §5 list
  (8 locked files + `style.test.ts`, `cli.test.ts`, `maniac.test.ts`). No other locked file failed.
- Re-pins applied as §5 (each commented `// TASK-16.8:`, same check counts). Unit notes:
  - `maniac.test.ts` "draws once only": exact per-example draw counts `[high, low]` = A [0,0], D [1,1], E [0,0],
    B [2,1], C [1,1], F [1,1], G [1,1], fold [1,1] (D and B hold draws; the semi-bluff at probability 1 fires on any
    draw, so the high-draw check compares `.value` with the advice). The no-generator check example now draws 0;
    the zero-draw style also clears `bluffs`.
  - "checked to … bets": at 50 hands only the turn had a bluff spot, so the test collects 120 hands (first flop,
    turn and river bluff spots fall at hands within 120) and asserts bet iff `bluff !== null`, with a bluff on every street.
- New tests: `tests/bots/maniac-bluff.acceptance.test.ts` (4 tests, SPEC-01..04),
  `tests/playtest/maniac-bluff-profile.acceptance.test.ts` (5 tests; the 100k one opt-in), `test:slow` lists it.
- `npm run lint` exit 0, `npm run typecheck` exit 0, `npm run format` applied.
- `npm test`: exit 0 — 561 files passed, 12 skipped; 2244 tests passed, 71 skipped.
- Gate run 1 (it started while my `npm test` ran in the background): test command failed on the coverage-folder
  lock (the clash, not a test failure); changes.md now also lists the files that came in with the main merge.
  Scope: the gate's `base_commit` bf395feb predates the main merge 9b2d747d, so its diff includes TASK-16.7 and the
  dream v1.4 docs (~490 lines). This build's own diff vs HEAD: 20 tracked files (+194/−104) and two new test files.
- Gate runs 2-4: everything passes except scope budget (lines) 1360 vs fail-above 1200 (stale base, above).
  changes.md lists the merge-introduced files, including git's quoted rename name for doc-304.

### Playtests (each run alone, in turn)
- `npm run -s playtest -- --hands 100000 --seed 42 --lineup mixed --size 6 --check-styles`: exit 0, `Style check: passed`, invariant violations 0.
  `Bluffs: Maniac, continuation-bet bluffs 16423, semi-bluffs 5055, river bluffs 8296, river bluff share 47.4% (8296/17511) (band 25.0-50.0%), heads-up c-bet rate 82.0% (19579/23880) (band 80.0-95.0%), pure bluffs won without showdown 35.6% (8807/24719), mean break-even fold rate 15.1% (reported, no pass bar)`
  TAG 18.8 / 14.4 / 65.1; Calling station 59.7 / 7.1 / 18.4; Maniac 55.6 / 53.0 / 77.6; Rock 8.4 / 7.0 / 54.2 (VPIP / PFR / AGG).
  TAG bluffs (unbanded): river share 11.6% (1269/10907), HU c-bet 72.7% (6158/8475).
- Seed 7: exit 0, passed, invariants 0. Maniac c-bet / semi / river bluffs 16257 / 5311 / 8271, river share 47.0% (8271/17590),
  HU c-bet 81.6% (19500/23911). TAG 19.0 / 14.5 / 65.1; CS 59.3 / 6.7 / 18.2; Maniac 55.6 / 53.0 / 77.4; Rock 8.5 / 7.1 / 53.0.
- Seed 1234: exit 0, passed, invariants 0. Maniac 16331 / 5057 / 8241, river share 47.5% (8241/17332), HU c-bet 82.0%
  (19335/23573). TAG 19.0 / 14.5 / 65.5; CS 59.4 / 7.0 / 18.1; Maniac 55.3 / 52.7 / 77.2; Rock 8.5 / 7.1 / 54.9.
  (All three match spec §3 row 6; margins thin: Rock AGG 54.9 vs 55, TAG 65.5 vs 66.)
- All-TAG `--hands 100000 --seed 42 --size 6 --check-styles`: exit 0, passed, invariants 0 (unchanged from TASK-16.7).
  `Bluffs: TAG, continuation-bet bluffs 9978, semi-bluffs 3763, river bluffs 2214, river bluff share 11.0% (2214/20059) (band 8.0-20.0%), heads-up c-bet rate 74.3% (24281/32667) (band 60.0-80.0%), pure bluffs won without showdown 36.8% (4483/12192), mean break-even fold rate 17.9% (reported, no pass bar)`
  `Style: TAG, 600000 hands, VPIP 21.0% (band 18.0-26.0%), PFR 16.0% (band 14.0-22.0%), aggression 61.7% (band 45.0-66.0%)`.
- `npm run playtest:million -- --strength`: exit 0, `Result: PASS`, invariants 0. TAG lower 95% bound vs Calling stations
  10.59 PASS, vs Rocks 5.12 PASS, vs Maniacs -3.44 REPORTED (was -5.04 before; TAG -2.24 BB/100, Maniac +0.45).
- 1,000-hand Mixed seed 42 with default bands: exit 1, `Outside band: Maniac river bluff share 54.4% (band 25.0-50.0%)`
  as SPEC-09 says (spec §10 judge step 2 says exit 0 for this command; SPEC-09 is the correct one).

### Suites (each run alone, in turn)
- `TLH_SLOW_TESTS=1 npm run test:slow`: exit 0, 36 files, 164 tests passed (1210 s). The new 100k profile test took
  473 s under the group's parallel load (timeout 600 s).
- `npm run e2e`: 900 passed, 48 skipped, 6 failed: e2e/next-hand.spec.ts:146, e2e/review-numbers.spec.ts:167,
  e2e/review.spec.ts:241, each in Chromium and WebKit. All pin seeded hands involving the Maniac seat (Cal). Not in
  spec §5, and SPEC-14 forbids e2e changes, so I did not edit them; written to blocked.json.

## FIX (fix-brief after build blocked, attempt 1)
- Item 1 fixed: `e2e/next-hand.spec.ts` winner line re-pinned to `Cal wins $34 · Two pair, eights and threes` (same
  toHaveText exactness; cards unchanged and still pass).
- Item 2 fixed: `e2e/review-numbers.spec.ts` clicks re-pinned to `['call', 'call', 'check', 'call']`, and the graded
  `userAction` list that follows from it re-pinned the same way. The street list and the 4-grade count are unchanged and pass.
- Item 3 fixed: `e2e/review.spec.ts` winner line re-pinned to `Cal wins $26` (toContainText as before). The same
  seeded hand's later exact pins also follow from the change, so I re-pinned them exactly, with no assertion
  removed or loosened: PINNED_ENTRIES (flop and turn now Check / advice Check / Correct; river grade Major error), the grade-badge
  backgrounds (red, blue, blue, red) and the hand-2 stacks (`$172`, `$148` for seats 2 and 5). The hand still
  reaches a four-entry review with two different grade colours, so the test's intent holds and no new seed was needed.
  Every edit is commented `// TASK-16.8: Maniac bluffs (Q-1/Q-3) changed this seeded result`.
- No src/ changes, so the slow group was not re-run.
- `npm run e2e`: exit 0, 906 passed, 48 skipped (3.5 m). `npm test`: exit 0 (coverage lines 91.65%). Gate run: lint
  and typecheck pass. Gate runs fix-6 and fix-7 failed only because they collided with my own `npm test` on the
  coverage directory lock; no suite is running now.
