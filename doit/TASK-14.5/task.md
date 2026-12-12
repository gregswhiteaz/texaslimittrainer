File: /Users/gregwhite/Documents/claudeworkspaces/limitholdem/backlog/tasks/task-14.5 - Green-and-Red-cross-hatch-backs-stay-readable-on-the-felt.md

Task TASK-14.5 - Green and Red cross-hatch backs stay readable on the felt
==================================================

Status: ○ To Do
Priority: High
Type: feature
Ordinal: 5000
Created: 2026-12-12 17:49 (UTC)
Labels: dream-tlh-fixes-and-prefs
Milestone: m-4
Parent: TASK-14 - Choose a card back
References: dreams/tlh-fixes-and-prefs/requirements.md
Documentation: doc-287, doc-288, doc-289

Dependency Graph:
--------------------------------------------------
Depends on (1 direct, 2 total):
└─ TASK-14.3 - Card back defaults to Blue for new and older settings [completed]
   └─ TASK-14.1 - Face-down cards show the Blue cross-hatch back [completed]

Dependents (2 direct, 3 total):
├─ TASK-14 - Choose a card back [To Do]
└─ TASK-14.2 - Choose Logo, Blue, Green or Red card back in Settings [To Do]
   ├─ TASK-14 - Choose a card back [To Do] (shown above)
   └─ TASK-14.4 - Card back swatches work by keyboard and touch and mark the choice without colour [To Do]
      └─ TASK-14 - Choose a card back [To Do] (shown above)

Description:
--------------------------------------------------
As a player, I want the cross-hatch back in a second or third colour, so that I can pick the colour that is easiest for me to read and still see each card's edge.

Green and Red backs use exactly the Blue lattice pattern (white border on all four sides, diagonal diamond lattice of lighter lines on a field of the colour, 8 to 12 diamonds across, left-right and top-bottom symmetrical); only the colour changes. The white border must keep at least 3:1 contrast against the felt, including Green on green felt. Original inline vector art, no image download. Shown on the table when the stored Card back is Green or Red (field from E01-S04); the Settings picker is E01-S02.

## Requirements covered
- REQ-102 (Must): Card back art — TLH Trainer shall draw every face-down card with the chosen card back, where the Blue, Green and Red backs are a white border around a fine diagonal diamond lattice in that colour.

Covers: REQ-102

## Notes
Reuse the colour-parametrised lattice from E01-S01 (src/ui/cards/PlayingCard.tsx, card-art.ts); only add the two colour sets.

Plan key: E01-S05 · Dream: tlh-fixes-and-prefs

Acceptance Criteria:
--------------------------------------------------
- [ ] #1 Given the stored Card back is Green (then Red), When a hand is dealt, Then every opponent's face-down card shows a white border on all four sides around lighter diagonal diamond lattice lines on a green (then red) field [REQ-102.1]
- [ ] #2 Given the Blue, Green and Red backs at the same card size, When their lattices are compared, Then each has the same diamond pattern with 8 to 12 diamonds across the card's width and only the colours differ [REQ-102.2]
- [ ] #3 Given the Green and the Red back, When each drawing is mirrored left-right and mirrored top-bottom, Then each mirror image matches the original [REQ-102.3]
- [ ] #4 Given the Green and the Red back on the table felt, When the white border colour is compared with the felt colour, Then the contrast ratio is at least 3:1 (including Green on green felt) [REQ-102.7]
- [ ] #5 Given the stored Card back is Green or Red, When the table is loaded and network requests are recorded, Then drawing the back makes no image request [REQ-102.8]

Definition of Done:
--------------------------------------------------
- [ ] #1 Every acceptance criterion has at least one automated test (unit, property or Playwright) that passes
- [ ] #2 `npm run lint`, `npm run typecheck` and `npm test` pass with zero errors
- [ ] #3 Coverage thresholds from the original baseline still hold
- [ ] #4 Stories that add or change a screen: Playwright test of the flow in Chromium and WebKit, and axe reports zero serious or critical violations
- [ ] #5 No new network requests beyond the app's own files [REQ-102.8]
- [ ] #6 Slow and timing checks stay opt-in (`npm run test:slow`), never in every CI push [REQ-105.1]
- [ ] #7 CI workflow is green on the story's branch
- [ ] #8 Story documentation is written and published to Backlog.md

