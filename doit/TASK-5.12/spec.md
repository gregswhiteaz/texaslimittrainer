# Spec: TASK-5.12 — End a finished sit-and-go that was left before its report opened

Status: READY (approved 2026-12-01)
Task: TASK-5.12 · Parent/epic: TASK-5 · Requirements: REQ-003 (REQ-003.2, REQ-003.5), REQ-008 (REQ-008.6, REQ-008.13), REQ-044.7 · Dream: limit-holdem-trainer

## 1. Summary
A sit-and-go's final hand stores the user's `finishingPosition` with the hand (TASK-5.7). The session is ended
(`endedAt` plus a Session Report) 1.5 s later, or when See results is chosen (TASK-5.8). If the user presses
Home or closes the tab first, that end never happens. The session is then never reported, the Home snapshot
skips it, and its report can't be opened. This story ends such sessions on the next Home load, through the
existing one-transaction `endSession` path, before Home reads its latest report. The Last session panel then
shows the sit-and-go's Result. Ending is idempotent: a second Home load finds nothing to end and writes nothing.

## 2. Scope
- In scope:
  - New store method `endFinishedSessions()`. It ends every valid stored session that is not ended and has a
    `finishingPosition`, each at its own `updatedAt`, reusing the private `ended` transaction in
    `src/storage/hand-store.ts`.
  - `App`: Home's last-session read runs `endFinishedSessions()` before `latestReport()`. A failure is logged and
    never blocks the read.
  - `App` ending path (Leave table, the 1.5 s timed end, See results): if `endSession` rejects with
    `ConstraintError` because another tab's Home already ended the session, the stored report is shown
    instead of Home (A-3).
  - Tests: one storage acceptance file, one storage unit file and one Playwright spec (Chromium and WebKit).
  - Docs: `docs/storage/reports.md` and `docs/storage/sessions.md` describe the new end path.
- Not doing:
  - No change to the stored data format: no new field, store or index, and no DB version bump (`APP_SCHEMA`,
    `DB_VERSION` and `src/storage/migrations.ts` are unchanged). The written session and report are exactly
    what `endSession` writes today.
  - No change to `findPausedSession`, `pausedSession`, `findLatestReport`, `homeSnapshot`, `HomeScreen.tsx`,
    `sessionReport`, `withLeftFinishingPosition`, the Table, `useTableSession` or its timers (no new timer on the
    Table), or Statistics.
  - No ending of paused sessions without a `finishingPosition` (cash, or a running sit-and-go). They stay
    resumable as today.
  - No change to `endPausedSessions` (Start game's confirm). It already ends such records at their
    `updatedAt`.
  - No new user-visible text. Console messages only.
  - No change to the 1.5 s delay or to the TASK-5.8 See results flow.
  - No edits to locked tests (none need editing, see §3 "Locked tests checked").
- Scope budget: files=8, lines=700

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | "When Home next loads" means every mount of the Home screen object (app launch, Home control, Back to Home, Cancel from Game Config, and so on). The end runs in the same effect as the last-session read, after `tableWritesSettled()` and before `latestReport()`. | yes | The panel then shows the newly written report on that same load (AC#1). Pressing Home inside the 1.5 s is itself a Home load, so the user sees the Result at once. | Run it once per app launch only (a Home press would then show the Result only after a reload). |
| A-2 | A `ConstraintError` from ending one of these sessions is treated as "already ended" (by another tab, or by an overlapping Home load such as a StrictMode double effect). It is skipped: not returned in `rejected`, not logged. | yes | `ended` re-checks `endedAt` inside its own strict transaction (src/storage/hand-store.ts:207-212), so a lost race writes nothing. Treating it as done is what makes AC#2 hold under concurrency. | Return it in `rejected` and log it (noisy in the two-tab case). |
| A-3 | If `endSession` on the ending screen rejects with a `ConstraintError` and `getReport(sessionId)` then returns a report, App shows that report screen (no error logged). Otherwise the existing path applies: log `Session could not be ended`, then Home. | yes | Without this, a session ended by another tab's Home while its own tab waits out the 1.5 s (or See results) would drop the user on Home instead of the report. That is a regression this story would introduce. | Accept it: the tab goes Home, and its panel still shows the report. |
| A-4 | Sessions are ended in ascending `updatedAt`, one `ended` transaction each. A non-`ConstraintError` failure on one is returned in `rejected` and does not stop the rest. App logs each as `Session could not be ended`, and a rejection of the whole call as `Finished sessions could not be ended`. | yes | Same per-record rule as `endPausedSessions` (src/storage/hand-store.ts:520-542). The order is deterministic for tests. | Stop at the first failure. |
| A-5 | Stored session values that fail `parseSessionRecord` are skipped silently by `endFinishedSessions`. | yes | `pausedSession()` runs on the same Home load and already logs each one (src/ui/App.tsx:196-197), so logging here too would double every message. | Return them in `rejected`. |

## 3. Current system
- Stack: TypeScript strict, React 19, Vite, Vitest (+ v8 coverage) with `fake-indexeddb` for storage tests,
  Playwright (Chromium, WebKit) with axe, ESLint and Prettier (package.json:9-24). `npm test` = `vitest run --coverage`.
  Acceptance files are `*.acceptance.test.ts(x)`. Slow checks are opt-in through `TLH_SLOW_TESTS=1`
  (`test:slow`, `e2e:slow`).
- How the gap arises:
  - The final hand's `handWrite` stores the session with `finishingPosition` (TASK-5.7,
    src/table/session-record.ts:86-89).
  - `useTableSession` then waits 1.5 s and calls `onLeft`. App's `leave` → `'ending'` → `endSession` → report
    (src/ui/App.tsx:273-291, 339-343).
  - The Home control (`goHome`, src/ui/App.tsx:330-335) unmounts the Table, and its cleanup cancels the timer
    (TASK-5.7 §7). The record stays with `finishingPosition` and no `endedAt`.
  - `findPausedSession` hides it from Resume (src/table/session-record.ts:391-409), and no report exists, so
    `latestReport` never returns it (src/table/home-snapshot.ts:41-59).
- Home's reads (src/ui/App.tsx):
  - `pausedSession()` runs after `tableWritesSettled()` in an effect keyed on `onHome` (src/ui/App.tsx:188-212).
  - The last-session read runs in an effect keyed on the Home screen object: `tableWritesSettled()` →
    `latestReport()` → `setLastRead`, logging `Last session could not be read` on failure
    (src/ui/App.tsx:214-242).
  - `tableWritesSettled()` resolves after every pending table write, including the final hand's
    (src/ui/table/useTableSession.ts:131-140). So a Home press right after the result sees `finishingPosition`.
  - The `'ending'` screen renders an empty busy `main` with no Home control (src/ui/App.tsx:549-550), so Home
    can't load in the same tab while that tab is ending the session.
- Ending (src/storage/hand-store.ts):
  - `ended(db, sessionId, endedAt)` (line 186) is one strict transaction over `sessions`, `reports` and
    `hands`:
    - It rejects with `ConstraintError` if the record is already ended (lines 207-212) or the report already
      exists.
    - It deletes a 0-hand record (lines 213-216).
    - `withLeftFinishingPosition` keeps an existing position (line 236, src/table/session-record.ts:184-189).
    - It puts the record with `endedAt` and adds `sessionReport(...)`, which copies `finishingPosition`
      (src/table/session-report.ts:180-193).
  - `endPausedSessions` already ends other unended records at `new Date(record.updatedAt)` (lines 520-542).
    That is the precedent for D-1.
  - `SessionEnder` (src/table/session-report.ts:94-114) is part of `AppStore` (src/storage/hand-store.ts:397-410).
    `PausedSessionsEnd` (src/table/session-report.ts:94-100) is the result-type pattern.
- Statistics: `trendData` reads `finishingPosition` from every valid session record, ended or not
  (src/storage/hand-store.ts:375-386). Ending changes only `endedAt`, so Statistics counts are unchanged.
- Report `endedAt` is never displayed. It is used only to order reports in `findLatestReport`
  (src/table/home-snapshot.ts:35-41; grep of `endedAt` in src/ui and src/stats finds no other use).
- Panel: `homeSnapshot` gives a sit-and-go report with `finishingPosition` the tile `Result` `3rd of 6`
  (src/table/home-snapshot.ts:62-82, TASK-5.9). The panel is the region "Last session" with
  `[data-tile=…] dt/dd` (e2e/home-snapshot-finish.spec.ts:59-61, 77-88).
- Existing code to reuse (path → what to reuse instead of writing new):
  - `src/storage/hand-store.ts` `ended` → the whole end transaction; do not write a second one.
  - `src/storage/hand-store.ts` `endPausedSessions` loop (lines 520-542) → the parse/skip/`ended`-per-record pattern.
  - `src/table/session-record.ts` `parseSessionRecord`, `isEnded` → the filter.
  - `tests/support/table-scenarios.ts:596` `sitAndGoFinished([0, 0, 0, 4210, 0, 4790])` + `handWrite` → a
    stored finished sit-and-go (3rd of 6), as `tests/storage/sit-and-go-leave.acceptance.test.ts:37-47` stores
    one.
  - `tests/support/stat-records.ts` `cloneSitAndGo`, `sitAndGoPool`, `cloneRecords`, `cashPool` → seeded
    finished, unended sit-and-go records with hand records (e2e and storage tests).
  - `e2e/sit-and-go-finish.spec.ts:15-73` → copy the seed (`seededSession(6, { 4: 4000, 5: 20, 6: 4980 }, 6)`,
    words `[1, 1, 2, 3]`, `HAND = 30`), `resumeToResult` and `fakeSlice`. The spec is locked and not exported,
    so copy rather than import.
  - `e2e/home-snapshot-finish.spec.ts:56-88` → copy `panel`, `openReport`, `panelView`.
  - `e2e/support/hand-records.ts` → `seedStoredSessions`, `seedStoredRecords`, `seedStoredReports`,
    `storedSessions`, `storedReports`, `storedRecords`, `playToResult`, `handOver`.
    `e2e/support/paused-clock.ts` → `axeWithPausedClock`. `e2e/support/table-harness-bundle.ts` →
    `stubReplayWords`.
- Locked tests checked. I aggregated `locked_tests` from every `doit/*/state.json` (470 files). Then I grepped
  them for `finishingPosition`, `latestReport`, `pausedSession`, `endPausedSessions`, `openHandStore(` and
  `Last session`, and opened each candidate. Each one stays true, so **no locked test needs editing**:
  - `e2e/home-snapshot.spec.ts` (TASK-2.16): it seeds reports plus one paused cash record
    (lines 217-235). The cash record has no `finishingPosition`, so it is not ended, Resume still shows and the
    panel stays OLDER.
  - `e2e/home-first-use.spec.ts` (TASK-2.17): it seeds a paused cash record and no reports (lines 108-126), and
    its played part is a default cash game. Nothing is ended, and the first-use message still shows.
  - `tests/ui/home-snapshot.acceptance.test.tsx`, `tests/ui/home-first-use.acceptance.test.tsx`,
    `tests/ui/home-snapshot-finish.acceptance.test.tsx` (TASK-2.16, 2.17, 5.9): static `HomeScreen` renders.
    There is no App or store change in their path.
  - `e2e/home-snapshot-finish.spec.ts` (TASK-5.9) and `e2e/report-finish.spec.ts` (TASK-10.12): they seed
    reports only. No session records.
  - `e2e/sit-and-go-finish.spec.ts` (TASK-5.7): the report opens through the timer before any Home load, and
    its store checks (1 report, `endedAt` string) run before "Back to Home". On that Home the session is
    already ended, so nothing more is written.
  - `e2e/sit-and-go-see-results.spec.ts` (TASK-5.8): it asserts `endedAt` undefined while still on the Table
    (line 98). No Home loads in that page until after See results has ended the session.
  - `e2e/sit-and-go-leave.spec.ts`, `tests/storage/sit-and-go-leave.acceptance.test.ts` (TASK-5.11): ended
    through Leave table or `endSession` directly.
  - `tests/storage/end-paused.acceptance.test.ts` (TASK-2.7), `tests/storage/end-recheck.acceptance.test.ts`
    (TASK-2.21, 2.23), `tests/storage/session-end*.acceptance.test.ts` (TASK-10.1, 10.4, 10.7),
    `tests/storage/resume.acceptance.test.ts` (TASK-2.6), `tests/storage/session-records.acceptance.test.ts`
    (TASK-3.10): they call store methods directly. The new method is never invoked, and existing methods are
    unchanged.
  - `tests/storage/schema-migration.acceptance.test.ts`, `tests/storage/migration-failure.acceptance.test.ts`,
    `tests/ui/launch.acceptance.test.ts`, `tests/storage/upgrade-blocked.test.ts` (TASK-13.6, 13.7, 12.12) and
    the e2e `schema-migration.spec.ts` / `migration-failure.spec.ts`: no schema or DB version change. Their
    seeds are cash hand records with no sit-and-go session.
  - Statistics (`tests/stats/sit-and-go-results.acceptance.test.tsx`,
    `tests/storage/sit-and-go-results-3000.acceptance.test.ts`, TASK-11.9; `tests/storage/trend-summary*.ts`,
    `tests/support/statistics-speed.test.ts`, TASK-11.12; `e2e/statistics-sit-and-go.spec.ts`, TASK-11.9):
    `trendData` is unchanged, and the e2e seeds only ended sessions.
  - `e2e/statistics-speed.spec.ts` (TASK-11.12, slow, opt-in). Its last seeded session (s = 399) is an unended
    sit-and-go with `finishingPosition`, so the first Home load now ends it: one end transaction over its
    250 hands. The Statistics data is identical, because `trendData` ignores `endedAt`. The first Statistics
    open after the reload is the unsampled warm-up. No edit is needed, but SPEC-09 re-runs it once.
  - `e2e/home-control.spec.ts` (TASK-2.14), `e2e/new-game-confirm.spec.ts` (TASK-2.7) and
    `e2e/end-session-hardening.spec.ts` (TASK-2.21, 2.23) are cash only. `e2e/session-end-retry.spec.ts`
    (unlocked) expects `Session could not be ended` after a write fault, which is not a `ConstraintError`, so
    A-3 does not apply to it.
  - Screen registries, DB version and store-list tests: no new screen, store or version.
  - If the build still finds a locked test that contradicts a SPEC item, the owner is the task named above.
    The unlock goes through `doit.py unlock` with a Q-n.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | Such a session is ended automatically on Home load, at its own `updatedAt` (the time its final hand was written), through the existing `ended` transaction. This writes `endedAt` to real stored records, including any left over from before this build, and adds a report in today's format. No format change and no DB version bump. | (a) `endedAt` = now: a left-over record from weeks ago would jump ahead of later sessions in the Last session panel. (b) Only end records written after this build: needs a marker field, which is a format change. (c) Leave as is. | `updatedAt` is when the sit-and-go really finished, and `endPausedSessions` already uses it. For the in-scope case (Home pressed inside the 1.5 s), that session is the latest, so the panel shows it (AC#1). | yes | user (Q-1, auto-accepted 2026-12-01) |
| D-2 | A new `SessionEnder.endFinishedSessions()` store method, called by App. `latestReport()` and `pausedSession()` stay pure reads. | End inside `latestReport()` or `findPausedSession`. | It keeps read paths read-only (the TASK-5.7 A-3 concern), and it can be tested on its own with `fake-indexeddb`. | no | n/a |
| D-4 | `endFinishedSessions` only ends records with `handsPlayed >= 1`, so it never takes `ended`'s 0-hand delete path and never removes stored data. | Rely on the app never writing such a record. | The parser accepts `handsPlayed: 0` with a position (src/table/session-record.ts:268, 277-280). A guard costs one condition, and it keeps Q-1's "adds only, deletes nothing" true for tampered data too. | no | n/a |
| D-3 | The call is chained into the last-session effect (`tableWritesSettled` → `endFinishedSessions` → `latestReport`), not into the paused-session effect. | A separate effect. Chaining into `pausedSession`. | The panel must read reports after the end commits. The Resume read is unaffected, because finished records are never resumable. | no | n/a |

## 5. Design

### Files to create / modify
- `src/table/session-report.ts` — modify: add `FinishedSessionsEnd` and `SessionEnder.endFinishedSessions` (doc comments).
- `src/storage/hand-store.ts` — modify: implement `endFinishedSessions` with `ended`.
- `src/ui/App.tsx` — modify: Home's last-session effect calls it first; the ending effect's `ConstraintError` fallback (A-3).
- `tests/storage/end-finished.acceptance.test.ts` — create: SPEC-03.
- `tests/storage/end-finished.test.ts` — create: SPEC-04, SPEC-05.
- `e2e/sit-and-go-left-finish.spec.ts` — create: SPEC-01, SPEC-02, SPEC-06, SPEC-07.
- `docs/storage/reports.md` — modify: the new "Ending a finished sit-and-go on Home" bullet, A-3, and the tests list.
- `docs/storage/sessions.md` — modify: the `endedAt` row ("written by `endSession`, `endPausedSessions` and `endFinishedSessions`"), and the `finishingPosition` row / Resume section now say such a record is ended on the next Home load.

### Components, interfaces and data
- `src/table/session-report.ts`:
  ```ts
  /** The result of SessionEnder.endFinishedSessions. */
  export interface FinishedSessionsEnd {
    /** One report per session ended by this call, ascending updatedAt. */
    readonly reports: readonly SessionReport[];
    /** One error per session that could not be ended (left unchanged); already-ended ones are not errors. */
    readonly rejected: readonly Error[];
  }
  // in SessionEnder:
  /** Ends every valid stored session that is not ended and has a finishingPosition (a sit-and-go whose final
   *  hand was written but whose end never ran, TASK-5.12), each at its own updatedAt, as endSession, one
   *  transaction each, in ascending updatedAt. Invalid values are skipped. A ConstraintError (already ended
   *  meanwhile) is skipped; any other failure is returned in `rejected` and the rest still run. */
  endFinishedSessions(): Promise<FinishedSessionsEnd>;
  ```
- `src/storage/hand-store.ts` `endFinishedSessions()`:
  1. One read-only `getAll` on `sessions`.
  2. `parseSessionRecord` each value and skip any that fail. Keep
     `!isEnded(r) && r.finishingPosition !== undefined && r.handsPlayed >= 1` (D-4: never the 0-hand delete).
  3. Sort the kept records by `Date.parse(updatedAt)` ascending, then `sessionId`.
  4. For each, `await ended(await database(), r.sessionId, new Date(r.updatedAt))`.
     - A non-null result is pushed to `reports`.
     - A `DOMException` named `ConstraintError` is skipped.
     - Any other error is pushed (as an `Error`) to `rejected`.
  5. Resolve `{ reports, rejected }`. It rejects only if the database or the `getAll` fails.
  - Invariants:
    - It writes nothing for cash records, paused sit-and-gos without a position, ended records or invalid values.
    - A second call after a successful one resolves `{ reports: [], rejected: [] }` and writes nothing.
    - The written session equals the stored value plus `endedAt` (= `updatedAt`). The report equals
      `sessionReport(record, new Date(record.updatedAt), storedHands)`.
- `src/ui/App.tsx`, last-session effect (src/ui/App.tsx:219-240):
  ```ts
  tableWritesSettled()
    .then(() => sharedHandStore().endFinishedSessions().then(
      ({ rejected }) => { for (const error of rejected) console.error('Session could not be ended', error); },
      (error: unknown) => console.error('Finished sessions could not be ended', error),
    ))
    .then(() => sharedHandStore().latestReport())
    .then(/* unchanged */);
  ```
  The logging runs even if the effect was cancelled. Only the `setLastRead` calls check `cancelled`.
- `src/ui/App.tsx`, ending effect (src/ui/App.tsx:277-291), rejection handler:
  - If `error instanceof DOMException && error.name === 'ConstraintError'`, then `getReport(ending.sessionId)`:
    - a report → `setScreen({ name: 'report', report })`, with no log;
    - null, or `getReport` fails → `console.error('Session could not be ended', error)`, then Home.
  - Any other error → unchanged (log, then Home).

### Rules and algorithms
- Example (AC#1): a 6-player sit-and-go. Hand 30 is written at `updatedAt = U` with `finishingPosition: 3`, and
  Home is pressed at U + 0.4 s.
  - The Home load ends it: session `endedAt = U`, and a report with `handsPlayed: 30`, `finishingPosition: 3`,
    `endedAt: U`.
  - The panel shows `Sit-and-go · 6 players`, `Hands 30`, `Result 3rd of 6`.
- Example (D-1 ordering): a left-over finished sit-and-go updated 2026-11-20T10:00Z, and a cash report ended
  2026-11-21T10:00Z.
  - After the end, the sit-and-go report's `endedAt` is 2026-11-20T10:00Z, so `latestReport` is still the cash
    one.
  - The sit-and-go report exists and opens through `getReport`.
- Example (AC#2): the next Home load finds no unended record with a position, so it writes nothing and returns
  `{ reports: [], rejected: [] }`.
- Two tabs (A-2, A-3): tab A shows the final result (timer pending, or See results held). Tab B loads Home and
  ends the session at U.
  - A's end then runs `endSession` → `ConstraintError` → `getReport` → A shows the same report.
  - Exactly one report exists, with `endedAt` U.
  - If A's end commits first, B's `ended` gets `ConstraintError` → skipped, and B's panel shows A's report.

### Error handling and configuration
- `endFinishedSessions` per-record failures go to `rejected` (A-4). App logs them as `Session could not be ended`.
  A rejection of the whole call is logged as `Finished sessions could not be ended`. Either way `latestReport()`
  still runs, and Home renders as today.
- No configuration. No new user-visible text.

## 6. Behaviour specification

### SPEC-01: Pressing Home inside the 1.5 s ends the sit-and-go and Home shows its Result
- Verifies: AC#1
- Behaviour: Given the TASK-5.7 seed: a resumable 6-player sit-and-go before hand 30. Seats 4/5/6 have 4,000 / 20 /
    4,980, the button is on 6 and words are `[1, 1, 2, 3]`. The clock is installed and paused. The user resumes
    and plays to "Hand over" (the user busts, 3rd of 6).
  - When the Table's `Home` button (exact name) is clicked with no further clock time run, Then:
    - the "Last session" region shows the line `Sit-and-go · 6 players`;
    - `[data-tile="hands"] dd` is `30` and `[data-tile="finish"]` shows `Result` / `3rd of 6`;
    - no `Resume session` button is shown;
    - IndexedDB holds exactly 1 report, with `finishingPosition: 3`, `handsPlayed: 30` and `players: 6`;
    - the single session has `finishingPosition: 3` and a string `endedAt` equal to its `updatedAt`;
    - the stored hand records are exactly `[30]`;
    - poll the stores until the report exists, because the end runs after Home renders its menu.
  - After `page.clock.runFor(3000)`, still on Home:
    - no "Session report" heading appears;
    - there is still exactly 1 report;
    - no console error contains `could not be ended`.
  - Clicking `Open session report` shows the "Session report" heading with `.report-kpi dd` = `['3rd of 6']`.
  - `axeWithPausedClock` reports 0 serious or critical violations on Home, and every request URL is same-origin.
  - This runs in Chromium and WebKit.
- Verification: acceptance `e2e/sit-and-go-left-finish.spec.ts::pressing Home before the report opens ends the sit-and-go and the home snapshot shows 3rd of 6`

### SPEC-02: A later Home load does not end it again
- Verifies: AC#2
- Behaviour: Given the SPEC-01 flow finished on Home with the session ended, record the stored session and report.
  - When the page is reloaded (Home loads again), and then Statistics and its `← Home` button are used (a third
    Home load), Then after each load:
    - the stored sessions and reports deep-equal the recorded ones: 1 report, same `endedAt`;
    - the panel still shows `Result` / `3rd of 6`;
    - no `Resume session` is shown;
    - no console error contains `could not be ended`.
- Verification: acceptance `e2e/sit-and-go-left-finish.spec.ts::home loads after the end write no second report and do not end the session again`

### SPEC-03: endFinishedSessions ends only finished, unended sit-and-gos, once
- Verifies: AC#1, AC#2
- Behaviour: Given a `fake-indexeddb` store with:
    - (a) a 6-player sit-and-go: start record put, then `handWrite(sitAndGoFinished([0, 0, 0, 4210, 0, 4790]), META)`
      added (unended, `finishingPosition` 3);
    - (b) a paused cash session with 2 hands (`sessionRecord` of `seatSession()` at hand 3);
    - (c) a running sit-and-go with no `finishingPosition` (`sitAndGoFinished([0, 1979, 1500, 1500, 1500, 2521])`
      written the same way);
    - (d) an ended sit-and-go with `finishingPosition` 2 and its report already stored (ended via `endSession`).
  - When `endFinishedSessions()` runs, Then:
    - it resolves `reports` of length 1 for (a), with `finishingPosition: 3`, `players: 6`, `cash: null` and
      `endedAt` = (a)'s `updatedAt`, and `rejected: []`;
    - `reportView(report).tiles` equals `[{ key: 'finish', label: 'Result', value: '3rd of 6' }]`;
    - `getSession(a)` equals the stored (a) plus `endedAt: (a).updatedAt` (all other fields unchanged);
    - `getReport(a)` equals the returned report;
    - (b), (c) and (d) `getSession` values are unchanged;
    - `pausedSession().session` is (b) or (c), by the existing latest rule, and never (a);
    - `latestReport().report.sessionId` is (a) when (d) ended earlier than (a)'s `updatedAt`;
    - `trendData().finishes.get(a)` is 3 both before and after, and `sessionStarts.size` is unchanged.
  - When `endFinishedSessions()` runs a second time, Then:
    - it resolves `{ reports: [], rejected: [] }`;
    - every session and report value read back (all four `getSession`, `getReport` for (a) and (d), and a raw
      `getAll` of `reports` giving exactly 2 values) deep-equals its value after the first call.
- Verification: acceptance `tests/storage/end-finished.acceptance.test.ts::ending finished sit-and-gos writes one report each and a second call writes nothing`

### SPEC-04: Concurrent ends of the same session write exactly one report
- Verifies: AC#2
- Behaviour: Given the SPEC-03 store with only (a), When
    `Promise.allSettled([store.endFinishedSessions(), store.endFinishedSessions()])` runs, Then:
    - both fulfil with `rejected: []`;
    - their `reports` lengths sum to 1;
    - the raw `reports` store holds exactly 1 value.
  - Given a fresh copy of that store, When `Promise.allSettled([store.endFinishedSessions(), store.endSession(a, NOW)])`
    runs, Then:
    - `endFinishedSessions` fulfils with `rejected: []`;
    - exactly one report for (a) is stored;
    - `getSession(a).endedAt` is either (a)'s `updatedAt` or `NOW`, matching that report's `endedAt`;
    - if `endSession` rejected, its error is a `DOMException` named `ConstraintError`.
- Verification: unit `tests/storage/end-finished.test.ts::concurrent ends of a finished sit-and-go store exactly one report`

### SPEC-05: Ending at updatedAt keeps a later session as the Last session; invalid and 0-hand values are untouched
- Verifies: AC#1
- Behaviour: Given a store holding a cash report seeded as ended 2026-11-21T10:00:00.000Z, and a finished, unended
    sit-and-go (`cloneSitAndGo(sitAndGoPool(3), { hands: 3, ended: false, startedAt: 2026-11-20T09:00Z, … }, 4)`,
    hand records stored) whose `updatedAt` is 2026-11-20T09:00:03.000Z.
  - When `endFinishedSessions()` runs, Then:
    - the sit-and-go's report has `endedAt` 2026-11-20T09:00:03.000Z, `handsPlayed: 3` and `finishingPosition: 4`;
    - `latestReport().report` is the cash report.
  - Given a further stored value that fails `parseSessionRecord` (a sit-and-go with `finishingPosition: 0`),
    Then the call still resolves with `rejected: []`, and that raw value is unchanged.
  - Given a further valid, unended sit-and-go record with `handsPlayed: 0` and `finishingPosition: 2` (a
    `sessionRecord(seatSession({ gameType: 'sit-and-go' }), meta)` start record plus `finishingPosition: 2`),
    Then after the call `getSession` of it still deep-equals it: not deleted, no `endedAt`, and no report for
    its id (`getReport` is null).
  - Given the sit-and-go alone, then `latestReport().report.sessionId` is the sit-and-go's.
- Verification: unit `tests/storage/end-finished.test.ts::a left-over finished sit-and-go is ended at its last hand and invalid or 0-hand records are untouched`

### SPEC-06: A finished sit-and-go left by closing the tab is ended on the next launch
- Verifies: AC#1, AC#2
- Behaviour: Given the database seeded (after one load) with:
    - a cash report (TASK-5.9 `OLDER` shape, ended 2026-11-20T10:00:00.000Z);
    - the `cloneSitAndGo` sit-and-go of SPEC-05, re-dated to start 2026-11-22T09:00Z (unended,
      `finishingPosition: 4`, 3 hand records).
  - When the page is reloaded (a closed tab reopened), Then:
    - the "Last session" region shows `Sit-and-go · 6 players`, `Hands 3` and `Result 4th of 6`;
    - `Open session report` shows `.report-kpi dd` = `['4th of 6']`;
    - after "Back to Home" and one more reload, `storedReports` has exactly 2 values, and the session's `endedAt`
      equals its `updatedAt` and has not changed.
  - axe reports no serious or critical violations on Home. Chromium and WebKit.
- Verification: acceptance `e2e/sit-and-go-left-finish.spec.ts::a finished sit-and-go left by closing the tab is ended on the next launch`

### SPEC-07: Another tab's Home ends the session first; this tab still opens the report
- Verifies: AC#2
- Behaviour: Given page A at the SPEC-01 "Hand over" state (clock paused, timer pending). When a second page B in the
    same context goes to `/` (Home), Then B's "Last session" region shows `Result` / `3rd of 6`, and
    `storedReports` has 1 value.
  - When A's clock then runs 1,500 ms (A's timed end fires), Then:
    - A shows the "Session report" heading with `.report-kpi dd` = `['3rd of 6']`;
    - `storedReports` still has exactly 1 value;
    - the session's `endedAt` equals its `updatedAt` (B's end, not overwritten);
    - no console error on A contains `could not be ended`.
- Verification: acceptance `e2e/sit-and-go-left-finish.spec.ts::when another tab's home ends the finished sit-and-go first this tab still opens its one report`

### SPEC-08: Lint, typecheck, tests and coverage
- Verifies: AC#1, AC#2
- Behaviour: `npm run lint`, `npm run typecheck` and `npm test` exit 0, and the coverage thresholds hold. No file
  under `src/engine`, `src/bots`, `src/advice` or `src/stats` changes or imports UI code.
- Verification: command `npm run lint && npm run typecheck && npm test`

### SPEC-09: All Playwright tests, and the statistics speed check once, still pass
- Verifies: AC#1, AC#2
- Behaviour: Given the finished build, Then:
  - every Playwright test passes in Chromium and WebKit, including the locked TASK-2.16, 2.17, 5.7, 5.8, 5.9,
    5.11 and 10.12 specs listed in §3;
  - the opt-in statistics speed check passes once, because its seed now has one session that Home ends.
- Verification: command `npx playwright test && TLH_SLOW_TESTS=1 npx playwright test e2e/statistics-speed.spec.ts`

## 7. Edge cases
- Home pressed inside the 1.5 s: SPEC-01. Tab closed inside it: SPEC-06.
- Review panel open at the end (See results held, TASK-5.8), then Home: the same stored state as SPEC-01, ended
  by the same code. No separate item.
- Repeat Home loads, StrictMode double effects, overlapping calls: SPEC-02, SPEC-04 (A-2).
- Same session still live in another tab (its timer pending or See results held): SPEC-07 (A-3). A session
  still mid-hand in another tab has no `finishingPosition`, so it is never touched (SPEC-03 (c)).
- Same tab still finishing it: impossible. While the `'ending'` screen runs, Home is not mounted
  (src/ui/App.tsx:549-550). A Home press waits for the final write through `tableWritesSettled()`.
- Left-over records from before this build, older than later sessions: SPEC-05 (D-1 ordering).
- Cash, running sit-and-go, already-ended and invalid records: SPEC-03, SPEC-05.
- 0-hand record with a position: the app never writes one. `sessionRecord` writes `finishingPosition` only when
  `sitAndGoOver(table)` holds after a done hand (src/table/session-record.ts:154-178), so `handsPlayed` is
  at least 1. `withLeftFinishingPosition` runs only inside `ended`, after its 0-hand check. But
  `parseSessionRecord` does not forbid it (src/table/session-record.ts:268, 277-280), and `ended` deletes any
  0-hand record (src/storage/hand-store.ts:213-216). So `endFinishedSessions` filters on `handsPlayed >= 1`
  (D-4) and never deletes. A hand-edited 0-hand record with a position is left untouched: SPEC-05.
- Report already stored but session unended (only by hand-editing the store): `ended` rejects with
  `ConstraintError` → skipped (A-2). The panel still shows that report. N/A as a separate item.
- IndexedDB failure during the end: logged, and Home still reads the latest report (§5 Error handling). No
  practical fault injection exists for this transaction (`e2e/support/write-faults.ts` only targets hand
  writes), so it is checked by review.
- Statistics counts: unchanged (SPEC-03 `trendData`).

## 8. Security considerations
- Trust boundary: stored session values are untrusted. Only values that pass `parseSessionRecord`
  (`finishingPosition` whole, 1..players, sit-and-go only) are ended. The report is built by the existing
  `sessionReport`, and stored hand records are parsed as today.
- No new dependency, network request (SPEC-01 checks same-origin), secret or randomness. Console logs carry
  only error objects, as today. authn/authz and injection: N/A (local single-user app).

## 9. Non-functional
- Home load: one extra read-only `getAll` on `sessions` per Home load, plus one end transaction per finished,
  unended record (normally 0, and 1 just after a Home press). No timer and no change on the Table. No new
  speed test: the existing opt-in `e2e/statistics-speed.spec.ts` runs once (SPEC-09).
- No test is added to the every-push run with more than a handful of hands (`sitAndGoPool(3)`).
- Accessibility: no new UI. axe on Home with the new report shown (SPEC-01, SPEC-06).

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command:
  1. Start `npm run dev`. Choose New game → Sit-and-go → 2 players and play aggressively until the sit-and-go
     ends.
  2. Within 1.5 s of the final result, press the Table's Home button. The Last session panel shows the Result.
  3. Alternatively, run `npx playwright test e2e/sit-and-go-left-finish.spec.ts`.
- New tests:
  - `tests/storage/end-finished.acceptance.test.ts` → SPEC-03
  - `tests/storage/end-finished.test.ts` → SPEC-04, SPEC-05 (including the D-4 0-hand guard)
  - `e2e/sit-and-go-left-finish.spec.ts` → SPEC-01, SPEC-02, SPEC-06, SPEC-07
- Judge end-to-end scenario:
  1. Run `npx playwright test e2e/sit-and-go-left-finish.spec.ts e2e/sit-and-go-finish.spec.ts e2e/sit-and-go-see-results.spec.ts e2e/home-snapshot-finish.spec.ts e2e/home-snapshot.spec.ts e2e/home-first-use.spec.ts`
     (Chromium and WebKit).
  2. In `npm run dev`, start a 2-player Sit-and-go, Rapid, and play until it ends. As soon as the result shows,
     press Home. The panel shows `Sit-and-go · 2 players` and `Result 1st of 2` or `2nd of 2`, with no Resume.
  3. Open session report: it shows the same Result. Back to Home, then reload. There is still one report for it
     (DevTools → IndexedDB `tlh-trainer` → `reports`).
  4. Start a cash game, play one hand and press Home: Resume is offered, and the cash session is not ended.

## 11. Open questions
- None. Q-1 (may Home end a finished, unended sit-and-go, and at what time) was auto-accepted as recommended: end it at its `updatedAt` (D-1). See `doit/TASK-5.12/qa.md`.

## 12. Clarifications log
See `doit/TASK-5.12/qa.md`.
