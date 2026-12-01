# TASK-12.6 Q&A (autopilot, 2026-12-01)

## Q-1 Approve three edits to locked tests (spec D-5) for the new Play-section checkbox
Recommended: approve —
1. e2e/settings.spec.ts (TASK-12.1): control list and Tab order gain "Open the hand review panel after every hand".
2. tests/ui/settings-events.acceptance.test.tsx (TASK-12.5): the checkbox selector is scoped to the Display section (no assertion removed).
3. tests/ui/opponent-styles.acceptance.test.tsx (TASK-12.2): "exactly 1 checkbox" becomes "exactly 1 checkbox within the Display section".
**Answer: auto-accepted (recommended).** Listed for the user's review (edit 3 narrows a count's scope; the check itself stays).
