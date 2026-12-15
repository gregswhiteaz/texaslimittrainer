# Changes — TASK-16.3

- `src/bots/style.ts` — `BLUFF_RULES` gains `continuation-bet`.
- `src/bots/bluff.ts` — `BLUFF_REASON['continuation-bet']`; new `madeLastPreflopRaise`, `continuationBetTrace` (the c-bet bluff rule, REQ-110.1/.3/.4) and `bluffTrace` (street dispatch: flop c-bet, else river bluff).
- `src/bots/tag.ts` — `decideTagTraced` passes the postflop advice move through `bluffTrace`; doc comment updated.
- `src/bots/styles/tag.json` — `continuation-bet` bluff rule, probability 0.6 (Q-1) with justification.
- `tests/bots/continuation-bet.acceptance.test.ts` — new acceptance test, SPEC-01..SPEC-10 (AC#1..AC#8, REQ-110.5, REQ-110.11).
- `tests/support/cbet-oracle.ts` — new independent oracle `expectedFlopMove` for the flop re-pins (D-3); never calls the c-bet code.
- `tests/bots/style.test.ts` — SPEC-11 unit case: the `continuation-bet` rule parses alongside `river-bluff`.
- `tests/bots/river-bluff.acceptance.test.ts` — re-pin (TASK-16.1 AC#7): problem list now names both bluff rules.
- `tests/bots/tag-mixing.acceptance.test.ts` — re-pin (TASK-6.2): flop moves expected from the c-bet oracle.
- `tests/bots/tag-short-handed.acceptance.test.ts` — re-pin (TASK-7.37/7.46): flop moves expected from the c-bet oracle.
- `tests/playtest/bet-record.acceptance.test.ts` — re-pin (TASK-16.2 AC#1/AC#3): hand 790 seat 4 flop raise, river pot 98, break-even 8/106, fold chance 13/98.
- `doit/TASK-16.3/changes.md`, `doit/TASK-16.3/build-log.md` — work records.

No new dependencies.
