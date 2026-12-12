---
id: TASK-14.1
title: Face-down cards show the Blue cross-hatch back
status: Done
assignee:
  - '@claude'
created_date: '2026-12-12T17:45:00Z'
updated_date: '2026-12-12T20:52:00Z'
labels:
  - dream-tlh-fixes-and-prefs
milestone: m-3
dependencies: []
references:
  - dreams/tlh-fixes-and-prefs/requirements.md
documentation:
  - doc-287
  - doc-288
  - doc-293
parent_task_id: TASK-14
priority: high
type: feature
ordinal: 2000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
As a player, I want every face-down card drawn with a clear Blue cross-hatch back, so that I can see opponents' cards at table size instead of a tiny logo.

Thinnest visible slice of the card-back change: replace the v1.0.0 logo back with the Blue cross-hatch back everywhere a face-down card is drawn (no setting yet). Cross-hatch back = white border on all four sides around a diagonal diamond lattice: lighter lattice lines on a blue field; 8 to 12 diamonds across the card width; left-right and top-bottom symmetrical. Must apply to every face-down card in the app (opponents' hole cards, the half-size seat marker and any other face-down card). The accessible name stays "Face-down card". The white border needs at least 3:1 contrast against the table felt. Art is original vector artwork (a generic lattice), not a copy of any commercial deck, and adds no image download. Keep the v1.0.0 logo back drawable (E01-S04 shows it when the stored choice is Logo).

## Requirements covered
- REQ-102 (Must): Card back art — TLH Trainer shall draw every face-down card with the chosen card back, where the Blue, Green and Red backs are a white border around a fine diagonal diamond lattice in that colour.

Covers: REQ-102

## Notes
Card back is drawn by CardBack in src/ui/cards/PlayingCard.tsx (currently BACK_FILL/BACK_FRAME + logo <image>); art constants live in src/ui/cards/card-art.ts. The 'small' size (half-size seat marker) is the smallest card size. Build the lattice parametrised by colour (back-variant prop) so E01-S05 only adds Green/Red colours and E01-S04 can pass the stored back.

Plan key: E01-S01 · Dream: tlh-fixes-and-prefs
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given a fresh install, When a hand is dealt, Then every opponent's face-down hole card shows a white border on all four sides around lighter diagonal diamond lattice lines on a blue field [REQ-102.1, REQ-102.5]
- [x] #2 Given the Blue back rendered at the smallest card size used on the table, When its lattice is counted, Then it has between 8 and 12 diamonds across the card's width [REQ-102.2]
- [x] #3 Given the Blue back, When the drawing is mirrored left-right and mirrored top-bottom, Then each mirror image matches the original [REQ-102.3]
- [x] #4 Given a fresh install, When every screen that can show a face-down card is visited (table seats, seat markers, showdown and any other face-down card), Then no element draws the old logo back art [REQ-102.5]
- [x] #5 Given the Blue back on any screen, When its accessible name is read, Then it is "Face-down card" [REQ-102.6]
- [x] #6 Given the Blue back on the table felt, When the white border colour is compared with the felt colour, Then the contrast ratio is at least 3:1 [REQ-102.7]
- [x] #7 Given the table is loaded with face-down cards showing the Blue back, When network requests are recorded, Then drawing the back makes no image request (the lattice is inline vector art) [REQ-102.8]
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 The lattice is reviewed as an original generic diamond pattern built from simple geometry, not traced from or copying any commercial deck's back design [REQ-102.8]
- [x] #2 Every acceptance criterion has at least one automated test (unit, property or Playwright) that passes
- [x] #3 `npm run lint`, `npm run typecheck` and `npm test` pass with zero errors
- [x] #4 Coverage thresholds from the original baseline still hold
- [x] #5 Stories that add or change a screen: Playwright test of the flow in Chromium and WebKit, and axe reports zero serious or critical violations
- [x] #6 No new network requests beyond the app's own files [REQ-102.8]
- [x] #7 Slow and timing checks stay opt-in (`npm run test:slow`), never in every CI push [REQ-105.1]
- [x] #8 CI workflow is green on the story's branch
- [x] #9 Story documentation is written and published to Backlog.md
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Pure lattice geometry (latticeSegments/latticePath, 10x10) and LATTICE_COLOURS in card-art
2. CardBack back prop ('logo' | 'blue', default 'blue'); logo art kept behind back='logo'
3. Gallery: logo section uses back='logo', new card-back-blue section
4. Update tests that assumed the logo on the table; extend the no-image request test
5. Regenerate darwin baselines (builder); Linux baselines via the Visual workflow (orchestrator)

Full spec: doit/TASK-14.1/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Follow-ups: TASK-1.62 (WebKit last-config flake seen in branch CI). Duplicated card-back check in e2e/table-art.spec.ts: not tracked (below the value bar).
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Every face-down card now shows a Blue cross-hatch back: white border, 10x10 diamond lattice (#8EB0E6 lines on #1F4E9C field), inline SVG with no image. CardBack gained a back prop ('blue' default, 'logo' kept but unused) and lattice colours come from a table for TASK-14.5. Verified: 15/15 SPEC items pass (judge round 2; round 1 failed only on an unrelated WebKit flake in e2e/last-config.spec.ts:345, passed on re-run); npm test 2068 passed, lint/typecheck clean, Linux baselines from Visual run 49022501153. Assumptions to review: 10x10 lattice and the three colours (A-1, A-2). Risks: one MINOR duplicated check in e2e/table-art.spec.ts; last-config WebKit flake.
<!-- SECTION:FINAL_SUMMARY:END -->
