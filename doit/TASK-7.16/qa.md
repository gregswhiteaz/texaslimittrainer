# TASK-7.16 Q&A (autopilot, 2026-11-30)

No ask items: the ACs fix the label text exactly. Showing the label on screen belongs to TASK-8.4 and TASK-9.9. A-1 (table size means the dealt-in seats) is flagged for review.

## Q-1 (raised in build) Type-only edit to the locked tests/ui/review-numbers.acceptance.test.tsx
`Recommendation` gains the required `approximateLabel`. Lines 216-218 cast `recommend(...)` to `PreflopRecommendation` and then pass it to `hintCard(Recommendation)`, so tsc fails.
Recommended: change the cast on line 216 to `as Recommendation & PreflopRecommendation`. This is one line, type-only, and changes no assertion.
**Answer: auto-accepted (recommended).** Listed for the user's review.

## Q-2 (raised in build) Re-pin locked tests that deep-compare recommend() to the bare recommendation
Files: tests/advice/table-sizes.acceptance.test.ts:219 and tests/advice/postflop.test.ts:567,570.
Recommended: unlock both under their owners. Change only those comparisons so the expected value is the bare recommendation plus `approximateLabel: approximateLabel(view.players.length)`. The comparisons stay as strict as before and the assert count does not change.
**Answer: auto-accepted (recommended).** Listed for the user's review.
