
## BUILD (builder)
- Implemented MigrationError / failMigration / migrationFailure, open wrapping in hand-store, launch branch, AppRoot screen, MigrationErrorScreen.
- Tests: SPEC-01/04/06 (tests/ui/migration-error.acceptance.test.tsx, 3 pass), SPEC-02/03/05 (tests/storage/migration-failure.acceptance.test.ts, 3 pass), SPEC-07 (tests/storage/migrations.test.ts, 3 pass), SPEC-08/09 (e2e/migration-failure.spec.ts, 4 pass Chromium+WebKit; e2e/schema-migration.spec.ts 6 pass).
- Note: the unlocked 13.6 unit assertion `toThrow(new Error('Migration did not finish: step 1→2'))` failed because Vitest's toThrow(errorInstance) also compares the class/own props (A-4 assumed message-only). Changed it to `toThrow(new MigrationError(1, undefined, 'Migration did not finish: step 1→2'))` (stronger, same message).
- `npm run lint` pass; `npm run typecheck` pass; `npm test` 464 files passed / 12 skipped, 1895 tests passed / 69 skipped; `npm run build && npx playwright test e2e/migration-failure.spec.ts e2e/schema-migration.spec.ts` 10 passed; playtest 10,000 hands seed 42: 0 invariant violations.
- Scope: 12 files, ~840 changed lines vs budget 750 (warn band; mostly tests and the copied e2e seed helper).
