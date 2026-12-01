# Changes — TASK-10.11

- `src/table/session-clock.ts` — `playingTimeText(ms)`: "1 h 30 min" from 1 h, else "45 min", floored to whole minutes (A-2).
- `src/table/session-report.ts` — optional `SessionReport.playingMs` copied from the session record by `sessionReport` (D-3), validated by `parseSessionReport` (A-4); `TimeTile` type and `timeTiles(report)` using `handsPerHour` (D-2, D-4).
- `src/ui/report/ReportScreen.tsx` — the "Time and pace" tile row after "Volume and errors" (D-5); doc comment updated.
- `src/ui/styles.css` — `.report-time` added to the three tile selector lists.
- `docs/storage/reports.md` — `playingMs` field row, a `playingMs` section (source, units, absent on older reports, pace derived) and the new tests.
- `docs/storage/sessions.md` — the missing `playingMs` row in the session record field table (table re-aligned by Prettier).
- `tests/table/session-report-time.acceptance.test.ts` — new headless acceptance test (SPEC-01, SPEC-02, SPEC-03).
- `tests/table/session-report-time.test.ts` — new unit tests (SPEC-05, SPEC-06, SPEC-07).
- `tests/storage/session-end-time.acceptance.test.ts` — new storage acceptance test over all three end paths (SPEC-04).
- `tests/ui/report-time.acceptance.test.tsx` — new SSR acceptance test (SPEC-08).
- `e2e/report-time.spec.ts` — new Playwright spec, Chromium and WebKit (SPEC-09, SPEC-10).
- `doit/TASK-10.11/changes.md`, `doit/TASK-10.11/build-log.md` — doit work records.

No new dependencies.
