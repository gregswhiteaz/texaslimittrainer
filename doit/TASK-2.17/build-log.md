## BUILD (Code Builder)
- Added `isFirstUse` (home-snapshot.ts), `firstUse` prop + `FIRST_USE_MESSAGE` (HomeScreen), App wiring from the existing read, `.home-first-use` CSS, docs "First use" section.
- New tests: tests/table/home-first-use.test.ts, tests/ui/home-first-use.acceptance.test.tsx, e2e/home-first-use.spec.ts.
- SPEC-06 vitest set (7 Home render files + unit): 8 files, 11 tests passed.
- `npm run lint`, `npm run typecheck`: clean. `npm run format`: applied.
- `npm test`: 466 files passed / 12 skipped; 1897 tests passed / 69 skipped.
- Playwright (Chromium + WebKit): home-first-use, home-snapshot, smoke, home, home-first-load: 40 passed; home-control, resume, home-snapshot-finish, splash, default-speed: 40 passed.
