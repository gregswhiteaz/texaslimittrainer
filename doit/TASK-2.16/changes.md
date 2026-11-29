# TASK-2.16 changes

- `src/table/home-snapshot.ts` — new, headless: `LatestReport`, `findLatestReport` (latest valid report by endedAt / startedAt / sessionId, invalid values in `rejected`), `SnapshotTile`, `HomeSnapshot`, `homeSnapshot` (line, tiles via `reportView` / `rateTiles`, top leak via `sessionLeaks`), `LatestReportReader`.
- `src/storage/hand-store.ts` — `latestReport()` (one read-only `getAll` on `reports`); `AppStore` gains `LatestReportReader`. No DB version change.
- `src/ui/home/HomeScreen.tsx` — optional `lastSession` / `onOpenReport` props; `.home-body` wrapper around the unchanged Main menu nav and the "Last session" panel.
- `src/ui/App.tsx` — reads the latest report on every Home show after table writes settle, keyed to the Home screen object (D-3); passes the snapshot and the Open session report handler to Home.
- `src/ui/styles.css` — `.home-body`, `.home-menu` flex basis, `.home-snapshot` and its parts after the storyboard.
- `docs/ui/home-snapshot.md` — new: the panel, value sources, latest-report rule, omissions, read timing, follow-ups.
- `docs/ui/navigation.md` — Home / Session report rows, a Last session paragraph and the new tests.
- `docs/storage/reports.md` — `latestReport()` in the module list, its rule, and its test.
- `e2e/support/hand-records.ts` — `seedStoredReports(records)` (puts into `reports`).
- `tests/table/home-snapshot.test.ts` — new unit tests (SPEC-05, SPEC-06).
- `tests/storage/latest-report-store.test.ts` — new fake-indexeddb test (SPEC-07).
- `tests/ui/home-snapshot.acceptance.test.tsx` — new render acceptance (SPEC-02, SPEC-08).
- `e2e/home-snapshot.spec.ts` — new Playwright acceptance (SPEC-01, SPEC-03, SPEC-04, SPEC-09).

No new dependencies.
