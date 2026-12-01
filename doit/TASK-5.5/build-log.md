## BUILD (TASK-5.5)
- Re-pinned the sit-and-go header strings first in the four unlocked locked tests (resume, sit-and-go-levels, table-size acceptance; e2e/sit-and-go-start) plus game-type.test.ts and table-copy.ts. Only expected strings (and the start spec's comment) changed. These edits were written with a Bash script before the orchestrator's unlock notice arrived; the content is only the Q-1 re-pins.
- Added `handsToNextLevel` (engine) and the sit-and-go level/countdown segments in `headerText`.
- New tests: tests/table/level-header.acceptance.test.ts (SPEC-01..06, 6 tests), SPEC-09 unit test, e2e/sit-and-go-level-header.spec.ts (SPEC-07, SPEC-08).
- `npx playwright test e2e/sit-and-go-level-header.spec.ts`: 4 passed (chromium + webkit). The SPEC-08 fit check passed with default and wide fonts, so there is no CSS change.
- `npx playwright test` sit-and-go-start, -empty-seat, -see-results, -finish, -leave, last-config, game-type-choice, table.visual: 34 passed.
- `npm run format`, `npm run lint`, `npm run typecheck`: clean.
- `npm test`: 437 files passed / 11 skipped; 1812 tests passed / 68 skipped. Coverage 90.58% statements, 90.93% lines.
- `npm run playtest -- --game sng --size 9 --hands 10000 --seed 7`: 0 invariant violations.
