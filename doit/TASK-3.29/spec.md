# Spec: TASK-3.29 — Keep big showdown results on the felt and off the seats at 10-seat tables

Status: READY (approved 2026-11-29, autopilot)
Task: TASK-3.29 · Parent/epic: TASK-3 · Requirements: n/a (follow-up of TASK-3.28 judge J-1-01, J-1-02, doc-222) · Dream: limit-holdem-trainer

## 1. Summary
At 10 seats the felt has little free space. A result with a Pot winners list is 412 px wide and runs into the two
lower side seats. A result with 6 or more rows runs into the user seat, and at 8–9 rows it also pushes the board
up under the top seats. This task turns the result at 9–10 seat tables into a fixed window: 330 px wide and
3 rows tall, placed under the board. Extra rows scroll inside the window, which has an always-visible thin
scrollbar and can be focused with the keyboard. The board is held clear of the top seats. Tables with 8 or fewer
seats are unchanged.

## 2. Scope
- In scope:
  - `src/ui/styles.css`: rules for a "crowded" table (9–10 seats) that has a result showing. They pin the board
    and shape the result window as in §5.
  - `src/ui/table/Table.tsx`: a `data-crowded` attribute on `.table-ring` for 9–10 seats. The result gets
    `tabIndex={0}` when it can scroll.
  - Three new scripted held scenes: 10 seats with 1 winner and 8 shown hands, 10 seats with a side pot, and
    9 seats with 1 winner and 7 shown hands.
  - New e2e spec `e2e/crowded-result.spec.ts`.
- Not doing:
  - No change at 2–8 seats. 6-max results keep the TASK-3.16 / TASK-3.28 layout byte for byte.
  - No wording, view-model (`src/table/hand-result.ts`) or review-panel change. No "more rows" text.
  - No change to seat slots, seat boxes, the 412 px cap for non-crowded tables, or the table column width.
  - No layout work for windows narrower than 1280 px. The table column shrinks there (`styles.css:1171`).
  - No shown cards on the seats, and no moving the result out of the felt (Q-1 alternatives).
- Scope budget: files=6, lines=320

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | "Crowded" means 9 or 10 seats. | yes | The 9- and 10-seat slots share the lower-side angles 52°/308° and the top-side angles 136°/224° (`src/table/table-view.ts:157-158`), so their geometry is the same. At 8 seats the lower side seats sit higher and further out (74°). | 10 seats only (the 9-seat bug would stay) |
| A-2 | The window shows "Hand over" plus 3 rows (max-height 136 px = 12 + 16 + 3 × 32 + 3 × 4). That is the most that fits between the pot line (bottom y 313) and the user seat (top y 470). | yes | Measured in §5. With the Calling-station line-up, 90% of 10-seat results have ≤ 3 rows (holdout `search-Calling-station.json`). | 2 rows at 412 px wide (fails AC#1 for wider bands) |
| A-3 | The result is focusable (`tabIndex=0`) only when it can scroll: crowded and rows ≥ 4. Rows = Pot winners + Winners + Shown hands items. A band with ≤ 3 rows never overflows, even with the worst-case strings in a monospace font (measured, §5). | yes | Keyboard users can scroll it (axe `scrollable-region-focusable`). Small results get no new tab stop, so tab order elsewhere stays the same. | Always focusable on crowded tables |
| A-4 | The scroll cue is a 6 px always-visible scrollbar (`::-webkit-scrollbar`, thumb `#a7aeb8`), which Chromium and WebKit both honour. The fourth row's cards peek in under the third. | yes | macOS overlay scrollbars hide until you scroll, so the user would not see that more rows exist. | Text cue "+5 more" (new user-visible text) |
| A-5 | Proving fit under Linux's wider fonts reuses the TASK-3.28 method: the default font, a forced Verdana/DejaVu Sans font and a forced Courier New/DejaVu Sans Mono font, plus the worst-case strings of TASK-3.28 A-1. Pot lines use "Main pot $15,000" / "Quin wins $15,000". | yes | Same as TASK-3.28 A-2. The measured worst case is 326 of 330 px in WebKit (mono) with the scrollbar. | Linux screenshot baselines |

## 3. Current system
- `src/ui/table/Table.tsx:235-290` `HandResult` renders `div[role=status].hand-result` (title, optional Pot
  winners `ul`, Winners `ul`, optional Shown hands `ul`). It is the last child of `.table-felt`, after the
  Board group and the pot line (`Table.tsx:411-431`). `.table-ring` holds the felt and `ul.table-seats`
  (`Table.tsx:410, 432`). `model.seats` lists every seat (`src/table/table-view.ts:253-260`).
- `src/ui/styles.css`:
  - `.table-ring` (`:717-721`) has padding 56/96/76.
  - `.table-felt` (`:723-737`) is 372 px tall, a centred flex column with `gap: 8px` and `padding: 0 24px 28px`.
  - `.seat` (`:775-797`) has `max-width: 190px` and `line-height: 15px`.
  - The result rules are at `:1066-1160` (max-width 412, padding 6/16, rows 32 px, 4 px gaps).
- Seat positions are the `slotPosition` percentages of the ring (`table-view.ts:155-172`).
- Measured on `main` at 1280x720, 10 seats (Chromium and WebKit agree to 1 px):
  - The felt is 112–752 × 126–498 and the felt centre is x 432.
  - Top seats: the top-centre seat is 337–527 × 89–152. The top-side seats are 106–295 and 569–758, both
    138–201.
  - Lower side seats: 95–244 and 600–788, both 421–484. With a 190 px seat their inner edges are at most 265 and
    at least 599.
  - User seat: 313–551 × 470–574.
  - The centred felt pushes the board up as the result grows. With 5 rows the board top is 135 and with 9 rows
    it is 63 (under the top seats). The band spans 226–638 when a Pot winners list is present.
- Locked tests that must stay green and unchanged:
  - `e2e/branded-table.spec.ts` (TASK-3.16), including `ten-seat-review`. That scene has 2 rows, so it does not
    scroll under the new rules (measured: band 304–560 × 322–422, board top 204).
  - `e2e/result-lines.spec.ts` (TASK-3.28) and `e2e/side-pot-result.spec.ts` (TASK-3.26/3.28).
  - `e2e/showdown-shown.spec.ts`, `e2e/side-pots.spec.ts`, `e2e/review.spec.ts`,
    `e2e/responsive-table.spec.ts`.
  - `tests/table/seat-slots.test.ts` (unchanged).
- Tests: `npm test` (Vitest), `npm run e2e` (Playwright, chromium + webkit, 1280x720).
- Existing code to reuse:
  - `tests/support/table-scenarios.ts:174-205` (`TEN_SEAT_SHOWDOWN`: a check/call loop to showdown) and
    `:224-232` (`fixedDeck`): generalise these into the new scenes. Don't copy-paste the loop a third time.
  - `e2e/support/table-scenes.tsx:44-66, 118-125` (`SCENES`, `HELD_SCENES`) and
    `e2e/support/table-harness-bundle.ts:293-317` (`TableScene`): register the scenes.
  - `e2e/result-lines.spec.ts:5-56, 58-95`: `Rect`, `intersects`, `inside`, `FONTS`, `LONGEST`,
    `openInFont` and the Range line counting. Copy the idea, because that spec is locked and exports nothing.
  - `e2e/support/table-locators.ts` → `box`, `seatItems`. `e2e/support/axe.ts` →
    `expectNoSeriousAxeViolations`.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | At 9–10 seats the result is a scrolling window under a pinned board: 330 px wide and 3 rows tall, with a visible scrollbar. It is focusable when it can scroll. | (b) Shown cards on each seat's box, with only winners on the felt: the most natural poker layout, but it changes the tuned seat boxes (TASK-3.16) and is a bigger story. (c) Move big results beside the table or into the review panel: the panel is open in some holds and the column is fixed, and the result would leave the felt. (d) Compact rows (name and cards only) beyond N: drops hand names, and 9 entries still need about 4 rows of 32 px, which does not fit. | Only (a) fits the measured free space for every row count, keeps all text and keeps 6-max untouched. | yes | Q-1 (option a, auto-accepted 2026-11-29) |
| D-2 | `data-crowded` is set from `model.seats.length >= 9` in `Table.tsx`. The CSS keys on `.table-ring[data-crowded]`. | CSS-only `:has(li:nth-child(9))` | The same flag drives `tabIndex`. It is explicit and testable. | no | n/a |

## 5. Design

### Files to create / modify
- `src/ui/styles.css` — crowded-table result rules (after the TASK-3.28 block at `:1157-1160`)
- `src/ui/table/Table.tsx` — `data-crowded` on `.table-ring`; `HandResult` gets `scrolls: boolean` → `tabIndex`
- `tests/support/table-scenarios.ts` — `TEN_SEAT_NINE_ROWS`, `TEN_SEAT_SIDE_POT`, `NINE_SEAT_EIGHT_ROWS`
- `e2e/support/table-scenes.tsx` — register the 3 scenes as held scenes
- `e2e/support/table-harness-bundle.ts` — add the 3 names to `TableScene`
- `e2e/crowded-result.spec.ts` — new, SPEC-01..05

### Components, interfaces and data
- `Table.tsx`:
  - `const crowded = model.seats.length >= 9`.
  - `<div className="table-ring" data-crowded={crowded ? '' : undefined}>`.
  - `HandResult({ result, scrolls })`, where `scrolls = crowded && (result.pots?.length ?? 0) +
    result.winners.length + result.shown.length >= 4`. The status div gets `tabIndex={scrolls ? 0 : undefined}`.
    There is no other markup change.
- CSS (exact values):
  - `.table-ring[data-crowded] > .table-felt:has(> .hand-result)`: `justify-content: flex-start; gap: 6px;
    padding-top: 64px` (board top = 126 + 14 + 64 = 204).
  - `.table-ring[data-crowded] .hand-result`: `flex-shrink: 0; max-width: 330px; max-height: 136px;
    overflow-y: auto; padding: 6px`.
  - `.table-ring[data-crowded] .hand-result::-webkit-scrollbar { width: 6px }`.
  - `::-webkit-scrollbar-thumb { background: #a7aeb8; border-radius: 3px }`.
  - Do not set `scrollbar-width` or `scrollbar-color`, because Chromium then ignores `::-webkit-scrollbar`.
- Scenes (held: review closed, Deal next hand showing, as `HELD_SCENES`). Use a generalised builder
  `checkdownTable(players, fixed, stacks?, moves?)`. It deals `configForPlayers(DEFAULT_SESSION_CONFIG,
  players)` from `fixedDeck(fixed)`, plays the optional opening `moves`, then calls or checks to showdown, with
  the user's moves through `applyUserAction` as in `TEN_SEAT_SHOWDOWN`:
  - `ten-seat-nine-rows` / `TEN_SEAT_NINE_ROWS`: board 7c 8d 9h Tc Js (the board straight ties everyone). The
    9th seat in showdown order holds a queen, so it wins with a queen-high straight. Nobody else holds a queen,
    a flush or a better straight. Result: 1 Winners item and 8 Shown hands items. The 10th seat ties the board,
    trails the queen and mucks (`src/engine/hand.ts:585-608`).
  - `ten-seat-side-pot` / `TEN_SEAT_SIDE_POT`: 10 seats. One seat starts short and is all-in preflop for less
    than a raise that the others call. Then check down. Result: a Pot winners list with 2 items, Winners ≥ 1,
    rows ≥ 4.
  - `nine-seat-eight-rows` / `NINE_SEAT_EIGHT_ROWS`: the nine-rows idea with 9 players. 1 Winner and 7 Shown.
  - The builder asserts these counts at build time (throw if they differ).

### Rules and algorithms
- Free space at 10 seats (measured, §3):
  - The board must stay below the top-side seats (bottom 201). Pinned at 204, the board spans 204–288 and the
    pot line 294–313. The window spans 318–455 (136 px), so the user seat (470) keeps a 15 px margin.
  - The window x span is 267–597 (330 px centred on 432). The lower side seats' inner edges are at most 265 and
    at least 599.
- Width budget: 330 − 12 (padding) − 6 (scrollbar) = 312 px for a row. A row needs text + 8 + 48.
  - Worst-case text measured on the candidate CSS: 204 px (default font), 239 px (Verdana) and 252 px (mono),
    so the worst row needs 308 ≤ 312.
  - Pot lines "Main pot $15,000 · Quin wins $15,000" stay one row, so 3 rows never overflow (A-3).
- Measured candidate, 4 holdout 10-seat hands (rows 5–9) × 3 fonts × 2 browsers: no seat or board overlap,
  every span on one line, no horizontal overflow, and the band stays inside the felt.

### Error handling and configuration
- None (presentational). The scene builders throw if a crafted deal does not give the stated counts.

## 6. Behaviour specification

Shared setup in `e2e/crowded-result.spec.ts`:
- Viewport 1280x720, Chromium and WebKit.
- `FONTS` are default / wide / mono, as in `result-lines.spec.ts:24-28`. Each check is applied after
  `addStyleTag` and `document.fonts.ready`.
- "Clear" means: the status box is inside `.table-felt` (±0.5 px) and intersects no seat `li[data-seat]`
  outside the band. The Board group intersects no seat. The band does not intersect the Board group or the pot
  line.

### SPEC-01: A Pot winners result at 10 seats stays on the felt and off every seat
- Verifies: AC#1
- Behaviour: Given `ten-seat-side-pot`, for each font, with the real text and again with the worst-case strings
  set in the page (Winners "Quin wins $15,000", Shown "Quin shows", hand names "Full house, sevens over threes",
  pot "Main pot $15,000", pot winners "Quin wins $15,000"), When the result shows, Then:
  - the band is clear;
  - the band is ≤ 330.5 px wide;
  - every `[data-part]` span takes one line;
  - no `li` and not the band has `scrollWidth > clientWidth`;
  - the Pot winners list has 2 items.

  On `main`'s CSS this fails (the band spans 226–638 and overlaps the lower side seats).
- Verification: acceptance `e2e/crowded-result.spec.ts::a side-pot result at 10 seats stays on the felt clear of every seat`

### SPEC-02: Nine rows at 10 seats fit in a scrolling window, all reachable
- Verifies: AC#2
- Behaviour: Given `ten-seat-nine-rows`, for each font, When the result shows, Then:
  - the band is clear;
  - the Winners list has 1 item and the Shown hands list has 8;
  - the band has `scrollHeight > clientHeight` and `clientHeight` ≤ 136.5;
  - the band has `tabindex="0"`.

  When the band is focused and End is pressed, Then the last Shown hands item lies within the band's visible
  box (±0.5 px). When Home is pressed, Then the Winners item lies within it. The page has no serious axe
  violation. On `main` this fails (the band runs past the felt and over the user seat).
- Verification: acceptance `e2e/crowded-result.spec.ts::nine result rows at 10 seats scroll inside the felt and stay reachable`

### SPEC-03: The worst-case strings still fit in the scrolling window
- Verifies: AC#1, AC#2
- Behaviour: Given `ten-seat-nine-rows`, for each font, When the TASK-3.28 A-1 worst-case strings are set,
  Then every `[data-part]` span takes one line, no `li` or band overflows horizontally, the band is ≤ 330.5 px
  wide and the band is clear.
- Verification: acceptance `e2e/crowded-result.spec.ts::the longest lines fit the 10-seat result window`

### SPEC-04: Small results at crowded tables don't scroll or take focus; 9 seats behave like 10
- Verifies: AC#1, AC#2
- Behaviour: Given `ten-seat-review` (2 rows), When shown, Then the band has no `tabindex`, has `scrollHeight <= clientHeight` and is clear. Given `nine-seat-eight-rows`, for each font, When shown, Then the band is clear, scrolls, has `tabindex="0"`, and Shown hands has 7 items.
- Verification: acceptance `e2e/crowded-result.spec.ts::small crowded results stay put and 9 seats get the same window`

### SPEC-05: 6-max results and earlier layout checks are unchanged
- Verifies: AC#3
- Behaviour: Given the fix, When the full checks run, Then:
  - lint, typecheck, unit and e2e all pass;
  - the locked TASK-3.16 / 3.26 / 3.28 specs are byte-identical to `main`.
- Verification: command `npm run lint && npm run typecheck && npm test && npm run e2e && git diff --quiet main -- e2e/branded-table.spec.ts e2e/result-lines.spec.ts e2e/side-pot-result.spec.ts e2e/showdown-shown.spec.ts e2e/side-pots.spec.ts tests/table/seat-slots.test.ts src/table/hand-result.ts`

### SPEC-06: 6-max results get no crowded flag or tab stop
- Verifies: AC#3
- Behaviour: Given `shown-hands` and `side-pot-held`, When shown, Then `.table-ring` has no `data-crowded`
  attribute and the status element has no `tabindex` attribute.
- Verification: acceptance `e2e/crowded-result.spec.ts::6-max results keep their layout and get no tab stop`

## 7. Edge cases
- 2–3 rows at 10 seats (`ten-seat-review`): no scroll, no tab stop (SPEC-04).
- 4–9 rows: scroll (SPEC-02). Pot winners with a wide pot line: SPEC-01 (worst-case strings).
- 9 seats: SPEC-04. 8 or fewer seats: unchanged (SPEC-05/06).
- Fold-out result (1 row, no cards) at 10 seats: ≤ 3 rows, no scroll. Covered by the existing locked e2e
  staying green.
- Review panel open: the table column width is unchanged (`styles.css:1171`), so the geometry is the same.
  Covered by `ten-seat-review` (review open) in SPEC-04 and the locked branded-table spec.
- Linux fonts: every SPEC runs 3 fonts. Input, storage, concurrency, permissions: N/A (display only).

## 8. Security considerations
- No new input, network, storage or dependency. React renders the text. Tests only change DOM text in the test
  page. Randomness: N/A (scenes are fixed decks).

## 9. Non-functional
- At 1280x720 with 9–10 seats, the window is ≤ 330 px wide and ≤ 136 px tall, and the board top is ≥ 202.
  Measured in SPEC-01..04. The new spec runs about 5 scenes × 3 fonts × 2 browsers and adds no slow test.

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run dev`. Start a 10-player game with Calling stations and play to showdowns. A big result
  shows "Hand over" plus 3 rows under the board, with a thin scrollbar. Scroll (or Tab to it and press End) to
  read the rest. No seat or board card is covered. To run the e2e: `npx playwright test e2e/crowded-result.spec.ts
  e2e/result-lines.spec.ts e2e/branded-table.spec.ts e2e/side-pot-result.spec.ts`.
- New tests: `e2e/crowded-result.spec.ts` → SPEC-01, 02, 03, 04, 06.
- Builder:
  - Write the spec first and confirm SPEC-01/02 fail on `main`'s CSS.
  - Write probes and screenshots only under the scratchpad or the holdout folder, never in the repo.
- Judge scenario:
  1. Run the specs above in both browsers.
  2. Replay the holdout 10-seat hands (rows 5–9) with the default font and Verdana, review closed and open.
  3. Check that no seat or board card is overlapped and that every row is reachable by scrolling and by
     keyboard.
  4. Play live 10-player Calling-station hands to a few showdowns.

## 11. Open questions
- None. Q-1 resolved: option (a), the 3-row scrolling window (D-1).

## 12. Clarifications log
See `doit/TASK-3.29/qa.md`.
