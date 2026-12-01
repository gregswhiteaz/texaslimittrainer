# TASK-10.11 Q&A (autopilot, 2026-12-01)

## Q-1 Persisted format (D-1, D-2)
Recommended: add an optional `playingMs` (whole ms ≥ 0) to stored Session Reports.
- It is copied from the session record inside `sessionReport()`, and is absent when the record has none.
- There is no DB version bump.
- Pace is derived when the report is shown, not stored.

**Answer: auto-accepted (recommended).** Listed for the user's review (persisted format).

## Q-2 Pace with fewer than 10 hands or 0 ms (D-4)
Recommended: leave out the "Hands per hour" tile and show only "Playing time". This matches the header.
**Answer: auto-accepted (recommended).** Listed for the user's review.

## Q-3 Labels and placement (D-5)
Recommended: a new "Time and pace" row (`report-times`) placed after "Volume and errors". It has two tiles:
- "Playing time", e.g. `1 h 30 min` or `45 min`
- "Hands per hour", e.g. `200`

**Answer: auto-accepted (recommended).** Listed for the user's review.

## Spec Detective note
Also add the missing `playingMs` row for the session record to `docs/storage/sessions.md`, a gap left by TASK-4.9. It is a docs-only change in the same files list.
