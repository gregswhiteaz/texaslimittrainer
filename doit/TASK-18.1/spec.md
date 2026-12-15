# Spec: TASK-18.1 — Bluff label for a bot's missed draw bet on the river and shown at showdown

Status: READY (approved 2026-12-14)
Task: TASK-18.1 · Parent/epic: TASK-18 · Requirements: REQ-115 (.1, .3, .5, .6, .7; REQ-115.2/.4 Air and flop/turn are TASK-18.2) · Dream: bot-bluffing

## 1. Summary
Bots now bluff (TASK-16.1 river bluff, 16.3 c-bet, 16.4 semi-bluff), but the Hand Review never says so. This task
adds a pure `bluffLabels(hand)` in `src/table/review.ts` that, from the shown cards, the board and the public
actions only, finds every shown bot (never the user) that bet or raised on the river while its hand was Draw-class
on the 5-card board and the draw missed, and the Hand Review panel shows one plain-text line per such bot, in seat
order, directly below the "Shown at showdown" list: "Ben bluffed the river with a missed flush draw."

## 2. Scope
- In scope:
  - `src/advice/ranges.ts`: new exported `missedDrawKind(hole, board)` built on the private `classifyCombo`,
    `hasFlushDraw`, `hasOpenEnder`, `hasStraight` helpers.
  - `src/table/review.ts`: `BluffLabel` type and `bluffLabels(hand)`.
  - `src/ui/table/ReviewPanel.tsx`: optional `bluffs` prop rendered as `<p>` lines after `ul.review-shown`.
  - `src/ui/table/Table.tsx`: `reviewHeader` also returns `bluffs: bluffLabels(hand)` (`[]` before a result).
  - `src/ui/styles.css`: one `.review-bluff` rule.
  - Test scenes: `REVIEW_BEN_BLUFFS`, `REVIEW_BEN_BLUFF_FOLDED_TO`, `REVIEW_USER_BLUFFS` in
    `tests/support/table-scenarios.ts`; scene `'review-bluff'` in `e2e/support/table-scenes.tsx` and the
    `TableScene` union in `e2e/support/table-harness-bundle.ts`.
  - Tests: `tests/table/bluff-labels.acceptance.test.ts`, `tests/ui/review-bluff.acceptance.test.tsx`, unit
    additions in `tests/advice/ranges.test.ts`, one e2e journey `e2e/review-bluff.spec.ts`, and one additive state
    test in the locked `e2e/a11y-sweep.spec.ts` (Q-2).
  - `docs/ui/review.md`: new "Bluff labels (TASK-18.1)" section; title line lists TASK-18.1.
- Not doing:
  - Air labels ("<Name> bluffed the <street> with queen high."), flop/turn semi-bluff labels and the
    latest-street rule (REQ-115.2/.4) — TASK-18.2.
  - Bluff-catching tips (REQ-116) — TASK-18.3/18.4.
  - Any change to bots, bot styles, the playtest harness or `BetRecord` (`src/bots/**`, `src/playtest/**`), the
    hand record / stored data (`src/table/hand-record.ts`, `src/storage/**`), `package.json`, CI or tooling.
  - Labels anywhere other than the Hand Review panel (not in the table's "Hand over" block, history, reports).
  - Any re-pin of existing locked tests (prototype: none move, §3); editing
    `tests/playtest/check-styles-three-seats.acceptance.test.ts` (expected opt-in slow failure until TASK-16.7).
  - New axe-only e2e specs; new slow tests.
- Scope budget: files=14, lines=480   (ranges.ts ≈ 20; review.ts ≈ 40; ReviewPanel ≈ 10; Table ≈ 5; css ≈ 7;
  table-scenarios ≈ 30; table-scenes ≈ 3; harness-bundle 1; a11y-sweep.spec ≈ 12; review-bluff.spec ≈ 50;
  bluff-labels test ≈ 150; review-bluff ui test ≈ 80; ranges.test ≈ 40; docs ≈ 30)

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | "Seat order" (REQ-115.6) is ascending seat number, independent of the showdown order the shown list uses. | yes | AC#7 puts seat 2 before seat 5; seat number is the only order that never depends on the button. | Clockwise from the button; showdown order. |
| A-2 | Each label is a `<p class="review-bluff" data-review-bluff="<seat>">` with the text only — no list, no extra accessible name, no `aria-live`. | yes | "Plain text a screen reader reads" (REQ-115.6) with no new wording; a list would need a new accessible name (user-visible text). | `<ul>` with an aria-label; one `<p>` holding all lines. |
| A-3 | `.review-bluff` uses the "Shown at showdown" list's look: `margin: 0; font-size: 14px; color: #a7aeb8;` (`src/ui/styles.css:1696-1705`). | yes | Visually groups the label with the shown hands it explains; the colour already passes axe on the panel background. | Default panel text colour; italic. |
| A-4 | "Bet or raised on the river" means the seat has at least one `ActionRecord` with `street === 'river'` and `type` `'bet'` or `'raise'` in `hand.actions` (`src/engine/hand.ts:59-67`). A bot all-in before the river never qualifies. | yes | Public actions are the only allowed source (REQ-115.1); a bot that only called or checked the river did not bluff it. | Also count a river call. |
| A-5 | The scripted e2e scene is `REVIEW_BEN_BLUFFS` (§5): Ben (seat 2) Q♥ 9♥, user A♥ K♠, board K♥ 7♥ 2♣ 4♦ J♠, Ben bets the river, the user calls and wins with a pair of kings. Verified at spec time on a prototype: `bluffLabels` → `[{ seat: 2, text: 'Ben bluffed the river with a missed flush draw.' }]`, shown order `[2, 5]`, Ben's hand name "King high". | yes | Mirrors the existing `REVIEW_FOUR` move line (`tests/support/table-scenarios.ts:648-651`), so every move is known legal. | Any other deck with Q♥9♥ and two board hearts. |

## 3. Current system
- Hand Review data: `src/table/review.ts`. `shownOpponents(hand)` (`src/table/review.ts:278-293`) reads only
  `hand.shown?.shown`, leaves out `hand.userSeat`, and throws `RangeError('Seat <n> is not at the table')` for an
  unknown seat — `bluffLabels` follows the same rules. `CompletedHand` (`src/table/session.ts:853-872`) holds
  `seats` (with `style` and `botId`), `userSeat`, `actions: ActionRecord[]` (each tagged `street`, `seat`, `type`),
  `board` (5 cards at showdown), `shown: EarlierShowdown | null` (null for a fold-out; mucked hands absent,
  `src/engine/hand.ts:74-77`, `src/engine/player-view.ts:133-141`).
- Hand classes: `classifyCombo(hole, board)` (`src/advice/ranges.ts:562-576`) returns Strong / Pair / Draw / Air on a
  3-, 4- or 5-card board. Draw = `hasFlushDraw` (`:491-494`, some suit of a hole card has ≥ 4 cards among hole +
  board) or `hasOpenEnder` (`:508-521`, four consecutive ranks with at least one hole-only rank; A234 and JQKA are not
  open-ended). Both are private and both report the draw on a 5-card board (checked: they only count cards).
  `hasStraight` (`:524-533`) is private too.
- Panel: `src/ui/table/ReviewPanel.tsx`. The "Shown at showdown" `<ul>` is rendered at `:56-69`, directly followed
  by `<ol aria-label="Decisions">` at `:71`. `TableView` spreads `reviewHeader(table)` into the panel
  (`src/ui/table/Table.tsx:380-391, 693-698`).
- Harness record: `BetRecord` / `BET_REASONS` live in `src/playtest/bet-record.ts:7-40` and never reach the app
  (REQ-110.11); `src/table/review.ts` imports nothing from `src/bots` or `src/playtest` today.
- Scenes: `userTableAfter(fixed, moves)` (`tests/support/table-scenarios.ts:399-418`) builds a finished table from a
  fixed deck (button 6: seat s gets deck indexes s−1 and s+5; flop 13-15, turn 17, river 19). Table scenes are
  registered in `e2e/support/table-scenes.tsx:63-91` (`SCENES`) and `:201` (`REVIEW_SCENES`, opens the review), and
  typed in `e2e/support/table-harness-bundle.ts:440-500` (`TableScene`); `openTableScene` at `:516`.
- Accessibility sweep: `checkState(page, state, clock)` (`e2e/support/a11y-sweep.ts:26-41`). `docs/ui/accessibility.md`
  "Adding a state" step 4: states reached outside the session flow get their own test in `e2e/a11y-sweep.spec.ts`
  calling `checkState(page, '<state>', 'real')`. The sweep file is locked (TASK-13.11); its CI guard
  `tests/ci/a11y-sweep.acceptance.test.ts` forbids `.skip(`, `.fixme(`, `test.only`, `TLH_SLOW_TESTS` in it.
- Tests run: `npm test` (vitest + coverage), `npm run e2e` (Playwright, Chromium + WebKit, port 4173 build),
  `npm run test:slow` (opt-in). Run them strictly one at a time.
- Prototype (spec time, throwaway worktree, removed): the design in §5 applied to HEAD `95a71ff5`. No exported
  finished scenario in `tests/support/table-scenarios.ts` gains a label; `e2e/review*.spec.ts`,
  `auto-open-review`, `lone-fold-review`, `a11y-sweep`, `showdown-shown` — 68 passed (Chromium + WebKit); `tests/table`
  + review UI tests + `tests/advice/ranges.test.ts` — 116 files, 354 tests passed. So no locked test is re-pinned.
- Existing code to reuse (path → what to reuse instead of writing new):
  - `src/advice/ranges.ts` → `classifyCombo`, `hasFlushDraw`, `hasOpenEnder`, `hasStraight`, `cardSuit` (no new
    draw logic).
  - `src/table/review.ts` → `shownOpponents`' seat lookup and error message.
  - `tests/support/table-scenarios.ts` → `userTableAfter`, `REVIEW_DEE_MUCKS`; `REVIEW_FOUR`'s move line.
  - `tests/ui/review-shown.acceptance.test.tsx` → its `done`, `openReview`, `panelProps`, `text` helper pattern
    (copy, do not import from a locked test).
  - `e2e/support/table-harness-bundle.ts` → `buildTableScenes`, `openTableScene`; `e2e/support/a11y-sweep.ts` →
    `checkState`.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | `bluffLabels` takes `Pick<CompletedHand, 'userSeat' \| 'board' \| 'actions' \| 'shown'> & { seats: readonly { seat; name }[] }`, so a bot's `style` and `botId` are not part of its input type; a whole `CompletedHand` still fits. | Take `CompletedHand`. | Makes REQ-115.1 structural; AC#6 then also holds by type. | no | n/a |
| D-2 | The draw kind comes from one new exported `missedDrawKind(hole, board)` in `src/advice/ranges.ts`, reusing the private helpers. | Export `hasFlushDraw`/`hasOpenEnder`; duplicate them in review.ts. | One definition of "Draw" (the range model's, REQ-115.1); no second copy to drift. | no | n/a |
| D-3 | A Draw-class river bet is labelled only when the draw missed: hole + board make no straight and no flush. | Label every Draw-class river bet by `hasFlushDraw`/`hasOpenEnder` alone. | See Q-1 (a board-made straight or flush can classify as Draw while the bot holds a made hand). | yes | Q-1 |
| D-4 | The bluff-label state is registered in the shared sweep by one additive test in the locked `e2e/a11y-sweep.spec.ts`. | `checkState(page, 'table:review-bluff-label', 'real')` inside the new journey (TASK-15.4 A-7 / 15.5 A-4 precedent), no locked edit. | DoD#1 names `e2e/a11y-sweep.spec.ts`; `docs/ui/accessibility.md` step 4 prescribes exactly this form. | yes | Q-2 |

## 5. Design

### Files to create / modify
- `src/advice/ranges.ts` — add exported `missedDrawKind`.
- `src/table/review.ts` — add `BluffLabel`, `bluffLabels`.
- `src/ui/table/ReviewPanel.tsx` — add the `bluffs` prop and its lines.
- `src/ui/table/Table.tsx` — `reviewHeader` returns `bluffs`.
- `src/ui/styles.css` — `.review-bluff` rule (A-3).
- `tests/support/table-scenarios.ts` — `REVIEW_BEN_BLUFFS`, `REVIEW_BEN_BLUFF_FOLDED_TO`, `REVIEW_USER_BLUFFS`.
- `e2e/support/table-scenes.tsx` — scene `'review-bluff': REVIEW_BEN_BLUFFS`, added to `REVIEW_SCENES`.
- `e2e/support/table-harness-bundle.ts` — `| 'review-bluff'` in `TableScene`.
- `tests/table/bluff-labels.acceptance.test.ts` — new (SPEC-01, 02, 04, 05, 06, 07).
- `tests/ui/review-bluff.acceptance.test.tsx` — new (SPEC-08, 09).
- `tests/advice/ranges.test.ts` — `missedDrawKind` unit cases (SPEC-03).
- `e2e/review-bluff.spec.ts` — new, the one journey (SPEC-10).
- `e2e/a11y-sweep.spec.ts` — locked; one additive test (SPEC-11, Q-2).
- `docs/ui/review.md` — "Bluff labels (TASK-18.1)" section (SPEC-12).

### Components, interfaces and data
- `export type MissedDraw = 'flush draw' | 'straight draw' | 'flush and straight draw';`
  `export function missedDrawKind(hole: HoleCards, board: readonly Card[]): MissedDraw | null` (in
  `src/advice/ranges.ts`, pure). Returns null unless `board.length === 5` and `classifyCombo(hole, board) ===
  'draw'` and (D-3) the 7 cards make no straight (`hasStraight`) and no suit has ≥ 5 cards. Otherwise:
  `hasFlushDraw && hasOpenEnder` → `'flush and straight draw'`; only `hasFlushDraw` → `'flush draw'`; only
  `hasOpenEnder` → `'straight draw'`.
- `export interface BluffLabel { readonly seat: SeatNumber; readonly text: string }`
- `export function bluffLabels(hand: Pick<CompletedHand, 'userSeat' | 'board' | 'actions' | 'shown'> & {
  readonly seats: readonly { readonly seat: SeatNumber; readonly name: string }[] }): readonly BluffLabel[]` (in
  `src/table/review.ts`, pure, imports nothing from `src/bots` or `src/playtest`). For each `{ seat, holeCards }` in
  `hand.shown?.shown ?? []`: skip `seat === hand.userSeat`; skip unless A-4 holds; `kind = missedDrawKind(holeCards,
  hand.board)`; skip if null; name from `hand.seats` (unknown seat → `RangeError('Seat <n> is not at the table')`);
  text `` `${name} bluffed the river with a missed ${kind}.` ``. Result sorted by ascending seat (A-1). `[]` for a
  fold-out (`shown === null`).
- `ReviewPanelProps.bluffs?: readonly BluffLabel[]` (default `[]`). Rendered right after the shown-list block and
  before `<ol aria-label="Decisions">`, one `<p key={seat} className="review-bluff" data-review-bluff={seat}>{text}</p>`
  per label, in the given order. With no labels nothing is rendered (markup of every existing review unchanged).
- `Table.tsx` `reviewHeader`: return type gains `bluffs: readonly BluffLabel[]`; `[]` when `completedHand` is null,
  else `bluffLabels(hand)`.

### Rules and algorithms
- Worked examples (board K♥ 7♥ 2♣ 4♦ J♠ unless stated; bot bet the river):
  - Q♥ 9♥ → four hearts, no run → "flush draw" → "Ben bluffed the river with a missed flush draw." (AC#1)
  - 6♣ 5♦ → 4-5-6-7 open-ended, no straight, two hearts → "straight draw".
  - 6♥ 5♥ → four hearts and 4-5-6-7 → "flush and straight draw".
  - 9♣ 8♦ → no four-card run (7-8-9 + J), no four-flush → Air → no label (TASK-18.2).
  - K♦ 7♣ on K♠ 9♦ 4♣ 2♥ 6♠ → Pair → no label; K♦ 9♣ on the same board → Strong (two pair) → no label.
  - T♣ J♦ on 5♣ 6♦ 7♥ 8♠ 9♣ → classifyCombo 'draw' (straight not above the board's straight), but the 7 cards
    make a straight → no label under D-3 / Q-1.
  - A♥ 3♣ on 2♥ 5♥ 8♥ J♥ K♥ → classifyCombo 'draw', 7 cards make a flush → no label under D-3 / Q-1.
  - A♥ 2♣ on 3♦ 4♠ K♥ 9♣ 7♦ → A234 is not open-ended → Air → no label.
- Scenes (button 6, `userTableAfter`):
  - `REVIEW_BEN_BLUFFS`: fixed `{ 1: 'Qh', 7: '9h', 4: 'Ah', 10: 'Ks', 13: 'Kh', 14: '7h', 15: '2c', 17: '4d', 19: 'Js' }`,
    moves `'3:fold 4:fold 5:raise 6:fold 1:fold 2:call 2:check 5:bet 2:call 2:check 5:check 2:bet 5:call'`.
    Showdown: Ben (2) shows Q♥ 9♥ "King high", the user (5) shows and wins.
  - `REVIEW_BEN_BLUFF_FOLDED_TO`: same deck, moves identical except the last is `5:fold` (fold-out, `shown` null).
  - `REVIEW_USER_BLUFFS`: fixed `{ 1: 'Ah', 7: 'Ks', 4: 'Qh', 10: '9h', 13: 'Kh', 14: '7h', 15: '2c', 17: '4d', 19: 'Js' }`,
    moves `'3:fold 4:fold 5:raise 6:fold 1:fold 2:call 2:check 5:bet 2:call 2:check 5:check 2:check 5:bet 2:call'`
    (the user bets the river with the missed flush draw and shows; Ben calls and shows).

### Error handling and configuration
- Unknown shown seat → `RangeError('Seat <n> is not at the table')` (as `shownOpponents`; cannot happen for a
  `completedHand`). No configuration, no settings, no storage.

## 6. Behaviour specification

### SPEC-01: Ben's missed flush draw river bet is labelled
- Verifies: AC#1
- Behaviour: Given `REVIEW_BEN_BLUFFS` finished (Ben bet the river with Q♥ 9♥ on K♥ 7♥ 2♣ 4♦ J♠ and showed), When
  `bluffLabels(completedHand(table))` runs, Then it returns exactly `[{ seat: 2, text: 'Ben bluffed the river with a
  missed flush draw.' }]`.
- Verification: acceptance `tests/table/bluff-labels.acceptance.test.ts::Ben's missed flush draw river bet is labelled`

### SPEC-02: Straight draw and flush-and-straight draw texts
- Verifies: AC#2
- Behaviour: Given the `REVIEW_BEN_BLUFFS` hand with Ben's shown cards replaced by 6♣ 5♦, When `bluffLabels` runs,
  Then it returns `[{ seat: 2, text: 'Ben bluffed the river with a missed straight draw.' }]`; with 6♥ 5♥ it returns
  `[{ seat: 2, text: 'Ben bluffed the river with a missed flush and straight draw.' }]`.
- Verification: acceptance `tests/table/bluff-labels.acceptance.test.ts::a missed straight draw and a missed flush and straight draw name their draw`

### SPEC-03: missedDrawKind follows the range model's Draw class and needs a miss
- Verifies: AC#2, AC#3
- Behaviour: Given the §5 worked examples, When `missedDrawKind(hole, board)` runs, Then it returns `'flush draw'`,
  `'straight draw'`, `'flush and straight draw'` for the three draws, and `null` for Air (9♣ 8♦; A♥ 2♣), Pair, Strong,
  the board-made straight and board-made flush cases (D-3), and for any board of 3 or 4 cards (Q♥ 9♥ on K♥ 7♥ 2♣ →
  null).
- Verification: unit `tests/advice/ranges.test.ts::missedDrawKind names a missed river draw and nothing else`

### SPEC-04: No label for Pair or Strong river bets
- Verifies: AC#3
- Behaviour: Given `REVIEW_DEE_MUCKS` (Ben bets the river with K♦ 7♣, a pair of kings, and shows), When `bluffLabels`
  runs, Then it returns `[]`; and with Ben's shown cards replaced by K♦ 9♣ (two pair, Strong) it returns `[]`.
- Verification: acceptance `tests/table/bluff-labels.acceptance.test.ts::a pair or strong river bet gets no label`

### SPEC-05: No label without a showdown or for mucked or folded hands
- Verifies: AC#4
- Behaviour: Given `REVIEW_BEN_BLUFF_FOLDED_TO` (the user folds to Ben's river bet), When `bluffLabels` runs, Then it
  returns `[]`; and given `REVIEW_BEN_BLUFFS` with `shown` holding only the user's seat (Ben's cards mucked or folded,
  his river bet still in `actions`), Then it returns `[]`.
- Verification: acceptance `tests/table/bluff-labels.acceptance.test.ts::no label after a fold-out or for a mucked or folded bettor`

### SPEC-06: The user's own bluff is never labelled
- Verifies: AC#5
- Behaviour: Given `REVIEW_USER_BLUFFS` (the user bets the river with Q♥ 9♥ and shows), When `bluffLabels` runs, Then
  it returns `[]`; the user's seat (5) is in `hand.shown.shown`.
- Verification: acceptance `tests/table/bluff-labels.acceptance.test.ts::the user's own river bluff is never labelled`

### SPEC-07: Labels ignore bot style, bot id and harness record
- Verifies: AC#6
- Behaviour: Given `REVIEW_BEN_BLUFFS`'s hand and a copy whose seat 2 has a different `style` (e.g. `'maniac'` vs
  the original) and a different `botId`, When `bluffLabels` runs on each, Then both return deep-equal arrays (the
  SPEC-01 label). And the source of `src/table/review.ts` contains no `'../bots`, `'../playtest`, `BetRecord`,
  `BET_REASONS`, `bluffTrace`, `.style` or `botId` text.
- Verification: acceptance `tests/table/bluff-labels.acceptance.test.ts::labels read only shown cards, board and public actions`

### SPEC-08: Two labels in seat order directly below the shown list as plain text
- Verifies: AC#7
- Behaviour: Given a hand input with `userSeat` 3, seats 2 "Ben" and 5 "Eli", board K♥ 7♥ 2♣ 4♦ J♠, river actions
  seat 2 bet, seat 5 raise, seat 2 call, and `shown` in showdown order [seat 5 6♣ 5♦, seat 2 Q♥ 9♥], When
  `bluffLabels` runs and `ReviewPanel` renders with `shown={shownOpponents(...)}` and `bluffs={...}`, Then the labels
  are `['Ben bluffed the river with a missed flush draw.', 'Eli bluffed the river with a missed straight draw.']`
  in that order; in the markup the two `<p class="review-bluff">` elements come immediately after the
  `</ul>` of `ul[aria-label="Shown at showdown"]` and before `<ol aria-label="Decisions"`, with no element between
  them; neither has `aria-hidden`, `role` or `aria-label`, and their text content equals the label text exactly.
  With `bluffs` omitted, the rendered markup has no `review-bluff`.
- Verification: acceptance `tests/ui/review-bluff.acceptance.test.tsx::two labels follow the shown list in seat order as plain text`

### SPEC-09: The table's review shows the label from the finished hand
- Verifies: AC#1, AC#4
- Behaviour: Given `TableView` rendered with `REVIEW_BEN_BLUFFS` and its open review, When rendered to a string, Then
  the panel's text contains "Ben bluffed the river with a missed flush draw." exactly once, after "Ben showed"; given
  `REVIEW_BEN_BLUFF_FOLDED_TO` and `REVIEW_DEE_MUCKS`, the panel contains no `review-bluff` element.
- Verification: acceptance `tests/ui/review-bluff.acceptance.test.tsx::the table review shows the bluff label of the finished hand`

### SPEC-10: Playwright journey in Chromium and WebKit
- Verifies: DoD#1, DoD#8, DoD#9
- Behaviour: Given the `'review-bluff'` table scene, When it opens, Then the "Hand #1 review" panel shows the
  "Shown at showdown" list item "Ben showed · King high", a paragraph with exact text "Ben bluffed the river with a
  missed flush draw." is visible and is reachable as text (`getByText(…, { exact: true })`), it follows the shown list
  and precedes the Decisions list in DOM order, the panel has no horizontal overflow, and no `http(s):` request was
  made. Runs in both Playwright projects.
- Verification: acceptance `e2e/review-bluff.spec.ts::the review names Ben's missed flush draw river bluff below the shown hands`

### SPEC-11: Bluff-label state in the shared accessibility sweep
- Verifies: DoD#1, DoD#8
- Behaviour: Given `e2e/a11y-sweep.spec.ts`, When its new test `'Hand Review with a bluff label'` builds the table
  scenes (`buildTableScenes()` inside the test), opens `'review-bluff'`, waits for the bluff line, and calls
  `checkState(page, 'table:review-bluff-label', 'real')`, Then axe reports zero serious or critical violations and
  the play-money check passes, in Chromium and WebKit; every existing sweep test and assertion is unchanged.
- Verification: command `npm run e2e -- e2e/a11y-sweep.spec.ts e2e/review-bluff.spec.ts`

### SPEC-12: Documentation of the bluff label
- Verifies: DoD#2
- Behaviour: `docs/ui/review.md` has a "Bluff labels (TASK-18.1)" section stating the source (`bluffLabels` reads
  only `shown`, `board`, `actions` and seat names; classes from `classifyCombo`), who is labelled (shown bots that bet
  or raised the river with a missed draw; never the user, folded or mucked hands, Pair or Strong), placement (one
  `<p>` per bot directly below "Shown at showdown", seat order) and the three texts; the title lists TASK-18.1.
- Verification: manual `docs/ui/review.md` section "Bluff labels (TASK-18.1)" read against this SPEC

### SPEC-13: Lint, typecheck, full suite and coverage
- Verifies: DoD#3, DoD#4, DoD#5
- Behaviour: `npm run lint`, `npm run typecheck` and `npm test` (golden-spot suite and coverage thresholds included)
  exit 0; every AC has a passing test (SPEC-01..09).
- Verification: command `npm run lint && npm run typecheck && npm test`

### SPEC-14: No bot change, no slow test, no stored format change
- Verifies: DoD#6, DoD#7, DoD#9
- Behaviour: The diff touches no `src/bots/**`, `src/playtest/**`, `src/storage/**`, `src/table/hand-record.ts`,
  `src/table/session.ts`, `package.json` or `.github/**`, so bot behaviour is unchanged (the `--check-styles` run of
  DoD#7 is N/A, recorded as such in the story doc), no test joins `test:slow`, and the stored hand record is
  unchanged.
- Verification: command `git diff --name-only 95a71ff5 -- src/bots src/playtest src/storage src/table/hand-record.ts src/table/session.ts package.json .github` prints nothing

### SPEC-15: Existing pinned review output unchanged; CI green; story doc
- Verifies: DoD#10, DoD#11
- Behaviour: `npm run e2e` passes (every existing review, sweep and showdown spec unchanged — no hand in them gains a
  label, as prototyped); `npm run test:slow` fails only `tests/playtest/check-styles-three-seats.acceptance.test.ts`
  (owned by TASK-16.7); the CI workflow on `doit/TASK-18.1` is green; the story document is published to Backlog.
- Verification: command `npm run e2e` then `gh run list --branch doit/TASK-18.1 --limit 1` shows success; manual story doc published (`backlog doc list`)

## 7. Edge cases
- Fold-out / no showdown → `[]` (SPEC-05). Mucked or folded bettor → not in `shown` → no label (SPEC-05).
- User shown → never labelled (SPEC-06). Pair / Strong → none (SPEC-04).
- Air (incl. gutshots, A234, JQKA) → none in this slice (SPEC-03); TASK-18.2 adds Air.
- Board-made straight or flush classed Draw → none (D-3, Q-1, SPEC-03).
- Bot bet earlier streets only, or only called/checked the river, or all-in before the river → none (A-4).
- Bot both bet and later called a raise on the river → one label (one per bot; SPEC-08 seat 2 bets then calls).
- Two or more labelled bots → seat order (SPEC-08). Ten-seat tables: same rule, seat number order.
- Board shorter than 5 → `missedDrawKind` null (SPEC-03); cannot occur at a showdown.
- Unknown seat → RangeError (as `shownOpponents`); cannot occur for a `completedHand`.
- Concurrency, interruption, permissions, dependency failure: N/A — pure render-time computation, nothing stored.

## 8. Security considerations
- Trust boundaries: none new; input is the in-memory finished hand. Text is rendered as React text (no HTML).
- Hidden information: labels read only `shown` cards (REQ-043.6) — no mucked/folded card can surface (SPEC-05).
- Bot internals: no import of bot or harness code (SPEC-07, REQ-115.1 / REQ-110.11).
- No network, no secrets, no new dependency, no randomness. N/A otherwise.

## 9. Non-functional
- Cost: at most 10 shown seats × one `classifyCombo` + evaluate per review render — negligible; no timing test
  (speed checks stay opt-in, DoD#6). `e2e/review-speed.spec.ts` (slow group) unaffected.
- Accessibility: axe zero serious/critical with the label shown (SPEC-11); text contrast as the shown list (A-3).
- No layout overflow at 1280 × 720 (SPEC-10).

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run e2e -- e2e/review-bluff.spec.ts` (opens the scripted showdown scene as a user sees it); in the app, `npm run dev` and play to a showdown where a bot bets a missed draw on the river
- New tests: `tests/table/bluff-labels.acceptance.test.ts` → SPEC-01, 02, 04, 05, 06, 07;
  `tests/ui/review-bluff.acceptance.test.tsx` → SPEC-08, 09; `tests/advice/ranges.test.ts` (unit) → SPEC-03;
  `e2e/review-bluff.spec.ts` → SPEC-10; `e2e/a11y-sweep.spec.ts` new test → SPEC-11 (locked file, additive, Q-2,
  lock owner TASK-13.11; already unlocked under TASK-13.11 — the builder does not run unlock).
- Re-pins of locked tests: none (prototype, §3). If the builder finds one, it is a sendback, not a silent edit.
- Run `npm test`, `npm run e2e` and `npm run test:slow` strictly one at a time, never overlapping each other or a
  background run. Expected opt-in slow failure: `check-styles-three-seats` only (TASK-16.7); never edit it.
- Judge end-to-end: run `npm run e2e -- e2e/review-bluff.spec.ts e2e/a11y-sweep.spec.ts` and look at the
  `'review-bluff'` scene: the line "Ben bluffed the river with a missed flush draw." sits right below "Ben showed ·
  King high"; then run `npx vitest run tests/table/bluff-labels.acceptance.test.ts tests/ui/review-bluff.acceptance.test.tsx tests/advice/ranges.test.ts`.

## 11. Open questions
None. Resolved in `doit/TASK-18.1/qa.md`:
- Q-1 → no label for a board-made straight or flush the range model calls Draw; only a draw that truly missed (no
  straight, no flush in the bot's seven cards) is labelled (D-3).
- Q-2 → yes, one additive test in `e2e/a11y-sweep.spec.ts` calling
  `checkState(page, 'table:review-bluff-label', 'real')` (D-4). Lock owner TASK-13.11; the file is already unlocked
  under TASK-13.11, so the builder does not run unlock.

## 12. Clarifications log
See `doit/TASK-18.1/qa.md`.
