---
id: TASK-10.19
title: >-
  Group thousands in every amount on the Report, Statistics and Game Config
  screens
status: In Progress
assignee:
  - '@claude'
created_date: '2026-11-29T14:16:00Z'
updated_date: '2026-12-01T22:26:00Z'
labels:
  - dream-limit-holdem-trainer
  - follow-up
milestone: m-2
dependencies:
  - TASK-3.19
references:
  - doc-221
parent_task_id: TASK-10
priority: low
type: feature
ordinal: 282000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
TASK-3.19 added src/table/money.ts (groupDigits/dollars/chips, locale-independent). The Table now reads $1,240 and 1,500 chips, but the Session Report (session-report.ts), Statistics, Game Config and the playtest CLI still print amounts as $1240. REQ-060.4 asks for US dollars with thousands separators throughout. Session results and totals can pass $1,000, so the user can see ungrouped amounts on those screens.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given a Session Report whose result is +$1,240 and a stake list including amounts of $1,000 or more, When the report and Game Config are shown, Then every amount of 1,000 or more reads with thousands separators (e.g. "$1,240") and none is ungrouped
- [x] #2 Given the Statistics screen with totals of 1,000 or more, When it is shown, Then every amount and count uses the same grouping as the Table (money.ts / groupDigits)
- [x] #3 Given a sit-and-go report, When it is shown, Then chip amounts are grouped and carry no $ sign
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Report: group money (dollars for cash, chips for sit-and-go), counts and BB/100 via money.ts groupDigits
2. Game Config: group stake options and buy-in
3. Statistics: group BB/100 (counts already grouped)
4. Re-pin report-time.spec pace 1000->1,000 (TASK-10.11, Q-1) and session-report-errors unit test
5. Unit/UI/e2e tests incl. 1280x720 wide-font fit; docs. Playtest CLI and Home tile out of scope

Full spec: doit/TASK-10.19/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Build: Report (money, chips, counts, BB/100, header limits), leak evidence and Game Config stakes/buy-in grouped via money.ts; Statistics BB/100 grouped. Re-pins: report-time.spec pace 1,000 (TASK-10.11, Q-1), session-report-errors unit 1,500. Gate PASS (12 files; 658 lines vs 600 warn).
<!-- SECTION:NOTES:END -->
