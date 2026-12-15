# Schema migrations (REQ-054)

TASK-13.6. When a new build changes how data is stored, the stored data is upgraded in order, one version at a
time, the first time the new build opens the database.

- `src/storage/migrations.ts`: the `Schema` and `MigrationStep` types, `checkSchema`, the runner
  `runMigrations`, the cursor helper `rewriteRecords`, `schemaVersions` and the app's schema `APP_SCHEMA`.
- `src/storage/hand-store.ts`: `openHandStore(factory, name, openTimeoutMs, schema = APP_SCHEMA)` opens the
  database at `schema.version` and runs the due steps from `onupgradeneeded`. `DB_VERSION` is
  `APP_SCHEMA.version`. `store.ready()` resolves once the open, with every due step, has finished;
  `store.schemaVersions()` reports the schema version of each logical store.
- `src/ui/splash/launch.ts`: `launchReady()` keeps the launch splash up until both the strategy data and the
  database open (with its migrations) have settled. A failed migration stops launch (see "When a migration
  fails"). Any other storage failure is logged (`Stored data could not be opened`) and Home still opens; store
  calls then fail as before.

## Schema version

The IndexedDB database version is the schema version of every logical store: `settings`, `lastConfig`,
`sessions`, `hands`, `reports`, `uiPreferences` and `meta` (`SCHEMA_STORES`). Nothing else is stored, and the
versions cannot drift apart because every step runs in the same transaction (TASK-13.6 D-1).

| Version | Step  | Change                                                                                |
| ------- | ----- | ------------------------------------------------------------------------------------- |
| 1       | 0 → 1 | `hands` store                                                                         |
| 2       | 1 → 2 | `sessions` store                                                                      |
| 3       | 2 → 3 | `reports` store                                                                       |
| 4       | 3 → 4 | `settings` store with the default settings record                                     |
| 5       | 4 → 5 | `meta` store                                                                          |
| 6       | 5 → 6 | Hands stored before decisions were recorded get `decisions: []`, `unreviewable: true` |

## Rules

- **One version per step.** `steps[k]` has `from: k` and upgrades version k to k + 1. `checkSchema` (called by
  `openHandStore`) throws `RangeError('Invalid schema: steps')` unless the steps' `from` values are exactly
  0, 1, …, version − 1 in order.
- **In order, each once.** Over data at version o, the runner runs `steps[o]`, `steps[o + 1]`, …, up to the
  current version. A fresh database runs every step; a database already at the current version runs none.
  Step k + 1 starts only from step k's first `done()`; later `done()` calls are ignored.
- **Atomic.** Every step runs inside the one versionchange transaction, using only `context.transaction` (or
  `context.db` to create stores). A step that throws, a `rewriteRecords` change that throws, or a failed request
  aborts the transaction: every store change and the version roll back, and the open rejects with a
  `MigrationError` (see below). The next launch tries again from the old version.
- **Callbacks, not promises.** A step makes its requests and calls `done()` from their callbacks (or at once if
  it makes none). An IndexedDB transaction commits as soon as no request is pending, so a step must never wait on
  a promise or a timer. A step that never calls `done()` lets the transaction commit early; the open then rejects
  with a `MigrationError` whose message is `Migration did not finish: step N→N+1`.
- **Never edit a released step.** Users may be at any earlier version, so steps only ever get appended.

## When a migration fails

TASK-13.7 (REQ-054.3).

- **The error.** A failed upgrade rejects the open with `MigrationError` (`name` `'MigrationError'`, `from`,
  `to = from + 1`, `cause`), message `Migration failed: step N→N+1`. `from` is the step not yet done when the
  open failed; if every step had called `done()` (the commit itself failed), it is the last step. `cause` is the
  error the step or `rewriteRecords` change threw (recorded by `failMigration`, first error wins), else the
  transaction's error (for example a `ConstraintError` from a failed request), else the open's `AbortError`. A
  step must report a failure by throwing, or by calling `failMigration(transaction, error)`, never by a bare
  `abort()`. Other open failures (blocked, timed out, a newer database) are not wrapped.
- **Rollback.** The one versionchange transaction aborts, so every store and the version stay exactly as they
  were before the launch. The store keeps the rejected open, so every store call in that page load rejects with
  the same `MigrationError` and nothing can write.
- **Log.** `launchReady` logs it once as `console.error('Migration failed: step N→N+1', cause)` and rejects with
  it, even if the strategy data also failed to load.
- **Screen.** `AppRoot` then shows `MigrationErrorScreen` (`src/ui/error/MigrationErrorScreen.tsx`) in place of
  the whole app: the heading `Your data could not be updated`, `Could not update your data from version N to
N+1.` and a line saying nothing was changed. It shows no error detail and has no controls, so Home never opens
  and no session can start.
- **Retry.** Nothing about the failure is stored. Every launch tries again from the old version, so a later
  build with a working step migrates the same data normally.
- **Tests.** `tests/storage/migration-failure.acceptance.test.ts` (rollback byte for byte, the error and its
  log, a working build afterwards), `tests/ui/migration-error.acceptance.test.tsx` (the screen in `AppRoot`),
  `tests/storage/migrations.test.ts` (`failMigration`, step and cause per failure kind) and
  `e2e/migration-failure.spec.ts` (the built app with `IDBCursor.prototype.update` made to throw by an init
  script, then a page without it).

## Adding a step

1. Append a step to `APP_SCHEMA.steps` with `from` equal to the old version, and raise `APP_SCHEMA.version` by
   one. To change existing records, use `rewriteRecords(transaction.objectStore(name), change, done)`: `change`
   gets each stored value and returns the new value, or `undefined` to leave it as it is. Treat stored values as
   untrusted: change only values you have validated, and leave anything else untouched.
2. Update the tests and e2e helpers that pin the version (grep `tests/` and `e2e/` for `DB_VERSION` and
   `'tlh-trainer'`).
3. Add a fixture test: build the old version raw with `fake-indexeddb` (as
   `tests/storage/schema-migration.acceptance.test.ts` builds version 5), seed old-format records, open
   `openHandStore(factory)` and check the migrated records, `count()` and the recomputed statistics. The runner
   itself is covered with a fixture "test build" schema at versions 1 → 2 → 3
   (`tests/support/schema-fixture.ts`, `tests/storage/migrations.test.ts`).
4. Add a Playwright check that seeds the old version before the app loads (`e2e/schema-migration.spec.ts`).
5. Update this table and the store's doc.

## v1.1.0 stored data

TASK-16.11 (REQ-110.12). `tests/storage/v110-stored-data.acceptance.test.ts` seeds a fresh database with the raw
stores captured once at tag `v1.1.0` (`tests/fixtures/v1.1.0/stored-data.json`: two Mixed 6-max sessions, a
report, settings and meta records). It checks that the app opens it with no migration step, that every stored
hand, session, report, setting and statistics view reads back with the v1.1.0 values, and that loading rewrites
nothing. A schema version bump makes it fail by design: re-pin it in that story, expecting exactly the new
steps to run and checking the migrated values. Never regenerate the fixture.
