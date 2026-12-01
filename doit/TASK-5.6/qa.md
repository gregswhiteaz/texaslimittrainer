# TASK-5.6 Q&A (autopilot, 2026-11-30)

## Q-1 Replace the limits with the level on the Resume subtitle, or show both?
Recommended: **replace**, giving `Sit-and-go · 6 players · Level 3 · 24 hands · paused`. This follows REQ-002.6 ("instead of the stake") and the story's example.
**Answer: auto-accepted (recommended).** Listed for the user's review.

## Q-2 Show "Level 10" or "Level 10 (final)" at the last level?
Recommended: plain **`Level 10`**. This is AC#2's wording, and the Resume entry has no countdown.
**Answer: auto-accepted (recommended).** Listed for the user's review.

## Q-3 Re-pin the two locked tests that pin the old sit-and-go Resume subtitle?
The tests are tests/table/resume.acceptance.test.ts:104-106 (TASK-2.6) and tests/table/sit-and-go-levels.acceptance.test.ts:284-286 (TASK-5.4).
Recommended: **yes**. Change only the expected string and drop no assertion.
**Answer: auto-accepted (recommended).**
