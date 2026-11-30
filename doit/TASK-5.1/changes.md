# TASK-5.1 changes

- `src/engine/sit-and-go.ts` — new: the sit-and-go table definition (`SIT_AND_GO_STARTING_CHIPS`, frozen one-level `SIT_AND_GO_LEVELS`, `sitAndGoStakes(level)`).
- `src/engine/hand.ts` — `GameType`; optional `HandConfig.gameType`/`level`, validated after `validate` (`Invalid game type` / `Invalid level`); `HandState.gameType`/`level` set on the dealt state.
- `src/engine/player-view.ts` — `PlayerView.gameType`/`level`, copied by name in `playerView`.
- `src/table/session.ts` — `GameType` re-exported from the engine; `SIT_AND_GO_STARTING_CHIPS` re-exported and `SIT_AND_GO_LEVEL_1` derived from the engine schedule; new `tableLevel`; `dealHand` passes game type and level.
- `src/playtest/runner.ts` — `SNG_STAKES`/`SNG_STARTING_CHIPS` removed; `GameRules.gameType`/`level`; `GAMES.sng` reads the engine module; `playHand` and `replayHand` pass game type and level.
- `package.json` — `tests/playtest/sit-and-go-playtest.acceptance.test.ts` added to `test:slow`.
- `tests/engine/player-view.acceptance.test.ts` — (unlocked under TASK-1.5) `gameType`/`level` added to `VIEW_KEYS` and `gameType: 'cash', level: null` to the expected view. No other assertion changed.
- `tests/playtest/runner.test.ts` — `SNG_*` imports replaced with the engine constants; `GAMES.sng` expectation gains `gameType`/`level`.
- `tests/engine/sit-and-go.test.ts` — new unit tests (SPEC-07, SPEC-08, SPEC-09).
- `tests/table/sit-and-go-start.acceptance.test.ts` — new acceptance tests (SPEC-02, SPEC-03, SPEC-06a).
- `tests/playtest/sit-and-go-playtest.acceptance.test.ts` — new acceptance tests (SPEC-04, SPEC-05, SPEC-06b/c, SPEC-10); 10,000-hand variants behind `TLH_SLOW_TESTS=1`.
- `e2e/sit-and-go-start.spec.ts` — new Playwright test (SPEC-01).

No new dependencies.
