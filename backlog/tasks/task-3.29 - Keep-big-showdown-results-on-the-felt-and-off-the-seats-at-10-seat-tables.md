---
id: TASK-3.29
title: Keep big showdown results on the felt and off the seats at 10-seat tables
status: Done
assignee:
  - '@claude'
created_date: '2026-11-29T15:11:00Z'
updated_date: '2026-11-29T16:26:00Z'
labels:
  - dream-limit-holdem-trainer
  - follow-up
milestone: m-2
dependencies:
  - TASK-3.28
documentation:
  - doc-223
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

Follow-ups: none created. Scrollbar-cue test gap noted in doc-223; not tracked (this story is itself a follow-up and the scrollbar works — 'no follow-up of a follow-up' rule).
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
At 9-10 seats a showdown result is now a 330x136 px scrolling window (Hand over + 3 rows) under a pinned board, with a visible 6 px scrollbar and keyboard focus when it scrolls; 2-8 seat tables are unchanged. Why: big results overlapped seats and ran off the felt at 10 seats. Verified: new e2e/crowded-result.spec.ts (10 runs, Chromium+WebKit, 3 fonts), lint/typecheck, 1678 unit, 529 e2e passed, CI green, judge PASS 6/6 with 20 real-play replays. Review assumptions: Q-1 (many shown hands now need scrolling at 9-10 seats), A-1..A-5. Risks: no test asserts the scrollbar; multi-winner pot lines can wrap to 2 lines in wide fonts.
<!-- SECTION:FINAL_SUMMARY:END -->
