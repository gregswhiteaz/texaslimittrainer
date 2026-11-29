# TASK-4.3 Q&A (autopilot, 2026-11-29)

## Q-1 Where and in what format the preference is stored (D-1, persisted format)
Recommended: the existing IndexedDB `meta` store, key `'actionLog'`, value `{ collapsed: boolean }`. There is no schema change and no `DB_VERSION` bump. TASK-12.4 already clears `meta`, and TASK-13.6 can version `meta` records.
**Answer: auto-accepted (recommended).** Listed for the user's review.

## Q-2 Toggle button wording (D-4)
Recommended: "Collapse" / "Expand". The "Action log" heading gives the context.
**Answer: auto-accepted (recommended).** Listed for the user's review.

## Cross-story locked-test edits (D-3, from the spec)
Each edit keeps exact counts. Nothing is dropped.
- `tests/ui/table.acceptance.test.tsx` (owners TASK-3.1 and TASK-3.15): the button count goes from 6 to 7, and the toggle is stripped in the no-other-control check.
- `tests/ui/table-home.acceptance.test.tsx` (owner TASK-2.14): the button count goes from 6 to 7.
- `e2e/table.spec.ts` (owner TASK-3.1): `BUTTON_NAME` gains `|Collapse|Expand`.
- `tests/ui/action-log.acceptance.test.tsx` (owner TASK-4.1): "no button in the section" becomes "exactly one button".

**Answer: auto-accepted (recommended).** The orchestrator unlocks each file under every owner before the build and notes it on the owner tasks.
