# Build log: TASK-2.11

## BUILD
- Implemented D-1..D-4: Speed radio group + state in GameConfigScreen, `gameConfigDefaults` in settings.ts, App waits for settings and last config before mounting Game Config.
- Applied the five Q-2 locked-test amendments (expected values only; no assertion removed). In `e2e/last-config.spec.ts` a `speed` locator helper was added for the amended lines.
- New tests: `tests/table/game-config-defaults.test.ts` (1), `tests/ui/game-config-speed.acceptance.test.tsx` (2), `e2e/speed-choice.spec.ts` (7 per browser, paused clock).
- Mutation check: removing `speed` from Start game made 4 of the 7 new e2e tests fail in Chromium; restored.
- `npx playwright test e2e/speed-choice.spec.ts e2e/last-config.spec.ts`: 24 passed (Chromium + WebKit) after fixes; `e2e/speed-choice.spec.ts` alone: 14 passed.
- `npx vitest run tests/ui`: 61 files / 164 tests passed (before the new file).
- `npm run format`, `npm run lint`: clean. `npm run typecheck`: clean.
- `npm test`: 380 files passed / 11 skipped; 1645 tests passed / 62 skipped (coverage thresholds held).
- `npm run e2e`: 461 passed, 21 skipped (opt-in slow group), Chromium + WebKit, 1.3 min.
