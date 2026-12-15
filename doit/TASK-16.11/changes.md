# Changes — TASK-16.11

- `tests/playtest/bluff-replay.acceptance.test.ts` — new acceptance test (SPEC-01, SPEC-02): 1,000 Mixed 6-max hands replayed with `replayWithBots`; every bluff checked in the original, the replay and the app's bot worker path.
- `tests/playtest/v110-deals.acceptance.test.ts` — new acceptance test (SPEC-03, SPEC-04): v1.1.0 replay codes deal the same hole cards and board, also against today's Mixed bots.
- `tests/storage/v110-stored-data.acceptance.test.ts` — new acceptance test (SPEC-05..SPEC-08): v1.1.0 stored data opens with no migration step, reads back with the v1.1.0 values and is left unchanged.
- `tests/support/v110-compat.ts` — new shared helper (D-4): `checkOrCall`, `dealToRiver`, `storedReads`, `dumpStores`, `seedStores`; also used (copied) by the one-off capture at tag v1.1.0.
- `tests/fixtures/v1.1.0/deals.json` — fixture captured at `4254c346` (40 deals, single line).
- `tests/fixtures/v1.1.0/stored-data.json` — fixture captured at `4254c346` (raw store dump plus the shown values, single line).
- `.prettierignore` — added `tests/fixtures` (A-3).
- `docs/storage/migrations.md` — "v1.1.0 stored data" section: the test and when it must be re-pinned.
- `docs/storage/hand-records.md` — paragraph: stored replay codes deal the same cards in later versions; the v1.1.0 deals test.
- `doit/TASK-16.11/changes.md` — this file.
- `doit/TASK-16.11/build-log.md` — build log, fixture capture and timings.

No new dependencies. No `src/` change.
