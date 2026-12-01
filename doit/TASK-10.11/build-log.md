# Build log — TASK-10.11

## BUILD
- `playingTimeText(ms)` in `src/table/session-clock.ts` (A-2). `SessionReport.playingMs?` copied by `sessionReport` in the base literal before `style` (D-3), validated by `parseSessionReport` (A-4). `TimeTile` + `timeTiles(report)` reuse `handsPerHour` (D-2, D-4).
- `ReportScreen`: "Time and pace" `<dl class="report-kpis report-times">` after the rates row (D-5); `.report-time` added to the three tile selector lists in `styles.css`.
- Docs: `reports.md` (`playingMs` row, section, tests), `sessions.md` (`playingMs` row).
- Tests: `tests/table/session-report-time.acceptance.test.ts` (SPEC-01..03), `tests/table/session-report-time.test.ts` (SPEC-05..07), `tests/storage/session-end-time.acceptance.test.ts` (SPEC-04), `tests/ui/report-time.acceptance.test.tsx` (SPEC-08), `e2e/report-time.spec.ts` (SPEC-09, SPEC-10).
- No locked test edited; no hand-store, migration or Table change; no new timer.
- Commands:
  - `npm run lint` — pass; `npm run typecheck` — pass; `npm run format` — run.
  - `npm test` — 492 files passed / 12 skipped; 1954 tests passed / 69 skipped; coverage thresholds hold.
  - `npx playwright test` on realistic-pace, speed-choice, table-speed, session-clock, session-report, home-snapshot*, report-* (Chromium + WebKit) — 78 passed, 2 skipped (opt-in slow).
  - `npx playwright test` (full, Chromium + WebKit) — 759 passed, 33 skipped (opt-in slow).
  - Gate run 1 failed with 5 timeouts in CPU-heavy engine/playtest tests (maniac, bet-cap 100k hands, check-styles, games, style-bots) because it overlapped my full Playwright run; unrelated to this change, and the same suite passed alone before.
