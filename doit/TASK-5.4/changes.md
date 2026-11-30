# TASK-5.4 changes

- `src/engine/sit-and-go.ts`: has all 10 REQ-008.2 levels in `SIT_AND_GO_LEVELS`. Adds `HANDS_PER_LEVEL` and `sitAndGoLevel(handNumber)`.
- `src/table/session.ts`: `tableLevel(config, handNumber = 1)` returns the live level. New `handStakes(config, handNumber)`. `dealHand` deals at the hand number's level and stores those stakes. `nextHand` moves a sit-and-go's `stakes` to the next hand's level.
- `src/table/session-record.ts`: the session record stores the live `level`. `restoreSession` sets `stakes` from `handsPlayed + 1`.
- `src/table/hand-record.ts`: the hand record stores the live `level` and that level's `stake`.
- `src/table/table-view.ts`: `limitsText(config, handNumber = 1)`. The header and Home's Resume subtitle show the current level's limits.
- `src/playtest/runner.ts`: adds `HandSetup.level` and `HandRecord.level` (sng only). `runPlaytest` counts hands within each sit-and-go and deals each hand at its level. `replayHand` and `replayWithBots` use the record's level.
- `src/playtest/cli.ts`: new `--level <1-10>` replay option (sng only), with usage text, `Options:` echo, errors, and `--level` on the sng `Replay:` line.
- `package.json`: adds `tests/playtest/sit-and-go-levels.acceptance.test.ts` to `test:slow`.
- `tests/engine/sit-and-go.test.ts`: the 10-level schedule check plus SPEC-10 unit cases.
- `tests/playtest/games.acceptance.test.ts`: locked under TASK-1.16 and unlocked with the logged reason. Line 112 now expects `sitAndGoStakes(sitAndGoLevel(hand within its sit-and-go))`, and the stale seed-7 comment is fixed. No assertion was dropped or loosened.
- `tests/playtest/runner.test.ts`: SPEC-11 cases.
- `tests/playtest/cli.test.ts`: USAGE pin updated for `[--level <1-10>]`, plus SPEC-12 cases.
- `tests/table/sit-and-go-levels.acceptance.test.ts`: new (SPEC-01..05, 07, 09).
- `tests/playtest/sit-and-go-levels.acceptance.test.ts`: new (SPEC-06, SPEC-08). The 10,000-hand runs need `TLH_SLOW_TESTS=1`.
- `doit/TASK-1.16/state.json`: written by `doit.py unlock` (the lock record for the games test).
- `e2e/sit-and-go-see-results.spec.ts`: unlocked under TASK-5.8 (qa.md Q-4). The BUST seed is now user 120 / seat 6 4,880, so at level 3 the user makes full calls (no short all-in button) preflop and on the flop, then busts 3rd of 6. Comment updated. All assertions unchanged.
- `tests/ui/sit-and-go-see-results.acceptance.test.tsx`: unlocked under TASK-5.8 (Q-4). `BUST_SEED` re-pinned to match the e2e seed.
- `e2e/sit-and-go-leave.spec.ts`: unlocked under TASK-5.11 (Q-4). The mid-hand seed now puts seat 4 on 40 and seat 6 on 7,460. At level 4, seat 6 still has to act after the user folds, so "Folded" shows before the hand ends. The seat-4 `startingStack` pin follows the seed (40). All results (2nd of 6, final stacks, winner seat 6) are unchanged. Comments updated.
- `doit/TASK-5.8/state.json`, `doit/TASK-5.11/state.json`, and the TASK-5.8/TASK-5.11 backlog task files: written by the Q-4 unlock.
- `doit/TASK-5.4/blocked.json`: deleted (the block is resolved).

No new dependencies.
