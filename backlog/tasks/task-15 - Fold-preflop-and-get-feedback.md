---
id: TASK-15
title: Fold preflop and get feedback
status: Done
assignee: []
created_date: '2026-12-12T17:45:00Z'
updated_date: '2026-12-13T05:13:00Z'
labels:
  - epic
  - dream-tlh-fixes-and-prefs
dependencies:
  - TASK-15.1
  - TASK-15.2
  - TASK-15.3
  - TASK-15.5
  - TASK-15.4
documentation:
  - doc-287
  - doc-288
type: feature
ordinal: 20
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Every lone preflop fold gets visible feedback: a Correct fold flashes the check panel for 1.0 s without slowing play, and a wrong fold opens the Hand Review and waits.

Done when: every child story is Done (this epic depends on all of its stories).

Plan key: E02 · Dream: tlh-fixes-and-prefs
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A Correct lone preflop fold shows the check panel within 100 ms for 1.0 s, with no extra wait before the auto-deal [G-1, G-2]
- [x] #2 A Minor or Major lone preflop fold opens the Hand Review and waits for Deal next hand, auto-open on or off [G-1]
- [x] #3 Rapid practice still reaches 200 hands per hour [G-2]
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Epic complete: all 6 stories Done and merged (TASK-15.1-15.6), each judge-verified with green CI. AC#1 proven by TASK-15.1/15.3, AC#2 by TASK-15.2, AC#3 by the TASK-15.1 Rapid throughput check.
<!-- SECTION:FINAL_SUMMARY:END -->
