---
id: TASK-4.3
title: Keep the action log collapsed or expanded as I left it
status: Done
assignee:
  - '@claude'
created_date: '2026-11-17T22:46:00Z'
updated_date: '2026-11-29T18:35:00Z'
labels:
  - dream-limit-holdem-trainer
milestone: m-2
dependencies:
  - TASK-4.1
references:
  - dreams/limit-holdem-trainer/requirements.md
documentation:
  - doc-1
  - doc-2
  - doc-225
parent_task_id: TASK-4
priority: medium
type: feature
ordinal: 126000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
As a player, I want the action log to stay collapsed or expanded as I last set it, so that I choose once how much of the table the log takes up.

The action log (E04-S01) has a collapse/expand control on the Table screen. The chosen state is stored locally and kept across hands, sessions and app launches. The control is a native button reachable with Tab and at least 44 x 44 CSS px (table control rules, E03-S17).

## Requirements covered
- REQ-023 (Should): Action log — The Table screen shall show an action log listing every action of the current hand in order, which the user can collapse and expand.
- REQ-057 (Should): Accessibility and usability — Every screen shall meet WCAG 2.1 AA contrast and control-labelling rules, and every grade or status shown in colour shall also be shown as text.

Covers: REQ-023, REQ-057

## Notes
E13 owns schema versioning of local stores (REQ-054); store this UI preference where E13 can version it. Reset all data (E12) clears it.

Plan key: E04-S02 · Dream: limit-holdem-trainer
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given the action log is expanded, When the user collapses it, Then the entries are hidden and the control offers Expand; When the user expands it, Then the entries of the current hand are shown again in order [REQ-023.4]
- [x] #2 Given the user collapsed the log during hand 20, When hand 21 is dealt, Then the log is still collapsed [REQ-023.4]
- [x] #3 Given the user collapsed the log, When the session ends and a new session starts, Then the log is collapsed [REQ-023.4]
- [x] #4 Given the user expanded the log, When the app is closed and relaunched and a table is opened, Then the log is expanded [REQ-023.4]
- [x] #5 Given the Table screen at 1280 x 720, When the user tabs to the log's collapse control and presses Enter or Space, Then the log toggles; and the control is a native button at least 44 x 44 CSS px [REQ-057.2, REQ-057.4]
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 Every acceptance criterion has at least one automated test (unit, property or Playwright) that passes
- [x] #2 `npm run lint`, `npm run typecheck` and `npm test` pass with zero errors [REQ-059.1, REQ-059.4]
- [x] #3 The golden-spot suite passes 100% (applies from the story that creates the suite, E07-S14, onward) [REQ-039.4]
- [x] #4 Coverage thresholds hold: >= 90% engine/bots/advice/statistics, >= 70% overall [REQ-059.3]
- [x] #5 Engine, bots, advice and statistics code imports no UI or browser-only code [REQ-059.2]
- [x] #6 Stories that touch the engine, bots or advice: a 10,000-hand playtest reports zero invariant violations (applies once the playtest runner exists, E01-S07, onward) [REQ-056.1]
- [x] #7 Stories that add or change a screen: Playwright test of the screen flow in Chromium and WebKit, and axe reports zero serious or critical violations (axe tooling is provisioned in the toolchain story E01-S01) [REQ-057.1]
- [x] #8 No new network requests beyond the app's own files [REQ-058.1]
- [x] #9 Strategy-content stories: text is original and every chart, range or golden spot carries its justification [REQ-061.2]
- [x] #10 CI workflow is green on the story's branch (applies once the CI story E01-S02 is done; E01-S01 instead passes the same checks locally) [REQ-064.2]
- [x] #11 Story documentation is written and published to Backlog.md
- [x] #12 Stories that add a screen or dialog: once the offline service worker exists (E13-S07), the screen works with the network disabled
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. meta store key 'actionLog' {collapsed:boolean}: read once at launch in App, written on toggle only; invalid/missing = expanded; failures log only
2. Native 'Collapse'/'Expand' button (aria-expanded) after the Action log h2; collapsed hides the list, keeps the 400 px column
3. State passed App -> TableScreen -> Table -> ActionLog so it persists across hands, sessions and relaunch
4. Unit/SSR/storage tests + Playwright (hands, sessions, relaunch, keyboard, 44 px); 4 cross-story locked button-count edits

Full spec: doit/TASK-4.3/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Unlocked 4 locked files (5 locks); relock owners after merge (doit.py relock gap).

Build: meta 'actionLog' {collapsed} preference read at launch in App, Collapse/Expand toggle in the log heading; recorded deviation: e2e/support/table-scenes.tsx wraps TableView in a stateful Scene so the harness toggle works; full e2e 541 pass; gate PASS

Follow-ups: none created. A-5 race guard lacks a shipped test (judge verified it works) — a missing test for working behaviour, below the value bar; recorded in doc-225.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Action log now has a native Collapse/Expand toggle (44 px, aria-expanded). The choice is stored in the IndexedDB meta store, key 'actionLog' {collapsed}, read once at launch and written on each toggle, so it holds across hands, sessions and launches. Verified: 9/9 SPEC items, unit 1691 passed, full e2e 541 passed, CI green, judge PASS round 1. Review: the A-5 launch-read race guard has no shipped test (judge verified it by hand). Assumptions to review: Q-1 storage format, Q-2 wording, four cross-story locked button-count edits (TASK-3.1, 3.15, 2.14, 4.1), collapsed keeps the 400 px column, e2e Scene wrapper deviation.
<!-- SECTION:FINAL_SUMMARY:END -->
