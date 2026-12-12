---
id: TASK-14.5
title: Green and Red cross-hatch backs stay readable on the felt
status: Done
assignee:
  - '@claude'
created_date: '2026-12-12T17:49:00Z'
updated_date: '2026-12-12T22:14:00Z'
labels:
  - dream-tlh-fixes-and-prefs
milestone: m-4
dependencies:
  - TASK-14.3
references:
  - dreams/tlh-fixes-and-prefs/requirements.md
documentation:
  - doc-287
  - doc-288
  - doc-289
  - doc-295
parent_task_id: TASK-14
priority: high
type: feature
ordinal: 5000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
As a player, I want the cross-hatch back in a second or third colour, so that I can pick the colour that is easiest for me to read and still see each card's edge.

Green and Red backs use exactly the Blue lattice pattern (white border on all four sides, diagonal diamond lattice of lighter lines on a field of the colour, 8 to 12 diamonds across, left-right and top-bottom symmetrical); only the colour changes. The white border must keep at least 3:1 contrast against the felt, including Green on green felt. Original inline vector art, no image download. Shown on the table when the stored Card back is Green or Red (field from E01-S04); the Settings picker is E01-S02.

## Requirements covered
- REQ-102 (Must): Card back art — TLH Trainer shall draw every face-down card with the chosen card back, where the Blue, Green and Red backs are a white border around a fine diagonal diamond lattice in that colour.

Covers: REQ-102

## Notes
Reuse the colour-parametrised lattice from E01-S01 (src/ui/cards/PlayingCard.tsx, card-art.ts); only add the two colour sets.

Plan key: E01-S05 · Dream: tlh-fixes-and-prefs
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given the stored Card back is Green (then Red), When a hand is dealt, Then every opponent's face-down card shows a white border on all four sides around lighter diagonal diamond lattice lines on a green (then red) field [REQ-102.1]
- [x] #2 Given the Blue, Green and Red backs at the same card size, When their lattices are compared, Then each has the same diamond pattern with 8 to 12 diamonds across the card's width and only the colours differ [REQ-102.2]
- [x] #3 Given the Green and the Red back, When each drawing is mirrored left-right and mirrored top-bottom, Then each mirror image matches the original [REQ-102.3]
- [x] #4 Given the Green and the Red back on the table felt, When the white border colour is compared with the felt colour, Then the contrast ratio is at least 3:1 (including Green on green felt) [REQ-102.7]
- [x] #5 Given the stored Card back is Green or Red, When the table is loaded and network requests are recorded, Then drawing the back makes no image request [REQ-102.8]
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
1. CARD_BACKS const list drives CardBackSetting and parseSettings (accept green, red)
2. LATTICE_COLOURS gains green #14532D/#86C99A and red #9E1B24/#EE9AA0
3. Gallery sections card-back-green/red + darwin baselines; Linux baselines via the Visual workflow
4. Component acceptance tests (identical markup apart from colours, contrast), one e2e journey (Green on felt)

Full spec: doit/TASK-14.5/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Build: CARD_BACKS list, Green #14532D/#86C99A and Red #9E1B24/#EE9AA0 lattice colours, gallery sections, one e2e journey; gate PASS

Follow-ups: none tracked.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Green (#14532D field, #86C99A lines) and Red (#9E1B24 field, #EE9AA0 lines) card backs now reuse the Blue lattice exactly; parseSettings accepts 'green' and 'red' (CARD_BACKS list), so a stored Green or Red choice reaches every face-down card. Verification: lint, typecheck and npm test pass (2080 tests, coverage held); new acceptance test covers AC#1-5 (border, 10-diamond identical lattice, mirror symmetry, white border >= 3:1 vs felt/rail/seat, no image); one e2e journey (stored Green, no image request, axe clean) in Chromium and WebKit; 4 darwin + 4 Linux visual baselines (Visual run 49031883291). Judge round 1 PASS 11/11, code and security reviews no findings. Review: the two colour sets (Q-1, Q-2) were auto-accepted and are user-visible; assumptions A-1..A-5 in the story doc. Risks: no Settings control yet (TASK-14.2/14.4); older builds reject Green/Red records (accepted).
<!-- SECTION:FINAL_SUMMARY:END -->
