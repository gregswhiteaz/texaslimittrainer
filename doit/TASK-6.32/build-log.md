# Build log: TASK-6.32

## BUILD (2026-11-30)
- `src/playtest/shards.ts`: added `REPORT_ONLY_LINE_UPS` (five-Maniac line-up). In `strengthLines` its verdict is `REPORTED (REQ-030.2: no pass bar)` and it doesn't change `passed`; shard failures still fail the run. `MILLION_USAGE` `--strength` sentence per spec §5.
- Tests: new `tests/playtest/maniac-report.acceptance.test.ts` (SPEC-01, SPEC-02); new unit `report-only strength line-ups` + usage pin in `tests/playtest/shards.test.ts` (SPEC-06); locked `tests/playtest/million-strength.acceptance.test.ts` re-pinned per D-3 with the Edit tool only (3 expected values + `it` title; no assertion removed).
- `dreams/limit-holdem-trainer/requirements.md`: REQ-030 statement, REQ-030.2 (D-4), fit criterion, changelog 1.20 (SPEC-03). `README.md` "TAG strength" paragraph (still contains `tag-strength.yml`, `npm run playtest:million -- --strength`, `TASK-6.32`).
- Story doc not written: the builder hook reserves `doit/TASK-6.32/story-doc.md` for the docs stage. The docs stage should copy the spec §9 probe table and justifications and the measurements below.
- No change to `src/advice`, `src/bots`, `tests/golden` (`git diff --stat main -- src/advice src/bots tests/golden` empty).

Commands and results:
- `npx vitest run tests/playtest/maniac-report.acceptance.test.ts tests/playtest/million-strength.acceptance.test.ts tests/playtest/shards.test.ts` → 3 files, 13 tests passed.
- `npm run lint` → clean; `npm run typecheck` → clean; `npm run format` → run.
- `npx vitest run tests/golden` → 7 files, 300 tests passed (SPEC-04).
- SPEC-05 measurements, seed 42, 100,000 6-max hands, `npm run playtest -- --hands 100000 --size 6 --seed 42 --lineup <list>` (opt-in, run locally; each exit 0, 100000 hands, 0 invariant violations):
  - five Calling stations: `Bot: User, TAG, seat 1, 100000 hands, 10.93 BB/100, 95% CI 9.76 to 12.09` (lower > 0)
  - five Rocks: `Bot: User, TAG, seat 1, 100000 hands, 5.54 BB/100, 95% CI 5.03 to 6.04` (lower > 0)
  - five Maniacs (REQ-030.2, reported): `Bot: User, TAG, seat 1, 100000 hands, -3.85 BB/100, 95% CI -5.08 to -2.61` (4 min 33 s); AC#1 stays unticked.
  - The Stations/Rocks runs are the exact commands and checks of `tests/playtest/tag-strength.acceptance.test.ts` (status 0, 100000 hands, 0 violations, lower > 0); I ran them directly to capture the TAG rows, which that test doesn't print.
- Style-band runs (seeds 42/7/1234, opt-in slow) not run: no advice, bot or style file changed, so they can't move.
- `npm test` → 462 files passed, 12 skipped; 1888 tests passed, 69 skipped.
- Gate runs 1-2 failed only on scope / changes-list: the task's base_commit is 1981dd52 (TASK-6.12 done), from before the main merge 76f9e69e, so the gate counts all of main's changes (26,633 lines). Own diff vs 76f9e69e outside doit/: 6 files, about 200 lines. Reported in blocked.json (the builder can't edit task state).
