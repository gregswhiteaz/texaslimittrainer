# TASK-13.7 changes

- `src/storage/migrations.ts` — `MigrationError`, `failMigration` (first error per transaction, abort once), `migrationFailure`; `runMigrations` and `rewriteRecords` report caught errors through `failMigration` instead of swallowing them.
- `src/storage/hand-store.ts` — `opened()`: an open that ran an upgrade and fails rejects with `MigrationError(step, cause)` (A-1, A-2); "did not finish" is a `MigrationError` with its existing message (A-4).
- `src/ui/splash/launch.ts` — a `MigrationError` from storage is logged once as `(message, cause)` and rejects launch, even if the strategy also failed (A-5).
- `src/ui/AppRoot.tsx` — `migration` state; a launch rejected with `MigrationError` renders `MigrationErrorScreen` ahead of everything else (A-6).
- `src/ui/error/MigrationErrorScreen.tsx` — new screen: heading, step line, "nothing was changed" line; no controls (D-3..D-5).
- `tests/support/schema-fixture.ts` — `failingAt2` (moved from migrations.test.ts), `throwingAt2`, `rawStores`.
- `tests/storage/migrations.test.ts` — imports `failingAt2`; "did not finish" assertion now pins `MigrationError` (A-4); new SPEC-07 test.
- `tests/storage/migration-failure.acceptance.test.ts` — new: SPEC-02, SPEC-03, SPEC-05.
- `tests/ui/migration-error.acceptance.test.tsx` — new (happy-dom): SPEC-01, SPEC-04, SPEC-06.
- `e2e/migration-failure.spec.ts` — new: SPEC-08, SPEC-09.
- `docs/storage/migrations.md` — "When a migration fails" section; launch/atomic/did-not-finish lines updated.
- `docs/ui/splash.md` — paragraph on the migration error screen replacing the splash.

No new dependencies.
