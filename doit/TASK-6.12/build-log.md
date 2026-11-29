# TASK-6.12 build log

## BUILD (2026-11-28)
- Added `seatStyleList`, `PlaytestOptions.seatStyles` (busted bots replaced in cash, condition now `seats !== undefined && rules.rebuy`),
  per-seat `--lineup` lists in the playtest CLI (run and replay, echo, list and `--styles` errors, USAGE), `mergeTally`,
  and the million tool's `--strength` mode (plan, `parseBotRows`, `poolStrength`, pooled/verdict lines, exit code).
- New workflow `.github/workflows/tag-strength.yml` (dispatch only); `test:slow` lists the slow strength test; README section.
- Tests: 4 new acceptance files (SPEC-01/03/04/05/09/10/11/14/15) and unit cases in cli, shards, winrate, lineup, runner tests.
  Updated the unlocked USAGE pins in `tests/playtest/cli.test.ts` and `tests/playtest/shards.test.ts`, and existing
  `parseMillionArgs` expectations gained `strength: false`.
- Note (SPEC-08): the runner unit case uses seed 0, not seed 3 — seed 3 busts no Maniac within 50 hands at size 3, so it
  could not show replacement; seed 0 does (1 replacement). Everything else as specified.

Commands and results:
- `npm run format` — clean; `npm run lint` — pass; `npm run typecheck` — pass.
- `npm test` — exit 0: 373 files passed, 11 skipped; 1629 tests passed, 62 skipped (coverage thresholds held).
- `npm run playtest -- --hands 10000 --size 6 --seed 42 --lineup tag,maniac,maniac,maniac,maniac,maniac` — exit 0,
  `Invariant violations: 0`, TAG -2.46 BB/100, 95% CI -6.43 to 1.52 (matches the spec §9 diagnosis run), 80 bots replaced.
- `grep -rn "fetch(\|XMLHttpRequest\|WebSocket" src/playtest src/bots` — nothing found.
- AC#1, run once (spec §9): `npm run playtest -- --hands 100000 --size 6 --seed 42 --lineup tag,calling-station,calling-station,calling-station,calling-station,calling-station`
  — exit 0, `Hands played: 100000`, `Invariant violations: 0`, `Bots replaced: 556`,
  `Bot: User, TAG, seat 1, 100000 hands, 10.91 BB/100, 95% CI 9.74 to 12.07` — lower bound 9.74 > 0, PASS.
  Wall time 15 min 47 s on this machine (alongside a concurrent `npm test`).
- Not re-run here: the Rocks 100k (spec §9: TAG 5.54, CI 5.03 to 6.04, PASS) and the Maniac 100k (spec §9: TAG -3.85,
  CI -5.08 to -2.61, FAIL; bar moved to TASK-6.32). No tuning done.
- `python3 doit.py gate TASK-6.12 --phase build` — PASS (#1): tests, lint, typecheck ok; scope warns 1076 lines / 17 files vs 900 / 12 (most of it is tests); acceptance tests locked.
