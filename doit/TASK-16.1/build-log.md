# Build log — TASK-16.1

## BUILD (2026-12-14)

What I did
- New `src/bots/bluff.ts`: `MAX_BLUFF_OPPONENTS = 2`, `foldShare` (A-5), `foldChance` (all-in seat counts 0, A-1;
  `estimateOpponentRanges(view)` with no observed argument), `breakEvenFoldRate` (A-2), `riverBluff` (A-4 order:
  river, value check, legal bet, rule present, Air/Draw, ≤ 2 live opponents, one `drawDeviation` roll, then the
  fold-chance test with a 1e-9 tie epsilon, A-3).
- `src/bots/style.ts`: `BLUFF_RULES`, `BluffRule`, `BluffSpec`, `BotStyleData.bluffs` (frozen map, empty when absent),
  `bluffs` list validation with the §5 problem texts.
- `src/bots/styles/tag.json`: `river-bluff` probability 0.35 with a justification (Q-1).
- `src/bots/tag.ts`: `decideTag` returns `riverBluff(view, advice.move, TAG_STYLE, random)` for equity-basis advice
  when `random` is given; preflop unchanged.
- Tests: new `tests/bots/river-bluff.acceptance.test.ts` (SPEC-01..SPEC-09, 9 tests); SPEC-10 unit test in
  `tests/bots/style.test.ts`.
- Re-pins (each with a `// TASK-16.1:` comment, no assertion removed or loosened): `tag-mixing` (TASK-6.2),
  `tag-short-handed` (TASK-7.37/7.46), `tag-short-handed-river` (TASK-7.47) now expect
  `riverBluff(view, adviceMove, TAG_STYLE, botRandom(sameSeed))`; `sit-and-go-levels` (TASK-5.4) words
  `[12, 1, 2, hand]` → `[13, 1, 2, hand]` (A-7).

Commands (run one at a time, never concurrently)
- `npm run format`, `npm run lint`, `npm run typecheck`: pass.
- `npx vitest run tests/bots tests/table/sit-and-go-levels.acceptance.test.ts`: 27 files passed, 2 skipped; 94 tests
  passed, 7 skipped (before the new acceptance file was added); new file alone: 9 passed.
- `npm test`: 541 files passed, 12 skipped; 2123 tests passed, 69 skipped; exit 0 (coverage thresholds met).
- `npm run test:slow`: 33 files (31 passed, 2 failed); 134 tests: 131 passed, 3 failed — exactly the §5 expected
  TASK-16.7-owned failures, unedited:
  - `tests/bots/tag-short-handed-playtest.acceptance.test.ts` 3 seats WTSD 43.24 (limit 42; main 45.8),
    4 seats WTSD 42.43 (limit 42; main 44.9).
  - `tests/playtest/check-styles-three-seats.acceptance.test.ts` 3-seat TAG aggression 62.8 (must be > 65; main 62.6).
  - `tests/advice/postflop-folding.acceptance.test.ts` AC#2 now passes.
- `npm run e2e` (alone, Chromium and WebKit): 900 passed, 48 skipped, 0 failed; exit 0.
- `git diff --exit-code --stat 2ed7db7 -- src/advice src/engine src/table src/storage src/stats src/playtest src/ui
  public e2e package.json`: no changes.

Mixed 6-max `--check-styles` (`npm run -s playtest -- --hands 100000 --seed 42 --size 6 --lineup mixed --check-styles`;
base = a scratch copy of `2ed7db7`; both exit 0, `Style check: passed`)

| Figure | Base 2ed7db7 | Change |
|---|---|---|
| TAG VPIP / PFR / aggression | 18.8 / 14.4 / 59.6 | 18.8 / 14.4 / 60.5 |
| Calling station VPIP / PFR / aggression | 59.7 / 7.1 / 18.4 | 59.7 / 7.1 / 17.7 |
| Maniac VPIP / PFR / aggression | 55.6 / 53.0 / 82.5 | 55.6 / 53.0 / 82.3 |
| Rock VPIP / PFR / aggression | 8.4 / 7.0 / 50.5 | 8.4 / 7.0 / 50.0 |
| Ended at showdown | 40,276 | 40,280 |
| User seat (TAG) BB/100 | 1.75 (CI 0.84 to 2.65) | 1.67 (CI 0.76 to 2.58) |
| Style check | passed | passed |

Notes
- Scope: the new acceptance test is longer than the spec's estimate (≈ 470 lines after Prettier vs ≈ 280), so the
  line budget (520) will likely warn, well under the fail limit (1,040).
