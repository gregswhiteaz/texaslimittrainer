# Spec: TASK-18.2 — Bluff labels for Air bluffs and flop/turn semi-bluffs, naming the latest street

Status: READY (approved 2026-12-15)
Task: TASK-18.2 · Parent/epic: TASK-18 · Requirements: REQ-115 (.2, .3, .4, .7; .1/.5/.6 kept from TASK-18.1) · Dream: bot-bluffing

## 1. Summary
TASK-18.1 labels only a shown bot's missed-draw river bet. This task widens the pure `bluffLabels(hand)` in
`src/table/review.ts` so that, for each shown bot, it looks at the flop (3-card board), turn (4) and river (5) on
which the bot bet or raised, keeps the streets where its hand was Air or Draw on that street's board, and names the
latest one: "Ben bluffed the flop with queen high.", "Ben semi-bluffed the turn with a flush draw.", or the
TASK-18.1 river missed-draw text. Placement, markup, ordering and the rules for who can be labelled are unchanged.

## 2. Scope
- In scope:
  - `src/advice/ranges.ts`: new exported `DrawKind`, `BluffHand` and `bluffHand(hole, board)`; `missedDrawKind`
    re-expressed through it with identical results (`MissedDraw` kept as an alias of `DrawKind`).
  - `src/table/review.ts`: `bluffLabels` walks flop, turn, river and builds the three text forms (§5).
  - Test scene `REVIEW_BEN_AIR_FLOP` in `tests/support/table-scenarios.ts`; scene `'review-air-bluff'` in
    `e2e/support/table-scenes.tsx` (`SCENES` and `REVIEW_SCENES`) and the `TableScene` union in
    `e2e/support/table-harness-bundle.ts`.
  - Tests: new `tests/table/bluff-streets.acceptance.test.ts`, new `tests/ui/review-air-bluff.acceptance.test.tsx`,
    unit additions in `tests/advice/ranges.test.ts`, one additive test in the locked `e2e/a11y-sweep.spec.ts` (Q-3).
  - `docs/ui/review.md`: the "Bluff labels" section covers every text with an example; title lists TASK-18.2.
- Not doing:
  - Any change to `ReviewPanel.tsx`, `Table.tsx`, `styles.css` (markup, placement, seat order and style are
    TASK-18.1's and stay as they are).
  - Bluff-catching tips (REQ-116) — TASK-18.3/18.4.
  - Any change to bots, bot styles, the playtest harness, `BetRecord`, hand record or stored data (`src/bots/**`,
    `src/playtest/**`, `src/storage/**`, `src/table/hand-record.ts`, `src/table/session.ts`), `package.json`, CI.
  - Labels outside the Hand Review panel; labels for the user; check-raise as its own concept (a raise is a raise).
  - Editing or loosening any assertion in a locked test. No re-pin is needed (prototype, §3). The only locked-file
    edit is the additive sweep test of Q-3.
  - A new e2e spec file or a new e2e journey; new slow tests.
- Scope budget: files=10, lines=420   (ranges.ts ≈ 25; review.ts ≈ 25; table-scenarios ≈ 10; table-scenes ≈ 3;
  harness-bundle 1; a11y-sweep.spec ≈ 10; bluff-streets test ≈ 190; review-air-bluff ui test ≈ 70; ranges.test ≈ 40;
  docs ≈ 35)

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | A street counts for a seat when `hand.actions` has a record with that `street` (`'flop'`, `'turn'` or `'river'`), that `seat` and `type` `'bet'` or `'raise'` — the TASK-18.1 A-4 rule extended to every postflop street. Preflop records never count (REQ-115 "preflop raises have no board"). | yes | Public actions are the only allowed source (REQ-115.1); same reading as the merged river rule (`src/table/review.ts:310-312`). | Count a call of a raise; count only the first aggressive action. |
| A-2 | A flop or turn semi-bluff label describes the draw as it stood on that street, even when it completed later (e.g. the bot bets the flop with a flush draw, checks the turn, makes the flush and value-bets the river → "Ben semi-bluffed the flop with a flush draw."). | yes | REQ-115.2 names the latest street with an Air/Draw bet; the river value bet is Strong and does not count. | Drop the label when the draw later completed. |
| A-3 | Rank words come from the existing `RANK_NAMES[RANK_CHARS.charAt(rank)].one` (`src/advice/explanations.ts:235-249`, `src/engine/cards.ts:8`), which hold exactly the task's list (two … ace, lower case). | yes | Reuse; matches the task Notes word for word. | A new local table. |
| A-4 | The e2e/component scene is `REVIEW_BEN_AIR_FLOP` (§5): Ben (seat 2) Q♣ 8♦ bets the flop on K♥ 7♥ 2♣, calls the turn, checks the river; user A♥ K♠ wins. Verified at spec time on a prototype: `bluffLabels` → `[{ seat: 2, text: 'Ben bluffed the flop with queen high.' }]`, Ben's hand name "King high". | yes | Reuses the `REVIEW_BEN_BLUFFS` board and move pattern (`tests/support/table-scenarios.ts:677-693`), so every move is known legal. | Any deck where Ben bets the flop with Air. |
| A-5 | The docs section keeps its heading text "Bluff labels" with "(TASK-18.1, TASK-18.2)" and drops the sentence "Air bluffs and flop/turn semi-bluffs are not labelled yet (TASK-18.2)." | yes | That sentence becomes false. | A separate section for TASK-18.2. |

## 3. Current system
- `bluffLabels` (`src/table/review.ts:296-322`): for each `hand.shown?.shown` entry, skips `hand.userSeat`, requires a
  river `bet`/`raise` (`:310-312`), takes `missedDrawKind(holeCards, hand.board)` and builds
  `` `${name} bluffed the river with a missed ${kind}.` ``; unknown seat → `RangeError('Seat <n> is not at the
  table')`; sorted by seat. Input type is `Pick<CompletedHand, 'userSeat' | 'board' | 'actions' | 'shown'> & { seats }`
  (TASK-18.1 D-1) — kept.
- `ActionRecord` (`src/engine/hand.ts:59-67`): `street` (`preflop|flop|turn|river`), `seat`, `type`
  (`small-blind|big-blind|fold|check|call|bet|raise`).
- Range model (`src/advice/ranges.ts`): `classifyCombo` (`:562-576`) returns Strong / Pair / Draw / Air on a 3/4/5-card
  board; private `hasFlushDraw` (`:491-494`), `openEnderStart`/`hasOpenEnder` (`:502-521`), `hasStraight`
  (`:524-533`). `missedDrawKind` (`:578-596`) applies the TASK-18.1 Q-1 rule (no label when the seven cards make a
  straight or a flush).
- Draw is monotone across streets (codebase fact that drives Q-2): a four-flush with a hole card stays a four-flush as
  cards are added (`hasFlushDraw` only counts); a four-card run with a hole-only rank stays unless the board pairs that
  rank, which makes the hand Pair (`classifyCombo` checks Pair first, `:567-573`). So a hand that is Draw on the flop
  is Draw, Pair or Strong on the turn and river — never Air.
- On a 3- or 4-card board a straight or flush must use a hole card, so `classifyCombo` returns Strong for it; the
  "seven cards make a straight or flush" case for an Air/Draw hand can only happen on the river (board-made).
- Panel and placement: `src/ui/table/ReviewPanel.tsx:79-83` renders each label as
  `<p class="review-bluff" data-review-bluff={seat}>` — unchanged by this task.
- Scenes: `userTableAfter(fixed, moves)` (`tests/support/table-scenarios.ts:399-418`; button 6, seat s gets deck
  indexes s−1 and s+5; flop 13-15, turn 17, river 19). Table scenes `SCENES` / `REVIEW_SCENES` in
  `e2e/support/table-scenes.tsx:63-91, 201-207`; `TableScene` union in `e2e/support/table-harness-bundle.ts:440-500`.
- Accessibility sweep: `e2e/a11y-sweep.spec.ts:330-337` holds TASK-18.1's `'Hand Review with a bluff label'` test
  (`openTableScene(page, scenes, 'review-bluff')`, exact text visible, `checkState(page, 'table:review-bluff-label',
  'real')`). Locked, owner TASK-13.11; CI guard `tests/ci/a11y-sweep.acceptance.test.ts` forbids skip/only/slow flags.
- Locked tests touching this area (owner): `tests/table/bluff-labels.acceptance.test.ts` (TASK-18.1),
  `tests/ui/review-bluff.acceptance.test.tsx` (TASK-18.1), `e2e/review-bluff.spec.ts` (TASK-18.1),
  `e2e/a11y-sweep.spec.ts` (TASK-13.11), `tests/ui/review-shown.acceptance.test.tsx` (TASK-9.5),
  `e2e/review*.spec.ts` (TASK-9.x), `e2e/showdown-shown.spec.ts` (TASK-1.15).
- Prototype (spec time, throwaway worktree at HEAD `30d8da13`, removed): §5 design applied. Results:
  `npx vitest run tests/table tests/ui tests/advice tests/engine` — 342 files, 1140 tests passed;
  `npx playwright test e2e/review*.spec.ts e2e/auto-open-review.spec.ts e2e/lone-fold-review.spec.ts
  e2e/a11y-sweep.spec.ts e2e/showdown-shown.spec.ts e2e/players-choice.spec.ts` — 76 passed, 4 skipped (Chromium +
  WebKit). Among exported finished scenes only the storyboard `SHOWDOWN` gains a label ("Ben bluffed the flop with
  three high." — Ben 2♦ 3♠ bets the flop on K♠ 9♦ 4♣) and no test pins its absence. Every TASK-18.1 test still passes
  (their Ben hands never bet the flop or turn). **Re-pins of locked tests: none.** All §6 example values below were
  produced by that prototype.
- Tests run: `npm test` (vitest + coverage), `npm run e2e` (Playwright, Chromium + WebKit), `npm run test:slow`
  (opt-in). Run them strictly one at a time.
- Existing code to reuse (path → what to reuse instead of writing new):
  - `src/advice/ranges.ts` → `classifyCombo`, `hasFlushDraw`, `hasOpenEnder`, `hasStraight`, `cardSuit`; move the
    body of `missedDrawKind` into `bluffHand` rather than duplicating it.
  - `src/advice/explanations.ts` → `RANK_NAMES`; `src/engine/cards.ts` → `RANK_CHARS`, `cardRank`.
  - `src/table/review.ts` → the existing `bluffLabels` loop, seat lookup and error message.
  - `tests/table/bluff-labels.acceptance.test.ts` / `tests/ui/review-bluff.acceptance.test.tsx` → their `done`,
    `hole`, `openReview`, `text`, `panelOf` helper patterns (copy, do not import from a locked test).
  - `tests/support/table-scenarios.ts` → `userTableAfter`, `BEN_BLUFF_DECK`'s board.
  - `e2e/support/table-harness-bundle.ts` → `buildTableScenes`, `openTableScene`; `e2e/support/a11y-sweep.ts` →
    `checkState`.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | One exported `bluffHand(hole, board)` in `src/advice/ranges.ts` gives Air or Draw-with-kind (or null) on a 3/4/5-card board; `missedDrawKind` becomes `board.length === 5 && bluffHand(...)?.class === 'draw' ? draw : null`. | Export `hasFlushDraw`/`hasOpenEnder`; a second draw classifier in review.ts. | One definition of Air/Draw (the range model's, REQ-115.1); TASK-18.1's `missedDrawKind` results unchanged. | no | n/a |
| D-2 | Per-street board = `hand.board.slice(0, 3 | 4 | 5)`; streets walked flop → turn → river; the last qualifying street's text wins, so each bot gets at most one label. | Track the "most bluffy" street; one label per street. | REQ-115.2 (latest street), REQ-115 statement (one label per bot). | no | n/a |
| D-3 | On any street, an Air or Draw hand whose seven (or six/five) cards make a straight or a flush does not count as a bluff street; the label then falls back to the latest earlier qualifying street, or none. | Label Air board-made river bets ("bluffed the river with ace high" while holding the board's straight); block the earlier street too. | Q-1 answer: extend TASK-18.1 Q-1 to every class — a board-made straight or flush is never a bluff street; fall back to the latest earlier bluff street, else no label. | yes | user (Q-1) |
| D-4 | AC#6 is verified with two hands that keep its point (one line, the river named): a flop flush-draw semi-bluff followed by a river bet with the same missed draw, and a flop Air bet followed by a river Air bet. | Leave AC#6 literally (cannot be built, §3 monotonicity). | Q-2 answer: AC#6's literal premise cannot occur; it is verified by these two hands. The Backlog AC text is not reworded (interpretation recorded in the task notes); AC numbering unchanged. | yes | user (Q-2) |
| D-5 | The new label texts reach Playwright and axe through one additive test in the locked `e2e/a11y-sweep.spec.ts` (owner TASK-13.11) on a new `'review-air-bluff'` scene. | Additive test in locked `e2e/review-bluff.spec.ts` (owner TASK-18.1); no e2e change. | Q-3 answer: one additive sweep test, no new e2e file or journey; the file is already unlocked under TASK-13.11. | yes | user (Q-3) |

## 5. Design

### Files to create / modify
- `src/advice/ranges.ts` — add `DrawKind`, `BluffHand`, `bluffHand`; `MissedDraw = DrawKind`; `missedDrawKind` via `bluffHand`.
- `src/table/review.ts` — `bluffLabels` walks flop/turn/river (D-2) and builds the texts.
- `tests/support/table-scenarios.ts` — `REVIEW_BEN_AIR_FLOP`.
- `e2e/support/table-scenes.tsx` — scene `'review-air-bluff': REVIEW_BEN_AIR_FLOP`, added to `REVIEW_SCENES`.
- `e2e/support/table-harness-bundle.ts` — `| 'review-air-bluff'` in `TableScene`.
- `tests/table/bluff-streets.acceptance.test.ts` — new (SPEC-01..09).
- `tests/ui/review-air-bluff.acceptance.test.tsx` — new (SPEC-11).
- `tests/advice/ranges.test.ts` — `bluffHand` unit cases (SPEC-10).
- `e2e/a11y-sweep.spec.ts` — locked (owner TASK-13.11); one additive test (SPEC-12, Q-3).
- `docs/ui/review.md` — "Bluff labels" section extended (SPEC-13, A-5).

### Components, interfaces and data
- `src/advice/ranges.ts` (pure):
  - `export type DrawKind = 'flush draw' | 'straight draw' | 'flush and straight draw';`
    `export type MissedDraw = DrawKind;`
  - `export type BluffHand = { readonly class: 'air' } | { readonly class: 'draw'; readonly draw: DrawKind };`
  - `export function bluffHand(hole: HoleCards, board: readonly Card[]): BluffHand | null` — null when
    `classifyCombo(hole, board)` is `'strong'` or `'pair'`, or (D-3) when hole + board hold five consecutive ranks
    (`hasStraight`) or five cards of one suit; `{ class: 'air' }` for Air; for Draw, `hasFlushDraw && hasOpenEnder` →
    `'flush and straight draw'`, only `hasFlushDraw` → `'flush draw'`, else `'straight draw'`.
  - `missedDrawKind(hole, board)` → `board.length === 5` and `bluffHand` is a Draw → its `draw`; else null (same
    results as today; the existing unit test `missedDrawKind names a missed river draw and nothing else` stays green).
- `src/table/review.ts` `bluffLabels` (signature, input type, sort and errors unchanged): for each shown seat other
  than `hand.userSeat`, for `[street, n]` in `[['flop', 3], ['turn', 4], ['river', 5]]`: stop if `hand.board.length <
  n`; skip unless A-1 holds for that street; `b = bluffHand(holeCards, hand.board.slice(0, n))`; skip if null; set the
  text (rules below) — a later street overwrites an earlier one. Push one `{ seat, text }` when a text was set.
  Still imports nothing from `src/bots` or `src/playtest` and contains none of the TASK-18.1 banned strings
  (`.style`, `botId`, `BetRecord`, …).

### Rules and algorithms
- Texts (`<Name>` = the seat's name; `<rank>` = `RANK_NAMES` word of `max(cardRank(hole[0]), cardRank(hole[1]))`):
  - Air, any street: `<Name> bluffed the <flop|turn|river> with <rank> high.`
  - Draw, flop or turn: `<Name> semi-bluffed the <flop|turn> with a <flush draw|straight draw|flush and straight draw>.`
  - Draw, river: `<Name> bluffed the river with a missed <flush draw|straight draw|flush and straight draw>.` (TASK-18.1)
- Worked examples (Ben seat 2, user seat 5; prototype output):
  - River bet, K♣ 8♦ on J♠ 9♦ 5♣ 3♥ 2♠ → "Ben bluffed the river with king high." (AC#1)
  - River bet, J♠ 7♦ on A♣ Q♥ 9♣ 4♦ 2♠ → "Ben bluffed the river with jack high." (AC#2)
  - Flop bet, turn check/call, river check; Q♣ 8♦ on K♥ 7♥ 2♣ 4♦ J♠ → "Ben bluffed the flop with queen high." (AC#3)
  - Turn check-raise, river check; Q♥ 9♣ on K♥ 7♥ 2♣ 4♥ J♠ → "Ben semi-bluffed the turn with a flush draw." (AC#4)
  - Flop bet, then checks; 6♣ 5♦ on 7♥ 4♥ K♣ J♠ Q♦ → "Ben semi-bluffed the flop with a straight draw."; 6♥ 5♥ →
    "Ben semi-bluffed the flop with a flush and straight draw." (AC#5)
  - Flop bet + river bet; Q♥ 9♥ on K♥ 7♥ 2♣ 4♦ J♠ → "Ben bluffed the river with a missed flush draw."; Q♣ 8♦ on the
    same board → "Ben bluffed the river with queen high." (AC#6, D-4)
  - Flop, turn, river bets; Q♣ 8♦ on K♥ 7♥ 2♣ 8♠ 4♦ (pairs on the turn) → "Ben bluffed the flop with queen high." (AC#7)
  - Preflop raise; bets/raises on every street with K♦ 7♣ (two pair) or K♦ 9♣ (pair) on K♥ 7♥ 2♣ 4♦ J♠ → no label;
    preflop raise then checks with Q♣ 8♦ → no label. (AC#8)
  - D-3: river bet, A♦ 2♥ on 5♣ 6♦ 7♥ 8♠ 9♣ (board straight) → no label; same hand with a flop bet too → "Ben bluffed
    the flop with ace high."; A♥ 3♣ on 2♥ 5♥ 8♥ J♥ K♥ with flop and river bets → "Ben semi-bluffed the flop with a
    flush draw." (river nut flush is classed Draw but is board-made-or-better, so the flop is named).
- Scene `REVIEW_BEN_AIR_FLOP` (button 6, `userTableAfter`): fixed `{ 1: 'Qc', 7: '8d', 4: 'Ah', 10: 'Ks', 13: 'Kh', 14:
  '7h', 15: '2c', 17: '4d', 19: 'Js' }`, moves `'3:fold 4:fold 5:raise 6:fold 1:fold 2:call 2:bet 5:call 2:check 5:bet
  2:call 2:check 5:check'`. Showdown: Ben shows Q♣ 8♦ "King high"; the user shows A♥ K♠ and wins.

### Error handling and configuration
- Unknown shown seat → `RangeError('Seat <n> is not at the table')` (unchanged). A board shorter than a street's
  length stops the walk (cannot happen at a showdown). No configuration, settings or storage.

## 6. Behaviour specification
Synthetic inputs in SPEC-01..09 use the `bluffLabels` input type directly: `userSeat` 5, seats `[{2,'Ben'},{5,'You'}]`,
the given `board`, `actions` built from `street:seat:type` tokens (amount/added 4), and `shown` = Ben's cards plus the
user's T♣ T♦ (no duplicate with any board below).

### SPEC-01: River Air bet names the higher hole card
- Verifies: AC#1
- Behaviour: Given board J♠ 9♦ 5♣ 3♥ 2♠, Ben shows K♣ 8♦ and the river actions are `2:bet 5:call`, When `bluffLabels`
  runs, Then it returns exactly `[{ seat: 2, text: 'Ben bluffed the river with king high.' }]`.
- Verification: acceptance `tests/table/bluff-streets.acceptance.test.ts::a river air bet names the higher hole card`

### SPEC-02: The board's higher card never replaces the hole card
- Verifies: AC#2
- Behaviour: Given board A♣ Q♥ 9♣ 4♦ 2♠, Ben shows J♠ 7♦, river `2:bet 5:call`, When `bluffLabels` runs, Then it
  returns `[{ seat: 2, text: 'Ben bluffed the river with jack high.' }]`; and for each higher hole rank three … ace
  (one Air river hand per rank, each asserted Air by `classifyCombo` in the test) the text ends `with <word> high.` with
  the task's word (`three`, `four`, …, `ace`).
- Verification: acceptance `tests/table/bluff-streets.acceptance.test.ts::air labels use the higher hole card's rank word, not the board's`

### SPEC-03: Flop Air bet then passive play names the flop
- Verifies: AC#3
- Behaviour: Given `REVIEW_BEN_AIR_FLOP` finished, When `bluffLabels(completedHand(table))` runs, Then it returns
  `[{ seat: 2, text: 'Ben bluffed the flop with queen high.' }]`; the test also asserts Ben's turn and river actions
  contain no `bet`/`raise`.
- Verification: acceptance `tests/table/bluff-streets.acceptance.test.ts::a flop air bet followed by checks and calls names the flop`

### SPEC-04: Turn raise with a four-flush is a semi-bluff
- Verifies: AC#4
- Behaviour: Given board K♥ 7♥ 2♣ 4♥ J♠, Ben Q♥ 9♣, actions `turn:2:check turn:5:bet turn:2:raise turn:5:call
  river:2:check river:5:check`, When `bluffLabels` runs, Then `[{ seat: 2, text: 'Ben semi-bluffed the turn with a
  flush draw.' }]`.
- Verification: acceptance `tests/table/bluff-streets.acceptance.test.ts::a turn raise with a four-flush is a flush draw semi-bluff`

### SPEC-05: Flop straight draw and flush-and-straight draw
- Verifies: AC#5
- Behaviour: Given board 7♥ 4♥ K♣ J♠ Q♦ and actions `flop:2:bet flop:5:call` then checks on turn and river, When Ben
  shows 6♣ 5♦, Then `[{ seat: 2, text: 'Ben semi-bluffed the flop with a straight draw.' }]`; when Ben shows 6♥ 5♥,
  Then `[{ seat: 2, text: 'Ben semi-bluffed the flop with a flush and straight draw.' }]`.
- Verification: acceptance `tests/table/bluff-streets.acceptance.test.ts::flop semi-bluffs name a straight draw or a flush and straight draw`

### SPEC-06: The latest street wins — one line naming the river
- Verifies: AC#6
- Behaviour: Given board K♥ 7♥ 2♣ 4♦ J♠ and actions `flop:2:bet flop:5:call turn:2:check turn:5:check river:2:bet
  river:5:call`, When Ben shows Q♥ 9♥ (flop flush-draw semi-bluff, river missed draw), Then exactly
  `[{ seat: 2, text: 'Ben bluffed the river with a missed flush draw.' }]`; when Ben shows Q♣ 8♦ (Air both streets),
  Then exactly `[{ seat: 2, text: 'Ben bluffed the river with queen high.' }]` (D-4, Q-2).
- Verification: acceptance `tests/table/bluff-streets.acceptance.test.ts::a bot that bluffed the flop and the river gets one line naming the river`

### SPEC-07: Later Pair bets do not move the label off the flop
- Verifies: AC#7
- Behaviour: Given board K♥ 7♥ 2♣ 8♠ 4♦, Ben Q♣ 8♦, actions `flop:2:bet flop:5:call turn:2:bet turn:5:call river:2:bet
  river:5:call`, When `bluffLabels` runs, Then exactly `[{ seat: 2, text: 'Ben bluffed the flop with queen high.' }]`.
- Verification: acceptance `tests/table/bluff-streets.acceptance.test.ts::a flop air bet then value bets after pairing names the flop`

### SPEC-08: Strong or Pair aggression and preflop raises get no label
- Verifies: AC#8
- Behaviour: Given board K♥ 7♥ 2♣ 4♦ J♠ and actions `preflop:2:raise preflop:5:call flop:2:bet flop:5:call turn:2:bet
  turn:5:raise turn:2:raise turn:5:call river:2:bet river:5:call`, When Ben shows K♦ 7♣ (Strong) or K♦ 9♣ (Pair), Then
  `bluffLabels` returns `[]`; and given Ben Q♣ 8♦ with `preflop:2:raise preflop:5:call` and only checks after, Then `[]`.
- Verification: acceptance `tests/table/bluff-streets.acceptance.test.ts::strong or pair bets and preflop raises get no label`

### SPEC-09: Board-made straight or flush is not a bluff street (Q-1)
- Verifies: AC#8
- Behaviour: Given board 5♣ 6♦ 7♥ 8♠ 9♣ and Ben A♦ 2♥ with only `river:2:bet river:5:call`, Then `[]`; with
  `flop:2:bet flop:5:call river:2:bet river:5:call`, Then `[{ seat: 2, text: 'Ben bluffed the flop with ace high.' }]`;
  given board 2♥ 5♥ 8♥ J♥ K♥, Ben A♥ 3♣ (user T♣ T♦), the same flop+river actions, Then `[{ seat: 2, text: 'Ben
  semi-bluffed the flop with a flush draw.' }]`.
- Verification: acceptance `tests/table/bluff-streets.acceptance.test.ts::a board-made straight or flush is not a bluff street`

### SPEC-10: bluffHand classifies by street board; missedDrawKind unchanged
- Verifies: AC#1, AC#4, AC#5
- Behaviour: `bluffHand` returns `{ class: 'air' }` for Q♣ 8♦ on K♥ 7♥ 2♣ (3 cards), K♥ 7♥ 2♣ 4♦ and the 5-card board;
  `{ class: 'draw', draw: 'flush draw' }` for Q♥ 9♣ on K♥ 7♥ 2♣ 4♥; `'straight draw'` / `'flush and straight draw'`
  for 6♣ 5♦ / 6♥ 5♥ on 7♥ 4♥ K♣; null for K♦ 7♣ (Strong) and K♦ 9♣ (Pair) on K♥ 7♥ 2♣, for A♦ 2♥ on 5♣ 6♦ 7♥ 8♠ 9♣
  and for A♥ 3♣ on 2♥ 5♥ 8♥ J♥ K♥; and `missedDrawKind` returns null for Q♥ 9♥ on K♥ 7♥ 2♣ (3 cards) and the TASK-18.1
  values on 5 cards.
- Verification: unit `tests/advice/ranges.test.ts::bluffHand names air or the draw on each street's board`

### SPEC-11: The table's review shows the flop Air label
- Verifies: AC#3
- Behaviour: Given `TableView` rendered to a string with `REVIEW_BEN_AIR_FLOP` and its open review, Then the panel
  text contains "Ben bluffed the flop with queen high." exactly once, after "Ben showed", inside one
  `<p class="review-bluff" data-review-bluff="2">`; and given the storyboard `SHOWDOWN` with its open review, the panel
  contains "Ben bluffed the flop with three high." exactly once.
- Verification: acceptance `tests/ui/review-air-bluff.acceptance.test.tsx::the table review shows a flop air bluff label`

### SPEC-12: Air label in Playwright and the shared accessibility sweep
- Verifies: DoD#1, DoD#8, DoD#9
- Behaviour: Given `e2e/a11y-sweep.spec.ts`, When its new test `'Hand Review with an air bluff label'` builds the table
  scenes, opens `'review-air-bluff'`, expects `getByText('Ben bluffed the flop with queen high.', { exact: true })`
  visible, and calls `checkState(page, 'table:review-air-bluff-label', 'real')`, Then it passes in Chromium and WebKit
  (axe zero serious/critical, play-money check). Every existing sweep test and assertion is unchanged; no new e2e spec
  file; `e2e/review-bluff.spec.ts` unchanged and passing.
- Verification: command `npm run e2e -- e2e/a11y-sweep.spec.ts e2e/review-bluff.spec.ts`

### SPEC-13: Documentation lists every label text with an example
- Verifies: DoD#2
- Behaviour: `docs/ui/review.md` "Bluff labels (TASK-18.1, TASK-18.2)" lists the three text forms with one example each
  ("Ben bluffed the flop with queen high.", "Ben semi-bluffed the turn with a flush draw.", "Ben bluffed the river with a
  missed flush draw."), the three draw descriptions, the latest-street rule, the higher-hole-card rule, the D-3 rule,
  "preflop raises never count", and no longer says Air/flop/turn are unlabelled; the title lists TASK-18.2.
- Verification: manual `docs/ui/review.md` section "Bluff labels" read against this SPEC

### SPEC-14: Lint, typecheck, full suite and coverage
- Verifies: DoD#3, DoD#4, DoD#5
- Behaviour: `npm run lint`, `npm run typecheck` and `npm test` (golden-spot suite, coverage thresholds, and every
  TASK-18.1 bluff-label test unchanged) exit 0; every AC has a passing test (SPEC-01..11).
- Verification: command `npm run lint && npm run typecheck && npm test`

### SPEC-15: No bot change, no slow test, no stored format change
- Verifies: DoD#6, DoD#7, DoD#9
- Behaviour: The diff touches no `src/bots/**`, `src/playtest/**`, `src/storage/**`, `src/table/hand-record.ts`,
  `src/table/session.ts`, `package.json` or `.github/**`; bot behaviour is unchanged so the DoD#7 `--check-styles`
  run is N/A (recorded as such in the story doc); no test joins `test:slow`; no stored data changes.
- Verification: command `git diff --name-only 30d8da13 -- src/bots src/playtest src/storage src/table/hand-record.ts src/table/session.ts package.json .github` prints nothing

### SPEC-16: Full e2e green, CI green, story doc published
- Verifies: DoD#10, DoD#11
- Behaviour: `npm run e2e` passes (no existing review/sweep/showdown spec changes, as prototyped); `npm run test:slow`
  shows no new failure (known: `tests/playtest/check-styles-three-seats.acceptance.test.ts`, owner TASK-16.7, if still
  open — never edited); CI on `doit/TASK-18.2` is green; the story document is published to Backlog.
- Verification: command `npm run e2e` then `gh run list --branch doit/TASK-18.2 --limit 1` shows success; manual story doc published (`backlog doc list`)

## 7. Edge cases
- Several aggressive streets: last qualifying one wins (SPEC-06, SPEC-07); later Pair/Strong streets never count.
- Draw becomes Air later: cannot occur (§3 monotonicity) — Q-2 (AC#6 verified by SPEC-06's two hands).
- Board-made straight/flush on the river (Air or Draw class): not a bluff street, fall back (SPEC-09, D-3, Q-1).
- Several raises/bets on the same street: still one street, one label (SPEC-04 has check-raise).
- Preflop-only raise: none (SPEC-08). User, folded, mucked, fold-out: unchanged TASK-18.1 behaviour (its locked tests).
- Pocket pairs: always Pair (`classifyCombo`), so "<rank> high" never needs a tie rule; two equal ranks cannot be Air.
- "two high" can never occur (higher of two different ranks ≥ three) — SPEC-02 covers three … ace.
- Multiple labelled bots: ascending seat order (unchanged, TASK-18.1 SPEC-08 test).
- Board shorter than 5 at showdown: cannot occur; the walk stops at the board length.
- Concurrency, interruption, permissions, dependency failure: N/A — pure render-time computation, nothing stored.

## 8. Security considerations
- No new trust boundary: input is the in-memory finished hand; text is rendered as React text (no HTML).
- Hidden information: reads only `shown` cards (REQ-043.6, REQ-115.5) — unchanged.
- Bot internals: no import of bot/harness code; the TASK-18.1 banned-string test still guards `src/table/review.ts`.
- No network, secrets, new dependency or randomness.

## 9. Non-functional
- Cost: at most 10 shown seats × 3 streets × one `classifyCombo` per review render — negligible; no timing test.
- Accessibility: axe zero serious/critical with the Air label (SPEC-12); same markup and contrast as TASK-18.1.

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run e2e -- e2e/a11y-sweep.spec.ts -g "air bluff"` (opens the scripted review); in the app, `npm run dev` and play to a showdown where a bot bet the flop with Air
- New tests: `tests/table/bluff-streets.acceptance.test.ts` → SPEC-01..09; `tests/ui/review-air-bluff.acceptance.test.tsx`
  → SPEC-11; `tests/advice/ranges.test.ts` (unit) → SPEC-10; `e2e/a11y-sweep.spec.ts` new test → SPEC-12 (locked file,
  additive only, lock owner TASK-13.11 — already unlocked under TASK-13.11 (Q-3); the builder does not run unlock).
- Re-pins of locked tests: none (prototype, §3). If the builder finds one, it is a sendback, not a silent edit.
- Run `npm test`, `npm run e2e` and `npm run test:slow` strictly one at a time, never overlapping.
- Judge end-to-end: `npx vitest run tests/table/bluff-streets.acceptance.test.ts tests/table/bluff-labels.acceptance.test.ts tests/ui/review-air-bluff.acceptance.test.tsx tests/ui/review-bluff.acceptance.test.tsx tests/advice/ranges.test.ts`,
  then `npm run e2e -- e2e/a11y-sweep.spec.ts e2e/review-bluff.spec.ts` and check the `'review-air-bluff'` scene shows
  "Ben bluffed the flop with queen high." directly below "Ben showed · King high".

## 11. Open questions
None. Resolved in `doit/TASK-18.2/qa.md` (all three the recommended option):
- Q-1 → a board-made straight or flush (any class, in practice only the river) is never a bluff street; the label
  falls back to the latest earlier bluff street, else none (D-3, SPEC-09).
- Q-2 → AC#6 is verified with two hands: flop flush-draw semi-bluff then river bet with the same missed draw → "Ben
  bluffed the river with a missed flush draw."; flop Air bet then river Air bet → "Ben bluffed the river with queen
  high." (D-4, SPEC-06). The Backlog AC#6 text is not reworded; the interpretation is in the task notes; AC numbering
  unchanged.
- Q-3 → one additive test `'Hand Review with an air bluff label'` in the locked `e2e/a11y-sweep.spec.ts` on the new
  `'review-air-bluff'` scene (D-5, SPEC-12); already unlocked under TASK-13.11.

## 12. Clarifications log
See `doit/TASK-18.2/qa.md`.
