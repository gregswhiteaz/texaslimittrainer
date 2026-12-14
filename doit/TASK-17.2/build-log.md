# Build log — TASK-17.2

## BUILD (2026-12-14)

### What was done
- `src/advice/ranges.ts`: `narrowRange(…, 'bet', P)` on a 5-card board treats Strong + Pair as value (k) and Air + Draw
  as one bluff pool ordered by `airKey`; `estimateOpponentRanges` passes `potInBetsBefore(view, seat, street)` for
  every street's bet (river guard and its comment removed); `KEEP` / `narrowRange` doc comments updated.
- New `tests/advice/river-bluff-share.acceptance.test.ts` (AC#1..AC#7, 7 tests). AC#5 and AC#6 spy on
  `estimateOpponentRanges` with `vi.mock(importOriginal)`; AC#6 plays seeded random-legal hands until a bot has
  ≥ 30 observed hands, then checks the bot request path (all 4 styles via `handleAdviceRequest`) and
  `decideTag(…, { observedOpponents })` pass no observed stats and every range has `basis.observedHands === null`,
  while the user's hint passes the snapshot.
- `tests/advice/bluff-share.test.ts`: TASK-17.1 river test rewritten (D-3).
- Golden (D-2): `fr-river-utg-call-aks` → `fr-river-utg-call-77` (7s 7d); `fr-river-utg-fold-jts` river 2s → 9s;
  logged in `docs/advice/golden-spots.md` "Changes from TASK-17.2 (river bluff share)".
- Docs: `docs/advice/range-model.md`, `docs/advice/postflop-rules.md` (SPEC-10 grep command passes).

### Re-pins (D-4, D-6), each with a one-line `TASK-17.2:` history comment; no assertion removed or loosened
- `tests/bots/calling-station.acceptance.test.ts` Example B: point 286 = fold[106] (6d 8h) → point 29 = fold[29]
  (flop 6d 9c, currentBet 4, decision index 2, code `0000000000001773000000000000001e`, seed 1829723978, first draw
  767356311 < 2^31); station calls 4, TAG folds.
- `tests/bots/maniac.acceptance.test.ts` Example H: point 98 → point 235 = call[28] (same river 8s 8d view, code
  `000000000000190200000000000000ec`, seed 2010208295, first draw 207198320); Maniac raises to 16, TAG calls.
  Examples B and C did not move.
- `tests/playtest/games.acceptance.test.ts` AC#7: seed 45 → 47 (A-6).
- `tests/playtest/cli.test.ts`: first Mixed 6-max replacement hands `['17', 0], ['18', 1]` → `['41', 0], ['42', 1]`.
- `e2e/review.spec.ts`: River entry `Major error` → `Minor error`, 4th badge `rgb(163, 21, 28)` → `rgb(154, 91, 0)`.

### Mixed 6-max `--check-styles` (100,000 hands, seed 42, `--size 6 --lineup mixed`)
Base `a2073a5` (re-measured in a scratch worktree) → this change. Both exit 0 with `Style check: passed`.

| Style           | VPIP          | PFR           | Aggression    |
| --------------- | ------------- | ------------- | ------------- |
| TAG             | 18.8 → 18.8   | 14.4 → 14.4   | 59.1 → 59.6   |
| Calling station | 59.7 → 59.7   | 7.1 → 7.1     | 18.6 → 18.4   |
| Maniac          | 55.6 → 55.6   | 53.0 → 53.0   | 82.6 → 82.5   |
| Rock            | 8.4 → 8.4     | 7.0 → 7.0     | 49.8 → 50.5   |

- Ended at showdown: 41,482 → 40,276 (ended by fold 58,518 → 59,724).
- User seat (TAG, seat 1): 2.10 BB/100 (95% CI 1.18 to 3.03) → 1.75 BB/100 (95% CI 0.84 to 2.65).

### Commands and results
- `npx vitest run tests/golden tests/advice/bluff-share.acceptance.test.ts`: 8 files, 308 tests passed.
- `npx vitest run tests/advice/river-bluff-share.acceptance.test.ts`: 7 passed.
- `npm run lint`, `npm run typecheck`, `npm run format`: clean.
- `npm test` (alone): 540 files passed, 12 skipped; 2,113 tests passed, 69 skipped; coverage thresholds met.
- `npm run e2e` (alone, Chromium and WebKit): 900 passed, 48 skipped.
- `npm run test:slow` (alone): 33 files, 134 tests: 130 passed, 4 failed — exactly the 4 §5 expected failures
  (TASK-16.7 owned, files unedited): `postflop-folding` AC#2 6-max all-TAG WTSD 43.4 (limit 42; 46.9 at base),
  `tag-short-handed-playtest` 3 seats WTSD 45.8 and 4 seats 44.9 (limit 42; 49.0 / 48.5 at base),
  `check-styles-three-seats` TAG aggression 62.6 (needs > 65; 62.1 at base). Base figures are the spec §3 ones, not re-measured. The games AC#7 1,000- and
  10,000-hand runs pass on seed 47; `style-bands` seed 42 matches the `--check-styles` figures above.
