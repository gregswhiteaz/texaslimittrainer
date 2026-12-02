# TASK-13.15 Q&A (autopilot, 2026-12-02)

## Q-1 Copy
Recommended: heading "Session report not saved"; message "The session report could not be saved. Retry the save, or go back to Home."; buttons "Retry" and "Back to Home".
**Answer: auto-accepted (recommended).**

## Q-2 Screen or dialog
Recommended: a full screen on the existing `ending` route (no new route or <dialog>; no locked-test edits).
**Answer: auto-accepted (recommended).**

## Q-3 Second action
Recommended: Back to Home, session stays paused and resumable (as after today's failed end).
**Answer: auto-accepted (recommended).**

## Q-4 e2e/session-end-retry.spec.ts (not locked) expects Resume straight after a failed Leave
Recommended: add one Back to Home click on the failure screen, rest unchanged; it becomes SPEC-04's acceptance test.
**Answer: auto-accepted (recommended).**
