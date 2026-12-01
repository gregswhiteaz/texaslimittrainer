# Changes — TASK-5.12

- `src/table/session-report.ts` — `FinishedSessionsEnd` result type and `SessionEnder.endFinishedSessions()` (doc comments).
- `src/storage/hand-store.ts` — `endFinishedSessions()`: one read-only `getAll` on `sessions`, keeps valid unended records with a `finishingPosition` and `handsPlayed >= 1` (D-4), ends each through the existing `ended` transaction at its own `updatedAt` in ascending order; `ConstraintError` skipped (A-2), other failures in `rejected` (A-4).
- `src/ui/App.tsx` — Home's last-session effect runs `endFinishedSessions()` (logging failures) before `latestReport()`; the ending effect shows the stored report when `endSession` rejects with `ConstraintError` and `getReport` finds one (A-3).
- `tests/storage/end-finished.acceptance.test.ts` — new storage acceptance test (SPEC-03).
- `tests/storage/end-finished.test.ts` — new storage unit tests (SPEC-04, SPEC-05).
- `e2e/sit-and-go-left-finish.spec.ts` — new Playwright tests (SPEC-01, SPEC-02, SPEC-06, SPEC-07).
- `docs/storage/reports.md` — the `endFinishedSessions` end path, the A-3 fallback and the new tests.
- `docs/storage/sessions.md` — `endedAt` and `finishingPosition` rows and the Resume section mention the Home end (table re-aligned by Prettier).
- `doit/TASK-5.12/changes.md`, `doit/TASK-5.12/build-log.md` — doit work records.

No new dependencies.
