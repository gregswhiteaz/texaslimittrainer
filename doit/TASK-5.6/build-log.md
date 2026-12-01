# Build log: TASK-5.6

## BUILD
- Re-pinned the two unlocked locked tests first (Edit tool, expected string only, one line each):
  `tests/table/resume.acceptance.test.ts` → `Level 1 · 3 hands`; `tests/table/sit-and-go-levels.acceptance.test.ts` → `Level 4 · 30 hands`.
- `resumeSummary` (`src/table/table-view.ts`): sit-and-go third segment is `Level ${sitAndGoLevel(handsPlayed + 1)}`; cash unchanged.
- New `tests/table/resume-level.acceptance.test.ts` (SPEC-01..04) and `e2e/sit-and-go-resume-level.spec.ts` (SPEC-05).
  The e2e spec first used `installPausedClock`; axe hung under the paused clock, so it was dropped (Home needs no clock control).
- Commands:
  - `npx vitest run` on the three table files: 3 files, 16 tests passed.
  - `npx playwright test e2e/sit-and-go-resume-level.spec.ts`: 2 passed (Chromium, WebKit).
  - `npx playwright test` resume, home-snapshot, new-game-confirm, sit-and-go-level-header, sit-and-go-finish, sit-and-go-leave: 38 passed.
  - `npm run format`, `npm run lint`, `npm run typecheck`: exit 0.
  - `npm test`: exit 0, 440 files passed, 11 skipped (451); coverage thresholds met.
