# Changes — TASK-17.1

- `src/advice/ranges.ts` — `narrowRange` gains optional `potInBets` (bet only: keeps the first ⌊k ÷ (P + 1)⌋ Air combos by the A-4 order); new exported `potInBetsBefore(view, seat, street)`; `estimateOpponentRanges` passes P for flop and turn bets (river unchanged).
- `tests/advice/bluff-share.acceptance.test.ts` — new: SPEC-01..07, SPEC-09 (AC#1..AC#8).
- `tests/advice/bluff-share.test.ts` — new: SPEC-08, SPEC-12, SPEC-13.
- `docs/advice/range-model.md` — narrowing table bet rows (flop/turn vs river), "The balanced bluff share" rule paragraph, worked-example bet bullet (SPEC-11).
- `docs/advice/postflop-rules.md` — "They never bluff" sentence replaced: the hero's bets stay value only, opponents' flop/turn bet ranges include the balanced bluff share (SPEC-11).
- `docs/advice/golden-spots.md` — new section "Changes from TASK-17.1 (balanced bluff share)" listing the 7 re-authored postflop spots, the gutshot graded example and the trips graded example (Id kept, Q-6) with reasons (SPEC-09, Q-5).
- `tests/golden/postflop-spots.json` — 7 fold spots re-authored (Q-1, Q-5): 4 new hole cards (62s, k8s; 96s and 32s with a line change), 2 board changes with the id kept (fr-flop-btn-fold-66, fr-river-utg-fold-jts), 1 line change with the id kept (6max-turn-utg-fold-a7s); justifications updated.
- `tests/golden/graded-examples.json` — gutshot example re-authored: hole cards Td 4c, margin 8.4, justification names the ten (Q-2); trips example margin re-pinned 29 → 29.2 (Q-6).
- `tests/golden/graded-lines.acceptance.test.ts` — Q-2 re-pin of the gutshot row (Td 4c, 8.4); Q-6 re-pin of the trips row margin (29 → 29.2).
- `tests/advice/size-ranges.acceptance.test.ts` — Q-3 re-pin: `expectOpponent` compares a flop bet with the P-aware narrowing.
- `tests/advice/small-table-ranges.acceptance.test.ts` — Q-3 re-pin: same as above.
- `tests/advice/ranges.test.ts` — Q-3 re-pin: P-aware flop-bet expectation; the river-view fixture's CO now re-raises the flop so the turn check still empties the range (A-5 skip kept).
- `tests/advice/postflop-ranges.test.ts` — Q-3 re-pin: heads-up and five-seat flop-bet expectations use the P-aware narrowing.
- `tests/advice/postflop-calling-run.test.ts` — Q-3 re-pin: the TASK-7.39 spot's BB now raises the flop (a raise range has no Air), keeping the identical-calling-range precondition.
- `tests/bots/calling-station.acceptance.test.ts` — Q-3 re-pin: Example B now point 286 = fold[106] (same 6d 8h flop hand), code/seed/draw updated.
- `tests/bots/maniac.acceptance.test.ts` — Q-3 re-pin: Examples C (call[22]), D (point 188) and H (point 98) re-pinned to the views now collected.
- `tests/playtest/cli.test.ts` — Q-3 re-pin: seed-42 first replacement now at hand 18.
- `tests/table/hinted.acceptance.test.ts` — Q-3 re-pin: junk deck now user 3c 2c on Ah Ks 8d so the hinted call is still ≥ 10 points short.
- `tests/table/next-hand.acceptance.test.ts` — Q-3 re-pin: hand-43 seat-2 stack 62 → 70.
- `tests/ui/review-numbers.acceptance.test.tsx` — Q-3 re-pin: equity strings 37.1 → 40.2, 28.3 → 30.1, 54.5 → 55.7, 34.4 → 37.0, 33.7 → 36.3.
- `e2e/review.spec.ts` — Q-8 re-point: the 'after a played hand…' test now deals replay code 9e3779b9 00000001 00000002 00000139 (`REVIEW_WORDS`, TASK-17.1 comment), whose check/call hand still grades Preflop Major / Flop Fold Minor / Turn Major / River Major with Cal winning $50; only the board cards in `PINNED_ENTRIES` changed (Qs Js 8c, Qh, Kc). No assertion removed; grades, badge colours, winner line and hand-2 stacks unchanged.
- `doit/TASK-17.1/blocked.json` — round 1: SPEC-09 / D-3 (resolved by Q-5); round 2: SPEC-10 trips graded example margin 29 → 29.2 and the denied check-styles-three-seats re-pin.
- `doit/TASK-17.1/build-log.md` — build notes, re-pin list, playtest and slow-test figures.
- `doit/TASK-17.1/changes.md` — this list.

- `tests/playtest/check-styles-three-seats.acceptance.test.ts` — NOT edited (Q-7): aggression 62.1 is now the third expected opt-in slow failure (with the 2 WTSD files); TASK-16.7 owns restoring it.

No new dependencies.
