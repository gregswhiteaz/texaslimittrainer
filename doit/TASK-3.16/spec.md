# Spec: TASK-3.16 — Play on a branded table that fits a 1280 x 720 window

Status: READY (approved 2026-11-29, autopilot)
Task: TASK-3.16 · Parent/epic: TASK-3 · Requirements: REQ-060 (REQ-060.1, REQ-060.3) · Dream: limit-holdem-trainer

## 1. Summary
The Table screen already uses most of the dark theme. It does not yet fit 1280 x 720 at the end of a hand: a
side-pot result ends at y=826 and the open review panel is 1442-1823 px tall (probe, §3). The table also
narrows from 1008 to 816 px when the review panel opens. This story fixes the layout to match the Table and
Review storyboards. The table column keeps one fixed width, the hand result sits on the felt under the board
and pot, the review panel scrolls inside itself, and the Table screen meets the theme colours, navy included.
It also moves the e2e helpers duplicated across five table specs into `e2e/support/`, as the follow-ups in
doc-22, doc-24, doc-25 and doc-26 asked.

## 2. Scope
- In scope:
  - `src/ui/table/Table.tsx`: render `<HandResult>` inside `.table-felt`, after the pot line (`<p class="table-pot">`
    or `<ul aria-label="Pots">`). No other markup change (the classes and labels stay as they are).
  - `src/ui/styles.css`: Table screen layout at 1280 x 720 (D-2, D-3), the result on the felt (D-4), the
    review panel scrolling inside itself (D-5), the action-button accent (D-1), navy and silver (D-6).
  - The e2e helper move (D-7) with its locked-test edits (§5 "Locked-test edits").
  - New acceptance spec `e2e/branded-table.spec.ts` and unit test `tests/ui/felt-result.test.tsx`.
- Not doing:
  - Felt, rail, chip and dealer-button art (TASK-4.4), bet chips (TASK-4.5), animation (TASK-4.6).
  - Money and language formatting (E03-S19). Logo and app icon (E02/E13). PWA install (REQ-060.2).
  - An action log column (storyboard aside). The right-hand column stays empty while no review is open (D-2).
  - Moving the hint card. With a hint open on a 10-seat table the page may scroll vertically, as today (A-1).
  - Card art or card sizes in `src/ui/cards/*`, so the card visual snapshots (`e2e/cards.visual.spec.ts`, Visual
    workflow) stay unchanged. The gallery does not load `styles.css` (`e2e/support/card-gallery.tsx:1-4`).
  - Layout below 1280 px wide. This includes the board row being 6 px wider than a 320 px screen (TASK-3.15 judge
    finding, pre-existing). REQ-060 targets 1280 x 720 and larger.
  - Helper copies in specs other than the six listed in D-7, for example `checkOrCall` in hint.spec.ts and 12
    other specs (A-3).
  - Any change to the engine, bots, advice or statistics.
- Scope budget: files=14, lines=1300

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | AC#1 and AC#8 are checked with the hint closed. An open hint card (up to 9 opponent lines) may push the action bar below the fold. | yes | The hint card sits in normal flow above the bar by TASK-8.1 A-10 (`styles.css:930`), and hint.spec.ts (locked) checks that it never covers the bar. | Overlay the hint card or cap its height with an internal scroll |
| A-2 | "The open panel fits" means the panel's box is inside the viewport and its content scrolls inside it (`overflow-y: auto`). | yes | Four entries with 9 opponents each are 1823 px tall, so no layout can show them in full at 720 px. | Shrink the entries' text |
| A-3 | The helper move covers the specs the ACs name or come from: table, action-bar (AC#4), table-display (AC#5, TASK-3.3), next-hand (AC#6, TASK-3.4), review (AC#7), plus home.spec.ts's identical `countReplayDraws` copy. The other specs keep their copies. | yes | Each extra spec is another locked file to unlock. | Sweep all 18 specs that define `checkOrCall` |
| A-4 | `body` keeps the browser's default 8 px margin. The layout budget allows for it. | yes | A global reset would change every screen, including those with locked layout tests (config-phone-width, home). | Add `body { margin: 0 }` |
| A-5 | Only the Pot winners, Winners and Shown hands rows inside the felt use the smaller rows: 32 px min height, 14 px text, 22 x 31 px cards. | yes | Measured: this lets the side-pot block (193 px at 412 px wide) fit above the user seat. No locked test checks those sizes. | Keep 42 px rows and 30 x 42 cards (does not fit) |

## 3. Current system
- Table markup: `TableView` (`src/ui/table/Table.tsx:284-473`). The header is at :334-370. `.table-layout` > `.table-main`
  > `section[aria-label=Table]` holds `.table-ring` (felt with Board group and pot :380-400, Seats list :401-418),
  then the hint card, `.action-row` (ActionBar + Hint toggle :421-435), and `HandResult` (:436). Deal next hand
  and the review badge come after the section (:438-453). The `ReviewPanel` aside is beside `.table-main` (:455-462).
- The action bar's group is `role="group" aria-label="Your actions"` (`src/ui/table/ActionBar.tsx:12`). It is
  already below the felt. It stays on screen, disabled, after the hand ends (`src/table/action-bar.ts:78-82`;
  `e2e/table.spec.ts:149-154` `expectDisabledBar`).
- Styles (`src/ui/styles.css`):
  - Charcoal page background: `:root` #0e0f12 (:1-6).
  - Felt #2f6b4f, 340 px tall (:718-730). Ring padding 68/96/72 px (:712-716).
  - Action buttons are neutral: #1a1d22 background, #4a515c border (:911-923). TASK-3.2 A-3 already chose "no red
    on Raise" and left the final decision here (doc-22 :20).
  - Red #d7262e is used on the Hint toggle border (:938-950), the to-act seat (:849-851), Deal next hand (:1084-1098)
    and the selected Speed option (:678-681).
  - Silver #c9ced6 is used in hint text (:996). Navy #1f3a6e is used nowhere in `src/`.
  - `.table-screen` is 1040 px wide, or 1280 px with `:has(.review-panel)` (:622-627, :1069-1071).
  - `.table-main` is `flex: 1 1 0` (:1079-1082). `.review-panel` is `flex: 0 0 400px` with no height limit (:1131-1143).
- Seat geometry: `slotPosition(slot, count)` puts each seat on an ellipse at 50±40 % left and 50±42 % top
  (`src/table/table-view.ts:150-153`). The user seat sits at the bottom centre (`styles.css:811-818`).
- Probe at 1280 x 720 with today's code (scene pages, Chromium and WebKit give the same numbers):
  - No horizontal scroll and no seat overlap in any scene.
  - flop-bet: page 720 px tall.
  - side-pot-showdown: page 850 px; the result block spans y=657-826.
  - ten-seat-review: page 1960 px; the panel is 1823 px tall; the table is 816 px wide, against 1008 px with no panel.
  - Probe of the D-2..D-5 layout (CSS injected): every result scene is 720 px tall with the panel fitted. The
    result touches no seat, and Deal next hand's bottom edge is at 694 px.
- Tests: Vitest (`npm test`, SSR markup through `renderToString`). Playwright runs Chromium and WebKit at 1280 x 720
  (`playwright.config.ts:3-14`). Scene pages: `openTableScene` (`e2e/support/table-harness-bundle.ts:297-303`),
  with scenes `ten-seat-review`, `side-pot-showdown`, `split-side-pot`, `shown-hands` and `review-header`
  (`e2e/support/table-scenes.tsx:41-57`). The 10-player game is chosen with `getByLabel('Players at the table')`
  (`e2e/players-choice.spec.ts:20`).
- Locked tests whose markup the move must keep (they pass unchanged if the D-4 placement is kept):
  - `tests/ui/table-display.acceptance.test.tsx:71` (TASK-3.3): Board group directly followed by `<p class="table-pot">`.
  - `tests/ui/bust-dialog.acceptance.test.tsx:60` (TASK-3.11, TASK-9.2): `<div role="status" class="hand-result">`.
  - `tests/ui/review-panel.acceptance.test.tsx:33-39` (TASK-9.1, TASK-9.3): status inside the section;
    `</section>` + Deal next + `</div><aside`.
  - `tests/ui/hand-result.acceptance.test.tsx` (TASK-3.4): status ends `</ul></div>`; "Pot $0" stays.
  - `tests/ui/side-pots.acceptance.test.tsx` (TASK-3.8): each list label is unique.
  - `e2e/side-pots.spec.ts:39` (TASK-3.8): "Pot $0" visible, so the pot line must stay visible at the result.
  - `e2e/side-pot-result.spec.ts` (TASK-3.26): one-line title and parts, lists at least half the content width.
  - `e2e/table.spec.ts:240-245` (TASK-3.1): 7 face-up cards outside the status block.
  - `tests/ui/table.acceptance.test.tsx:48` (TASK-3.1): exact `<h1>TLH Trainer</h1>`. The heading is therefore
    hidden by CSS only (D-3), with no class added.
- Existing code to reuse:
  - `e2e/support/paused-clock.ts:10,34,119` → `runUntil`, `runUntilMyTurn`, `axeWithPausedClock` (already shared).
  - `e2e/support/table-locators.ts` → `toActSeats`, `expectToAct`. This becomes the one table-helper module.
  - `e2e/support/table-harness-bundle.ts:54` → `stubReplayWords`. `countReplayDraws` goes beside it.
  - `e2e/table-display.spec.ts:118-148` → `box`, `expectSeatsFit` (moved, with a seat-count parameter).
  - `.visually-hidden` rules (`styles.css:13-20`) → copied into the `.table-screen > h1` rule.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | No action button (Fold, Check, Call, Bet, Raise) carries the red accent. All share the neutral style. Red stays on non-decision controls: the Hint toggle outline, the to-act highlight, the selected Speed option and Deal next hand. | Red-filled Raise/Bet as in the storyboard; an equal red outline on every action button | AC#3: no nudge toward one action. This keeps TASK-3.2 A-3. | yes | Q-1 (autopilot 2026-11-29) |
| D-2 | At 1280 x 720 and wider: `.table-screen` is always 1280 px max (no `:has` switch). `.table-layout` is a row that starts at the left. `.table-main` is `flex: 0 1 832px`. The review panel takes the right column (400 px, 16 px gap). The table never moves or changes width when the panel opens or closes; the right column is empty while no review is open. | Centre the 832 px table and let it shift left when the panel opens; overlay the panel over the table | AC#7: "same width". Nothing moves (calm). It matches the Table storyboard's two-column layout and doc-26 A-4's 832 px. | yes | Q-2 (autopilot 2026-11-29) |
| D-3 | `.table-screen > h1` ("TLH Trainer") is visually hidden. It stays in the markup and still takes focus. The header bar is the screen's top line, as in the Table storyboard. | Keep the visible 36 px heading (then the side-pot result plus Deal next does not fit at 720) | Frees the 36 px the result needs on the felt; the storyboard has no page heading. | yes | Q-3 (autopilot 2026-11-29) |
| D-4 | The result block renders inside `.table-felt` after the pot line, at most 412 px wide (border-box), on a translucent charcoal band (`rgba(14,15,18,0.55)`, no border), with the A-5 row sizes. Starting layout values: ring padding 56/96/76 px with 8 px below it; felt 372 px tall, 8 px gap, padding 0 24 px 28 px. The builder may tune these values as long as SPEC-03..06 pass. | Overlay the result on the board; replace the board with text as in the Review storyboard (breaks locked board checks) | Review storyboard: result on the felt. 412 px keeps it clear of the side seats at 6 and 10 seats (measured). | no | n/a |
| D-5 | `.review-panel` gets a `max-height` that keeps its bottom edge 24 px or more above the viewport bottom at 720 px (starting value `calc(100vh - 106px)`) and `overflow-y: auto`. | Let the page scroll | AC#7 together with A-2. axe's scrollable-region rule is satisfied by the focusable Close button. | no | n/a |
| D-6 | Navy and silver: the Home and Leave table header buttons get a navy #1F3A6E background with #F2F3F5 text. The bot seats' secondary line (`.seat-line`: style · stack) uses silver #C9CED6. | Navy seat borders; navy header bar; silver only | AC#2 needs secondary elements in navy or silver. Navy is used nowhere today. The header buttons are the screen's secondary controls. | yes | Q-4 (autopilot 2026-11-29) |
| D-7 | Shared e2e helpers. `e2e/support/table-locators.ts` (the one table module, AC#5) gains `tableSection`, `yourActions`, `enabledActions`, `handOver`, `winnerLines`, `header`, `seatItems`, `actionCount`, `nextTurn`, `nextTurnPaused`, `clickAction(page, name: string \| RegExp)`, `checkOrCall` (regex form, no `?? ''`), `box` and `expectSeatsFit(page, count = 6)`. `e2e/support/paused-clock.ts` gains `installPausedClock`, `runFor1000`, `slices` and `slicesUntil`. `e2e/support/table-harness-bundle.ts` gains the init script `countReplayDraws` (counts into `window.__replayDraws`) and `replayDraws(page)`. The six specs in §5 delete their copies and import these. | Leave the copies | AC#4-7. | yes | Q-5 (autopilot 2026-11-29) |

## 5. Design

### Files to create / modify
- `src/ui/table/Table.tsx` — `HandResult` moves inside `.table-felt`, after the pot line (D-4).
- `src/ui/styles.css` — D-1..D-6 rules.
- `e2e/support/table-locators.ts` — shared table locators and helpers (D-7).
- `e2e/support/paused-clock.ts` — `installPausedClock`, `runFor1000`, `slices`, `slicesUntil` (D-7).
- `e2e/support/table-harness-bundle.ts` — `countReplayDraws`, `replayDraws` (D-7).
- `e2e/branded-table.spec.ts` — new acceptance spec (SPEC-01..07).
- `tests/ui/felt-result.test.tsx` — new unit test (SPEC-08).
- `e2e/table.spec.ts` — locked edit (TASK-3.1).
- `e2e/action-bar.spec.ts` — locked edit (TASK-3.2).
- `e2e/table-display.spec.ts` — locked edit (TASK-3.3, TASK-10.2).
- `e2e/next-hand.spec.ts` — locked edit (TASK-3.4).
- `e2e/review.spec.ts` — locked edit (TASK-9.1).
- `e2e/home.spec.ts` — locked edit (TASK-2.1).

### Locked-test edits (D-7, approved by Q-5)
These are helper moves only. No assertion, expected value or test name changes. Before the build, the orchestrator
runs `doit.py unlock <owner> <file> --reason "TASK-3.16 D-7: duplicated helpers moved to e2e/support; assertions unchanged"`
for each owner of each file (seven unlocks, listed below) and notes the unlock on the owner task. The builder does not run unlocks.
| File | Owner task(s) | Edit |
|---|---|---|
| `e2e/table.spec.ts` | TASK-3.1 (TASK-3.15 edited) | Delete `installPausedClock`, `runFor1000`, `tableSection`, `yourActions`, `handOver`, `actionCount`, `nextTurn`, `nextTurnPaused`, `clickAction`, `checkOrCall` (removes the `?? ''` fallback); import them |
| `e2e/action-bar.spec.ts` | TASK-3.2 | Delete `installPausedClock`, `useWorkerTimers`, `restorePausedTimers`, `axeWithPausedClock`, `tableSection`, `yourActions`, `handOver`, `actionCount`, `nextTurn`, `clickAction`, `checkOrCall`; import them. `buttonTexts`, `actionButtons`, `expectAll`, `forceClickEvery` and `expectMinimumSize` stay |
| `e2e/table-display.spec.ts` | TASK-3.3, TASK-10.2 | Delete `countReplayDraws` (`__tableDisplayDraws` reads become `replayDraws(page)`), `installPausedClock`, the worker-timer and axe helpers, `tableSection`, `yourActions`, `handOver`, `seatItems`, `actionCount`, `nextTurn`, `clickAction`, `checkOrCall`, `box`, `expectSeatsFit`; import them |
| `e2e/next-hand.spec.ts` | TASK-3.4 | Delete `countReplayDraws` (`draws` reads `replayDraws`), `installPausedClock`, the worker-timer and axe helpers, the shared locators, `actionCount`, `clickAction`, `checkOrCall`, `slicesUntil`, `slices`; import them |
| `e2e/review.spec.ts` | TASK-9.1 | Delete `installPausedClock`, the worker-timer and axe helpers, the shared locators, `actionCount`, `clickAction`, `checkOrCall`, `slicesUntil`, `slices`, `box`, `expectSeatsFit`; import them. `pinReplayCodes` keeps its own `__reviewDraws` counter. Remove the "TASK-3.16 moves them" comment |
| `e2e/home.spec.ts` | TASK-2.1 | Delete `countReplayDraws` and the `__replayDraws` global declaration; import `countReplayDraws` and `replayDraws` |

### Components, interfaces and data
- `TableView` props are unchanged. In the markup, `<div role="status" class="hand-result">` becomes the last child of
  `<div class="table-felt">`.
- Shared helper signatures (D-7) are the current copies' signatures. `clickAction` takes `string | RegExp`
  (`exact` when it is a string). `checkOrCall` clicks `Check` if present, else `/^Call \$\d+$/`.
  `expectSeatsFit(page, count = 6)` asserts: no horizontal overflow; `count` seats; each seat inside x ∈ [0, 1280];
  no two seats overlap.

### Rules and algorithms
- Vertical budget at 1280 x 720 (starting values; the tests are the arbiter):
  - Above the table: body 8 + screen 8 + header 54 = 70.
  - Ring: 56 + 372 + 76 = 504, then 8.
  - Action row: 52. Deal next hand: 8 + 52.
  - Below: screen 16 + body 8.
  - Total = 718 ≤ 720.
- Inside the felt the usable height above the user seat is ≥ board 84 + 8 + pot 20 + 8 + result ≤ 193.

### Error handling and configuration
N/A: layout and test-helper change only. There are no new errors or settings.

## 6. Behaviour specification

### SPEC-01: 10-player table fits 1280 x 720 on every street
- Verifies: AC#1, AC#5, AC#8, DoD#1, DoD#7
- Behaviour: Given a 10-player cash game started from Game Config in a 1280 x 720 window (Chromium and WebKit), paused
  clock, hint closed. When it is the user's turn preflop, flop, turn and river (check or call each time), and when the
  result shows:
  - `scrollWidth ≤ clientWidth`;
  - each of the 10 seats, the Board group, the pot line and the "Your actions" group lies within x ∈ [0, 1280] and
    y ∈ [0, 720];
  - no two seats overlap and no seat intersects the `.table-header` box;
  - each seat shows its name and stack, and the user seat shows its position name;
  - axe reports no serious or critical violations at each user turn.
- Verification: acceptance `e2e/branded-table.spec.ts::a 10-player table fits 1280 x 720 on every street`

### SPEC-02: Theme colours
- Verifies: AC#2
- Behaviour: Given the flop-bet scene at 1280 x 720, When computed styles are read:
  - `html` background is rgb(14, 15, 18) and `.table-felt` background is rgb(47, 107, 79);
  - the Hint toggle's border colour and the to-act seat's border colour are rgb(215, 38, 46);
  - the Leave table button's background is rgb(31, 58, 110);
  - a bot seat's `.seat-line` colour is rgb(201, 206, 214).
  In the review-header scene, Deal next hand's background is rgb(215, 38, 46).
- Verification: acceptance `e2e/branded-table.spec.ts::the table uses charcoal, green felt, red accent, navy and silver`

### SPEC-03: No action button carries the red accent
- Verifies: AC#3
- Behaviour: Given the flop-bet scene, When the computed background, border colour and text colour of every button in
  "Your actions" are read, Then all buttons have identical values, and none of them is rgb(215, 38, 46) or
  rgb(255, 107, 112).
- Verification: acceptance `e2e/branded-table.spec.ts::no action button is singled out by the red accent`

### SPEC-04: Result on the felt
- Verifies: AC#6
- Behaviour: Given the shown-hands, side-pot-showdown and ten-seat-review scenes at 1280 x 720, When the result shows:
  - the `role=status` box lies inside the `.table-felt` box and intersects no seat box;
  - the Board group and the pot line are visible and do not intersect the status box.
- Verification: acceptance `e2e/branded-table.spec.ts::the hand result is shown on the felt clear of every seat`

### SPEC-05: Review open: everything fits and the table keeps its width
- Verifies: AC#7
- Behaviour: Given the real app at 1280 x 720 after a played hand (paused clock, review panel open), When the panel
  is shown:
  - `documentElement.scrollHeight ≤ 720` and `scrollWidth ≤ 1280`;
  - the Table section, the `complementary` panel, the status block and Deal next hand all lie within y ∈ [0, 720];
  - the Table section's width W_open equals its width before the hand ended (W_play) within 1 px.
  After Close review, the width is again W_play within 1 px and Deal next hand is still within y ≤ 720. Also, in the
  ten-seat-review scene (four entries) the panel's bottom edge is ≤ 720 and `scrollHeight ≤ 720`.
- Verification: acceptance `e2e/branded-table.spec.ts::with the review open the table, panel, result and Deal next hand fit and the table keeps its width`

### SPEC-06: Side-pot result and Deal next hand fit
- Verifies: AC#9
- Behaviour: Given the side-pot-showdown and split-side-pot scenes at 1280 x 720 in Chromium and WebKit with Deal next
  hand shown (the scene passes a review), When the result shows:
  - the status block (title, Pot winners, Winners, Shown hands) and Deal next hand lie within y ∈ [0, 720];
  - `scrollHeight ≤ 720`.
- Verification: acceptance `e2e/branded-table.spec.ts::a side-pot result and Deal next hand fit without vertical scrolling`

### SPEC-07: Accessible name kept; helpers live in e2e/support
- Verifies: AC#4, AC#5, AC#6, AC#7
- Behaviour: Given the repo after the build:
  - the action bar group is still named "Your actions" (SPEC-01 and the unchanged locked specs use it);
  - none of the six specs in §5 defines `installPausedClock`, `runFor1000`, `axeWithPausedClock`, `nextTurnPaused`,
    `countReplayDraws`, `checkOrCall`, `clickAction`, `actionCount`, `expectSeatsFit` or `useWorkerTimers`;
  - `?? ''` no longer appears in any `checkOrCall`;
  - the shared definitions exist once in `e2e/support/`.
- Verification: command `! grep -nE "function (installPausedClock|runFor1000|axeWithPausedClock|nextTurnPaused|countReplayDraws|checkOrCall|clickAction|actionCount|expectSeatsFit|useWorkerTimers)\b" e2e/table.spec.ts e2e/action-bar.spec.ts e2e/table-display.spec.ts e2e/next-hand.spec.ts e2e/review.spec.ts e2e/home.spec.ts && test "$(grep -lE "export (async )?function (installPausedClock|runFor1000|nextTurnPaused|checkOrCall|expectSeatsFit|countReplayDraws)\b" e2e/support/*.ts | wc -l)" -ge 1 && npx playwright test e2e/table.spec.ts e2e/action-bar.spec.ts e2e/table-display.spec.ts e2e/next-hand.spec.ts e2e/review.spec.ts e2e/home.spec.ts`

### SPEC-08: Result markup inside the felt
- Verifies: AC#6
- Behaviour: Given `TableView` rendered with `KINGS_SHOWDOWN` and with `SIDE_POT_SHOWDOWN`, When the markup is read,
  Then:
  - `<div role="status" class="hand-result">` appears after the pot line and before the felt's closing `</div>`;
  - the Board group is directly followed by `<p class="table-pot">` (KINGS_SHOWDOWN);
  - for SIDE_POT_SHOWDOWN, the status block comes after the pot line, and the felt contains `Pot $0`.
- Verification: unit `tests/ui/felt-result.test.tsx::the hand result renders inside the felt after the pot`

### SPEC-09: Whole suite, lint, typecheck, coverage, no outside requests
- Verifies: DoD#2, DoD#3, DoD#4, DoD#5, DoD#6, DoD#8, DoD#9, DoD#10, DoD#11, DoD#12
- Behaviour: Given the branch after the build, When the project checks run, Then:
  - `npm run lint`, `npm run typecheck`, `npm test` (coverage thresholds) and `npm run e2e` pass.
  - The golden-spot suite is inside `npm test`.
  - No engine, bots, advice or statistics file changes (DoD#5, DoD#6 hold trivially). DoD#9 is N/A.
  - SPEC-05 records requests and expects only the app's origin (DoD#8). DoD#12: no new screen.
  - CI is green on the branch; the story doc is published.
- Verification: command `npm run lint && npm run typecheck && npm test && npm run e2e`

## 7. Edge cases
- 2-10 seats: SPEC-01 covers 10 and the scenes cover 6. Result width ≤ 412 px keeps clear of the side seats for any
  count (slots computed from `slotPosition`).
- Long side-pot result (split side pot): SPEC-06.
- Review badge instead of Deal next (auto-open off): same slot, 44 px tall, so it fits within Deal next's budget.
- Bust: Continue replaces Deal next with the same size.
- Hint open: A-1.
- Windows wider or taller than 1280 x 720: max-width 1280 is centred and the panel's max-height grows with 100vh.
- Below 1280 wide: not doing.

## 8. Security considerations
N/A. This is CSS, markup order and test helpers only. There is no new input, dependency, storage or network use;
SPEC-05 checks for same-origin requests only.

## 9. Non-functional
- At 1280 x 720, in Chromium and WebKit: no horizontal scroll, and no vertical scroll in the result states
  (SPEC-01, 05, 06).
- There are no speed or scale checks, so nothing joins the slow group.

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run build && npm run preview`, then open http://localhost:4173 at 1280 x 720, start a 10-player
  game and play a hand.
- New tests:
  - `e2e/branded-table.spec.ts` → SPEC-01..06
  - `tests/ui/felt-result.test.tsx` → SPEC-08
  - The locked specs re-run after the edits → SPEC-07
- Judge scenario: at 1280 x 720 in Chrome and Safari, play a 10-player hand to showdown. Check for no scrolling, and
  that the result is on the felt and the review panel is beside the table, with the table not moving. Close the
  review, then Deal next hand. Also view a side-pot scene.

## 11. Open questions
None. Q-1..Q-5 were answered in `doit/TASK-3.16/qa.md` (autopilot, recommended options) and are folded into D-1, D-2, D-3, D-6 and D-7.

## 12. Clarifications log
See `doit/TASK-3.16/qa.md`.
