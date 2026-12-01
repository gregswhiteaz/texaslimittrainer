# Spec: TASK-13.6 — Migrate my stored data in order when a new version changes the schema

Status: DRAFT
Task: TASK-13.6 · Parent/epic: TASK-13 · Requirements: REQ-054 (REQ-054.1, REQ-054.2) · Dream: limit-holdem-trainer

## 1. Summary
The IndexedDB upgrade (today a hard-coded `oldVersion < N` ladder in `onupgradeneeded`) becomes an ordered list of
registered migration steps. Each step upgrades exactly one version (N → N+1). All the steps that are due run one
after another, inside the single versionchange transaction, so a failure rolls everything back. `openHandStore`
accepts a schema (version + steps), which lets tests build a "test build" at fixture versions 1→2→3. The app's own
schema becomes version 6. Its one new step (5 → 6) makes hand records stored before TASK-3.12 (no `decisions`)
readable again by marking them unreviewable (AC#6, approach pending Q-1). The launch splash now stays up until the
database open, and so every due migration, has finished. Only then does Home show.

## 2. Scope
- In scope:
  - `src/storage/migrations.ts` (new): `MigrationStep`, `Schema`, `checkSchema`, `runMigrations`, the cursor helper
    `rewriteRecords`, `SCHEMA_STORES` / `schemaVersions(db)`, and `APP_SCHEMA` (steps 0→1 … 5→6).
  - `src/storage/hand-store.ts`: `opened()` runs `runMigrations` instead of the inline ladder.
    `DB_VERSION = APP_SCHEMA.version` (6). `openHandStore(factory, name, openTimeoutMs, schema = APP_SCHEMA)`.
    There are two new store methods: `ready()` and `schemaVersions()`.
  - `src/table/hand-record.ts`: the optional `unreviewable: true` marker, its `parseHandRecord` rule and
    `legacyHandRecord(value)`. These apply if Q-1 is answered with option A.
  - `src/ui/splash/launch.ts` (new) `launchReady(...)`. `src/ui/AppRoot.tsx#load` awaits it in place of
    `loadStrategy()`.
  - Version 5 → 6 edits in the tests and e2e helpers that pin the version (§5, Q-4).
  - Tests: one Vitest acceptance file for storage, one Vitest acceptance file for launch, unit tests, and one
    Playwright spec (Chromium and WebKit).
  - Docs: `docs/storage/migrations.md` (new) and `docs/storage/hand-records.md`.
- Not doing:
  - What the user sees when a migration fails: the error screen naming the step, no Home, and the retry by a later
    build. That is TASK-13.7. In this story a failing step aborts the upgrade (data and version unchanged), the
    open rejects as it does today, and launch carries on to Home (A-3).
  - Storing the last-run app version or showing "Updated to version x". That is TASK-13.8.
  - Service-worker or update work (TASK-13.8 / E13-S07).
  - Rebuilding real advice and grades for legacy hands (Q-1 option B).
  - Migrating any session, report, settings or meta record. None of these has a known legacy shape.
  - Any new object store, any new record in `meta`, any change to the trend-summary format
    (`TREND_SUMMARY_VERSION` stays 1).
  - Downgrade support. An older build that meets a version-6 database gets `VersionError` (existing behaviour,
    `tests/storage/hand-store.test.ts:71-73`).
  - Any test hook in `src/` or `dist/`.
- Scope budget: files=26, lines=1150

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | Steps chain through a `done` callback, not Promises. The runner starts step k+1 only from step k's `done()`, inside a request callback of the versionchange transaction. | yes | IndexedDB auto-commits a transaction that has no pending request at the end of a task. Promise continuations across requests are not reliably "inside" the transaction in every engine. Callbacks are always inside it. The codebase already uses only request callbacks (`hand-store.ts:167-247`). | Promise-returning steps |
| A-2 | The runner calls `transaction.abort()` when a step throws synchronously, or when a `rewriteRecords` change function throws. A failed request inside a step aborts the transaction by default. Either way the open rejects with the request's error (`hand-store.ts:137-141`), and every store call then rejects with it, as any open failure does today. | yes | The task Note: "run all steps inside it so a failure rolls everything back". The error UX belongs to TASK-13.7. | Swallow and continue (would lose atomicity) |
| A-3 | `launchReady` waits for the storage open to settle. A storage rejection is logged with `console.error('Stored data could not be opened', error)` and does not keep the splash up: Home opens, and store calls fail as they do today. A strategy rejection still shows the failed splash (`AppRoot.tsx:72-79`). | yes | AC#5 requires waiting. It does not define failure. TASK-13.7 replaces this with its own error screen. Holding the splash with the strategy error text would show the wrong message. | Show the failed splash on a storage error |
| A-4 | `done()` called more than once by a step is ignored after the first call. A step that never calls `done` and has no pending request lets the transaction commit early. The runner then has not finished, so the open's `success` fires anyway, and the later steps never run. To guard against this, after the transaction completes the runner checks that the last step finished, and if not, the open rejects with `Error('Migration did not finish: step <from>→<from+1>')`. | yes | AC#2 needs "each runs exactly once". Committing silently with steps skipped would leave the version bumped and the data half-migrated, so the open must reject. | Trust steps |
| A-5 | `checkSchema` throws `RangeError('Invalid schema: steps')` unless the steps' `from` values are exactly 0, 1, …, version−1 in that order. `openHandStore` calls it once, synchronously. | yes | A gap or duplicate is a programming error. Finding it at construction keeps the runner simple. | Sort or dedupe silently |
| A-6 | e2e helpers that open `tlh-trainer` with an explicit version 5 change the literal to 6 (Q-4). The `oldVersion < N` store ladders in `e2e/support/hand-records.ts` stay as they are (version 6 adds no store). | yes | These helpers often run after the app has opened the database at 6, so opening at 5 would fail with `VersionError`. | Drop the version argument (not possible for helpers that may create the database) |
| A-7 | The fixture "test build" in Vitest is `openHandStore(factory, name, OPEN_TIMEOUT_MS, TEST_SCHEMA)`, where TEST_SCHEMA is defined in the test file. "The app is launched" is `launchReady` (AC#5) or the first store call (AC#2–#4). | yes | The production bundle cannot carry fixture versions without a test hook in `src/`. | A separate Vite test build |

## 3. Current system
- Database: `src/storage/hand-store.ts:51-54` sets `DB_NAME='tlh-trainer'` and `DB_VERSION=5`. Its comment says
  "The only version marker until REQ-054 adds per-store schema versions". The upgrade is an inline ladder in
  `opened()` at `hand-store.ts:107-124`: `<1` hands, `<2` sessions, `<3` reports, `<4` settings plus the default
  record, `<5` meta. `opened()` handles the blocked and timeout cases (`hand-store.ts:88-143`). `onversionchange`
  closes old connections (`:134`). The open is lazy, on the first store call (`openHandStore` at
  `hand-store.ts:399-434`). The store type is an intersection (`:378-389`), and `sharedHandStore()` is at `:579`.
- Logical stores and where they live: settings is in `settings/'settings'` (`:58-60`). Last configuration, the UI
  preference (action-log collapse) and app meta (persistent-storage flag) are all in `meta` under out-of-line keys
  (`:62-68`). Trend-summary chunks are in `meta` under array keys, with no version bump (TASK-11.12,
  `hand-store.ts:249-311`, `src/stats/trend-summary.ts:9-11`). Sessions, including the paused session, are in
  `sessions`, hand records in `hands` and reports in `reports`.
- `parseHandRecord` (`src/table/hand-record.ts:464-517`) requires `decisions` (since TASK-3.12). `checkDecisions`
  (`:438-457`) cross-checks the decisions against the user's non-blind actions. A record without `decisions` is
  rejected (`Invalid hand record: decisions`), so it is skipped from stats (`hand-store.ts:347-354`) and reports
  (`:205-207`). doc-113 Q-4 says these records are "rejected on read until migrated" and that migration belongs to
  REQ-054. The git history of `hand-record.ts` shows `decisions` (07d54351) is the only required field added since
  TASK-3.9 created the format. `forcedFold` (46713a2d) is optional.
- Consumers of `decisions`: `trendHand` counts unhinted majors (`src/stats/trends.ts:175-197`). An empty list gives
  0. `handCategoryDecisions` (`src/stats/leaks.ts:239`) and `sessionReport` accept `[]`.
- Launch: `AppRoot#load` (`src/ui/AppRoot.tsx:67-81`) awaits only `loadStrategy()`
  (`src/ui/splash/strategy-load.ts:8-29`), then renders `App` (Home). `App` reads the store lazily
  (`src/ui/App.tsx:106-243`). `main.tsx:24` starts `requestPersistenceOnce(sharedHandStore(), …)` without
  awaiting it.
- Tests: `npm test` runs Vitest with coverage (`vite.config.ts:10-23`, environment `node`). Storage tests use
  `fake-indexeddb` 6.2.8 (`package.json`). Every API this spec names exists there: `IDBFactory.open(name, version)`,
  `upgradeneeded` `event.oldVersion`/`newVersion`, `request.transaction` (the versionchange transaction,
  `node_modules/fake-indexeddb/build/esm/FDBFactory.js:165-176`), `IDBObjectStore.openCursor`,
  `IDBCursorWithValue.update`/`continue` (`FDBCursor.js:280,366`), `IDBTransaction.abort()`, rollback of the
  version on abort (`FDBFactory.js:177-179`), and abort on an exception thrown in a request callback
  (`FDBTransaction.js:206-226`). `IDBDatabase.version` and `objectStoreNames` are also there. Playwright runs
  `chromium` and `webkit` against `npm run build && npm run preview` (`playwright.config.ts`).
- Existing code to reuse:
  - `tests/support/stat-records.ts:81` `statRecords(sessions, gradeFor)` and `:119` `mixedGrades` → the
    1,000-hand, 5-session fixture with real decisions and mixed grades.
  - `src/table/session-report.ts:159` `sessionReport(session, endedAt, hands)` → the 4 fixture reports.
  - `src/stats/trends.ts` `trendHand`, `orderHands`, `majorErrorPoints`, `bb100Value`; `src/stats/style-stats.ts`
    `styleCounts`, `styleStats` → the recomputed statistics for AC#3.
  - `e2e/support/hand-records.ts` `seedStoredRecords`, `readStore` → e2e seeding and reading. A v5 seed made
    before the app loads exercises the real 5 → 6 upgrade.
  - The `opened()` blocked and timeout handling → kept unchanged. Only the body of `onupgradeneeded` changes.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | One database-wide schema version, the IndexedDB `db.version`, is the recorded schema version of every logical store. `schemaVersions()` reports it for each of the seven stores in AC#1. Nothing new is persisted. | A `schemaVersions` record in `meta` | Pending Q-2 | yes (persisted format) | [NEEDS CLARIFICATION: Q-2] |
| D-2 | AC#6: step 5→6 adds `decisions: []` and `unreviewable: true` to each stored hand record that has no `decisions` key and that `parseHandRecord` then accepts. Nothing else in the record changes. | B regrade, C read-side only, D delete | Pending Q-1 | yes (transforms stored user data) | [NEEDS CLARIFICATION: Q-1] |
| D-3 | Unreviewable hands count in the hand counts, style stats, BB/100 and sit-and-go results, and they count as hands with 0 major errors in the major-error chart | Exclude them from the error chart | Pending Q-3 | yes (user-visible stats) | [NEEDS CLARIFICATION: Q-3] |
| D-4 | Version 5 → 6 edits to the tests that pin the version, 6 of them locked (§5 "Locked test edits") | Avoid the bump (only possible with Q-1 option C) | Pending Q-4 | yes (locked-test edits) | [NEEDS CLARIFICATION: Q-4] |
| D-5 | Migrations run in the existing lazy open. Launch forces that open early through `store.ready()` and waits for it. | A separate migration pass before the store opens | One open path. IndexedDB already makes every other request wait for the upgrade. | no | n/a |
| D-6 | The steps run inside the one versionchange transaction, chained by callbacks (A-1) | One transaction per step | The task Note and TASK-13.7: a failure must roll back everything | no | n/a |

## 5. Design

### Files to create / modify
- `src/storage/migrations.ts` — new. The migration types, `checkSchema`, `runMigrations`, `rewriteRecords`,
  `SCHEMA_STORES`, `schemaVersions`, `APP_SCHEMA`.
- `src/storage/hand-store.ts` — `opened()` takes a `Schema` and calls `runMigrations` from `onupgradeneeded`.
  `DB_VERSION = APP_SCHEMA.version`. `openHandStore` takes a 4th parameter, `schema`. Adds the `ready()` and
  `schemaVersions()` methods. The comment at `:52-53` is updated.
- `src/table/hand-record.ts` — `HandRecord.unreviewable?: true`, the `parseHandRecord` rule and
  `legacyHandRecord(value)`.
- `src/ui/splash/launch.ts` — new. `launchReady(strategy?, storage?)`.
- `src/ui/AppRoot.tsx` — `#load` calls `launchReady()` in place of `loadStrategy()`.
- `tests/storage/schema-migration.acceptance.test.ts` — new. SPEC-01..SPEC-04 and SPEC-07.
- `tests/ui/launch.acceptance.test.ts` — new. SPEC-05, SPEC-13.
- `tests/storage/migrations.test.ts` — new. SPEC-09, SPEC-10.
- `tests/table/hand-record.test.ts` — adds the SPEC-08 cases (not locked).
- `e2e/schema-migration.spec.ts` — new. SPEC-06, SPEC-11, SPEC-12.
- `docs/storage/migrations.md` — new. How to add a step and a fixture test, the ordering and atomicity rules, and
  the version history.
- `docs/storage/hand-records.md` — database version 6, `unreviewable`, and a change to the sentence "Records are
  only ever added" (`:3-5`) so that it names the single migration exception.
- Version 5 → 6 edits (Q-4). These are mechanical: each re-pins the version and keeps every check.
  - `tests/storage/hand-store.test.ts:46-52` — `5` → `6` in the pinned tuple. Not locked.
  - `tests/storage/latest-report-store.test.ts:55` — `toBe(5)` → `toBe(6)`. Not locked.
  - `tests/storage/last-config-store.test.ts:67` — `toBe(5)` → `toBe(6)`. Not locked.
  - `tests/storage/persistent-storage.test.ts:200,275` — `version: 5` → `6`. Not locked.
  - `tests/storage/settings-store.test.ts:73,133` — `5` → `6`. Not locked.
  - `e2e/support/hand-records.ts:10,47,86,125` — `indexedDB.open('tlh-trainer', 5)` → `6`. Not locked.
  - `tests/storage/session-end.acceptance.test.ts:167` — `toBe(5)` → `toBe(6)`, comment extended with
    "TASK-13.6 Q-4: v6 marks legacy hands". LOCKED, owner TASK-10.1.
  - `tests/storage/upgrade-blocked.test.ts:69` `db.version` `toBe(5)` → `toBe(6)`, and `:97,124,144`
    `oldVersion` `toBe(5)` → `toBe(DB_VERSION)`. LOCKED, owner TASK-12.12.
  - `e2e/last-config.spec.ts:77,94` — `open('tlh-trainer', 5)` → `6`. LOCKED, owner TASK-2.10.
  - `e2e/home-snapshot.spec.ts:138` — `5` → `6`. LOCKED, owner TASK-2.16.
  - `e2e/opponent-styles.spec.ts:143` — `5` → `6`. LOCKED, owner TASK-12.2.
  - `e2e/speed-choice.spec.ts:67` — `5` → `6`, and the comment at `:64` "v5" → "v6". LOCKED, owner TASK-2.11.
  - `e2e/statistics-speed.spec.ts:96` — `5` → `6`. LOCKED, owner TASK-11.12.
- Locked tests checked and NOT changed: `e2e/home-control.spec.ts` (TASK-2.14) pins the store names only, and no
  store is added. `tests/storage/trend-summary.acceptance.test.ts` (TASK-11.12) pins the `meta` contents, and no
  `meta` record is added (D-1). `tests/ui/splash.acceptance.test.tsx` (TASK-2.12): `renderToString(<AppRoot/>)`
  is still the loading splash. `e2e/splash.spec.ts` (TASK-2.12): Home still opens after loading.
  `e2e/persistent-storage.spec.ts` (TASK-13.2), `e2e/action-log-toggle.spec.ts` and
  `e2e/end-session-hardening.spec.ts` open without a version. `tests/storage/hand-records.acceptance.test.ts`
  (TASK-3.9) and `tests/table/decision-record.acceptance.test.ts` (TASK-3.12) never store a record without
  `decisions`.
- Unlock commands (run by the orchestrator after Q-4 is approved, one file per command):
  ```
  python3 /Users/gregwhite/.claude/skills/doit/scripts/doit.py unlock TASK-10.1 tests/storage/session-end.acceptance.test.ts --reason "TASK-13.6 Q-4: DB_VERSION 5 -> 6"
  python3 /Users/gregwhite/.claude/skills/doit/scripts/doit.py unlock TASK-12.12 tests/storage/upgrade-blocked.test.ts --reason "TASK-13.6 Q-4: DB_VERSION 5 -> 6"
  python3 /Users/gregwhite/.claude/skills/doit/scripts/doit.py unlock TASK-2.10 e2e/last-config.spec.ts --reason "TASK-13.6 Q-4: DB_VERSION 5 -> 6"
  python3 /Users/gregwhite/.claude/skills/doit/scripts/doit.py unlock TASK-2.16 e2e/home-snapshot.spec.ts --reason "TASK-13.6 Q-4: DB_VERSION 5 -> 6"
  python3 /Users/gregwhite/.claude/skills/doit/scripts/doit.py unlock TASK-12.2 e2e/opponent-styles.spec.ts --reason "TASK-13.6 Q-4: DB_VERSION 5 -> 6"
  python3 /Users/gregwhite/.claude/skills/doit/scripts/doit.py unlock TASK-2.11 e2e/speed-choice.spec.ts --reason "TASK-13.6 Q-4: DB_VERSION 5 -> 6"
  python3 /Users/gregwhite/.claude/skills/doit/scripts/doit.py unlock TASK-11.12 e2e/statistics-speed.spec.ts --reason "TASK-13.6 Q-4: DB_VERSION 5 -> 6"
  ```

### Components, interfaces and data
```ts
// src/storage/migrations.ts
export interface MigrationContext {
  readonly db: IDBDatabase;            // the upgrading connection (request.result)
  readonly transaction: IDBTransaction; // the versionchange transaction (request.transaction)
}
export interface MigrationStep {
  /** Upgrades stored data from version `from` to `from + 1`. */
  readonly from: number;
  /** Makes its requests in `context.transaction` and calls `done()` once they have all succeeded
   *  (synchronously when it makes none). A throw aborts the whole upgrade. */
  readonly run: (context: MigrationContext, done: () => void) => void;
}
export interface Schema {
  readonly version: number;                 // whole number >= 1
  readonly steps: readonly MigrationStep[]; // from = 0..version-1 in order (checkSchema)
}
export function checkSchema(schema: Schema): void; // RangeError('Invalid schema: steps') (A-5)
/** Runs steps[oldVersion..newVersion-1] in order; calls onFinished() after the last one's done(). */
export function runMigrations(context: MigrationContext, schema: Schema, oldVersion: number,
                              onFinished: () => void): void;
/** Visits every record of `store` with a cursor. When change(value) returns a value other than undefined,
 *  the record is replaced with it (cursor.update). Calls done() after the last record. */
export function rewriteRecords(store: IDBObjectStore, change: (value: unknown) => unknown,
                               done: () => void): void;
/** The logical stores of REQ-054.1, in this order. */
export const SCHEMA_STORES = ['settings', 'lastConfig', 'sessions', 'hands', 'reports',
                              'uiPreferences', 'meta'] as const;
export type SchemaVersions = Readonly<Record<(typeof SCHEMA_STORES)[number], number>>;
export function schemaVersions(db: IDBDatabase): SchemaVersions; // every entry = db.version (D-1)
export const APP_SCHEMA: Schema; // version 6
```
- `APP_SCHEMA.steps`: from 0 creates `hands`. From 1 creates `sessions`. From 2 creates `reports`. From 3 creates
  `settings` and puts `DEFAULT_SETTINGS`. From 4 creates `meta`. Each of these is moved verbatim from
  `hand-store.ts:109-123` and calls `done()` synchronously. From 5 (Q-1 option A) runs
  `rewriteRecords(transaction.objectStore('hands'), legacyHandRecord-or-undefined, done)`.
- `hand-store.ts`: `opened(factory, name, onBlocked, timeoutMs, schema)` calls `factory.open(name, schema.version)`.
  In `onupgradeneeded` it calls
  `runMigrations({ db: request.result, transaction: request.transaction }, schema, event.oldVersion, finish)`.
  `finish` sets a flag. On success, if an upgrade ran and the flag is unset, the open rejects with
  `Error('Migration did not finish: step <from>→<from+1>')` after closing the connection (A-4).
  `DB_VERSION` stays exported and equals `APP_SCHEMA.version`. To avoid an import cycle, the store-name constants
  stay in `hand-store.ts` and `migrations.ts` uses the same string literals. Alternatively, `migrations.ts` owns the
  constants and `hand-store.ts` re-exports them. The builder picks one, and the names must be identical.
- New store methods (added to `AppStore`): `ready(): Promise<void>` resolves when the database is open, with every
  due step done, and rejects as any store call does. `schemaVersions(): Promise<SchemaVersions>`.
- `hand-record.ts`: `HandRecord.unreviewable?: true` is documented as "Present (true) only on a hand stored before
  decisions were recorded (TASK-13.6); its `decisions` is []". `parseHandRecord`: `unreviewable` must be `undefined`
  or `true`, otherwise `invalid('unreviewable')`. When it is `true`, `decisions` must be an array of length 0
  (otherwise `invalid('decisions')`), the decision count and pairing cross-check is skipped, and the `forcedFold`
  last-made-is-fold check still applies. `legacyHandRecord(value: unknown): HandRecord | null` returns
  `{ ...value, decisions: [], unreviewable: true }` when `value` is a non-null, non-array object with no own
  `decisions` property and `parseHandRecord` accepts that candidate. Otherwise it returns null, and the stored
  value is left untouched. `handRecord()` never sets `unreviewable`.
- `launch.ts`:
  `launchReady(strategy = () => loadStrategy(), storage = () => sharedHandStore().ready()): Promise<void>`. It
  starts both at once. It resolves when both have settled and the strategy resolved. It rejects with the strategy
  error if the strategy rejected, but only after the storage settles. A storage rejection is logged (A-3).

### Rules and algorithms
- Ordering: with `oldVersion = o` and `schema.version = v`, the runner runs `steps[o]`, `steps[o+1]`, …,
  `steps[v-1]`. Step k+1 starts only inside step k's `done()`. Example: a test schema at v3 opened over v1 data
  runs `[1→2, 2→3]`. Over a fresh database it runs `[0→1, 1→2, 2→3]`. Over v3 data no upgrade fires, and no step
  runs.
- Atomicity: every step works only in `context.transaction`. A throw in `run`, or in a `rewriteRecords` change,
  makes the runner call `transaction.abort()`. IndexedDB then rolls back every store change and the version.
- `rewriteRecords` uses `store.openCursor()`. In `onsuccess` it reads `cursor.value`, calls `change`, calls
  `cursor.update(next)` if `next !== undefined`, then `cursor.continue()`. When the cursor is null it calls
  `done()`.
- Legacy example: the stored `{sessionId:'a…', handNumber:3, …, actions:[…]}` with no `decisions` becomes
  `{…unchanged…, decisions: [], unreviewable: true}`. A stored value that is invalid in any other way (for example,
  a bad `replayCode`) stays byte-identical. A record that already has `decisions` stays byte-identical.

### Error handling and configuration
- `RangeError('Invalid schema: steps')` from `openHandStore` on a malformed schema (A-5).
- A migration failure means the open rejects with the request error (`AbortError` DOMException or the step's
  error). An unfinished chain rejects with `Error('Migration did not finish: step N→N+1')` (A-4).
- `launchReady` logs `console.error('Stored data could not be opened', error)` and continues (A-3).
- `parseHandRecord`: `RangeError('Invalid hand record: unreviewable')` and `'…: decisions'`.
- No configuration. `OPEN_TIMEOUT_MS` is unchanged. It is cleared at `upgradeneeded`, so a long migration is not
  timed out.

## 6. Behaviour specification

### SPEC-01: A fresh install records the current schema version for every store
- Verifies: AC#1
- Behaviour: Given an empty `IDBFactory`, When `openHandStore(factory).schemaVersions()` is called, Then it
  returns `{settings: 6, lastConfig: 6, sessions: 6, hands: 6, reports: 6, uiPreferences: 6, meta: 6}`, the raw
  database has `version` 6 and the object stores `['hands','meta','reports','sessions','settings']`, and
  `DB_VERSION` is 6. The same check with `TEST_SCHEMA` gives 3 for every key.
- Verification: acceptance `tests/storage/schema-migration.acceptance.test.ts::a fresh install records the current schema version for every store`

### SPEC-02: Version-1 data migrates through 1→2 then 2→3, each exactly once
- Verifies: AC#2
- Behaviour: Given a database at fixture version 1 holding 1,000 hand records (5 sessions of 300, 250, 200, 150 and
  100 hands from `statRecords(…, mixedGrades)`), 5 session records (4 ended and 1 paused) and 4 reports (one per
  ended session, from `sessionReport`), When a store with `TEST_SCHEMA` (v3; step 1→2 adds `fixtureV2: true` to
  every hand record, step 2→3 throws if a hand record lacks `fixtureV2` and otherwise deletes it; each pushes its
  label to a log when it calls `done`) makes its first call, Then the log is exactly `['1→2', '2→3']`,
  `schemaVersions()` gives 3 for every key, and the raw `db.version` is 3.
- Verification: acceptance `tests/storage/schema-migration.acceptance.test.ts::version 1 data migrates through 1→2 then 2→3, each exactly once`

### SPEC-03: Counts and recomputed statistics are unchanged by the migration
- Verifies: AC#3
- Behaviour: Given the SPEC-02 fixture, with the "before" values computed from the fixture records
  (`trendHand(parseHandRecord(r))` per record plus the session starts), When the migrated store is read, Then
  `count()` is 1000, there are 5 sessions and 4 reports, and these all deep-equal their pre-migration values:
  `styleStats(styleCounts(hands, userSeat))`, `bb100Value(orderHands(data))`,
  `majorErrorPoints(orderHands(data))` (the error rates) and every stored report. The `data` here is
  `store.trendData()`.
- Verification: acceptance `tests/storage/schema-migration.acceptance.test.ts::migrated fixture keeps record counts and recomputed statistics`

### SPEC-04: Stores already at the current version run no step
- Verifies: AC#4
- Behaviour: Given a database already migrated to v3 by `TEST_SCHEMA` (log `['1→2','2→3']`), When a new
  `openHandStore(factory, name, OPEN_TIMEOUT_MS, TEST_SCHEMA)` calls `ready()`, Then it resolves, the log is still
  `['1→2','2→3']` with length 2, and the data is unchanged. Also, `launchReady(resolved, () => store.ready())`
  resolves, so Home would open.
- Verification: acceptance `tests/storage/schema-migration.acceptance.test.ts::stores at the current version run no migration and launch completes`

### SPEC-05: Launch completes only after every migration step has finished
- Verifies: AC#5
- Behaviour: Given version-1 fixture data and a `TEST_SCHEMA` store, When
  `launchReady(() => Promise.resolve(), () => store.ready())` is awaited, Then, at the moment it resolves, the step
  log is already `['1→2','2→3']` and a raw read shows `version` 3 with no hand record carrying `fixtureV2`. With a
  strategy that resolves at once and a storage promise that is still pending, `launchReady` has not resolved after
  the strategy has settled. Given a strategy that rejects, `launchReady` rejects with that error. `AppRoot#load`
  calls `launchReady()`. That last point is checked by the unchanged `tests/ui/splash.acceptance.test.tsx`, and
  by SPEC-06 in a real browser.
- Verification: acceptance `tests/ui/launch.acceptance.test.ts::launch waits for every migration step before Home`

### SPEC-06: In the built app, Home appears only after the database upgrade succeeded
- Verifies: AC#5, DoD#7, DoD#8
- Behaviour: Given a v5 `tlh-trainer` database seeded before load, and an init script that records the
  `performance.now()` time of the first `success` event of `indexedDB.open('tlh-trainer', …)` and the time the Home
  `h1` "TLH Trainer" first enters the DOM (MutationObserver), When the app is loaded (Chromium and WebKit), Then Home
  shows, the open-success time is earlier than the Home time, and every request is to the app's own origin or a
  `blob:` URL.
- Verification: acceptance `e2e/schema-migration.spec.ts::home appears only after the database upgrade has finished`

### SPEC-07: A hand stored before TASK-3.12 is migrated to an unreviewable record and stays in history and stats
- Verifies: AC#6
- Behaviour: Given a raw v5 database (built with the v5 store ladder) holding 3 records of one session: one valid
  current record, one legacy record (a valid record with `decisions` deleted), and one corrupt record (no
  `decisions` and `replayCode: 'bad'`), When `openHandStore(factory)` (APP_SCHEMA, v6) reads, Then the legacy record
  equals its original plus exactly `decisions: []` and `unreviewable: true`, and `get()` returns it without
  throwing. The valid and corrupt records are deep-equal to their originals. `count()` is 3. `trendData().hands`
  holds both readable hands, and the legacy one has `unhintedMajors` 0 and its `style` and `cash` equal to
  `trendHand` of the original record with `decisions: []`. `db.version` is 6.
- Verification: acceptance `tests/storage/schema-migration.acceptance.test.ts::a hand stored without decisions becomes an unreviewable record and stays in history`

### SPEC-08: parseHandRecord rules for unreviewable records
- Verifies: AC#6
- Behaviour: `parseHandRecord` accepts `{…legacy, decisions: [], unreviewable: true}`. It rejects `unreviewable:
  false`, `'yes'` or `1` with `Invalid hand record: unreviewable`. It rejects `unreviewable: true` with one decision
  entry with `Invalid hand record: decisions`. It still rejects a record with no `decisions` and no marker with
  `Invalid hand record: decisions`. With `forcedFold: true` and a last made action that is not a fold it rejects
  with `Invalid hand record: forcedFold`. `legacyHandRecord` returns null for a record that has `decisions`, for
  `null`, for arrays and for a value that is invalid in any other way. `handRecord()` output has no `unreviewable`
  key.
- Verification: unit `tests/table/hand-record.test.ts::unreviewable legacy records`

### SPEC-09: A failing step rolls back every change and the version
- Verifies: AC#2
- Behaviour: Given fixture v1 data and a schema at v3 whose step 1→2 rewrites every hand record and whose step 2→3
  throws, When the store's `ready()` is awaited, Then it rejects, a raw open (no version) shows `version` 1, and
  every store's `getAll()` deep-equals the v1 seed (no `fixtureV2`). A later store with the working `TEST_SCHEMA`
  migrates the same data to 3. The same holds when a step's request fails (a `put` that violates the key path).
- Verification: unit `tests/storage/migrations.test.ts::a failing step aborts the whole upgrade`

### SPEC-10: Malformed schemas and misbehaving steps are rejected
- Verifies: AC#2
- Behaviour: `checkSchema` throws `RangeError('Invalid schema: steps')` for steps with froms `[0,2]`, `[0,1,1]`,
  `[1,0]`, too few steps or too many steps. It accepts `[0,1,2]` with version 3. A step that calls `done()` twice
  makes the next step run once. A step that never calls `done()` and makes no request causes `ready()` to reject
  with `Migration did not finish: step 1→2`.
- Verification: unit `tests/storage/migrations.test.ts::schema checks and step chaining`

### SPEC-11: Fresh install in a real browser opens Home at schema version 6
- Verifies: AC#1, DoD#7
- Behaviour: Given a new browser context (Chromium and WebKit), When `/` is loaded, Then Home's heading is visible
  and an in-page `indexedDB.open('tlh-trainer')` (no version) reports `version` 6 and the store names
  `['hands','meta','reports','sessions','settings']`.
- Verification: acceptance `e2e/schema-migration.spec.ts::a fresh install opens home at schema version 6`

### SPEC-12: A legacy hand survives the real 5→6 upgrade in the browser
- Verifies: AC#6, DoD#7
- Behaviour: Given, before load, a v5 database seeded with one session's 3 records from a real `handWrite`, where
  record 2 has `decisions` deleted, When the app loads and Home shows (Chromium and WebKit), Then `readStore('hands')`
  shows record 2 with `decisions: []` and `unreviewable: true` and its other fields unchanged, records 1 and 3
  unchanged, and the database version is 6.
- Verification: acceptance `e2e/schema-migration.spec.ts::a hand stored before decisions survives the upgrade`

### SPEC-13: A storage failure at launch does not hold the splash
- Verifies: AC#5
- Behaviour: Given `launchReady(() => Promise.resolve(), () => Promise.reject(new Error('x')))`, When it is
  awaited, Then it resolves and `console.error` was called once with `'Stored data could not be opened'` and the
  error.
- Verification: acceptance `tests/ui/launch.acceptance.test.ts::launch continues to Home when storage fails`

### SPEC-14: Repository checks pass
- Verifies: DoD#1, DoD#2, DoD#3, DoD#4, DoD#5
- Behaviour: `npm run lint`, `npm run typecheck` and `npm test` (coverage thresholds, the golden-spot suite and the
  import-boundary test) exit 0. `src/table/hand-record.ts` imports nothing from `src/storage` or `src/ui`.
- Verification: command `npm run lint && npm run typecheck && npm test`

### SPEC-15: Playtest unchanged
- Verifies: DoD#6
- Behaviour: No engine, bot or advice code changes. A 10,000-hand playtest reports 0 invariant violations.
- Verification: command `npm run -s playtest -- --hands 10000 --seed 42`

### SPEC-16: Not-applicable DoD items, documentation and CI
- Verifies: DoD#9, DoD#10, DoD#11, DoD#12
- Behaviour: DoD#9 is N/A (no strategy content). DoD#12 is N/A (no new screen or dialog, and no service worker
  yet). `docs/storage/migrations.md` explains how to add a step plus a fixture test. The story doc is published to
  Backlog. CI is green on `doit/TASK-13.6`.
- Verification: manual `gh run list --branch doit/TASK-13.6 --limit 1` shows success; `docs/storage/migrations.md` exists and covers adding a step

## 7. Edge cases
- Fresh database (oldVersion 0): all steps run. Covered by SPEC-01 and SPEC-11.
- Already current: no upgrade fires. Covered by SPEC-04.
- Empty stores during migration: `rewriteRecords` calls `done` when the cursor is null. Covered by SPEC-01 (the
  5→6 step runs on an empty `hands` store).
- Step failure or request failure: rolled back. Covered by SPEC-09.
- Duplicate `done` or a missing `done`: covered by SPEC-10.
- Malformed schema: covered by SPEC-10.
- Corrupt and already-current records next to legacy ones: left untouched. Covered by SPEC-07.
- Newer database than the app (downgrade): `VersionError`, as today (`tests/storage/hand-store.test.ts:71-73`).
  Not changed.
- Upgrade blocked by another tab: the existing `UpgradeBlockedError` path (`hand-store.ts:103-106`). The splash
  waits at most `OPEN_TIMEOUT_MS`, then Home opens (A-3). Covered by the existing `tests/storage/upgrade-blocked.test.ts`.
- Interruption (tab closed mid-migration): IndexedDB aborts the uncommitted versionchange transaction, so the data
  stays at the old version. This is inherent and not separately testable in Vitest. SPEC-09 covers the same rollback.
- StrictMode double mount or Retry: `sharedHandStore()` is cached, so `ready()` shares one open.
- Concurrency with `requestPersistenceOnce` (`main.tsx:24`): IndexedDB queues its transaction until the upgrade
  completes.

## 8. Security considerations
- Trust boundary: stored IndexedDB values are untrusted. The migration only adds two constant fields, and only to
  values that `parseHandRecord` then accepts. It never parses or evaluates content. Work per record is bounded by
  the existing parse bounds.
- No authn or authz, no secrets, no network, and no new dependency. No randomness. Errors are logged with no record
  content.

## 9. Non-functional
- Migration time: `rewriteRecords` over 1,000 hand records in fake-indexeddb finishes within the default Vitest
  timeout. SPEC-02's 1,000-record fixture runs in the normal `npm test`, so it must stay under 5 s locally. No speed
  test is added (slow tests are opt-in).
- No change to the launch time when no upgrade is due: one extra `await` of an open that `App` would make anyway.

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run build && npx playwright test e2e/schema-migration.spec.ts`
- New tests (path → SPEC ids):
  - `tests/storage/schema-migration.acceptance.test.ts` → SPEC-01, SPEC-02, SPEC-03, SPEC-04, SPEC-07
  - `tests/ui/launch.acceptance.test.ts` → SPEC-05, SPEC-13
  - `tests/storage/migrations.test.ts` → SPEC-09, SPEC-10
  - `tests/table/hand-record.test.ts` (added cases) → SPEC-08
  - `e2e/schema-migration.spec.ts` → SPEC-06, SPEC-11, SPEC-12
- End-to-end scenario for the Judge, run as a user would:
  1. On `main` (v5), `npm run build && npm run preview`, play 3 hands and close the tab.
  2. In DevTools, delete `decisions` from one stored hand.
  3. Check out the branch, build and preview, then reload.
  4. Check that Home shows after the splash, that DevTools shows `tlh-trainer` at version 6, that the edited hand
     has `decisions: []` and `unreviewable: true`, that the other hands are unchanged, and that Statistics counts
     3 hands.

## 11. Open questions
- [NEEDS CLARIFICATION: Q-1 — AC#6: how should stored hand records without `decisions` (written before TASK-3.12) be migrated? Recommended A: step 5→6 adds `decisions: []` and `unreviewable: true` to each such record that then parses; nothing else changes. This transforms real stored data, but it is reversible (removing the two fields restores the original exactly), it loses no data, and it is atomic (any failure rolls back). It bumps the database to version 6, which older builds cannot open (VersionError; no data lost). Alternatives: C, accept such records on read with no stored change and no version bump (AC#6 wording "when the migration runs" not met literally); B, regrade with the advice engine (heavy, and not what the user was shown); D, delete them (loses data; rejected).]
- [NEEDS CLARIFICATION: Q-2 — AC#1 "each store records a schema version": is the single IndexedDB database version, reported per store by `schemaVersions()`, acceptable? Recommended: yes. Nothing new is persisted, and it cannot drift because every step runs in one transaction. Alternative: a `schemaVersions` record in `meta`, which changes the meta contents pinned by `tests/storage/persistent-storage.test.ts:202,281` and the locked `tests/storage/trend-summary.acceptance.test.ts:271-274` (TASK-11.12).]
- [NEEDS CLARIFICATION: Q-3 — should unreviewable legacy hands count in the "Major errors per 100 hands" chart as hands with 0 errors? Recommended: yes. No stats code change, and the hands also count in hand totals, style stats and BB/100. This slightly lowers the shown error rate for the few pre-TASK-3.12 hands. Alternative: exclude them from the error chart only. That needs a flag in the stored trend-summary rows (a format change, `TREND_SUMMARY_VERSION` 2).]
- [NEEDS CLARIFICATION: Q-4 — approve the version 5 → 6 edits to 7 locked tests (owners TASK-10.1, TASK-12.12, TASK-2.10, TASK-2.16, TASK-12.2, TASK-2.11, TASK-11.12) and 6 unlocked ones, as listed in §5? Each edit only re-pins the version number and keeps every check. Recommended: approve. These edits are needed only if Q-1 is answered A or B.]

## 12. Clarifications log
See `doit/TASK-13.6/qa.md`.
