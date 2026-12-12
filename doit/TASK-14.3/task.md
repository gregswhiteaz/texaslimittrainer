File: /Users/gregwhite/Documents/claudeworkspaces/limitholdem/backlog/tasks/task-14.3 - Card-back-defaults-to-Blue-for-new-and-older-settings.md

Task TASK-14.3 - Card back defaults to Blue for new and older settings
==================================================

Status: ○ To Do
Priority: High
Type: feature
Ordinal: 4000
Created: 2026-12-12 17:45 (UTC)
Updated: 2026-12-12 17:49 (UTC)
Labels: dream-tlh-fixes-and-prefs
Milestone: m-4
Parent: TASK-14 - Choose a card back
References: dreams/tlh-fixes-and-prefs/requirements.md
Documentation: doc-287, doc-288

Dependency Graph:
--------------------------------------------------
Depends on (1 direct, 1 total):
└─ TASK-14.1 - Face-down cards show the Blue cross-hatch back [completed]

Dependents (3 direct, 4 total):
├─ TASK-14 - Choose a card back [To Do]
├─ TASK-14.2 - Choose Logo, Blue, Green or Red card back in Settings [To Do]
│  ├─ TASK-14 - Choose a card back [To Do] (shown above)
│  └─ TASK-14.4 - Card back swatches work by keyboard and touch and mark the choice without colour [To Do]
│     └─ TASK-14 - Choose a card back [To Do] (shown above)
└─ TASK-14.5 - Green and Red cross-hatch backs stay readable on the felt [To Do]
   ├─ TASK-14 - Choose a card back [To Do] (shown above)
   └─ TASK-14.2 - Choose Logo, Blue, Green or Red card back in Settings [To Do] (shown above)

Description:
--------------------------------------------------
As a player, I want my stored settings to carry a card back that defaults to Blue, so that the update never resets my preferences or breaks the app, and face-down cards follow my stored choice.

Foundation of the card-back setting, shipped before any picker so a redeploy never breaks existing users. The settings record gains a card back value (Logo, Blue, Green, Red); face-down cards are drawn with the stored back. On a fresh install or after the user's data is cleared (Reset data), the Card back is Blue. A stored settings record saved before this change has no card back field; it must load with Card back Blue and keep every other stored setting value (today parseSettings rejects records with missing fields, so the missing field must read as the default instead of failing). The Logo choice draws the v1.0.0 logo back unchanged.

## Requirements covered
- REQ-101 (Must): Card back setting — The Settings screen shall offer a Card back choice of Logo, Blue, Green or Red, shown as card-back swatches, and shall save the choice as soon as the user selects a swatch.
- REQ-102 (Must): Card back art — TLH Trainer shall draw every face-down card with the chosen card back, where the Blue, Green and Red backs are a white border around a fine diagonal diamond lattice in that colour.

Covers: REQ-101, REQ-102

## Notes
src/table/settings.ts parseSettings / DEFAULT_SETTINGS (add cardBack 'logo' | 'blue' | 'green' | 'red', default 'blue'); storage in src/storage/hand-store.ts; docs/storage/settings.md should note the new field and its default. ACs use stored-record fixtures; the Settings picker is E01-S02, which depends on this story.

Plan key: E01-S04 · Dream: tlh-fixes-and-prefs

Acceptance Criteria:
--------------------------------------------------
- [ ] #1 Given a fresh install, When a hand is dealt, Then the stored Card back is Blue and every face-down card shows the Blue cross-hatch back [REQ-101.5]
- [ ] #2 Given a stored settings record with Card back Logo, When the user's data is cleared (Reset data) and a hand is dealt, Then the stored Card back is Blue and every face-down card shows the Blue cross-hatch back [REQ-101.5]
- [ ] #3 Given a stored settings record without a card back field and with Default speed Realistic, Auto-open review off, Four-colour deck on, When the app starts, Then Card back is Blue and Default speed, Auto-open review, Four-colour deck and every other stored setting keep their stored values [REQ-101.6]
- [ ] #4 Given a stored settings record with Card back Logo, When a hand is dealt, Then every face-down card matches the v1.0.0 logo back unchanged [REQ-102.4]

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

