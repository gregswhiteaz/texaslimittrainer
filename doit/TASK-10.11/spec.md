# Spec: TASK-10.11 — See my playing time and hands per hour in the report

Status: READY (approved 2026-12-01)
Task: TASK-10.11 · Parent/epic: TASK-10 · Requirements: REQ-072 (REQ-072.3) · Dream: limit-holdem-trainer

## 1. Summary
The Session Report shows the session's total playing time and its hands-per-hour pace (REQ-072.3). When the
session ends, the report copies the playing time that TASK-4.9 already stores on the session record
(`playingMs`). The report screen works out the pace from the report's own `handsPlayed` and `playingMs`, so a
report opened later shows the same values. This story measures no time and adds no timer.

## 2. Scope
- In scope:
  - `src/table/session-report.ts`: an optional `playingMs` field on `SessionReport`. `sessionReport` copies it
    from the session record when the record has one. `parseSessionReport` validates it. A new pure
    `timeTiles(report)` gives the Playing time and Hands per hour tiles.
  - `src/table/session-clock.ts`: a new `playingTimeText(ms)` ("1 h 30 min", "45 min"), next to the existing
    `clockText`.
  - `src/ui/report/ReportScreen.tsx`: a new tile row, "Time and pace", rendered from `timeTiles`.
  - `src/ui/styles.css`: add `.report-time` to the three existing tile rule lists.
  - `docs/storage/reports.md`: a row and a short section for `playingMs`.
  - `docs/storage/sessions.md`: the missing row for the session record's `playingMs` (docs only).
  - New tests: a headless acceptance test, a unit test, a storage acceptance test that covers all three end
    paths, an SSR acceptance test, and a Playwright spec (Chromium and WebKit, axe, 1280×720 with default and
    wide fonts).
- Not doing:
  - No change to `src/storage/hand-store.ts`. `endSession`, `endPausedSessions` and `endFinishedSessions` all
    build the report with `sessionReport` (§3), so the one change covers every write path.
  - No change to how playing time is measured or stored: `useSessionClock`, `useTableSession`, `SessionRecord`
    and `parseSessionRecord` stay as they are. No new timer anywhere, including on the Table.
  - No DB version bump and no migration step (`src/storage/migrations.ts` unchanged). No back-fill or estimate
    for reports or records that have no `playingMs` (A-1).
  - No stored pace field. The pace is derived when the report is shown (D-2).
  - No change to `reportView`, `rateTiles` or `hintTile`, or to their markup, classes or order. The Result row
    and the "Volume and errors" row are unchanged.
  - No change to the Home "Last session" snapshot, Statistics or the Table header.
  - No edit to any earlier task's test, locked or not. No unlock is needed (§3, locked-test sweep).
- Scope budget: files=11, lines=760

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | Some reports have no `playingMs`: reports stored before this change, and reports built from a session record with no `playingMs` (a session paused before TASK-4.9 and never resumed). Such a report shows no "Time and pace" row. The other tiles stay as they are. Nothing is back-filled or estimated. | yes | This is the codebase pattern for fields added later: `style`, `errors` and `hints` are absent on older reports and their sections are simply not shown (`src/table/session-report.ts:52-60`, `docs/storage/reports.md:109`). Wall-clock `endedAt − startedAt` includes pauses, so it would break REQ-072.1. | Estimate from `endedAt − startedAt`; show "Playing time —" |
| A-2 | Playing time text is floored to whole minutes. From 1 hour it reads `<h> h <m> min` (`1 h 30 min`, `1 h 0 min`, `2 h 5 min`). Under 1 hour it reads `<m> min` (`45 min`, `0 min`). | yes | AC#1 and AC#2 give the ≥ 1 h form literally. Flooring matches the header's `clockText` (`src/table/session-clock.ts:56-62`), so the report never shows more than the header did. | `0 h 45 min`; `< 1 min`; round to nearest minute |
| A-3 | The report's playing time is the `playingMs` that the stored session record holds when the session ends. That value was written with the last completed hand (`src/ui/table/useTableSession.ts:340-348`). Time spent in a hand that was never completed (app closed mid-hand), or after the last result before Leave, is not counted. Leave folds the user's hand and its write settles before `endSession` runs (`src/ui/App.tsx:286-292`), so a Leave mid-hand counts up to that hand's end. | yes | The story says this story "reads that stored value … it does not measure or store elapsed time itself". `handsPlayed` comes from the same write, so time and hands always match. | Write a final `playingMs` at Leave (a new write path, out of scope) |
| A-4 | A stored report whose `playingMs` is present but not a whole number ≥ 0 is rejected by `parseSessionReport` with `RangeError('Invalid session report: playingMs')`, like every other field. `latestReport` / `getReport` then skip it or reject as they do today. | yes | Same rule as the other numeric fields (`src/table/session-report.ts:236-239`, `:312`). The same rule applies to the record (TASK-4.9 A-4). | Read an invalid value as absent |
| A-5 | A session that was paused before TASK-4.9 and resumed afterwards resumes its clock at 0 (TASK-4.9 A-3). Its report shows only the time played after the upgrade. | yes | This is a one-time effect of the upgrade. Measuring the earlier time is out of scope. | Hide time for such sessions (the record cannot tell them apart) |
| A-6 | The pace value is a plain integer with no thousands separator, as in the header (`200`, `1200`). | yes | Same output as `handsPerHour` (`src/table/session-clock.ts:48-51`). REQ-060.4's separators apply to money. | `1,200` |

## 3. Current system
- **Report model.** `SessionReport` (`src/table/session-report.ts:35-61`) is written once and never modified
  (REQ-052.5). `sessionReport(session, endedAt, hands)` (`:173-227`) builds it from the parsed `SessionRecord`.
  Optional fields are added by a conditional spread (`finishingPosition`, `:204-206`).
  `parseSessionReport` (`:299-337`) ignores unknown properties and validates each known one with
  `whole(...)` (`:236-239`). The report screen's tiles come from the pure `reportView` (`:364-390`),
  `rateTiles` (`:394-403`) and `hintTile` (`:406-412`).
- **Every report write goes through one function.** `ended()` (`src/storage/hand-store.ts:186-266`) parses
  the stored record, applies `withLeftFinishingPosition`, calls `sessionReport(final, endedAt, records)`
  (`:236-244`) and adds the result to `reports` unchanged (`:248-252`). `endSession` (`:517-519`),
  `endPausedSessions` (`:520-539`; older sessions end at their own `updatedAt`) and `endFinishedSessions`
  (`:540-576`; TASK-5.12) all call `ended()`. `withLeftFinishingPosition` keeps `playingMs`
  (`src/table/session-record.ts:184-196`; pinned by `tests/table/session-clock.test.ts:138-145`). The app calls
  these at `src/ui/App.tsx:226` (Home load), `:292` (Leave table) and `:441` (End session and start).
  `getReport` / `latestReport` parse with `parseSessionReport` (`src/storage/hand-store.ts:577-582`).
- **Playing time source (TASK-4.9, TASK-12.3).** `SessionRecord.playingMs?: number` holds whole ms and is
  absent in records from before TASK-4.9 (`src/table/session-record.ts:81-83`). It is validated on read
  (`:265`). The Table writes `playingMs: 0` with the start record (`src/ui/table/useTableSession.ts:246`) and
  `elapsedMs()` with every completed hand (`:340-348`, via `handWrite`, `session-record.ts:194-226`). Resume
  starts the clock from the stored value (`useTableSession.ts:233`). The clock stops while the page is hidden,
  while Settings is open (TASK-12.3) and when the Table unmounts (`src/ui/table/useSessionClock.ts:5-35`), so
  paused time is never in `playingMs` (REQ-072.1).
- **Reuse (`src/table/session-clock.ts`).** `PACE_MIN_HANDS = 10` (`:6`) and
  `handsPerHour(hands, ms)`, which returns null if hands < 10 or ms ≤ 0, else
  `Math.round(hands × 3,600,000 ÷ ms)` (`:47-51`). `clockText` (`:56-62`) is the header's `m:ss` form. The
  new `playingTimeText` sits beside it.
- **Screen.** `ReportScreen` (`src/ui/report/ReportScreen.tsx:69-131`) renders the header, then
  `<dl class="report-kpis" aria-label="Result">` (`:88`), then
  `<dl class="report-kpis report-rates" aria-label="Volume and errors">` (`:98`), then the style section, the
  leaks section and the actions. The tile CSS is `.report-kpis` (auto-fit grid, `minmax(160px, 1fr)`), plus
  `.report-kpi, .report-rate, .report-hints` and their `dt` / `dd` rules (`src/ui/styles.css:216-252`).
- **Headless boundary.** `src/table/**` may not use browser globals (`tools/lint/headless-boundary.js`).
- **Tests.** `npm test` runs `vitest run --coverage`. E2E runs in Chromium and WebKit at 1280×720
  (`playwright.config.ts`). Useful helpers:
  - `seedStoredSessions`, `playToResult`, `storedReports`, `storedSessions` (`e2e/support/hand-records.ts`).
  - `installPausedClock`, `runUntilMyTurn`, `axeWithPausedClock` (`e2e/support/paused-clock.ts`).
  - A `seededSession(handsPlayed, playingMs, now, awayMs)` / `seedAndResume` pattern, and a wide-font
    stand-in `FONTS` (`e2e/session-clock.spec.ts:23-27`, `:48-79`).
  - The done-hand fixture `userTableAfter` (`tests/support/table-scenarios`; used at
    `tests/table/session-clock.test.ts:32-36`) and `openHandStore(new IDBFactory())` with fake-indexeddb.
- Existing code to reuse (path → what to reuse instead of writing new):
  - `src/table/session-clock.ts` → `handsPerHour` and `PACE_MIN_HANDS` for the pace. Don't write a second
    pace formula.
  - `src/table/session-report.ts` → `whole()` for validation, and the conditional-spread pattern for an
    optional field.
  - `src/ui/report/ReportScreen.tsx` → the `<dl>`/`<div><dt/><dd/></div>` tile markup used by the
    rates row.
  - `src/ui/styles.css:223-248` → the tile look. Add `.report-time` to the selector lists; don't copy the
    rules.
  - `e2e/session-clock.spec.ts` → the `seededSession` / `seedAndResume` / `runUntilElapsed` / `FONTS`
    patterns. Copy the small helpers into the new spec (that file is locked).
- **Locked-test sweep.** I opened each candidate below. **None needs an edit or an unlock.** No test fixture
  outside the TASK-4.9 clock tests contains `playingMs` (`grep -rl playingMs tests e2e` lists only
  `tests/table/session-clock{,.acceptance}.test.ts`, `e2e/session-clock.spec.ts` and
  `e2e/settings-overlay.spec.ts`). So every fixture-built report stays exactly as it is today (A-1):
  - Report tile lists, counts and order:
    - `tests/table/session-report.acceptance.test.ts` (TASK-10.1).
    - `tests/ui/report-screen.acceptance.test.tsx` (TASK-10.1). It pins `reportView(...).tiles` and the
      `report-kpi` tiles.
    - `tests/ui/report-finish.acceptance.test.tsx` (TASK-10.12). It pins the exact Result `<dl>`.
    - `tests/ui/report-errors.acceptance.test.tsx` (TASK-10.4). It pins the `report-rate` regex and the
      position of `report-rates`.
    - `tests/ui/report-hints.acceptance.test.tsx` (TASK-10.7).
    - `tests/storage/session-end-errors.acceptance.test.ts` (TASK-10.4).
    - `tests/storage/sit-and-go-leave.acceptance.test.ts` (TASK-5.11).
    - `tests/storage/end-finished.acceptance.test.ts` (TASK-5.12).

    These hold for two reasons. The new row uses new classes (`report-times`, `report-time`), and is not
    rendered when `playingMs` is absent. `reportView` and `rateTiles` are unchanged.
  - `Object.keys(report)` order: `tests/table/session-report-errors.test.ts:77` and
    `tests/table/session-report-leaks.test.ts:88` (`slice(-4)`), and
    `tests/table/session-report-hints.test.ts:84` (`at(-1)`). None of these is locked. They hold anyway: their
    fixtures have no `playingMs`, and the field goes into the base literal before `style` (D-3).
  - Stored-report deep-equals:
    - `tests/storage/session-end.acceptance.test.ts` (TASK-10.1).
    - `tests/storage/end-paused.acceptance.test.ts` (TASK-2.7).
    - `tests/storage/end-finished.acceptance.test.ts` (TASK-5.12).
    - `tests/storage/end-recheck.acceptance.test.ts` (TASK-2.21 and TASK-2.23).
    - `tests/storage/session-end-hints.acceptance.test.ts` (TASK-10.7).
    - `tests/storage/schema-migration.acceptance.test.ts` (TASK-13.6).
    - `e2e/home-snapshot.spec.ts` (TASK-2.16): seeded `LATEST` and `toEqual(recorded)` after relaunch. Both
      sides include the new tiles.
    - `e2e/home-snapshot-finish.spec.ts` (TASK-5.9): seeded reports and `arrayContaining`.

    Their records have no `playingMs`, or the test compares with `sessionReport(...)` of the same record:
    `e2e/session-report.spec.ts:113-120` (TASK-10.1) and `e2e/report-hints.spec.ts:55` (TASK-10.7, `.hints`
    only). Either way they hold.
  - Real-play report e2e checks scoped to existing classes:
    - `e2e/session-report.spec.ts:95-98` (`.report-kpi dt` → `Result, BB/100, Rebuys`).
    - `e2e/report-errors.spec.ts:47-60` (`.report-rate`).
    - `e2e/report-finish.spec.ts:41-42` (TASK-10.12).
    - `e2e/sit-and-go-leave.spec.ts:88-92` (TASK-5.11).
    - `e2e/sit-and-go-finish.spec.ts:96-104` (not locked; `main` text must not match `/\$\s?\d/` or `/prize/i`,
      and the new text has neither).

    `.report-kpi` is a different class token from `.report-kpis` and `.report-time`, so all of these hold.
  - English-copy registry: `tests/ui/english-copy.acceptance.test.tsx` (TASK-3.19) checks the Table's copy
    only, not the report. Unaffected. `tests/ui/sit-and-go-no-dollar.acceptance.test.tsx` checks for no `$`.
    Unaffected.
  - Visual baselines: only `e2e/cards.visual.spec.ts` and `e2e/table.visual.spec.ts` exist, and neither
    renders the report. Unaffected.
  - Storage schema / DB version: `tests/storage/schema-migration.acceptance.test.ts`,
    `e2e/schema-migration.spec.ts` (TASK-13.6) and `src/storage/migrations.ts:168` (`version: 6`). There is
    no version bump, so they are unaffected.
  - `tests/table/session-clock.test.ts` and `tests/table/session-clock.acceptance.test.ts` (TASK-4.9), and
    `tests/ui/session-clock-freeze.acceptance.test.tsx` (TASK-12.3): `session-clock.ts` gets one new export.
    The existing exports don't change.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | Persisted format: add an optional `playingMs?: number` to `SessionReport`, copied from the session record when the record has it, whole ms ≥ 0. No DB version bump. | Required field plus a migration; a separate store | Same approach as TASK-4.9's record field and as `style`/`errors`/`hints`. Older reports stay valid. | yes | user (Q-1) |
| D-2 | Store only `playingMs`. The pace is `handsPerHour(report.handsPlayed, report.playingMs)` when shown. | Also store `handsPerHour` | Both inputs are write-once fields of the same report, so a report opened later shows the same pace (AC#3). One formula serves header and report (story note: "One elapsed-time source"). | no | n/a |
| D-3 | In `sessionReport`, the spread `...(session.playingMs === undefined ? {} : { playingMs: session.playingMs })` goes in the base `report` literal right after `cash` / `finishingPosition`, so before `style`. | Append last | Existing `Object.keys` order tests (`slice(-4)`, `at(-1)`) keep holding even for reports that have the field. | no | n/a |
| D-4 | Pace under 10 hands or with playing time 0: when `handsPerHour` is null (fewer than 10 hands, or 0 ms), the report leaves out the Hands per hour tile, so only "Playing time" shows. | "—" placeholder; always compute | Matches the header, which shows no pace under 10 hands (REQ-072.2, `sessionClockText`). | yes | user (Q-2) |
| D-5 | Presentation: a new tile row `<dl class="report-kpis report-times" aria-label="Time and pace">` after "Volume and errors" and before the style section. It holds `Playing time` (value e.g. `1 h 30 min`) and `Hands per hour` (value e.g. `200`). | Put the tiles inside "Volume and errors"; put them in the header line ("… · 300 hands · 1 h 30 min") | A separate row leaves every locked test of the Result and rates rows alone (§3) and shows for reports without `errors`. The labels follow the AC wording. | yes | user (Q-3) |

## 5. Design

### Files to create / modify
- `src/table/session-clock.ts` — add `playingTimeText(ms)`.
- `src/table/session-report.ts` — `SessionReport.playingMs?`, copy it in `sessionReport`, validate it in
  `parseSessionReport`, add the `TimeTile` type and `timeTiles(report)`.
- `src/ui/report/ReportScreen.tsx` — render the "Time and pace" row; update the doc comment.
- `src/ui/styles.css` — add `.report-time` to the three tile selector lists (`:223-245`).
- `docs/storage/sessions.md` — the missing `playingMs` row in the session record field table (a gap left by
  TASK-4.9; docs only, qa.md Spec Detective note): optional whole ms ≥ 0 of playing time at the last write,
  paused time excluded, absent before TASK-4.9 (read as 0 on resume), copied into the report when the session ends.
- `docs/storage/reports.md` — a `playingMs` row in the field table and a short section (source, units,
  absent on older reports, pace derived).
- `tests/table/session-report-time.acceptance.test.ts` (new) — AC#1, AC#2, AC#3 headless.
- `tests/table/session-report-time.test.ts` (new) — formats, tiles, parse validation, absent cases.
- `tests/storage/session-end-time.acceptance.test.ts` (new) — all three end paths and reopening via the store.
- `tests/ui/report-time.acceptance.test.tsx` (new) — SSR markup of the row.
- `e2e/report-time.spec.ts` (new) — the user flows in Chromium and WebKit, axe, 1280×720 layout.

### Components, interfaces and data
- `src/table/session-clock.ts`:
  ```ts
  /** "1 h 30 min" from 1 h, else "45 min"; floored to whole minutes; ms < 0 reads as 0 (A-2). */
  export function playingTimeText(ms: number): string;
  ```
- `src/table/session-report.ts`:
  ```ts
  // on SessionReport:
  /** Whole ms of playing time copied from the session record (REQ-072.3, TASK-10.11); absent on reports
   *  stored before TASK-10.11 or built from a record without playingMs (A-1). */
  readonly playingMs?: number;

  export interface TimeTile {
    readonly key: 'time' | 'pace';
    readonly label: 'Playing time' | 'Hands per hour';
    readonly value: string;
  }
  /** [] without playingMs; [time] when handsPerHour(handsPlayed, playingMs) is null (D-4); else [time, pace]. */
  export function timeTiles(report: SessionReport): readonly TimeTile[];
  ```
  - `sessionReport`: copies `session.playingMs` when it is defined (D-3). Nothing else changes.
  - `parseSessionReport`: `if (report.playingMs !== undefined) whole(report.playingMs, 'playingMs', 0);`. This
    accepts 0 up to `Number.MAX_SAFE_INTEGER` and throws `RangeError('Invalid session report: playingMs')`
    otherwise (A-4). It still returns the same object.
- `ReportScreen`: after the rates `<dl>` and before `StyleSection`, render the row when there are tiles:
  ```tsx
  {times.length > 0 && (
    <dl className="report-kpis report-times" aria-label="Time and pace">
      {times.map(({ key, label, value }) => (
        <div key={key} className="report-time" data-time={key}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  )}
  ```
  I dry-ran this against `react-dom/server` `renderToString`. It renders exactly
  `<dl class="report-kpis report-times" aria-label="Time and pace"><div class="report-time" data-time="time"><dt>Playing time</dt><dd>1 h 30 min</dd></div><div class="report-time" data-time="pace"><dt>Hands per hour</dt><dd>200</dd></div></dl>`.
  The regex `/<div class="report-time" data-time="(\w+)"><dt>([^<]*)<\/dt><dd>([^<]*)<\/dd><\/div>/g`
  extracts `[time, Playing time, 1 h 30 min]` and `[pace, Hands per hour, 200]`.
- Invariants: a report's `playingMs` equals the ended session record's `playingMs`, or is absent exactly
  when the record's is absent. The tiles are a pure function of the stored report.

### Rules and algorithms
- `playingTimeText(ms)`: `total = Math.floor(Math.max(0, ms) / 60_000)`, `h = Math.floor(total / 60)`,
  `m = total % 60`. Returns `h > 0 ? \`${h} h ${m} min\` : \`${m} min\``.
  - `5_400_000` → `1 h 30 min`; `3_600_000` → `1 h 0 min`; `3_659_999` → `1 h 0 min`; `2_700_000` →
    `45 min`; `59_999` → `0 min`; `0` → `0 min`; `-5` → `0 min`; `36_000_000` → `10 h 0 min`;
    `7_500_000` → `2 h 5 min`.
- `timeTiles(report)`:
  - `playingMs` undefined → `[]`.
  - Otherwise the first tile is `{ key: 'time', label: 'Playing time', value: playingTimeText(playingMs) }`.
  - `pace = handsPerHour(handsPlayed, playingMs)`. If it is non-null, the second tile is
    `{ key: 'pace', label: 'Hands per hour', value: String(pace) }`.
  - Worked examples:
    - 300 hands, 5_400_000 ms → `1 h 30 min`, `200`.
    - 60 hands, 3_600_000 ms → `1 h 0 min`, `60`.
    - 9 hands, 300_000 ms → `5 min` only (D-4).
    - 10 hands, 300_000 ms → `5 min`, `120`.
    - 12 hands, 0 ms → `0 min` only.
- Pause exclusion comes from the source: the 20-minute pause in AC#1 is never in `playingMs` (REQ-072.1,
  TASK-4.9, TASK-12.3). The report never uses `endedAt − startedAt`.

### Error handling and configuration
- Invalid stored `playingMs` on a report → `RangeError('Invalid session report: playingMs')` (A-4).
- An invalid `playingMs` on a record is already rejected by `parseSessionRecord` (`session-record.ts:265`),
  so `ended()` aborts as it does today. Nothing changes here.
- No configuration. No new constants beyond the labels.

## 6. Behaviour specification

### SPEC-01: 300 hands over 1 h 30 min at the table with a 20 min pause: 1 h 30 min and 200 hands per hour
- Verifies: AC#1, DoD#1
- Behaviour: Given the AC#1 session, When its report is built, Then it shows 1 h 30 min and 200 hands per hour:
  - Given a cash session record with `handsPlayed: 300` and `playingMs: 5_400_000`, started
    `2026-12-01T10:00:00Z`, whose last hand was written at `11:50:00Z` after a 20-minute pause, so the
    wall-clock span is 110 min.
  - When `sessionReport(record, new Date('2026-12-01T11:50:00Z'))` builds the report.
  - Then `report.playingMs === 5_400_000`, and `parseSessionReport(report)` returns the same object.
  - And `timeTiles(report)` equals
    `[{ key: 'time', label: 'Playing time', value: '1 h 30 min' }, { key: 'pace', label: 'Hands per hour', value: '200' }]`.
  - And the playing time is not the 110-minute wall-clock span (`Date.parse(endedAt) − Date.parse(startedAt) === 6_600_000`).
- Verification: acceptance `tests/table/session-report-time.acceptance.test.ts::AC#1 300 hands over 1 h 30 min at the table with a 20 min pause shows 1 h 30 min and 200 hands per hour`

### SPEC-02: Closed after 45 min, resumed for 15 min: 1 h 0 min
- Verifies: AC#2, DoD#1
- Behaviour: Given the AC#2 session, When its report is built, Then it shows 1 h 0 min:
  - Given a session whose record was stored with `playingMs: 2_700_000` (45 min) when the app was closed.
  - And on resume the next completed hand is written with `handWrite(..., { playingMs: 3_600_000 })` (45 + 15
    min) at a wall-clock time 3 hours later.
  - When the report is built from that record.
  - Then `report.playingMs === 3_600_000` and the time tile reads `1 h 0 min`.
- Verification: acceptance `tests/table/session-report-time.acceptance.test.ts::AC#2 a session closed after 45 min and resumed for 15 min shows 1 h 0 min`

### SPEC-03: A stored report reopened later shows the same time and pace
- Verifies: AC#3, DoD#1
- Behaviour: Given a stored report, When it is reopened, Then its time and pace are unchanged:
  - Given the AC#1 report.
  - When it is serialised with `JSON.parse(JSON.stringify(report))` (a stand-in for storing and reading
    later) and passed through `parseSessionReport`.
  - Then `timeTiles` of the reopened report deep-equals `timeTiles` of the report at session end, giving
    `1 h 30 min` and `200`.
- Verification: acceptance `tests/table/session-report-time.acceptance.test.ts::AC#3 a stored report reopened later shows the same playing time and hands per hour`

### SPEC-04: Every report write path stores the playing time, and the store gives it back unchanged
- Verifies: AC#1, AC#2, AC#3, DoD#1
- Behaviour: Given stored sessions with playing time, When each end path writes the report, Then the report carries that time:
  - Setup: in a fake-indexeddb hand store, a cash session `A` with a start record (`playingMs: 0`) and one
    completed hand written by `handWrite` with `playingMs: 2_700_000`.
  - (a) When `endSession(A, endedAt)` runs, Then the resolved report and `getReport(A)` both have
    `playingMs: 2_700_000` and the same `timeTiles`. A second `openHandStore` on the same factory (a
    relaunch) returns an equal report.
  - (b) Given paused sessions `B` (`playingMs: 3_600_000`) and `C` (`playingMs: 600_000`), When
    `endPausedSessions(B, now)` runs, Then the reports for `B` and `C` have `playingMs` 3_600_000 and 600_000
    (C is ended at its own `updatedAt`).
  - (c) Given an unended sit-and-go `D` with `finishingPosition` and `playingMs: 1_800_000`, When
    `endFinishedSessions()` runs, Then its report has `playingMs: 1_800_000` and `finishingPosition`.
  - (d) Given a record written without `playingMs`, When it is ended, Then the report has no `playingMs`
    property and `timeTiles` is `[]` (A-1).
- Verification: acceptance `tests/storage/session-end-time.acceptance.test.ts::every end path stores the session's playing time on its report`

### SPEC-05: Playing time text
- Verifies: AC#1, AC#2, DoD#4
- Behaviour: Given the ms values in §5 "Rules", When `playingTimeText` formats them, Then each gives exactly
  the listed text (`1 h 30 min`, `1 h 0 min`, `1 h 0 min`, `45 min`, `0 min`, `0 min`, `0 min`, `10 h 0 min`,
  `2 h 5 min`).
- Verification: unit `tests/table/session-report-time.test.ts::playingTimeText floors to whole minutes with an hours part from 1 h`

### SPEC-06: Tiles for missing time, the pace threshold and zero time
- Verifies: AC#1, DoD#4
- Behaviour: Given reports built from records with
  - (no `playingMs`, 300 hands),
  - (`playingMs` 300_000, 9 hands),
  - (300_000, 10 hands),
  - (0, 12 hands),
  - (3_600_000, 60 hands),

  When `timeTiles` runs, Then it gives, in order:
  - `[]`;
  - `[time '5 min']`;
  - `[time '5 min', pace '120']`;
  - `[time '0 min']`;
  - `[time '1 h 0 min', pace '60']`.

  Also, `'playingMs' in report` is false for the first record, and a sit-and-go report carries `playingMs`
  like a cash one.
- Verification: unit `tests/table/session-report-time.test.ts::timeTiles omits the row without playingMs and the pace below 10 hands or at 0 ms`

### SPEC-07: Stored reports with a bad playing time are rejected; reports without one still parse
- Verifies: AC#3, DoD#4
- Behaviour: Given the valid AC#1 report, When `parseSessionReport` reads it with `playingMs` set to -1,
  1.5, `'5400000'`, `null`, `NaN` or `Number.MAX_SAFE_INTEGER + 1`, Then each throws
  `RangeError('Invalid session report: playingMs')`. Values 0 and `Number.MAX_SAFE_INTEGER` parse and return
  the same object, and a report without the field parses unchanged.
- Verification: unit `tests/table/session-report-time.test.ts::parseSessionReport validates playingMs`

### SPEC-08: The report screen renders the Time and pace row
- Verifies: AC#1, AC#3, DoD#1
- Behaviour: Given a report with playing time, When the report screen renders, Then it shows the Time and pace row:
  - (a) Given the AC#1 report, When `ReportScreen` is rendered with `renderToString`, Then the markup holds
    exactly one `<dl class="report-kpis report-times" aria-label="Time and pace">`. The regex in §5 extracts
    `[['time','Playing time','1 h 30 min'], ['pace','Hands per hour','200']]`.
  - (b) The row comes after `<dl class="report-kpis report-rates"` and before `report-style`.
  - (c) The `report-kpi` and `report-rate` tiles are the same as for the same report without `playingMs`.
  - (d) Given the same report without `playingMs`, the markup contains no `report-times` and no
    `Playing time`.
  - (e) A 9-hand report with `playingMs: 300_000` renders only the Playing time tile (D-4, Q-2).
- Verification: acceptance `tests/ui/report-time.acceptance.test.tsx::the report screen shows playing time and hands per hour in a Time and pace row`

### SPEC-09: In the browser, a resumed session's report shows its playing time, and shows the same after reopening (Chromium and WebKit)
- Verifies: AC#1, AC#2, AC#3, DoD#1, DoD#7, DoD#8
- Behaviour: Given resumed sessions in the browser, When the user leaves and later reopens the report, Then the time and pace show and match:
  - Setup: a paused page clock, and `stubReplayWords` as in `e2e/session-clock.spec.ts`.
  - (AC#1) Given a seeded paused cash session with `handsPlayed: 299` and `playingMs: 5_340_000`, last
    written 20 min before now:
    - When the user resumes it and the clock runs 60 s at the table (`runUntilElapsed`) after
      `runUntilMyTurn`, the user plays hand 300 to its result (`playToResult(page, 300, …)`), and clicks
      "Leave table".
    - Then the report shows `.report-time[data-time="time"] dd` = `1 h 30 min` and
      `.report-time[data-time="pace"] dd` = `200`.
    - And the stored report's `playingMs` equals the ended session record's `playingMs`, which is between
      5_400_000 and 5_413_000.
  - (AC#3) Then the user clicks "Back to Home", reloads, and chooses "Open session report" in "Last
    session". The same two values show, and the `.report-times` text is identical to before.
  - (AC#2) Given a seeded paused session with `playingMs: 2_700_000` (≥ 10 hands, last written 3 h before
    now):
    - When it is resumed, runs 15 min at the table, and the next hand is played to its result and left.
    - Then the Playing time tile reads `1 h 0 min`.
  - Checks in each flow:
    - axe (`axeWithPausedClock`) reports no serious or critical violations on the report.
    - Every request goes to `http://localhost:4173`.
- Verification: acceptance `e2e/report-time.spec.ts::a resumed session's report shows its playing time and pace and the same after reopening`

### SPEC-10: The Time and pace row fits at 1280×720 with default and wide fonts
- Verifies: DoD#7
- Behaviour: Given long values, When the report opens at 1280×720, Then the row fits:
  - Given the AC#1 report seeded with `seedStoredReports` (also with `playingMs: 36_000_000` and
    `handsPlayed: 9_999`, giving `10 h 0 min` and `1000`).
  - When it is opened from Home at 1280×720, once with default fonts and once with the wide-font stand-in
    (`* { font-family: Verdana, "DejaVu Sans", sans-serif !important; }`).
  - Then `document.documentElement.scrollWidth <= clientWidth` (no horizontal scroll, REQ-060.1), and each
    `.report-time dd` has `scrollWidth <= clientWidth + 1`.
- Verification: acceptance `e2e/report-time.spec.ts::the Time and pace row fits at 1280 x 720 with default and wide fonts`

### SPEC-11: Lint, typecheck, tests, coverage and headless boundary
- Verifies: DoD#2, DoD#4, DoD#5
- Behaviour: Given the change, When the checks run, Then:
  - `npm run lint`, `npm run typecheck` and `npm test` exit 0 with coverage thresholds holding.
  - `src/table/session-report.ts` and `src/table/session-clock.ts` import no UI or browser-only code.
  - Every earlier locked test passes unchanged (§3 sweep), and `npm run e2e` passes.
- Verification: command `npm run lint && npm run typecheck && npm test && npm run e2e`

### SPEC-12: CI green and documentation published
- Verifies: DoD#10, DoD#11
- Behaviour: Given the branch, When CI runs and the story finishes, Then:
  - The CI workflow is green on `doit/TASK-10.11`.
  - `docs/storage/reports.md` describes `playingMs`: source, units, absent on older reports, pace derived.
  - `docs/storage/sessions.md` has a `playingMs` row in the session record field table.
  - The story doc is published to Backlog.md.
- Verification: manual CI run on branch `doit/TASK-10.11` and `backlog doc list --plain`

### SPEC-13: Not-applicable DoD items
- Verifies: DoD#3, DoD#6, DoD#9, DoD#12
- Behaviour: Given the change touches no engine, bots, advice, stats or strategy content and adds no screen,
  When the Judge checks, Then:
  - The golden-spot suite still passes in `npm test`.
  - No playtest is needed (DoD#6).
  - No strategy text is added (DoD#9).
  - No new screen exists, so DoD#12 is n/a. The report screen's offline behaviour is unchanged.
- Verification: manual Judge confirms `git diff --stat main -- src/engine src/bots src/advice src/stats` is empty and the golden tests pass in `npm test`

## 7. Edge cases
- No `playingMs` on the report or record (older data): no row (SPEC-04d, SPEC-06, SPEC-08, A-1).
- Fewer than 10 hands, or `playingMs` 0: Playing time only, no pace (SPEC-06, SPEC-08; D-4, Q-2).
- Boundaries: 59_999 ms → `0 min`; exactly 1 h → `1 h 0 min`; 10 h → `10 h 0 min` (SPEC-05). A wide value
  fits its tile (SPEC-10).
- Invalid stored value: rejected (SPEC-07, A-4).
- Interruption: closing the app mid-hand loses that hand's time and the hand (A-3). A pause is never counted
  (source rule, SPEC-01/02/09).
- Sit-and-go ended by Home's `endFinishedSessions`, or older sessions ended by `endPausedSessions`: covered by
  SPEC-04.
- Concurrency: no new write path. `ended()`'s single strict transaction is unchanged, so N/A.
- Dependency failure: a failed last hand write leaves the record at the previous hand. Time and hands stay
  consistent because both come from the same write (A-3). No new case.

## 8. Security considerations
- Trust boundary: stored IndexedDB values are untrusted. `playingMs` is validated by `parseSessionRecord`
  (existing) and `parseSessionReport` (SPEC-07) before use. The text is rendered by React, which escapes it.
- No authn/authz, secrets, new dependencies, network requests (SPEC-09 checks the origin) or randomness.

## 9. Non-functional
- The cost is one integer per report and an O(1) format. Nothing is slow, so no performance test is added.
  Speed checks would go in the opt-in `TLH_SLOW_TESTS=1` group, and none is needed.
- Layout: no horizontal scroll at 1280×720 with default and wide fonts (SPEC-10, REQ-060.1).

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run build && npm run preview`, then open `http://localhost:4173`, start a New game, play a few hands, click "Leave table", and read the "Time and pace" row on the Session report
- New tests:
  - `tests/table/session-report-time.acceptance.test.ts` → SPEC-01, SPEC-02, SPEC-03.
  - `tests/table/session-report-time.test.ts` → SPEC-05, SPEC-06, SPEC-07.
  - `tests/storage/session-end-time.acceptance.test.ts` → SPEC-04.
  - `tests/ui/report-time.acceptance.test.tsx` → SPEC-08.
  - `e2e/report-time.spec.ts` → SPEC-09, SPEC-10 (Chromium and WebKit).
- Build records with `sessionRecord({ ...seatSession(config), handNumber: n + 1 }, { sessionId, startedAt,
  updatedAt, playingMs })`, and use `handWrite` on a done table (`userTableAfter`, as at
  `tests/table/session-clock.test.ts:32-36`) for the "resumed and written" step. Don't write 300 hand records
  through `handWrite`: set `handNumber` instead.
- End-to-end scenario for the Judge:
  1. Resume a seeded session of 299 hands with 89 min played and a 20-min pause.
  2. Play one more hand about a minute later and click Leave table.
  3. See `Playing time 1 h 30 min` and `Hands per hour 200`.
  4. Go Home, reload, choose Open session report, and see the same values.

## 11. Open questions
- None. Q-1 (D-1, D-2), Q-2 (D-4) and Q-3 (D-5) were answered in `doit/TASK-10.11/qa.md` (auto-accepted, recommended).

## 12. Clarifications log
See `doit/TASK-10.11/qa.md`.
