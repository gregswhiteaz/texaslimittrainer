# Spec: TASK-5.9 — See my last sit-and-go's finishing position in the Home snapshot

Status: READY (approved 2026-11-30)
Task: TASK-5.9 · Parent/epic: TASK-5 · Requirements: REQ-003 (REQ-003.5) · Dream: limit-holdem-trainer

## 1. Summary
Home's "Last session" panel (TASK-2.16) already drops the stake and the BB/100 tile for a sit-and-go, but it
shows no result. This story adds one tile to the panel: when the latest stored Session Report is a sit-and-go
that carries a finishing position, the panel shows it as "3rd of 6", taken from the report's own text. Game
type, table size, hands, Major errors /100, top leak and the "Open session report" link stay as they are. The
change is one pure function (`homeSnapshot`); the panel already renders whatever tiles it is given.

## 2. Scope
- In scope:
  - `homeSnapshot` (src/table/home-snapshot.ts) adds a `finish` tile for a sit-and-go report with
    `finishingPosition`, in the slot BB/100 has for cash: Hands, finishing position, Major errors /100.
  - New tests: one unit file, one render acceptance file, one Playwright spec (Chromium and WebKit, axe,
    same-origin requests).
- Not doing:
  - No change to `HomeScreen.tsx`, `App.tsx`, `styles.css`, the Session Report screen, the report format,
    `parseSessionReport`, the stores or any engine/bots/advice/stats code.
  - No change to which report the panel shows (`findLatestReport` stays as is). A sit-and-go left unended by
    pressing Home (or closing the tab) inside the 1.5 s end window has no report, so it does not appear in the
    panel (A-2; TASK-5.7 A-3). Ending such a session on the next Home load is out of scope (see scope concerns).
  - No finishing position for a sit-and-go report that has none (older reports, or a failed final write per
    TASK-5.7 A-5): the panel stays as today (Hands, Major errors /100).
  - No prize or money text; no change to the stake/BB/100 omission for sit-and-go (already in place).
  - No edits to locked tests (none need editing, see §3 "Locked tests checked").
- Scope budget: files=4, lines=320

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | The finishing-position value is the report screen's own `finish` tile value (`reportView(report).tiles`), i.e. `finishingPositionText(position, players)` → "3rd of 6". | yes | Same pattern TASK-2.16 D-1 uses for BB/100 and Major errors, so AC#2's equality holds by construction. | Call `finishingPositionText` directly (same text, two call sites to keep in step). |
| A-2 | "Most recently ended session" stays "latest stored Session Report" (TASK-2.16 A-1). A finished sit-and-go left unended inside the 1.5 s window (no report) is not shown; the panel shows the previous ended session, or no panel. | yes | REQ-003 says "ended"; that session has no report to reopen through the link (REQ-003.2). No behaviour change in this story. | End such sessions on Home load so they get a report (storage/App change, separate story). |
| A-3 | No CSS change. At the default 1280 x 720 viewport the value fits its tile; a long value ("10th of 10") wraps at its spaces in the existing 3-column grid instead of overflowing. | yes | `dd` is a normal block; the grid already holds three tiles for cash. | `white-space: nowrap` plus a smaller font for this tile. |
| A-4 | A sit-and-go report without `finishingPosition` shows no finishing-position tile and no placeholder. | yes | Nothing true to show; matches the report screen, which also shows no Result tile then (src/table/session-report.ts:366-375). | Show "—". |

## 3. Current system
- Snapshot model: `homeSnapshot(report)` builds `line`, `tiles` and `topLeak` (src/table/home-snapshot.ts:62-82).
  The line already omits the stake for a sit-and-go (src/table/home-snapshot.ts:73-75). The BB/100 tile comes
  from `reportView`'s `bb100` tile, which exists only for cash (src/table/home-snapshot.ts:66-67;
  src/table/session-report.ts:359-365). `SnapshotTile` key/label unions are at src/table/home-snapshot.ts:14-18.
- Report text: `reportView` returns a single `{ key: 'finish', label: 'Result', value: finishingPositionText(...) }`
  tile for a sit-and-go report with `finishingPosition` (src/table/session-report.ts:366-375);
  `finishingPositionText` → "3rd of 6" (src/table/session-report.ts:345-347); `ordinal` handles 11th-13th
  (src/table/session-report.ts:338-343).
- Stored report: `finishingPosition?: number`, sit-and-go only (src/table/session-report.ts:50-51), copied from the
  session record by `sessionReport` (src/table/session-report.ts:190-192), validated 1..players and rejected on
  cash by `parseSessionReport` (src/table/session-report.ts:311-314).
- Latest report: `findLatestReport` picks the later `endedAt`, then `startedAt`, then `sessionId`
  (src/table/home-snapshot.ts:34-59). App computes `homeSnapshot(lastReport)` (src/ui/App.tsx:470).
- Render: `LastSession` maps `snapshot.tiles` to `<div class="snapshot-tile" data-tile={key}><dt>label</dt><dd>value</dd></div>`
  (src/ui/home/HomeScreen.tsx:33-40), so a new tile needs no UI change. Grid is 3 columns
  (src/ui/styles.css:94-99); panel `flex: 1 1 340px; max-width: 508px` (src/ui/styles.css:70-80).
- Tests: Vitest (`npm test` = `vitest run --coverage`, package.json scripts); render tests use
  `renderToString` (tests/ui/home-snapshot.acceptance.test.tsx:62-67); Playwright 1280 x 720, Chromium and
  WebKit (playwright.config.ts:3-15); e2e seeds reports with `seedStoredReports` (e2e/home-snapshot.spec.ts:82-88).
- Existing code to reuse (path → what to reuse instead of writing new):
  - `src/table/session-report.ts` `reportView` → the `finish` tile value (A-1); do not format the ordinal again.
  - `tests/ui/home-snapshot.acceptance.test.tsx:57-75` → copy the `text`/`section`/`tiles`/`leak` render helpers
    (they are not exported; a locked file must not be changed to export them).
  - `e2e/home-snapshot.spec.ts:64-110` → copy `panel`, `openReport`, `seedAndReload`, `panelView`,
    `reportContent` patterns (not exported; importing a spec file would register its tests).
  - `e2e/support/hand-records.ts` → `seedStoredReports`, `readStore`; `e2e/support/axe.ts` →
    `expectNoSeriousAxeViolations`.
  - `tests/support/stat-records.ts` `sitAndGoPool` and `sessionRecord`/`seatSession`/`sessionReport` → a
    played sit-and-go report in the unit test (as `playedReport` does at tests/table/home-snapshot.test.ts:62-75).
- Locked tests checked (grep for `finishingPosition`, `Last session`, `snapshot-tile`, `homeSnapshot`,
  `lastSession`, `of 6` across tests/ and e2e/):
  - `tests/table/home-snapshot.test.ts`, `tests/ui/home-snapshot.acceptance.test.tsx` (TASK-2.16): their `SNG`
    fixture has no `finishingPosition`, so `homeSnapshot(SNG)` and the rendered tiles stay
    `Hands 47`, `Major errors /100 6.4` — still true. The equality loop (tests/table/home-snapshot.test.ts:176-187)
    only checks `hands`, `bb100`, `major`, line and leak — still true.
  - `e2e/home-snapshot.spec.ts` (TASK-2.16): cash reports only — unaffected.
  - `e2e/report-finish.spec.ts` (TASK-10.12): seeds a sit-and-go report with `finishingPosition: 3` and passes
    through Home, but only clicks "Open session report"; its `getByText('BB/100')` count-0 check runs on the
    report screen, where Home is unmounted — still true.
  - `e2e/sit-and-go-finish.spec.ts` (TASK-5.7), `e2e/sit-and-go-see-results.spec.ts` (TASK-5.8): after "Back to
    Home" they only assert no Resume button — still true.
  - Result: no locked test needs editing; no owner to notify.
- Literals this spec forbids in the sit-and-go panel, grepped against current Home text: "BB/100" (only in the
  snapshot tile, src/table/home-snapshot.ts:16,67), "$" (in the cash line and a cash paused summary, never in a
  sit-and-go panel; no leak title contains "$", src/stats/leaks.ts), and the stake "20/40" (shown only by the
  report header, src/table/session-report.ts:352-358). "Major errors /100" contains "/100" but no digit before
  the slash, so the stake check is the regex `/\d\/\d/` scoped to the panel.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | Show the finishing position as a tile in `tiles` (key `finish`), not as text appended to `line`. | Append " · 3rd of 6" to the line. | Tiles hold the session's results; the panel and its tests already treat tiles generically. | no | n/a |
| D-2 | Tile order for a sit-and-go: Hands, finishing position, Major errors /100 (the slot BB/100 has for cash). | Finishing position first. | REQ-003.5 says "instead of stake and BB/100"; keeps the cash and sit-and-go panels parallel. | no | n/a |
| D-3 | Tile label text is "Result", the Session Report's label for the same value (src/table/session-report.ts:370). | "Finish", "Finishing position" | User-visible text; matches the report so the panel and report read alike. | yes | user (Q-1) |

## 5. Design

### Files to create / modify
- `src/table/home-snapshot.ts` — modify: add the `finish` tile; widen the `SnapshotTile` unions; update comments.
- `tests/table/home-snapshot-finish.test.ts` — create: unit tests (SPEC-04, SPEC-05).
- `tests/ui/home-snapshot-finish.acceptance.test.tsx` — create: render acceptance (SPEC-01, SPEC-03).
- `e2e/home-snapshot-finish.spec.ts` — create: Playwright acceptance (SPEC-02, SPEC-06).

### Components, interfaces and data
- `SnapshotTile`:
  ```ts
  readonly key: 'hands' | 'bb100' | 'finish' | 'major';
  readonly label: 'Hands' | 'BB/100' | 'Result' | 'Major errors /100';
  readonly value: string;
  ```
- `homeSnapshot(report)` — after the `bb100` push and before `major`:
  `const finish = reportView(report).tiles.find((tile) => tile.key === 'finish');`
  `if (finish !== undefined) tiles.push({ key: 'finish', label: 'Result', value: finish.value });`
  Reuse the one `reportView(report)` result for both `bb100` and `finish`.
- Invariant: a snapshot has at most one of `bb100` (cash) and `finish` (sit-and-go with a position); never both,
  because `reportView` returns one or the other (src/table/session-report.ts:359-376).
- No data format change. `HomeSnapshot.line` and `topLeak` unchanged.

### Rules and algorithms
- Sit-and-go, 6 players, `finishingPosition: 3`, 47 hands, `errors.major: 3`, leakCounts as TASK-2.16's LATEST →
  line "Sit-and-go · 6 players"; tiles [Hands 47], [<label> 3rd of 6], [Major errors /100 6.4]; top leak
  "Calling too often on the turn".
- Sit-and-go, 2 players, position 2 → "2nd of 2"; 10 players, position 10 → "10th of 10"; 9 players, position 1
  → "1st of 9".
- Sit-and-go without `finishingPosition` → tiles unchanged from today ([Hands], [Major errors /100] if `errors`).
- Sit-and-go without `errors` (old format) but with a position → [Hands], [<label> …].
- Cash → unchanged (no `finish` tile; `parseSessionReport` rejects `finishingPosition` on cash).

### Error handling and configuration
- None new. `homeSnapshot` stays total over valid `SessionReport`s; invalid stored values are already rejected
  and logged by `findLatestReport`/App (TASK-2.16).

## 6. Behaviour specification

### SPEC-01: Rendered Home shows a sit-and-go's finishing position, no stake, no BB/100
- Verifies: AC#1
- Behaviour: Given `homeSnapshot` of a stored sit-and-go report with players 6, handsPlayed 47,
  finishingPosition 3, stake 20/40, errors {major 3, minor 0} and the TASK-2.16 LATEST leakCounts, When
  HomeScreen is rendered with it, Then the "Last session" section has line `Sit-and-go · 6 players`, tiles exactly
  `[['Hands','47'], ['Result','3rd of 6'], ['Major errors /100','6.4']]`, top leak
  `Top leak: Calling too often on the turn`, the `Open session report` button, and its text contains no
  `BB/100`, no `$` and no match for `/\d\/\d/`. The same render with `finishingPosition` 1 of 9 players shows
  `1st of 9`, and 2 of 2 shows `2nd of 2`.
- Verification: acceptance `tests/ui/home-snapshot-finish.acceptance.test.tsx::home snapshot shows a sit-and-go's finishing position instead of stake and bb/100`

### SPEC-02: In the browser, the snapshot of a stored sit-and-go equals its stored report
- Verifies: AC#1, AC#2, DoD#1, DoD#7, DoD#8
- Behaviour: Given the reports store holds an older cash report (TASK-2.16 OLDER) and the SPEC-01 sit-and-go
  report ended later, When Home is loaded (Chromium and WebKit, 1280 x 720), Then the "Last session" region shows
  line `Sit-and-go · 6 players`, tiles `Hands 47`, `Result 3rd of 6`, `Major errors /100 6.4` and leak
  `Top leak: Calling too often on the turn`, and its text has no `BB/100`, no `$`, no `20/40`. The stored report
  read back with `readStore('reports')` gives the same values: `finishingPositionText(finishingPosition, players)`,
  `String(handsPlayed)`, `bbPer100(errors.major, 1, handsPlayed).toFixed(1)` and
  `sessionLeaks(leakCounts)[0].title`. After "Open session report", the report shows `Result 3rd of 6`,
  `Hands played 47`, `Major errors /100 6.4` and the same first leak title, equal to the panel's values. The
  finishing-position `dd` does not overflow its tile (`scrollWidth <= clientWidth + 1`), also for a 10-player
  report at position 10 (`10th of 10`). axe reports no serious or critical violations on Home, and every request
  goes to the app's origin.
- Verification: acceptance `e2e/home-snapshot-finish.spec.ts::home snapshot of the last sit-and-go shows its finishing position and matches its stored report`

### SPEC-03: A later cash session replaces the sit-and-go in the rendered snapshot
- Verifies: AC#3
- Behaviour: Given `findLatestReport([sng, cash])` and `findLatestReport([cash, sng])` where the sit-and-go
  (finishingPosition 3 of 6) ended at 2026-11-22T09:00Z and the cash report (6 players, $4/$8, 214 hands,
  bbPer100 2.7, major 13) ended at 2026-11-23T10:00Z, When HomeScreen is rendered with `homeSnapshot` of the
  found report, Then the line is `Cash · 6 players · $4/$8`, tiles exactly
  `[['Hands','214'], ['BB/100','+2.7'], ['Major errors /100','6.1']]`, and the section contains no `3rd of 6`, no
  ` of 6` and no `data-tile="finish"`.
- Verification: acceptance `tests/ui/home-snapshot-finish.acceptance.test.tsx::a later cash session shows its stake and bb/100 and no finishing position`

### SPEC-04: homeSnapshot's finish tile equals the report's own value
- Verifies: AC#1, AC#2
- Behaviour: Given sit-and-go reports with (players, finishingPosition) in (6,3), (2,2), (9,1), (10,10), (6,6),
  When `homeSnapshot` is called, Then the `finish` tile value equals
  `reportView(report).tiles.find(t => t.key === 'finish').value` and is `3rd of 6`, `2nd of 2`, `1st of 9`,
  `10th of 10`, `6th of 6`; the tile order is `hands`, `finish`, `major` (or `hands`, `finish` without `errors`);
  there is no `bb100` tile; `line` equals the first two parts of `reportView(report).header`; `hands` equals
  `String(handsPlayed)`, `major` equals `rateTiles(report)` `major`, and `topLeak` equals the first
  `sessionLeaks(leakCounts)` title. A report built by `sessionReport` from a sit-and-go `sessionRecord` with
  `finishingPosition: 4` and `sitAndGoPool(3)` hands gives `4th of 6` and `Hands 3`.
- Verification: unit `tests/table/home-snapshot-finish.test.ts::homeSnapshot shows a sit-and-go's finishing position from its report`

### SPEC-05: No finishing-position tile without a position, and never on cash
- Verifies: AC#3
- Behaviour: Given a sit-and-go report without `finishingPosition`, Then `homeSnapshot` tiles have keys `hands`,
  `major` only (no `finish`, no `bb100`). Given any cash report (TASK-2.16 LATEST, OLDER, OLD_FORMAT shapes), Then
  no tile has key `finish` and the `bb100` tile is present. Given `findLatestReport` over a sit-and-go and a later
  cash report in either order, Then the found report is the cash one and its snapshot has no `finish` tile.
- Verification: unit `tests/table/home-snapshot-finish.test.ts::no finishing position without one or on cash`

### SPEC-06: In the browser, a later cash session shows stake and BB/100 and no finishing position
- Verifies: AC#3, DoD#7
- Behaviour: Given the reports store holds the SPEC-02 sit-and-go report and a cash report that ended a day
  later, When Home is loaded, Then the "Last session" region shows line `Cash · 6 players · $4/$8` and tiles
  `Hands 214`, `BB/100 +2.7`, `Major errors /100 6.1`, and contains no `of 6`, no `Sit-and-go` and no
  `[data-tile="finish"]`. axe reports no serious or critical violations.
- Verification: acceptance `e2e/home-snapshot-finish.spec.ts::a later cash session replaces the sit-and-go in the home snapshot`

### SPEC-07: Lint, typecheck, tests, coverage and headless boundary
- Verifies: DoD#2, DoD#4, DoD#5
- Behaviour: `npm run lint`, `npm run typecheck` and `npm test` exit 0; coverage thresholds hold; no file under
  `src/engine`, `src/bots`, `src/advice` or `src/stats` imports UI code (existing lint boundary).
- Verification: command `npm run lint && npm run typecheck && npm test`

### SPEC-08: Golden spots and all Playwright tests still pass
- Verifies: DoD#1, DoD#3, DoD#7
- Behaviour: Given the finished build, Then the golden suite passes 100% and every Playwright test passes in
  Chromium and WebKit, including the locked TASK-2.16, TASK-10.12, TASK-5.7 and TASK-5.8 specs listed in §3.
- Verification: command `npx vitest run tests/golden && npx playwright test`

### SPEC-09: CI green, story doc published, not-applicable DoD items
- Verifies: DoD#6, DoD#9, DoD#10, DoD#11, DoD#12
- Behaviour: Given the finished story, Then CI is green on `doit/TASK-5.9`; the story doc is listed in Backlog;
  DoD#6 does not apply (the only `src` change is `src/table/home-snapshot.ts`; no engine, bots or advice code);
  DoD#9 does not apply (no strategy content); DoD#12 does not apply (no new screen or dialog; one tile on the
  existing Home panel, and the offline service worker, E13-S07, does not exist yet).
- Verification: manual `gh run list --branch doit/TASK-5.9 --limit 1` shows success, `backlog doc list --plain` lists the TASK-5.9 doc, and `git diff --name-only main... -- src` lists only `src/table/home-snapshot.ts`

## 7. Edge cases
- Empty store: no panel (unchanged, TASK-2.16 locked tests).
- Boundary positions: 1st (winner), last (`6th of 6`), heads-up `2nd of 2`, two-digit `10th of 10`: SPEC-01,
  SPEC-04; layout of the longest value: SPEC-02.
- Sit-and-go report without a position (older report, or failed final write per TASK-5.7 A-5): SPEC-05 (A-4).
- Sit-and-go report without `errors` (old format): SPEC-04 (tiles `hands`, `finish`).
- Cash later than sit-and-go and vice versa: SPEC-02 (sit-and-go later), SPEC-03, SPEC-05, SPEC-06 (cash later).
- Same `endedAt` tie: handled by the existing `findLatestReport` tie-break (locked TASK-2.16 unit test). N/A new.
- Finished sit-and-go left unended inside the 1.5 s window: no report, so not shown (A-2). No new item: the
  behaviour is unchanged and pinning it in a locked test would block the scope-concern fix.
- Invalid `finishingPosition` (0, > players, on cash): rejected by `parseSessionReport` (locked TASK-10.12 tests),
  so `homeSnapshot` never sees it. N/A new.
- Concurrency, permissions, interruption: N/A — a pure function over an already-loaded report.

## 8. Security considerations
- Trust boundary: stored reports from IndexedDB are untrusted and already validated by `parseSessionReport`
  (`finishingPosition` whole, 1..players, sit-and-go only) before `homeSnapshot` runs. Values render as React
  text (no HTML injection).
- No new dependencies, no network requests (SPEC-02 checks same-origin), no secrets, no logging change, no
  randomness. authn/authz: N/A (local single-user app).

## 9. Non-functional
- Performance: one extra `Array.find` over at most 3 tiles per Home render; no measurable change. No speed test.
- Layout: at 1280 x 720 the finishing-position value does not overflow its tile (SPEC-02, with a 1 px tolerance
  for Linux CI's wider fonts; the value may wrap at its spaces).
- Accessibility: axe zero serious/critical on Home with the new tile (SPEC-02, SPEC-06); the tile is the same
  `dt`/`dd` pair as the others.

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run dev`, then New game → Sit-and-go → 2 players, play until the sit-and-go ends, wait for
  the Session Report (or choose See results), choose Back to Home and read the "Last session" panel (or
  `npx playwright test e2e/home-snapshot-finish.spec.ts`)
- New tests:
  - `tests/table/home-snapshot-finish.test.ts` → SPEC-04, SPEC-05
  - `tests/ui/home-snapshot-finish.acceptance.test.tsx` → SPEC-01, SPEC-03
  - `e2e/home-snapshot-finish.spec.ts` → SPEC-02, SPEC-06
- Judge end-to-end scenario:
  1. Run `npx playwright test e2e/home-snapshot-finish.spec.ts e2e/home-snapshot.spec.ts e2e/report-finish.spec.ts`
     (Chromium and WebKit).
  2. In `npm run dev`, start a 2-player Sit-and-go, Rapid; play until it ends; let the report open (or choose
     See results); note its Result. Choose Back to Home: the panel shows `Sit-and-go · 2 players`, the hands
     count, the same "Nth of 2" and Major errors /100 as the report, no stake and no BB/100.
  3. Start and leave a cash game after at least one hand (Leave table). Back on Home the panel shows the cash
     stake and BB/100 and no finishing position.

## 11. Open questions
- None. Q-1 (tile label) answered "Result", see D-3 and `doit/TASK-5.9/qa.md`.

## 12. Clarifications log
See `doit/TASK-5.9/qa.md`.
