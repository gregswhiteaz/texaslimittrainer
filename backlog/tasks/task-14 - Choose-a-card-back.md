---
id: TASK-14
title: Choose a card back
status: Done
assignee: []
created_date: '2026-12-12T17:45:00Z'
updated_date: '2026-12-13T05:13:00Z'
labels:
  - epic
  - dream-tlh-fixes-and-prefs
dependencies:
  - TASK-14.1
  - TASK-14.3
  - TASK-14.5
  - TASK-14.2
  - TASK-14.4
documentation:
  - doc-287
  - doc-288
type: feature
ordinal: 10
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The player picks Logo, Blue, Green or Red in Settings and every face-down card in the app is drawn with that back, Blue by default.

Done when: every child story is Done (this epic depends on all of its stories).

Plan key: E01 · Dream: tlh-fixes-and-prefs
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Settings offers Logo / Blue / Green / Red as an accessible swatch radio group that saves at once and survives reload [G-3]
- [x] #2 Every face-down card uses the chosen back; the cross-hatch backs read clearly at table size, including Green on green felt [G-3]
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Epic complete: all 5 stories Done and merged (TASK-14.1-14.5), each judge-verified with green CI. AC#1 proven by TASK-14.2/14.4, AC#2 by TASK-14.1/14.3/14.5.
<!-- SECTION:FINAL_SUMMARY:END -->
