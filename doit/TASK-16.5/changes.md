# Changes — TASK-16.5

- `src/bots/style.ts` — `BLUFF_FACTORS`, `BluffFactor`, `BluffFactorSpec`, `BotStyleData.bluffFactors`; parses and validates the optional `bluffFactors` list (D-1), frozen like `bluffs`.
- `src/bots/bluff.ts` — new `isScareCard`, `actsLast`, `bluffProbability`; the river-bluff, c-bet and semi-bluff rolls use `bluffProbability(view, rule.probability, style)`; rule doc comments updated.
- `src/bots/styles/tag.json` — `bluffFactors`: `scare-card` 1.5 and `acting-last` 1.3 with justifications (D-2).
- `src/bots/tag.ts` — doc comment of `decideTag` names the factors.
- `tests/bots/bluff-factors.acceptance.test.ts` — new acceptance test (SPEC-01..SPEC-12).
- `tests/bots/bluff-factors.test.ts` — new unit test `actsLast` (SPEC-16), cross-checked with the oracle.
- `tests/bots/style.test.ts` — SPEC-13 unit case `bluffFactors` (parser problems, empty default, frozen map).
- `tests/support/bluff-factor-oracle.ts` — new independent oracle (`expectedScareCard`, `expectedActsLast`, `expectedBluffProbability`); never imports `src/bots/bluff.ts` (D-3).
- `tests/support/cbet-oracle.ts` — roll against `expectedBluffProbability(view, CBET_PROBABILITY)` (D-3).
- `tests/support/semi-bluff-oracle.ts` — roll against `expectedBluffProbability(view, SEMI_BLUFF_PROBABILITY)` (D-3).
- `tests/table/sit-and-go-levels.acceptance.test.ts` — locked re-pin (TASK-5.4, Q-2): replay words `[13, 1, 2, hand]` → `[26, 1, 2, hand]`, commented `// TASK-16.5:`; no assertion changed.
- `doit/TASK-16.5/changes.md` — this file.
- `doit/TASK-16.5/build-log.md` — build log and playtest figures.

No new dependencies.
