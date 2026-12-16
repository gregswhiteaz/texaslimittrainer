# TASK-16.12 changes

- `src/playtest/bluff-check.ts` — `pureBluffProfit` flag on `JudgedBluffBands` entries; new `judgePureBluffProfit` (REQ-112.1 `Outside band:` line); flagged styles' `Bluffs:` line ends with the REQ-112.1 pass-bar suffix.
- `src/playtest/cli.ts` — TAG on the all-TAG 6-max cash `--check-styles` run gets `pureBluffProfit: true`; `judgePureBluffProfit` joins `extraOutside`; `--check-styles` help clause names REQ-112.1 and "(REQ-027, REQ-111, REQ-112)".
- `tests/playtest/tag-bluff-profit.acceptance.test.ts` — new acceptance tests SPEC-01, SPEC-03, SPEC-04, SPEC-05, SPEC-06.
- `tests/playtest/bluff-check.test.ts` — unit tests SPEC-02, SPEC-08.
- `tests/playtest/tag-bluff-profile.acceptance.test.ts` — locked (TASK-16.7) re-pin of `tagBluffLine` suffix (`:56`) to the pass-bar suffix, one-for-one (spec §10).
- `tests/playtest/cli.test.ts` — help-line re-pins (`:116`, `:635`) for the new `--check-styles` clause.
- `docs/stats/style-stats.md` — bluff-figures paragraph describes the REQ-112.1 pass bar; TASK-16.12 sentence updated.

No new dependencies.
