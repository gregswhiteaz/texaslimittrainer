
## BUILD (TASK-15.4)
- Added the always-mounted polite `.check-announcement` region in `Table` (fragment sibling after `TableView`), the
  reduce-motion CSS guard on `.check-panel`, the doc paragraph, one Vitest acceptance file (2 tests) and one
  Playwright journey.
- `npm run format`, `npm run lint`, `npm run typecheck`: clean.
- `npx vitest run tests/ui/check-panel`: 3 files, 5 tests passed.
- `npm run e2e -- e2e/check-panel-a11y.spec.ts`: 2 passed (chromium, webkit).
- `npm test` (full, with coverage): 536 files passed / 12 skipped; 2093 tests passed / 69 skipped; exit 0.
- `npm run e2e` (full, after npm test finished): 897 passed, 47 skipped, 0 failed; exit 0. No visual baseline changed.
