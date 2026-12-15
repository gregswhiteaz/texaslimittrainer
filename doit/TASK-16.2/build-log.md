
## BUILD (blocked)
- Implemented the src changes of spec section 5 (bluff.ts, tag.ts, decide.ts, bet-record.ts, policy.ts, runner.ts).
- `npm run typecheck` fails in locked test tests/playtest/style-bots.acceptance.test.ts:193 (pins PlaytestSeams keys to makePolicy/onAction/engine; spec adds onBet). Wrote blocked.json; stopped before writing the new tests or running npm test / e2e / test:slow / check-styles.

## BUILD (resume after Q-1)
- qa.md Q-1 option 1: `tests/playtest/style-bots.acceptance.test.ts` seam pin now lists `onBet: true` and expects 4 keys (one-line TASK-16.2 comment); no other change.
- Wrote `tests/playtest/bet-record.acceptance.test.ts` (AC#1–AC#5) and `tests/playtest/bet-record.test.ts` (SPEC-07 edges, SPEC-08 traced = action-only incl. draws consumed). Lint fix in runner.ts (`let last` without a useless initial value).
- The SPEC-08 unit test first ran 150 Mixed hands x 4 styles and timed out under full-suite load; cut to 40 hands plus 20 extra TAG seeds per river view, so the bluff path still runs (about 1.3 s alone).
- `npm run lint` pass; `npm run typecheck` pass.
- `npm test`: 543 files passed / 12 skipped; 2130 tests passed / 69 skipped (coverage thresholds met).
- Gate runs build-1..4 failed only because they overlapped my own background vitest / test:slow runs (coverage dir lock, then load timeouts); not code failures.
- `npm run e2e` (alone): 900 passed, 48 skipped.
- `npm run test:slow` (alone): 131 passed, 3 failed = exactly the TASK-16.7-owned ones (tag-short-handed-playtest 3 seats, 4 seats; check-styles-three-seats); left unedited.
- `npm run -s playtest -- --hands 100000 --seed 42 --size 6 --lineup mixed --check-styles`: exit 0, Style check passed, 0 violations. TAG 18.8 / 14.4 / 60.5; Calling station 59.7 / 7.1 / 17.7; Maniac 55.6 / 53.0 / 82.3; Rock 8.4 / 7.0 / 50.0; 40,280 ended at showdown; user seat 1.67 BB/100 (CI 0.76 to 2.58). These equal TASK-16.1's "After" figures.
