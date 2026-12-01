# Spec: TASK-2.25 — Label Game Config bot rows by position from the user, not fixed seat numbers

Status: READY (approved 2026-11-30, autopilot)
Task: TASK-2.25 · Parent/epic: TASK-2 (Launch and set up a session) · Requirements: n/a (follow-up of TASK-2.13 Q-1 / D-5, doc-216; touches the REQ-009 Opponents rows) · Dream: limit-holdem-trainer

## 1. Summary
Game Config labels each bot row `Seat N`, where N is the bot's seat in the line-up composed with the user at
seat `min(5, n)`. Since TASK-2.13 the user's seat is drawn at random on Start, so N no longer matches the seat
the bot gets at the table or in stored records. This story labels row k by its clockwise position from the
user: `Seat 1` is the first seat to the user's left, then `Seat 2`, and so on, as in the storyboard. Row order,
names and styles do not change. TASK-2.13's rotation already keeps every bot's clockwise order from the user
(D-3), so row k is the k-th bot clockwise at the table. New tests pin that. The locked tests from earlier
stories that read the old labels get label-text-only amendments.

## 2. Scope
- In scope:
  - `src/ui/config/GameConfigScreen.tsx`: the bot-row label text (one expression).
  - Two new acceptance test files (SPEC-01..03).
  - Label-text amendments to nine locked test files from earlier stories (Q-2, §5 "Locked-test amendments").
- Not doing:
  - Changing row order, names, styles, the row markup (`<li>`, `span.seat-label`, `span.seat-name`, the style
    select and its `aria-label`), the CSS, or the You row (`You · Seat chosen at random each session`).
  - Changing how style edits are keyed. `edits` stays keyed by the composition seat (`s.seat`,
    `GameConfigScreen.tsx:273`). That key is internal and never shown.
  - Any change to `src/table/session.ts`, `src/table/last-config.ts`, `src/ui/App.tsx`, the seating draw,
    rotation, session or hand records, or the persisted last-configuration format.
  - Showing seat numbers or positions on the Table. Changing the storyboard.
  - Adding explanatory text such as "numbered clockwise from your left" (Q-1 alternative e).
  - Changing `e2e/config-phone-width.spec.ts`, `tests/ui/game-config-prefill.acceptance.test.tsx`,
    `tests/ui/game-config-seat-style.acceptance.test.tsx` or `e2e/random-seat.spec.ts`. They pass unchanged
    under the recommended Q-1 option (§3).
- Scope budget: files=12, lines=420

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | AC#2 is checked two ways. (a) A render-level test exhaustively checks every table size 2..10, every preset, and every seating word pair `a, b` in `0..n-1`. It pushes the composed config through `configWithSeating(config, drawSeating(config, words))` and computes the clockwise order independently in the test, by walking seats from `userSeat + 1`. (b) Two browser runs with pinned seating words (6-max Mixed with one style edit, and 9-player Tough). | yes | (a) covers every reachable seating without randomness. (b) checks the real Start path (`App.startTable`, `src/ui/App.tsx:367-368`). | Browser only (slower, fewer cases); unit test on `botsClockwise` alone (circular) |
| A-2 | The render-level test passes `configForLineUp(DEFAULT_SESSION_CONFIG, n, preset)` both to `GameConfigScreen` and to the seating functions. Game Config recomputes `seated` from the same inputs (`GameConfigScreen.tsx:116`), so with no edits the two are equal. | yes | `renderToString` cannot click Start. | Capture `onStart` through a DOM renderer (no DOM test environment is used for Game Config today) |
| A-3 | In the existing tests' comments, "Seat n" ("Each Opponents row as \"Seat n Name ...\"") stays as written. | yes | Still accurate. AC#3 limits edits to expected label text. | Reword the comments |

## 3. Current system
- Rows: `const bots = botsClockwise(seated)` (`src/ui/config/GameConfigScreen.tsx:204`) and
  `bots.map((s) => <li key={s.seat}><span className="seat-label">Seat {s.seat}</span>…`
  (`GameConfigScreen.tsx:261-264`). The You row is `GameConfigScreen.tsx:285-288`.
  `seated = configWithSeatStyles(configForLineUp(config, players, preset), preset, edits)`
  (`GameConfigScreen.tsx:116`). The user is at `min(USER_SEAT, players)` (`src/table/session.ts:183`).
- `botsClockwise` sorts bot seats by `(seat - userSeat + players) % players`
  (`src/table/session.ts:265-271`). Row index i (0-based) is therefore the (i+1)-th bot clockwise from the user.
  So the new label is `Seat ${i + 1}` and needs no new helper.
- Start: `App.startTable` runs `configWithSeating(config, drawSeating(config, seatingWords()))`
  (`src/ui/App.tsx:367-368`). `configWithSeating` moves every seat by the same `d` with its name and style
  (`src/table/session.ts:307-324`), so the clockwise order from the user is preserved. **AC#2 already holds in
  code.** This story adds the tests that prove it.
- Last configuration stores styles in `botsClockwise` order (`src/table/last-config.ts:23`, `:60`, `:117`).
  It is unaffected.
- Storyboard: the row label is `Seat {{s.seat}}` (`dreams/limit-holdem-trainer/storyboards/Config.dc.html:66`).
  The sample data numbers Ava..Eli `seat: 1..5` (`Config.dc.html:92-96`), which is clockwise from the user.
  The label column is 64px (`src/ui/styles.css:589-593`).
- Table markup used by the new e2e test: `li[data-seat]`, `li[data-user]`, `[data-part="name"]`, and
  `[data-part="style"]` (`src/ui/table/Table.tsx:263-267`).
- Tests: Vitest (`npm test`, `vitest run --coverage`) renders Game Config with `renderToString`
  (e.g. `tests/ui/game-config-random-seat.acceptance.test.tsx`). Playwright e2e runs Chromium and WebKit at
  1280×720 (`playwright.config.ts:3-15`).
- Existing code to reuse:
  - `src/table/session.ts` → `configForLineUp`, `configWithSeating`, `drawSeating`, `botsClockwise`,
    `TABLE_SIZES`, `DEFAULT_SESSION_CONFIG`.
  - `src/bots/lineup.ts` → `LINE_UP_PRESETS`, `BOT_NAMES`.
  - The `seatRows` regex helper pattern in `tests/ui/game-config-random-seat.acceptance.test.tsx:7-13`
    (copy it into the new test file. Locked files must not be imported from).
  - `e2e/support/table-harness-bundle.ts` → `stubSeatingWords`, `stubReplayWords`.
  - `e2e/support/hand-records.ts` → `header`. `e2e/support/paused-clock.ts` → `axeWithPausedClock`.
  - The `open()` / `rowTexts()` patterns in `e2e/random-seat.spec.ts:41-50` and `e2e/seat-style.spec.ts:73-83`.
- Tests that read the Opponents rows but pass unchanged under the recommended label (`Seat k`, same markup):
  - `e2e/config-phone-width.spec.ts:46` (TASK-2.19) asserts `/^Seat \d+$/`, which still matches.
  - `tests/ui/game-config-prefill.acceptance.test.tsx:45-48` (TASK-2.10) and
    `tests/ui/game-config-seat-style.acceptance.test.tsx:17-20` (TASK-2.8) filter on
    `<span class="seat-label">You<` and read names and styles only.
  - `e2e/random-seat.spec.ts:67` (TASK-2.13) reads the You row only.
  - `e2e/randomise-lineup.spec.ts:136-143` splits rows on spaces into a 3-token `Seat k Name` prefix. A 2-token
    label keeps that working, which a multi-word label would not.
  - No Game Config visual snapshot exists (`toHaveScreenshot` is used only in `e2e/cards.visual.spec.ts` and
    `e2e/table.visual.spec.ts`).

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | Row k (1-based, `botsClockwise` order) is labelled `Seat k`. Same `span.seat-label`; only the text changes: `Seat {i + 1}` from `bots.map((s, i) => …)`. | Bare number `k`; ordinal phrase (`1st left`); drop the label; add a caption explaining the numbering | Matches the storyboard (`Config.dc.html:66`, `:92-96`). Keeps markup, width and the `/^Seat \d+$/` layout check. Fewest locked-test edits. | yes | Approved by Q-1 (autopilot, recommended, 2026-11-30) |
| D-2 | Locked tests from earlier stories are amended exactly as listed in §5: expected label strings only, plus two forced non-text edits (a position-to-seat mapping in one join, and removal of variables the label change leaves unused). No assertion is removed or weakened. | Leave the old tests and fail; rewrite them around a helper | AC#3. Same unlock process as TASK-2.13 Q-3. | yes | Approved by Q-2 (autopilot, recommended, 2026-11-30) |
| D-3 | No production change beyond the label. AC#2 is satisfied by TASK-2.13 D-3's rotation and is proven by new tests. | Re-derive the rows from the drawn seating (impossible before Start; the draw happens on Start) | The seat is drawn on Start (`App.tsx:367-368`), so Game Config cannot know it. Clockwise position is the only stable label. | no | n/a |

## 5. Design

### Files to create / modify
- `src/ui/config/GameConfigScreen.tsx` — bot-row label `Seat {i + 1}` (D-1)
- `tests/ui/game-config-row-position.acceptance.test.tsx` — new: SPEC-01, SPEC-02
- `e2e/config-row-order.spec.ts` — new: SPEC-03
- `tests/ui/home.acceptance.test.tsx` — locked (TASK-2.1): label amendment
- `tests/ui/game-config-lineup.acceptance.test.tsx` — locked (TASK-2.5): label amendment
- `tests/ui/game-config-players.acceptance.test.tsx` — locked (TASK-2.2): label amendment
- `tests/ui/game-config-random-seat.acceptance.test.tsx` — locked (TASK-2.13): label amendment
- `e2e/lineup-choice.spec.ts` — locked (TASK-2.5): label amendment + join mapping
- `e2e/seat-style.spec.ts` — locked (TASK-2.8): label amendment
- `e2e/last-config.spec.ts` — locked (TASK-2.10): label amendment
- `e2e/players-choice.spec.ts` — locked (TASK-2.2 and TASK-1.57): label amendment
- `e2e/randomise-lineup.spec.ts` — locked (TASK-2.9): label amendment

### Components, interfaces and data
- `GameConfigScreen`: in the bot-row map, `bots.map((s, i) => …)` renders
  `<span className="seat-label">Seat {i + 1}</span>`. `key={s.seat}` and the `edits` key `s.seat` are
  unchanged. No new exports, props or data.

### Rules and algorithms
- Label for row i (0-based) = `Seat ${i + 1}`. Range 1..n-1. Worked examples (user at `min(5, n)` in the
  composed config):
  - 6 players Mixed: `Seat 1 Ava TAG`, `Seat 2 Ben Calling station`, `Seat 3 Cal Maniac`, `Seat 4 Dee Rock`,
    `Seat 5 Eli TAG` (was `Seat 6, 1, 2, 3, 4`).
  - 9 players: `Seat 1`..`Seat 8` (was `6, 7, 8, 9, 1, 2, 3, 4`).
  - 2, 3, 4 players: `Seat 1`..`Seat n-1`, which is the same text as before (the user sat at seat n).
- After Start with seating words `a, b`: `userSeat = ((u0 - 1 + a) mod n) + 1` (`u0 = min(5, n)`), and the bot
  in row k sits at table seat `((userSeat - 1 + k) mod n) + 1`.
  - Example: 6 players, words `5, 3` → user seat 4. Rows 1..5 sit at seats 5, 6, 1, 2, 3.
  - Example: 9 players, words `7, 0` → user seat 3, button 4. Rows 1..8 sit at seats 4, 5, 6, 7, 8, 9, 1, 2.

### Locked-test amendments (D-2 / Q-2) — exhaustive
Old → new mapping for the default 6-max rows: `Seat 6`→`Seat 1`, `Seat 1`→`Seat 2`, `Seat 2`→`Seat 3`,
`Seat 3`→`Seat 4`, `Seat 4`→`Seat 5`. Apply it **only to Game Config row strings**, never to Table seat strings
such as `'6 TAG'`.
1. `tests/ui/home.acceptance.test.tsx:73-77` (TASK-2.1): the five rows become `Seat 1`..`Seat 5` (Ava..Eli).
2. `tests/ui/game-config-lineup.acceptance.test.tsx` (TASK-2.5):
   - `:51-55`: `Seat 1`..`Seat 5`.
   - `:66`: `['Seat 1', 'Ava', 'Maniac']`.
   - `:70-77`: `'Seat 1'`..`'Seat 8'`.
   - `:85` is unchanged (`Seat 1`).
3. `tests/ui/game-config-players.acceptance.test.tsx:114-117` (TASK-2.2): the expected label becomes
   `` `Seat ${i + 1}` ``. Remove the now-unused `userSeat` / `botSeats` locals, e.g.
   `Array.from({ length: n - 1 }, (_, i) => [`Seat ${i + 1}`, BOT_NAMES[i], MIXED_LABELS[i % 4]])`.
4. `tests/ui/game-config-random-seat.acceptance.test.tsx:24,32` (TASK-2.13): the expected label becomes
   `` `Seat ${i + 1}` ``. Remove the now-unused `userSeat` local.
5. `e2e/lineup-choice.spec.ts` (TASK-2.5):
   - `MIXED_ROWS` at `:7-11` → `Seat 1`..`Seat 5`.
   - `:160` → `'Seat 1 Ava Maniac'`.
   - `:150-152` and `:168` are unchanged.
   - Join at `:112`: the row label no longer carries the table seat. Map position to table seat with the user
     pinned at seat 5 of 6 (`stubSeatingWords [0, 0]`, `:69`):
     `seat: String(((4 + Number(seat.replace('Seat ', ''))) % 6) + 1)`. Position 1 maps to 6, 2 to 1, …, 5 to 4.
   - The `expect(seated.sort(bySeat)).toEqual([...listed].sort(bySeat))` assertion is kept as is.
6. `e2e/seat-style.spec.ts` (TASK-2.8): the row strings at `:143-147`, `:156-160`, `:169-173`, `:187-191` and
   `:222-226` take the 6-max mapping. The `tableStyles` expectations at `:124-130` and `:201-207` are unchanged.
7. `e2e/last-config.spec.ts` (TASK-2.10):
   - `AC1_ROWS` `:20-27` → `Seat 1`..`Seat 8` (names and styles unchanged).
   - `DEFAULT_ROWS` `:30-34` → `Seat 1`..`Seat 5`.
   - `:163` is unchanged.
8. `e2e/players-choice.spec.ts:126-130` (TASK-2.2, TASK-1.57): `/^Seat 1\s*Ava/` … `/^Seat 5\s*Eli/`.
9. `e2e/randomise-lineup.spec.ts` (TASK-2.9): `MIXED_DRAWN` `:120-124`, `:189-193` and `:200-204` take the
   6-max mapping. `:136-150` and the `tableStyles` expectation at `:172-173` are unchanged.

No other locked file may change. Any other locked-test failure is escalated to the orchestrator, not edited.

### Error handling and configuration
- None. The label is pure rendering with no inputs beyond the existing row list.

## 6. Behaviour specification

### SPEC-01: Bot rows are labelled by clockwise position from the user at every size and preset
- Verifies: AC#1
- Behaviour: Given Game Config rendered with `configForLineUp(DEFAULT_SESSION_CONFIG, n, preset)` for every
  n in `TABLE_SIZES` (2..10) and every preset in `LINE_UP_PRESETS`, When the Opponents rows are read, Then:
  - the bot rows' `span.seat-label` texts are exactly `['Seat 1', …, `Seat ${n-1}`]` in order;
  - row k's name is the k-th bot clockwise from the user in that config (computed in the test by walking
    seats `userSeat+1, userSeat+2, …` mod n);
  - the last row is `['You', 'Seat chosen at random each session']`;
  - at 6 players Mixed, the rows read `Seat 1 Ava`, `Seat 2 Ben`, `Seat 3 Cal`, `Seat 4 Dee`, `Seat 5 Eli`,
    and no bot-row label equals `Seat 6`. Ava's composition seat is 6, so this shows the fixed table seat
    number is gone.
- Verification: acceptance `tests/ui/game-config-row-position.acceptance.test.tsx::bot rows are labelled by clockwise position from the user`

### SPEC-02: Row k is the k-th bot clockwise from the user for every seating the draw can produce
- Verifies: AC#2
- Behaviour: Given for every n in 2..10, every preset, and every word pair `a, b` in `0..n-1`, the composed
  config `c = configForLineUp(DEFAULT_SESSION_CONFIG, n, preset)` and the Game Config rows rendered from it,
  When `t = configWithSeating(c, drawSeating(c, words a then b))` is seated, Then for every k in 1..n-1 the
  seat `((t.userSeat - 1 + k) mod n) + 1` in `t.seats` has the name shown in row k and the style that row's
  select has selected. The style comparison maps the select label back to the `BotStyle` value.
- Verification: acceptance `tests/ui/game-config-row-position.acceptance.test.tsx::row k is the k-th bot clockwise from the user after any seating draw`

### SPEC-03: In the browser, a started session seats row k's bot k seats clockwise from the user
- Verifies: AC#1, AC#2
- Behaviour: Given pinned seating words, When the Game Config rows are read and Start game is pressed, Then
  the table's bots clockwise from the user match the rows in order. Two runs:
  - Run 1, 6-max Mixed. Given a fresh browser with `stubSeatingWords [5, 3]` (user seat 4) and Game Config
    open with Cal's style changed to Rock, When the rows are read, Then they are `Seat 1 Ava Tight-aggressive`,
    `Seat 2 Ben Calling station`, `Seat 3 Cal Rock`, `Seat 4 Dee Rock`, `Seat 5 Eli Tight-aggressive`, and axe
    finds no serious violations. When Start game is pressed (header `Cash · 6 players · $4/$8 · Hand #1`),
    Then `li[data-user]` has `data-seat="4"`. The bot names at `li[data-seat]` 5, 6, 1, 2, 3 are Ava, Ben, Cal,
    Dee, Eli, and seat 1's `[data-part="style"]` reads `Rock`.
  - Run 2, 9 players Tough. Given `stubSeatingWords [7, 0]` (user seat 3), When the rows are read, Then they
    are `Seat 1`..`Seat 8` with Ava..Hal and only `Seat 1 Ava` a Maniac. After Start, the user is at
    `data-seat="3"`, the bot names at seats 4, 5, 6, 7, 8, 9, 1, 2 are Ava..Hal, and seat 4's style reads
    `Maniac`.
  - In both runs the check is: the table's bots, ordered by `(seat - userSeat + n) mod n`, have the same
    names as the rows, in row order.
- Verification: acceptance `e2e/config-row-order.spec.ts::row k's bot sits k seats clockwise from the user at 6 and 9 players`

### SPEC-04: Locked tests from earlier stories change only expected label text and keep every assertion
- Verifies: AC#3
- Behaviour: Given the nine amendments in §5 (and no other locked-file edits), When the full Vitest and
  Playwright suites run in Chromium and WebKit, Then all pass. For each amended file, the number of `expect(`
  calls equals the count on `main`. `git diff main` for those files shows only:
  - Game Config row label strings;
  - the `lineup-choice.spec.ts:112` position-to-seat mapping;
  - removal of the now-unused `userSeat`/`botSeats` locals in items 3–4.
  `e2e/config-phone-width.spec.ts`, `tests/ui/game-config-prefill.acceptance.test.tsx`,
  `tests/ui/game-config-seat-style.acceptance.test.tsx` and `e2e/random-seat.spec.ts` are byte-identical to
  `main` and pass.
- Verification: command `npm test && npm run e2e && for f in tests/ui/home.acceptance.test.tsx tests/ui/game-config-lineup.acceptance.test.tsx tests/ui/game-config-players.acceptance.test.tsx tests/ui/game-config-random-seat.acceptance.test.tsx e2e/lineup-choice.spec.ts e2e/seat-style.spec.ts e2e/last-config.spec.ts e2e/players-choice.spec.ts e2e/randomise-lineup.spec.ts; do [ "$(git show main:$f | grep -o 'expect(' | wc -l)" = "$(grep -o 'expect(' $f | wc -l)" ] || echo "COUNT CHANGED $f"; done; git diff --exit-code main -- e2e/config-phone-width.spec.ts tests/ui/game-config-prefill.acceptance.test.tsx tests/ui/game-config-seat-style.acceptance.test.tsx e2e/random-seat.spec.ts`

### SPEC-05: Only the label changes in production code; checks stay clean
- Verifies: AC#1, AC#3
- Behaviour: Given the change, When the checks run, Then:
  - `git diff --stat main -- src` lists only `src/ui/config/GameConfigScreen.tsx`, with the label expression
    as the only behavioural change;
  - lint (including Prettier), typecheck and `npm test` pass, and the coverage thresholds hold.
- Verification: command `git diff --stat main -- src && npm run lint && npm run typecheck && npm test`

## 7. Edge cases
- Heads-up (n = 2): one row, `Seat 1` (SPEC-01, SPEC-02, `game-config-lineup.acceptance.test.tsx:85`).
- Full ring (n = 10): labels `Seat 1`..`Seat 9`. The longest label is shorter than today's `Seat 10`, so the
  64px label column and the 320/375 px layout check (`e2e/config-phone-width.spec.ts`) are unaffected.
- Players or preset change: rows recompute from `botsClockwise(seated)`. Labels stay `Seat 1..n-1` (SPEC-01,
  existing lineup/players tests).
- Style edits and Randomise line-up: they change styles only, never order, so labels are unchanged
  (seat-style and randomise-lineup amendments, SPEC-03 run 1).
- Pre-filled last configuration (TASK-2.10): rows come from the same `botsClockwise` path
  (`e2e/last-config.spec.ts` amendment).
- Resume, rebuy and next hand: Game Config is not shown. N/A.
- Invalid input, concurrency, permissions, dependency failure: N/A (static rendering of an existing list).

## 8. Security considerations
- No new input, trust boundary, storage, network, dependency or randomness. The label is derived from the
  array index. React escapes the text. N/A.

## 9. Non-functional
- No performance impact (string per row). SPEC-02's exhaustive loop is at most 9 sizes × 3 presets × 100
  word pairs of pure function calls (well under 1 s). It is not a speed check, so it stays in the default suite.
- Layout: no width increase (§7). No new 1280×720 or wide-font check is needed. The existing
  `e2e/config-phone-width.spec.ts` keeps covering the row layout.

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run build && npm run preview`, then open `http://localhost:4173` → New game (or `npm run dev`)
- New tests:
  - `tests/ui/game-config-row-position.acceptance.test.tsx` → SPEC-01, SPEC-02
  - `e2e/config-row-order.spec.ts` → SPEC-03
- Locked-test unlocks: before the build, the orchestrator (not the builder) runs from the project root:
  - `python3 SKILL_DIR/scripts/doit.py unlock TASK-2.1 tests/ui/home.acceptance.test.tsx --reason "TASK-2.25 AC#3 (Q-2): bot-row labels by clockwise position"`
  - `python3 SKILL_DIR/scripts/doit.py unlock TASK-2.5 tests/ui/game-config-lineup.acceptance.test.tsx --reason "TASK-2.25 AC#3 (Q-2): bot-row labels by clockwise position"`
  - `python3 SKILL_DIR/scripts/doit.py unlock TASK-2.2 tests/ui/game-config-players.acceptance.test.tsx --reason "TASK-2.25 AC#3 (Q-2): bot-row labels by clockwise position"`
  - `python3 SKILL_DIR/scripts/doit.py unlock TASK-2.13 tests/ui/game-config-random-seat.acceptance.test.tsx --reason "TASK-2.25 AC#3 (Q-2): bot-row labels by clockwise position"`
  - `python3 SKILL_DIR/scripts/doit.py unlock TASK-2.5 e2e/lineup-choice.spec.ts --reason "TASK-2.25 AC#3 (Q-2): bot-row labels by clockwise position"`
  - `python3 SKILL_DIR/scripts/doit.py unlock TASK-2.8 e2e/seat-style.spec.ts --reason "TASK-2.25 AC#3 (Q-2): bot-row labels by clockwise position"`
  - `python3 SKILL_DIR/scripts/doit.py unlock TASK-2.10 e2e/last-config.spec.ts --reason "TASK-2.25 AC#3 (Q-2): bot-row labels by clockwise position"`
  - `python3 SKILL_DIR/scripts/doit.py unlock TASK-2.2 e2e/players-choice.spec.ts --reason "TASK-2.25 AC#3 (Q-2): bot-row labels by clockwise position"`
  - `python3 SKILL_DIR/scripts/doit.py unlock TASK-1.57 e2e/players-choice.spec.ts --reason "TASK-2.25 AC#3 (Q-2): bot-row labels by clockwise position"`
  - `python3 SKILL_DIR/scripts/doit.py unlock TASK-2.9 e2e/randomise-lineup.spec.ts --reason "TASK-2.25 AC#3 (Q-2): bot-row labels by clockwise position"`
  The orchestrator also notes each unlock on the owner task.
- Builder order: the new tests first (they fail on the old labels), then the one-line source change, then the
  §5 amendments exactly as listed.
- Judge end-to-end scenario: fresh browser → New game. The Opponents rows read `Seat 1 Ava … Seat 5 Eli`.
  Change Players to 9, 4 and 2: labels always run from `Seat 1` with no gaps. Back at 6, change Cal to Rock
  and press Start game. At the table, starting from the seat to the user's left and going clockwise, the
  bots are Ava, Ben, Cal (Rock), Dee, Eli. Repeat with Home → New game → Start → End session and start a few
  times. The user's seat varies, but the clockwise order from the user always matches the rows.

## 11. Open questions
None. Q-1 (label `Seat k`, clockwise from the user's left) and Q-2 (the nine locked-test amendments in §5) were answered with the recommended option (autopilot, 2026-11-30). See `doit/TASK-2.25/qa.md`.

## 12. Clarifications log
See `doit/TASK-2.25/qa.md`.
