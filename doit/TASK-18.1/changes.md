# Changes — TASK-18.1

- `src/advice/ranges.ts` — new exported `MissedDraw` type and `missedDrawKind(hole, board)` (Draw class on a 5-card board that missed; reuses `classifyCombo`, `hasFlushDraw`, `hasOpenEnder`, `hasStraight`).
- `src/table/review.ts` — `BluffLabel` type and pure `bluffLabels(hand)` (shown bots that bet/raised the river with a missed draw, seat order).
- `src/ui/table/ReviewPanel.tsx` — optional `bluffs` prop rendered as `<p class="review-bluff">` lines after the shown list.
- `src/ui/table/Table.tsx` — `reviewHeader` also returns `bluffs`.
- `src/ui/styles.css` — `.review-bluff` rule.
- `tests/support/table-scenarios.ts` — scenes `REVIEW_BEN_BLUFFS`, `REVIEW_BEN_BLUFF_FOLDED_TO`, `REVIEW_USER_BLUFFS`.
- `e2e/support/table-scenes.tsx` — scene `'review-bluff'` (opens the review).
- `e2e/support/table-harness-bundle.ts` — `'review-bluff'` in `TableScene`.
- `tests/table/bluff-labels.acceptance.test.ts` — new acceptance tests SPEC-01, 02, 04, 05, 06, 07; FIX round 1 added the checked/called-river no-label case (`withRiver` helper).
- `tests/ui/review-bluff.acceptance.test.tsx` — new acceptance tests SPEC-08, 09.
- `tests/advice/ranges.test.ts` — unit test for `missedDrawKind` (SPEC-03).
- `e2e/review-bluff.spec.ts` — new Playwright journey (SPEC-10).
- `e2e/a11y-sweep.spec.ts` — locked (owner TASK-13.11, unlocked by orchestrator); one additive test `'Hand Review with a bluff label'` (SPEC-11, Q-2).
- `docs/ui/review.md` — "Bluff labels (TASK-18.1)" section; title lists TASK-18.1.

No new dependencies.
