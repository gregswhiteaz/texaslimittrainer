# Changes — TASK-16.14

- `src/bots/styles/calling-station.json` — `bluffs`: continuation-bet, semi-bluff and river-bluff at probability 0, each justified (A-4). No `bluffFactors` (A-2).
- `src/playtest/bluff-check.ts` — `ForbiddenBluff` gains `semiBluffs` (label `semi-bluffs`); new exported `NO_BLUFFS` (Calling station → c-bet bluffs, semi-bluffs, river bluffs). `FORBIDDEN_BLUFFS` unchanged.
- `src/playtest/cli.ts` — check-mode `extraOutside` also gets `judgeForbiddenBluffs(bluffs.tallies(), NO_BLUFFS)`; `--check-styles` help clause ", and the Calling station never bluffs".
- `tests/bots/calling-station-bluff.acceptance.test.ts` — new: SPEC-01, SPEC-02, SPEC-03.
- `tests/playtest/calling-station-bluff-profile.acceptance.test.ts` — new: SPEC-04, SPEC-05, SPEC-06.
- `tests/playtest/bluff-check.test.ts` — unit: SPEC-08 (`semi-bluffs` label, `NO_BLUFFS`, no limits line).
- `tests/playtest/cli.test.ts` — help-line strings (SPEC-09).
- `tests/bots/style.test.ts` — re-pin: Calling station `bluffs.size` 3 (unit).
- `tests/bots/semi-bluff.acceptance.test.ts` — locked re-pin (TASK-16.4): Calling station semi-bluff probability 0.
- `tests/bots/continuation-bet.acceptance.test.ts` — locked re-pin (TASK-16.3): Calling station continuation-bet probability 0.
- `tests/bots/river-bluff.acceptance.test.ts` — locked re-pin (TASK-16.1): Calling station river-bluff probability 0.
- `docs/stats/style-stats.md` — bluff-limits paragraph covers the Calling station (SPEC-11).
- `doit/TASK-16.14/changes.md`, `doit/TASK-16.14/build-log.md` — work records.
- No new dependencies.
