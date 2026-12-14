# Changes — TASK-16.1

- `src/bots/bluff.ts` — new: `MAX_BLUFF_OPPONENTS`, `foldShare`, `foldChance`, `breakEvenFoldRate`, `riverBluff` (the river-bluff rule).
- `src/bots/style.ts` — `BLUFF_RULES`, `BluffRule`, `BluffSpec`, `BotStyleData.bluffs` (frozen map) and validation of the optional `bluffs` list.
- `src/bots/styles/tag.json` — the `river-bluff` entry (probability 0.35 with justification).
- `src/bots/tag.ts` — `decideTag` passes postflop advice moves through `riverBluff` when a seeded generator is given.
- `tests/bots/river-bluff.acceptance.test.ts` — new acceptance tests SPEC-01..SPEC-09 (AC#1..AC#8).
- `tests/bots/style.test.ts` — SPEC-10 unit test for the bluffs block problems and frozen empty default.
- `tests/bots/tag-mixing.acceptance.test.ts` — re-pin (TASK-16.1): postflop expectation passes the advice move through `riverBluff` with the same seed.
- `tests/bots/tag-short-handed.acceptance.test.ts` — re-pin (TASK-16.1): same, `botRandom(seed)`.
- `tests/bots/tag-short-handed-river.acceptance.test.ts` — re-pin (TASK-16.1): same, `botRandom(botDecisionSeed(code, view))`.
- `tests/table/sit-and-go-levels.acceptance.test.ts` — re-pin (TASK-16.1): replay words `[12, 1, 2, hand]` → `[13, 1, 2, hand]`.
- `doit/TASK-16.1/changes.md` — this list.
- `doit/TASK-16.1/build-log.md` — build log with test, slow, e2e and `--check-styles` figures.

No new dependencies.
