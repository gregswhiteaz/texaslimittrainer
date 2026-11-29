# TASK-3.17 Q&A (autopilot, 2026-11-29)

## Q-1 Stats button accessible name and form (D-1)
Recommended: each bot seat gets a native `<button class="seat-stats-target" aria-expanded>` laid over the whole seat. It is named "<Name>'s stats" (for example "Ben's stats"), and the name is visually hidden text.
**Answer: auto-accepted (recommended).** Listed for the user's review.

## Q-2 Keyboard behaviour (D-2)
Recommended:
- Tab focus alone opens nothing.
- Enter or Space toggles the panel and pins it, as a tap does.
- Escape on the focused button closes the panel, and focus stays on the button.
- Focus leaving the button closes that seat's panel.

**Answer: auto-accepted (recommended).** Listed for the user's review.

## Q-3 Test edits that count table buttons (D-3)
Recommended. Every edit keeps an exact count or allow-list:
- `tests/ui/table.acceptance.test.tsx` (locked, TASK-3.1): the button count goes from 1 to 6. The stats buttons are stripped before the "no other control" check, which also asserts that exactly 5 were stripped.
- `tests/ui/table-home.acceptance.test.tsx` (locked, TASK-2.14): the button count goes from 1 to 6. The header counts and the +1 Home comparison stay.
- `e2e/table.spec.ts` (locked, TASK-3.1): `BUTTON_NAME` gains `[A-Z][a-z]+'s stats`.
- `tests/table/opponent-stats.test.ts` (unlocked unit test): it asserts 5 `seat-stats-target` buttons with `aria-expanded="false"` and no tabindex. The test name is unchanged.

**Answer: auto-accepted (recommended).** The orchestrator unlocks the locked files under their owners and notes them on the owner tasks.
