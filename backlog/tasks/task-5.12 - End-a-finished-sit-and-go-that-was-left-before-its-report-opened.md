---
id: TASK-5.12
title: End a finished sit-and-go that was left before its report opened
status: Done
assignee:
  - '@claude'
created_date: '2026-11-30T07:42:00Z'
updated_date: '2026-12-01T20:38:00Z'
labels:
  - follow-up
  - dream-limit-holdem-trainer
milestone: m-2
dependencies:
  - TASK-5.9
documentation:
  - doc-268
parent_task_id: TASK-5
priority: low
ordinal: 285000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
If the user presses Home or closes the tab within the 1.5 s between a sit-and-go's final hand and its Session Report (TASK-5.7 A-3), the session keeps its finishingPosition but is never ended. No Session Report is ever written, so the Home snapshot never shows that sit-and-go and its report can't be opened. Statistics still count it. Found during TASK-5.7/TASK-5.9.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given a sit-and-go whose final hand stored a finishing position but whose session was never ended (the user pressed Home within 1.5 s), When Home next loads, Then that session is ended with its Session Report written, and Home's Last session panel shows its Result
- [x] #2 Given that session has been ended this way, When Home loads again, Then it is not ended a second time and no second Session Report exists for it
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Store method endFinishedSessions(): end each unended sit-and-go with a finishingPosition and >=1 hand at its own updatedAt, oldest first, one transaction each; ConstraintError skipped (idempotent)
2. Home's last-session effect runs it after tableWritesSettled and before latestReport
3. Ending-screen fallback: if another tab already ended it, show the existing report
4. Storage unit/acceptance tests + e2e (Home within 1.5 s, repeat loads, reopened tab, two tabs); storage docs

Full spec: doit/TASK-5.12/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Build: endFinishedSessions() ends unended sit-and-gos with a finishing position and >=1 hand at their updatedAt on each Home load (idempotent, ConstraintError skipped); ending-screen falls back to an existing report. No locked-test edits. Gate PASS (8 files, 690 lines).

Branch CI 46736670129 failed once on unrelated WebKit timing test e2e/settings-overlay.spec.ts:315 (TASK-12.3, next hand dealt early on slow runner); re-run of failed job passed.

Step 6a: no follow-up tasks. settings-overlay.spec.ts:315 WebKit timing flake (1 branch failure, passed on re-run) is on the autopilot watch list — becomes a fix story if it fails again, especially on main.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Home now ends a finished-but-unended sit-and-go (final hand stored a finishing position, but Home was pressed or the tab closed inside the 1.5 s) before reading the latest report. It ends the session through the existing one-transaction path at the session's own updatedAt, so the Session Report is written and the Last session panel shows the Result. Later loads write nothing (idempotent, concurrency-safe). Added endFinishedSessions() in the store plus an ending-screen fallback to the stored report (A-3). Verified: lint and typecheck pass, npm test 1946 passed, Playwright 755 passed, judge round 1 PASS on all 9 SPEC items. Review: clean, 2 NITs. Review: Q-1 (auto-accepted) means Home now writes endedAt and a report onto already-stored left-over sit-and-go records; it adds only, deletes nothing, no format change. Also A-3 (scope extra) and D-4 (0-hand guard). Risk: branch CI failed once on an unrelated WebKit timing test (e2e/settings-overlay.spec.ts:315, TASK-12.3) and passed on re-run.
<!-- SECTION:FINAL_SUMMARY:END -->
