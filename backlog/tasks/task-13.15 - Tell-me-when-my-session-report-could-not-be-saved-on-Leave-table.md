---
id: TASK-13.15
title: Tell me when my session report could not be saved on Leave table
status: Done
assignee:
  - '@claude'
created_date: '2026-12-01T00:08:00Z'
updated_date: '2026-12-02T17:00:00Z'
labels:
  - follow-up
  - dream-limit-holdem-trainer
milestone: m-2
dependencies:
  - TASK-13.3
documentation:
  - doc-282
parent_task_id: TASK-13
priority: low
ordinal: 287000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
From TASK-13.3 Q-3. When ending a session (Leave table / See results) fails to write the Session Report, the app today logs the error and goes Home silently, so the user's report is missing with no message. TASK-13.3 added the 'Last hand not saved' dialog for hand writes only; the story notes asked for the same treatment of report writes.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given ending a session fails to write the Session Report, When the user leaves the table, Then a message says the report could not be saved and offers Retry, and the app does not silently go Home
- [x] #2 Given that message, When Retry succeeds, Then the Session Report opens with the stored hands and the session is ended exactly once
- [x] #3 Given a Session Report built from a session with stored hands and a playingMs, When its keys are listed, Then playingMs comes before style (TASK-10.11 D-3), and the test in tests/table/session-report-time.test.ts fails if that order is swapped
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. endLeftSession(ender, id, endedAt) returns report | home | failed (never rejects)
2. App endFailure state + in-flight ref; EndFailedScreen on the existing ending route ('Session report not saved', Retry, Back to Home)
3. Retry reuses endedAt; session ends exactly once (strict transaction + ConstraintError/getReport fallback)
4. e2e: failure screen, Retry success to the report, Back to Home keeps the session resumable; session-end-retry.spec.ts gains one click (Q-4)
5. AC#3: key-order test with a hand so style exists; fails if playingMs/style swap

Full spec: doit/TASK-13.15/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
AC added from TASK-10.11 follow-up (doc-269): D-3 key-order test could not fail (no-hand report).

Build: endLeftSession + EndFailedScreen ('Session report not saved', Retry, Back to Home) on the ending route; one attempt at a time; AC#3 key-order test now fails on a swap; red-first recorded; gate PASS
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Ending a session that cannot save its report now shows 'Session report not saved' on the ending route with Retry and Back to Home, instead of silently going Home. Retry reuses the original leave time and runs one attempt at a time; Back to Home leaves the session paused and resumable. Covers Leave table, See results and the sit-and-go timed end. AC#3: the key-order test now uses a report with a stored hand, and mutation proves it fails on a swap. Verified: npm test 2045 passed; e2e 856 passed; judge 9/9 with 16/16 holdout runs; review r2 clean (r1 stale-Retry race fixed with an attempt guard and test). Review Q-1..Q-4 (auto-accepted) and A-1..A-6. Risks: scope 597 lines vs 560; 3 NITs untracked.
<!-- SECTION:FINAL_SUMMARY:END -->
