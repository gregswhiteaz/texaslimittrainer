File: /Users/gregwhite/Documents/claudeworkspaces/limitholdem/backlog/tasks/task-14.4 - Card-back-swatches-are-accessible-by-keyboard-touch-and-screen-reader.md

Task TASK-14.4 - Card back swatches work by keyboard and touch and mark the choice without colour
==================================================

Status: ○ To Do
Priority: High
Type: feature
Ordinal: 9000
Created: 2026-12-12 17:45 (UTC)
Updated: 2026-12-12 17:49 (UTC)
Labels: dream-tlh-fixes-and-prefs
Milestone: m-4
Parent: TASK-14 - Choose a card back
References: dreams/tlh-fixes-and-prefs/requirements.md
Documentation: doc-287, doc-288

Dependency Graph:
--------------------------------------------------
Depends on (1 direct, 4 total):
└─ TASK-14.2 - Choose Logo, Blue, Green or Red card back in Settings [completed]
   ├─ TASK-14.3 - Card back defaults to Blue for new and older settings [completed]
   │  └─ TASK-14.1 - Face-down cards show the Blue cross-hatch back [completed]
   └─ TASK-14.5 - Green and Red cross-hatch backs stay readable on the felt [completed]
      └─ TASK-14.3 - Card back defaults to Blue for new and older settings [completed] (shown above)

Dependents (1 direct, 1 total):
└─ TASK-14 - Choose a card back [To Do]

Description:
--------------------------------------------------
As a player using keyboard, touch or without colour vision, I want to select a card back swatch without a mouse or colour vision, so that I can change the card back whatever way I use the app.

The Card back radio group exists from E01-S02. This story makes the selected swatch visibly marked by an outline and a check mark (not colour alone), gives each swatch a touch target of at least 44 x 44 CSS px, and verifies keyboard-only use: Tab into the group, arrow keys move, Space selects.

## Requirements covered
- REQ-101 (Must): Card back setting — The Settings screen shall offer a Card back choice of Logo, Blue, Green or Red, shown as card-back swatches, and shall save the choice as soon as the user selects a swatch.

Covers: REQ-101

## Notes
Global DoD covers the Playwright Chromium + WebKit flow and axe zero serious/critical for this screen. Face-down card accessible names are checked in E01-S02.

Plan key: E01-S03 · Dream: tlh-fixes-and-prefs

Acceptance Criteria:
--------------------------------------------------
- [ ] #1 Given any swatch is selected, When the group is viewed with colour removed (greyscale), Then the selected swatch alone shows an outline and a check mark [REQ-101.3]
- [ ] #2 Given the Settings screen on desktop and phone layouts, When each swatch's touch target is measured, Then it is at least 44 x 44 CSS px [REQ-101.8]
- [ ] #3 Given keyboard-only use with Blue selected, When I Tab into the Card back group, press Right Arrow to reach Green and press Space, Then Green is selected and saved [REQ-101.10]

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

