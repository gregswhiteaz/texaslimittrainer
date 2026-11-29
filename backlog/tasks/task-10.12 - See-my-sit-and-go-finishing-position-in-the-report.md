---
id: TASK-10.12
title: See my sit-and-go finishing position in the report
status: Done
assignee:
  - '@claude'
created_date: '2026-11-17T22:46:00Z'
updated_date: '2026-11-29T06:14:00Z'
labels:
  - dream-limit-holdem-trainer
milestone: m-2
dependencies:
  - TASK-10.1
references:
  - dreams/limit-holdem-trainer/requirements.md
documentation:
  - doc-1
  - doc-2
  - doc-212
parent_task_id: TASK-10
priority: high
type: feature
ordinal: 150000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
As a learner, I want to see my finishing position in the report of a finished sit-and-go, so that I know how I placed in the tournament.

For a sit-and-go session the report's result is the user's finishing position out of the starting players (e.g. "3rd of 6") instead of $ result, BB/100 and rebuys. The finishing position comes from the session record (E05 stores it). Sit-and-go play is M3 (E05), so this slice is M3.

## Requirements covered
- REQ-044 (Must): Session Report content — When a session ends, TLH Trainer shall show and save a Session Report with the result, volume, error rates, hint usage, the five tracked style stats against their healthy ranges, and the top leaks.

Covers: REQ-044

## Notes
E05 must store finishing position and starting player count on the session record and depend on this story.

Plan key: E10-S11 · Dream: limit-holdem-trainer
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given an ended sit-and-go session record in which the user finished 3rd of 6 starting players, When its report is shown, Then the result shows "3rd of 6" and shows no $ result, BB/100 or rebuys [REQ-044.1]
- [x] #2 Given an ended sit-and-go session in which the user won all the chips at a 9-player table, When its report is shown, Then the result shows "1st of 9" [REQ-044.1]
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
1. Optional finishingPosition integer (sit-and-go only, 1..players) on session record and Session Report; parsers validate; no DB_VERSION change
2. sessionReport copies it; reportView returns a 'Result' tile '3rd of 6' (ordinal helpers exported for TASK-5.9)
3. Unit + render tests and a Playwright spec opening a seeded stored report from Home (Chromium, WebKit, axe)

Full spec: doit/TASK-10.12/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Build: optional finishingPosition on session record + report, 'Result: 3rd of 6' tile; 1635 unit pass, new e2e pass; gate PASS

Follow-ups: none above the value bar (doc-212).
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Sit-and-go reports now show the finishing position as a Result tile (e.g. 3rd of 6, 1st of 9) with no $ result, BB/100 or rebuys. Added an optional finishingPosition to the stored session record and report (persisted format change, validated 1..players, sit-and-go only), plus ordinal helpers. Verified: lint, typecheck, unit and acceptance tests, full e2e 445 passed (Chromium and WebKit, axe), CI and Visual green, judge PASS in round 1. Assumptions to review: A-1 to A-3 and autopilot Q-1 (optional field) and Q-2 (label 'Result'). Risk: nothing writes the field until TASK-5.7. Records with 0-chip seats are still rejected there too.
<!-- SECTION:FINAL_SUMMARY:END -->
