# Spec: TASK-5.5 — See the current level, its limits and hands to the next level in the header

Status: READY
Task: TASK-5.5 · Parent/epic: TASK-5 · Requirements: REQ-008.3, REQ-008.8, REQ-008.12, REQ-004.3 · Dream: limit-holdem-trainer

## 1. Summary
TASK-5.4 made each sit-and-go hand play at its level and made the Table header show that level's limits
(`Sit-and-go · 6 players · 40/80 · Hand #24`). This story adds the level and the countdown to that header:
`Sit-and-go · 6 players · Level 3 · 40/80 · 7 hands to next level · Hand #24`. From hand 91 it reads
`Level 10 (final)` with no countdown. Everything is derived from the hand number, so resume (which restores the
hand number) and the between-hands state after `nextHand` (AC#6) show the right level with no new stored data.

## 2. Scope
- In scope:
  - `src/engine/sit-and-go.ts`: new pure `handsToNextLevel(handNumber)`.
  - `src/table/table-view.ts`: `headerText` gains the level and countdown segments for a sit-and-go. Cash
    headers are unchanged.
  - New acceptance tests (Vitest and Playwright) for AC#1–AC#6 and the 1280 x 720 fit.
  - Edits to the existing tests that pin the old sit-and-go header (§10, five files, three of them locked).
  - The Table copy list (`tests/ui/table-copy.ts`) gains the sit-and-go header templates (A-4).
- Not doing:
  - Home's Resume subtitle (`resumeSummary`), which keeps `Sit-and-go · 6 players · 60/120 · 30 hands · paused`.
    The level on the Resume entry is TASK-5.6.
  - The Session Report header and the Home snapshot line (A-3). Both keep their current text.
  - Any change to stored records, `nextHand`, `dealHand`, `restoreSession` or the playtest. They already derive
    the level from the hand number (§3).
  - The session clock in the header (E04-S09, not built yet).
  - Layouts narrower than 1280 px. The table targets 1280 x 720 (`playwright.config.ts:3`). Below that, the
    header wraps exactly as the cash header does today (`.table-header` is `flex-wrap: wrap`,
    `src/ui/styles.css:640-650`).
  - Any CSS change unless the SPEC-08 fit check fails (A-5).
- Scope budget: files=12, lines=560

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | The level and countdown depend only on `TableState.handNumber`. While hand h's result is on screen (before `nextHand`), the header still shows hand h: hand 10's result reads `Level 1 · 20/40 · 1 hand to next level · Hand #10`. After `nextHand` (AC#6) it reads `Level 2 · 30/60 · 10 hands to next level · Hand #11`. | yes | The header's level, limits and `Hand #` always describe the same hand, and "hands remaining includes the hand in progress" (task description). The UI calls `dealHand(nextHand(t))` in one step (`src/ui/table/useTableSession.ts:90-94`), so the between-hands state is seen after a resume or a held deal. | Drop the count to 0 or switch to the next level as soon as hand 10 ends. |
| A-2 | Segment order follows the task's example: game · players · level · limits · countdown · hand. At the final level the countdown segment and its ` · ` are left out: `Sit-and-go · 6 players · Level 10 (final) · 600/1,200 · Hand #91`. | yes | This is the exact example in the task description. `Hand #N` stays last, which `e2e/support/hand-records.ts:182` (`/Hand #(\d+)$/`) and `e2e/rapid-pace.spec.ts:341-342` rely on. | Put the countdown after `Hand #`. |
| A-3 | The Session Report header (`src/table/session-report.ts:358`) and the Home snapshot line (`src/table/home-snapshot.ts:78`) keep their text. They reuse `GAME_LABEL`, not `headerText`. | yes | AC#1–AC#6 are about the Table header only. The report spans several levels (TASK-5.4 A-4). | Add the final level to the report header. |
| A-4 | `tests/ui/table-copy.ts` `header` gets three sit-and-go templates (§5). No `english-copy` scene renders a sit-and-go (`tests/ui/english-copy.acceptance.test.tsx:62` builds scenes from cash tables), so this changes no result today. | yes | The file's maintenance rule (`tests/ui/table-copy.ts:3-4`) says a story that adds Table copy edits its entry. The file is unlocked. | Leave the copy list alone. |
| A-5 | No CSS change is expected. Measured in Chromium at 600 weight 15 px, the longest countdown header (`Sit-and-go · 10 players · Level 9 · 400/800 · 10 hands to next level · Hand #81`) is 549 px in the system font and 660 px in Verdana. With the header actions (Speed radios, Home, Leave table) it fits the 1,264 px header row. If SPEC-08 fails anyway, the builder may change only `.table-header*` rules in `src/ui/styles.css`. The header line stays at 14 px or larger, and no text is cut or hidden. | yes | Measured, not guessed. A wrapped header would push Your actions down in a 720 px window. | Shrink the font up front, or move the countdown to its own element. |
| A-6 | "(final)" is shown when the level equals `SIT_AND_GO_LEVELS.length` (10), not a literal 10. | yes | The schedule is data. `sitAndGoLevel` already caps at `SIT_AND_GO_LEVELS.length` (`src/engine/sit-and-go.ts`). | Hard-code `level === 10`. |

## 3. Current system
- Toolchain: TypeScript strict, Vitest with v8 coverage, Playwright (Chromium and WebKit at 1280 x 720,
  `playwright.config.ts:3-15`), ESLint and Prettier. `npm test` runs every Vitest file. `npm run e2e` runs
  Playwright. Slow checks are opt-in through `test:slow` / `e2e:slow` (`package.json:17-19`).
- Header today: `headerText(config, handNumber)` returns
  `` `${GAME_LABEL[gameType]} · ${players} players · ${limitsText(config, handNumber)} · Hand #${handNumber}` ``
  (`src/table/table-view.ts:83-85`). `limitsText` uses `handStakes` and prints sit-and-go chips without `$`
  (`:77-81`). `tableView` sets `header: headerText(config, table.handNumber)` (`:291`). The UI renders it as
  `<p className="table-header-line">` (`src/ui/table/Table.tsx:426-427`). CSS: `src/ui/styles.css:640-662`.
- Thousands separators: `groupDigits` gives `1,200` (`src/table/money.ts:8-10`), so `600/1,200` already comes
  out of `limitsText` (codebase).
- Level: `sitAndGoLevel(handNumber) = min(⌈h / 10⌉, SIT_AND_GO_LEVELS.length)`, which throws
  `RangeError('Invalid hand number')` for a non-integer or < 1. `HANDS_PER_LEVEL = 10`
  (`src/engine/sit-and-go.ts`, TASK-5.4).
- Between hands: `nextHand` sets `handNumber + 1` and a sit-and-go's `stakes` to
  `handStakes(config, handNumber + 1)` (`src/table/session.ts:722-728`). So `tableView(nextHand(t))` already
  shows the next hand's limits. AC#6 adds the test that TASK-5.4 judge J-1-02 found missing (codebase).
- Resume: the session record is written after each completed hand from `nextHand(table)`
  (`src/table/session-record.ts:185-207`). `restoreSession` restores `handNumber: handsPlayed + 1` and
  `stakes: handStakes(config, handsPlayed + 1)` (`:335-349`). A hand in progress is never stored, so closing the
  app mid-hand 30 resumes at hand 30 (REQ-004.6, TASK-5.4 A-2) (codebase).
- Existing code to reuse:
  - `src/engine/sit-and-go.ts` `sitAndGoLevel`, `HANDS_PER_LEVEL`, `SIT_AND_GO_LEVELS` → the level and
    countdown. Do not repeat the schedule or the `/ 10`.
  - `src/table/table-view.ts` `limitsText`, `GAME_LABEL` → the limits and game name.
  - `tests/support/session-play.ts:29` `playHand(table, code)` → play a hand to the end with bots and
    check/call in the new Vitest acceptance test.
  - `tests/table/sit-and-go-levels.acceptance.test.ts:88-107` (`restoredAfter`) → the pattern for a table
    restored after n completed hands (copy, don't import: it isn't exported).
  - `e2e/sit-and-go-finish.spec.ts:36-66` (`seededSession`, `resumeToResult`) and
    `e2e/support/hand-records.ts` (`seedStoredSessions`, `playToResult`, `advanceToHand`, `handOver`) → seed
    and resume a sit-and-go at a late hand in Playwright.
  - `e2e/support/table-locators.ts` `header`, `box`, `expectSeatsFit`, `yourActions` and the wide-font list
    in `e2e/seat-chips.spec.ts:51-56` → the fit check.
  - `e2e/support/paused-clock.ts` `axeWithPausedClock` → axe.
- Header assertions in the existing tests (grep of `tests/` and `e2e/` for `Sit-and-go ·`, `20/40`, `Hand #`,
  `headerText(`, `.header)` and `table-header-line`):
  - Break, must be edited (§10): `tests/table/resume.acceptance.test.ts:108-110` (locked, TASK-2.6),
    `tests/table/sit-and-go-levels.acceptance.test.ts:281-283` (locked, TASK-5.4),
    `tests/table/table-size.acceptance.test.ts:93` (locked, TASK-2.2), `e2e/sit-and-go-start.spec.ts:23`
    (locked, TASK-5.1), `tests/table/game-type.test.ts:43-45` (unlocked).
  - Still pass unedited (prefix, `toContainText` or cash only): `e2e/sit-and-go-empty-seat.spec.ts:71`,
    `e2e/sit-and-go-see-results.spec.ts:93,136`, `e2e/last-config.spec.ts:246,285`,
    `e2e/game-type-choice.spec.ts:93`, `e2e/branded-table.spec.ts:108`, `e2e/table.spec.ts:199`,
    `e2e/short-stack.spec.ts:67,77`, `e2e/rapid-pace.spec.ts:341-342`, `e2e/next-hand.spec.ts:50`,
    `e2e/support/hand-records.ts:182`.
  - Not header text (no edit): `resume.acceptance:105` and `sit-and-go-levels.acceptance:285` (Resume
    subtitle), `session-report.acceptance:108`, `report-screen.acceptance:78`, `e2e/report-finish.spec.ts:39`
    (report header), the `home-snapshot*` lines.
  - Table-display tests and visual baselines: `e2e/table-display.spec.ts`,
    `tests/ui/table-display.acceptance.test.tsx`, `tests/table/table-view.test.ts` and `e2e/table.visual.spec.ts`
    contain no sit-and-go table. The `table-preflop-*.png` baselines are a cash table, so they are unaffected.
  - The sit-and-go e2e specs from TASK-5.7/5.8/5.11 (`sit-and-go-finish`, `sit-and-go-see-results`,
    `sit-and-go-leave`) assert only `Hand #N` with `toContainText`, or nothing in the header.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | `handsToNextLevel(handNumber): number \| null` lives in `src/engine/sit-and-go.ts` next to `sitAndGoLevel`. | A table-view-only helper. | The countdown is schedule logic. The engine directory already holds the schedule and stays free of UI imports. TASK-5.6 can reuse it. | no | n/a |
| D-2 | `TableViewModel.header` stays one string, and the UI is unchanged. | Split the header into parts or elements. | The ACs read the header as text. No markup or axe change is needed. | no | n/a |
| D-3 | The visible strings are exactly the ACs' `Level n`, `Level 10 (final)`, `n hands to next level`, `1 hand to next level`. No other new text. | — | Fixed by the ACs. | no | n/a |

## 5. Design

### Files to create / modify
- `src/engine/sit-and-go.ts` — add `handsToNextLevel`.
- `src/table/table-view.ts` — `headerText` sit-and-go segments, plus the `TableViewModel.header` doc comment
  (`:56`) gets a sit-and-go example.
- `tests/engine/sit-and-go.test.ts` — SPEC-09 unit cases (unlocked).
- `tests/table/level-header.acceptance.test.ts` — new (SPEC-01..SPEC-06).
- `e2e/sit-and-go-level-header.spec.ts` — new (SPEC-07, SPEC-08).
- `tests/table/resume.acceptance.test.ts` — locked (TASK-2.6). Edit `:108-110` only.
- `tests/table/sit-and-go-levels.acceptance.test.ts` — locked (TASK-5.4). Edit `:281-283` only.
- `tests/table/table-size.acceptance.test.ts` — locked (TASK-2.2). Edit `:93` only.
- `e2e/sit-and-go-start.spec.ts` — locked (TASK-5.1). Edit `:22-23` only.
- `tests/table/game-type.test.ts` — unlocked. Edit `:43-45`.
- `tests/ui/table-copy.ts` — unlocked. Add the three templates to `header` (A-4).
- `src/ui/styles.css` — only if SPEC-08 fails (A-5). Otherwise untouched.

### Components, interfaces and data
- `src/engine/sit-and-go.ts`
  - `export function handsToNextLevel(handNumber: number): number | null`. It calls
    `sitAndGoLevel(handNumber)` (same `RangeError('Invalid hand number')`). It returns `null` when that level
    equals `SIT_AND_GO_LEVELS.length`, else `level × HANDS_PER_LEVEL − handNumber + 1`. Doc comment: "hands of
    the current level not yet completed, including hand `handNumber`; null at the final level".
- `src/table/table-view.ts`
  - `headerText(config, handNumber)`:
    - cash: unchanged, `Cash · {players} players · {limits} · Hand #{n}`.
    - sit-and-go: the segments `Sit-and-go`, `{players} players`, the level, `{limits}`, the countdown (if
      any), `Hand #{n}`, joined with ` · `.
      - The level is `Level {L}`, or `Level {L} (final)` when `L === SIT_AND_GO_LEVELS.length`.
        `L = sitAndGoLevel(handNumber)`.
      - The countdown is `1 hand to next level` for 1, `{k} hands to next level` for k ≥ 2, and left out
        (with its separator) when `handsToNextLevel` is `null`.
  - `limitsText`, `resumeSummary`, `GAME_LABEL` are unchanged.
- `tests/ui/table-copy.ts` `header` entries become:
  `'{game} · {int} players · {amount}/{amount} · Hand #{int}'` (cash, kept),
  `'Sit-and-go · {int} players · Level {int} · {amount}/{amount} · {int} hands to next level · Hand #{int}'`,
  `'Sit-and-go · {int} players · Level {int} · {amount}/{amount} · 1 hand to next level · Hand #{int}'`,
  `'Sit-and-go · {int} players · Level {int} (final) · {amount}/{amount} · Hand #{int}'`.

### Rules and algorithms
- L = sitAndGoLevel(h); remaining = L × 10 − h + 1 unless L = 10.

| hand h | header (6 players) |
|---|---|
| 1 | `Sit-and-go · 6 players · Level 1 · 20/40 · 10 hands to next level · Hand #1` |
| 10 | `Sit-and-go · 6 players · Level 1 · 20/40 · 1 hand to next level · Hand #10` |
| 11 | `Sit-and-go · 6 players · Level 2 · 30/60 · 10 hands to next level · Hand #11` |
| 21 | `… · Level 3 · 40/80 · 10 hands to next level · Hand #21` |
| 24 | `Sit-and-go · 6 players · Level 3 · 40/80 · 7 hands to next level · Hand #24` |
| 25 | `… · Level 3 · 40/80 · 6 hands to next level · Hand #25` |
| 30 | `… · Level 3 · 40/80 · 1 hand to next level · Hand #30` |
| 31 | `… · Level 4 · 60/120 · 10 hands to next level · Hand #31` |
| 90 | `… · Level 9 · 400/800 · 1 hand to next level · Hand #90` |
| 91 | `Sit-and-go · 6 players · Level 10 (final) · 600/1,200 · Hand #91` |
| 150 | `Sit-and-go · 6 players · Level 10 (final) · 600/1,200 · Hand #150` |

### Error handling and configuration
- `handsToNextLevel` throws `RangeError('Invalid hand number')` for h < 1 or a non-safe-integer (from
  `sitAndGoLevel`). `TableState.handNumber` is always ≥ 1 (`seatSession` sets 1, `nextHand` adds 1,
  `restoreSession` uses `handsPlayed + 1` with `handsPlayed ≥ 0`), so the header never throws.
- No configuration and no new stored fields.

## 6. Behaviour specification

### SPEC-01: Hand 24 shows Level 3, 40/80 and 7 hands to next level, with no stake
- Verifies: AC#1
- Behaviour: Given a 6-player sit-and-go restored after 23 completed hands and hand 24 dealt, When
  `tableView` is built, Then `header` is exactly
  `Sit-and-go · 6 players · Level 3 · 40/80 · 7 hands to next level · Hand #24` and contains no `$`.
  The same holds for a 9-player table (`Sit-and-go · 9 players · …`). The cash header at hand 24 is still
  `Cash · 6 players · $4/$8 · Hand #24`.
- Verification: acceptance `tests/table/level-header.acceptance.test.ts::hand 24 reads Level 3, 40/80 and 7 hands to next level with no stake`

### SPEC-02: The countdown reaches 1 at hand 30, and hand 31 starts Level 4 at 10
- Verifies: AC#2
- Behaviour: Given a sit-and-go restored after 29 completed hands with hand 30 dealt, When the header is
  shown, Then it reads `… · Level 3 · 40/80 · 1 hand to next level · Hand #30`. When hand 30 is played to the
  end (`playHand`) and hand 31 is dealt (`dealHand(nextHand(t), code)`), Then the header reads
  `Sit-and-go · 6 players · Level 4 · 60/120 · 10 hands to next level · Hand #31`. Also, for every h in
  1..90, the header contains `Level ⌈h/10⌉`, and its countdown is `1 hand` when h % 10 = 0, else
  `{10 − ((h − 1) % 10)} hands`.
- Verification: acceptance `tests/table/level-header.acceptance.test.ts::hand 30 reads 1 hand to next level and hand 31 reads Level 4, 60/120 and 10 hands`

### SPEC-03: From hand 91 the header reads Level 10 (final) with no countdown
- Verifies: AC#3
- Behaviour: Given a sit-and-go at hand 91, 92, 100, 101, 150 or 999, When `tableView` is built, Then `header` is
  `Sit-and-go · 6 players · Level 10 (final) · 600/1,200 · Hand #{h}` and does not contain `to next level`.
  Hand 90 still reads `… · Level 9 · 400/800 · 1 hand to next level · Hand #90`.
- Verification: acceptance `tests/table/level-header.acceptance.test.ts::hand 91 and later read Level 10 (final) and 600/1,200 with no countdown`

### SPEC-04: Resume after hand 24 continues at hand 25, Level 3, with 6 hands to next level and the same stacks
- Verifies: AC#4
- Behaviour: Given a 6-player sit-and-go restored after 23 hands, with hand 24 dealt and played to the end,
  and its session record taken from `handWrite(...).session`, round-tripped through `JSON.stringify`/`parse`,
  When `restoreSession` restores it, Then:
  - `handNumber` is 25.
  - The header (before the deal) is
    `Sit-and-go · 6 players · Level 3 · 40/80 · 6 hands to next level · Hand #25`.
  - Every seat's stack equals its stack at the end of hand 24 (`nextHand(endOfHand24).stacks`).
  - After `dealHand`, the hand's `level` is 3 and its stakes are `sitAndGoStakes(3)`. The header is unchanged.
- Verification: acceptance `tests/table/level-header.acceptance.test.ts::a sit-and-go paused after hand 24 resumes at hand 25, Level 3, 6 hands to next level, same stacks`

### SPEC-05: Closing the app during hand 30 resumes hand 30 at Level 3, and hand 31 is Level 4
- Verifies: AC#5
- Behaviour: Given the session record stored after hand 29 completed, and hand 30 dealt with some actions taken
  and never stored (app closed), When the stored record is restored, Then `handNumber` is 30 and the header
  reads `… · Level 3 · 40/80 · 1 hand to next level · Hand #30`. The re-dealt hand 30 has `level` 3. After it
  completes, the next dealt hand is #31 with `level` 4, stakes `sitAndGoStakes(4)` and header
  `… · Level 4 · 60/120 · 10 hands to next level · Hand #31`.
- Verification: acceptance `tests/table/level-header.acceptance.test.ts::closing the app during hand 30 resumes hand 30 at Level 3 and hand 31 starts Level 4`

### SPEC-06: Between hands 10 and 11 the header already shows Level 2 and 30/60
- Verifies: AC#6
- Behaviour: Given a sit-and-go whose hand 10 has just been played to the end, When `nextHand` runs and hand
  11 is not dealt (`hand === null`), Then:
  - `table.stakes` equals `sitAndGoStakes(2)` (blinds 15/30, bets 30/60).
  - `tableView(table).header` is
    `Sit-and-go · 6 players · Level 2 · 30/60 · 10 hands to next level · Hand #11`.
  - A table restored from that state's session record shows the same header.
  - Before `nextHand` (hand 10's result still showing), the header reads
    `… · Level 1 · 20/40 · 1 hand to next level · Hand #10` (A-1).
- Verification: acceptance `tests/table/level-header.acceptance.test.ts::between hands 10 and 11 the header already reads Level 2 and 30/60`

### SPEC-07: In the browser, resumed sit-and-goes show the level header through a level change and the final level
- Verifies: AC#2, AC#3, AC#4, AC#5, DoD#7, DoD#12
- Behaviour: In Chromium and WebKit, with the clock paused and replay words pinned, a sit-and-go session record
  seeded through `seedStoredSessions` and resumed from Home gives these results:
  - (a) Seeded after 24 hands: `.table-header-line` reads
    `Sit-and-go · 6 players · Level 3 · 40/80 · 6 hands to next level · Hand #25`.
  - (b) Seeded after 29 hands: the header reads `… · Level 3 · 40/80 · 1 hand to next level · Hand #30`. After
    `playToResult(page, 30, …)` (fold) and the auto-deal, it reads
    `Sit-and-go · 6 players · Level 4 · 60/120 · 10 hands to next level · Hand #31`. All 6 seats start with
    1,500 chips, so no seat can bust at level 3 (a capped fixed-limit hand at 40/80 risks well under 1,500).
  - (c) Seeded after 29 hands, resumed, and hand 30 started (at least one action shown). Then the page is
    reloaded (app closed) and Resume is clicked again. The header reads
    `… · Level 3 · 40/80 · 1 hand to next level · Hand #30`.
  - (d) Seeded after 90 hands: the header reads
    `Sit-and-go · 6 players · Level 10 (final) · 600/1,200 · Hand #91` and contains no `to next level`.
  - axe reports zero serious or critical violations on the table in (a) and (d).
  - Only same-origin requests are made.
- Verification: acceptance `e2e/sit-and-go-level-header.spec.ts::a resumed sit-and-go shows the level, limits and hands to the next level`

### SPEC-08: The longest level header fits 1280 x 720 on one row with default and wide fonts
- Verifies: AC#1, DoD#7
- Behaviour: Given a 10-player sit-and-go seeded after 80 hands, so hand 81 has the header
  `Sit-and-go · 10 players · Level 9 · 400/800 · 10 hands to next level · Hand #81`, For each font set
  `default` and `wide` (`* { font-family: Verdana, "DejaVu Sans", sans-serif !important; }`, copied from
  `e2e/seat-chips.spec.ts:54`, as the stand-in for Linux's wider fonts), When the table shows hand 81 at 1280 x
  720, Then:
  - the header reads that exact text;
  - `.table-header-line` is not clipped (`scrollWidth ≤ clientWidth`);
  - the header line and `.table-header-actions` share one row (their vertical extents overlap);
  - the page has no horizontal scroll;
  - `expectSeatsFit(page, 10)` passes and no seat intersects `.table-header`;
  - `Your actions` lies inside the 720 px window.
  The test is capped: one hand, two font sets, no loops over hand counts.
- Verification: acceptance `e2e/sit-and-go-level-header.spec.ts::the longest level header fits 1280 x 720 on one row with default and wide fonts`

### SPEC-09: handsToNextLevel counts down within each level and is null at the final level
- Verifies: AC#1, AC#2, AC#3
- Behaviour: `handsToNextLevel` returns: 1→10, 9→2, 10→1, 11→10, 21→10, 24→7, 25→6, 30→1, 31→10, 81→10,
  90→1, 91→null, 100→null, 1e9→null. It throws `RangeError('Invalid hand number')` for 0, −1, 1.5 and NaN.
  `src/engine/sit-and-go.ts` still imports only `type Stakes` from `./hand`.
- Verification: unit `tests/engine/sit-and-go.test.ts::handsToNextLevel counts the hands left in the current level`

### SPEC-10: Existing header pins move to the level header, and every check stays green
- Verifies: DoD#1, DoD#2, DoD#3, DoD#4, DoD#5, DoD#6, DoD#8, DoD#10
- Behaviour: Given the header change, When every check runs, Then all of these hold:
  - The five edited tests (§10) expect the new sit-and-go header at the same hands. Hand 1 is
    `Sit-and-go · {n} players · Level 1 · 20/40 · 10 hands to next level · Hand #1`. Hand 24 in
    `sit-and-go-levels.acceptance:281-283` is the SPEC-01 string.
  - No other assertion in those files changes.
  - `npm run lint`, `npm run typecheck` and `npm test` exit 0. The golden-spot suite passes unchanged.
  - Coverage stays ≥ 90% in engine/bots/advice/statistics and ≥ 70% overall.
  - `src/engine/**` imports no UI code.
  - The engine change is a pure function that the deal path doesn't call, so the 10,000-hand playtest still
    reports zero invariant violations.
  - No new network requests or dependencies. CI is green on the branch.
- Verification: command `npm run lint && npm run typecheck && npm test && npm run playtest -- --game sng --size 9 --hands 10000 --seed 7`

### SPEC-11: Documentation
- Verifies: DoD#9, DoD#11
- Behaviour: The story doc is published to Backlog.md. It covers the header format, the countdown rule
  (including A-1), the final level, and what is left to TASK-5.6. No strategy content is added, so DoD#9 is N/A.
- Verification: manual `backlog doc list --plain` shows the TASK-5.5 story doc

## 7. Edge cases
- Level boundaries 10/11, 30/31, 90/91 and the 1-hand singular: SPEC-02, SPEC-03, SPEC-06, SPEC-09.
- Far past the schedule (150, 999, 1e9): SPEC-03, SPEC-09.
- Invalid hand numbers: cannot reach the header (§5 Error handling). The throw is covered by SPEC-09.
- Resume between hands and after an abandoned hand: SPEC-04, SPEC-05, SPEC-07(c).
- Result display of the last hand of a level (before `nextHand`): SPEC-06 (A-1).
- Table sizes 2–10: SPEC-01 (6 and 9 players), SPEC-08 (10 players, the longest text), and
  `table-size.acceptance:93` (every size at hand 1).
- Wider Linux fonts: SPEC-08.
- Cash tables: unchanged, SPEC-01 and the unedited cash pins.
- Concurrency, permissions and dependency failure: N/A. This is a pure text function of local state.

## 8. Security considerations
- No new input crosses a trust boundary. The stored session record is already validated by
  `parseSessionRecord` (`handsPlayed` is a whole number from 0 to `MAX_SESSION_COUNT`), and the header uses
  only the derived `handNumber`. The text goes through React's escaping as a text node.
- No secrets, logging, randomness or new dependencies. N/A.

## 9. Non-functional
- Readability at 1280 x 720 with default and wide fonts: SPEC-08.
- Performance: `headerText` is O(1). No speed or scale checks are added (standing rule).

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run build && npm run preview -- --port 4173`, then New game → Sit-and-go → Start game
- New tests (path → SPEC ids):
  - `tests/table/level-header.acceptance.test.ts` → SPEC-01..SPEC-06 (runs on every push; no hand loops beyond
    one sit-and-go's hands 1–10 and 24–31, plus pure `headerText` calls for 1..90).
  - `e2e/sit-and-go-level-header.spec.ts` → SPEC-07, SPEC-08 (every push, Chromium and WebKit).
  - `tests/engine/sit-and-go.test.ts` → SPEC-09 (unlocked, append one `it`).
- Existing tests to edit. Unlock the locked ones before the build. Change only the listed lines, to the new
  header strings in §5 Rules:
  - `python3 /Users/gregwhite/.claude/skills/doit/scripts/doit.py unlock TASK-2.6 tests/table/resume.acceptance.test.ts --reason "TASK-5.5 AC#1: the sit-and-go Table header now shows Level 1 and 10 hands to next level; :108-110 expected string only"`
  - `python3 /Users/gregwhite/.claude/skills/doit/scripts/doit.py unlock TASK-5.4 tests/table/sit-and-go-levels.acceptance.test.ts --reason "TASK-5.5 AC#1: the hand-24 header now reads Level 3 · 40/80 · 7 hands to next level; :281-283 expected string only"`
  - `python3 /Users/gregwhite/.claude/skills/doit/scripts/doit.py unlock TASK-2.2 tests/table/table-size.acceptance.test.ts --reason "TASK-5.5 AC#1: sit-and-go header at hand 1 gains Level 1 and 10 hands to next level; :93 expected string only"`
  - `python3 /Users/gregwhite/.claude/skills/doit/scripts/doit.py unlock TASK-5.1 e2e/sit-and-go-start.spec.ts --reason "TASK-5.5 AC#1: the hand-1 header regex becomes ^Sit-and-go · 6 players · Level 1 · 20\/40 · 10 hands to next level · Hand #1; comment :22 mentions the level"`
  - `tests/table/game-type.test.ts:43-45` (unlocked): the expected string becomes
    `Sit-and-go · 6 players · Level 1 · 20/40 · 10 hands to next level · Hand #1`.
  - `tests/ui/table-copy.ts:11` (unlocked): the three templates in §5.
- Run these unedited e2e specs too: `sit-and-go-empty-seat`, `sit-and-go-see-results`, `sit-and-go-finish`,
  `sit-and-go-leave`, `last-config`, `game-type-choice`, `table.visual`.
- Judge's end-to-end scenario:
  1. `npx playwright test e2e/sit-and-go-level-header.spec.ts e2e/sit-and-go-start.spec.ts e2e/sit-and-go-empty-seat.spec.ts e2e/sit-and-go-see-results.spec.ts e2e/table.visual.spec.ts` passes in both browsers.
  2. `npm run build && npm run preview -- --port 4173`. In a fresh profile choose New game → Sit-and-go → 2
     players → Start game. The header reads `Sit-and-go · 2 players · Level 1 · 20/40 · 10 hands to next level
     · Hand #1`. Fold through hands; at Hand #10 it reads `1 hand to next level`, and at Hand #11 it reads
     `Level 2 · 30/60 · 10 hands to next level`. If the sit-and-go ends first, start another.
  3. Go Home during hand 12 and resume. The header reads `Level 2 · 30/60 · 9 hands to next level · Hand #12`.

## 11. Open questions
- none

## 12. Clarifications log
See `doit/TASK-5.5/qa.md`.
