## BUILD (2026-11-30)
- Locked-test edits first (D-4, Q-4): `e2e/settings.spec.ts` control list `['← Home', 'Rapid', 'Realistic', 'Show opponent styles at the table']`, Tab walk pinned to `['← Home', 'Rapid', 'Show opponent styles at the table']` with the one-Tab-stop comment; `tests/ui/opponent-styles.acceptance.test.tsx:82` counts `<input type="checkbox"`. Nothing else changed in them.
- `npm install --save-dev --save-exact happy-dom@21.0.4` (Q-1): 0 vulnerabilities.
- Added `withDefaultSpeed` and the Default speed fieldset to `SettingsScreen.tsx`, `.settings-choice` CSS.
- New tests: `tests/ui/default-speed.acceptance.test.tsx` (SPEC-01, SPEC-07), `tests/ui/settings-events.acceptance.test.tsx` (SPEC-08, happy-dom), `tests/storage/settings-default-speed.test.ts` (SPEC-06), `e2e/default-speed.spec.ts` (SPEC-02..05, SPEC-09).
- `npm run format`, `npm run lint`, `npm run typecheck`: clean.
- `npm test`: 456 files passed, 12 skipped; 1872 tests passed, 69 skipped; all files 91.07% statements.
- `npx playwright test e2e/default-speed.spec.ts e2e/settings.spec.ts`: 16 passed (Chromium + WebKit), including the 1280x720 layout check with default and wide-font stand-in.
- `npm run e2e` (full): 643 passed, 33 skipped.
- Mutation checks (vitest on the two new UI test files; source restored after each):
  1. radios without `disabled` -> SPEC-01 test fails.
  2. `withDefaultSpeed` returns `{ ...(settings ?? DEFAULT_SETTINGS), defaultSpeed }` -> SPEC-07 test fails.
  3. next record built from `DEFAULT_SETTINGS` -> SPEC-07 and SPEC-08 tests fail.
  4. `checked` from constant `'rapid'` -> SPEC-01 test fails.
- Gate run 1 failed only on two CPU-bound playtest timeouts (`tests/playtest/check-styles.acceptance.test.ts`, `tests/playtest/games.acceptance.test.ts`), because the gate ran while my full e2e suite was still running. The standalone `npm test` above passed.
