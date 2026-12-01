---
id: TASK-2.17
title: See a first-use message on Home before any session has ended
status: Done
assignee:
  - '@claude'
created_date: '2026-11-17T23:04:00Z'
updated_date: '2026-12-01T06:27:00Z'
labels:
  - dream-limit-holdem-trainer
milestone: m-2
dependencies:
  - TASK-2.16
references:
  - dreams/limit-holdem-trainer/requirements.md
documentation:
  - doc-1
  - doc-2
  - doc-3
  - doc-258
parent_task_id: TASK-2
priority: low
type: feature
ordinal: 118000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
As a learner, I want to see a first-use message on Home until my first session ends, so that a fresh install tells me how to begin instead of showing an empty snapshot.

Moved from E10 (former E10-S09). While no session has ended (no stored report), Home shows the text "No sessions yet — start a new game to begin training." and no snapshot. A paused session alone does not remove the message.

## Requirements covered
- REQ-003 (Could): Last-session snapshot and first-use state on Home — While at least one session has ended, the Home screen shall show a snapshot of the most recent ended session; while none has ended, it shall show a first-use message instead.

Covers: REQ-003

## Notes
E12: Reset all data (E12-S08) should depend on this story instead of the retired E10-S09.

Plan key: E02-S17 · Dream: limit-holdem-trainer
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given a fresh install, When Home is shown, Then it shows "No sessions yet — start a new game to begin training." and no snapshot [REQ-003.3]
- [x] #2 Given a paused session and no ended session, When Home is shown, Then the first-use message is shown and no snapshot [REQ-003.3]
- [x] #3 Given the first session has just ended, When Home is shown, Then the first-use message is gone and the snapshot is shown [REQ-003.3]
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
1. isFirstUse(latest) in home-snapshot.ts
2. HomeScreen firstUse prop renders the REQ-003.3 card in the Last-session slot
3. App passes firstUse from the Home read (empty store only)
4. CSS card; docs/ui/home-snapshot.md
5. Unit, render and e2e tests (axe, 1280x720 default+wide fonts)

Full spec: doit/TASK-2.17/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Build: first-use card on Home when the reports store is empty (isFirstUse, firstUse prop); gate PASS
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Home now shows 'No sessions yet — start a new game to begin training.' in the Last-session slot while the reports store is empty; the TASK-2.16 snapshot replaces it after the first session ends. Verified: judge PASS 11/11, npm test 1897 passed, Playwright Chromium+WebKit pass, lint/typecheck clean. Review Q-1 (placement/look, auto-accepted) and A-1..A-4 (message hidden when reads pending/failed/unreadable; 0-hand session keeps message; static non-focusable text; snapshot wins). No follow-ups.
<!-- SECTION:FINAL_SUMMARY:END -->
