# Changes — TASK-18.2

- `src/advice/ranges.ts` — new `DrawKind`, `BluffHand`, `bluffHand(hole, board)` (Air or Draw-with-kind on a 3/4/5-card board, null for Strong/Pair or a made straight/flush); `MissedDraw` is an alias of `DrawKind`; `missedDrawKind` now goes through `bluffHand` with the same results.
- `src/table/review.ts` — `bluffLabels` walks flop/turn/river, keeps the latest bet/raise street where the hand is Air or Draw, and builds the Air, semi-bluff and missed-draw texts.
- `tests/support/table-scenarios.ts` — new scene `REVIEW_BEN_AIR_FLOP` (Ben Qc 8d bets the flop with Air).
- `e2e/support/table-scenes.tsx` — scene `'review-air-bluff'` in `SCENES` and `REVIEW_SCENES`.
- `e2e/support/table-harness-bundle.ts` — `'review-air-bluff'` in the `TableScene` union.
- `e2e/a11y-sweep.spec.ts` — one additive test `'Hand Review with an air bluff label'` (locked, owner TASK-13.11, unlocked for Q-3).
- `tests/table/bluff-streets.acceptance.test.ts` — new acceptance tests SPEC-01..09.
- `tests/ui/review-air-bluff.acceptance.test.tsx` — new acceptance test SPEC-11.
- `tests/advice/ranges.test.ts` — unit test `bluffHand names air or the draw on each street's board` (SPEC-10).
- `docs/ui/review.md` — "Bluff labels (TASK-18.1, TASK-18.2)" section covers every text with an example; title lists TASK-18.2.

No new dependencies.
