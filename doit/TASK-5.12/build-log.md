# Build log — TASK-5.12

## BUILD
- Added `FinishedSessionsEnd` / `SessionEnder.endFinishedSessions` and the store method reusing `ended` (D-1, D-4, A-2, A-4, A-5).
- App: Home's last-session effect chains `endFinishedSessions()` before `latestReport()` (D-3); ending effect falls back to the stored report on `ConstraintError` (A-3).
- Tests: `tests/storage/end-finished.acceptance.test.ts` (SPEC-03), `tests/storage/end-finished.test.ts` (SPEC-04, SPEC-05), `e2e/sit-and-go-left-finish.spec.ts` (SPEC-01, 02, 06, 07). Docs updated.
- No locked test needed editing.
- Commands:
  - `npm run lint` — pass; `npm run typecheck` — pass.
  - `npm test` — 488 files passed / 12 skipped; 1946 tests passed / 69 skipped; coverage thresholds hold.
  - `npx playwright test` (Chromium + WebKit) — 755 passed, 33 skipped (opt-in slow).
  - `npx playwright test e2e/realistic-pace.spec.ts e2e/speed-choice.spec.ts e2e/table-speed.spec.ts e2e/sit-and-go-*.spec.ts e2e/home-snapshot*.spec.ts` — 70 passed, 2 skipped.
  - `TLH_SLOW_TESTS=1 npx playwright test e2e/statistics-speed.spec.ts` (run alone) — 3 passed, 1 skipped; p95 232 ms over 200 opens.
  - `npm run format` — run.
