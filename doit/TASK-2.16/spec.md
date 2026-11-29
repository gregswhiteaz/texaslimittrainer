# Spec: TASK-2.16 — See a snapshot of my last session on Home and reopen its report

Status: READY (approved 2026-11-28, autopilot)
Task: TASK-2.16 · Parent/epic: TASK-2 (Launch and set up a session) · Requirements: REQ-003, REQ-044 · Dream: limit-holdem-trainer

## 1. Summary
When at least one Session Report is stored, Home shows a "Last session" panel for the most recently ended
session: game type, table size and stake on one line, then Hands, BB/100 and Major errors /100, then
"Top leak: <first-ranked leak title>" (or "Top leak: none"), and an "Open session report" control that opens
that stored report on the existing Session Report screen. Every value is read from the stored report (the
`reports` store) each time Home is shown, so the snapshot and the reopened report match what the user saw when
the session ended, including after the app is closed and relaunched. A paused session has no report and never
appears in the snapshot.

## 2. Scope
- In scope:
  - `src/table/home-snapshot.ts` (new, headless): `findLatestReport(values)` (picks the latest valid stored
    report) and `homeSnapshot(report)` (the panel's text), plus the `LatestReportReader` interface.
  - `src/storage/hand-store.ts`: `latestReport()` on `openHandStore` (one read-only `getAll` on `reports`).
    No new store, no index, no `DB_VERSION` change.
  - `src/ui/home/HomeScreen.tsx`: optional `lastSession` / `onOpenReport` props and the "Last session" panel;
    the menu and panel sit in a new `.home-body` wrapper.
  - `src/ui/App.tsx`: reads the latest report on every Home show (after table writes settle) and opens it on
    the `report` screen.
  - `src/ui/styles.css`: panel layout and styles after the storyboard.
  - Docs: `docs/ui/home-snapshot.md` (new), the Home / Session report rows of `docs/ui/navigation.md`, and the
    `latestReport()` read in `docs/storage/reports.md`.
  - New tests (unit, store, render acceptance, Playwright) and a `seedStoredReports` e2e helper.
- Not doing:
  - The first-use message "No sessions yet — start a new game to begin training." (REQ-003.3): TASK-2.17. With
    no stored report Home shows no panel and nothing in its place.
  - The sit-and-go finishing position (REQ-003.5): TASK-5.9. A sit-and-go snapshot shows no stake and no
    BB/100 for now (A-3).
  - The storyboard's relative date ("· yesterday") on the panel line (A-4).
  - Any change to the Session Report screen, the stored report format, `parseSessionReport`, Leave table or
    session ending. No back-fill of older reports.
  - A URL, hash or history entry for the reopened report (navigation stays URL-less, `docs/ui/navigation.md:3-4`).
  - Engine, bots, advice and stats code are not touched.
- Scope budget: files=13, lines=1000

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | "Most recently ended" = the valid stored report with the latest `endedAt`; ties go to the later `startedAt`, then the greater `sessionId`. Stored reports that fail `parseSessionReport` are skipped and each is logged with `console.error('Session report could not be read', error)`. | yes | Mirrors the paused-session choice (`isLater`, `src/table/session-record.ts:322-329`; `findPausedSession` :331-347) and trendData's skip-invalid rule (`src/storage/hand-store.ts:223-249`). | Show no snapshot when any report is invalid |
| A-2 | The snapshot's "link" is a native `<button type="button">` styled as a link (`Open session report`, storyboard colour #FF6B70, ≥ 44 px tall), not an `<a href>`. | yes | The app has no URLs or routes (`docs/ui/navigation.md:3-4`); every in-app navigation is a button, and REQ-057 asks for native buttons with 44 px targets (`src/ui/styles.css:38-43`). | `<a href="#">` with a click handler Approved by Q-1. |
| A-3 | A sit-and-go latest report shows `Sit-and-go · <n> players` with no stake, and only the Hands and Major errors /100 tiles (no BB/100); top leak and the link as for cash. TASK-5.9 adds the finishing position. | yes | REQ-003.5 replaces stake and BB/100 for sit-and-go; TASK-5.9's AC#1 already expects "no stake and no BB/100". | Show the sit-and-go limits as the report header does Approved by Q-1. |
| A-4 | The panel line omits the storyboard's relative date ("yesterday"). | yes | No requirement clause asks for it (REQ-003.1 lists the shown values); a relative date needs wording rules that no story defines. | Show the end date Approved by Q-1. |
| A-5 | A stored report without `errors` (stored before TASK-10.4) shows no Major errors /100 tile; one without `leakCounts` shows no Top leak line. Neither shows a made-up value. | yes | Same rule as the Session Report screen, which omits those parts for such reports (`src/ui/report/ReportScreen.tsx:104,123`; `docs/storage/reports.md`). "Top leak: none" would claim there were no leaks. | Show "—" |
| A-6 | The leak line reads `Top leak: <title>` / `Top leak: none` (label with a colon, value after it, shown stacked as in the storyboard). | yes | REQ-003.4 fixes the exact text "Top leak: none"; using the same label for both keeps one layout. | Storyboard label without colon (then the "none" case would not read "Top leak: none") Approved by Q-1. |
| A-7 | Home re-reads the latest report every time it is shown, after any table write settles. While that read is pending, or if it fails, no panel is shown; a failed read logs `console.error('Last session could not be read', error)`. The reopened report is the object read for that Home show (reports are write-once, REQ-052.5), so no second read happens on click. | yes | Same pattern as the Resume entry's read (`src/ui/App.tsx:147-168`); reports never change after they are written (`src/table/session-report.ts:34`). | Read again via `getReport(sessionId)` on click |
| A-8 | Opening the report from Home adds no history entry; the report's Back to Home and View statistics behave as after Leave table. | yes | Only the Table pushes a history entry (`docs/ui/navigation.md`, TASK-2.14 D-2). | Push an entry |

## 3. Current system
- Home: `src/ui/home/HomeScreen.tsx:4-62`. `<main className="screen">` with the logo header and the
  `Main menu` `<nav>` (`data-paused` = `loading` / `none` / `shown`, :32-36); New game, Resume session (when
  `paused` is non-null), Statistics, Settings. Locked render tests pick the nav by regex
  (`tests/ui/home.acceptance.test.tsx:20-29`, `tests/ui/home-settings.acceptance.test.tsx:12-15`) and require
  exactly one `<button` on a Home rendered without extra props (`tests/ui/home.acceptance.test.tsx:26`), so the
  panel must render nothing when `lastSession` is absent.
- App: `src/ui/App.tsx`. Screens are state (:31-54); `report` screen takes a `SessionReport` (:37, :438-445). The
  Home paused-session read runs in an effect keyed on `onHome`, after `tableWritesSettled()` (:147-168). Leave
  table → `ending` → `endSession` → `report` screen (:202-218). `openStatistics` resets `paused` (:362-365).
- Reports: `src/table/session-report.ts`. `SessionReport` (:35-59), `parseSessionReport` (:280-314),
  `signedTenths` (:323-326), `reportView` (header + Result / BB/100 / Rebuys tiles, :329-347), `rateTiles`
  (Hands played / Major / Minor per 100, :351-360). Top leaks: `sessionLeaks(counts)` in `src/stats/leaks.ts:346-360`
  (most costly first; `isLeak` :305-307); the report screen's leak list is `sessionLeaks(report.leakCounts)`
  (`src/ui/report/ReportScreen.tsx:48`), so its first entry is the "top leak". `GAME_LABEL`
  (`src/table/table-view.ts:62`) gives `Cash` / `Sit-and-go`.
- Storage: `src/storage/hand-store.ts`. `reports` store keyed by `sessionId`, no indexes (:39, :96-98;
  `docs/storage/reports.md` "Database"). `getReport` (:365-368), `pausedSession` (:329-332) is the
  `getAll`-then-pick pattern; `AppStore` type (:251-259).
- Storyboard: `dreams/limit-holdem-trainer/storyboards/Home.dc.html:47-60`: a `<section aria-labelledby>` beside
  the menu (`flex: 1 1 340px`, background #1A1D22, border #343A43, radius 10px, padding 24px, gap 16px) with
  `<h2>Last session</h2>`, the line `Cash · 6 players · $4/$8 · yesterday` (#A7AEB8, 14px), three tiles in a
  3-column grid with labels `Hands`, `BB/100`, `Major errors /100` (13px #A7AEB8) and values (24px bold), a
  top-bordered `Top leak` block (label 13px, title 15px), and `Open session report` (14px, #FF6B70).
- Tests: vitest (`npm test`, coverage; `src/table/**` needs 90 % lines, `vite.config.ts:20-23`); UI rendered with
  `renderToString` (`tests/ui/report-screen.acceptance.test.tsx`); IndexedDB with `fake-indexeddb`
  (`tests/storage/last-config-store.test.ts`). Playwright in Chromium and WebKit; helpers
  `e2e/support/hand-records.ts` (`readStore`, `seedStoredSessions` :84-120, `storedReports` :128,
  `playToResult` :173), `e2e/support/paused-clock.ts` (`runUntil`, `axeWithPausedClock` :119), and the paused
  session seed in `e2e/last-config.spec.ts:224-228`.
- Existing code to reuse:
  - `src/table/session-report.ts` → `parseSessionReport`, `reportView` (BB/100 tile value), `rateTiles` (Major
    errors /100 value), `SessionReport`; do not re-implement the rounding.
  - `src/stats/leaks.ts` → `sessionLeaks` for the top leak title.
  - `src/table/table-view.ts` → `GAME_LABEL`.
  - `src/table/session-record.ts` → the `findPausedSession` / `isLater` shape for `findLatestReport`.
  - `src/ui/App.tsx` → the cancellable Home read effect pattern; the existing `report` screen and `ReportScreen`.
  - `e2e/support/hand-records.ts` → copy `seedStoredSessions` as `seedStoredReports` (puts into `reports`).
  - `e2e/report-navigation.spec.ts:34-60` → `openPausedClock`, `playHandAndLeave` (copy the small helpers).

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | The snapshot is computed from the stored report only, through the same functions the report screen uses (`reportView`, `rateTiles`, `sessionLeaks`), so each shown value equals the reopened report's value by construction (AC#3). | Store a separate snapshot record; compute from hand records | No new persisted data; guarantees equality with the report. | no | n/a |
| D-2 | Pure logic in headless `src/table/home-snapshot.ts`; the store adds one read-only method `latestReport()` that returns `findLatestReport(getAll())`. | Logic in HomeScreen; an `endedAt` index (needs a DB upgrade) | Unit-testable under the 90 % rule; reports are few (one per session), so `getAll` is cheap and no schema change is needed. | no | n/a |
| D-3 | App keys the Home read to the Home screen object: the result is stored with the `screen` it was read for and shown only while that same object is the current screen, so a stale snapshot never flashes on a later Home. | Reset the state in every handler that leaves Home | One place, no missed exits; no setState inside the effect body (react-hooks lint). | no | n/a |
| D-4 | The panel's user-visible text and UX follow the storyboard (`Home.dc.html:47-60`) as set out in A-2, A-3, A-4 and A-6. | See the Alternatives column of A-2, A-3, A-4, A-6 | User-visible text is an always-ask item; auto-accepted as recommended. | yes | Q-1 |

## 5. Design

### Files to create / modify
- `src/table/home-snapshot.ts` — new: `LatestReport`, `findLatestReport`, `SnapshotTile`, `HomeSnapshot`, `homeSnapshot`, `LatestReportReader`.
- `src/storage/hand-store.ts` — `latestReport()`; `AppStore` gains `LatestReportReader`.
- `src/ui/home/HomeScreen.tsx` — `lastSession` / `onOpenReport` props, `.home-body` wrapper, the "Last session" panel.
- `src/ui/App.tsx` — Home latest-report read effect (D-3), passes the snapshot and the open handler to Home.
- `src/ui/styles.css` — `.home-body`, `.home-snapshot` and its parts.
- `docs/ui/home-snapshot.md` — new: what the panel shows, where each value comes from, choice of the latest report, omissions (A-3, A-5), sit-and-go and first-use follow-ups.
- `docs/ui/navigation.md` — Home "Leaves to" gains `Open session report → Session report`; Session report "Opened by" gains the Home snapshot.
- `docs/storage/reports.md` — `latestReport()` in the module list and a sentence on how the latest report is chosen.
- `e2e/support/hand-records.ts` — add `seedStoredReports(records)` (same shape as `seedStoredSessions`, store `reports`).
- `tests/table/home-snapshot.test.ts` — new (unit: SPEC-05, SPEC-06).
- `tests/storage/latest-report-store.test.ts` — new (fake-indexeddb: SPEC-07).
- `tests/ui/home-snapshot.acceptance.test.tsx` — new (render: SPEC-02, SPEC-08).
- `e2e/home-snapshot.spec.ts` — new (browser: SPEC-01, SPEC-03, SPEC-04, SPEC-09).

### Components, interfaces and data
`src/table/home-snapshot.ts` (imports only `../stats/leaks`, `./session-report`, `./table-view`):
```ts
export interface LatestReport {
  readonly report: SessionReport | null;      // null when no valid report is stored
  readonly rejected: readonly Error[];        // one per stored value that failed parseSessionReport
}
export function findLatestReport(values: readonly unknown[]): LatestReport;   // never throws
export interface SnapshotTile {
  readonly key: 'hands' | 'bb100' | 'major';
  readonly label: 'Hands' | 'BB/100' | 'Major errors /100';
  readonly value: string;
}
export interface HomeSnapshot {
  readonly line: string;                      // "Cash · 6 players · $4/$8" | "Sit-and-go · 6 players"
  readonly tiles: readonly SnapshotTile[];    // in order hands, bb100 (cash only), major (iff errors)
  readonly topLeak: string | null;            // leak title, 'none', or null when the report has no leakCounts
}
export function homeSnapshot(report: SessionReport): HomeSnapshot;
export interface LatestReportReader { latestReport(): Promise<LatestReport>; }
```
- `findLatestReport`: parse each value with `parseSessionReport`; failures (as `Error`, wrapping non-Errors with
  `new Error(String(e))`) go to `rejected`; of the rest keep the latest by A-1 (`Date.parse(endedAt)`, then
  `Date.parse(startedAt)`, then `sessionId` string compare). Input order does not matter.
- `homeSnapshot(report)`:
  - `line`: `` `${GAME_LABEL[gameType]} · ${players} players` `` plus `` ` · $${stake.smallBet}/$${stake.bigBet}` ``
    for cash only (A-3).
  - `tiles`: `{ hands, 'Hands', String(handsPlayed) }`; for cash `{ bb100, 'BB/100', reportView(report).tiles
    value of key 'bb100' }`; when `report.errors` is defined `{ major, 'Major errors /100', rateTiles(report)
    value of key 'major' }` (A-5).
  - `topLeak`: `report.leakCounts === undefined ? null : sessionLeaks(report.leakCounts)[0]?.title ?? 'none'`.
- `hand-store.ts`: `async latestReport() { const values: unknown[] = await requested((await
  readOnly(REPORTS_STORE)).getAll()); return findLatestReport(values); }`.
- `HomeScreen` new optional props:
  - `lastSession?: HomeSnapshot | null` — `undefined` (loading / not provided) and `null` (none) render no panel.
  - `onOpenReport?: () => void`.
  - Markup: `<main className="screen">` → header (unchanged) → `<div className="home-body">` → the existing `<nav>`
    (unchanged) → when `lastSession` is non-null:
    ```html
    <section className="home-snapshot" aria-labelledby="home-snapshot-title">
      <h2 id="home-snapshot-title">Last session</h2>
      <p className="snapshot-line">{line}</p>
      <dl className="snapshot-tiles">  <!-- one per tile -->
        <div className="snapshot-tile" data-tile={key}><dt>{label}</dt><dd>{value}</dd></div>
      </dl>
      <!-- only when topLeak !== null -->
      <p className="snapshot-leak"><span className="snapshot-leak-label">Top leak:</span> <span className="snapshot-leak-title">{topLeak}</span></p>
      <button type="button" className="snapshot-open" onClick={onOpenReport}>Open session report</button>
    </section>
    ```
- `App`:
  ```ts
  const home = screen.name === 'home' ? screen : null;
  const [lastRead, setLastRead] = useState<{ readonly home: Screen; readonly report: SessionReport | null } | null>(null);
  useEffect(() => { if (home === null) return undefined; let cancelled = false;
    tableWritesSettled().then(() => sharedHandStore().latestReport()).then(
      ({ report, rejected }) => { if (cancelled) return;
        for (const error of rejected) console.error('Session report could not be read', error);
        setLastRead({ home, report }); },
      (error: unknown) => { if (cancelled) return;
        console.error('Last session could not be read', error); setLastRead({ home, report: null }); });
    return () => { cancelled = true; }; }, [home]);
  const lastReport = lastRead !== null && lastRead.home === screen ? lastRead.report : undefined;
  ```
  Home gets `lastSession={lastReport && homeSnapshot(lastReport)}` (undefined / null pass through) and
  `onOpenReport={lastReport ? () => { setPaused(undefined); setScreen({ name: 'report', report: lastReport }); } : undefined}`.
- CSS (`styles.css`, after `.home-menu`): `.home-body { display: flex; flex-wrap: wrap; gap: 24px; align-items:
  flex-start; }`; `.home-menu` gains `flex: 1 1 340px`; `.home-snapshot` per storyboard (flex 1 1 340px,
  max-width 508px, #1A1D22, 1px #343A43 border, radius 10px, padding 24px, column, gap 16px); `.snapshot-tiles`
  3-column grid gap 12px, `dt` 13px #A7AEB8, `dd` 24px 700, margin 0; `.snapshot-leak` top border #343A43,
  padding-top 16px, label and title `display: block` (label 13px #A7AEB8, title 15px); `.snapshot-open` no
  background/border, colour #FF6B70 (hover #FF9A9D), underline, 14px, left-aligned, `align-self: flex-start`,
  padding 0 with the existing 44 px min size.

### Rules and algorithms
Fixtures (used by the tests; all pass `parseSessionReport`):
- `LATEST` = `{ sessionId: '1'.repeat(32), startedAt: '2026-11-21T08:00:00.000Z', endedAt:
  '2026-11-21T10:00:00.000Z', gameType: 'cash', players: 6, stake: { smallBet: 4, bigBet: 8 }, handsPlayed: 214,
  cash: { buyIn: 160, rebuys: 0, finalStack: 206, result: 46, bbPer100: 2.7 }, errors: { major: 13, minor: 20 },
  leakCounts: [{ category: 'flop-facing-a-bet-call', decisions: 10, errors: 4, major: 1 }, { category:
  'turn-facing-a-bet-call', decisions: 12, errors: 7, major: 5 }], hints: { hinted: 3, decisions: 400 } }`.
  `bbPer100(46, 8, 214)` = 2.7; 13 Major in 214 hands = `6.1`; both categories are leaks and the turn call ranks
  first (more Major), so `homeSnapshot(LATEST)` = `{ line: 'Cash · 6 players · $4/$8', tiles: [Hands 214,
  BB/100 +2.7, Major errors /100 6.1], topLeak: 'Calling too often on the turn' }`.
- `OLDER` = `{ sessionId: 'f'.repeat(32), startedAt: '2026-11-20T09:00:00.000Z', endedAt:
  '2026-11-20T10:00:00.000Z', gameType: 'cash', players: 9, stake: { smallBet: 10, bigBet: 20 }, handsPlayed: 50,
  cash: { buyIn: 400, rebuys: 0, finalStack: 350, result: -50, bbPer100: -5 }, errors: { major: 2, minor: 1 },
  leakCounts: [], hints: { hinted: 0, decisions: 120 } }` → `Cash · 9 players · $10/$20`, `50`, `-5.0`, `4.0`,
  `Top leak: none`.
- `getAll` returns key order (`111…` before `fff…`), so "last element" would wrongly pick `OLDER`; the rule
  picks `LATEST` by `endedAt`.
- Sit-and-go fixture `SNG` = 6 players, stake `{ 20, 40 }`, 47 hands, `cash: null`, errors `{ major: 3, minor: 0 }`,
  `leakCounts: []` → `Sit-and-go · 6 players`, tiles Hands `47`, Major errors /100 `6.4`, `Top leak: none`.
- Legacy fixture `OLD_FORMAT` = `LATEST` without `errors`, `leakCounts`, `hints` → tiles Hands, BB/100 only;
  `topLeak` null.

### Error handling and configuration
- `findLatestReport` never throws; invalid values are returned in `rejected` (A-1).
- App logs `Session report could not be read` per rejected value and `Last session could not be read` when the
  read itself fails; no panel is shown then; the rest of Home works (A-7). The user sees no error text.
- No new configuration or persisted data.

## 6. Behaviour specification

### SPEC-01: Home shows the most recent ended session's values
- Verifies: AC#1, AC#3, DoD#1, DoD#7, DoD#8
- Behaviour: Given the app loaded once and `OLDER` and `LATEST` seeded into `reports` (via `seedStoredReports`)
  and the page reloaded, When Home is shown, Then the region `Last session` shows the line
  `Cash · 6 players · $4/$8`, tiles (label → value) `Hands 214`, `BB/100 +2.7`, `Major errors /100 6.1` in that
  order, the leak line `Top leak: Calling too often on the turn`, and a button `Open session report`; nothing
  from `OLDER` (`9 players`, `$10/$20`) is shown. Each shown value equals the value computed from the stored
  `LATEST` record read back with `readStore('reports')` (players, stake, `handsPlayed`, `cash.bbPer100` with
  sign and one decimal, `errors.major` per 100 hands, first-ranked leak title). The tab order from the Home
  heading reaches `Open session report` after the menu entries. axe reports no serious or critical violations
  on Home with the panel. Every request goes to the app's own origin.
- Verification: acceptance `e2e/home-snapshot.spec.ts::home shows the most recently ended session's game, size, stake, hands, bb/100, major errors and top leak`

### SPEC-02: Rendered Home shows the snapshot only when one is given
- Verifies: AC#1, AC#6, DoD#1
- Behaviour: Given `HomeScreen` rendered with `paused={null}`, `onStatistics`, `onSettings` and
  `lastSession={homeSnapshot(LATEST)}`, Then it contains exactly one `<section class="home-snapshot"
  aria-labelledby="home-snapshot-title">` after the `Main menu` nav, with `<h2 id="home-snapshot-title">Last
  session</h2>`, the line `Cash · 6 players · $4/$8`, `<dt>`/`<dd>` pairs `Hands`/`214`, `BB/100`/`+2.7`,
  `Major errors /100`/`6.1`, the leak text (tags stripped) `Top leak: Calling too often on the turn`, and one
  `<button type="button" class="snapshot-open">Open session report</button>`; the nav's buttons are unchanged.
  With `homeSnapshot(OLDER)` the leak text is `Top leak: none`. With `homeSnapshot(SNG)` the line is
  `Sit-and-go · 6 players` and the tiles are only `Hands`/`47` and `Major errors /100`/`6.4`. With
  `homeSnapshot(OLD_FORMAT)` the tiles are `Hands`, `BB/100` and no `snapshot-leak` element exists. With
  `lastSession` omitted and with `lastSession={null}`, the output contains no `home-snapshot` and no
  `Last session`, and equals the output without the new props.
- Verification: acceptance `tests/ui/home-snapshot.acceptance.test.tsx::home shows the last session snapshot only when a stored report is given`

### SPEC-03: A newer paused session does not replace the ended session's snapshot
- Verifies: AC#2, DoD#1, DoD#7
- Behaviour: Given the app loaded once, `OLDER` seeded into `reports` and a paused 6-player Mixed $4/$8 session
  record (not ended, `updatedAt` `2026-11-22T10:00:00.000Z`, later than `OLDER.endedAt`; built as in
  `e2e/last-config.spec.ts:224-228`) seeded into `sessions`, and the page reloaded, When Home is shown, Then
  `Resume session` is shown with the paused session's summary and the `Last session` panel shows `OLDER`'s
  values (`Cash · 9 players · $10/$20`, `Hands 50`, `BB/100 -5.0`, `Major errors /100 4.0`, `Top leak: none`).
- Verification: acceptance `e2e/home-snapshot.spec.ts::a newer paused session leaves the snapshot on the last ended session`

### SPEC-04: The snapshot link opens that stored report, also after a relaunch
- Verifies: AC#3, AC#4, AC#5, AC#6, DoD#1, DoD#7
- Behaviour: (seeded) Given `OLDER` and `LATEST` seeded and Home shown, When the user chooses
  `Open session report`, Then the `Session report` heading is focused, the header line reads
  `Cash · 6 players · $4/$8 · 214 hands`, the tiles read `Result +$46`, `BB/100 +2.7`, `Rebuys 0`,
  `Hands played 214`, `Major errors /100 6.1`, `Minor errors /100 9.3`, `Hints used 3 of 400 decisions (0.8%)`,
  and the first leak title is `Calling too often on the turn`; `history.length` is unchanged and
  `readStore('reports')` is unchanged. Back to Home shows Home with the same panel. (played) Given a fresh
  browser with the paused clock, When the user plays hand 1 and chooses Leave table, Then the report screen's
  header line, every tile and the leaks section text are recorded; When the user chooses Back to Home, Then the
  panel shows `Cash · 6 players · $4/$8`, `Hands 1`, the report's BB/100 tile value, its Major errors /100 tile
  value and `Top leak: none` (one hand cannot reach the 8-spot leak minimum). When the page is closed and a new
  page in the same browser context opens `/`, and the user chooses `Open session report`, Then the header line,
  every tile and the leaks section text equal the recorded ones.
- Verification: acceptance `e2e/home-snapshot.spec.ts::open session report shows the stored report, also after closing and relaunching the app`

### SPEC-05: findLatestReport picks the latest valid report
- Verifies: AC#1, AC#2, AC#3, DoD#1, DoD#4
- Behaviour: `findLatestReport([])` → `{ report: null, rejected: [] }`. `[LATEST, OLDER]` and `[OLDER, LATEST]`
  both → `LATEST` (same object), no rejected. Two reports with equal `endedAt` → the later `startedAt`; equal
  both → the greater `sessionId`. `[OLDER, { ...LATEST, handsPlayed: 0 }, 'x', null]` → `OLDER` and three
  `RangeError`s in `rejected` (messages starting `Invalid session report:`). A value whose parse throws a
  non-Error is wrapped in an `Error`. Never throws.
- Verification: unit `tests/table/home-snapshot.test.ts::findLatestReport picks the latest valid stored report`

### SPEC-06: homeSnapshot values equal the report's values
- Verifies: AC#1, AC#3, AC#6, DoD#1, DoD#4
- Behaviour: `homeSnapshot(LATEST)`, `homeSnapshot(OLDER)`, `homeSnapshot(SNG)`, `homeSnapshot(OLD_FORMAT)` deep-equal
  the values in §5. For each of those fixtures and for every report built by `sessionReport(...)` from the
  stored-hand fixtures already used in `tests/table/` (at least one cash with decisions, one sit-and-go):
  the `bb100` tile value equals `reportView(r).tiles` `bb100` value, the `major` tile value equals
  `rateTiles(r)` `major` value, the `hands` value is `String(r.handsPlayed)`, the line equals the first three ` · ` parts of `reportView(r).header` for cash and the first two
  for a sit-and-go, and `topLeak` equals
  `sessionLeaks(r.leakCounts)[0]?.title ?? 'none'` (null without `leakCounts`). A cash report whose only leak
  candidate has 7 decisions gives `none`.
- Verification: unit `tests/table/home-snapshot.test.ts::homeSnapshot shows the stored report's values`

### SPEC-07: The store reads the latest report from the reports store
- Verifies: AC#1, AC#5, DoD#1
- Behaviour: Given `openHandStore(new IDBFactory())` from fake-indexeddb, When nothing is stored, Then
  `latestReport()` resolves `{ report: null, rejected: [] }`. When two sessions are ended through `endSession`
  (session A ended at `2026-11-21T10:00:00.000Z`, B at `2026-11-20T10:00:00.000Z`, B's id greater), Then
  `latestReport()` resolves A's report deep-equal to `getReport(A)`. When a raw invalid value (`{ sessionId:
  'e'.repeat(32) }`) is also put into `reports`, Then the result still has A's report and one `RangeError` in
  `rejected`. A second store instance over the same factory (a "relaunch") resolves the same report.
  `DB_VERSION` is still 5 and the store names are `hands, meta, reports, sessions, settings`.
- Verification: unit `tests/storage/latest-report-store.test.ts::latestReport returns the latest stored session report`

### SPEC-08: Without a stored report Home is unchanged
- Verifies: AC#2, DoD#1
- Behaviour: Given `HomeScreen` rendered with each prop combination of the existing Home render tests
  (no props; `paused={null}`; `paused={{ summary }}` with `onResume`; with `onStatistics` and `onSettings`) and
  `lastSession` omitted or `null`, Then the nav markup is identical to the same render before this task (one
  `<button` without extra props, menu order New game, Resume session, Statistics, Settings) and no
  `home-snapshot` exists. The existing render tests pass unchanged.
- Verification: acceptance `tests/ui/home-snapshot.acceptance.test.tsx::home without a stored report shows no snapshot and the same menu`

### SPEC-09: Unreadable stored reports are skipped or hide the panel
- Verifies: AC#3, DoD#1
- Behaviour: Given `OLDER` and a raw invalid value `{ sessionId: '2'.repeat(32), gameType: 'ring' }` seeded into
  `reports` and the page reloaded, When Home is shown, Then the panel shows `OLDER`'s values and exactly one
  console error starting `Session report could not be read` is logged. Given only invalid values, Then no
  `Last session` region is shown and the Main menu works (New game opens Game Config).
- Verification: acceptance `e2e/home-snapshot.spec.ts::an unreadable stored report is skipped and logged`

### SPEC-10: Earlier stories' tests pass unchanged
- Verifies: DoD#1, DoD#7
- Behaviour: Given the change, When the full unit and e2e suites run, Then they pass in Chromium and WebKit with
  no locked test edited. If a locked assertion conflicts, the builder stops and reports it (no unlock is
  approved by this spec).
- Verification: integration `npm test && npm run e2e`

### SPEC-11: Lint, typecheck, tests, coverage and the headless boundary
- Verifies: DoD#2, DoD#4, DoD#5
- Behaviour: Given the change, When the checks run, Then lint, typecheck and tests pass with zero errors, coverage
  thresholds hold (`src/table/home-snapshot.ts` ≥ 90 % lines), `src/table/home-snapshot.ts` imports only
  `../stats/leaks`, `./session-report` and `./table-view`, and `src/engine`, `src/bots`, `src/advice`,
  `src/stats` are not modified.
- Verification: command `npm run lint && npm run typecheck && npm test`

### SPEC-12: CI green and story documentation published
- Verifies: DoD#10, DoD#11
- Behaviour: Given the branch is pushed, When CI runs, Then every job is green. `docs/ui/home-snapshot.md`
  describes the panel (line, tiles, top leak, link), the source of each value, the latest-report rule (A-1),
  the omissions (A-3, A-5), the read on every Home show (A-7) and the follow-ups TASK-2.17 and TASK-5.9;
  `docs/ui/navigation.md` and `docs/storage/reports.md` are updated; a story doc is published with
  `backlog doc create`.
- Verification: manual CI run on branch `doit/TASK-2.16` and `backlog doc list --plain`

### SPEC-13: Not-applicable DoD items
- Verifies: DoD#3, DoD#6, DoD#9, DoD#12
- Behaviour: The golden-spot suite is unaffected (no advice change) and keeps passing in `npm test`; engine, bots
  and advice are not changed, so the 10,000-hand playtest is unaffected; no strategy content is added (leak
  titles come from the existing data file); no service worker exists yet.
- Verification: manual Judge confirms `git diff --stat main -- src/engine src/bots src/advice src/stats` is empty, the golden tests pass in `npm test`, and no service worker is registered

## 7. Edge cases
- No stored report (fresh install, only 0-hand sessions, only a paused session): no panel (SPEC-02, SPEC-08);
  the first-use message is TASK-2.17.
- Paused session newer than the last ended one: snapshot unchanged (SPEC-03).
- Several reports in any key order; equal `endedAt` (sessions ended together by End session and start): A-1 rule
  (SPEC-05).
- Invalid stored report values: skipped and logged; all invalid → no panel (SPEC-05, SPEC-07, SPEC-09).
- Store read fails (open blocked, IndexedDB error): no panel, logged, Home still works (A-7).
- Session with no leaks: `Top leak: none` (SPEC-02, SPEC-04, SPEC-06). Leaks below 8 spots: `none` (SPEC-06).
- Sit-and-go latest report: no stake, no BB/100 (SPEC-02, SPEC-06; A-3).
- Reports stored before TASK-10.4 / 10.5: tiles or leak line omitted (SPEC-02, SPEC-06; A-5).
- Negative and zero BB/100: `-5.0` / `0.0` via `signedTenths` (SPEC-03, SPEC-06).
- Just ended via Leave table, then Back to Home: Home waits for writes, then reads the new report (SPEC-04).
- Two tabs: each Home show re-reads; acceptable. Permissions / network: N/A (local IndexedDB only).

## 8. Security considerations
- Trust boundary: stored report values come from IndexedDB, which the user or another build can edit; each is
  validated by `parseSessionReport` before use, invalid ones are skipped. All values are rendered as React text
  (no HTML injection). Leak titles come from the bundled `leak-categories.json` by validated category id.
- No new dependencies, no network (SPEC-01 checks the origin), no randomness, no secrets; logs carry only the
  parse error.

## 9. Non-functional
- One `getAll` on `reports` per Home show (one small record per ended session); no measurable effect. No speed or
  scale checks are added; every new test runs in seconds in the normal suites.
- Accessibility: the panel is a labelled region with an `h2`; the link is a native button ≥ 44 px; axe zero
  serious/critical on Home with the panel (SPEC-01).

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run build && npm run preview`, then open `http://localhost:4173`, play a hand and Leave table, Back to Home (or `npm run dev`)
- New tests:
  - `tests/table/home-snapshot.test.ts` → SPEC-05, SPEC-06
  - `tests/storage/latest-report-store.test.ts` → SPEC-07
  - `tests/ui/home-snapshot.acceptance.test.tsx` → SPEC-02, SPEC-08
  - `e2e/home-snapshot.spec.ts` → SPEC-01, SPEC-03, SPEC-04, SPEC-09
- E2E seeding: load `/` once so the app creates the database, then `page.evaluate(seedStoredReports, [...])` (and
  `seedStoredSessions` for SPEC-03), then `page.reload()`. Use `openPausedClock` for the played scenario; wait for
  `menu` `data-paused` to leave `loading` and for the `Last session` region before asserting.
- Judge end-to-end scenario: fresh browser → Home shows no `Last session` panel. New game → Start game, play a
  hand, Leave table, note the report, Back to Home: the panel shows Cash · 6 players · $4/$8, Hands 1, the same
  BB/100 and Major errors /100, Top leak: none. Open session report: the same report. Close the tab, reopen the
  app: the panel and the reopened report are unchanged. Start and pause a new session (Home control): Home shows
  Resume session and the same snapshot.

## 11. Open questions
None.

## 12. Clarifications log
See `doit/TASK-2.16/qa.md`.
