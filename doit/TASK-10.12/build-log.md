## BUILD (2026-11-28)
- Added optional `finishingPosition` to `SessionRecord`/`SessionReport` with validation, copy in `sessionReport`, `ordinal`/`finishingPositionText`, and the `finish` Result tile in `reportView`.
- Wrote tests for SPEC-01..07; updated `docs/storage/reports.md` and `docs/storage/sessions.md`.
- `npx playwright test e2e/report-finish.spec.ts`: 2 passed (Chromium, WebKit).
- `npm run format`, `npm run lint`, `npm run typecheck`: clean.
- `npm test`: 376 files passed, 11 skipped; 1635 tests passed, 62 skipped.
