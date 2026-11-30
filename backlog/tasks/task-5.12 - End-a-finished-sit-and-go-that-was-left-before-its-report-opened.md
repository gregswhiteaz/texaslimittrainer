---
id: TASK-5.12
title: End a finished sit-and-go that was left before its report opened
status: To Do
assignee: []
created_date: '2026-11-30T07:42:00Z'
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
