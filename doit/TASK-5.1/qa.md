# TASK-5.1 Q&A (autopilot, 2026-11-29)

## Q-1 Public engine interface: add `gameType` and `level` to HandConfig, HandState and PlayerView (A-1, A-2)
Recommended:
- **HandConfig:** `gameType` is optional and defaults to `'cash'`. `level` is null in cash and required (an integer of 1 or more) in a sit-and-go.
- **HandState and PlayerView:** both fields are always present.
- **Errors:** new errors are `RangeError('Invalid game type')` and `RangeError('Invalid level')`, checked after the existing validation.
- **Storage:** no persisted format changes, because views are never stored.
**Answer: auto-accepted (recommended).** Listed for the user's review.

## Q-2 Edit TASK-1.5's locked tests/engine/player-view.acceptance.test.ts (A-1)
Recommended: unlock it under TASK-1.5 and add the two keys with their cash values to the exact-keys checks. No other assertion changes, and the check count stays the same.
**Answer: auto-accepted (recommended).** Listed for the user's review.
