# Build log — TASK-16.4

## BUILD
- `src/bots/style.ts`: `BLUFF_RULES` gains `'semi-bluff'`. `src/bots/bluff.ts`: `BLUFF_REASON['semi-bluff']`, `checkedThisStreet`, `semiBluffTrace` (§5 rules 1-7, one draw, no fold chance; trace reason is the `'semi-bluff'` literal because `BLUFF_REASON`'s value type is the wide `BluffReason` union), `bluffTrace` dispatch per A-4. `src/bots/tag.ts` doc comment. `tag.json` semi-bluff 0.3 with justification.
- New `tests/bots/semi-bluff.acceptance.test.ts` (SPEC-01..10, 10 tests), `tests/support/semi-bluff-oracle.ts` (independent; reads raw tag.json, never imports the bluff code), SPEC-11 case in `tests/bots/style.test.ts`.
- Re-pins exactly as spec §5, each with a `// TASK-16.4:` comment, no assertion removed or loosened: river-bluff AC#7 (3rd problem entry), tag-mixing and tag-short-handed (river → riverBluff, else semi-bluff oracle over the c-bet oracle on the flop / advice on the turn), continuation-bet REQ-110.5 (`else if` compares with the semi-bluff oracle), maniac A/D/E/H (points, codes, seeds, u as listed), games AC#7 seed 47 → 48, lone-fold-stats hand-3 words `[0x9e3779b9, 1, 2, 103]` (v1.0.0 fixture untouched). Unlocked `tests/table/bot-turn.test.ts`: later-streets loop uses `decideTag(next.view, { random: botRandom(next.seed) })`.
- check-styles-three-seats (TASK-16.7) not edited.

## Commands (strictly one at a time)
- `npm run format`, `npm run lint`, `npm run typecheck`: clean.
- `npx vitest run tests/bots/semi-bluff.acceptance.test.ts`: 10 passed.
- `npm test`: 545 files passed (12 skipped), 2152 tests passed (69 skipped); coverage lines 91.43%.
- `npm run e2e`: 900 passed, 48 skipped, 0 failed (3.5 min).
- `npm run test:slow`: 134 tests, 133 passed, 1 failed — only `check-styles-three-seats` (TASK-16.7-owned; 3-seat TAG aggression 62.1, needs > 65), as expected. The two TASK-16.7 tag-short-handed-playtest WTSD checks now pass (3 seats 41.7, 4 seats 41.5; limit 42). Mixed style-bands TAG aggression: seed 42 62.8, seed 7 62.6, seed 1234 62.8 (all pass).

## Mixed 6-max `--check-styles` (seed 42, 100,000 hands) — exit 0, "Style check: passed", 0 invariant violations
| Figure (VPIP / PFR / aggression) | Before (TASK-16.3) | After (p 0.3) |
|---|---|---|
| TAG | 18.8 / 14.4 / 61.7 | 18.8 / 14.4 / 62.8 (band 45-66) |
| Calling station | 59.7 / 7.1 / 17.2 | 59.7 / 7.1 / 16.9 |
| Maniac | 55.6 / 53.0 / 82.0 | 55.6 / 53.0 / 81.4 |
| Rock | 8.4 / 7.0 / 49.6 | 8.4 / 7.0 / 49.3 |
| Ended at showdown | 40,027 | 39,864 |
| User seat (TAG) BB/100 | 1.64 (CI 0.72 to 2.56) | 1.61 (CI 0.68 to 2.53) |

## All-TAG 6-max (seed 42, 20,000 hands; temporary scratch script, deleted)
- HU c-bet rate 69.9% (4,588 / 6,559 spots: TAG made the last preflop raise, one live opponent, no flop bet before its first flop action).
- River-bluff share 10.1% (407 / 4,028 river bets).
- Semi-bluffs: flop bet 180, flop raise 52, turn bet 306, turn raise 60.
- Postflop aggression (all seats) 61.8; run time 20.3 s. All match the spec §3 prototype at p 0.3.
