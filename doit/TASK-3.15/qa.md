# TASK-3.15 Q&A (autopilot, 2026-11-29)

## Q-1 Table speed control: form, wording, placement (D-3)
Recommended: a "Speed" radio group with "Rapid" and "Realistic", placed at the start of the Table header actions, before Home and Leave table. It uses the same wording and form as Game Config, and its labels are at least 44 px tall.
**Answer: auto-accepted (recommended).** Listed for the user's review.

## Q-2 Cross-story locked-test edits (D-4)
Both edits are owned by TASK-3.1, and both keep every other check:
- `tests/ui/table.acceptance.test.tsx:31-34`: the Speed radiogroup is set aside the same way the test already sets aside Leave table, and the 1-button count stays.
- `e2e/table.spec.ts:156-160` (`expectNoBuyInControl`): the test allows exactly the 2 Speed radios as inputs. `select, textarea, a` stay at 0 and `BUTTON_NAME` is unchanged.

**Answer: auto-accepted (recommended).** The orchestrator unlocks both under TASK-3.1 and notes them on the owner task.
