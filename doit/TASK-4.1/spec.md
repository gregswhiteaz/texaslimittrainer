# Spec: TASK-4.1 — Follow every action of the hand in an action log

Status: READY (approved 2026-11-29, autopilot)
Task: TASK-4.1 · Parent/epic: TASK-4 · Requirements: REQ-023 (.1, .2, .3) · Dream: limit-holdem-trainer

## 1. Summary
The Table screen gets an "Action log" panel in the right-hand column (storyboard Table). It lists every action
of the current hand in order ("Ava posts small blind $2", "You raise to $8", "Ben calls $4"), with one entry per
dealt street showing the new board cards and the pot ("Flop: K♠ 9♦ 4♣ (pot $26)"). The entries come from a
pure formatter over the hand's public history: the action records, the board and the uncalled-bet return. The
formatter never receives hole cards. The log is derived from the current hand, so it is empty between hands
and starts again with the next hand's blind posts. Collapse/expand and its persistence are TASK-4.3.

## 2. Scope
- In scope:
  - `src/table/action-log.ts`: the pure formatter (`logEntries`), `actionLog(table)` and `boardCardText`.
  - `src/ui/table/ActionLog.tsx`: the panel. `Table.tsx` renders it in the right column whenever the review panel
    is not rendered (D-2, approved by Q-1).
  - CSS for the panel: the same 400 px column box as the review panel, scrolling inside itself.
  - Add the new copy to the TASK-3.19 English copy list (`tests/ui/table-copy.ts`).
  - Tests: formatter unit tests (including the no-leak regression), headless acceptance tests (storyboard hand,
    1,000 seeded hands, the hand change), an SSR render acceptance test and one Playwright spec.
- Not doing:
  - No collapse/expand control and no persistence (TASK-4.3). No button is added, so the TASK-3.17 button counts
    stay the same.
  - No "Hand #133 · you are in the cutoff" first line (it is in the storyboard but not in AC#1; the header already
    shows the hand number).
  - No showdown, "shows", "wins", uncalled-bet-returned or "Hand over" entries. The log lists actions and
    street changes only. The result block stays as it is.
  - No live region (`aria-live` / `role="log"`): at Rapid speed it would read out every bot action (A-5).
  - No colour per suit and no card art in the log. Cards are plain text.
  - No engine, bot, advice or `table-view.ts` change. The seat action line (`lastActionText`) is unchanged.
  - No layout work below 1280 px wide (as TASK-3.29).
- Scope budget: files=9, lines=850

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | Entries for the user use "You" and the base verb ("You post big blind $4", "You fold", "You check", "You call $4", "You bet $8", "You raise to $8"). Bots use the third person ("Ben posts / folds / checks / calls / bets / raises to"). | yes | AC#1 fixes "You raise to $8". The rest follows English grammar. | "You posts" (ungrammatical) |
| A-2 | A Ten is written "10" ("10♥"). Suits are ♣ ♦ ♥ ♠ (U+2663, U+2666, U+2665, U+2660), with one space between cards. | yes | The big-index card faces print "10" (`src/ui/cards/card-art.ts:37-51`). The storyboard spacing is "K♠ 9♦ 4♣". | "T♥" (engine notation, `src/engine/cards.ts:8`) |
| A-3 | A blind entry shows the chips actually posted (`added`). A short stack's blind reads "Ava posts small blind $1" plus the all-in mark. All other entries show `amount` (call = chips added, bet = bet size, raise = the "to" total, `src/engine/hand.ts:49-60`). | yes | The record keeps the full blind as `amount` even when less was posted (`src/engine/hand.ts:234-236`). Showing $2 would overstate the chips and break the pot sum. | Always the full blind size |
| A-4 | The pot on a street entry is the chips put in on all earlier streets. Streets that are dealt with no more betting (an all-in runout, D-7, or the blinds-all-in deal-out, D-2) also subtract the uncalled bet given back (`result.returned`). This equals the table's pot line (`potTotal`, `src/table/table-view.ts:175-179`) at that moment. | yes | The engine returns the unmatched top bet only when betting is over (`gather`, `src/engine/hand.ts:465-497`), so later streets are dealt with the smaller pot. | Ignore the return (the runout streets would show $2 more than the felt) |
| A-5 | The list is a plain `<ol>` with no live region. The panel is a `<section>` named by its "Action log" `h2` (role region, not complementary). | yes | Five locked e2e specs query `getByRole('complementary')` with no name and expect only the review panel (`e2e/branded-table.spec.ts:201`, `e2e/review-badge.spec.ts:176`, `e2e/review.spec.ts:88`, `e2e/review-numbers.spec.ts:95`, `e2e/bust-continue.spec.ts:31`). A live region would be very noisy at Rapid. | `<aside>` (breaks those specs); `role="log"` |
| A-6 | The entry list scrolls inside the panel. After each render that changes the entries, a layout effect scrolls it to the newest entry. When (and only when) the list overflows, the effect sets `tabindex="0"` on it; otherwise it removes the attribute. It does this on the DOM node, not through React state. The same check runs on window resize. | yes | axe `scrollable-region-focusable` (serious) needs a scrolling region to be focusable. The TASK-3.17 tab test requires every tab stop to be a native control (`e2e/table-controls.spec.ts:119-122`), and it runs on a short preflop log, which doesn't scroll. TASK-3.29 A-3 uses the same "focusable only when it scrolls" rule. `react-hooks` recommended (`eslint.config.js:32`) flags setState in an effect. | Always `tabindex=0` (breaks TASK-3.17); measured React state |
| A-7 | Between hands (`table.hand === null`) and before the first deal the panel shows its heading and an empty list. | yes | The column stays put, so nothing jumps when the next hand deals. | Hide the panel when it's empty |
| A-8 | The 1,000-hand check (AC#4) is headless: the session functions with the default config (speed Rapid), and the user checks, else calls, else folds. A probe ran 1,000 such hands in about 2 s (it saw 41 all-ins, 50 returns and 21 runouts). So the test sits in the normal suite as a `.acceptance.test.ts` with a 30 s timeout. | yes | The log is a pure function of the hand state, and bot pacing never changes the state (`src/table/session.ts:574-606`). Per the standing rule, a correctness check that runs in seconds stays in `npm test`. | Opt-in slow group; a Playwright run of 1,000 hands |

## 3. Current system
- Engine history: `HandState.actions` holds the blinds first, then every applied action
  (`src/engine/hand.ts:53-61, 108-109`). Each record is `{ street, seat, type, amount, added }`. For a call,
  `amount` is the chips added (`src/engine/hand.ts:49`), so the big blind completing to $8 is "Ben calls $4"
  (codebase answer to the AC#1 note). `forceFold` writes the same kind of fold record (`:753-778`).
  `HandState.board` grows 0 → 3 → 4 → 5. During a runout all the remaining streets are dealt in one step,
  together with the result (`endRound`, `src/engine/hand.ts:615-662`). `result.returned` is the uncalled part of
  the top bet (`:76-77`).
- Public view: `playerView` copies `actions`, `board` and each player's public fields, including
  `startingStack`, by name (`src/engine/player-view.ts:56-98`). The table reads the hand only through it
  (`src/table/table-view.ts:226-229`).
- Money: `amountText(n, unit)` and `amountUnit(config)` (`src/table/money.ts:20-26`) give "$1,240" for cash and
  "1,500" for a sit-and-go.
- Names: `TableState.seats[].name` with `kind: 'user'` for "You" (`src/table/session.ts:69-82`). Names change only
  in `nextHand` (bot replacement, `:627-668`), so they are stable within a hand. `nextHand` sets `hand: null` and
  `handNumber + 1` (`:660-668`), and `dealHand` creates the next hand's blinds (`:559-571`).
- Layout: `.table-layout` is a flex row, `.table-main` is `flex: 0 1 832px`, and the review panel is `flex: 0 0
  400px` with `max-height: calc(100vh - 106px)` (`src/ui/styles.css:1190-1199, 1248-1263`). At 1280 the content
  is 1264 px wide, so 832 + 16 + 400 = 1248 fits. `TableView` renders the review panel after `.table-main` when
  `!leaving && review?.open === true && review.entries !== null` (`src/ui/table/Table.tsx:409-517`).
- Storyboard: `dreams/limit-holdem-trainer/storyboards/Table.dc.html:74-79, 99`. The right `aside` holds the
  "Action log" h2 and the entry lines.
- Scripted hand 133: `tests/support/table-scenarios.ts:39-152`. `FLOP_BET` is exactly AC#1's point.
  `SHOWDOWN` continues through the turn (2♥) and the river (7♣). Probe values: the flop pot is $26, the turn
  pot $38 and the river pot $54. `dealHand(nextHand(SHOWDOWN), SCENARIO_CODE)` is hand 134, with Ben on the
  small blind and Cal on the big blind.
- Tests: `npm test` = Vitest with coverage over `tests/**`, including `*.acceptance.test.*`
  (`package.json` scripts). `npm run e2e` = Playwright, Chromium and WebKit, 1280x720 (`playwright.config.ts:3-15`).
- Locked tests of other tasks, with the edit each needs:
  - `tests/ui/table-copy.ts` (TASK-3.19 support file, NOT in any task's `locked_tests`, so no unlock is needed;
    its maintenance rule at `:3-4` says a story that adds Table copy adds entries). **Additive edit only, no
    existing entry changed:** add `'action-log': ['Action log']` and the `'log-entry'` templates
    (§5), add a `boardCard` placeholder, add `'action-log'` to `BASE`, and add `'log-entry'` to `DECISION` and
    `HAND_OVER`. `tests/ui/english-copy.acceptance.test.tsx` (TASK-3.19, locked) needs **no edit**. Its second
    test still finds `Pot $30` (`/^Pot \$\d+$/` doesn't match "(pot $26)").
  - **No edit, must stay green:**
    - `tests/ui/table.acceptance.test.tsx:31-41` (TASK-3.1/3.17): 6 buttons on a seated table, no other
      control, no `data-card`.
    - `tests/ui/side-pots.acceptance.test.tsx:52-56` (greedy status block; the log uses `<ol>`/`<li>` with no
      `aria-label` "Winners"/"Pots" and no `data-pot`/`data-seat`).
    - `tests/ui/money-format.acceptance.test.tsx:67` and `e2e/money-format.spec.ts:33` (TASK-3.19: no `$` in
      a sit-and-go).
    - `e2e/side-pots.spec.ts:28` (`/^Pot \$/`).
    - `e2e/hint.spec.ts:7` and `tests/ui/hint-toggle.acceptance.test.tsx:37` (no "limit/left/remaining" words).
    - `e2e/table-controls.spec.ts:87-128` (TASK-3.17 native tab stops, A-6).
    - `e2e/branded-table.spec.ts` (TASK-3.16: fits 1280x720; with the review open the log isn't rendered; the
      table keeps its width because both columns are 400 px).
    - `e2e/crowded-result.spec.ts` (TASK-3.29: overflow checks are scoped to the result band).
    - `e2e/random-seat.spec.ts:79` (`li[data-seat]` page-wide; log items carry no `data-seat`).
    - The 5 complementary-role specs in A-5.
- Existing code to reuse:
  - `src/table/money.ts` → `amountText`, `amountUnit`.
  - `src/engine/player-view.ts` → `playerView` (the public history source).
  - `src/engine/cards.ts` → `cardRank`, `cardSuit`.
  - `src/table/table-view.ts:175` → `potTotal` (in the AC#4 test, as the independent pot oracle).
  - `tests/support/table-scenarios.ts` → `FLOP_BET`, `SHOWDOWN`, `STORYBOARD_HISTORY`, `SCENARIO_CODE`, `play`,
    `fixedDeck`, `SIT_AND_GO_DEALT`, `REVIEW_DEE_MUCKS`.
  - `e2e/support/table-harness-bundle.ts` → `buildTableScenes`, `openTableScene`, `stubReplayWords`. Existing
    scenes `flop-bet`, `ten-seat-nine-rows` (held, review closed, 10 seats), `ten-seat-review` and
    `sit-and-go-dealt`, so no new scene is needed.
  - `e2e/support/table-locators.ts` → `box`, `checkOrCall`, `nextTurnPaused`, `tableSection`, `header`.
  - `e2e/support/axe.ts` / `e2e/support/paused-clock.ts` → `expectNoSeriousAxeViolations`,
    `axeWithPausedClock`, `installPausedClock`, `runUntil`.
  - `src/ui/styles.css:1248-1263` → copy the `.review-panel` box values (don't change that rule).

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | The formatter takes only public history (`actions`, `board`, each seat's `startingStack`, optional `returned`), so hole cards can't reach it by type. `actionLog(table)` builds that from `playerView(table.hand, userSeat)` plus `table.hand.result?.returned`. | Take `HandState` (it carries every hole card and the deck) | The no-leak property holds by construction. A regression test still checks it (SPEC-07). | no | n/a |
| D-2 | Placement: the log takes the right-hand column (400 px, the review panel's box) whenever the review panel is not rendered. While the review panel is open it takes that column and the log is not rendered. Closing the review brings the log back. | (b) Log and review stacked in one column, splitting the height; (c) log under the table (the page would no longer fit 720 px high); (d) log only while a hand is in progress | It matches the storyboard, leaves the 832 px table column and every TASK-3.16/3.28/3.29 geometry untouched, and the review covers the finished hand anyway. | yes | Q-1 (a), auto-accepted 2026-11-29 |
| D-3 | All-in mark: an action that leaves the seat's stack at 0 gets the suffix " all-in", e.g. "You call $3 all-in", "Dee raises to $6 all-in", "Ava posts small blind $1 all-in". | (b) "(all-in)" in brackets; (c) mirror the action bar ("calls all-in $3", "raises all-in to $6", `src/table/action-bar.ts:32-46`); (d) no mark | AC#2 needs "call all-in" named as that action with its amount. A suffix leaves every non-all-in entry identical to the storyboard wording. | yes | Q-2 (a), auto-accepted 2026-11-29 |
| D-4 | Entry wording, as in the storyboard and the task: "{Name} posts small blind {amt}", "posts big blind {amt}", "folds", "checks", "calls {amt}", "bets {amt}", "raises to {amt}"; street entries "Flop: c1 c2 c3 (pot {amt})", "Turn: c4 (pot {amt})", "River: c5 (pot {amt})". | — | Fixed by AC#1/AC#3 and the task description. | no | task text |

## 5. Design

### Files to create / modify
- `src/table/action-log.ts` — new: `ActionLogEntry`, `PublicHandHistory`, `logEntries`, `actionLog`, `boardCardText`
- `src/ui/table/ActionLog.tsx` — new: the panel
- `src/ui/table/Table.tsx` — render `ActionLog` in `.table-layout` when the review panel isn't rendered
- `src/ui/styles.css` — `.action-log` rules
- `tests/ui/table-copy.ts` — new copy ids, placeholder and scene lists (TASK-3.19 list)
- `tests/table/action-log.test.ts` — new: unit (SPEC-02, 03, 06, 07, 08)
- `tests/table/action-log.acceptance.test.ts` — new: SPEC-01, 04, 05
- `tests/ui/action-log.acceptance.test.tsx` — new: SPEC-09
- `e2e/action-log.spec.ts` — new: SPEC-10

### Components, interfaces and data
`src/table/action-log.ts` (imports only `../engine/*`, `./money`, `./session` types):
```ts
export type ActionLogEntry =
  | { readonly kind: 'action'; readonly seat: SeatNumber; readonly type: ActionRecord['type'];
      readonly amount: number; readonly allIn: boolean; readonly text: string }
  | { readonly kind: 'street'; readonly street: 'flop' | 'turn' | 'river';
      readonly cards: readonly Card[]; readonly pot: number; readonly text: string };
/** Public facts only: no hole cards, no deck (D-1). */
export interface PublicHandHistory {
  readonly actions: readonly ActionRecord[];
  readonly board: readonly Card[];
  readonly players: readonly { readonly seat: SeatNumber; readonly startingStack: number }[];
  readonly returned?: { readonly seat: SeatNumber; readonly amount: number };
}
export interface LogSeat { readonly seat: SeatNumber; readonly name: string; readonly isUser: boolean }
export function boardCardText(card: Card): string;            // 'K♠', '10♥'
export function logEntries(history: PublicHandHistory, seats: readonly LogSeat[], unit: AmountUnit): ActionLogEntry[];
export function actionLog(table: TableState): ActionLogEntry[]; // [] when table.hand === null
```
- `amount` on an action entry is the record's `amount`, or `added` for blinds (A-3). `logEntries` throws
  `RangeError('Seat <n> has no name')` for a seat that isn't in `seats`. That can't happen through `actionLog`.
- `ActionLog({ entries }: { entries: readonly ActionLogEntry[] })` renders:
  ```html
  <section class="action-log" aria-labelledby="action-log-heading">
    <h2 id="action-log-heading">Action log</h2>
    <ol class="action-log-entries"><li data-log-entry="action|street">{text}</li>…</ol>
  </section>
  ```
  Each `li` has a single text child. The `ol` ref gets the A-6 layout effect (scroll to the end, toggle
  `tabindex`, plus a resize listener that is removed on unmount).
- `Table.tsx`: `const showReview = !leaving && review?.open === true && review.entries !== null;`. Render
  `{showReview ? <ReviewPanel …/> : <ActionLog entries={actionLog(table)} />}` in place of the current review
  conditional.
- CSS: `.action-log` gets the box values of `.review-panel` (`flex: 0 0 400px; box-sizing: border-box;
  max-height: calc(100vh - 106px); margin-top: 12px; padding: 16px; background #1a1d22; border 1px solid #343a43;
  border-radius 10px; display flex column; gap 8px`). The `h2` is 15px/600 with margin 0. `.action-log-entries`
  has `list-style: none; margin 0; padding 0; overflow-y: auto; min-height: 0`. Each `li` is 13px, colour
  `#c9ced6`, `padding: 4px 0`, `border-bottom: 1px solid #2a2f37` and `overflow-wrap: anywhere`. These are the
  storyboard values. `#c9ced6` on `#1a1d22` passes AA.

### Rules and algorithms
- Action text, by record type (`{amt}` = `amountText(amount, unit)`; bot / user form, A-1):
  `small-blind` "{N} posts small blind {amt}" / "You post small blind {amt}"; `big-blind` "… posts big blind {amt}" /
  "You post big blind {amt}"; `fold` "{N} folds" / "You fold"; `check` "{N} checks" / "You check"; `call` "{N} calls
  {amt}" / "You call {amt}"; `bet` "{N} bets {amt}" / "You bet {amt}"; `raise` "{N} raises to {amt}" / "You raise
  to {amt}". If `allIn`, append " all-in" (D-3, approved by Q-2).
- `allIn`: walk the records keeping each seat's stack (`startingStack − Σ added` so far). An entry is all-in when
  its `added > 0` and the stack after it is 0.
- Street entries: dealt streets come from `board.length` (≥ 3 flop, ≥ 4 turn, = 5 river). Cards are `board[0..3)`,
  `[3]` and `[4]`. Text: `Flop: ${cards.map(boardCardText).join(' ')} (pot ${amt})`, likewise `Turn:` / `River:`.
- Order: emit the action entries in record order. Just before the first record whose street is later than the
  last street emitted, emit every dealt street entry up to and including that record's street. After the last
  record, emit any dealt street entries not yet emitted (runout).
- Pot of street X = Σ `added` of the records on streets before X, minus `returned.amount` when `returned` is set
  and no record is on X or later (A-4).
- Worked examples (default seats 1 Ava, 2 Ben, 3 Cal, 4 Dee, 5 You, 6 Eli; $4/$8):
  - Storyboard `SHOWDOWN`: "Ava posts small blind $2", "Ben posts big blind $4", "Cal folds", "Dee folds", "You
    raise to $8", "Eli calls $8", "Ava folds", "Ben calls $4", "Flop: K♠ 9♦ 4♣ (pot $26)", "Ben bets $4", "You call
    $4", "Eli calls $4", "Turn: 2♥ (pot $38)", "Ben checks", "You bet $8", "Eli folds", "Ben calls $8", "River: 7♣
    (pot $54)", "Ben checks", "You check".
  - `ALL_IN_HAND`: stacks [160,160,160,160,7,160], button 6, `fixedDeck({})`, then
    `play(…, '3:fold 4:call 5:call 6:fold 1:call 2:check 1:check 2:bet 4:raise 5:call 1:fold 2:call 2:check
    4:check 2:check 4:check')`. Entries: "Ava posts small blind $2", "Ben posts big blind $4", "Cal folds", "Dee calls
    $4", "You call $4", "Eli folds", "Ava calls $2", "Ben checks", "Flop: 5♦ 5♥ 5♠ (pot $16)", "Ava checks", "Ben bets
    $4", "Dee raises to $8", "You call $3 all-in", "Ava folds", "Ben calls $4", "Turn: 6♦ (pot $35)", "Ben checks",
    "Dee checks", "River: 6♠ (pot $35)", "Ben checks", "Dee checks".
  - `RUNOUT_HAND`: stacks [160,160,160,160,6,160], button 6, `fixedDeck({})`, then `'3:fold 4:fold 5:call 6:fold
    1:fold 2:check 2:bet 5:call'`. Ben gets $2 back (`returned`). The last entries are "Flop: 5♦ 5♥ 5♠ (pot $10)",
    "Ben bets $4", "You call $2 all-in", "Turn: 6♦ (pot $14)", "River: 6♠ (pot $14)".

### Error handling and configuration
- No user input. The only throw is the `RangeError` above, for a programming error. No settings and no storage.

## 6. Behaviour specification

### SPEC-01: Storyboard hand 133 up to Ben's flop bet logs the AC#1 entries
- Verifies: AC#1, DoD#1
- Behaviour: Given `FLOP_BET` (hand #133, $4/$8 6-max), When `actionLog(FLOP_BET)` is read, Then the texts are
  exactly ["Ava posts small blind $2", "Ben posts big blind $4", "Cal folds", "Dee folds", "You raise to $8", "Eli
  calls $8", "Ava folds", "Ben calls $4", "Flop: K♠ 9♦ 4♣ (pot $26)", "Ben bets $4"]. Over every state of
  `STORYBOARD_HISTORY`, each state's texts start with the previous state's texts (entries are only appended).
- Verification: acceptance `tests/table/action-log.acceptance.test.ts::storyboard hand 133 logs every action up to Ben's flop bet in order`

### SPEC-02: Each action type is appended with its player and exact amount, including a call all-in
- Verifies: AC#2, DoD#1
- Behaviour: Given `ALL_IN_HAND` (§5), When each move is applied one at a time, Then after each move the log is
  the previous log plus that action's entry (and a street entry where a street was dealt). At the end the texts
  equal the §5 `ALL_IN_HAND` list. The `allIn` flag is true only on "You call $3 all-in". The same hand with
  `unit: 'chips'` reads "Dee raises to 8" and "You call 3 all-in".
- Verification: unit `tests/table/action-log.test.ts::a scripted hand logs a check, bet, call, raise, fold and call all-in with exact amounts`

### SPEC-03: Flop, turn and river entries carry their cards and pot between the streets' actions
- Verifies: AC#3, DoD#1
- Behaviour: Given storyboard `SHOWDOWN`, When the log is read, Then the texts equal the §5 `SHOWDOWN` list. The
  Flop entry is index 8 (right after "Ben calls $4" and right before "Ben bets $4"), the Turn entry is index 12
  and the River entry is index 17. Each street entry's `cards` has 3, 1 and 1 cards, and its `pot` is 26, 38 and
  54. These equal `potTotal(playerView(…))` of the first `STORYBOARD_HISTORY` state with that board length.
- Verification: acceptance `tests/table/action-log.acceptance.test.ts::flop turn and river entries show their cards and the pot between streets`

### SPEC-04: 1,000 seeded Rapid hands: the log equals the engine history
- Verifies: AC#4, AC#3, AC#2, DoD#1
- Behaviour: Given `seatSession()` (speed `rapid`, asserted) and 1,000 hands dealt with
  `replayCodeFromWords([0x4a110c, 1, 2, i])`, i = 1..1000. Between hands: `nextHand`, then `rebuy` if
  `userBusted`. Bots go through `stepBot`; the user checks, else calls, else folds. While playing, the test
  records `potTotal(playerView(hand, userSeat))` at the first state where the board reaches 3, 4 or 5 cards with
  the hand still running. When each hand ends, Then:
  - (a) the action entries' `(seat, type, amount)` equal `hand.actions` in order, with blinds using `added`;
  - (b) each action text equals the test's own template for that record, using `table.seats` names, dollars and
    " all-in" when the seat's stack after the record is 0;
  - (c) there is one street entry per dealt street (0, 1, 2 or 3 for a board of 0, 3, 4 or 5 cards), named in
    order, with `cards` equal to the matching board slice;
  - (d) each street entry sits right before the first record of its street, or after the last record when that
    street had none;
  - (e) each street pot equals the recorded `potTotal`, or for a street dealt in the final step (runout) the sum
    of `result.awards` amounts;
  - (f) the run includes at least one all-in, one `returned` and one runout.

  It runs in the normal suite (A-8).
- Verification: acceptance `tests/table/action-log.acceptance.test.ts::1,000 seeded rapid hands log exactly the engine history with one entry per dealt street`

### SPEC-05: A new hand clears the log and starts with its blind posts
- Verifies: AC#5, DoD#1
- Behaviour: Given `actionLog(SHOWDOWN)` (hand 133, 20 entries), When `nextHand(SHOWDOWN)` runs, Then
  `actionLog` is `[]`. When `dealHand(…, SCENARIO_CODE)` then starts hand 134, Then its log has exactly
  `hand.actions.length` entries plus the street entries for the 0 board cards, i.e. 2. They are "Ben posts small
  blind $2" and "Cal posts big blind $4", and no hand-133 entry remains.
- Verification: acceptance `tests/table/action-log.acceptance.test.ts::hand 134 starts with an empty log holding only its own blind posts`

### SPEC-06: Runout and short-blind edges
- Verifies: AC#3, AC#2
- Behaviour: Given the three edge hands below, When logged, Then:
  - Given `RUNOUT_HAND` (§5), When logged, Then the last five texts equal the §5 list. Turn and River each show
    pot $14 (the $2 return subtracted) and follow "You call $2 all-in".
  - Given a hand where seat 1 starts with $1 (small blind $2) and every other seat folds to the big blind, When
    logged, Then entry 0 is "Ava posts small blind $1 all-in" with `amount` 1 and `allIn` true. Every street the
    engine deals is still logged, with the pot equal to the sum of `added` minus any return.
  - Given `boardCardText` for Ten of hearts and Ace of spades, Then the texts are "10♥" and "A♠".
- Verification: unit `tests/table/action-log.test.ts::runouts subtract the returned bet, short blinds show chips posted, tens read 10`

### SPEC-07: No-leak regression — only board cards ever appear
- Verifies: AC#4, DoD#1
- Behaviour: Given `REVIEW_DEE_MUCKS` (a mucked hand), `SHOWDOWN` (Ava and Eli folded) and every hand of
  SPEC-04's loop, When the log texts are scanned for card tokens (`/(10|[2-9JQKA])[♣♦♥♠]/g`), Then every token is
  `boardCardText` of a card on that hand's board, so no folded, mucked or shown hole card (nor the user's own)
  appears. `PublicHandHistory` has no hole-card field: a type test (`// @ts-expect-error` on passing
  `holeCards`) keeps it that way.
- Verification: unit `tests/table/action-log.test.ts::the log never shows a hole card, only board cards`

### SPEC-08: Sit-and-go amounts are chips without $
- Verifies: AC#2
- Behaviour: Given `SIT_AND_GO_DEALT`, When `actionLog` is read, Then entry 0 is "Ava posts small blind 10" and
  entry 1 is "Ben posts big blind 20", and no text contains "$". Given a cash pot of 1240, Then the street text
  contains "(pot $1,240)".
- Verification: unit `tests/table/action-log.test.ts::sit-and-go entries use plain chips and cash amounts are grouped`

### SPEC-09: The Table screen shows the log in the right column, replaced by an open review
- Verifies: AC#1, AC#5, DoD#1
- Behaviour: Given `renderToString(<TableView table={FLOP_BET} …/>)`, Then the markup has one
  `<section class="action-log" aria-labelledby="action-log-heading">`. Its `h2` text is "Action log", and its
  `li[data-log-entry]` texts equal SPEC-01's list. The section comes after `.table-main` inside `.table-layout`
  and has no `<button>`. Given `SHOWDOWN` with `review={{ entries: [], open: true }}`, Then there is no
  `action-log` section, and the review `aside` is there. With `open: false` the log is back with 20 entries. Given
  `seatSession()` (no hand), the section has the heading and an empty `ol`. Given `dealHand(nextHand(SHOWDOWN),
  SCENARIO_CODE)`, the rendered entries are exactly the two hand-134 blind posts. `english-copy` stays green
  with the copy-list edit.
- Verification: acceptance `tests/ui/action-log.acceptance.test.tsx::the table renders the action log beside the table and hides it under an open review`

### SPEC-10: Browser flow in Chromium and WebKit: placement, scrolling, hand change, axe, no network
- Verifies: AC#1, AC#5, DoD#7, DoD#8, DoD#12
- Behaviour: At 1280x720 in each project:
  - (a) Scene `flop-bet`: `getByRole('region', { name: 'Action log' })` is visible, and its list items' texts equal
    SPEC-01's list. The region's box is inside the window, its left edge is ≥ the Table region's right edge, and its
    width is 400 ± 1. `.table-main` is 832 ± 1 px wide (the TASK-3.16 table column is unchanged). The list has no `tabindex`. Axe finds no serious or
    critical violation.
  - (b) Scene `ten-seat-nine-rows` (10 seats, check-down, review closed): the list's `scrollHeight >
    clientHeight`, it has `tabindex="0"`, its last item lies inside the list's visible box (±0.5), the region's
    bottom is ≤ 696, the page has no horizontal or vertical scroll, and axe is clean.
  - (c) Scene `ten-seat-review`: no Action log region is shown.
  - (d) Scene `sit-and-go-dealt`: the first two entries are "Ava posts small blind 10" and "Ben posts big blind 20".
  - (e) Live app with stubbed replay words `[0x9e3779b9, 1, 2, 3]` and a paused clock: play hand 1 to the end with
    `checkOrCall`, click "Deal next hand" (closing the review first if needed). When the header ends with
    "Hand #2" and the user is next to act, the first two entries match `/^(\S+ posts|You post) small blind \$\d+$/`
    and `/^(\S+ posts|You post) big blind \$\d+$/`. The count of `li[data-log-entry="action"]` equals the Table
    region's `data-action-count`.
  - (f) Every request goes to the app's own origin.

  DoD#12 doesn't apply yet (no service worker, E13-S07). The log is part of the Table screen and needs no network.
- Verification: acceptance `e2e/action-log.spec.ts::the action log sits beside the table, scrolls, clears for the next hand and is axe clean`

### SPEC-11: Quality gates
- Verifies: DoD#2, DoD#3, DoD#4, DoD#5, DoD#6, DoD#9, DoD#10, DoD#11
- Behaviour: `npm run lint`, `npm run typecheck` and `npm test` exit 0, and coverage thresholds hold.
  `src/table/action-log.ts` imports nothing from `src/ui`, and no engine/bots/advice/stats file changes. Some DoD
  items don't apply: DoD#3 (the golden-spot suite still runs in `npm test` and passes), DoD#6 (no
  engine/bot/advice change), DoD#9 (no strategy content). CI is green on the branch. The story doc is
  published by the docs stage.
- Verification: command `npm run lint && npm run typecheck && npm test && git diff --quiet main -- src/engine src/bots src/advice src/stats tests/ui/english-copy.acceptance.test.tsx`

## 7. Edge cases
- No hand yet / between hands: SPEC-05, SPEC-09 (empty list, A-7).
- Fold-out preflop (no street entries): SPEC-04 (board 0 → 0 street entries); SPEC-05.
- Runout after an all-in, with the uncalled bet returned: SPEC-06, SPEC-04(e/f).
- Blinds all-in and dealt out at once (D-2 in the engine): SPEC-06 (second bullet).
- Short all-in call, bet or raise: SPEC-02, SPEC-04(b).
- Forced fold on leaving (`forceFold`, REQ-004.8): it writes a normal fold record, which is logged as "You fold".
  Covered by SPEC-04's rule (a); no special handling.
- Long hands at 10 seats (44 entries): SPEC-10(b). Long names (up to 40 characters) wrap inside the 400 px column
  (`overflow-wrap: anywhere`), and no horizontal scroll is checked in SPEC-10(b).
- Bot replaced between hands: names come from the current `table.seats`, which change only in `nextHand`, when
  the log is already empty (SPEC-05).
- Review open, grading pending (`entries === null`): the review isn't rendered, so the log shows (SPEC-09 rule).
- Concurrency, permissions, storage, invalid input: N/A (pure render of state).

## 8. Security considerations
- No trust boundary is added. Names come from the session config, which `isSeatName` validates
  (`src/table/session.ts:318-326`). React renders them as text, never as HTML.
- No hole cards reach the formatter (D-1, SPEC-07). The replay code isn't used. No storage, no new dependency,
  no network, no randomness.

## 9. Non-functional
- The formatter is O(actions) per render (≤ about 60 records). SPEC-04 does 1,000 hands with a log on each step
  and runs in a few seconds (probe: 2 s for the hands alone).
- Layout at 1280x720: the log column is 400 px and ends ≥ 24 px above the window bottom. The table column stays
  832 px (SPEC-10).

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run dev`. Start a cash game and watch the Action log on the right list each blind, action and
  street as bots act at Rapid. Finish a hand: the review replaces the log. Deal the next hand: the log starts with
  its blind posts. E2E: `npx playwright test e2e/action-log.spec.ts e2e/branded-table.spec.ts
  e2e/table-controls.spec.ts e2e/crowded-result.spec.ts e2e/money-format.spec.ts`.
- New tests:
  - `tests/table/action-log.acceptance.test.ts` → SPEC-01, 03, 04, 05
  - `tests/table/action-log.test.ts` → SPEC-02, 06, 07, 08
  - `tests/ui/action-log.acceptance.test.tsx` → SPEC-09
  - `e2e/action-log.spec.ts` → SPEC-10
  - `ALL_IN_HAND` / `RUNOUT_HAND` are built inside `tests/table/action-log.test.ts` from `play` and `fixedDeck`.
    Don't add them to the shared scenarios.
- Builder: write probes only in the scratchpad or holdout, never in the repo.
- Judge scenario:
  1. Run the new and listed locked specs in both browsers.
  2. In `npm run dev`, play 10+ hands at Rapid, including a 10-player game. Check that the log matches the seat
     action lines and the felt pot at each street, never shows a folded or mucked card, scrolls to the newest
     entry, and is replaced by the review and restored after Close review.
  3. Play a sit-and-go hand: no "$" in the log.

## 11. Open questions
None. Q-1 and Q-2 are answered (see §12).

## 12. Clarifications log
See `doit/TASK-4.1/qa.md`.
- Q-1 (2026-11-29, autopilot): (a) the log takes the right column; the open review panel replaces it; Close review brings it back (D-2).
- Q-2 (2026-11-29, autopilot): (a) all-in actions end with " all-in", e.g. "You call $3 all-in" (D-3).
- Correction: `tests/ui/table-copy.ts` is not in any task's `locked_tests`; the builder edits it directly, additive only.
