# Spec: TASK-3.28 — Read the showdown result on the felt without cramped wrapping

Status: READY (approved 2026-11-29, autopilot)
Task: TASK-3.28 · Parent/epic: TASK-3 · Requirements: n/a (follow-up of TASK-3.16 judge J-1-01, doc-219) · Dream: limit-holdem-trainer

## 1. Summary
The felt result band (max 412 px, TASK-3.16) lays "Hand over", the Winners list and the Shown hands list out
side by side. The lists get squeezed, so "Pair of kings" breaks one word per line and "Ben wins $16" wraps
(measured on `main`: 3 lines each in the `shown-hands` scene, Chromium). This task makes the band a stack:
"Hand over" on top, then one row per winner or shown hand. Each row has two short lines that never wrap (the
win/show line over the hand name), with the two cards beside them. The change is CSS only. It has a width
budget that holds with Linux's wider fonts, and the tests force wide fonts so macOS runs catch what Linux
would show.

## 2. Scope
- In scope:
  - `src/ui/styles.css`: the hand-result band always stacks. Winners and Shown hands items become a two-line
    grid (text column with `white-space: nowrap`, cards column). Fixed 16 px line heights keep the height
    independent of the font.
  - New e2e spec `e2e/result-lines.spec.ts` (SPEC-01..03), run in Chromium and WebKit with the default font
    plus two forced wide fonts.
  - One locked-test edit in `e2e/side-pot-result.spec.ts` (SPEC-04, approved by Q-1). Before build, the orchestrator unlocks
    this file under TASK-3.26 (its only owner) and notes the edit there.
- Not doing:
  - No markup, view-model or wording change (`Table.tsx`, `hand-result.ts` untouched). The text is the same
    and only the `·` separator is hidden visually. It is already `aria-hidden`, and `textContent` still
    reads "Ben wins $16 · Pair of kings".
  - No change to the Pot winners rows (TASK-3.26 layout). A 3-way split line can still wrap there (A-3).
  - No change to the felt, seats, board, pot line, review panel or the 412 px cap.
  - No handling of results with more than 5 rows, e.g. 1 winner plus 5 shown hands (A-4, scope concern).
  - No screenshot-baseline test.
- Scope budget: files=3, lines=220

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | The longest strings the band must hold are the win line "Quin wins $15,000", the show line "Quin shows" and the hand name "Full house, sevens over threes". | yes | Names are ≤ 4 chars (`src/bots/lineup.ts:7-36`, "Quin"). The largest pot is a sit-and-go's 10 × 1,500 = 15,000 chips (`src/table/session.ts:130`), and "$15,000" is longer than "15,000" (`src/table/money.ts:11-17`). The longest `handName` is a full house with two 6-letter plurals (`src/table/hand-result.ts:81-99`). | Test only real scenes (would not prove the budget) |
| A-2 | "Holds on Linux" is proven by geometry under forced wide fonts. Each check runs three times: default font, `Verdana, "DejaVu Sans", sans-serif`, and `"Courier New", "DejaVu Sans Mono", monospace`. Lines are counted with a Range's client rects (the TASK-3.26 method). | yes | Linux system-ui (DejaVu) is wider than macOS. Measured worst-case band width is 327 px with Verdana and 340 px with monospace, against 412 px. The forced fonts make macOS runs fail the way Linux would. | Linux-only screenshot baselines (need the Visual workflow, D-2 of TASK-3.26) |
| A-3 | The Pot winners rows keep their TASK-3.26 layout and may wrap for a 3-way split. | yes | AC#1's scenario is a single pot (no Pot winners list), and AC#2 asks only for fit. A `nowrap` there could overflow 412 px ("Side pot $121 · Ben wins $41, Ava wins $40, Cal wins $40" is about 480 px wide). | Make that row two lines too |
| A-4 | Up to 5 rows (title excluded) must fit, which is what the existing scenes need. The side-pot scene has 2 pot rows, 2 winners and 1 shown hand. | yes | Each row is 32 px with a 4 px gap. The band's bottom must stay above the user seat's top (y 470). 5 rows give 208 px and a bottom at about 462. 6 rows would reach about 479. | Two shown hands per row (more width risk) |

## 3. Current system
- `src/ui/table/Table.tsx:235-290` `HandResult`: `div[role=status].hand-result` > `p.hand-result-title`,
  optional `ul[aria-label="Pot winners"]`, `ul[aria-label="Winners"]`, optional `ul[aria-label="Shown hands"]`.
  A Winners `li` holds `span[data-part=winner]`, `span[aria-hidden] " · "`, `span[data-part=hand-name]`
  and `div.table-cards` (2 `PlayingCard`). A Shown `li` holds `span[data-part=shown]`, separator,
  `span[data-part=hand-name]` and `div.table-cards`. It renders inside `.table-felt` after the pot line
  (`Table.tsx:431`).
- `src/ui/styles.css:1066-1129`:
  - `.hand-result` is a flex row (`gap: 16px`, `max-width: 412px`, `padding: 6px 16px`).
  - `:has(> ul[aria-label='Pot winners'])` switches the band to a column (TASK-3.26 A-1).
  - `ul` is a wrapping flex row. `li` is a flex row (`min-height: 32px`, 14 px/600).
  - The cards are 22 × 31 px with `margin-left: 12px`.
- `.table-felt` (`styles.css:723-737`) is 372 px tall, a flex column with its content centred. Measured at
  1280x720 (6-max scenes): the felt spans y 126–498 and the user seat's top is at y 470.
- Root cause (measured on `main`, `shown-hands` scene, Chromium): the band is 412 px wide with the title,
  the Winners list and the Shown list as three flex columns. "Ben wins $16" and "Pair of kings" take 3 lines
  each.
- Locked tests that constrain this task:
  - `e2e/branded-table.spec.ts` (TASK-3.16): result inside `.table-felt`, clear of seats, board and pot line;
    side-pot-held scenes fit without scroll.
  - `e2e/side-pot-result.spec.ts` (TASK-3.26): side-pot parts take one line, lists ≥ 50% wide, items do not
    overflow, and `a single-pot result stays on one row`. That last test is replaced by SPEC-04 (Q-1).
  - `e2e/showdown-shown.spec.ts` (TASK-1.15) and `e2e/side-pots.spec.ts` (`toHaveText` uses
    `textContent`, so the hidden separator still matches "Ben wins $16 · Pair of kings").
  - `tests/ui/felt-result.test.tsx`, `tests/ui/hand-result*.acceptance.test.tsx` (markup, unchanged).
- Tests: `npm test` (Vitest), `npm run e2e` (Playwright, chromium + webkit, 1280x720,
  `playwright.config.ts`).
- Existing code to reuse:
  - `e2e/support/table-harness-bundle.ts` → `buildTableScenes`, `openTableScene`, scenes `shown-hands`,
    `ten-seat-review`, `side-pot-held`, `split-side-pot-held`. No new scene is needed.
  - `e2e/support/table-locators.ts` → `box`, `seatItems`.
  - `e2e/side-pot-result.spec.ts:15-17` → the Range line-top counting pattern (copy the idea; don't import
    from a spec file).
  - `e2e/branded-table.spec.ts:36-43` → the `intersects`/`inside` rect helpers (copy them; the spec file is
    locked and exports nothing).

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | The band always stacks: "Hand over" on its own row, then each Winners and Shown item on its own row. Each item is a 2-column grid: the text column (win/show line over the hand name, each `nowrap`) and the cards spanning both lines. The `·` separator is hidden in these items. This reverses TASK-3.26 A-1. | (b) Keep "Hand over" beside the lists (the locked test stays): the lists get about 380 − 80 − 12 = 288 px, and the worst-case row needs about 295 px with Verdana, so it fails A-1 on Linux. (c) One row per entry `text · hand [cards]` with wrapping at span boundaries: a long hand name drops to an unpredictable second line and leaves a dangling `·`. | Only (a) gives a proven budget. The worst case uses 340 of 412 px with monospace. The height is font-independent (32 px rows), and the side-pot band height (208 px) is unchanged. | yes | Q-1 (autopilot, 2026-11-29) |
| D-2 | CSS only. No markup change. | Add wrapper elements | The existing `data-part` spans and `.table-cards` are enough for grid placement. Locked markup tests stay untouched. | no | n/a |

## 5. Design

### Files to create / modify
- `src/ui/styles.css` — hand-result rules (replace `styles.css:1066-1129` rules as below)
- `e2e/result-lines.spec.ts` — new, SPEC-01..03
- `e2e/side-pot-result.spec.ts` — locked (TASK-3.26): replace the single-pot one-row test (SPEC-04, Q-1;
  unlocked by the orchestrator under TASK-3.26 before build)

### Components, interfaces and data
- No TS change. CSS rules (exact values; selector grouping is the builder's choice):
  - `.hand-result`: `flex-direction: column; align-items: stretch; gap: 4px`. Keep `max-width: 412px`,
    padding, background and radius. Delete the now-redundant `:has(> ul[aria-label='Pot winners'])` rule.
  - `.hand-result-title`: add `line-height: 16px`. Keep `white-space: nowrap`.
  - `ul[aria-label='Winners']`, `ul[aria-label='Shown hands']` inside `.hand-result`:
    `flex-direction: column; flex-wrap: nowrap; gap: 4px`.
  - Their `li`: `display: grid; grid-template-columns: auto auto; justify-content: start; align-items: center;
    column-gap: 8px; min-height: 32px; line-height: 16px`.
  - Their `li > [data-part]`: `grid-column: 1; white-space: nowrap`. Their `li > [aria-hidden='true']`:
    `display: none`. Their `li > .table-cards`: `grid-column: 2; grid-row: 1 / span 2; margin-left: 0`.
  - The Pot winners `ul`/`li` rules stay as they are.

### Rules and algorithms
- Width budget (A-1, A-2). Band width = 32 (padding) + text column + 8 + 48 (cards). The text column fits
  inside 412 − 32 − 56 = 324 px. Measured worst-case text column: about 239 px with Verdana and about 252 px
  with monospace.
- Height budget (A-4). Band height = 12 + 16 (title) + Σ(row 32 px) + 4 px per gap. For example:
  - `shown-hands` (3 rows): 12 + 16 + 4 + 96 + 8 = 136 px.
  - `side-pot-held` (5 rows): about 208 px, the same as `main` today (209).

### Error handling and configuration
- None (presentational).

## 6. Behaviour specification

Shared test setup for `e2e/result-lines.spec.ts`:
- `FONTS` = `default` (no override), `wide` (`* { font-family: Verdana, "DejaVu Sans", sans-serif !important; }`)
  and `mono` (`* { font-family: "Courier New", "DejaVu Sans Mono", monospace !important; }`).
- Each case runs `openTableScene`, then `page.addStyleTag` (when not default), then
  `await document.fonts.ready`.
- "One line" means a Range over the span's contents has client rects (width > 0) that share one rounded top.
- "Inside the band" means the span's rect lies within the status element's content box
  (border box minus padding), ±0.5 px.

### SPEC-01: Hand names and win lines sit on one line in a showdown result
- Verifies: AC#1
- Behaviour: Given the scenes `shown-hands` (Ben wins $16 with Pair of kings; Dee and You show),
  `ten-seat-review` (Full house, kings over jacks ×2) and `side-pot-held`, at 1280x720 in Chromium and WebKit,
  for each of the 3 fonts, When the result shows, Then:
  - every `[data-part]` span in the Winners and Shown hands lists takes one line and lies inside the band;
  - every one of their `li` has `scrollWidth <= clientWidth`;
  - the status box is ≤ 412.5 px wide;
  - in `shown-hands`, the Winners spans read exactly `['Ben wins $16', 'Pair of kings']`.

  On `main`'s CSS this test fails ("Ben wins $16" takes 3 lines).
- Verification: acceptance `e2e/result-lines.spec.ts::each hand name and win line in a showdown result sits on one line`

### SPEC-02: The longest possible lines still fit (width budget)
- Verifies: AC#1
- Behaviour: Given `shown-hands` and `side-pot-held`, for each of the 3 fonts, When the page sets the text
  of the spans to the A-1 worst cases, Then the SPEC-01 checks (one line, inside the band, no `li`
  overflow, ≤ 412.5 px) hold, and the band stays inside `.table-felt` and clear of every seat, the board and
  the pot line. The worst cases are:
  - every Winners `[data-part=winner]` → "Quin wins $15,000";
  - every `[data-part=shown]` → "Quin shows";
  - every Winners/Shown `[data-part=hand-name]` → "Full house, sevens over threes".
- Verification: acceptance `e2e/result-lines.spec.ts::the longest win line and hand name still fit on one line`

### SPEC-03: Side-pot result with Deal next hand fits in wide fonts
- Verifies: AC#2
- Behaviour: Given `side-pot-held` (Shown hands: 1) and `split-side-pot-held` (Shown hands: 0) at 1280x720
  in Chromium and WebKit, for each of the 3 fonts, When the result shows with Deal next hand, Then:
  - the Pot winners and Winners lists are visible, and the Shown hands list count is 1 / 0;
  - the status box is inside `.table-felt` (±0.5 px);
  - it does not intersect any seat `li`, the Board group or the pot line (`.table-pot, .table-pots`);
  - Deal next hand is inside 0,0–1280,720;
  - `scrollWidth <= clientWidth` and `scrollHeight <= 720`.
- Verification: acceptance `e2e/result-lines.spec.ts::a side-pot result with Deal next hand stays on the felt in every font`

### SPEC-04: Single-pot result puts Hand over above the Winners list (locked edit, Q-1)
- Verifies: AC#1
- Behaviour: Given `shown-hands`, When the result shows, Then there is no Pot winners list, and the "Hand
  over" title's bottom ≤ the Winners list's top + 0.5 px. This replaces the TASK-3.26 test
  `a single-pot result stays on one row` (same file, same position). No other line of the file changes.
- Verification: acceptance `e2e/side-pot-result.spec.ts::a single-pot result puts Hand over above the Winners list`

### SPEC-05: Everything else stays green and untouched
- Verifies: AC#1, AC#2
- Behaviour: Given the change, When the full checks run, Then lint, typecheck, unit and e2e all pass. Locked
  `e2e/branded-table.spec.ts`, `e2e/showdown-shown.spec.ts`, `e2e/side-pots.spec.ts`,
  `tests/ui/felt-result.test.tsx`, `tests/ui/hand-result.acceptance.test.tsx`,
  `tests/ui/hand-result-shown.acceptance.test.tsx`, `src/ui/table/Table.tsx` and `src/table/hand-result.ts`
  are byte-identical to `main`.
- Verification: command `npm run lint && npm run typecheck && npm test && npm run e2e && git diff --quiet main -- e2e/branded-table.spec.ts e2e/showdown-shown.spec.ts e2e/side-pots.spec.ts tests/ui/felt-result.test.tsx tests/ui/hand-result.acceptance.test.tsx tests/ui/hand-result-shown.acceptance.test.tsx src/ui/table/Table.tsx src/table/hand-result.ts`

## 7. Edge cases
- Fold-out result (winner text only, no hand name or cards): a one-line grid row under the title. Covered by
  the locked `e2e/next-hand.spec.ts`, `e2e/review.spec.ts` and `e2e/action-bar.spec.ts` staying green
  (SPEC-05).
- Split pot with 2 winners (`split-side-pot-held`): SPEC-03.
- 10 seats with the review open (`ten-seat-review`): SPEC-01.
- Wider Linux fonts: SPEC-01..03 run with wide and mono fonts.
- 6+ rows: not handled (A-4).
- Input, storage, concurrency and permissions: N/A, display-only.

## 8. Security considerations
- No new input, network, storage or dependency. Text is rendered by React. The tests only change test-page
  DOM text. Randomness: N/A.

## 9. Non-functional
- Band width ≤ 412 px and height font-independent (rows of 32 px). Side-pot band height ≤ 209 px (today's).
  Measured in SPEC-02/03. The new spec runs 3 short scene cases × 3 fonts and adds no slow test.

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run dev`, then start a 10-player game and play to a showdown. The result on the felt
  shows "Hand over", then one row per winner or shown hand, with no word-per-line wrapping. To run the e2e:
  `npx playwright test e2e/result-lines.spec.ts e2e/side-pot-result.spec.ts e2e/branded-table.spec.ts`.
- New tests: `e2e/result-lines.spec.ts` → SPEC-01, 02, 03. `e2e/side-pot-result.spec.ts` (edited) →
  SPEC-04.
- Builder: write `e2e/result-lines.spec.ts` first and confirm SPEC-01 fails on `main`'s CSS before
  changing `styles.css`.
- Judge scenario:
  1. Run the specs above in both browsers.
  2. Play a live 10-player hand to showdown, in Chromium and WebKit, with the review panel open.
  3. Screenshot the band. Check that "Pair of …" and "… win(s) $…" are each on one line and that the band
     clears the seats.
  4. Repeat once with a page style forcing `Verdana, "DejaVu Sans"`.

## 11. Open questions
- None. Q-1 approved (autopilot, 2026-11-29): D-1 always-stacked band and the SPEC-04 locked-test edit.
  The orchestrator unlocks `e2e/side-pot-result.spec.ts` under TASK-3.26 (its only owner) before build.

## 12. Clarifications log
See `doit/TASK-3.28/qa.md`.
