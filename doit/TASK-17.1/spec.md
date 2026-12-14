# Spec: TASK-17.1 — Flop and turn bet ranges keep the balanced bluff share

Status: READY (approved 2026-12-14)
Task: TASK-17.1 · Parent/epic: TASK-17 · Requirements: REQ-113.1, REQ-113.3, REQ-113.4, REQ-113.5, REQ-113.6, REQ-113.8, REQ-114.1, REQ-114.2 · Dream: bot-bluffing

## 1. Summary
Today a flop or turn bet narrows an opponent's range to Strong, Pair and Draw and drops every Air combo
(`KEEP.bet`, `src/advice/ranges.ts:63`), so hints and grades treat every bet as value. This task keeps, on the flop
and turn only, the balanced bluff share: the k Strong/Pair/Draw combos plus a = ⌊k ÷ (P + 1)⌋ Air combos, where P is
the pot in bets before that bet, with Air chosen lowest showdown value first in a fixed order. Bots use the same
`estimateOpponentRanges` (`BOT_ADVICE`, `src/bots/tag.ts:38`), so bot decisions shift too: the golden-spot suite,
every number-pinned test that moves, and the Mixed 6-max `--check-styles` figures are re-checked and recorded.

## 2. Scope
- In scope:
  - `src/advice/ranges.ts`: an optional `potInBets` argument to `narrowRange` (bet only), the Air ordering, and a
    new `potInBetsBefore(view, seat, street)`; `estimateOpponentRanges` passes P for an opponent's flop or turn bet.
  - Docs: `docs/advice/range-model.md` (bet row, rule, worked example), `docs/advice/postflop-rules.md` ("They
    never bluff" note), `docs/advice/golden-spots.md` (new change-log section listing every re-authored spot).
  - Golden data: re-author the 7 postflop spots and the 1 graded example that the change breaks (Q-1, Q-2), each
    with a one-line reason.
  - Re-pin the number-pinned earlier tests the change moves (Q-3, list in §5 "Unlocked files"), never dropping an
    assertion.
  - New tests: `tests/advice/bluff-share.acceptance.test.ts`, `tests/advice/bluff-share.test.ts`.
  - Record the Mixed 6-max `--check-styles` figures (before and after) in `doit/TASK-17.1/build-log.md` and the
    story document.
- Not doing:
  - River bet narrowing (REQ-113.2/TASK-17.2): a river bet keeps today's Strong/Pair/Draw rule, no Air added.
  - Check, call and raise narrowing; `AGGRESSION` order; the "nothing left" and "fully blocked start" safety rules.
  - `callingRange` / `CONTINUE_CLASSES` (how opponents respond to the hero's bet; `src/advice/ranges.ts:588-615`).
  - Grading rules and thresholds (`src/advice/grade.ts`), the golden clear-cut rule (`src/advice/golden.ts:503-530`),
    `VALUE_THRESHOLD_PCT` / `VALUE_RAISE_THRESHOLD_PCT`, style bands, bot style files and any bot bluff rule
    (TASK-16.x).
  - Any UI text, review text, storage format or network change; no new e2e journey.
  - The REQ-114.3 river-call playtest (TASK-16.15); TASK-17.3 timing checks.
- Scope budget: files=25, lines=700   (ranges.ts ≈ 60; docs ≈ 70; postflop-spots.json ≈ 45; graded-examples.json ≈ 6;
  new acceptance test ≈ 230; new unit test ≈ 90; re-pins in 13 existing test files ≈ 4–25 each, ≈ 150; slack for
  slow-test re-pins found by the builder's `npm run test:slow` run)

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | `narrowRange(range, board, action, potInBets?)`: the balanced Air share applies only when `action === 'bet'` and `potInBets` is given; without it a bet keeps today's Strong/Pair/Draw filter. | yes | Today's rule stays callable for "every Air dropped" comparisons (AC#6) and for the river until TASK-17.2; earlier tests that call `narrowRange(…, 'bet')` on fixtures keep their meaning. | A separate `narrowBet` function; making P required for every bet |
| A-2 | P = (sum of `added` over every `view.actions` record before the opponent's `bet` record) ÷ the street's bet size (`stakes.smallBet` on the flop, `stakes.bigBet` on the turn and river). Dead blinds and every side pot count; the bet size is the street's limit size even when the bet itself was a short all-in. | yes | Matches the task note ("pot at street start plus that street's actions") and AC#2 ($8 into $20 = 2.5 big bets); `added` is exactly the chips moved (`src/engine/hand.ts:65`). | Main pot only; the actual bet amount as the unit |
| A-3 | The result keeps input order (a filter of `range`); "identical range" for a reordered input (AC#4) means the same set of combos. | yes | Every caller passes `expandRange` output (ascending), so input order is canonical; sorting would reorder every range and move every seeded equity sample. | Sort the result |
| A-4 | Air order key, ascending: higher card's rank, lower card's rank, higher card's suit, lower card's suit, with suits `c < d < h < s` (`SUIT_CHARS = 'cdhs'`, `src/engine/cards.ts:9`; a card is `rank * 4 + suit`, `:78`). For two cards of the same rank (impossible for Air, which excludes pocket pairs) the order is still total. | yes | REQ-113.3 and v1.1 Q-20 spell out this order; a numeric key makes it total and independent of input order. | — |
| A-5 | `narrowRange` throws `RangeError('Invalid pot in bets "<P>"')` when `potInBets` is given and is not a finite number ≥ 0; `potInBetsBefore` throws `RangeError('Seat <s> made no bet on the <street>')` when there is no such record. | yes | Same RangeError style as the module (`src/advice/ranges.ts:688-689`); neither can happen from `estimateOpponentRanges`. | Clamp silently |
| A-6 | The golden change log is a new section `## Changes from TASK-17.1 (balanced bluff share)` at the end of `docs/advice/golden-spots.md`, with a table `Old id | New id | Reason` (one line per re-authored spot or example), like the TASK-7.32 section (`docs/advice/golden-spots.md:220-235`). | yes | Keeps one place for every golden change; the story document copies the table. | Story document only |
| A-7 | The playtest figures go in `doit/TASK-17.1/build-log.md` and the story document, not in `docs/advice/range-model.md`. | yes | DoD#6 asks for the story document; keeps the doc change to the rule itself. | A range-model.md subsection |

## 3. Current system
- Narrowing: `KEEP` (`src/advice/ranges.ts:61-67`), `classifyCombo` (`:561-575`), `narrowRange` (`:577-585`, filter in
  input order), `estimateOpponentRanges` (`:683-728`): per street it takes the opponent's most aggressive action by
  `AGGRESSION = ['raise', 'bet', 'call', 'check']` (`:631`, `:719-722`), narrows on `view.board.slice(0, size)` and
  skips a street whose narrowing is empty (`:723-724`, "nothing left"). Combos are `HoleCards` `[low, high]` from
  `expandRange` (`:465-468`).
- Observed basis: from `OBSERVED_MIN_HANDS` (30) a scalable line's default is resized (`:703-712`); narrowing runs on
  the resized `start` the same way, so the new rule needs no basis-specific code.
- Import boundary: `tests/advice/range-model.acceptance.test.ts:301-324` (TASK-7.5 AC#7) fails if any `src/advice`
  file imports from `bots`, `table` or `ui`; `ranges.ts` imports only `engine`, `./equity` (type), `./explanations`,
  `./hand-class`, `./preflop`, `./preflop-chart` (type) and JSON (`:1-19`).
- Pot data: `PlayerView.actions` records `{ street, seat, type, amount, added }` (`src/engine/hand.ts:59-67`,
  `src/engine/player-view.ts:103-109`); stakes in `view.stakes` (`smallBet`, `bigBet`).
- Users of the ranges: hints and review via `recommendPostflop(view, { opponentRanges: 'actions' })`
  (`src/advice/postflop.ts:172-184`, `ACTION_RANGE_ADVICE` `src/advice/recommend.ts:66`); bots via `BOT_ADVICE`
  (`src/bots/tag.ts:38,73`); the golden suite via `goldenPostflopAdvice` (`src/advice/golden.ts:488-497`).
- Golden suite: `tests/golden/postflop-spots.json` (120 spots), `tests/golden/graded-examples.json` (9 examples);
  every postflop spot must be clear-cut (other actions a Major error; call/fold margin ≥ 10,
  `src/advice/golden.ts:503-530`); graded examples pin grade, rule id and margin exactly (`:703-722`); the TASK-7.36
  test also pins the gutshot example's hole cards and margin (`tests/golden/graded-lines.acceptance.test.ts:150-200`).
- Spec-time prototype (the rule in §5 applied to a scratch copy of HEAD `630bc01`):
  - Golden postflop spots: no recommended action changes; 7 fold spots stop being clear-cut (call/raise only a Minor
    error): `6max-flop-sb-fold-64s` (margin 5.2), `6max-flop-bb-fold-95o` (6.6), `hu-flop-btn-fold-73s` (8.0),
    `fr-flop-btn-fold-66` (9.8), `6max-turn-utg-fold-a7s` (4.5), `6max-turn-co-fold-22` (7.0),
    `fr-river-utg-fold-jts` (7.6; the river moves because earlier flop/turn bets now leave Air).
  - Graded example `graded-postflop-fold-minor-6max-flop-gutshot`: expected minor call-fold-margin 4.6, gets major
    13.2 (the recommended action stays call; only the equity moved).
  - Other fast tests that fail (pinned numbers, fixture preconditions or comparisons with `narrowRange(…, 'bet')`):
    `tests/advice/postflop-calling-run.test.ts` (TASK-7.39 spot now has Air, so its calling range is smaller),
    `tests/advice/postflop-ranges.test.ts`, `tests/advice/ranges.test.ts`,
    `tests/advice/size-ranges.acceptance.test.ts` (2 tests), `tests/advice/small-table-ranges.acceptance.test.ts`,
    `tests/bots/calling-station.acceptance.test.ts`, `tests/bots/maniac.acceptance.test.ts` (2 tests; worked-example
    indices moved), `tests/playtest/cli.test.ts` (seed-42 first replacement hand), `tests/table/hinted.acceptance.test.ts`
    (the "10 points short" call is now 5.6 short), `tests/table/next-hand.acceptance.test.ts` (stack 62 → 70),
    `tests/ui/review-numbers.acceptance.test.tsx` (3 tests: equity 34.4 → 37.0, 37.1 → 40.2).
  - AC numbers: fixture P = 3 → 7 combos with QhJh; P = 6 → 6; P = 1 → 8; Jc3h picked from {Jh5c, Jd3s, Jc3h};
    exact equity of Ad Qd vs the P = 3 range 34.8% vs 26.1% with every Air dropped.
  - Mixed 6-max `--check-styles`, 100,000 hands, seed 42: passes before and after. TAG aggression 61.2 → 59.1,
    Calling station 19.0 → 18.6, Rock 51.3 → 49.8, Maniac 82.6 unchanged; VPIP/PFR unchanged to 0.1; showdowns
    38,610 → 41,482; user seat 1.17 → 2.10 BB/100. (Builder re-measures; these are expectations, not pins.)
  - `npm run test:slow` (33 files): 4 tests fail, in 3 files.
    - `tests/playtest/check-styles-three-seats.acceptance.test.ts` (TASK-7.46): 3-seat all-TAG aggression 65.2 →
      62.1, so `expect(aggression).toBeGreaterThan(65)` (":38", "this run needs the TASK-7.46 band") no longer holds.
      `--check-styles` still passes. This is a re-pin of a documenting number (Q-3).
    - **Healthy-range breach (Q-4):** all-TAG WTSD goes above the 6-max healthy ceiling of 42
      (`src/stats/healthy-ranges.json`): 6-max 46.9 (`tests/advice/postflop-folding.acceptance.test.ts` AC#2, TASK-7.32),
      3 seats 49.0 and 4 seats 48.5 (`tests/bots/tag-short-handed-playtest.acceptance.test.ts`, TASK-7.37; both 41.7
      before). The bots now credit a bettor with bluffs that no bot makes yet (bot bluffing is TASK-16.x), so they
      call down more. These are real behaviour checks, not pins, and cannot be re-pinned without loosening them.
- Tests: Vitest. `npm test` = `vitest run --coverage` (slow files skip unless `TLH_SLOW_TESTS=1`); `npm run
  test:slow` runs the opt-in list in `package.json:17`; e2e `npm run e2e` (Playwright, Chromium and WebKit).
- Existing code to reuse:
  - `src/advice/ranges.ts` → `classifyCombo`, `KEEP`, `expandRange`, `narrowRange` (extend, don't duplicate).
  - `src/engine/cards.ts` → `parseCards`, `formatCard`, `cardRank`, `cardSuit` for tests and the order key.
  - `src/advice/equity.ts` → `computeEquity` for the AC#6 comparison; `src/advice/postflop.ts` → `recommendPostflop`,
    `toPct`; `src/advice/recommend.ts` → `ACTION_RANGE_ADVICE`.
  - `tests/advice/range-model.acceptance.test.ts:68-100` → copy the `deckWith` / `spotDeck` / `stateAfter` pattern
    (deal positions: seat 3 hole cards at deck 1 and 7, flop 13–15, turn 17) for the view-level tests.
  - `src/advice/golden.ts` → `parsePostflopGoldenSpots`, `checkGradedExample`, `goldenPostflopAdvice` to validate
    re-authored spots and examples (validation already rejects non-clear-cut spots and Major-error hero preflop steps).

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | Compute a as `Math.floor(k / (P + 1) + 1e-9)`. | Exact rational `⌊k·s ÷ (pot + s)⌋` with integer pot and bet size | P stays a plain number (tests pass 2.5, 3, 6, 1); with integer chips the true quotient is either an integer or at least 1/(pot + s) from one, far above 1e-9, so the epsilon only absorbs float error (e.g. 7 / 3.5). | no | n/a |
| D-2 | Apply the rule in `estimateOpponentRanges` only for a flop or turn street whose most aggressive action is `bet`; river streets pass no P. | Apply to the river too | REQ-113.2 gives the river a different rule (Air and Draw), owned by TASK-17.2. | no | n/a |
| D-3 | Fix the 7 non-clear-cut golden spots by re-authoring their hole cards (same id pattern, line, board, street, size, position and action), not by changing the clear-cut rule. | Loosen the clear-cut rule; drop the spots | Keeps the golden clear-cut rule and every spot's line, board, street, size, position and action; only hole cards (and so the id) change, like TASK-7.32. | yes | Q-1 |
| D-4 | Re-author the gutshot graded example so it is again a Minor `call-fold-margin` fold. | Re-pin it as Major 13.2 | Keeps the id, line, board and the claim "a gutshot fold is a Minor error"; new gutshot hole cards bring the margin back under 10 with exact equity; only that pinned row in `graded-lines.acceptance.test.ts` changes. | yes | Q-2 |
| D-5 | Edit the earlier stories' locked tests listed in §5 only to re-pin moved numbers or fixtures, each with a one-line comment; no assertion removed or loosened. | Leave them failing; delete them | Only way to keep `npm test` green without weakening any check; each edit is unlocked under its owner task with reason "TASK-17.1 Q-3 re-pin for balanced bluff share" and listed in the build log and story document. | yes | Q-3 |
| D-6 | Build per REQ-113.7: bots and hints share the new narrowing. The 2 all-TAG WTSD slow tests (`tests/advice/postflop-folding.acceptance.test.ts` AC#2 and `tests/bots/tag-short-handed-playtest.acceptance.test.ts`) are left unedited and are expected to fail in `npm run test:slow` only; their figures are recorded; TASK-16.7 carries the AC to bring all-TAG WTSD back to ≤ 42 at 6-max, 3 and 4 seats. | (b) bots keep today's bet narrowing until TASK-16.x; (c) raise the healthy WTSD ceiling; (d) retune TAG here | Follows REQ-113.7; the healthy range is what the trainer teaches, so it stays; CI (`npm test`) is not affected. | yes | Q-4 |

## 5. Design

### Files to create / modify
- `src/advice/ranges.ts` — `narrowRange` gains `potInBets?`; new exported `potInBetsBefore`; `estimateOpponentRanges`
  passes P on flop/turn bets; doc comments updated (`KEEP.bet` comment says "plus the balanced Air share when P is
  given").
- `tests/advice/bluff-share.acceptance.test.ts` — new: SPEC-01..07, SPEC-09.
- `tests/advice/bluff-share.test.ts` — new: SPEC-08, SPEC-12, SPEC-13.
- `docs/advice/range-model.md` — bet row, rule paragraph and worked-example bullets (SPEC-11).
- `docs/advice/postflop-rules.md` — "They never bluff" sentence (`:176`) amended (SPEC-11).
- `docs/advice/golden-spots.md` — new section (A-6) listing the re-authored spots and example.
- `tests/golden/postflop-spots.json` — the 7 spots re-authored (Q-1).
- `tests/golden/graded-examples.json` — the gutshot example re-authored (Q-2).
- `tests/golden/graded-lines.acceptance.test.ts` — the gutshot row's hole cards and margin (Q-2).
- `tests/advice/ranges.test.ts`, `tests/advice/postflop-ranges.test.ts`, `tests/advice/size-ranges.acceptance.test.ts`,
  `tests/advice/small-table-ranges.acceptance.test.ts`, `tests/advice/postflop-calling-run.test.ts`,
  `tests/bots/calling-station.acceptance.test.ts`, `tests/bots/maniac.acceptance.test.ts`,
  `tests/playtest/cli.test.ts`, `tests/table/hinted.acceptance.test.ts`, `tests/table/next-hand.acceptance.test.ts`,
  `tests/ui/review-numbers.acceptance.test.tsx` — re-pins (Q-3).
- `tests/playtest/check-styles-three-seats.acceptance.test.ts` — re-pin the aggression lower bound and comment (Q-3).
- The two healthy-range slow tests are not edited (Q-4, D-6); see "Expected slow-test failures" below.
- `doit/TASK-17.1/build-log.md` — playtest figures, re-pin list.

### Unlocked files (locked tests this task may edit, and only as stated)
Each edit re-pins a number, index, fixture or expected range that moved because bet ranges now keep Air, with a
one-line comment `// TASK-17.1: <old> before bet ranges kept the balanced bluff share` (or the reason) at the
change. No assertion is removed, loosened (`toBe` → `toBeGreaterThan` etc.) or renamed.
- `tests/advice/size-ranges.acceptance.test.ts`, `tests/advice/small-table-ranges.acceptance.test.ts`: in
  `expectOpponent`, a `'bet'` action compares with `narrowRange(start, view.board, 'bet', potInBetsBefore(view, seat,
  'flop'))`.
- `tests/advice/ranges.test.ts` (`:305`, `:318`), `tests/advice/postflop-ranges.test.ts` (`:166`, `:197`): the same
  P-aware expectation for flop/turn bets; the river-view expectations use the P-aware flop narrowing.
- `tests/advice/postflop-calling-run.test.ts`: re-point the "identical calling-range run" precondition to a spot
  whose opponent range has no Air (e.g. an opponent who called or raised the flop), keeping every assertion.
- `tests/bots/calling-station.acceptance.test.ts`, `tests/bots/maniac.acceptance.test.ts`: re-pin worked-example
  indices, codes, seeds and cards to the views now collected, extending the existing history comments.
- `tests/playtest/cli.test.ts`: the seed-42 first-replacement hand and its comment.
- `tests/table/hinted.acceptance.test.ts`: the "call 10 points short" scenario re-pinned to a deck/moves where the
  call is still ≥ 10 points short (the test's claim stays).
- `tests/table/next-hand.acceptance.test.ts`: stack 62 → the new value, extending the history comment.
- `tests/ui/review-numbers.acceptance.test.tsx`: equity strings re-pinned to the new values.
- `tests/golden/graded-lines.acceptance.test.ts`: only the gutshot row (hole cards, margin).
- `tests/playtest/check-styles-three-seats.acceptance.test.ts`: `toBeGreaterThan(65)` becomes a bound under the
  new measured value (spec-time 62.1) with the comment updated to say the run now sits inside the old band too; the
  exit code, `Style check: passed`, band text and `<= 66` assertions stay.
- Not unlocked: `tests/advice/postflop-folding.acceptance.test.ts` and
  `tests/bots/tag-short-handed-playtest.acceptance.test.ts` (healthy-range checks; Q-4).
Every edit is listed in `doit/TASK-17.1/build-log.md` and the story document for user review, and each locked file
is unlocked under its owner task with reason "TASK-17.1 Q-3 re-pin for balanced bluff share".

### Expected slow-test failures (Q-4, D-6) — builder, reviewer and judge treat these as expected
- Exactly 2 tests may fail, and only in the opt-in slow group (`npm run test:slow`, `TLH_SLOW_TESTS=1`):
  - `tests/advice/postflop-folding.acceptance.test.ts` AC#2 (TASK-7.32): all-TAG 6-max WTSD ≤ 42 (spec-time 46.9).
  - `tests/bots/tag-short-handed-playtest.acceptance.test.ts` (TASK-7.37): all-TAG WTSD ≤ 42 at 3 and 4 seats
    (spec-time 49.0 and 48.5).
- Neither file may be edited. Their measured figures are recorded in `doit/TASK-17.1/build-log.md` and the story
  document. TASK-16.7 now carries an AC to bring all-TAG WTSD back to ≤ 42 at 6-max, 3 and 4 seats, which restores them.
- Every other test must pass: all of `npm test` (CI), all of `npm run e2e`, and every other test in
  `npm run test:slow` (including the re-pinned `check-styles-three-seats` test). Any other failure is a defect.

### Components, interfaces and data
- `narrowRange(range: readonly HoleCards[], board: readonly Card[], action: NarrowingAction, potInBets?: number):
  HoleCards[]`
  - `potInBets` given: if not `Number.isFinite(potInBets) && potInBets >= 0` → `RangeError('Invalid pot in bets
    "<String(potInBets)>"')` (A-5), for any action.
  - `action !== 'bet'` or `potInBets === undefined`: unchanged (`KEEP[action]` filter, input order).
  - `action === 'bet'` with `potInBets`: classify each combo once on `board`; `k` = count of Strong/Pair/Draw;
    `a = Math.floor(k / (potInBets + 1) + 1e-9)` (D-1); the chosen Air set = the first `a` Air combos by the A-4 key
    (all Air when fewer than `a`); return `range` filtered to Strong/Pair/Draw ∪ chosen Air, input order.
- `export function potInBetsBefore(view: PlayerView, seat: SeatNumber, street: 'flop' | 'turn' | 'river'): number` —
  finds the first record with `street`, `seat` and `type === 'bet'`; returns (sum of `added` of all earlier records in
  `view.actions`) ÷ (`street === 'flop' ? view.stakes.smallBet : view.stakes.bigBet`). Throws `RangeError('Seat
  <seat> made no bet on the <street>')` if none (A-5). Pure; reads only `view`.
- `estimateOpponentRanges`: inside the street loop, when `action === 'bet'` and `street !== 'river'`, call
  `narrowRange(combos, view.board.slice(0, size), 'bet', potInBetsBefore(view, seat, street))`; otherwise as today.
  The "nothing left" rule is unchanged (k = 0 gives a = 0 and an empty result, so the street is skipped as today).
- No new types, no change to `OpponentRange`, `KEEP`, `CONTINUE_CLASSES` or any options object.

### Rules and algorithms
- Air order key (A-4) for combo `[x, y]`: `hi = max(x, y)`, `lo = min(x, y)`;
  `key = ((rank(hi) * 13 + rank(lo)) * 4 + suit(hi)) * 4 + suit(lo)`, ascending; `rank = card >> 2`, `suit = card & 3`.
- Worked example (AC#1), range {KhKd, 8h7h, AhKh, 9h9d, 6h5h, Th9h, QhJh, Ac2c}, flop Ks 8d 7c: Strong KhKd 8h7h,
  Pair AhKh 9h9d, Draw 6h5h Th9h → k = 6; Air QhJh (Q-high), Ac2c (A-high), order QhJh < Ac2c.
  - P = 3: a = ⌊6 ÷ 4⌋ = 1 → the 6 plus QhJh (7). Air share 1/7 ≈ 1 ÷ (P + 2) = 1/5 rounded down by the floor.
  - P = 6: a = ⌊6 ÷ 7⌋ = 0 → the 6.
  - P = 1: a = ⌊6 ÷ 2⌋ = 3, only 2 Air → the 6 plus QhJh and Ac2c (8).
- AC#2: turn, opponent bets $8 (big bet) into $20 → P = 2.5; k = 7 → a = ⌊7 ÷ 3.5⌋ = 2 (rounding P to 3 would give
  ⌊7 ÷ 4⌋ = 1).
- AC#4: Air {Jh5c, Jd3s, Jc3h}: high card J for all; second card 3 < 5 leaves Jd3s, Jc3h; jack suit c < d → Jc3h.
- P from a view (A-2), $4/$8, 6 seats, button 1: UTG (4) calls 4, HJ/CO/BTN fold, SB (2) calls 2, BB (3) checks, flop
  SB bets 4 → records before the bet add 2 + 4 + 4 + 2 = 12 → P = 12 ÷ 4 = 3.

### Error handling and configuration
- Two new `RangeError`s (A-5), unit-tested. No configuration, no options, no stored data.

## 6. Behaviour specification

### SPEC-01: A flop bet keeps the 6 value combos plus ⌊k ÷ (P + 1)⌋ Air, lowest first
- Verifies: AC#1, DoD#2
- Behaviour: Given the fixture range {KhKd, 8h7h, AhKh, 9h9d, 6h5h, Th9h, QhJh, Ac2c} and flop Ks 8d 7c, When
  `narrowRange(range, flop, 'bet', 3)` runs, Then the result is exactly {KhKd, 8h7h, AhKh, 9h9d, 6h5h, Th9h, QhJh}
  (7 combos, input order); and with `potInBets` 6 it is exactly the 6 Strong/Pair/Draw combos.
- Verification: acceptance `tests/advice/bluff-share.acceptance.test.ts::AC#1 a flop bet with P = 3 keeps QhJh and with P = 6 keeps no Air`

### SPEC-02: A fractional P is used unrounded on the turn
- Verifies: AC#2, DoD#2
- Behaviour: Given a $4/$8 turn view built by the engine where the opponent bet $8 with $20 in the pot before the
  bet, When `potInBetsBefore(view, seat, 'turn')` runs, Then it returns 2.5; and Given a turn board and a range with
  7 Strong/Pair/Draw and 4 Air combos (the test asserts these classes with `classifyCombo`), When `narrowRange(range,
  turn, 'bet', 2.5)` runs, Then it keeps the 7 plus the 2 Air combos with the lowest A-4 key (9 combos), and with
  `potInBets` 3 it would keep only 1 Air combo (8 combos), showing the rounding difference.
- Verification: acceptance `tests/advice/bluff-share.acceptance.test.ts::AC#2 a turn bet of $8 into $20 uses P = 2.5 unrounded and keeps 2 Air`

### SPEC-03: Too few Air combos: all are kept and nothing else is added
- Verifies: AC#3, DoD#2
- Behaviour: Given the fixture range on Ks 8d 7c, When `narrowRange(range, flop, 'bet', 1)` runs (a = 3, 2 Air in
  range), Then the result is all 8 fixture combos, and no combo outside the input is ever returned.
- Verification: acceptance `tests/advice/bluff-share.acceptance.test.ts::AC#3 with fewer Air combos than the share all Air is kept and nothing is added`

### SPEC-04: Air is chosen by high card, second card, then suit, independent of input order
- Verifies: AC#4, DoD#2
- Behaviour: Given the Strong/Pair combos {KhKd, 8h7h, AhKh, 9h9d} plus Air {Jh5c, Jd3s, Jc3h} on Ks 8d 7c, When
  narrowed for a bet with P = 3 (a = ⌊4 ÷ 4⌋ = 1), Then the only Air kept is Jc3h; the same call twice gives equal
  arrays; and the same range reversed (and each combo given as `[high, low]`) gives the same set of combos (A-3).
- Verification: acceptance `tests/advice/bluff-share.acceptance.test.ts::AC#4 the bluff combo is Jc3h and the result does not depend on input order`

### SPEC-05: Check, call and raise narrowing are exactly today's
- Verifies: AC#5, DoD#2
- Behaviour: Given the fixture range on Ks 8d 7c, When narrowed for check, call and raise, with and without
  `potInBets` 3, Then check gives {AhKh, 9h9d, 6h5h, Th9h, QhJh, Ac2c}, call {AhKh, 9h9d, 6h5h, Th9h}, raise
  {KhKd, 8h7h, 6h5h, Th9h}, and the with-P and without-P results are equal; and `narrowRange(range, flop, 'bet')`
  without P still gives the 6 Strong/Pair/Draw combos.
- Verification: acceptance `tests/advice/bluff-share.acceptance.test.ts::AC#5 check, call and raise keep today's classes and add no Air`

### SPEC-06: The hint's range includes the bluff share and its equity rises
- Verifies: AC#6, DoD#2
- Behaviour: (a) Given hero Ad Qd on Ks 8d 7c and the fixture range narrowed for a P = 3 bet, When
  `computeEquity({ hero, board, opponents: [narrowed] })` runs, Then the range contains QhJh and the hero equity is
  strictly greater than with `narrowRange(fixture, flop, 'bet')` (spec-time: 34.8% vs 26.1%, both exact). (b) Given
  the engine-built $4/$8 6-max view of §5 (hero BB seat 3 with Ad Qd, flop Ks 8d 7c, SB seat 2 limped and bets with
  P = 3), When `recommendPostflop(view, ACTION_RANGE_ADVICE)` runs, Then the SB's range in
  `estimateOpponentRanges(view)` holds at least one Air combo on the flop, equals `narrowRange(start, flop, 'bet', 3)`,
  and the hint's `equityPct` is strictly greater than `toPct` of `computeEquity` over the same opponents with the SB's
  range narrowed by today's rule (spec-time: 22.9 vs 20.0).
- Verification: acceptance `tests/advice/bluff-share.acceptance.test.ts::AC#6 the hint against a flop bet counts the bluff share and Ad Qd gains equity`

### SPEC-07: The observed basis uses the same rule; the module never reads bot data
- Verifies: AC#7, DoD#2, DoD#8
- Behaviour: Given the §5 view and `observed = [{ seat: 2, hands: 40, vpip: 40, pfr: 10 }]`, When
  `estimateOpponentRanges(view, observed)` runs, Then the SB's basis is `based on 40 hands of this opponent`, its
  `start` differs from the typical-basis start (resized), and its `combos` equal `narrowRange(start, flop, 'bet', 3)`
  and contain at least one Air combo; and the import specifiers of `src/advice/ranges.ts` contain none of `bots`,
  `table`, `ui`, `stats`, `style`, and `narrowRange`/`potInBetsBefore` take no style argument (the file has no
  `fetch`, `localStorage` or `indexedDB` reference).
- Verification: acceptance `tests/advice/bluff-share.acceptance.test.ts::AC#7 observed opponents get the same Air share and ranges.ts imports no bot or style code`

### SPEC-08: Invalid P and a missing bet are rejected
- Verifies: DoD#2
- Behaviour: Given the fixture, When `narrowRange` gets `potInBets` −1, `NaN` or `Infinity`, Then it throws
  `RangeError` `Invalid pot in bets "-1"` (resp. `"NaN"`, `"Infinity"`); `potInBets` 0 is valid (a = k). When
  `potInBetsBefore(view, 2, 'turn')` is called on a view where seat 2 did not bet the turn, Then it throws
  `Seat 2 made no bet on the turn`.
- Verification: unit `tests/advice/bluff-share.test.ts::rejects an invalid pot in bets and a missing bet`

### SPEC-09: Golden suite passes and every re-authored spot is listed with a reason
- Verifies: AC#8, DoD#3
- Behaviour: Given the change, When the golden suite runs, Then all postflop spots, preflop spots and graded
  examples pass (clear-cut rule included); and `docs/advice/golden-spots.md` has the section `## Changes from
  TASK-17.1 (balanced bluff share)` whose table names every old id that no longer appears in
  `tests/golden/postflop-spots.json` / `graded-examples.json` and its replacement, each with a non-empty one-line
  reason, and says how many recommended actions changed (spec-time: none). The test reads the section, checks every
  listed new id exists, every listed old id is gone (or, for a re-authored example that keeps its id, that the row
  says so), and that the postflop file still has 120 spots with 45 flop, 40 turn, 35 river.
- Verification: acceptance `tests/advice/bluff-share.acceptance.test.ts::AC#8 the golden change log lists every re-authored spot with a reason`

### SPEC-10: Grading rules unchanged; graded examples pass
- Verifies: AC#9, DoD#3
- Behaviour: Given the change, When `tests/golden` runs, Then every graded example matches grade, rule id and margin;
  `src/advice/grade.ts` and the clear-cut rule in `src/advice/golden.ts` are byte-identical to the base; the only
  graded example whose data changed is the re-authored gutshot example (Q-2), listed in the SPEC-09 section.
- Verification: command `npx vitest run tests/golden && git diff --exit-code 630bc01 -- src/advice/grade.ts src/advice/golden.ts`

### SPEC-11: Docs describe the balanced bluff share
- Verifies: DoD#1, DoD#10
- Behaviour: Given the docs, Then `docs/advice/range-model.md`'s narrowing table bet row reads `| bet (flop, turn) |
  Strong, Pair, Draw, plus ⌊k ÷ (P + 1)⌋ Air |` (river row `| bet (river) | Strong, Pair, Draw |` until TASK-17.2), a
  paragraph defines k, P (pot before the bet in that street's bets, fractional, not rounded), the Air order (high
  card, second card, suits c < d < h < s) and the too-few-Air case; the worked example's bet bullet says "If the
  opponent bets the flop with P = 3, a = ⌊6 ÷ 4⌋ = 1 Air combination stays, the lowest: QhJh (queen high before ace
  high); 7 combinations remain. With P = 6 no Air stays." And `docs/advice/postflop-rules.md` replaces "They never
  bluff: a bet or raise is recommended only for value." with a sentence that keeps "recommended only for value" for
  the hero's own bets and says opponents' bet ranges include the balanced bluff share (link to range-model.md). The
  story document (Backlog doc) records the rule, the golden change table, the unlocked-test list and the playtest
  figures.
- Verification: command `grep -n "⌊k ÷ (P + 1)⌋" docs/advice/range-model.md && grep -n "QhJh (queen high before ace high)" docs/advice/range-model.md && grep -n "balanced bluff share" docs/advice/postflop-rules.md && ! grep -n "They never bluff" docs/advice/postflop-rules.md`

### SPEC-12: River bets and the nothing-left rule are unchanged
- Verifies: DoD#2
- Behaviour: Given an engine-built river view where the opponent bet only the river, When `estimateOpponentRanges`
  runs, Then that street's narrowing equals `narrowRange(prev, board, 'bet')` (no Air); and Given a range whose flop
  Strong/Pair/Draw count is 0 (all Air) and a flop bet, When narrowed, Then `estimateOpponentRanges` keeps the range
  from before the flop (a = 0, empty result skipped).
- Verification: unit `tests/advice/bluff-share.test.ts::river bets keep today's rule and an all-Air range is kept by the nothing-left rule`

### SPEC-13: P counts every chip before the bet
- Verifies: DoD#2
- Behaviour: Given the §5 flop view (SB bets after UTG limp, SB complete, BB check), When `potInBetsBefore(view, 2,
  'flop')` runs, Then it returns 3; and Given a flop with a bet, a raise and a call followed by a turn bet by the
  original raiser, Then the turn P equals (all `added` before the turn bet) ÷ 8.
- Verification: unit `tests/advice/bluff-share.test.ts::pot in bets sums every chip added before the bet`

### SPEC-14: Full gates, coverage and CI stay green; slow work stays opt-in
- Verifies: DoD#3, DoD#4, DoD#5, DoD#9
- Behaviour: Given the change, When lint, typecheck, `npm test` (with coverage thresholds from `vitest.config`) and
  `npm run e2e` run, Then all pass with zero errors; no new file is added to `npm test` that runs 100,000 hands or a
  timing bound; `package.json` scripts are unchanged; the CI run on the branch is green.
- Verification: command `npm run lint && npm run typecheck && npm test && npm run e2e && git diff --exit-code 630bc01 -- package.json`

### SPEC-15: Mixed 6-max --check-styles is run and its figures recorded
- Verifies: DoD#6
- Behaviour: Given base `630bc01` and the change, When `npm run -s playtest -- --hands 100000 --seed 42 --size 6
  --lineup mixed --check-styles` runs on each, Then the change exits 0 with `Style check: passed`, and the build log
  and story document record, for both runs, each style's VPIP / PFR / aggression line, `Ended at showdown`, and the
  user seat's BB/100 (spec-time expectation in §3). `npm run test:slow` is run once; the only failures allowed are
  the 2 Q-4 all-TAG WTSD checks listed in §5 "Expected slow-test failures" (unedited), each recorded with its
  figure; every other slow test passes.
- Verification: command `npm run -s playtest -- --hands 100000 --seed 42 --size 6 --lineup mixed --check-styles | grep -E "^Style|Style check: passed"`

### SPEC-16: No review text, network or stored-format change
- Verifies: DoD#7, DoD#8
- Behaviour: Given the change, Then no file under `src/ui`, `src/table`, `src/storage`, `e2e` or `public` changes,
  so DoD#7 (Playwright/axe for new review text) is N/A; `src/advice/ranges.ts` gains no I/O.
- Verification: command `git diff --exit-code --stat 630bc01 -- src/ui src/table src/storage src/engine src/bots e2e public`

## 7. Edge cases
- k = 0 (all Air, bet): a = 0, result empty → "nothing left" keeps the previous range (SPEC-12).
- Fewer Air than a: all Air kept, nothing else added (SPEC-03).
- P = 0: impossible from a view (blinds are always in), valid input giving a = k (SPEC-08).
- Fractional P (2.5, 3.5 …): used unrounded (SPEC-02); float error absorbed by D-1.
- Bet then call/fold on the same street (bet, raised, called): most aggressive is still `bet`, P from the bet record
  (SPEC-13). Bet then re-raise: `raise` rule, unchanged (existing TASK-7.5 tests).
- Short all-in bet: P still uses the street's bet size (A-2).
- Combos given as `[high, low]` or in another order (SPEC-04).
- Observed basis and resized starts (SPEC-07); fully blocked starts reuse the same narrowing.
- River bet: unchanged (SPEC-12, D-2).
- Concurrency, persistence, permissions: N/A — pure function on a view.

## 8. Security considerations
N/A: no new input surface, network request, storage, secret or dependency. The only new inputs are a number and a
view already trusted by the advice engine; invalid numbers raise `RangeError` (SPEC-08). Air choice is a fixed
order, no randomness.

## 9. Non-functional
- Speed: one extra pass over each bet-narrowed range (classification already done once; a sort of ≤ 1,326 keys).
  Spec-time 100,000-hand Mixed 6-max run took about the same wall time as the base. TASK-17.3 owns the 1-second
  hint bound; no timing test is added here.
- Determinism: identical views give identical ranges (SPEC-04), so seeded playtests and replays stay reproducible.

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run -s playtest -- --hands 100000 --seed 42 --size 6 --lineup mixed --check-styles`
- New tests:
  - `tests/advice/bluff-share.acceptance.test.ts` → SPEC-01..07, SPEC-09
  - `tests/advice/bluff-share.test.ts` → SPEC-08, SPEC-12, SPEC-13
  - Re-pinned (not new): the §5 "Unlocked files" list.
- End-to-end scenario for the Judge:
  1. `npx vitest run tests/advice/bluff-share.acceptance.test.ts tests/advice/bluff-share.test.ts tests/golden`.
  2. Read `docs/advice/range-model.md` "Narrowing after the flop" and the TASK-17.1 section of
     `docs/advice/golden-spots.md`; check each re-authored spot keeps street, size, position, action, line and board.
  3. Run the Mixed 6-max `--check-styles` command on base and change; compare with the recorded figures.
  4. `npm run dev`, play a hand, call preflop, face a flop bet and open the hint: the equity reflects the wider range
     (no text change expected).

## 11. Open questions
None. Q-1..Q-4 answered in `doit/TASK-17.1/qa.md` (all recommended options) and folded into D-3..D-6, §5 and SPEC-15.

## 12. Clarifications log
See `doit/TASK-17.1/qa.md`.
- Q-1 → D-3: re-author the 7 non-clear-cut fold spots (new hole cards only), listed with reasons (SPEC-09).
- Q-2 → D-4: re-author the gutshot graded example as a Minor fold under 10 points; update that one pinned row.
- Q-3 → D-5: re-pins only in the §5 unlocked files, one-line comment each, nothing removed or loosened.
- Q-4 → D-6: build per REQ-113.7; 2 all-TAG WTSD slow tests expected to fail (unedited); TASK-16.7 restores them.
