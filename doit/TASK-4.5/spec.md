# Spec: TASK-4.5 — See each player's bet as chips in front of their seat

Status: READY (approved 2026-11-29, autopilot)
Task: TASK-4.5 · Parent/epic: TASK-4 · Requirements: REQ-068 (.1–.3), REQ-057.1, REQ-058.1, REQ-059 · Dream: limit-holdem-trainer

## 1. Summary
Each seat with chips put in on the current street shows a chip stack and its amount ("$8") just outside the
seat box, on the side facing the felt. When a street ends the engine has already gathered the bets, so the
stacks disappear and the pot line shows the total. At hand end each winner's seat shows a chip stack with the
amount won, and no bet stacks remain. Every amount is read from engine state on each render, so it can't drift.
The visible "This street $X" line is removed and kept as screen-reader text (D-3, Q-1, AC#8). This story covers state only; movement is TASK-4.6.

## 2. Scope
- In scope:
  - `SeatView.betSide` and `betSide(slot, count)` in `src/table/table-view.ts`.
  - `SeatChips` in `src/ui/table/TableArt.tsx`. In `Table.tsx`, bet chips per seat and won chips per winner
    (from `handResultView(...).winners`). The "This street" line becomes screen-reader text (D-3).
  - `src/ui/styles.css`: chip-marker placement, the won pill, and removal of the TASK-4.4 `.seat-street` wrapper.
  - Test scenarios `AVA_TURN_FOLD_OUT`, `SIX_SEAT_LIMPED`, `TEN_SEAT_LIMPED`, plus harness scenes for them and
    for `KINGS_SHOWDOWN`.
  - New unit, acceptance and e2e tests, a `table-copy.ts` entry, and regenerated `table-preflop-*.png` baselines
    (4 files).
- Not doing:
  - No animation or timed movement (TASK-4.6). Nothing is drawn moving from seat to pot or from pot to seat.
  - No chip art in the pot area. The pot line keeps its meaning: collected pots plus this street's bets
    (TASK-3.3 A-4, pinned by locked `tests/ui/table-display.acceptance.test.tsx:174-190`). At hand end it still
    reads "Pot $0" (§3).
  - No change to the engine, `chipStack`, chip colours, seat sizes, slot angles, the result band or its
    placement, card art, or the dealer button.
  - No chips for an uncalled bet returned to its bettor (that amount shows in the stack only).
  - No sit-and-go `$` changes (TASK-5.3). Sit-and-go amounts already come from `amountText(..., unit)`.
- Scope budget: files=15, lines=700   (table-view ~25, TableArt ~30, Table ~30, styles ~55, table-scenarios ~40,
  table-scenes + harness ~10, table-copy ~6, seat-chips.acceptance ~200, e2e seat-chips ~240, bet-side.test ~35,
  plus 4 binary PNG baselines)

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | Each marker is a child of its seat's `<li>`: `<div class="seat-chips" data-part="bet\|won" data-side=…>`, absolutely positioned outside the seat box with `pointer-events: none`. It is not a layer of its own. | yes | The marker follows the seat's real (font-dependent) box. The locked felt sample (`e2e/table-art.spec.ts:46-49`) hides `.table-felt > *` and `.table-seats`, so a marker inside a seat stays out of the sample. The locked `tests/ui/felt-result.test.tsx:12` and `table-display.acceptance.test.tsx:71` regexes need the felt markup to stay exactly Board, pot, result, followed by the Seats list. `pointer-events: none` keeps hovering or clicking a marker from opening a seat's stats panel. | A separate absolutely positioned `.table-bets` layer (would show in the felt sample and break the felt regexes) |
| A-2 | Bet side rule: the user seat → `above`. A bot slot with `top < 15` (%) → `below`. Otherwise `left < 50` → `right`, else `left`. The marker sits 6 px outside the chosen edge, centred on the other axis. The builder may change the threshold or add per-slot overrides when SPEC-09 needs it. Any change is recorded in the build log, and the unit test is updated to match. | yes | This faces each marker toward the felt. 6-max: slots 1–2 → right, 3 → below, 4–5 → left. 10-max: slot 5 → below, and the others go sideways, so they stay clear of the tightly stacked side seats (gap ≥ 8 px, `tests/table/seat-slots.test.ts`). | Fixed fraction of the way from seat centre to felt centre (ignores the real seat width) |
| A-3 | The won marker is a pill on the winner's seat at its top-left corner (`top: -11px; left: -10px`). That mirrors the dealer button (top-right) and sits at the same height as the "To act" badge, which no seat shows once the hand is over. It holds the chip stack and the amount. | yes | The result band fills most of the felt at hand end (up to 412 × ~180 px; 330 × 136 at 9–10 seats). A marker in front of the seat would hit it, while the seat edge is already proven clear of the band (`e2e/branded-table.spec.ts:161-183`). AC#5–7 say "moves to … seat … shown there", not "in front". | Won chips in front of the seat, like bets (collides with the band at 10 seats); a line inside the seat box (changes seat height) |
| A-4 | "Amount won" is the seat's total award, `WinnerView.amount` (the sum over pots, excluding a returned uncalled bet: `src/engine/hand.ts:75`, `src/table/hand-result.ts:12`). For AC#4 Ava shows "$12", the same figure as the band's "Ava wins $12". Her stack goes from $156 at the start of the turn to $168, +12. Her $8 bet comes back to her stack, not as chips. | yes | This matches the band text the user already sees. Probed outside the repo: Ava stack 156 → bet 148 → end 168, award 12, returned 8. | Show $20 (award plus returned bet; it would disagree with the band) |
| A-5 | "The pot area is empty" (AC#5) means no chip art in the felt and the pot line reading "Pot $0". | yes | "Pot $0" at hand end is pinned by locked tests: `tests/ui/hand-result.acceptance.test.tsx:78` (TASK-3.4), `tests/ui/side-pots.acceptance.test.tsx:102`, `e2e/side-pots.spec.ts:39` (TASK-3.8), and also `tests/ui/felt-result.test.tsx:20`. | Hide the pot line at hand end (4 locked-test edits) |
| A-6 | Marker look: one row, `display: flex; gap: 4px; align-items: center`. The `ChipStack` (≤ 5 chips) comes first, then `<span data-part="chip-amount" aria-hidden="true">` in 12 px / 600 weight `#FFFFFF`. The won pill gets `background: rgba(14, 15, 18, 0.75); padding: 1px 6px; border-radius: 8px`. | yes | White on felt #2F6B4F gives about 6.3:1 contrast (above axe's 4.5:1). The pill keeps the won amount readable over the seat border. | Amount below the chips (taller, more 10-seat collisions) |
| A-7 | Screen-reader text: the chips and the amount are `aria-hidden`. Bets are announced by the seat's `data-part="street"` text (Q-1), and wins by the result band. The marker root itself is not `aria-hidden`, because `.seat-user > [aria-hidden='true'] { display: none }` (`src/ui/styles.css:866`) would hide it at the user seat. | yes | This avoids announcing every amount twice, and the user-seat rule is left unchanged. | Marker amount announced and street text removed |

## 3. Current system
- The street amount comes from the engine: `SeatView.streetAmount = player.streetContribution` and
  `chips = chipStack(streetAmount, stakes.smallBet, stakes.bigBet)` (`src/table/table-view.ts:229-238`).
  `gather` zeroes every `streetContribution` when a street ends (`src/engine/hand.ts:465-497`), and `foldOut` and
  showdown empty the pots (`emptied`) and pay the winners into their stacks (`hand.ts:515-560, 632-660`). So at hand
  end every street amount is 0 and the pot line reads "Pot $0".
- Who won what: `handResultView(table).winners[]` gives `{ seat, amount }`, summed over the awards
  (`src/table/hand-result.ts:120-144`). `Table.tsx` already computes `result` (`:374`).
- `SeatMarkers` renders `.seat-street` = `ChipStack` + `<span data-part="street">This street $X</span>`
  (`src/ui/table/Table.tsx:143-163`). CSS for it is at `src/ui/styles.css:800-807, 923-947`. `ChipStack` returns null
  for `[]` (`src/ui/table/TableArt.tsx:15-28`).
- Seat geometry: seats are `position: absolute` in `.table-ring` (832 × 504, padding 56/96/76), and each is
  132–190 px wide (`styles.css:717-798`). The "To act" badge is at top −11 px, centred, and the dealer at top/right
  −10 px (`:898-921`). The result band is at `:1092-1211`, and the 9–10-seat window is `[data-crowded]`, 330 × 136.
  Slot centres are `slotPosition` (`table-view.ts:161-170`). At 6-max: slot 1 (15.4, 71), 2 (15.4, 29),
  3 (50, 8), 4 (84.6, 29), 5 (84.6, 71).
- Scenarios (`tests/support/table-scenarios.ts`):
  - `STORYBOARD_HISTORY` (`:152`) covers every action of a 6-max $4/$8 hand. Index 0 has the blinds posted:
    Ava (1) $2, Ben (2) $4. Index 6 is the flop dealt with pot $26 (seats 2, 5, 6 put in $8, and the folded SB $2).
  - `KINGS_SHOWDOWN` (`:330`): Ben wins $122. `SPLIT_STRAIGHT` (`:351`): Ava and Ben $30 each.
    `SIDE_POT_SHOWDOWN` (`:597`): You (short stack, $20) win the $60 main pot and Ben the $80 side pot.
    `SPLIT_SIDE_POT_SHOWDOWN` (`:607`): You $60, Ben $41, Ava $40.
  - `userTableAfter` (`:362`) and `TEN_SEAT_FLOP`'s call-around loop (`:175-188`) are the builders.
  - All the figures above were checked with a probe outside the repo.
- E2E helpers: `buildTableScenes` / `openTableScene` (`e2e/support/table-harness-bundle.ts`), with the scene map in
  `e2e/support/table-scenes.tsx:48-72`. Also `box`, `seatItems`, `nextTurnPaused`, `checkOrCall`
  (`e2e/support/table-locators.ts`), `installPausedClock` and `axeWithPausedClock` (`e2e/support/paused-clock.ts`),
  and the wide/mono font stand-ins for Linux (`e2e/crowded-result.spec.ts:22-27`).
- Copy list: `tests/ui/table-copy.ts` has the maintenance rule "add an entry per new copy" (`:3-4`), and
  `SCENE_COPY` is at `:222-230`. A bare amount already matches `stack: ['{amount}']`.
- **Locked tests touching the street line, the seat markup or the felt markup.** Each was surveyed. Under D-3
  (Q-1 option (a)), none needs an edit:

  | File:line | Owner(s) | What it pins | (a)/(b) | (c) |
  |---|---|---|---|---|
  | `tests/ui/table-display.acceptance.test.tsx:99,125-128` | TASK-3.3 | `part(body,'street')` = "This street $4"; null when 0 | ok | edit |
  | `tests/ui/table-display.acceptance.test.tsx:42-49,71` | TASK-3.3 | Seats list ends at the first `</ul>` (no `<ul>` in seats); felt board→pot adjacency | ok | ok |
  | `tests/ui/money-format.acceptance.test.tsx:23,47,65` | TASK-3.19 | `<span data-part="street">([^<]*)</span>` (no attributes) = "This street $999" / "This street 20" | ok | edit |
  | `tests/ui/opponent-styles.acceptance.test.tsx:133-135` | TASK-12.2 | street "This street $4"; exact `seat-line`; `<svg` counts | ok | edit |
  | `tests/ui/english-copy.acceptance.test.tsx` (+ unlocked `tests/ui/table-copy.ts` SCENE_COPY `street`) | TASK-3.19 | every text run is in the copy list; preflop/flop show `street` | ok (+entry) | edit table-copy |
  | `e2e/table-display.spec.ts:179` | TASK-3.3, TASK-10.2 | `seat(5).getByText('This street $4').toBeVisible()` | ok* | edit |
  | `e2e/money-format.spec.ts:24` | TASK-3.19 | `getByText('This street $999').toBeVisible()` | ok* | edit |
  | `e2e/bust-continue.spec.ts:106-111` | TASK-9.2, TASK-10.1 | user `[data-part="street"]` textContent → amount | ok | edit |
  | `e2e/rebuy.spec.ts:119-124` | TASK-3.11, TASK-10.1 | same | ok | edit |
  | `e2e/short-stack.spec.ts:81-86` | TASK-3.21 | same | ok | edit |
  | `e2e/table-art.spec.ts:46-49,116-131,169,189` | TASK-4.4 | felt sample hides seats; `.chip` colours, count > 0 | ok | ok |
  | `e2e/table.visual.spec.ts:20-24` | TASK-4.4 | `.chip` count 3 on `preflop-raise`; screenshot = baseline | ok after baseline regen | same |
  | `tests/ui/table-art.acceptance.test.tsx:39-55` | TASK-4.4 | dealer markup | ok | ok |
  | `tests/ui/felt-result.test.tsx:12-31` (unlocked) | — | felt = Board, "Pot $0", result, then Seats | ok | ok |

  \* Under (a) the street text is 1 × 1 px screen-reader text (`.visually-hidden`, `styles.css:13-20`), and
  Playwright counts a non-empty box as visible. Under (b) it stays visible text.
- Existing code to reuse:
  - `src/table/chips.ts` → `chipStack` (chips for both bet and won amounts).
  - `src/ui/table/TableArt.tsx` → `ChipStack`.
  - `src/table/money.ts` → `amountText(amount, unit)`.
  - `src/table/hand-result.ts` → `handResultView(...).winners`.
  - `src/table/table-view.ts` → `slotPosition`, `seatSlot`.
  - `tests/support/table-scenarios.ts` → `userTableAfter`, `play`, `STORYBOARD_HISTORY`, the showdown scenarios.
  - `e2e/crowded-result.spec.ts:13-27` → the `intersects` / `inside` / `FONTS` patterns (copy them into the new
    spec, since the source is locked).

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | Bets show in front of the seat (A-1, A-2). Wins show as a pill on the winner's seat (A-3). Both are drawn from engine state on every render, with no stored marker state. | One layer of positioned markers; won chips in front | Clear of the result band by construction; can't drift from the engine (task note) | no | n/a |
| D-2 | The 4 `e2e/table.visual.spec.ts-snapshots/table-preflop-*.png` baselines are regenerated by the TASK-4.4 D-2 flow. The builder makes the 2 `-darwin` files. The orchestrator gets the 2 `-linux` files from the Visual workflow artifact and commits them unchanged. The final report and story doc list all 4 as **awaiting the user's review again**. The locked spec file is not edited. | Leave the visual check red | The chips move and the street line changes, so the old baselines can't match | no (follows TASK-4.4 D-2 / Q-2) | n/a |
| D-3 | "This street $X" line: the visible line is removed. The same words stay in the seat as screen-reader text, `<span class="visually-hidden"><span data-part="street">This street $X</span></span>`, so on screen the amount shows once, beside the chips. No locked test is edited. | (b) keep the visible line as well; (c) remove it entirely, which needs 8 locked-test edits | AC#8 asks for this to be recorded and tested; avoids showing the amount twice | yes | Q-1 (auto-accepted, autopilot 2026-11-29) |

## 5. Design

### Files to create / modify
- `src/table/table-view.ts` — modify: `BetSide`, `betSide()`, `SeatView.betSide`
- `src/ui/table/TableArt.tsx` — modify: add `SeatChips`
- `src/ui/table/Table.tsx` — modify: `SeatMarkers` / `Seat` render the bet and won markers and the screen-reader street text (D-3)
- `src/ui/styles.css` — modify: `.seat-chips` sides, won pill, remove `.seat > .seat-street` and its ellipsis selector
- `tests/support/table-scenarios.ts` — modify: `AVA_TURN_FOLD_OUT_HISTORY`, `AVA_TURN_FOLD_OUT`, `SIX_SEAT_LIMPED`,
  `TEN_SEAT_LIMPED`
- `e2e/support/table-scenes.tsx` — modify: scenes `six-seat-bets`, `ten-seat-bets`, `kings-showdown`
- `e2e/support/table-harness-bundle.ts` — modify: the three names in `TableScene`
- `tests/ui/table-copy.ts` — modify: `'chip-amount': ['{amount}']`, required in the `preflop`, `flop`, `showdown`
  and `bust` scenes
- `tests/ui/seat-chips.acceptance.test.tsx` — new acceptance: SPEC-01..08
- `e2e/seat-chips.spec.ts` — new acceptance: SPEC-01 (live), 02 (live), 05, 07, 08, 09, 11
- `tests/table/bet-side.test.ts` — new unit: SPEC-10
- `e2e/table.visual.spec.ts-snapshots/table-preflop-{chromium,webkit}-{darwin,linux}.png` — regenerated (D-2)

### Components, interfaces and data
- `src/table/table-view.ts` (headless, no UI imports):
  ```ts
  export type BetSide = 'above' | 'below' | 'left' | 'right';
  /** A-2: the side of slot `slot` (0 = the user) of `count` seats that faces the felt. */
  export function betSide(slot: number, count: number): BetSide;
  // SeatView gains: readonly betSide: BetSide;
  ```
- `TableArt.tsx`:
  ```tsx
  export function SeatChips(props: { kind: 'bet' | 'won'; chips: readonly ChipColour[]; text: string;
    side?: BetSide }): React.JSX.Element
  // <div class="seat-chips" data-part={kind} data-side={side}>  (data-side only for 'bet')
  //   <ChipStack chips/> <span data-part="chip-amount" aria-hidden="true">{text}</span></div>
  ```
- `Table.tsx`: `TableView` builds `won: ReadonlyMap<SeatNumber, number>` from `result?.winners` and passes
  `won.get(seat.seat) ?? 0` to each `Seat`. `SeatMarkers` renders:
  - when `seat.streetAmount > 0`: the screen-reader street text (D-3), then `<SeatChips kind="bet" chips={seat.chips}
    text={amountText(seat.streetAmount, unit)} side={seat.betSide}/>`;
  - when `won > 0`: `<SeatChips kind="won" chips={chipStack(won, table.stakes.smallBet, table.stakes.bigBet)}
    text={amountText(won, unit)}/>`.
  - Per D-3 the street text is `<span class="visually-hidden"><span data-part="street">This street
    $X</span></span>`. The inner span keeps no attributes, so the `money-format` regex still matches.
- No `<ul>` and no `<svg>` inside a marker (the locked seat regexes and `<svg` counts).

### Rules and algorithms
- `betSide(0, n) = 'above'`. For slot ≥ 1, let `{left, top} = slotPosition(slot, n)`: `top < 15` → `'below'`;
  else `left < 50` → `'right'`; else `'left'`.
  - 6 seats: [above, right, right, below, left, left].
  - 10 seats: [above, right, right, right, right, below, left, left, left, left].
  - 2 seats: [above, below].
- CSS (`.seat > .seat-chips`, absolute, `pointer-events: none`, `white-space: nowrap`, `z-index: 1`):
  - right: `left: calc(100% + 6px); top: 50%; translateY(-50%)`;
  - left: `right: calc(100% + 6px)`, same vertical rule;
  - below: `top: calc(100% + 6px); left: 50%; translateX(-50%)`;
  - above: `bottom: calc(100% + 6px)`, same horizontal rule;
  - won: `top: -11px; left: -10px` with the A-6 pill.
- Invariants:
  - A bet marker exists iff the engine's `streetContribution > 0` and the hand has no result.
  - A won marker exists iff the seat is in `result.awards[*].winners`.
  - Its text is `amountText(sum of that seat's shares, unit)`.

### Error handling and configuration
- `betSide` inherits `slotPosition`'s inputs. No new errors. `chipStack` keeps its `RangeError('Invalid stakes')`,
  which the engine never triggers.

## 6. Behaviour specification

### SPEC-01: Amount in front of every seat equals its street contribution
- Verifies: AC#1, DoD#1
- Behaviour: Given every state of `STORYBOARD_HISTORY` and of `AVA_TURN_FOLD_OUT_HISTORY`, When `TableView` is
  rendered, Then for every seat with no hand result:
  - if the engine's `hand.players[seat].streetContribution` = c > 0, the seat contains exactly one
    `data-part="bet"` marker. Its `chip-amount` text is `amountText(c)`, and its `.chip` count is
    `chipStack(c, 4, 8).length`.
  - if c = 0, the seat has no `data-part="bet"` and no `class="chip"`.
  `seatSession()` (no hand) renders no marker. Live (e2e): at every user decision of a 6-max hand in Chromium and
  WebKit, the bet markers are on exactly the seats whose street text exists. Each marker's amount equals the
  number in that seat's `[data-part="street"]` text.
- Verification: acceptance `tests/ui/seat-chips.acceptance.test.tsx::the amount in front of every seat equals its street contribution after every action`; acceptance `e2e/seat-chips.spec.ts::live hand: chips in front of each seat show its street amount at every decision`

### SPEC-02: Blinds show $2 and $4 stacks in front of their seats
- Verifies: AC#2
- Behaviour: Given the blinds are posted, Then their seats show these stacks:
  - Given `STORYBOARD_HISTORY[0]` (blinds posted), Then seat 1 has a bet marker with text "$2" and chips
    `[silver]`, seat 2 has "$4" with `[red]`, and seats 3–6 have none.
  - Given `SIT_AND_GO_DEALT`, Then the blinds' markers read "10" and "20" with no "$".
  - Live: at the user's first decision, the seat whose action line is "Small blind $2" has a visible marker
    "$2" with ≥ 1 `.chip`, and the "Big blind $4" seat has "$4". Each marker's box doesn't intersect its seat's
    box, and the marker centre is closer to the `.table-felt` centre than the seat centre is.
- Verification: acceptance `tests/ui/seat-chips.acceptance.test.tsx::blinds show $2 and $4 chip stacks`; acceptance `e2e/seat-chips.spec.ts::the blinds' chips sit in front of their seats`

### SPEC-03: Street end gathers the stacks into the pot
- Verifies: AC#3
- Behaviour: Given the first `STORYBOARD_HISTORY` state with `street === 'flop'` (seats 2, 5 and 6 each put in $8,
  and the folded SB $2), Then the markup has no `data-part="bet"` and no `class="chip"`, and the pot line is
  "Pot $26".
- Verification: acceptance `tests/ui/seat-chips.acceptance.test.tsx::when the flop is dealt no stack remains and the pot shows $26`

### SPEC-04: Fold-out on the turn
- Verifies: AC#4
- Behaviour: `AVA_TURN_FOLD_OUT` = `userTableAfter({}, '3:fold 4:fold 5:call 6:fold 1:call 2:check 1:check
  2:check 5:check 1:bet 2:fold 5:fold')`, and its history has one state per move.
  - Given the state after `1:bet`, Then Ava (seat 1) has a bet marker "$8".
  - Given the final state, Then no seat has a bet marker. Ava's seat has exactly one `data-part="won"` marker
    with text "$12" (A-4), and no other seat has one. The pot line is "Pot $0". Ava's stack reads "$168", which
    is her "$156" at the start of the turn plus 12. The band has "Ava wins $12".
- Verification: acceptance `tests/ui/seat-chips.acceptance.test.tsx::a turn fold-out moves the pot to Ava with the amount won`

### SPEC-05: Showdown winner
- Verifies: AC#5
- Behaviour: Given `KINGS_SHOWDOWN`, Then Ben's seat (2) has a won marker "$122" and no other seat has a marker.
  The `.table-felt` markup has no `class="chip"`, and the pot line is "Pot $0" (A-5). In the e2e scene
  `kings-showdown` (Chromium, WebKit), Ben's `[data-part="won"]` is visible with text "$122", and
  `.table-felt .chip` has count 0.
- Verification: acceptance `tests/ui/seat-chips.acceptance.test.tsx::Ben's $122 pot moves to his seat and the pot area is empty`; acceptance `e2e/seat-chips.spec.ts::won chips show at each winner's seat`

### SPEC-06: Split pot
- Verifies: AC#6
- Behaviour: Given `SPLIT_STRAIGHT`, Then seats 1 and 2 each have a won marker "$30", and no other seat has one.
- Verification: acceptance `tests/ui/seat-chips.acceptance.test.tsx::a split $60 pot shows $30 at each winner`

### SPEC-07: Side pots go to their winners
- Verifies: AC#7
- Behaviour: Given a hand with side pots ends, Then each pot's amount shows at its own winner's seat:
  - Given `SIDE_POT_SHOWDOWN`, Then seat 5 (the short stack) shows "$60", Ben (2) shows "$80", and Ava (1, shown,
    lost) has no marker.
  - Given `SPLIT_SIDE_POT_SHOWDOWN`, Then the seats show 5 "$60", 2 "$41", 1 "$40".
  - In e2e `side-pot-showdown`, the same two markers are visible with those texts.
- Verification: acceptance `tests/ui/seat-chips.acceptance.test.tsx::main and side pots move to their own winners`; acceptance `e2e/seat-chips.spec.ts::won chips show at each winner's seat`

### SPEC-08: The "This street" text is screen-reader only, and the chip amount is what the user sees
- Verifies: AC#8
- Behaviour: Per D-3:
  - Unit: Given `FLOP_BET` seat 2 and `PREFLOP` seats 1, 2 and 5, Then the seat contains
    `<span class="visually-hidden"><span data-part="street">This street $X</span></span>`, and no other copy of
    "This street".
  - E2E (`preflop-raise`, Chromium and WebKit, 1280 × 720): Then each `[data-part="street"]` has a box ≤ 1 × 1 px,
    and the same seat's `[data-part="chip-amount"]` has the same amount, is visible, has a box ≥ 10 px wide and
    ≥ 8 px tall, and lies wholly inside the viewport.
  - E2E, covering the two locked checks that now pass only through screen-reader text:
    - Live hand (as `e2e/table-display.spec.ts:179`): Given the user calls $4 preflop, Then seat 5's
      `[data-part="bet"] [data-part="chip-amount"]` has text "$4" and meets the same size and in-viewport rule.
    - Scene `big-blind-999` (as `e2e/money-format.spec.ts:24`): Then the seat whose street text is
      "This street $999" has a `chip-amount` with text "$999" that meets the same size and in-viewport rule.
  - The decision is recorded as D-3 here and in the story doc.
- Verification: acceptance `tests/ui/seat-chips.acceptance.test.tsx::the This street text follows the recorded decision`; acceptance `e2e/seat-chips.spec.ts::the street amount shows once, beside the chips`

### SPEC-09: Markers stay clear of seats, board, pot and result at 6 and 10 seats
- Verifies: AC#1, AC#5, DoD#7
- Behaviour: Given each scene at 1280 × 720 in Chromium and WebKit, under each font of `FONTS` (default, wide,
  mono):
  - Mid-hand: `preflop-raise`, `six-seat-bets` (every seat put in $4, BB to act) and `ten-seat-bets` (10 seats, the
    same). Every `[data-part="bet"]` box:
    - lies inside `.table-ring`;
    - intersects no seat `li` (its own included);
    - intersects no Board group, pot line, `[data-part="to-act"]`, `[data-part="dealer"]` or other marker;
    - and its centre is closer to the felt centre than its seat's centre.
  - Hand end: `kings-showdown`, `side-pot-showdown`, `split-side-pot`, `ten-seat-review`, `ten-seat-side-pot` and
    `ten-seat-nine-rows`. Every `[data-part="won"]` box:
    - intersects no other seat `li`;
    - intersects no `[role="status"]` result band, Board group, pot line, `[data-part="dealer"]`,
      `.table-header` or other marker;
    - and lies inside the viewport.
  - No horizontal scrolling.
- Verification: acceptance `e2e/seat-chips.spec.ts::chips stay clear of seats, board, pot and result at 6 and 10 seats`

### SPEC-10: Bet side rule
- Verifies: AC#1
- Behaviour: `betSide` returns the §5 lists for 6, 10 and 2 seats. For every count 2–10, slot 0 is `above` and
  slot k mirrors slot count−k (`left` ↔ `right`, others equal). `tableView(PREFLOP).seats` carries
  `betSide` = `betSide(seatSlot(...), 6)` for every bot.
- Verification: unit `tests/table/bet-side.test.ts::betSide faces each seat's chips toward the felt`

### SPEC-11: Screen flow, accessibility and network
- Verifies: DoD#7, DoD#8
- Behaviour: Given the Table screen with chip markers, Then it stays accessible and makes no outside requests:
  - Given the live app (`/` → New game → Start game, paused clock, stubbed words) at the user's first decision in
    Chromium and WebKit, When `axeWithPausedClock` runs, Then it reports zero serious or critical violations. Every
    request's origin is `http://localhost:4173`. The user seat still has exactly 2 `img` roles.
  - Axe is also clean on `kings-showdown`.
- Verification: acceptance `e2e/seat-chips.spec.ts::the table with chips in front of seats is axe clean and makes no outside requests`

### SPEC-12: Project checks, baselines and wrap-up
- Verifies: DoD#2, DoD#3, DoD#4, DoD#5, DoD#6, DoD#9, DoD#10, DoD#11, DoD#12
- Behaviour: Given the finished change, Then the project checks pass and the story is wrapped up:
  - `npm run lint`, `npm run typecheck`, `npm test` (with golden spots and coverage) and `npm run e2e` pass. This
    includes the locked `e2e/table.visual.spec.ts` against the regenerated baselines (D-2) and all locked tests
    in §3 unchanged.
  - `src/table/table-view.ts` imports nothing from `src/ui`.
  - DoD#6 (no engine change), DoD#9 (no strategy content) and DoD#12 (no service worker; TASK-13.4 is open) are
    N/A.
  - CI and Visual are green on `doit/TASK-4.5`. A Backlog story doc records D-3 and lists the 4 baselines as
    awaiting review.
- Verification: command `npm run lint && npm run typecheck && npm test && npm run e2e`

## 7. Edge cases
- Contribution 0 / before the deal / between hands: no marker (SPEC-01).
- Odd amounts (all-in, odd blinds): one silver chip for the remainder; at most 5 chips (`chipStack`, TASK-4.4).
- Long amounts ($12,500 in `big-pot`, $999 in `big-blind-999`): a marker grows sideways. SPEC-09's fonts cover the
  width risk, and `big-blind-999` stays covered by the locked `e2e/money-format.spec.ts`.
- Uncalled bet returned (AC#4, all-in over-bets): no chips for the return, and the won amount excludes it (A-4,
  SPEC-04).
- One seat winning several pots: one marker with the sum (A-4, SPEC-07 split side pot).
- User wins at 10 seats with a scrolling result window: covered by `ten-seat-nine-rows` (SPEC-09).
- Sit-and-go units: no `$` (SPEC-02).
- Hover or tap on a marker: `pointer-events: none`, so no stats panel opens (A-1).
- Concurrency, persistence, permissions: N/A (render-only change).

## 8. Security considerations
- No untrusted input. Amounts are engine integers formatted by `amountText`, and names are unchanged. No new
  dependency, no storage, no randomness. No requests beyond the app's own files (SPEC-11).

## 9. Non-functional
- No layout shift of seats: markers are absolutely positioned, so seat boxes, slot angles and the locked fit tests
  (`e2e/branded-table.spec.ts`) don't change.
- Render cost: O(seats) per render. `handResultView` is already computed once per render.

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run build && npm run preview -- --port 4173`, then open http://localhost:4173 → New game →
  Start game
- New tests:
  - `tests/ui/seat-chips.acceptance.test.tsx` → SPEC-01, 02, 03, 04, 05, 06, 07, 08
  - `e2e/seat-chips.spec.ts` → SPEC-01, 02, 05, 07, 08, 09, 11
  - `tests/table/bet-side.test.ts` → SPEC-10
- Baseline flow (D-2):
  1. Builder (macOS) runs `npx playwright test e2e/table.visual.spec.ts --update-snapshots=all` and commits only
     `table-preflop-chromium-darwin.png` and `table-preflop-webkit-darwin.png`.
  2. Orchestrator, after push, runs `gh workflow run visual.yml --ref doit/TASK-4.5 -f update=true`. It downloads
     the artifact and commits only `table-preflop-chromium-linux.png` and `table-preflop-webkit-linux.png`, leaving
     the card baselines untouched. It then confirms that the next Visual run is green. A red Visual run before this
     step is expected.
  3. The final report and story doc list all 4 paths as awaiting the user's review again.
- Judge end-to-end: run the Run command and play a 6-max hand. Check that:
  - $2 and $4 chips with amounts sit in front of the blinds;
  - bets appear in front of each seat as players act;
  - the stacks vanish when the flop is dealt while the pot line keeps the total;
  - at hand end the winner's seat shows the won chips and amount, with the band unobstructed.
  Then start a 10-player game and repeat. Open the 4 baselines and run
  `npm run e2e -- e2e/seat-chips.spec.ts e2e/table.visual.spec.ts`.

## 11. Open questions
None. Q-1 was resolved as D-3 (option (a), auto-accepted under autopilot 2026-11-29).

## 12. Clarifications log
See `doit/TASK-4.5/qa.md`.
