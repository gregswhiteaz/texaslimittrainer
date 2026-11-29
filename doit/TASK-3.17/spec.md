# Spec: TASK-3.17 — Operate every table control with native buttons and large targets

Status: READY (approved 2026-11-29, autopilot)
Task: TASK-3.17 · Parent/epic: TASK-3 (Play hands at the table) · Requirements: REQ-057.2, REQ-057.4, REQ-031 · Dream: limit-holdem-trainer

## 1. Summary
Almost every Table screen control is already a native button or radio at least 44 px. The exception is the bot
seat stats panel from TASK-3.14, which only opens on hover or tap. This story gives each bot seat a native
`<button>` that covers the whole seat box: it is reachable with Tab, Enter or Space opens the panel, and Escape or
moving focus away closes it. New Playwright tests then prove the keyboard paths the ACs name (Tab reach, Enter
on Call, Space on Fold, Tab and Enter on Rebuy) and measure every listed control at 1280 x 720.

## 2. Scope
- In scope:
  - `src/ui/table/Table.tsx`: a stats button in each bot seat, with keyboard close rules (D-1, D-2).
  - `src/ui/styles.css`: stats button overlay and focus ring.
  - New tests: `e2e/table-controls.spec.ts` (acceptance) and `tests/ui/seat-stats-target.test.tsx` (unit).
  - Edits to three locked tests and one unit test that count table buttons (§5 "Locked-test edits", Q-3).
- Not doing:
  - Re-measuring the action buttons' 44 x 44 px size (E03-S02, `e2e/action-bar.spec.ts:49-57`).
  - Keyboard shortcuts of any kind. No document-level key handler is added (REQ-022.3).
  - A stats target or panel on the user's own seat (TASK-3.14 has none).
  - Changing seat size, slot geometry or `tests/table/seat-slots.test.ts`. The button fills the existing box.
  - Other screens. Phone or narrow layouts. Deal next, review badge and review Close (already native, ≥ 44 px
    by CSS, and not in AC#5's list).
  - Any change to `src/engine`, `src/bots`, `src/advice`, `src/stats`, `src/playtest` or `src/table`.
- Scope budget: files=8, lines=450

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | The speed control's target is each radio's `<label>` (the whole 44 px chip is clickable). Tab reaches the group at its checked radio, and arrow keys move within it (native radio behaviour). | yes | The labels are the visible targets (`src/ui/styles.css:671-681`, measured 81.7 x 44 and 99 x 44 px). | Measure the 13 px radio input itself (fails; would need restyling) |
| A-2 | AC#5's "dialog buttons" are the bust dialog's Rebuy and Leave table plus the Leave-now dialog's Cancel and Confirm. Home and Hint are measured in the same test because they are on the same screen. | yes | These are the Table screen's dialogs (`src/ui/table/BustDialog.tsx`, `LeaveDialog.tsx`). | Bust dialog only |
| A-3 | A pointer press on a bot seat does not move keyboard focus (`onMouseDown` calls `preventDefault` on the bot seat `<li>`). Clicks and taps still toggle the panel exactly as TASK-3.14 A-3 says, and the focus-out rule (D-2) never closes a panel that the same click is toggling. | yes | Without it, clicking an open panel's text blurs the button (close), then the click reopens it. WebKit already never focuses clicked buttons, so both engines now behave the same. | Track the pointer in a ref; use `event.detail === 0` to spot keyboard clicks |
| A-4 | Opening from the keyboard pins the panel the same way a tap does (`via: 'tap'`). A pointer press outside the seat also closes it, and mouse hover or leave does not. | yes | It reuses the single TASK-3.14 state machine: Enter and Space on a button fire `click`, which bubbles to the seat's existing `onClick`. | A separate `'key'` mode |
| A-5 | Escape closes only the focused seat's panel and stops there (`preventDefault`). With focus anywhere else, Escape does nothing new. | yes | It is not a shortcut (REQ-022.3), and it scopes the key to the control that opened the panel. | Escape closes any open panel |
| A-6 | Tab tests press the key from `buttonTabKey(page)`, because WebKit on macOS reaches buttons only with Alt+Tab (`e2e/support/keyboard.ts:15-33`). Shift is added for backwards. | yes | Existing helper. | Run Tab tests in Chromium only |

## 3. Current system
- Action buttons are native `<button>`s with no key handlers (`src/ui/table/ActionBar.tsx:9-25`), so native
  Enter and Space already activate them. AC#2 and AC#3 need tests only. Their size is already covered by
  `e2e/action-bar.spec.ts:49-57`.
- Header controls: the speed radios sit inside labels (`src/ui/table/Table.tsx:337-354`, CSS `min-height: 44px`
  at `src/ui/styles.css:671-681`). Home and Leave table have `min-height: 44px` (`src/ui/styles.css:698-709`),
  measured live at 1280 x 720 as wider than 44 px.
- Bust dialog: a modal `<dialog>` whose Rebuy and Leave table are native buttons, 52 px and 44 px tall
  (`src/ui/styles.css:1437-1463`). `showModal()` focuses Rebuy (`src/ui/table/BustDialog.tsx:13-16`, asserted
  at `e2e/rebuy.spec.ts:85`). The bust flow is seeded and resumed in `e2e/rebuy.spec.ts:36-73`, using
  `seedStoredSessions`, `header`, `handOver` and `storedSessions` from `e2e/support/hand-records.ts`. The
  Leave-now dialog's Cancel and Confirm are native buttons, 44 px and 52 px tall (same CSS block).
- Bot seats: `<li data-seat>` with pointer handlers and no focusable element (`src/ui/table/Table.tsx:152-205`,
  `:317-328`). The panel open state is `{ seat, via: 'hover' | 'tap' }`. A document `pointerdown` outside the open
  seat closes a `'tap'` panel (`:305-316`). The seat box is `min-width: 132px; min-height: 58px; max-width:
  190px`, positioned absolutely with a transform (`src/ui/styles.css:773-794`). That always exceeds 44 x 44 px and
  forms a stacking context. Live boxes at 6-max are 132-238 x 63-104 px.
- The TASK-3.14 panel is `role="group"` named `"<Name>'s stats"`, with four spans (`src/ui/table/Table.tsx:123-132`).
  Its e2e tests hover and tap the seat `<li>` at its centre (`e2e/opponent-stats.spec.ts:75,111`).
- Tests: Vitest renders the UI with `renderToString`. Playwright runs in Chromium and WebKit at 1280 x 720
  (`playwright.config.ts:3-16`). Scenes come from `openTableScene` (`e2e/support/table-harness-bundle.ts:293-322`):
  `stats-10` (Ben on seat 2 with 10 hands) and `ten-seat-hint` (10 seats). Axe runs through
  `e2e/support/axe.ts`, and the paused clock through `e2e/support/paused-clock.ts`.
- No service worker exists yet (`grep serviceWorker src` is empty), so DoD#12 does not apply. The golden suite
  exists (`tests/golden/`), so DoD#3 does.
- Existing code to reuse:
  - `src/ui/table/Table.tsx` → `OpenStats`, `handlersFor`, the pointerdown effect, `SeatStats` (no new state machine).
  - `src/ui/styles.css` → `.visually-hidden` (`:13-20`) for the button's name text.
  - `e2e/support/keyboard.ts` → `buttonTabKey`.
  - `e2e/support/table-locators.ts` → `yourActions`, `enabledActions`, `actionCount`, `nextTurnPaused`, `handOver`, `box`.
  - `e2e/support/paused-clock.ts` → `installPausedClock`, `runUntil`, `runUntilMyTurn`, `axeWithPausedClock`.
  - `e2e/support/hand-records.ts` → `seedStoredSessions`, `storedSessions`, `header`, `handOver`.
  - `e2e/support/table-harness-bundle.ts` → `buildTableScenes`, `openTableScene`, `stubReplayWords`.
  - `e2e/support/axe.ts` → `expectNoSeriousAxeViolations`.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | Each bot seat's first child is `<button type="button" class="seat-stats-target" aria-expanded="true|false"><span class="visually-hidden">Ben's stats</span></button>`. It is absolutely positioned over the whole seat box (`inset: 0; z-index: 1`), transparent, with `border-radius: inherit` and a visible `:focus-visible` outline. Its accessible name is `"<Name>'s stats"`. It is a disclosure toggle: the name stays the same and `aria-expanded` tells open from closed. | (b) `aria-label` with no text (seat text unchanged, but `e2e/table.spec.ts` would have to read names differently); (c) a visible "Stats" chip inside the seat (changes seat height and the TASK-3.16 geometry); (d) name "Show Ben's stats" | The target equals the seat box, so it is ≥ 132 x 58 px whatever the font, and no seat geometry changes. The name contains the seat's visible name (WCAG 2.5.3) and matches the panel's group name. | yes | Approved by Q-1 (autopilot, recommended) |
| D-2 | Keyboard behaviour: Tab focus alone opens nothing. Enter or Space toggles the panel (opens it, and pins it as a tap would, A-4; a second press closes it). Escape on the focused button closes that seat's panel and focus stays on the button. Focus leaving the button (`onBlur`) closes that seat's panel, whichever way it was opened. | (b) Open on focus, close on blur (like hover); (c) Enter or Space only open, and a second press does nothing | AC#6 says Enter or Space opens. Opening on focus would pop panels while tabbing past. Toggling matches TASK-3.14's tap toggle. | yes | Approved by Q-2 (autopilot, recommended) |
| D-3 | Edit the locked tests that count table buttons so they count the 5 new stats buttons exactly, rather than designing around them (§5 table). | Use a non-button control (fails AC#1 "native button") | Each edited check stays as strict as before: the exact count, and every button name from an allow-list. | yes | Approved by Q-3 (autopilot, recommended) |

## 5. Design

### Files to create / modify
- `src/ui/table/Table.tsx` — `Seat` renders the stats button for bot seats. `SeatStatsHandlers` gains
  `onMouseDown`, and the button gets `onKeyDown` (Escape) and `onBlur` (D-2, A-3, A-5).
- `src/ui/styles.css` — `.seat-stats-target` overlay, its `:focus-visible` outline, and `.seat-stats` given
  `z-index: 2` so the panel stays above the button.
- `e2e/table-controls.spec.ts` — new acceptance spec (SPEC-01..06).
- `tests/ui/seat-stats-target.test.tsx` — new unit test (SPEC-07).
- `tests/table/opponent-stats.test.ts` — unit test edit (§ Locked-test edits).
- `tests/ui/table.acceptance.test.tsx` — locked edit.
- `tests/ui/table-home.acceptance.test.tsx` — locked edit.
- `e2e/table.spec.ts` — locked edit.

### Locked-test edits (D-3, Q-3)
Before the build, the orchestrator runs these unlocks (one per owner per locked file, owners taken from
`doit/<owner>/state.json` `locked_tests`) and notes each on the owner task. The builder does not run unlocks.
- `python3 SKILL_DIR/scripts/doit.py unlock TASK-3.1 tests/ui/table.acceptance.test.tsx --reason "TASK-3.17 D-3 (Q-3): count the 5 bot seat stats buttons"`
- `python3 SKILL_DIR/scripts/doit.py unlock TASK-3.15 tests/ui/table.acceptance.test.tsx --reason "TASK-3.17 D-3 (Q-3): count the 5 bot seat stats buttons"`
- `python3 SKILL_DIR/scripts/doit.py unlock TASK-2.14 tests/ui/table-home.acceptance.test.tsx --reason "TASK-3.17 D-3 (Q-3): count the 5 bot seat stats buttons"`
- `python3 SKILL_DIR/scripts/doit.py unlock TASK-3.1 e2e/table.spec.ts --reason "TASK-3.17 D-3 (Q-3): allow the bot seat stats button names"`
| File | Owner task(s) | Edit |
|---|---|---|
| `tests/ui/table.acceptance.test.tsx` | TASK-3.1, TASK-3.15 | `:31` `toHaveLength(1)` becomes `toHaveLength(6)`, with the comment "Leave table and the 5 bot seats' stats buttons (TASK-3.17)". Before the `not.toMatch` at `:33-36`, also strip `/<button type="button" class="seat-stats-target"[^>]*>.*?<\/button>/gs`, and assert that this pattern matched exactly 5 times. |
| `tests/ui/table-home.acceptance.test.tsx` | TASK-2.14 | `:44` `toHaveLength(1)` becomes `toHaveLength(6)`, with the same comment. The header counts (`:26`, `:31`) and the +1 Home comparison (`:33-35`) stay as they are. |
| `e2e/table.spec.ts` | TASK-3.1 | `BUTTON_NAME` (`:28-29`) gains the alternative `[A-Z][a-z]+'s stats`. Nothing else changes. |
| `tests/table/opponent-stats.test.ts` (unit, not locked) | TASK-3.14 | `:42-44`: the seats now contain exactly 5 `class="seat-stats-target"` buttons, all `aria-expanded="false"`, and no `tabindex`. `not.toContain('data-part="stats')` stays. The test name is unchanged. |

No other check breaks. `e2e/table.spec.ts:114-118` counts only inputs, selects, textareas and links.
`e2e/action-bar*.spec.ts` count only inside "Your actions". The TASK-3.14 e2e tests hover and tap the seat
centre, which is now the button, a descendant of the `<li>`, so `pointerenter` and `click` still reach the
`<li>` handlers. SSR seat parsers read `data-part` spans, which are unchanged, and the hidden name text has no
" · ".

### Components, interfaces and data
- Bot seat markup (closed): `<li data-seat="2" class="seat" style="…"><button type="button"
  class="seat-stats-target" aria-expanded="false"><span class="visually-hidden">Ben's stats</span></button><span
  data-part="name">Ben</span>…</li>`. When open, the button has `aria-expanded="true"` and the TASK-3.14
  `SeatStats` group renders as before. There is no `aria-controls`: the panel is absent while closed.
- `SeatStatsHandlers` adds `onMouseDown: (event: React.MouseEvent) => void` (`event.preventDefault()`, A-3) on the `<li>`.
  The button gets `onKeyDown` (Escape: `preventDefault()`, then close if `open?.seat === seat`) and `onBlur`
  (close if `open?.seat === seat`). Both use the functional `setOpen((o) => …)` form.
- The user's seat is unchanged and has no button.

### Rules and algorithms
- Enter or Space on the button fires a native `click`. It bubbles to the `<li>`'s existing `onClick`: if that
  seat is already pinned it closes, otherwise it opens pinned (TASK-3.14 A-3).
- Worked sequence (stats-10, Ben on seat 2): focus Ben's button → no panel. Enter → panel open, `aria-expanded="true"`.
  Escape → closed, and focus is still on Ben's button. Space → open. Tab → focus moves to Cal's button, and Ben's
  panel closes (blur). Cal's panel stays closed.

### Error handling and configuration
N/A. There are no new errors, settings or persisted data.

## 6. Behaviour specification

### SPEC-01: Tab reaches every table control, and each is native
- Verifies: AC#1, DoD#1, DoD#7
- Behaviour: Given the app at 1280 x 720 with words `9e3779b9 1 2 3` under the paused clock, at the user's first
  turn (`runUntilMyTurn`), with focus on the `h1`. When the tab key (`buttonTabKey`) is pressed repeatedly
  (stopping when focus returns to an element already seen, at most 40 presses, recording each `activeElement`).
  Then the focused set includes: the checked Speed radio, Home, Leave table, the 5 buttons named `"<Name>'s stats"`
  (one per bot seat, names from the seats), every enabled button in "Your actions", and Hint. Every recorded
  element's tag is `BUTTON`, `INPUT`, `A`, `SELECT` or `TEXTAREA`, and none has a positive `tabindex`. Axe reports
  no serious or critical violation. Runs in Chromium and WebKit.
- Verification: acceptance `e2e/table-controls.spec.ts::tab reaches every action button, the header controls and every bot seat's stats button`

### SPEC-02: Enter on a focused Call button calls
- Verifies: AC#2, DoD#1
- Behaviour: Given the SPEC-01 table at the user's first turn, where "Your actions" has a button matching
  `^Call \$(\d+)$` (amount n), When that button gets focus (`locator.focus()`) and Enter is pressed, Then
  `data-action-count` rises by exactly 1, the user's stack falls by exactly n, and the Call button is no longer
  enabled.
- Verification: acceptance `e2e/table-controls.spec.ts::enter on the focused call button calls`

### SPEC-03: Space on a focused Fold button folds
- Verifies: AC#3, DoD#1
- Behaviour: Given the SPEC-01 table at the user's first turn, When `Fold` gets focus and Space is pressed, Then
  `data-action-count` rises by exactly 1, the user's seat `[data-part="action"]` reads `Folded`, and
  `nextTurnPaused` returns `done` (no further user turn in the hand).
- Verification: acceptance `e2e/table-controls.spec.ts::space on the focused fold button folds`

### SPEC-04: Tab and Enter on Rebuy rebuys; bust dialog buttons are at least 44 x 44
- Verifies: AC#4, AC#5, DoD#1, DoD#7
- Behaviour: Given the `e2e/rebuy.spec.ts` A-6 seed (user on $4 in the big blind of hand 13, words
  `9e3779b9 1 2 3`), resumed and run to the bust dialog "Out of chips". When its buttons are measured, Then Rebuy
  and Leave table are each at least 44 x 44 CSS px. When the tab key is pressed, Then Leave table is focused.
  When Shift plus the tab key is pressed, Then Rebuy is focused. When Enter is pressed, Then no dialog remains,
  the header reads `Cash · 6 players · $4/$8 · Hand #14`, and the stored session's `rebuys` becomes 1. Axe is clean
  while the dialog is open.
- Verification: acceptance `e2e/table-controls.spec.ts::tab to rebuy and enter rebuys, and the bust dialog buttons are at least 44 px`

### SPEC-05: Table controls are at least 44 x 44 at 1280 x 720
- Verifies: AC#5, DoD#1
- Behaviour: Given the SPEC-01 table at the user's turn, When the bounding boxes are measured, Then each of these
  is at least 44 x 44 CSS px: Home, Leave table, each Speed `<label>` (A-1), Hint, and each of the 5 stats buttons.
  When Leave table is clicked, Then the Leave-now dialog's Cancel and Confirm are each at least 44 x 44, and
  Cancel closes it. Given scene `ten-seat-hint`, Then all 9 stats buttons are at least 44 x 44, and each one's box
  equals its seat `<li>` box to within 1 px.
- Verification: acceptance `e2e/table-controls.spec.ts::leave table, speed, home, hint, stats buttons and leave dialog buttons are at least 44 px`

### SPEC-06: Keyboard opens and closes a seat's stats panel
- Verifies: AC#6, DoD#1, DoD#7
- Behaviour: Given scene `stats-10`, When `Ben's stats` (button) gets focus, Then no `[data-part="stats"]` exists
  and it has `aria-expanded="false"`. When Enter is pressed, Then the group `Ben's stats` shows `VPIP 30%`,
  `PFR 20%`, `Aggression 50%`, `over 10 hands`, the button has `aria-expanded="true"`, and axe is clean. When
  Escape is pressed, Then no panel remains, `aria-expanded="false"`, and Ben's button is still focused. When Space
  is pressed, Then the panel is open again. When the tab key is pressed, Then focus is on another control and no
  panel remains. When Ben's button gets focus again and Enter is pressed twice, Then no panel remains (toggle).
  When focus is on the document body and Enter and Escape are pressed, Then no panel opens. Runs in Chromium and
  WebKit.
- Verification: acceptance `e2e/table-controls.spec.ts::enter or space opens a seat's stats and escape or moving focus closes them`

### SPEC-07: Stats button markup
- Verifies: AC#1, AC#6, DoD#1
- Behaviour: Given `TableView` rendered with `renderToString` for `FLOP_BET` (6 seats) and `TEN_SEAT_FLOP`,
  Then every bot seat `<li>` starts with exactly one `<button type="button" class="seat-stats-target"
  aria-expanded="false">` whose text is `<Name>'s stats`, where `<Name>` is that seat's `data-part="name"`. The
  user's seat has no `<button>`. No seat has a `tabindex`. The `data-part` spans of every seat are byte-identical
  to the same markup with the buttons removed.
- Verification: unit `tests/ui/seat-stats-target.test.tsx::every bot seat starts with its named stats button and the user's seat has none`

### SPEC-08: Earlier suites, lint, typecheck, tests, coverage and boundaries
- Verifies: DoD#2, DoD#3, DoD#4, DoD#5, DoD#6, DoD#8, DoD#9, DoD#10, DoD#11, DoD#12
- Behaviour: Given the change, When the checks run, Then `npm run lint`, `npm run typecheck`, `npm test`
  (including `tests/golden/*`, with coverage thresholds holding) and `npm run e2e` pass, including the TASK-3.14
  hover and tap tests unchanged. No engine, bots, advice or statistics file changes, so DoD#5 and DoD#6 hold
  trivially. DoD#9 is N/A (no strategy content). DoD#12 is N/A (no service worker yet). SPEC-01 also records
  requests and expects only the app's origin (DoD#8). CI is green on the branch, and the story doc is published.
- Verification: command `npm run lint && npm run typecheck && npm test && npm run e2e`

## 7. Edge cases
- 2-10 seats: the button fills each seat box, which is never below 132 x 58 px. SPEC-05 covers 10 seats.
- A bot replaced while its button is focused: the `<li>` key is the seat number, so focus stays. The name and
  panel follow the new bot (TASK-3.14 recomputes on every render).
- Hover on one seat while another is focused: the hover panel follows the TASK-3.14 rules. Enter on the focused
  seat moves the panel there (single open panel).
- Leaving (A-4 of TASK-10.2) and modal dialogs: a modal makes the seats inert, so this needs no handling.
- Escape inside the bust dialog stays ignored (`BustDialog.tsx:22-26`). Escape in the Leave dialog still cancels.
- Touch: a tap fires `mousedown`, whose default is prevented (A-3). The TASK-3.14 tap tests still pass.

## 8. Security considerations
N/A. This is markup, CSS and tests only. There is no new input, dependency, storage, network use or randomness.

## 9. Non-functional
- Every listed target is ≥ 44 x 44 CSS px at 1280 x 720 in Chromium and WebKit (SPEC-04, SPEC-05).
- There are no speed or scale checks, so nothing joins the slow group.

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run build && npm run preview`, then open http://localhost:4173 at 1280 x 720, start a game,
  and use only the keyboard: Tab to a bot seat's stats button, press Enter (panel opens), then Escape (it closes),
  Tab on (it stays closed), then Tab to Call and press Enter.
- New tests: `e2e/table-controls.spec.ts` → SPEC-01..06; `tests/ui/seat-stats-target.test.tsx` → SPEC-07.
- Judge's end-to-end scenario: the Run command above, plus a mouse hover and a click on a seat to confirm the
  TASK-3.14 behaviour is unchanged, in Chromium and WebKit.

## 11. Open questions
None. Q-1 (D-1), Q-2 (D-2) and Q-3 (D-3) were answered on 2026-11-29 (autopilot, recommended options; listed for
the user's review).

## 12. Clarifications log
See `doit/TASK-3.17/qa.md`.
