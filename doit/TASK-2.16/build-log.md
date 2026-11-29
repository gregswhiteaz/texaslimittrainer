# TASK-2.16 build log

## BUILD

- Added headless `src/table/home-snapshot.ts` (`findLatestReport`, `homeSnapshot`, `LatestReportReader`),
  `latestReport()` on the hand store, the "Last session" panel on Home (`.home-body` wrapper, styles after the
  storyboard), and App's per-Home-show read keyed to the Home screen object (D-3) with Open session report.
- Added `seedStoredReports` to `e2e/support/hand-records.ts`; docs `docs/ui/home-snapshot.md` (new),
  `docs/ui/navigation.md`, `docs/storage/reports.md`.
- Tests: `tests/table/home-snapshot.test.ts` (2), `tests/storage/latest-report-store.test.ts` (1),
  `tests/ui/home-snapshot.acceptance.test.tsx` (2), `e2e/home-snapshot.spec.ts` (4 × Chromium/WebKit).
- The SPEC-06 played-report check first used 12-hand pools and timed out (5 s) under full-suite load; reduced to
  3 hands each (still one cash and one sit-and-go report with decisions).
- Commands: `npm run format`; `npm run lint` (pass); `npm run typecheck` (pass); `npm test` → 366 files passed,
  11 skipped; 1609 tests passed, 60 skipped; `npx playwright test e2e/home-snapshot.spec.ts` → 8 passed.
- `npm run e2e` → 439 passed, 19 skipped (Chromium and WebKit).
