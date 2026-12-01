---
id: TASK-2.25
title: Label Game Config bot rows by position from the user, not fixed seat numbers
status: Done
assignee:
  - '@claude'
created_date: '2026-11-29T08:51:00Z'
updated_date: '2026-12-01T06:58:00Z'
labels:
  - dream-limit-holdem-trainer
  - follow-up
milestone: m-2
dependencies:
  - TASK-2.13
references:
  - doc-216
documentation:
  - doc-259
parent_task_id: TASK-2
priority: low
type: feature
ordinal: 280000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Since TASK-2.13 the user sits at a random seat each session. Game Config still labels bot rows "Seat N" from the old fixed layout, with the user at seat 5. Those numbers no longer match the seats the bots get at the table or in stored records (TASK-2.13 Q-1 kept them unchanged on purpose). The table never shows seat numbers, so the labels now describe something the user cannot check. The storyboard numbers rows clockwise from the user. About 9 locked test files assert the current labels; they include home, game-config-lineup, game-config-players, lineup-choice, players-choice, seat-style, last-config and randomise-lineup.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given Game Config at any table size, When the bot rows are listed, Then each row is labelled by its clockwise position from the user (first row = first seat to the user's left) or carries no seat number, and no row shows a fixed table seat number
- [x] #2 Given a started session, When the bots are seated, Then the bot in Game Config row k is the k-th bot clockwise from the user at the table
- [x] #3 Given the label change, When the affected locked tests are updated, Then only expected label text changes and no assertion is dropped
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. GameConfigScreen bot rows labelled Seat k by clockwise position from the user
2. Re-pin nine locked tests (Q-2)
3. Acceptance: all sizes/presets/seat draws; e2e with pinned seats

Full spec: doit/TASK-2.25/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Build: bot rows labelled Seat k by clockwise position; nine locked tests re-pinned (Q-2); gate PASS
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Game Config bot rows are now labelled Seat 1..k clockwise from the user (one-expression change in GameConfigScreen.tsx), matching the table after the random seat draw. Verified: new exhaustive render test + two pinned-seating Playwright runs; full gate PASS (run 2; run 1 failed on a coverage-dir lock from a parallel Vitest); judge r1 PASS 5/5. Nine locked tests from earlier stories got label-only amendments (Q-2). Review Q-1 (wording) and Q-2, then A-1..A-3. Risks: none; no follow-ups.
<!-- SECTION:FINAL_SUMMARY:END -->
