# TASK-4.5 Q&A (autopilot, 2026-11-29)

## Q-1 (AC#8) Does the "This street $X" line stay now that the chips in front of each seat show the amount?
Recommended (a): remove the visible line and keep the same words as screen-reader text in the seat. The inner `<span data-part="street">` keeps no attributes. On screen the amount then appears once, next to the chips. No locked tests need editing.
**Answer: auto-accepted (recommended).** Listed for the user's review.

**Caveat for the reviewer and judge:** two locked e2e checks assert `toBeVisible()` on that text: `e2e/table-display.spec.ts:179` (TASK-3.3/10.2) and `e2e/money-format.spec.ts:24` (TASK-3.19). They will keep passing only because Playwright counts 1×1 px visually-hidden text as visible. What they were meant to check is that the street amount is shown to the user. The new chip-marker amount checks now cover that, and the reviewer and judge should confirm they do.

## A-4 (user-visible, recorded): AC#4 wording vs the engine
When everyone folds to Ava's $8 turn bet, the engine returns the uncalled $8 to Ava. Her won pill shows "$12", the pot she won, which matches the band's "Ava wins $12". Her stack rises by $12, from $156 at the start of the turn to $168. The bet goes back into her stack rather than appearing as chips.
