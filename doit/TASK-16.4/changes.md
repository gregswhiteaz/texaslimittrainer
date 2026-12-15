# Changes — TASK-16.4

- `src/bots/style.ts` — `BLUFF_RULES` gains `'semi-bluff'`.
- `src/bots/bluff.ts` — `BLUFF_REASON['semi-bluff']`; new `checkedThisStreet` and `semiBluffTrace`; `bluffTrace` dispatch (flop: c-bet then semi-bluff; turn: semi-bluff; river: river bluff).
- `src/bots/tag.ts` — doc comment of `decideTag` names the semi-bluff.
- `src/bots/styles/tag.json` — `semi-bluff` rule, probability 0.3 with justification (D-1).
- `tests/bots/semi-bluff.acceptance.test.ts` — new acceptance test (SPEC-01..SPEC-10).
- `tests/support/semi-bluff-oracle.ts` — new independent oracle `expectedSemiBluffMove` for the re-pins (D-3).
- `tests/bots/style.test.ts` — SPEC-11 unit case (semi-bluff rule parses).
- `tests/bots/river-bluff.acceptance.test.ts` — re-pin (TASK-16.1): AC#7 problem list gains the semi-bluff entry.
- `tests/bots/tag-mixing.acceptance.test.ts` — re-pin (TASK-6.2): flop/turn expectations pass through the semi-bluff oracle.
- `tests/bots/tag-short-handed.acceptance.test.ts` — re-pin (TASK-7.37/7.46): same expression with `engine`.
- `tests/bots/continuation-bet.acceptance.test.ts` — re-pin (TASK-16.3): REQ-110.5 compares with the semi-bluff oracle.
- `tests/bots/maniac.acceptance.test.ts` — re-pin (TASK-6.4/6.25): examples A, D, E, H moved points.
- `tests/playtest/games.acceptance.test.ts` — re-pin (TASK-1.16): AC#7 seed 47 → 48.
- `tests/table/lone-fold-stats.acceptance.test.ts` — re-pin (TASK-15.2): hand-3 words `[0x9e3779b9, 1, 2, 103]`; v1.0.0 fixture untouched.
- `tests/table/bot-turn.test.ts` — unlocked unit fix: later-streets loop uses the seeded `decideTag` as `stepBot` does.
- `doit/TASK-16.4/build-log.md` — build log and measurements.

No new dependencies.
