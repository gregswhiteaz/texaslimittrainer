# Spec: TASK-5.2 — Leave a busted bot's seat empty for the rest of the sit-and-go

Status: READY (approved 2026-11-29)
Task: TASK-5.2 · Parent/epic: TASK-5 · Requirements: REQ-008.4, REQ-047.6 · Dream: limit-holdem-trainer

## 1. Summary
In a sit-and-go, a bot whose stack is 0 at the end of a hand now leaves. Its seat stays empty for the rest of
the session. The next hand is dealt only to the seats that have chips, and the button and blinds skip the empty
seats using the engine's TASK-1.16 rule (`nextButton`, `src/engine/hand.ts:222`). The Table shows an empty seat
with no name, style, stack or card back. Hand records list only the seats dealt in, so the leak position groups
and the review count only those seats. The interim TASK-3.21 `'stopped'` step and `sitAndGoStopped` are
removed. They are replaced by a narrower `'over'` step for the two cases TASK-5.7 will finish: the user is on 0,
or one player holds all the chips. A stored sit-and-go with an empty seat now passes the record check and can
be resumed.

## 2. Scope
- In scope:
  - `src/table/session.ts`:
    - New `sitAndGoEmptySeat(table, seat)` and `sitAndGoOver(table)`.
    - `NextStep` swaps `'stopped'` for `'over'`.
    - `dealHand` deals only the live seats in a sit-and-go.
    - `nextHand` moves the sit-and-go button with `nextButton`.
    - `completedHand.seats` lists only the dealt-in seats.
    - `nextHandDelay` uses `sitAndGoOver`.
    - `sitAndGoStopped` and the "has stopped" error are removed.
  - `src/table/session-record.ts`: `parseSessionRecord` accepts stack 0 for any sit-and-go seat. The doc
    comment on `SessionRecordSeat.stack` is updated to match.
  - `src/table/table-view.ts`:
    - `SeatView.empty?: true`, and the field values an empty seat gets.
    - Seat slots are counted over every config seat, and the user's position name over the seats dealt in.
  - `src/ui/table/Table.tsx`, `src/ui/styles.css`:
    - An empty seat is drawn as a blank seat outline (Approved by Q-1).
    - No "Deal next hand" button while `sitAndGoOver`.
  - `src/ui/table/useTableSession.ts`: `dealAfterDone` uses `sitAndGoOver`.
  - Edits to locked tests that the removal of `'stopped'` forces (Approved by Q-4):
    - `tests/table/short-stack.acceptance.test.ts`
    - `tests/table/rebuy.acceptance.test.ts`
    - the `steps` union type in `tests/table/session.acceptance.test.ts`
  - New tests (§10). A new scene in `tests/support/table-scenarios.ts` and `e2e/support/table-scenes.tsx`. The
    new playtest acceptance file is added to `test:slow` in `package.json`.
- Not doing:
  - Finishing position, the Session Report on a bust or a win, "See results", and `endedAt` (TASK-5.7,
    TASK-5.8). `'over'` only stops dealing.
  - Leave table in a sit-and-go (TASK-5.11). Level advance and the header level (TASK-5.4, TASK-5.5). Chips
    without `$` (TASK-5.3).
  - Any change to the playtest runner's sit-out logic. It already deals only seats with chips and moves the
    button with `nextButton` (`src/playtest/runner.ts:240`, `:433-442`). AC#5 is proven by a new test only.
  - Any engine, advice, bots or golden-data change. Bot banter does not exist yet (the only match for "banter"
    is in `src/table/settings.ts`). With no replacement in a sit-and-go there is no "new player" event to fire.
  - The header's "N players" (`headerText`) keeps showing the starting count. `resumeSummary` is unchanged.
  - Cash games: their behaviour is unchanged. A busted cash bot is still replaced (`src/table/session.ts:648-661`).
- Scope budget: files=17, lines=760

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | An empty seat stays in `TableState.seats`, `stacks` (stack 0), `botIds` and `config.seats`. "Empty" is derived: a sit-and-go bot seat with stack 0 between hands, or one not dealt into the current hand. | yes | `parseSessionRecord` needs `seats.length === config.players` and the same seat numbers and kinds as the config (`src/table/session-record.ts:245-254`). Keeping the seat leaves the record shape unchanged. | Remove the seat from `seats`/`stacks`, which breaks the record shape check. Or add a new `empty` flag to the seat. |
| A-2 | `SeatView.empty` is optional and present only as `true`. An empty seat has `name: ''`, `style: null`, `stack: 0`, `streetAmount: 0`, `chips: []`, `action: null`, `holdsCards: false`, `isButton: false`, `toAct: false`, `position: null` and `holeCards: null`. It keeps its `slot`/`betSide`. | yes | An optional key leaves every existing `toEqual` on a `SeatView` unchanged. | A required `empty: boolean`, which forces edits to locked UI tests. |
| A-3 | Slots (`seatSlot`, `slotPosition`, `betSide`) are counted over every `config.seats` seat, so the other seats do not move when a bot busts. The user's `position` is named over the seats dealt in. Between hands it is named over the seats that are not empty, and it is null when the button is not among them or fewer than 2 are left. | yes | During a hand, `seatNumbers` is `view.players` (`src/table/table-view.ts:239`), so `seatSlot` would throw "Seat n is not at the table" for an empty seat. Positions must skip empty seats (story). | Re-space the ring over the live seats (see Q-1 alternative). |
| A-4 | In a sit-and-go, `nextHand` sets `button = nextButton(stacks, hand.button)` when 2 or more seats have chips. Otherwise it keeps `hand.button`. | yes | `handWrite` calls `nextHand` after every hand, including the last one, so it must not throw when one player is left. | Throw on fewer than 2 live seats, which breaks the session write of the final hand. |
| A-5 | `completedHand(table).seats` lists only the seats in `hand.players`, in `table.seats` order. | yes | `HandRecord.seats` is already documented as "Dealt-in seats" (`src/table/hand-record.ts:92`). `positionGroup` and the review read those seats (`src/stats/leaks.ts:256-260`, `src/table/review.ts:209`). Today `completedHand` would throw "Seat n is not dealt in" (`src/table/session.ts:823-826`). | Keep every seat with a flag, and filter in every reader. |
| A-6 | AC#5's literal 10,000-hand command runs in the opt-in slow group (`TLH_SLOW_TESTS=1`). Every push runs the same checks on 1,000 hands. The "ends with one player holding all the chips" check is also run on the heads-up seed-42 1,000-hand run (11 finished sit-and-gos, TASK-5.1 A-8), each ending with one seat on 3,000 chips. | yes | This is the standing slow-tests rule. The 6-max seed-42 run never finishes its first sit-and-go in 10,000 hands at level 1 (checked: seats 2 and 3 play 10,000 hands), so at 6-max that check is vacuous. | Pick a 6-max seed that finishes (fragile under bot tuning). |
| A-7 | `userObservedSnapshot` keeps entries for busted bots. | yes | Advice reads only the live opponents in the view (`src/advice/ranges.ts:676-691`), so the extra entries have no effect. | Filter out empty seats (more code, no behaviour change). |
| A-8 | `sitAndGoEmptySeat` applies only to bot seats. The user's seat is never empty. When the user is on 0 the step is `'over'` (Q-3), and the user's seat still shows "You" and 0. | yes | REQ-008.4 covers bots only. REQ-008.5 (the user's bust) is TASK-5.7. | Draw the user's seat empty as well. |

## 3. Current system
- TypeScript strict, React, Vitest (with `--coverage` in `npm test`), Playwright (Chromium and WebKit), ESLint and
  Prettier (`package.json` scripts).
- `src/table/session.ts`:
  - `TableState` keeps every seat with `stacks` (`:438-462`).
  - `sitAndGoStopped` (`:515-520`), `nextStep` (`:543-551`), `dealHand` (`:569-582`), `nextHandDelay`
    (`:624-628`), `nextHand` (`:639-685`) and `completedHand` (`:819-846`). `dealHand` passes every seat in
    `table.stacks` to `createHand`.
  - `nextHand` moves the button one seat on over all the seats (`:670-671`).
- The engine leaves busted seats to the caller (`src/engine/hand.ts:206`). `createHand` needs 2–10 seats with
  stacks of at least 1 (`:165`, `:207-211`). `nextButton(stacks, previous)` returns the first seat clockwise
  with chips (`:222-229`).
- `src/table/session-record.ts:266-270`: only a cash user on 0 is left out of `assertChips`. A sit-and-go seat
  on 0 therefore fails with "Stack at seat n must be an integer of at least 1". `findPausedSession` then reports
  it as rejected, and Home logs 'Session record could not be read' (`src/ui/App.tsx:194`).
- `src/table/table-view.ts:233-279` builds a `SeatView` for every seat. It uses one `seatNumbers` list for
  both the slots and the position names (`:239`, `:254`, `:267`).
- `src/ui/table/Table.tsx`:
  - The bot `Seat` (`:235-263`) draws the name, style, stack and markers, and `CardBack` when `holdsCards` is
    set.
  - "Deal next hand" shows while a review is held (`:535-539`).
- `src/ui/table/useTableSession.ts:88-92`: `dealAfterDone` checks `sitAndGoStopped`.
- `src/stats/leaks.ts:162-180`: `positionGroup(seats, button, seat)` over the record's seats.
  `handCategoryDecisions` passes `hand.seats` (`:256-260`).
- Tests that use the interim:
  - `tests/table/short-stack.acceptance.test.ts:188-216`
  - `tests/table/rebuy.acceptance.test.ts:96-101`
  - the type at `tests/table/session.acceptance.test.ts:43`
- Existing code to reuse:
  - `src/engine/hand.ts` `nextButton` → the button past empty seats (do not write a new one).
  - `src/table/session.ts` `userBusted` shape → model for `sitAndGoOver`.
  - `src/stats/leaks.ts` `handCategoryDecisions`/`positionGroup` → AC#6 needs no change there, only dealt-in
    record seats.
  - `src/table/hand-record.ts` `handRecord` → the AC#6 test builds a record from `completedHand`.
  - `src/playtest/runner.ts` `runPlaytest`/`PlayedHand` → the AC#5 test, as in
    `tests/playtest/sit-and-go-playtest.acceptance.test.ts:30-62` (the `RUNS` pattern, `sngRun`, `sngCli`).
  - `tests/support/table-scenarios.ts` (`SIT_AND_GO_DEALT`, `:467`) and `e2e/support/table-scenes.tsx` with
    `openTableScene` → the empty-seat scene.
  - `tests/ui/seat-chips.acceptance.test.tsx:18-37` (`render`, `seatBodies`) → rendering helpers for the UI
    acceptance test.
  - `e2e/resume.spec.ts:92` `homeWith(page, records)` and `tests/support/session-play.ts` `playSession` → the
    seeded-record e2e. Copy the helper; it is not exported.
  - The `.visually-hidden` class (`src/ui/styles.css:13`).

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | Gate bot replacement on `config.gameType === 'cash'`, which `nextHand` already does (`:648`). The sit-and-go branch only carries stacks and moves the button with `nextButton`. | A separate sit-and-go seating routine. | The story's note: gate on game type, do not duplicate seating. | no | n/a |
| D-2 | `'over'` replaces `'stopped'`. It applies when the game is a sit-and-go, the table is between hands (or the hand is finished), and either the user's stack is 0 or fewer than 2 seats have chips. | Keep `'stopped'` for the user only. Pull TASK-5.7 forward. | AC#7 removes the any-seat-on-0 stop. REQ-008.5 still forbids playing on after the user busts. | yes | user (Q-3, auto-accepted) |
| D-3 | A session record may hold stack 0 for a sit-and-go seat. No new field is added. | An `empty` flag on the record seat. Dropping the seat. | This is the smallest widening of the stored format, and older records stay valid. | yes | user (Q-2, auto-accepted) |
| D-4 | How an empty seat looks and reads: the slot is kept, a faint dashed outline with no visible text is drawn, and screen readers get a visually hidden "Empty seat". | Remove the seat and re-space the ring. Visible "Empty" text. | AC#3 says no name, style, stack or card back. Keeping the slot stops the other seats from jumping. | yes | user (Q-1, auto-accepted) |
| D-5 | Locked tests (TASK-3.21's short-stack, TASK-3.11's rebuy) change from `'stopped'` to the new rules. | None: AC#7 forces it. | AC#7. | yes | user (Q-4, auto-accepted) |

## 5. Design

### Files to create / modify
- `src/table/session.ts` — the empty-seat and over helpers, the deal, next hand, completed hand and next-step
  changes; remove `sitAndGoStopped`.
- `src/table/session-record.ts` — accept stack 0 for sit-and-go seats.
- `src/table/table-view.ts` — `SeatView.empty`, the slot and position lists.
- `src/ui/table/Table.tsx` — draw an empty seat; hide "Deal next hand" while over.
- `src/ui/table/useTableSession.ts` — `dealAfterDone` uses `sitAndGoOver`.
- `src/ui/styles.css` — the `.seat-empty` outline.
- `package.json` — add the new playtest acceptance file to `test:slow`.
- `tests/table/sit-and-go-empty-seats.acceptance.test.ts` (new) — SPEC-01, 02, 04, 07, 08, 09.
- `tests/ui/sit-and-go-empty-seat.acceptance.test.tsx` (new) — SPEC-03, SPEC-07 (UI part).
- `tests/stats/sit-and-go-leak-position.acceptance.test.ts` (new) — SPEC-06.
- `tests/playtest/sit-and-go-empty-seats.acceptance.test.ts` (new) — SPEC-05.
- `tests/table/sit-and-go-empty-seats.test.ts` (new) — SPEC-10, SPEC-11 (unit).
- `e2e/sit-and-go-empty-seat.spec.ts` (new) — SPEC-12.
- `tests/support/table-scenarios.ts` — a `SIT_AND_GO_EMPTY_SEAT` scenario.
- `e2e/support/table-scenes.tsx` — the `'sit-and-go-empty-seat'` scene.
- `tests/table/short-stack.acceptance.test.ts`, `tests/table/rebuy.acceptance.test.ts`,
  `tests/table/session.acceptance.test.ts` — locked edits (Q-4).

### Components, interfaces and data
- `src/table/session.ts`:
  - `export type NextStep = 'deal' | 'bot' | 'user' | 'done' | 'rebuy' | 'over';`
  - `export function sitAndGoEmptySeat(table: TableState, seat: SeatNumber): boolean`. True iff the game is a
    sit-and-go, `seat` is a bot seat of `table.seats`, and either a hand is dealt and `seat` is not in
    `hand.players`, or no hand is dealt and the seat's stack in `table.stacks` is 0. A seat that busts during a
    dealt hand is not empty until `nextHand` (it is in `hand.players`).
  - `export function sitAndGoOver(table: TableState): boolean`. True iff the game is a sit-and-go and the table
    is between hands: either `hand === null`, or `hand.result !== null`. The check reads the final stacks of a
    finished hand, or `table.stacks` when no hand is dealt. It is true when the user's stack is 0 or fewer than
    2 seats have chips. It is always false mid-hand and always false in cash.
  - `nextStep`: when `hand === null` it returns `'rebuy'` if `userBusted`, `'over'` if `sitAndGoOver`, else
    `'deal'`. The other branches are unchanged.
  - `dealHand`:
    - `'over'` → `RangeError('The sit-and-go is over')`.
    - The rebuy and non-deal errors are unchanged.
    - In a sit-and-go, `seats` passed to `createHand` = `table.stacks.filter(s => s.stack > 0)`. In cash, every
      seat as today.
  - `nextHand`:
    - Stacks are carried as today.
    - In a sit-and-go: `live = stacks.filter(s => s.stack > 0)`, and
      `button = live.length >= 2 ? nextButton(stacks, hand.button) : hand.button`.
    - In cash the button rule is unchanged.
    - `seats`, `botIds`, `nextBotId` and `nextBotName` never change in a sit-and-go.
  - `nextHandDelay`: `nextStep === 'done' && !hold && !userBusted && !sitAndGoOver`.
  - `completedHand`: `seats: table.seats.filter(s => hand.players.some(p => p.seat === s.seat)).map(…)`, mapped
    as today.
  - `sitAndGoStopped` and the message 'The sit-and-go has stopped: a seat has no chips' are deleted. No file
    under `src/` keeps `sitAndGoStopped` or `'stopped'`.
- `src/table/session-record.ts` `parseSessionRecord`: in the seat loop, `if (seat.stack === 0 &&
  (config.gameType === 'sit-and-go' || seat.kind === 'user')) continue;`. A cash bot on 0 is still rejected,
  and so is any stack that is not a whole number (`assertChips` on the rest). `sessionRecord` is unchanged.
- `src/table/table-view.ts`:
  - `SeatView` gains `readonly empty?: true` ("Sit-and-go bot seat whose bot has busted").
  - `slotSeats = config.seats.map(s => s.seat)` is used for `seatSlot`, `slotPosition` and `betSide`.
  - `positionSeats`:
    - during a hand, `view.players` seats;
    - else, the seats of `table.seats` that are not `sitAndGoEmptySeat`.
  - `position` is `positionName(user, positionSeats, button)` when `positionSeats.length >= 2` and the button
    is in it; else null.
  - An empty seat's fields follow A-2.
- `src/ui/table/Table.tsx`:
  - `Seat`: when `seat.empty`, it renders
    `<li data-seat={n} data-empty="" className="seat seat-empty" style={slot}><span className="visually-hidden">Empty seat</span></li>`.
    There is no stats target, name, style, stack, markers or card back, and no pointer handlers.
  - The "Deal next hand" button condition gains `&& !sitAndGoOver(table)`.
- `src/ui/styles.css` `.seat-empty`: transparent background, 1 px dashed border at reduced opacity. It keeps
  the seat's size caps, so the ring layout does not change.
- `src/ui/table/useTableSession.ts` `dealAfterDone`: `nextStep(t) === 'done' && !userBusted(t) &&
  !sitAndGoOver(t) ? dealHand(nextHand(t), code) : t`.

### Rules and algorithms
- Worked example (AC#1 and AC#4): a 6-seat sit-and-go with button 6. Hand ends with stacks
  `[0, 1979, 1500, 1500, 1500, 2521]`. Then `nextHand` gives stacks unchanged, `seats` unchanged, and
  `button = nextButton(stacks, 6) = 2` (seat 1 is skipped). `dealHand` deals seats 2–6: 5 players, small blind
  seat 3, big blind seat 4. `tableView` then shows seat 1 as empty.
- Two bots bust in one hand (AC#2): final `[0, 0, 3000, 1500, 1500, 2521]` with button 6 → button 3. The hand
  is dealt to 3, 4, 5 and 6. Seats 1 and 2 are empty, and `nextBotId`/`nextBotName` are unchanged.
- AC#6 (9 seats, user seat 5, button 1, seats 6, 7 and 8 at 0): the live seats are 1, 2, 3, 4, 5 and 9. The
  order after the button is 2 (small blind), 3 (big blind), 4, 5, 9, 1. The user is at index 3, so
  k = 6 − 1 − 3 = 2, which is `'middle'`. Over all nine seats the user would be at index 3 with k = 5, which is
  `'early'`, so the test tells the two apart.
- Over (D-2): user on 0 → `'over'`. Only the user has chips → `'over'`. Two or more seats with chips and the
  user above 0 → `'deal'`.

### Error handling and configuration
- `dealHand` on `'over'`: `RangeError('The sit-and-go is over')`.
- Record: a cash bot on 0 still fails with the engine's message from `assertChips`, as today.
- No new configuration.

## 6. Behaviour specification

### SPEC-01: A sit-and-go bot on 0 leaves; the next hand is dealt to 5 players with no new bot
- Verifies: AC#1
- Behaviour: Given a 6-player sit-and-go (`seatSession({ gameType: 'sit-and-go' })`, button 6) whose finished
  hand left bot seat 1 on 0 and the others `[1979, 1500, 1500, 1500, 2521]`, When `nextHand` then `dealHand`
  run, Then:
  - `hand.players` holds seats 2–6 (5 players);
  - `table.seats`, `botIds`, `nextBotId` and `nextBotName` equal their values before the bust;
  - `sitAndGoEmptySeat(table, 1)` is true, and no seat holds a name that was not seated at the start.
  The same holds through the UI path `dealAfterDone`.
- Verification: acceptance `tests/table/sit-and-go-empty-seats.acceptance.test.ts::a busted sit-and-go bot leaves and the next hand is dealt to the 5 players left`

### SPEC-02: Two bots busting in one hand leave two empty seats
- Verifies: AC#2
- Behaviour: Given a 6-player sit-and-go whose finished hand left seats 1 and 2 on 0 (final
  `[0, 0, 3000, 1500, 1500, 2521]`), When the next hand is dealt, Then:
  - seats 1 and 2 are both empty;
  - `hand.players` holds seats 3–6;
  - the seat list, bot ids and replacement-name position are unchanged.
- Verification: acceptance `tests/table/sit-and-go-empty-seats.acceptance.test.ts::two bots busting in the same hand leave both seats empty and add no bot`

### SPEC-03: The Table shows an empty seat with no name, style, stack or card back
- Verifies: AC#3, DoD#1
- Behaviour: Given the `SIT_AND_GO_EMPTY_SEAT` scenario, When it is rendered (`TableView`), Then:
  - the scenario is the hand dealt after bot seat 1 busted, so seat 1 is empty;
  - seat 1's `<li>` has `data-empty`;
  - it contains no `data-part` element (no name, style, stack, street, bet, action or to-act), no card-back
    element and no stats button;
  - its only text is the visually hidden "Empty seat";
  - the other five seats render as before, with names, stacks, and card backs for the bots dealt in.
  `tableView` gives seat 1 `empty: true`, `name: ''`, `style: null`, `stack: 0`, `holdsCards: false`, and
  keeps its slot.
- Verification: acceptance `tests/ui/sit-and-go-empty-seat.acceptance.test.tsx::an empty sit-and-go seat shows no name, style, stack or card back`

### SPEC-04: The button and blinds move past an empty seat
- Verifies: AC#4
- Behaviour: Given a 6-player sit-and-go with button 6, and seat 1 (the seat the button would move to) busted
  in the finished hand, When the next hand is dealt, Then:
  - `hand.button` is 2;
  - the small blind is posted by seat 3 and the big blind by seat 4 (the first two action records);
  - `tableView` marks seat 2 `isButton` and seat 1 not.
  Also, given seats 1 and 2 busted with button 6, the button is 3 and the blinds are seats 4 and 5.
- Verification: acceptance `tests/table/sit-and-go-empty-seats.acceptance.test.ts::the button and blinds move past an empty seat to occupied seats`

### SPEC-05: The sit-and-go playtest never seats a bot after the first hand and ends on all the chips
- Verifies: AC#5, DoD#6
- Behaviour: Given `runPlaytest({ hands, seed: 42, size: 6, game: 'sng' }, …, { onAction: checkStep })`, When
  it runs (10,000 hands in the slow group, and 1,000 on every push), Then the hands are split into sit-and-gos.
  A new one starts at hand 1, after a hand where fewer than 2 seats kept chips, and after a hand with a
  violation. Within each sit-and-go:
  - every hand after the first is dealt to exactly the seats that ended the previous hand with chips (never a
    seat added);
  - each sit-and-go that ends does so on a hand whose final stacks have exactly one seat with chips, holding
    9,000;
  - `summary.violations` is 0.
  The same split on the heads-up run (`size: 2`, seed 42, 1,000 hands) ends at least once, and each ending has
  one seat on 3,000 (A-6). The literal CLI command
  `npm run playtest -- --game sng --size 6 --hands 10000 --seed 42` (spawned, slow group) exits 0 and prints
  `Invariant violations: 0`.
- Verification: acceptance `tests/playtest/sit-and-go-empty-seats.acceptance.test.ts::no sit-and-go seats a bot after its first hand and each ends when one player holds every chip`

### SPEC-06: Leak position groups skip empty seats
- Verifies: AC#6
- Behaviour: Given a 9-seat sit-and-go (user seat 5) whose table has stacks 0 at seats 6, 7 and 8, the others
  1,500, and button 1, When the hand is dealt, the bots at seats 4 and earlier act to the user (`stepBot`), the
  user folds preflop, and the hand finishes, Then the hand's `completedHand` → `handRecord` has `seats` =
  [1, 2, 3, 4, 5, 9]. `handCategoryDecisions` on it (with any grade) gives the user's preflop decision
  `preflop.group === 'middle'` and category `'middle-fold'`. `positionGroup([1..9], 1, 5)` is `'early'`, which
  shows the empty seats change the result.
- Verification: acceptance `tests/stats/sit-and-go-leak-position.acceptance.test.ts::empty seats are skipped and the user two after the big blind is in the middle group`

### SPEC-07: Play continues past a bot bust; the 'stopped' step is gone and no dead Deal next hand is left
- Verifies: AC#7
- Behaviour: Given each of these finished 6-player sit-and-go hands, `[0, 1979, 1500, 1500, 1500, 2521]` and
  `[0, 0, 3000, 1500, 1500, 2521]`, Then:
  - `nextHandDelay(done)` is 1500;
  - `dealAfterDone(done, code)` returns a dealt hand;
  - `nextStep(nextHand(done))` is `'deal'`.
  Given a user on 0 (`[1500, 1500, 1500, 1500, 0, 3000]`), or a single seat with chips, Then:
  - `sitAndGoOver` is true and `nextHandDelay` is null;
  - `dealAfterDone` returns the table unchanged and `nextStep(nextHand(done))` is `'over'`;
  - `dealHand` throws `RangeError('The sit-and-go is over')`;
  - the rendered `TableView` with a held review has no "Deal next hand" button.
  A grep of `src/` finds no `sitAndGoStopped` and no `'stopped'`.
- Verification: acceptance `tests/table/sit-and-go-empty-seats.acceptance.test.ts::a bot on 0 no longer stops the sit-and-go and only the user on 0 or one player left ends dealing` and `tests/ui/sit-and-go-empty-seat.acceptance.test.tsx::no Deal next hand button is shown once the sit-and-go is over`

### SPEC-08: A stored sit-and-go with an empty seat is resumable
- Verifies: AC#7
- Behaviour: Given the `sessionRecord` written after a 6-player sit-and-go hand that busted bot seat 1 (by
  `handWrite`), When it is parsed, Then:
  - `parseSessionRecord` returns it;
  - `findPausedSession([record])` gives it with `rejected: []`;
  - `restoreSession` gives `nextStep` `'deal'`, and dealing gives 5 players with seat 1 empty;
  - a record whose user seat is 0 also parses, and restores to `'over'`.
  A cash record with a bot on 0 is still rejected with "Stack at seat 1 must be an integer of at least 1".
- Verification: acceptance `tests/table/sit-and-go-empty-seats.acceptance.test.ts::a stored sit-and-go with an empty seat parses, resumes and deals the players left`

### SPEC-09: Cash games still replace a busted bot
- Verifies: AC#1, DoD#1
- Behaviour: Given a 6-player cash table whose finished hand left bot seat 1 on $0, When `nextHand` runs, Then
  seat 1 holds a new bot with the next replacement name, the buy-in, and the next bot id. The button moves one
  seat on as today, and no seat is empty.
- Verification: acceptance `tests/table/sit-and-go-empty-seats.acceptance.test.ts::a busted cash bot is still replaced`

### SPEC-10: The final sit-and-go hand writes and its button stays put
- Verifies: AC#7
- Behaviour: Given a finished sit-and-go hand where one seat ends with all the chips, When `nextHand` runs,
  Then:
  - it does not throw;
  - `button` equals `hand.button`;
  - `handWrite` returns a record that `parseSessionRecord` accepts.
  Given 2 or more live seats, the button equals `nextButton(stacks, hand.button)`. `completedHand` of a hand
  with empty seats lists only the dealt-in seats.
- Verification: unit `tests/table/sit-and-go-empty-seats.test.ts::nextHand keeps the button when one player is left and completedHand lists only dealt-in seats`

### SPEC-11: Position names skip empty seats; slots do not move
- Verifies: AC#3, AC#6
- Behaviour: Given the 9-seat table of SPEC-06 dealt, When `tableView` runs, Then:
  - the user's `position` is `positionName(5, [1,2,3,4,5,9], 1)` ('Hijack');
  - every seat's `slot` equals the slot it had before any bust (counted over the 9 seats);
  - between hands it shows the same position.
  When no hand is dealt and only the user has chips, the user's `position` is null and nothing throws.
- Verification: unit `tests/table/sit-and-go-empty-seats.test.ts::position names count only seats dealt in and slots stay put`

### SPEC-12: Browser: an empty seat in a resumed sit-and-go, with no error logged
- Verifies: AC#3, AC#7, DoD#7, DoD#8
- Behaviour: Given IndexedDB seeded (as `e2e/resume.spec.ts` `homeWith`) with a sit-and-go session record whose
  bot seat 1 is on 0, When Home loads, Then:
  - no console message contains 'Session record could not be read';
  - Resume is offered;
  - after Resume a hand is dealt with seat 1 `[data-empty]`, which has no name, stack or card back, and the
    other bots show names and stacks;
  - axe reports no serious or critical violations;
  - no request leaves the app's origin.
  The `'sit-and-go-empty-seat'` table scene passes the same seat checks and axe. Runs in Chromium and WebKit.
- Verification: acceptance `e2e/sit-and-go-empty-seat.spec.ts::a resumed sit-and-go deals past an empty seat with no read error`

### SPEC-13: Lint, typecheck, tests, coverage and headless boundary
- Verifies: DoD#2, DoD#4, DoD#5
- Behaviour: `npm run lint`, `npm run typecheck` and `npm test` exit 0. The coverage thresholds hold. No file
  under `src/engine`, `src/bots`, `src/advice` or `src/stats` imports UI code (the existing lint boundary rule).
- Verification: command `npm run lint && npm run typecheck && npm test`

### SPEC-14: Golden spots, the playtests and all earlier tests still pass
- Verifies: DoD#3, DoD#6, DoD#1
- Behaviour: The golden suite passes 100%. The 10,000-hand cash and sit-and-go playtests report 0 violations.
  The slow group and every Playwright test pass.
- Verification: command `npx vitest run tests/golden && npm run playtest -- --hands 10000 --seed 42 && npm run playtest -- --game sng --size 6 --hands 10000 --seed 42 && npm run test:slow && npx playwright test`

### SPEC-15: CI green, story doc published, not-applicable DoD items
- Verifies: DoD#9, DoD#10, DoD#11, DoD#12
- Behaviour: Given the finished story, Then:
  - CI is green on `doit/TASK-5.2`.
  - The story doc is listed in Backlog.
  - DoD#9 does not apply: no strategy content.
  - DoD#12 does not apply: no new screen or dialog. The offline service worker (E13-S07) does not exist yet.
- Verification: manual `gh run list --branch doit/TASK-5.2 --limit 1` shows success, `backlog doc list --plain` lists the TASK-5.2 doc, and the Judge confirms the diff touches no `src/advice/**`, `src/bots/**` or `tests/golden/*.json`

## 7. Edge cases
- Two or more busts in one hand: SPEC-02.
- The seat after the button is empty: SPEC-04.
- The button seat itself busts: `nextButton` starts from `hand.button`, which need not have chips
  (`src/engine/hand.ts:219-221`). Covered by SPEC-10's unit case.
- The table shrinks to heads-up: `createHand` applies the heads-up blinds to 2 seats. Covered by SPEC-05's
  heads-up run and the playtest.
- One player left, or the user on 0: SPEC-07, SPEC-10, SPEC-11.
- Restore of a record with empty seats, or with the user on 0: SPEC-08, SPEC-12.
- A cash bot on 0 in a record (still invalid): SPEC-08.
- A bot busts mid-hand: the seat stays visible with 0 until the next deal (`sitAndGoEmptySeat` is false while
  it is in `hand.players`). Covered by SPEC-03's scenario construction and SPEC-10.
- Concurrency and interruption: no new I/O. The session write after each hand is unchanged. N/A.
- Invalid input: record parsing only (SPEC-08).

## 8. Security considerations
- Trust boundary: stored session records from IndexedDB. The parser is widened only to accept stack 0 for
  sit-and-go seats. Every other check stays: whole numbers, seat shape, `assertChips` on the stacks above 0.
- No new dependencies, network calls, randomness, secrets or logging.
- authn/authz and injection: N/A.

## 9. Non-functional
- No performance change on any hot path. `dealHand` adds one filter over at most 10 seats.
- The every-push playtest test stays at 1,000 hands, about 1.3 s, and takes roughly 10 times longer under
  coverage. The 10,000-hand runs are in `test:slow`.

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run playtest -- --game sng --size 6 --hands 10000 --seed 42` (browser:
  `npm run build && npm run preview -- --port 4173`, then New game → Sit-and-go → Start game, and play until a
  bot busts)
- New tests:
  - `tests/table/sit-and-go-empty-seats.acceptance.test.ts` → SPEC-01, 02, 04, 07, 08, 09
  - `tests/ui/sit-and-go-empty-seat.acceptance.test.tsx` → SPEC-03, SPEC-07
  - `tests/stats/sit-and-go-leak-position.acceptance.test.ts` → SPEC-06
  - `tests/playtest/sit-and-go-empty-seats.acceptance.test.ts` → SPEC-05 (its 10,000-hand cases are
    `it.runIf(TLH_SLOW_TESTS === '1')`, and the file is added to `test:slow`)
  - `tests/table/sit-and-go-empty-seats.test.ts` → SPEC-10, SPEC-11
  - `e2e/sit-and-go-empty-seat.spec.ts` → SPEC-12
- Locked edits (Approved by Q-4), by the orchestrator before the build. Replace or re-pin the expected values only; no assertion is dropped and the check count stays the same:
  - `python3 /Users/gregwhite/.claude/skills/doit/scripts/doit.py unlock TASK-3.21 tests/table/short-stack.acceptance.test.ts --reason "TASK-5.2 AC#7: the interim sit-and-go stop is removed; a bot on 0 now plays on, and only the user on 0 or one player left stops dealing ('over')"`
  - The same for `TASK-3.11 tests/table/rebuy.acceptance.test.ts`. Its line 101 expects `'over'` for the
    sit-and-go user bust.
  - `tests/table/session.acceptance.test.ts:43`: `'stopped'` → `'over'` in the local type.
- End-to-end scenario for the Judge: run `npx playwright test e2e/sit-and-go-empty-seat.spec.ts`. Then in the
  browser, start a 6-player sit-and-go and play (Rapid) until a bot busts. Its seat shows a blank outline, the
  next hand is dealt to 5, and the button skips the empty seat. Reload, go Home, and check the console has no
  'Session record could not be read' and Resume works.

## 11. Open questions
- None. Q-1 to Q-4 were answered with the recommended options (auto-accepted, `doit/TASK-5.2/qa.md`):
  - Q-1 → D-4: the empty seat keeps its slot as a faint dashed outline, with no visible text and a
    screen-reader-only "Empty seat".
  - Q-2 → D-3: a sit-and-go record seat may hold stack 0, with no new field.
  - Q-3 → D-2: the `'over'` step and `sitAndGoOver()`.
  - Q-4 → D-5: the locked short-stack and rebuy acceptance tests are edited (§10).

## 12. Clarifications log
See `doit/TASK-5.2/qa.md`.
