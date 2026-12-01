# TASK-5.11 Q&A (autopilot, 2026-11-30)

## Q-1 (from A-3, user-visible) Does "End session and start" from Home also give a paused sit-and-go a finishing position?
Recommended: **yes**. It ends through the same `ended()` path as leaving, so the formula is the same as REQ-008.10: 1 + the bots still holding chips. As a result, that session's Result counts in Statistics and can show on Home.
The alternative is a flag on `SessionEnder` that limits this to Leave table.
**Answer: auto-accepted (recommended).** Listed for the user's review.
