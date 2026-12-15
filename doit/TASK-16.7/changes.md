# Changes — TASK-16.7

- `src/playtest/style-check.ts` — optional `riverBluffShare` / `headsUpCbetRate` on `StyleBands`; `STYLE_BANDS.TAG` gets `[8, 20]` / `[60, 80]` (D-2); `bandText` exported; `formatStyleReport` takes `extraOutside` lines and counts them in its verdict (D-3).
- `src/playtest/bluff-check.ts` — `JudgedBluffBands`, `judgeBluffBands` (A-3 rounding, inclusive edges, n/a outside) and `formatBluffReport(tallies, judged)` printing ` (band lo-hi%)` after a judged figure.
- `src/playtest/cli.ts` — judges TAG's bluff bands only on all-TAG `--size 6` cash `--check-styles` runs (A-1) and passes the Outside band lines to the style report; `--check-styles` help line (Q-2).
- `src/bots/styles/tag.json` — river-bluff and continuation-bet justifications gain a clause naming their band (A-2); values unchanged (D-1).
- `tests/playtest/tag-bluff-profile.acceptance.test.ts` — new acceptance tests SPEC-01..SPEC-05, SPEC-10.
- `tests/playtest/bluff-check.test.ts` — unit tests SPEC-06, SPEC-07 plus band-edge/ordering cases.
- `tests/playtest/cli.test.ts` — help-line re-pin (SPEC-08, D-4).
- `tests/playtest/check-styles-three-seats.acceptance.test.ts` — user-approved Q-1 re-pin (D-5): `> 65` becomes `>= 45`, comment replaced.
- `package.json` — `test:slow` lists the new acceptance test.
- `docs/stats/style-stats.md` — bluff bands paragraph; 3-seat TAG aggression sentence updated to 62.0% (SPEC-15).
- `doit/TASK-16.7/changes.md`, `doit/TASK-16.7/build-log.md` — doit work records.

No new dependencies.
