File: /Users/gregwhite/Documents/claudeworkspaces/limitholdem/backlog/tasks/task-14.1 - Face-down-cards-show-the-Blue-cross-hatch-back.md

Task TASK-14.1 - Face-down cards show the Blue cross-hatch back
==================================================

Status: ○ To Do
Priority: High
Type: feature
Ordinal: 2000
Created: 2026-12-12 17:45 (UTC)
Updated: 2026-12-12 17:49 (UTC)
Labels: dream-tlh-fixes-and-prefs
Milestone: m-3
Parent: TASK-14 - Choose a card back
References: dreams/tlh-fixes-and-prefs/requirements.md
Documentation: doc-287, doc-288

Dependency Graph:
--------------------------------------------------
Dependents (2 direct, 5 total):
├─ TASK-14 - Choose a card back [To Do]
└─ TASK-14.3 - Card back defaults to Blue for new and older settings [To Do]
   ├─ TASK-14 - Choose a card back [To Do] (shown above)
   ├─ TASK-14.2 - Choose Logo, Blue, Green or Red card back in Settings [To Do]
   │  ├─ TASK-14 - Choose a card back [To Do] (shown above)
   │  └─ TASK-14.4 - Card back swatches work by keyboard and touch and mark the choice without colour [To Do]
   │     └─ TASK-14 - Choose a card back [To Do] (shown above)
   └─ TASK-14.5 - Green and Red cross-hatch backs stay readable on the felt [To Do]
      ├─ TASK-14 - Choose a card back [To Do] (shown above)
      └─ TASK-14.2 - Choose Logo, Blue, Green or Red card back in Settings [To Do] (shown above)

Description:
--------------------------------------------------
As a player, I want every face-down card drawn with a clear Blue cross-hatch back, so that I can see opponents' cards at table size instead of a tiny logo.

Thinnest visible slice of the card-back change: replace the v1.0.0 logo back with the Blue cross-hatch back everywhere a face-down card is drawn (no setting yet). Cross-hatch back = white border on all four sides around a diagonal diamond lattice: lighter lattice lines on a blue field; 8 to 12 diamonds across the card width; left-right and top-bottom symmetrical. Must apply to every face-down card in the app (opponents' hole cards, the half-size seat marker and any other face-down card). The accessible name stays "Face-down card". The white border needs at least 3:1 contrast against the table felt. Art is original vector artwork (a generic lattice), not a copy of any commercial deck, and adds no image download. Keep the v1.0.0 logo back drawable (E01-S04 shows it when the stored choice is Logo).

## Requirements covered
- REQ-102 (Must): Card back art — TLH Trainer shall draw every face-down card with the chosen card back, where the Blue, Green and Red backs are a white border around a fine diagonal diamond lattice in that colour.

Covers: REQ-102

## Notes
Card back is drawn by CardBack in src/ui/cards/PlayingCard.tsx (currently BACK_FILL/BACK_FRAME + logo <image>); art constants live in src/ui/cards/card-art.ts. The 'small' size (half-size seat marker) is the smallest card size. Build the lattice parametrised by colour (back-variant prop) so E01-S05 only adds Green/Red colours and E01-S04 can pass the stored back.

Plan key: E01-S01 · Dream: tlh-fixes-and-prefs

Acceptance Criteria:
--------------------------------------------------
- [ ] #1 Given a fresh install, When a hand is dealt, Then every opponent's face-down hole card shows a white border on all four sides around lighter diagonal diamond lattice lines on a blue field [REQ-102.1, REQ-102.5]
- [ ] #2 Given the Blue back rendered at the smallest card size used on the table, When its lattice is counted, Then it has between 8 and 12 diamonds across the card's width [REQ-102.2]
- [ ] #3 Given the Blue back, When the drawing is mirrored left-right and mirrored top-bottom, Then each mirror image matches the original [REQ-102.3]
- [ ] #4 Given a fresh install, When every screen that can show a face-down card is visited (table seats, seat markers, showdown and any other face-down card), Then no element draws the old logo back art [REQ-102.5]
- [ ] #5 Given the Blue back on any screen, When its accessible name is read, Then it is "Face-down card" [REQ-102.6]
- [ ] #6 Given the Blue back on the table felt, When the white border colour is compared with the felt colour, Then the contrast ratio is at least 3:1 [REQ-102.7]
- [ ] #7 Given the table is loaded with face-down cards showing the Blue back, When network requests are recorded, Then drawing the back makes no image request (the lattice is inline vector art) [REQ-102.8]

Definition of Done:
--------------------------------------------------
- [ ] #1 The lattice is reviewed as an original generic diamond pattern built from simple geometry, not traced from or copying any commercial deck's back design [REQ-102.8]
- [ ] #2 Every acceptance criterion has at least one automated test (unit, property or Playwright) that passes
- [ ] #3 `npm run lint`, `npm run typecheck` and `npm test` pass with zero errors
- [ ] #4 Coverage thresholds from the original baseline still hold
- [ ] #5 Stories that add or change a screen: Playwright test of the flow in Chromium and WebKit, and axe reports zero serious or critical violations
- [ ] #6 No new network requests beyond the app's own files [REQ-102.8]
- [ ] #7 Slow and timing checks stay opt-in (`npm run test:slow`), never in every CI push [REQ-105.1]
- [ ] #8 CI workflow is green on the story's branch
- [ ] #9 Story documentation is written and published to Backlog.md

