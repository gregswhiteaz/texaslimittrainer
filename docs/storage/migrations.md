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
  database open (with its migrations) have settled. A storage failure is logged
  (`Stored data could not be opened`) and Home still opens; store calls then fail as before.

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
  aborts the transaction: every store change and the version roll back, and the open rejects. The next launch
  tries again from the old version. (The error screen for this is TASK-13.7.)
- **Callbacks, not promises.** A step makes its requests and calls `done()` from their callbacks (or at once if
  it makes none). An IndexedDB transaction commits as soon as no request is pending, so a step must never wait on
  a promise or a timer. A step that never calls `done()` lets the transaction commit early; the open then rejects
  with `Error('Migration did not finish: step N→N+1')`.
- **Never edit a released step.** Users may be at any earlier version, so steps only ever get appended.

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
