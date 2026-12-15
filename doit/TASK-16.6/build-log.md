# Build log — TASK-16.6

## BUILD
- New `src/playtest/bluff-check.ts` (tally, figures, formatter, heads-up c-bet spot rule A-2); `countedSeatStyles` extracted in `style-check.ts` (D-3); CLI run branch wiring (composed `onBet`, `bluffs.add`, block before `Style stats:`).
- Tests: new `tests/playtest/bluff-report.acceptance.test.ts` (7 tests, ~23 s alone), new `tests/playtest/bluff-check.test.ts` (5 tests), `tests/playtest/cli.test.ts` D-5 re-pin of the two unlocked strings + SPEC-13 replay test. Docs paragraph in `docs/stats/style-stats.md`.

## Commands (strictly one at a time)
- `npx vitest run tests/playtest/bluff-check.test.ts`: 5 passed.
- `npx vitest run tests/playtest/bluff-report.acceptance.test.ts tests/playtest/cli.test.ts`: 22 passed (23.3 s).
- `npm run format`, `npm run lint`, `npm run typecheck`: clean.
- `npm test`: 549 files passed, 2 failed (12 skipped); 2187 tests passed, 2 failed (69 skipped).
  - `bluff-report.acceptance` AC#6: 70.5 s under full-suite load vs 60 s timeout → raised the file's heavy-test timeout to 240 s (no assertion change).
  - `tests/bots/tag-playtest.acceptance.test.ts` AC#5 (locked): `:64` byte-identity of real CLI stdout vs in-process `main` with `makePolicy: (code) => seededTagPolicy(code)` (`:60`). The seam drops the sink, so the in-process run has no bet records and prints zero bluff counts. Not fixable within the spec → `doit/TASK-16.6/blocked.json` (recommended: re-pin the seam to `(code, _seat, sink) => seededTagPolicy(code, sink)`).
- Slow suite and e2e not run (blocked before them).

## Mixed 6-max `--check-styles` (seed 42, 100,000 hands) — exit 0, "Style check: passed", 0 invariant violations, 3 min 4 s
`npm run -s playtest -- --hands 100000 --seed 42 --size 6 --lineup mixed --check-styles`

| Figure (VPIP / PFR / aggression) | TASK-16.5 after | This run |
|---|---|---|
| TAG | 18.8 / 14.4 / 63.2 | 18.8 / 14.4 / 63.2 |
| Calling station | 59.7 / 7.1 / 16.6 | 59.7 / 7.1 / 16.6 |
| Maniac | 55.6 / 53.0 / 81.2 | 55.6 / 53.0 / 81.2 |
| Rock | 8.4 / 7.0 / 49.1 | 8.4 / 7.0 / 49.1 |
| Ended at showdown | 39,840 | 39,840 |
| User seat (TAG) BB/100 | 1.58 (CI 0.65 to 2.50) | 1.58 (CI 0.65 to 2.50) |

Bot play is unchanged. New bluff lines:
```
Bluffs: TAG, continuation-bet bluffs 2810, semi-bluffs 1658, river bluffs 1174, river bluff share 11.3% (1174/10383), heads-up c-bet rate 72.2% (5914/8186), pure bluffs won without showdown 23.3% (928/3984), mean break-even fold rate 19.8% (reported, no pass bar)
Bluffs: Calling station, continuation-bet bluffs 0, semi-bluffs 0, river bluffs 0, river bluff share 0.0% (0/5759), heads-up c-bet rate 6.2% (68/1104), pure bluffs won without showdown n/a, mean break-even fold rate n/a (reported, no pass bar)
Bluffs: Maniac, continuation-bet bluffs 0, semi-bluffs 0, river bluffs 0, river bluff share 0.0% (0/16893), heads-up c-bet rate 69.2% (16523/23880), pure bluffs won without showdown n/a, mean break-even fold rate n/a (reported, no pass bar)
Bluffs: Rock, continuation-bet bluffs 0, semi-bluffs 0, river bluffs 0, river bluff share 0.0% (0/1688), heads-up c-bet rate 18.9% (413/2183), pure bluffs won without showdown n/a, mean break-even fold rate n/a (reported, no pass bar)
```

## BUILD (continued after block, Q-2)
- `tests/bots/tag-playtest.acceptance.test.ts`: AC#5 seam re-pinned to `makePolicy: (code, _seat, sink) => seededTagPolicy(code, sink)` with a `// TASK-16.6:` comment (Q-2, recorded deviation from SPEC-13 "passes unedited"). No assertion touched; byte-identity check unchanged.
- `npx vitest run tests/bots/tag-playtest.acceptance.test.ts`: 2 passed, 1 skipped.
- `npm run format`, `npm run lint`, `npm run typecheck`: clean.
- Suites, strictly one at a time:
  - `npm test`: exit 0, all passed (coverage: statements 91.15%, branches 91.29%, functions 87.75%, lines 91.59%).
  - `npm run e2e`: 904 passed, 48 skipped (3.3 min), exit 0.
  - `TLH_SLOW_TESTS=1 npm run test:slow`: 32 files passed / 1 failed; 133 tests passed / 1 failed (1097 s). The only failure is the expected `tests/playtest/check-styles-three-seats.acceptance.test.ts` (TASK-16.7), not edited.
