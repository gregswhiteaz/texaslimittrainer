---
id: TASK-13.17
title: Confirm the Dock install of TLH Trainer from Chrome and Safari (manual check)
status: To Do
assignee: []
created_date: '2026-12-02T14:40:00Z'
labels:
  - follow-up
  - dream-limit-holdem-trainer
milestone: m-2
dependencies:
  - TASK-13.12
references:
  - doc-280
parent_task_id: TASK-13
priority: low
ordinal: 290000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Tracker for TASK-13.12's manual checks (AC#4, AC#5, DoD#1), which stay unticked at Done. Steps (docs/ui/install.md): npm run build && npm run preview, open http://localhost:4180, then Chrome's install control and Safari's File > Add to Dock. Safari from localhost is believed to work (Safari 17+, localhost is a secure context) but unconfirmed. If Safari refuses, record it and decide a route (spike).
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Given the app installed from Safari (File > Add to Dock) on macOS, When launched from the Dock, Then it opens in its own window without tabs or address bar, named 'TLH Trainer' with the TLH logo icon — or, if Safari refuses the localhost install, that is recorded
- [ ] #2 Given the app installed from the latest Chrome on macOS, When launched from the Dock, Then it opens in its own window without tabs or address bar, named 'TLH Trainer' with the TLH logo icon
- [ ] #3 Browser versions and a screenshot of each standalone window are recorded in this task's notes
<!-- AC:END -->
