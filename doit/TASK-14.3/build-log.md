# Build log — TASK-14.3

## BUILD
- `Settings.cardBack` (`'logo' | 'blue'`, default `'blue'`); `parseSettings` reads a missing/undefined `cardBack` as `'blue'` and rejects anything else, checked last (after the booleans).
- `CardBackContext` (default `'blue'`) in PlayingCard; `CardBack` uses `back ?? context`. `cardBackOf` in SettingsScreen; App provides it inside the DeckColours provider.
- Docs: `docs/storage/settings.md` field row, missing-field rule, App context, tests.
- New tests: `tests/storage/settings-card-back.test.ts` (3), `tests/ui/card-back-setting.acceptance.test.tsx` (3), `e2e/card-back-setting.spec.ts` (1 journey x 2 browsers); new case in `tests/table/settings.test.ts`.
- Locked TASK-12.x tests: only `cardBack: 'blue'` added to Settings literals / expected records; no assertion removed.
- Commands: `npm run typecheck` 0 errors; `npm run lint` clean; `npm run format` applied; `npx playwright test e2e/card-back-setting.spec.ts` 2 passed (chromium, webkit); full `npm test` 530 files passed, 12 skipped (2075 tests passed, 69 skipped; lines 90.86%).
- `npm run e2e`: 880 passed, 47 skipped, 1 failed (`e2e/crowded-result.spec.ts` layout poll timed out while a concurrent `npm test` loaded the machine); rerun alone with the new journey: 12 passed.
