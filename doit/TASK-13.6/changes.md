# TASK-13.6 changes (BUILD)

- `src/storage/migrations.ts` — new: `MigrationStep`, `Schema`, `checkSchema` (A-5), `runMigrations` (callback-chained steps in the versionchange transaction; a throw aborts it, A-1/A-2/A-4), `rewriteRecords`, `SCHEMA_STORES`/`schemaVersions` (D-1), and `APP_SCHEMA` v6 (steps 0→1 … 4→5 moved verbatim from the old ladder; 5→6 marks legacy hands, D-2). Owns the store-name constants (no import cycle); `runMigrations` also returns a reader of the unfinished step's `from` for the A-4 message.
- `src/storage/hand-store.ts` — modified: `opened()` runs `runMigrations` from `onupgradeneeded` and rejects an unfinished chain (A-4); `DB_VERSION = APP_SCHEMA.version` (6); store-name constants re-exported from `migrations.ts`; `openHandStore(…, schema = APP_SCHEMA)` calls `checkSchema`; new `ready()` and `schemaVersions()` store methods.
- `src/table/hand-record.ts` — modified: `HandRecord.unreviewable?: true`, its `parseHandRecord` rule, and `legacyHandRecord(value)` (Q-1 option A).
- `src/ui/splash/launch.ts` — new: `launchReady(strategy, storage)` waits for both; logs a storage failure and continues (A-3).
- `src/ui/AppRoot.tsx` — modified: `#load` awaits `launchReady()` in place of `loadStrategy()`.
- `tests/support/schema-fixture.ts` — new: shared fixture "test build" schema (v1→2→3), the 1,000-hand v1 fixture, v1 seeding and raw readers, used by the three new Vitest files.
- `tests/storage/schema-migration.acceptance.test.ts` — new: SPEC-01, SPEC-02, SPEC-03, SPEC-04, SPEC-07.
- `tests/ui/launch.acceptance.test.ts` — new: SPEC-05, SPEC-13.
- `tests/storage/migrations.test.ts` — new: SPEC-09, SPEC-10.
- `tests/table/hand-record.test.ts` — modified: SPEC-08 `unreviewable legacy records`.
- `e2e/schema-migration.spec.ts` — new: SPEC-06, SPEC-11, SPEC-12 (Chromium and WebKit).
- `docs/storage/migrations.md` — new: schema version, rules, version history, how to add a step and a fixture test.
- `docs/storage/hand-records.md` — modified: version 6, `unreviewable`, the "only ever added" sentence names the migration exception.
- Version 5 → 6 re-pins (D-4, Q-4; only the version literal changes, every assertion kept):
  - `tests/storage/hand-store.test.ts` — modified (not locked).
  - `tests/storage/latest-report-store.test.ts` — modified (not locked).
  - `tests/storage/last-config-store.test.ts` — modified (not locked).
  - `tests/storage/persistent-storage.test.ts` — modified (not locked).
  - `tests/storage/settings-store.test.ts` — modified (not locked).
  - `e2e/support/hand-records.ts` — modified (not locked): open at 6, comments say v6.
  - `tests/storage/session-end.acceptance.test.ts` — modified (locked TASK-10.1, unlocked per Q-4).
  - `tests/storage/upgrade-blocked.test.ts` — modified (locked TASK-12.12, unlocked per Q-4).
  - `e2e/last-config.spec.ts` — modified (locked TASK-2.10, unlocked per Q-4).
  - `e2e/home-snapshot.spec.ts` — modified (locked TASK-2.16, unlocked per Q-4).
  - `e2e/opponent-styles.spec.ts` — modified (locked TASK-12.2, unlocked per Q-4).
  - `e2e/speed-choice.spec.ts` — modified (locked TASK-2.11, unlocked per Q-4).
  - `e2e/statistics-speed.spec.ts` — modified (locked TASK-11.12, unlocked per Q-4).
- `doit/TASK-13.6/changes.md`, `doit/TASK-13.6/build-log.md` — this file and the build log.

No new dependency.
