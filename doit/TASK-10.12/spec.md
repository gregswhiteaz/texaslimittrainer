# Spec: TASK-10.12 — See my sit-and-go finishing position in the report

Status: READY (approved 2026-11-28, autopilot)
Task: TASK-10.12 · Parent/epic: TASK-10 (Read the session report) · Requirements: REQ-044 (REQ-044.1; REQ-008.6) · Dream: limit-holdem-trainer

## 1. Summary
A sit-and-go Session Report shows the user's finishing position out of the starting players ("3rd of 6",
"1st of 9") as its result, and no $ result, BB/100 or rebuys. The finishing position is read from the session
record when the session is ended, copied into the stored report, and formatted by the report view. This story
defines the stored field and its validation; writing it when a sit-and-go ends is E05 (TASK-5.7, TASK-5.11),
which depends on this story.

## 2. Scope
- In scope:
  - `SessionRecord` gains an optional `finishingPosition` (whole 1..`config.players`, sit-and-go only),
    validated by `parseSessionRecord`.
  - `SessionReport` gains an optional `finishingPosition` (whole 1..`players`, sit-and-go only), copied by
    `sessionReport` from the record and validated by `parseSessionReport`.
  - `ordinal(n)` and `finishingPositionText(position, players)` in `src/table/session-report.ts` (exported so
    TASK-5.9 can reuse them on Home).
  - `reportView` returns one result tile `{ key: 'finish', label: 'Result', value: '3rd of 6' }` for a
    sit-and-go report with `finishingPosition`; the existing `ReportScreen` renders it unchanged.
  - Docs: the new field in `docs/storage/reports.md` and `docs/storage/sessions.md`.
  - Tests: unit, render acceptance, and one Playwright spec (seeded stored report, opened from Home).
- Not doing:
  - Computing or writing the finishing position when a sit-and-go ends by bust, win or Leave table (TASK-5.7,
    TASK-5.8, TASK-5.11). No code in `src/table/session.ts`, `useTableSession`, Table or the engine changes.
  - Allowing a busted sit-and-go user or bot seat on 0 chips in a stored session record
    (`parseSessionRecord` still rejects it, `docs/storage/sessions.md:120-121`) — TASK-5.7's concern.
  - The Home snapshot finishing position (TASK-5.9). Home is not changed.
  - Prize money of any kind (REQ-008.6).
  - Back-filling older stored sit-and-go reports; no `DB_VERSION` change (`src/storage/hand-store.ts:37`).
  - Any change to the cash tiles, header line, error/hint/style/leak sections.
- Scope budget: files=8, lines=450

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | A sit-and-go report without `finishingPosition` (stored before E05 writes it) shows no result tile, exactly as today. | yes | The locked tests already require `tiles: []` and no `<dl` for such a report (`tests/table/session-report.acceptance.test.ts:104-110`, `tests/ui/report-screen.acceptance.test.tsx:70-81`); showing a made-up position would be wrong. | Show "—" as the result |
| A-2 | `parseSessionRecord` accepts `finishingPosition` whether or not `endedAt` is set. | yes | E05 may store the position with the final hand and end the session in a later transaction (TASK-5.7 description); rejecting that order would constrain E05 for no gain. | Require `endedAt` when present |
| A-3 | Ordinals use English suffix rules: 1st, 2nd, 3rd, 4th…10th (11th–13th also "th"). Table sizes are 2–10 (`src/table/session.ts:99`), so only 1st–10th occur. | yes | Matches the AC texts "3rd of 6" and "1st of 9" and TASK-5.7's "2nd of 2", "4th of 6". | Spell out ("third of six") |

## 3. Current system
- Report model and view: `src/table/session-report.ts`. `SessionReport` (:35-59) has `players` = `config.players`
  (:43, :184) and `cash: CashResult | null`, null iff sit-and-go (:48-49, :166-178). `parseSessionReport`
  (:280-314) ignores unknown properties and requires `cash === null` for a sit-and-go (:294-296).
  `reportView` (:329-347) returns tiles only for cash (:338-345); `ReportTile.key` is
  `'result' | 'bb100' | 'rebuys'` (:115-119).
- Report screen: `src/ui/report/ReportScreen.tsx:94-103` renders any `reportView` tiles as
  `<dl class="report-kpis" aria-label="Result">` with `<div class="report-kpi" data-kpi={key}><dt>label</dt><dd>value</dd>`.
  No change needed.
- Session record: `src/table/session-record.ts`. `SessionRecord` (:49-75) holds `config` = "the starting
  configuration as played" (:56-57), so `config.players` (fixed, equals seats.length, `src/table/session.ts:99`)
  is already the starting player count. No finishing position exists today (grep: no `finish` field in `src`).
  `parseSessionRecord` (:207-262) validates optional fields with `Object.hasOwn` (:216, :258) and
  `invalid(field)` → `RangeError('Invalid session record: <field>')` (:94-96).
- Ending: `endSession` parses the stored record and builds the report with `sessionReport(session, endedAt,
  records)` (`src/storage/hand-store.ts:162`, :198-202), so a field copied in `sessionReport` reaches the
  `reports` store with no storage change. Reports are read back through `parseSessionReport` (Home,
  `getReport`).
- Tests: Vitest (`npm test` = `vitest run --coverage`), files `*.acceptance.test.ts(x)` and `*.test.ts`;
  render tests use `renderToString` (`tests/ui/report-screen.acceptance.test.tsx:1-38`). Playwright in Chromium
  and WebKit (`playwright.config.ts:13-16`).
- Existing code to reuse:
  - `src/table/session-report.ts` `invalid`, `whole` (:142-144, :217-220) → validating the report field.
  - `src/table/session-record.ts` `whole`, `invalid` (:189-191, :94-96) → validating the record field.
  - `src/table/hand-record.ts` `isWhole` → integer range checks.
  - `e2e/support/hand-records.ts:123` `seedStoredReports` → put a sit-and-go report into the `reports` store.
  - `e2e/support/axe.ts` `expectNoSeriousAxeViolations` → axe on the report screen.
  - `e2e/home-snapshot.spec.ts:76-86` pattern (open Home, seed, reload, click "Open session report").

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | Stored format: one optional integer `finishingPosition` on the session record and on the report; the "of N" comes from the existing `config.players` / report `players`. | (b) also store `startingPlayers` explicitly; (c) nested `sitAndGo: { finishingPosition, startingPlayers }` | `players` is already the fixed starting count on both records (`session.ts:99`, `session-report.ts:43`); a duplicate could disagree. Optional keeps every stored report and record valid. | yes | Q-1 |
| D-2 | The tile reads label `Result`, value `3rd of 6`, key `finish`. | Label "Finishing position"; "Finished" | Same slot and label as the cash Result tile, inside the existing `aria-label="Result"` list; AC says "the result shows". | yes | Q-2 |
| D-3 | `finishingPosition` on a cash record or report is rejected (`RangeError` on field `finishingPosition`). | Ignore it | A cash session has no position (REQ-044.1); rejecting keeps impossible data out, as `cash` is rejected for a sit-and-go (`session-report.ts:294-296`). | no | n/a |

## 5. Design

### Files to create / modify
- `src/table/session-record.ts` — `finishingPosition?: number` on `SessionRecord`; validation in `parseSessionRecord`.
- `src/table/session-report.ts` — `finishingPosition?: number` on `SessionReport`; copy in `sessionReport`; validation in `parseSessionReport`; `ordinal`, `finishingPositionText`; `'finish'` tile in `reportView`.
- `tests/table/session-report-finish.acceptance.test.ts` — new; SPEC-01, SPEC-02.
- `tests/table/session-report-finish.test.ts` — new; SPEC-04, SPEC-05, SPEC-06.
- `tests/ui/report-finish.acceptance.test.tsx` — new; SPEC-03.
- `e2e/report-finish.spec.ts` — new; SPEC-07.
- `docs/storage/reports.md` — `finishingPosition` row; replace "(finishing position: TASK-10.12)" note; tile text.
- `docs/storage/sessions.md` — `finishingPosition` row and its validation rule.

### Components, interfaces and data
- `SessionRecord.finishingPosition?: number` — "Sit-and-go only: the user's finishing position, whole
  1..config.players; absent until the sit-and-go ends for the user (E05)."
- `SessionReport.finishingPosition?: number` — "Sit-and-go only: copied from the session record; absent on
  reports whose record had none."
- `export function ordinal(n: number): string` — n a whole number ≥ 1.
- `export function finishingPositionText(position: number, players: number): string` → `` `${ordinal(position)} of ${players}` ``.
- `ReportTile.key`: `'result' | 'bb100' | 'rebuys' | 'finish'`.
- `sessionReport`: when `config.gameType === 'sit-and-go'` and `session.finishingPosition !== undefined`, the
  report gets `finishingPosition` (placed after `cash`); otherwise the property is absent (not `undefined`).
- `reportView`: `cash !== null` → the three cash tiles as now; sit-and-go with `finishingPosition` →
  `[{ key: 'finish', label: 'Result', value: finishingPositionText(finishingPosition, players) }]`; else `[]`.

### Rules and algorithms
- `ordinal(n)`: if `n % 100` is 11, 12 or 13 → `th`; else `n % 10` 1 → `st`, 2 → `nd`, 3 → `rd`, other → `th`.
  Examples: 1 → `1st`, 2 → `2nd`, 3 → `3rd`, 4 → `4th`, 10 → `10th`, 11 → `11th`, 21 → `21st`.
- Worked examples: (3, 6) → `3rd of 6`; (1, 9) → `1st of 9`; (2, 2) → `2nd of 2`; (6, 6) → `6th of 6`;
  (10, 10) → `10th of 10`.

### Error handling and configuration
- `parseSessionRecord`: if `Object.hasOwn(record, 'finishingPosition')`: cash → `invalid('finishingPosition')`;
  sit-and-go and not whole 1..`config.players` → `invalid('finishingPosition')`. Checked after `level`.
- `parseSessionReport`: if `report.finishingPosition !== undefined`: cash → `invalid('finishingPosition')`;
  not whole 1..`players` → `invalid('finishingPosition')`. Checked after the `cash` block.
- Messages: `Invalid session record: finishingPosition`, `Invalid session report: finishingPosition`.

## 6. Behaviour specification

### SPEC-01: A 3rd-of-6 sit-and-go report shows "3rd of 6" and no cash values
- Verifies: AC#1, DoD#1
- Behaviour: Given a 6-player sit-and-go session record with handsPlayed 47 and `finishingPosition: 3`, When
  `sessionReport(record, ENDED)` builds its report and `reportView` formats it, Then the report has
  `finishingPosition: 3`, `players: 6`, `cash: null`, passes `parseSessionReport` (returns the same object),
  and `reportView(report).tiles` equals `[{ key: 'finish', label: 'Result', value: '3rd of 6' }]` — no tile
  with key `result`, `bb100` or `rebuys`, and no tile value containing `$`.
- Verification: acceptance `tests/table/session-report-finish.acceptance.test.ts::AC#1 a 3rd-of-6 sit-and-go report shows 3rd of 6 and no $ result, BB/100 or rebuys`

### SPEC-02: A sit-and-go won at a 9-player table shows "1st of 9"
- Verifies: AC#2, DoD#1
- Behaviour: Given a 9-player sit-and-go session record with `finishingPosition: 1`, When its report is built
  and formatted, Then the report has `finishingPosition: 1`, `players: 9`, and the tiles equal
  `[{ key: 'finish', label: 'Result', value: '1st of 9' }]`.
- Verification: acceptance `tests/table/session-report-finish.acceptance.test.ts::AC#2 a sit-and-go won at a 9-player table shows 1st of 9`

### SPEC-03: The report screen renders the finishing-position result
- Verifies: AC#1, AC#2, DoD#1
- Behaviour: Given stored sit-and-go reports with `players: 6, finishingPosition: 3` and
  `players: 9, finishingPosition: 1`, When `ReportScreen` renders each, Then the markup contains exactly one
  `report-kpi` entry `<div class="report-kpi" data-kpi="finish"><dt>Result</dt><dd>3rd of 6</dd></div>`
  (respectively `1st of 9`) inside `<dl class="report-kpis" aria-label="Result">`, and contains none of
  `BB/100`, `Rebuys` or `$`.
- Verification: acceptance `tests/ui/report-finish.acceptance.test.tsx::sit-and-go report screen shows the finishing position as the result`

### SPEC-04: Ordinals and the "of N" text
- Verifies: AC#1, AC#2, DoD#4
- Behaviour: Given positions, When formatted, Then `ordinal` gives 1st, 2nd, 3rd, 4th, 10th, 11th, 12th,
  13th, 21st, 22nd, 23rd for 1, 2, 3, 4, 10, 11, 12, 13, 21, 22, 23, and `finishingPositionText` gives
  `2nd of 2`, `6th of 6`, `10th of 10` for (2, 2), (6, 6), (10, 10).
- Verification: unit `tests/table/session-report-finish.test.ts::ordinal and finishingPositionText`

### SPEC-05: Stored reports with a bad finishing position are rejected; reports without one are unchanged
- Verifies: AC#1, DoD#1, DoD#4
- Behaviour: Given a valid 6-player sit-and-go report, When `parseSessionReport` reads it with
  `finishingPosition` 0, 7, 2.5, `'3'` or `null`, or reads a valid cash report with `finishingPosition: 1`,
  Then each throws `RangeError('Invalid session report: finishingPosition')`; positions 1 and 6 parse; a
  sit-and-go report without the field still parses and `reportView` gives `tiles: []` (A-1); a sit-and-go
  record without the field yields a report without the property (`'finishingPosition' in report` is false);
  a cash record never yields the property.
- Verification: unit `tests/table/session-report-finish.test.ts::parseSessionReport validates finishingPosition`

### SPEC-06: Session records with a bad finishing position are rejected
- Verifies: AC#1, DoD#1, DoD#4
- Behaviour: Given a valid stored 6-player sit-and-go session record (all stacks ≥ 1), When
  `parseSessionRecord` reads it with `finishingPosition` 0, 7, 2.5 or `'3'`, or a valid cash record with
  `finishingPosition: 1`, Then each throws `RangeError('Invalid session record: finishingPosition')`; positions
  1 and 6 parse with or without `endedAt` (A-2); a record without the field still parses.
- Verification: unit `tests/table/session-report-finish.test.ts::parseSessionRecord validates finishingPosition`

### SPEC-07: A stored sit-and-go report opened from Home shows "3rd of 6" (Chromium and WebKit, axe)
- Verifies: AC#1, DoD#7, DoD#8
- Behaviour: Given the `reports` store holds one valid sit-and-go report (`players: 6`, stake 20/40,
  `handsPlayed: 47`, `cash: null`, `finishingPosition: 3`) seeded with `seedStoredReports`, When the user opens
  Home and chooses "Open session report", Then the report screen's `.report-kpi dt` texts are `['Result']`,
  `.report-kpi dd` texts are `['3rd of 6']`, the page shows no text `BB/100` or `Rebuys`, the header line reads
  `Sit-and-go · 6 players · 20/40 · 47 hands`, axe reports no serious or critical violations, and every
  request goes to `http://localhost:4173`.
- Verification: acceptance `e2e/report-finish.spec.ts::a stored sit-and-go report shows the finishing position as its result`

### SPEC-08: Lint, typecheck, tests, coverage and headless boundary
- Verifies: DoD#2, DoD#4, DoD#5
- Behaviour: Given the change, When the checks run, Then `npm run lint`, `npm run typecheck` and `npm test`
  exit 0 with coverage thresholds holding; `src/table/session-report.ts` and `src/table/session-record.ts`
  import no UI or browser-only code; earlier locked tests pass unchanged.
- Verification: command `npm run lint && npm run typecheck && npm test && npm run e2e`

### SPEC-09: CI green and documentation published
- Verifies: DoD#10, DoD#11
- Behaviour: Given the branch, When CI runs and the story finishes, Then the CI workflow is green on
  `doit/TASK-10.12`, `docs/storage/reports.md` and `docs/storage/sessions.md` describe `finishingPosition`, and
  the story doc is published to Backlog.md.
- Verification: manual CI run on branch `doit/TASK-10.12` and `backlog doc list --plain`

### SPEC-10: Not-applicable DoD items
- Verifies: DoD#3, DoD#6, DoD#9, DoD#12
- Behaviour: Given the change touches no engine, bots, advice or strategy content and adds no screen, When the
  Judge checks, Then the golden-spot suite still passes in `npm test`, no playtest is required (DoD#6),
  no strategy text is added (DoD#9), and no new screen or service worker exists (DoD#12).
- Verification: manual Judge confirms `git diff --stat main -- src/engine src/bots src/advice src/stats` is empty and the golden tests pass in `npm test`

## 7. Edge cases
- Sit-and-go report/record without `finishingPosition` (all reports stored today): no tile (SPEC-05, A-1).
- Boundaries 1 and `players` (1st of 9, 6th of 6, 10th of 10, 2nd of 2): SPEC-02, SPEC-04, SPEC-05, SPEC-06.
- Out of range / non-integer / wrong type / null: rejected (SPEC-05, SPEC-06).
- Position on a cash record or report: rejected (SPEC-05, SPEC-06; D-3).
- Busted user (stack 0) in a stored sit-and-go record: out of scope (TASK-5.7); still rejected as today.
- Concurrency, interruption, permissions: N/A — no new write path; `endSession`'s single transaction is unchanged.

## 8. Security considerations
- Trust boundary: stored IndexedDB values (untrusted) — validated by `parseSessionRecord` and
  `parseSessionReport` (SPEC-05, SPEC-06) before use; the text is rendered by React (escaped).
- No authn/authz, secrets, new dependencies, network requests (SPEC-07 checks the origin) or randomness.

## 9. Non-functional
- No measurable cost: one integer per record/report, an O(1) format. No performance test (none belongs in
  the default suite; nothing slow is added).

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run build && npm run preview`, open `http://localhost:4173`; until E05 writes the field, seed a sit-and-go report with `finishingPosition` (as `e2e/report-finish.spec.ts` does) and choose "Open session report" on Home
- New tests:
  - `tests/table/session-report-finish.acceptance.test.ts` → SPEC-01, SPEC-02
  - `tests/table/session-report-finish.test.ts` → SPEC-04, SPEC-05, SPEC-06
  - `tests/ui/report-finish.acceptance.test.tsx` → SPEC-03
  - `e2e/report-finish.spec.ts` → SPEC-07 (Chromium and WebKit)
- Build session records in tests with `sessionRecord(seatSession({ gameType: 'sit-and-go', players: n }), meta)`
  plus `handsPlayed` and `finishingPosition` (pattern: `tests/table/session-report.acceptance.test.ts:19-36`).
- End-to-end scenario for the Judge: seed the SPEC-07 report, open Home, choose "Open session report", see
  `Result 3rd of 6` and no BB/100 or Rebuys.

## 11. Open questions
- None. Q-1 (persisted format, D-1) and Q-2 (tile label, D-2) were answered in `doit/TASK-10.12/qa.md`.

## 12. Clarifications log
See `doit/TASK-10.12/qa.md`.
