## BUILD (2026-11-28)
- Added headless `src/table/last-config.ts`, `meta`-store read/write in `hand-store.ts`, `last` prop + `onStart(config, preset)` in Game Config, launch read / busy placeholder / save-on-new-Table in `App.tsx`, and docs.
- Stake fallback returns the `CASH_STAKES` member itself (SPEC-07 asks for identity with `CASH_STAKES[2]`), not the `DEFAULT_SESSION_CONFIG.stake` object.
- Q-2 amendment: `e2e/players-choice.spec.ts:152` now `toBe(label)`; nothing else in that file changed.
- `npm run lint`: pass. `npm run typecheck`: pass. `npm test`: 363 files passed / 11 skipped, 1604 tests passed / 60 skipped, coverage thresholds hold.
- `npx playwright test e2e/last-config.spec.ts e2e/players-choice.spec.ts`: 14 passed (Chromium + WebKit).
- `npx playwright test` (full): 431 passed, 19 skipped.
- `npm run format` run. No slow/speed checks added.

## FIX round 1
- Item 1 (sparse-styles-bypass-validation): fixed. `parseLastConfig` now validates `Array.from(styles).every(...)` so holes become undefined and fail; added a `new Array(AC1.styles.length)` case to `tests/table/last-config.test.ts` expecting RangeError('Invalid last configuration: styles').
