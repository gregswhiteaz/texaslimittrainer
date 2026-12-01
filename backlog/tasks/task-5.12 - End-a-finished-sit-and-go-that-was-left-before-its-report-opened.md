---
id: TASK-5.12
title: End a finished sit-and-go that was left before its report opened
status: In Progress
assignee:
  - '@claude'
created_date: '2026-11-30T07:42:00Z'
updated_date: '2026-12-01T20:19:00Z'
labels:
  - follow-up
  - dream-limit-holdem-trainer
milestone: m-2
dependencies:
  - TASK-5.9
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
- [ ] #1 Given a sit-and-go whose final hand stored a finishing position but whose session was never ended (the user pressed Home within 1.5 s), When Home next loads, Then that session is ended with its Session Report written, and Home's Last session panel shows its Result
- [ ] #2 Given that session has been ended this way, When Home loads again, Then it is not ended a second time and no second Session Report exists for it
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
<!-- SECTION:NOTES:END -->
