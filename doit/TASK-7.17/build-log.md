## BUILD (TASK-7.17)
- Added `SHORT_STACK_NOTE` (explanations.ts), `SHORT_STACK_BIG_BETS` + `shortStackNote()` + optional `Recommendation.shortStackNote` (recommend.ts), the short all-in call pot rule (postflop.ts, only when `callAmount < owed`), and doc updates (postflop-rules.md Pot, explanations.md "Not in the explanation").
- New tests: `tests/advice/short-stack-note.acceptance.test.ts` (6), `tests/advice/short-all-in.acceptance.test.ts` (2), `tests/advice/short-stack-note.test.ts` (2) — all pass. AC#7 needed no code change (A-4), confirmed over all 1,326 combos.
- `npm run format` done; `npm run lint` clean; `npm run typecheck` clean.
- `npm test`: 433 files passed / 11 skipped; 1790 tests passed / 66 skipped. No existing test edited or failing; no pinned bot or golden outcome changed.
- `npm run -s playtest -- --game sng --size 9 --hands 10000 --seed 7 --check-advice`: exit 0, `Advice check: 76669 decision points, 0 mismatches`, `Invariant violations: 0`.
