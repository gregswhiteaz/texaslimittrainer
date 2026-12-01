# TASK-2.25 build log

## Build 1 (BUILD)
- Wrote `tests/ui/game-config-row-position.acceptance.test.tsx` (SPEC-01, SPEC-02); it failed on the old labels (1 failed, 1 passed).
- Changed the bot-row label in `src/ui/config/GameConfigScreen.tsx` to `Seat {i + 1}`; new test 2/2 passed.
- Applied the nine §5 locked-test amendments with the Edit tool (label strings; lineup-choice join mapping; unused locals removed in game-config-players and game-config-random-seat).
- Wrote `e2e/config-row-order.spec.ts` (SPEC-03).
- `npm run format`, `npm run build`, then `npx playwright test` on the new spec plus the 5 amended e2e files, config-phone-width and random-seat: 42 passed (Chromium + WebKit).
- SPEC-04 check: `expect(` counts unchanged for all nine amended files; the four untouched files are byte-identical to `main`.
- `npm run typecheck` pass; `npm run lint` pass; `npm test`: 467 test files passed, 12 skipped, exit 0 (coverage thresholds held).
- First gate run collided with my own concurrent `npm test` (coverage directory lock), not a test failure; re-run sequentially.
