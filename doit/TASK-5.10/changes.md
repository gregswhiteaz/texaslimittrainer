# TASK-5.10 changes

- `src/playtest/sng-check.ts` — new: `SitAndGoCheck` (per-hand sit-and-go structure check: 1,500 starting chips, level per hand number, no busted seat dealt in again, one seat holding every chip at the end), `SitAndGoTally`, `formatSitAndGoLines`.
- `src/playtest/cli.ts` — run mode feeds `SitAndGoCheck` from `onHand`; `--game sng` runs print the `Sit-and-gos:` line (and first problem) after `Invariant violations:`; a structure problem exits 1. `formatReport` gains an optional `checks` text argument. Cash and replay output unchanged.
- `src/playtest/shards.ts` — `--games` flag: `GAME_SHARDS`, `planGameShards` (reuses `planLineUpShards`), `Shard.game`, `shardArgs` emits `--game sng` before `--lineup`, sit-and-go report parsing in `checkReport`/`readShard` (`ShardResult.sitAndGos`), combined report lines (hands by game type, per game/line-up/size, summed `Sit-and-gos:`), parse errors, usage line.
- `.github/workflows/million-lineups.yml` — run line `npm run playtest:million -- --games`; job name updated.
- `tests/ci/million-lineups-workflow.acceptance.test.ts` — locked (TASK-6.9), unlocked per Q-1: expected run line re-pinned to `--games` only.
- `tests/playtest/million-games.acceptance.test.ts` — new acceptance tests for SPEC-01, SPEC-03, SPEC-05.
- `tests/playtest/sng-check.test.ts` — new unit tests for SPEC-02 and `formatSitAndGoLines`.
- `tests/playtest/shards.test.ts` — usage line updates; new `--games parsing and the game shard plan` test (SPEC-06).
- `tests/playtest/cli.test.ts` — sng run now ends with the `Sit-and-gos:` line; cash and replay print none; a structure problem exits 1 (SPEC-04).
- `README.md` — `--games` paragraph under "Million-hand playtest".

No new dependencies.
