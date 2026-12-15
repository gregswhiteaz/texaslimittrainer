# Build log — TASK-16.5

## BUILD
- `src/bots/style.ts`: `BLUFF_FACTORS`, `BluffFactor`, `BluffFactorSpec`, `BotStyleData.bluffFactors`; optional `bluffFactors` list parsed like `bluffs` (problems exactly as spec §5; multiplier finite and ≥ 1; justification ≥ 10 words); map and entries frozen.
- `src/bots/bluff.ts`: `isScareCard` (suit ≥ 3, A/K above every earlier card, new rank with four board ranks in a five-rank window, ace low and high; cards decoded inline), `actsLast` (postflop order from the first seat after the button; folded and all-in players do not count), `bluffProbability` (`min(1, p × scare × last)`, missing factor = 1). The three rolls use `bluffProbability(view, rule.probability, style)`; rule doc comments updated.
- `tag.json`: `bluffFactors` scare-card 1.5, acting-last 1.3 with justifications (D-2). `tag.ts` doc comment names the factors.
- New `tests/bots/bluff-factors.acceptance.test.ts` (SPEC-01..12, 12 tests, 400 seeds each, with the "a seed lands in [P, q)" check), `tests/bots/bluff-factors.test.ts` (SPEC-16 `actsLast` vs the oracle), SPEC-13 `bluffFactors` case in `tests/bots/style.test.ts`.
- New independent `tests/support/bluff-factor-oracle.ts` (engine card helpers, explicit straight list, clockwise seat walk to the button, multipliers from raw tag.json; never imports `src/bots/bluff.ts`). `cbet-oracle.ts` and `semi-bluff-oracle.ts` roll against `expectedBluffProbability(view, P)`.
- Locked re-pin (Q-2): `tests/table/sit-and-go-levels.acceptance.test.ts` replay words `[13, 1, 2, hand]` → `[26, 1, 2, hand]` with a `// TASK-16.5:` comment; no assertion touched. check-styles-three-seats (TASK-16.7) not edited.

## Commands (my runs strictly one at a time)
- `npm run format`, `npm run lint`, `npm run typecheck`: clean.
- `npx vitest run` on the three new/changed bot test files: 21 passed.
- `npm test`: 549 files passed (12 skipped), 2176 tests passed (69 skipped), exit 0.
- `npm run e2e`: 904 passed, 48 skipped, 0 failed (3.4 min).
- `TLH_SLOW_TESTS=1 npm run test:slow`: 134 tests, 131 passed, 3 failed. Expected: `check-styles-three-seats` (TASK-16.7; 3-seat TAG aggression 62.0, needs > 65). The other two (`style-bands` seed 42, 600 s timeout; `check-styles` seeds 42/7/1234, 1200 s timeout) timed out only because a gate `npm test` ran alongside; their printed figures were all in band. Rerun alone (`TLH_SLOW_TESTS=1 npx vitest run tests/bots/style-bands.acceptance.test.ts tests/playtest/check-styles.acceptance.test.ts -t ...`): 4 passed (style-bands TAG aggression seed 42 63.2, seed 7 63.0, seed 1234 63.2; check-styles 3 seeds 832 s). Other slow figures: short-handed WTSD 3 seats 41.2, 4 seats 41.1 (limit 42); TAG aggression heads-up 63.0, full ring 62.3, 6-max 61.7.
- Note: gate runs 1 and 2 overlapped my background `test:slow` run and failed only on load timeouts (bot-banter beforeAll 60 s, check-styles mixedSpots 60 s, million-strength 5 s); the standalone `npm test` above passed in full.

## Mixed 6-max `--check-styles` (seed 42, 100,000 hands) — exit 0, "Style check: passed", 0 invariant violations
| Figure (VPIP / PFR / aggression) | Before (TASK-16.4) | After (scare 1.5 / last 1.3) |
|---|---|---|
| TAG | 18.8 / 14.4 / 62.8 | 18.8 / 14.4 / 63.2 (band 45-66) |
| Calling station | 59.7 / 7.1 / 16.9 | 59.7 / 7.1 / 16.6 |
| Maniac | 55.6 / 53.0 / 81.4 | 55.6 / 53.0 / 81.2 |
| Rock | 8.4 / 7.0 / 49.3 | 8.4 / 7.0 / 49.1 |
| Ended at showdown | 39,864 | 39,840 |
| User seat (TAG) BB/100 | 1.61 (CI 0.68 to 2.53) | 1.58 (CI 0.65 to 2.50) |

## All-TAG 6-max (seed 42, 20,000 hands; temporary scratch script, deleted)
- HU c-bet rate 74.9% (4,908 / 6,551 spots: TAG made the last preflop raise, one live opponent, no flop bet or own flop action yet) — band 60–80%.
- River-bluff share 10.9% (435 / 3,976 river bets) — band 8–20%.
- C-bet bluffs 2,000; semi-bluffs flop bet/raise 193/69, turn bet/raise 404/88.
- Postflop aggression (all seats) 61.7; run time 20.1 s. All match the spec §3 prototype at 1.5 / 1.3.
