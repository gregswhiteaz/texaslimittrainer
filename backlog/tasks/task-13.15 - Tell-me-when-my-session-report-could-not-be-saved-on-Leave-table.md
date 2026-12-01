---
id: TASK-13.15
title: Tell me when my session report could not be saved on Leave table
status: To Do
assignee: []
created_date: '2026-12-01T00:08:00Z'
labels:
  - follow-up
  - dream-limit-holdem-trainer
milestone: m-2
dependencies:
  - TASK-13.3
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
- [ ] #1 Given ending a session fails to write the Session Report, When the user leaves the table, Then a message says the report could not be saved and offers Retry, and the app does not silently go Home
- [ ] #2 Given that message, When Retry succeeds, Then the Session Report opens with the stored hands and the session is ended exactly once
<!-- AC:END -->
