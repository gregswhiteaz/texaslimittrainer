# TASK-10.19 Q&A (autopilot, 2026-12-01)

## Q-1 Do Report counts and BB/100 also get thousands separators? (D-2)
Recommended: (a) yes, both counts and BB/100. This matches Statistics, which already groups counts, and REQ-060.4 "throughout".
- It reverses TASK-10.11 A-6, where pace was a plain integer.
- It re-pins one locked test: `e2e/report-time.spec.ts:168` (owner TASK-10.11), changing `'1000'` to `'1,000'`.
- It also edits one unlocked test: `tests/table/session-report-errors.test.ts:76`, changing `'1500'` to `'1,500'`.

Alternatives: (b) counts only; (c) money only.

**Answer: auto-accepted (recommended).** Listed for the user's review.

Spec Detective: the Home "Last session" Hands tile staying ungrouped (A-2) is a user-visible gap. It is handled in Step 6a as a follow-up, not added to this story's scope.
