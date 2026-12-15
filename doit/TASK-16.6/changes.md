# Changes — TASK-16.6

- `src/playtest/bluff-check.ts` — new: `BluffTally`, `EMPTY_BLUFF_TALLY`, `BluffFigures`, `bluffFigures`, `BluffCheck` (buffers `onBet` records, counts them per hand in `add`, heads-up c-bet spots A-2), `formatBluffReport`.
- `src/playtest/style-check.ts` — exported `countedSeatStyles(hand)` (seat → style mapping extracted from `StyleCheck.add`, D-3); `StyleCheck.add` uses it, behaviour unchanged.
- `src/playtest/cli.ts` — run branch: `BluffCheck` fed by a composed `onBet` (any `seams.onBet` still called first) and `bluffs.add(hand)`; bluff block printed just before the style block. Exit code unchanged.
- `tests/playtest/bluff-report.acceptance.test.ts` — new acceptance test (SPEC-01..SPEC-07).
- `tests/playtest/bluff-check.test.ts` — new unit test (SPEC-08..SPEC-12).
- `tests/playtest/cli.test.ts` — D-5 re-pin of two unlocked `toContain` strings (`'Style stats: '` → `'Bluff stats: '`, commented `// TASK-16.6:`); new SPEC-13 test "replay mode prints no bluff block".
- `docs/stats/style-stats.md` — "In the playtest CLI": bluff figures paragraph (A-1..A-4, `n/a`, "reported, no pass bar").
- `doit/TASK-16.6/changes.md` — this file.
- `doit/TASK-16.6/build-log.md` — build log and the 100k Mixed playtest figures.
- `doit/TASK-16.6/blocked-1.json` — resolved block (locked test conflict, tests/bots/tag-playtest.acceptance.test.ts:60-64); resolution Q-2 in qa.md.
- `tests/bots/tag-playtest.acceptance.test.ts` — Q-2 (recorded deviation from SPEC-13 "passes unedited"): AC#5 in-process seam re-pinned to `makePolicy: (code, _seat, sink) => seededTagPolicy(code, sink)` with a `// TASK-16.6:` comment so the in-process bluff block matches the CLI. No assertion changed; byte-identity check kept.

No new dependencies.
