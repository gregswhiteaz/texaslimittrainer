---
id: TASK-15.4
title: Announce the check panel and respect reduced motion
status: Done
assignee:
  - '@claude'
created_date: '2026-12-12T17:45:00Z'
updated_date: '2026-12-13T01:13:00Z'
labels:
  - dream-tlh-fixes-and-prefs
milestone: m-4
dependencies:
  - TASK-15.1
references:
  - dreams/tlh-fixes-and-prefs/requirements.md
documentation:
  - doc-287
  - doc-288
  - doc-299
parent_task_id: TASK-15
priority: high
type: feature
ordinal: 10000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
As a player using a screen reader or reduced motion, I want the check panel to be announced politely without animating, so that I get the same feedback without interruption or discomfort.

When the check panel appears, a polite live region announces 'Correct fold'. With the OS reduce-motion setting on, it appears and disappears with no fade or scale animation. Non-blocking/no-focus behaviour (REQ-103.5) already ships with E02-S01.

## Requirements covered
- REQ-103 (Must): Check panel after a correct lone preflop fold — When the user makes a lone preflop fold that is graded Correct, TLH Trainer shall show the check panel centred over the table for 1.0 s, starting at the moment of the fold.

Covers: REQ-103

Plan key: E02-S03 · Dream: tlh-fixes-and-prefs
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given a screen reader, When the check panel appears, Then "Correct fold" is announced through a polite live region [REQ-103.6]
- [x] #2 Given the reduce-motion setting is on, When the check panel appears and disappears, Then no fade or scale animation runs [REQ-103.7]
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 Every acceptance criterion has at least one automated test (unit, property or Playwright) that passes
- [x] #2 `npm run lint`, `npm run typecheck` and `npm test` pass with zero errors
- [x] #3 Coverage thresholds from the original baseline still hold
- [x] #4 Stories that add or change a screen: Playwright test of the flow in Chromium and WebKit, and axe reports zero serious or critical violations
- [x] #5 No new network requests beyond the app's own files [REQ-102.8]
- [x] #6 Slow and timing checks stay opt-in (`npm run test:slow`), never in every CI push [REQ-105.1]
- [x] #7 CI workflow is green on the story's branch
- [x] #8 Story documentation is written and published to Backlog.md
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Always-mounted visually-hidden aria-live=polite region in Table: 'Correct fold' while the panel shows
2. Reduced-motion CSS guard on .check-panel
3. Component test + one e2e journey (announcement, no animation, axe, no outside requests); docs sentence

Full spec: doit/TASK-15.4/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Build: always-mounted polite live region 'Correct fold' in Table; reduced-motion CSS guard; gate PASS

Follow-ups: none.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Added an always-mounted polite live region ("Correct fold") in Table that tracks the check panel, plus a prefers-reduced-motion CSS guard on .check-panel. Verified by 2 Vitest tests and a Chromium+WebKit Playwright journey with axe. Full npm test (2093 passed) and e2e (897 passed) are green, judge PASS 6/6, branch CI and Visual green. Review assumptions A-1..A-7 (mainly: no role=status, always-mounted region). Risk: no real screen-reader check. No follow-ups.
<!-- SECTION:FINAL_SUMMARY:END -->
