# TASK-4.9 Q&A (autopilot, 2026-12-01)

## Q-1 Header clock text
Recommended (a): "Played 5:00", then "Played 5:00 · 120 hands/hr" once 10 hands are complete; m:ss under an hour, h:mm:ss from an hour; whole-number pace.
**Answer: auto-accepted (recommended).** Listed for the user's review.

## Q-2 Stored format for playing time
Recommended (a): optional `playingMs` (whole ms) on SessionRecord, absent read as 0, no DB version bump (same pattern as `observed`, TASK-8.6). Reversible; no migration.
**Answer: auto-accepted (recommended).** Listed for the user's review (persisted-data change).

## Q-3 When the time is saved
Recommended (a): only with the start record and each completed hand; time in an unfinished hand is lost on pause, like the hand (REQ-004.2). Departs from the task note's "persist when hidden/closed" to keep "Home writes nothing".
**Answer: auto-accepted (recommended).** Listed for the user's review.

## Q-4 Clock while the page is hidden
Recommended (a): stops while hidden, restarts when visible.
**Answer: auto-accepted (recommended).** Listed for the user's review.
