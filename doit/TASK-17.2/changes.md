# Changes — TASK-17.2

- `src/advice/ranges.ts` — `narrowRange(…, 'bet', P)` on a 5-card board counts only Strong and Pair as value and picks the ⌊k ÷ (P + 1)⌋ bluffs from Air and Draw together (airKey order); `estimateOpponentRanges` passes P for river bets too; `KEEP` and `narrowRange` doc comments updated, the "until TASK-17.2" comment removed.
- `tests/advice/river-bluff-share.acceptance.test.ts` — new: SPEC-01..SPEC-07 (AC#1..AC#7), including the `estimateOpponentRanges` spy for bot/hint parity and the 30-observed-hands bot check.
- `tests/advice/bluff-share.test.ts` — D-3 / SPEC-08: the TASK-17.1 river unit test rewritten to the river bluff share (P-aware expectation, ≥ 1 Air or Draw kept, Strong/Pair count unchanged, all-busted river range narrows to nothing).
- `tests/golden/postflop-spots.json` — D-2: `fr-river-utg-call-aks` → `fr-river-utg-call-77` (hole cards 7s 7d, justification rewritten); `fr-river-utg-fold-jts` river card 2s → 9s (id kept).
- `docs/advice/golden-spots.md` — new section "Changes from TASK-17.2 (river bluff share)" with both re-authored spots and reasons (A-5).
- `docs/advice/range-model.md` — river table row, "The river bluff share" paragraph, worked river example (5h3h five high), "Who uses it" says bots and hints share the narrowing (SPEC-10).
- `docs/advice/postflop-rules.md` — bet ranges on every street include the bluff share, missed draws on the river (SPEC-10).
- `tests/bots/calling-station.acceptance.test.ts` — D-4 re-pin: Example B now point 29 = fold[29] (flop 6d 9c), code/cards/decision index/seed/draw updated.
- `tests/bots/maniac.acceptance.test.ts` — D-4 re-pin: Example H now point 235 = call[28] (same 8s 8d river view), code/seed/draw updated.
- `tests/playtest/games.acceptance.test.ts` — D-4 / A-6 re-pin: AC#7 seed 45 → 47.
- `tests/playtest/cli.test.ts` — D-4 re-pin: seed 42's first Mixed 6-max replacement at hand 42 (`['41', 0], ['42', 1]`).
- `e2e/review.spec.ts` — D-6 re-pin: River entry grade Major → Minor error and 4th badge colour rgb(163, 21, 28) → rgb(154, 91, 0).
- `doit/TASK-17.2/changes.md` — this list.
- `doit/TASK-17.2/build-log.md` — build log with playtest, test, slow-test and e2e results.

No new dependencies.
