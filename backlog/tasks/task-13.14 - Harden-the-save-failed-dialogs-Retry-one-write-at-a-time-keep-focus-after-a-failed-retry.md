---
id: TASK-13.14
title: >-
  Harden the save-failed dialog's Retry: one write at a time, keep focus after a
  failed retry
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
ordinal: 286000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
From TASK-13.3 review and judge. (1) J-1-01: retrySave guards on render-time state, so two Retry activations in the same task start two writes; the second fails with ConstraintError and the dialog stays open forever although the hand is stored (only Leave table works). Not reachable by a real double-click today, but the state can wedge. (2) J-1-02 (accessibility): in WebKit, after a mouse-clicked Retry fails, focus lands on the dialog instead of Retry.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Given the save-failed dialog, When Retry is activated twice before React re-renders, Then exactly one write starts, and when it succeeds the dialog closes and play continues
- [ ] #2 Given a retry that fails with ConstraintError because the hand is already stored, When it completes, Then the hand is treated as saved (dialog closes) rather than leaving the dialog stuck
- [ ] #3 Given a mouse-clicked Retry that fails, When the dialog re-enables Retry, Then keyboard focus is on Retry in Chromium and WebKit
<!-- AC:END -->
