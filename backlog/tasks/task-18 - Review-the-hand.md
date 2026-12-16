---
id: TASK-18
title: Review the hand
status: Done
assignee: []
created_date: '2026-12-14T16:21:00Z'
updated_date: '2026-12-16T08:30:00Z'
labels:
  - epic
  - dream-bot-bluffing
dependencies:
  - TASK-18.1
  - TASK-18.2
  - TASK-18.3
  - TASK-18.4
documentation:
  - doc-303
  - doc-304
type: feature
ordinal: 30
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The Hand Review labels bot bluffs shown at showdown and gives the bluff-catching odds on every river decision where the user faced a bet.

Done when: every child story is Done (this epic depends on all of its stories).

Plan key: E03 · Dream: bot-bluffing
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Every bot bluff shown at showdown is labelled in the review in 100% of scripted cases [G-6]
- [x] #2 Every river decision where the user faced a bet carries the bluff-catching tip in 100% of scripted cases [G-6]
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
All four review stories are Done and merged with green main CI. AC#1: bot bluffs shown at showdown are labelled (TASK-18.1 doc-313 missed draws on the river; TASK-18.2 doc-318 Air bluffs and flop/turn semi-bluffs). AC#2: every river decision facing a bet or raise carries the Bluff check tip (TASK-18.3 doc-328 calls of a single bet; TASK-18.4 doc-329 folds, raises and calls facing raises, naming the last bettor). Each story's judge verified its scripted cases at 100%.
<!-- SECTION:FINAL_SUMMARY:END -->
