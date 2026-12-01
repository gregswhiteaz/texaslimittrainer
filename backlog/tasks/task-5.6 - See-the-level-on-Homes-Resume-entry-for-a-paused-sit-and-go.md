---
id: TASK-5.6
title: See the level on Home's Resume entry for a paused sit-and-go
status: Done
assignee:
  - '@claude'
created_date: '2026-11-17T22:46:00Z'
updated_date: '2026-11-30T16:05:00Z'
labels:
  - dream-limit-holdem-trainer
milestone: m-2
dependencies:
  - TASK-5.5
references:
  - dreams/limit-holdem-trainer/requirements.md
documentation:
  - doc-1
  - doc-2
  - doc-245
parent_task_id: TASK-5
priority: high
type: feature
ordinal: 146000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
As a learner, I want the Resume session entry to show the current level of my paused sit-and-go, so that I know where my tournament stands before I resume it.

Extends the Home Resume entry (E02-S08), which shows game type, table size, stake and hands played for a paused cash session. For a paused sit-and-go it shows the current level instead of the stake (REQ-002.6), read from the stored session state, e.g. 'Sit-and-go · 6 players · Level 3 · 24 hands'. Priority High because REQ-002 is Must; milestone M3 because sit-and-go play exists only from M3.

## Requirements covered
- REQ-002 (Must): Home screen menu — The Home screen shall offer New game, Statistics and Settings, and shall offer Resume session only while a paused session exists.

Covers: REQ-002

Plan key: E05-S09 · Dream: limit-holdem-trainer
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given a 6-player sit-and-go paused after hand 24 at Level 3, When Home is shown, Then Resume session shows 'Sit-and-go', '6 players', 'Level 3' and '24 hands' and no stake [REQ-002.6]
- [x] #2 Given a paused 6-player sit-and-go after hand 95, When Home is shown, Then Resume session shows 'Level 10' [REQ-002.6]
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
1. resumeSummary sit-and-go branch shows Level {sitAndGoLevel(handsPlayed+1)} instead of the limits
2. Re-pin two locked subtitle tests (Q-3)
3. Acceptance + e2e (Home Resume entry, Chromium + WebKit, axe)

Full spec: doit/TASK-5.6/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Build: Resume subtitle for a paused sit-and-go shows Level n (next hand's level) instead of the limits; 2 locked subtitle tests re-pinned (Q-3); gate PASS
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Home's Resume entry for a paused sit-and-go now shows the level of the next hand instead of the limits (e.g. 'Sit-and-go · 6 players · Level 3 · 24 hands · paused'; 'Level 10' from hand 91, no '(final)'), via resumeSummary in src/table/table-view.ts. Cash unchanged. Verified: new unit acceptance tests plus Chromium/WebKit e2e; lint, typecheck, npm test green; judge PASS 7/7 with real 2-player sit-and-go play. Review the assumptions: Q-1 replace limits, Q-2 plain Level 10, Q-3 two locked tests re-pinned (TASK-2.6, TASK-5.4), A-1..A-4. Risk: one NIT, e2e step (c) relies on a real-time margin.
<!-- SECTION:FINAL_SUMMARY:END -->
