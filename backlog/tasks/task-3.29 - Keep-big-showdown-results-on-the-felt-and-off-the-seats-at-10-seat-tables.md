---
id: TASK-3.29
title: Keep big showdown results on the felt and off the seats at 10-seat tables
status: In Progress
assignee:
  - '@claude'
created_date: '2026-11-29T15:11:00Z'
updated_date: '2026-11-29T16:25:00Z'
labels:
  - dream-limit-holdem-trainer
  - follow-up
milestone: m-2
dependencies:
  - TASK-3.28
parent_task_id: TASK-3
priority: medium
type: feature
ordinal: 283000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
TASK-3.28 judge findings (holdout: ~/.claude/doit-holdout/limitholdem/TASK-3.28/), both user-visible at 10 seats.
- J-1-01: any result with a Pot winners list is 412 px wide and 172-208 px tall. It overlaps the two lower side seats, whose tops are at y≈421. This already happened before TASK-3.28.
- J-1-02: results with 6 or more rows (one winner plus shown hands) overlap the user seat, and 8-9 rows run off the felt, hiding the last shown hands. Real play reaches this: in all-Calling-station 10-seat play, 0.74% of hands produced 6+ rows (max 9 in 8,000 hands); the default line-up maxed out at 5.
The result band sits inside the felt after the pot line (TASK-3.16) and stacks rows (TASK-3.28). Possible fixes: compact or collapsed rows beyond 5, a scrollable band, or placing big results elsewhere.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given a 10-seat table at 1280x720 in Chromium and WebKit, When a showdown result with a Pot winners list is shown, Then the result overlaps no seat and stays inside the felt
- [x] #2 Given a 10-seat showdown with one winner and 8 shown hands, When the result is shown at 1280x720, Then every winner and shown hand is visible or reachable, and the result overlaps no seat and stays inside the felt
- [x] #3 Given the fix, When the existing 6-max result scenes are shown, Then their layout checks (TASK-3.16, TASK-3.28) still pass unchanged
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. At 9-10 seats (data-crowded) once a result shows: board pinned at y 204; result becomes a 330x136 window (Hand over + 3 rows) with an always-visible 6 px scrollbar; tabIndex=0 only when it can scroll (4+ rows)
2. 8 or fewer seats unchanged; TASK-3.16/3.28 locked specs byte-identical
3. New 10-seat checkdown scenes (5-9 rows) and e2e/crowded-result.spec.ts: no seat/board overlap, lines unbroken, no sideways overflow under default/Verdana/mono fonts in Chromium/WebKit

Full spec: doit/TASK-3.29/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Also on this branch: commit 66711895 relocks ~110 stale cross-story unlocks (relock_pending on done tasks).

Build: data-crowded at 9+ seats, board pinned, scrolling 330x136 result window (focusable only when scrollable), 3 new checkdown scenes; recorded deviation: checkdownTable takes (name, players, fixed, rows, stacks?, moves?) to self-check row counts; full e2e 529 pass; gate PASS
<!-- SECTION:NOTES:END -->
