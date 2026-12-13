---
id: TASK-14.4
title: >-
  Card back swatches work by keyboard and touch and mark the choice without
  colour
status: Done
assignee:
  - '@claude'
created_date: '2026-12-12T17:45:00Z'
updated_date: '2026-12-13T00:35:00Z'
labels:
  - dream-tlh-fixes-and-prefs
milestone: m-4
dependencies:
  - TASK-14.2
references:
  - dreams/tlh-fixes-and-prefs/requirements.md
documentation:
  - doc-287
  - doc-288
  - doc-298
parent_task_id: TASK-14
priority: high
type: feature
ordinal: 9000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
As a player using keyboard, touch or without colour vision, I want to select a card back swatch without a mouse or colour vision, so that I can change the card back whatever way I use the app.

The Card back radio group exists from E01-S02. This story makes the selected swatch visibly marked by an outline and a check mark (not colour alone), gives each swatch a touch target of at least 44 x 44 CSS px, and verifies keyboard-only use: Tab into the group, arrow keys move, Space selects.

## Requirements covered
- REQ-101 (Must): Card back setting — The Settings screen shall offer a Card back choice of Logo, Blue, Green or Red, shown as card-back swatches, and shall save the choice as soon as the user selects a swatch.

Covers: REQ-101

## Notes
Global DoD covers the Playwright Chromium + WebKit flow and axe zero serious/critical for this screen. Face-down card accessible names are checked in E01-S02.

Plan key: E01-S03 · Dream: tlh-fixes-and-prefs
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given any swatch is selected, When the group is viewed with colour removed (greyscale), Then the selected swatch alone shows an outline and a check mark [REQ-101.3]
- [x] #2 Given the Settings screen on desktop and phone layouts, When each swatch's touch target is measured, Then it is at least 44 x 44 CSS px [REQ-101.8]
- [x] #3 Given keyboard-only use with Blue selected, When I Tab into the Card back group, press Right Arrow to reach Green and press Space, Then Green is selected and saved [REQ-101.10]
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
1. CardBackSwatch selected prop: card-back-preview wrapper + check badge (aria-hidden); swatch span unchanged
2. CSS: 3px #f2f3f5 outline on the checked swatch
3. Component test (marking only on selected); one e2e journey: greyscale marking, 44x44 at 3 widths, keyboard select+save, axe

Full spec: doit/TASK-14.4/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Build: selected swatch outline + green check badge; e2e greyscale/44px/keyboard journey; gate PASS

Follow-ups: none.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Selected Card back swatch now shows a 3px light outline plus a check badge (not colour alone); swatch touch targets verified >= 44x44 at 1280, 375 and 320 px; keyboard Tab/Right Arrow/Space select and save verified. Verified: lint, typecheck, npm test, new acceptance test and Chromium+WebKit e2e pass; judge PASS 7/7; axe clean. Review: 1 MINOR (e2e greyscale check is computed arithmetic, judge confirmed visually), 1 NIT. Assumptions to review: Q-1 selected look (auto-accepted), A-1..A-6. No follow-ups.
<!-- SECTION:FINAL_SUMMARY:END -->
