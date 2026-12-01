## BUILD (2026-12-01)
- Added pure `src/table/session-clock.ts`, `playingMs` on the session record (written when given, validated on read), `useSessionClock` + `SessionClock`, wired through `useTableSession` (start record 0, hand writes carry the hand-end value incl. retry), `TableView` `clock` slot, App resume, two CSS rules, copy-list entry.
- Tests: `tests/table/session-clock.test.ts` (SPEC-07/08), `tests/table/session-clock.acceptance.test.ts` (SPEC-05), `tests/ui/session-clock.acceptance.test.tsx` (SPEC-06), `e2e/session-clock.spec.ts` (SPEC-01..05, SPEC-09).
- `npm run format`, `npm run lint`, `npm run typecheck`: clean.
- `npm test`: exit 0, coverage thresholds held; 478 files passed / 12 skipped, 1930 tests passed / 69 skipped.
- `npx playwright test e2e/session-clock.spec.ts`: 12 passed (Chromium + WebKit).
- `npx playwright test` sit-and-go-level-header, home-control, history, table.visual, branded-table, session-records, seat-chips, resume, save-failed: 68 passed.
- No locked test, visual baseline, migration or DB version changed.

## FIX round 1
- Item 1 (SPEC-10) / J-1-01: fixed. Cause: Playwright's paused clock yields a real task after every fake timer it fires; the 1 s clock interval firing after a bot's gate let React commit and post the next bot's decision inside the previous meter window. `SessionClock` now reads `elapsedMs()` on each render and runs its 1 s interval only while `ticking`; `Table` passes `ticking={prompting || nextStep(table) !== 'bot'}`. Confirmed by experiment (interval disabled -> test passed). realistic-pace:221, speed-choice:350, table-speed:239 + session-clock.spec: 18/18 passed (Chromium + WebKit).
- Item 3 / J-1-02: fixed. SPEC-07 test makes 8 handWrite calls (~50 ms each alone) plus IndexedDB; given an explicit 30_000 timeout (project convention, e.g. action-log.acceptance.test.ts), assertions unchanged. 449 ms alone.
- Commands: typecheck clean; eslint clean; vitest session-clock + tests/ui/table: 19/19 passed; full `npx playwright test` (alone): 703 passed, 33 skipped, 0 failed.
