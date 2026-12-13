## BUILD (TASK-15.5)
- `useCheckPanel(paused = false, now = performance.now)`: on pause keeps `holdWait(...).leftMs` and clears the timer; on resume sets a timer for the remainder; show() while paused holds the full 1000 ms (A-1). Table passes `settingsOpen` and `options.clockNow`. Added one Vitest acceptance file (2 tests), one Playwright journey and the review.md paragraph.
- `npm run format`, `npm run lint`, `npm run typecheck`: clean.
- `npx vitest run tests/ui/check-panel*.acceptance.test.tsx` (pause and the locked TASK-15.1 file): 4 tests passed.
- `npm run e2e -- e2e/check-panel-settings.spec.ts`: 2 passed (chromium, webkit).
- `npm test` (full, with coverage): 537 files passed / 12 skipped; 2095 tests passed / 69 skipped; exit 0.
- `npm run e2e` (full, after npm test finished): 899 passed, 47 skipped, 0 failed; exit 0.
- Gate runs 1 and 2 failed only because the gate's own `npm test` overlapped my runs. Run 1 hit the coverage-directory lock. Run 2 had slow playtest/banter tests time out while the full e2e had the CPU. Nothing is still running.
