# TASK-13.9 Q&A (autopilot, 2026-12-02)

No ask items. Assumptions A-1..A-7 in spec.md.

## Q-1 Builder BLOCKED: SPEC-03 expects a paused last session, but A-5's layout makes session 399 a finished sit-and-go (recorded deviation)
`findPausedSession` (src/table/session-record.ts:405) skips records with a finishingPosition, and `endFinishedSessions` (App.tsx:241) ends it on first Home load, so every launch settles `none` and the first timed launch writes a report.
Recommended (option 1): keep 400 × 250 hands but make session 399 a paused cash session (drop its sit-and-go fields). SPEC-03 then holds as written and nothing is written during timed launches.
**Answer: auto-accepted (recommended).** Test-data only; judge on substance.
