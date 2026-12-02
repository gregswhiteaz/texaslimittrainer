---
id: TASK-13.14
title: >-
  Harden the save-failed dialog's Retry: one write at a time, keep focus after a
  failed retry
status: Done
assignee:
  - '@claude'
created_date: '2026-12-01T00:08:00Z'
updated_date: '2026-12-02T15:39:00Z'
labels:
  - follow-up
  - dream-limit-holdem-trainer
milestone: m-2
dependencies:
  - TASK-13.3
documentation:
  - doc-281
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
- [x] #1 Given the save-failed dialog, When Retry is activated twice before React re-renders, Then exactly one write starts, and when it succeeds the dialog closes and play continues
- [x] #2 Given a retry that fails with ConstraintError because the hand is already stored, When it completes, Then the hand is treated as saved (dialog closes) rather than leaving the dialog stuck
- [x] #3 Given a mouse-clicked Retry that fails, When the dialog re-enables Retry, Then keyboard focus is on Retry in Chromium and WebKit
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. retryInFlight ref guards retrySave (one write per Retry, no timer)
2. On retry only, ConstraintError from hand add counts as saved: dialog closes, play continues
3. SaveFailedDialog returns focus to Retry after a failed retry
4. e2e/save-failed-retry.spec.ts (double-activation, already-stored, focus) with handWritesStarted / armUnreportedWrite helpers; both browsers

Full spec: doit/TASK-13.14/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Build: retryInFlight ref (one write per Retry), retry ConstraintError counts as saved, Retry refocused after a failed retry; new e2e/save-failed-retry.spec.ts red before the fix (5/6 failing), green after; gate PASS
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Retry in the save-failed dialog now writes the hand once (retryInFlight ref), a retry that hits ConstraintError counts as saved, and focus returns to Retry after a failed retry (WebKit-only bug). Verified: tests red before fix (5 of 6), reviewer mutations; judge passed 5/5 in round 1; npm test 2042 pass, e2e 846 pass, CI green. Review 1 round, no blocking. Assumptions A-1..A-4 to review (A-1: only retries treat ConstraintError as saved, untested NIT). No follow-ups.
<!-- SECTION:FINAL_SUMMARY:END -->
