## BUILD (2026-12-01)
- Added pure `src/table/session-clock.ts`, `playingMs` on the session record (written when given, validated on read), `useSessionClock` + `SessionClock`, wired through `useTableSession` (start record 0, hand writes carry the hand-end value incl. retry), `TableView` `clock` slot, App resume, two CSS rules, copy-list entry.
- Tests: `tests/table/session-clock.test.ts` (SPEC-07/08), `tests/table/session-clock.acceptance.test.ts` (SPEC-05), `tests/ui/session-clock.acceptance.test.tsx` (SPEC-06), `e2e/session-clock.spec.ts` (SPEC-01..05, SPEC-09).
- `npm run format`, `npm run lint`, `npm run typecheck`: clean.
- `npm test`: exit 0, coverage thresholds held; 478 files passed / 12 skipped, 1930 tests passed / 69 skipped.
- `npx playwright test e2e/session-clock.spec.ts`: 12 passed (Chromium + WebKit).
- `npx playwright test` sit-and-go-level-header, home-control, history, table.visual, branded-table, session-records, seat-chips, resume, save-failed: 68 passed.
- No locked test, visual baseline, migration or DB version changed.
