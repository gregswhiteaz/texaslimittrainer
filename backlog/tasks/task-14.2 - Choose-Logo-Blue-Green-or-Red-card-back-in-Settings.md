---
id: TASK-14.2
title: Choose Logo, Blue, Green or Red card back in Settings
status: In Progress
assignee:
  - '@claude'
created_date: '2026-12-12T17:45:00Z'
updated_date: '2026-12-12T22:43:00Z'
labels:
  - dream-tlh-fixes-and-prefs
milestone: m-4
dependencies:
  - TASK-14.3
  - TASK-14.5
references:
  - dreams/tlh-fixes-and-prefs/requirements.md
documentation:
  - doc-287
  - doc-288
parent_task_id: TASK-14
priority: high
type: feature
ordinal: 6000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
As a player, I want to pick the card back from swatches in Settings, so that face-down cards look the way that is easiest for me to read.

Settings gets a Card back setting: one radio group named "Card back" with exactly four swatches in this order: Logo, Blue, Green, Red. Each swatch is drawn with the same art the table uses for that back and named Logo/Blue/Green/Red (visible text or accessible name). Build the swatches as a real radio group here (role, name, one checked); E01-S03 adds the visible outline/check mark, touch size and keyboard checks. Selecting a swatch saves at once, no Save step, like the other settings (REQ-050). The choice survives closing and reopening the app. A change made from the in-session Settings overlay applies to face-down cards from the next screen update (REQ-050.5). Every face-down card on every screen (table seats, half-size seat marker, showdown, any other) must use the chosen back, and its accessible name stays "Face-down card" for every back. The stored field, Blue default and old-record loading come from E01-S04; Green/Red art from E01-S05.

## Requirements covered
- REQ-101 (Must): Card back setting — The Settings screen shall offer a Card back choice of Logo, Blue, Green or Red, shown as card-back swatches, and shall save the choice as soon as the user selects a swatch.
- REQ-102 (Must): Card back art — TLH Trainer shall draw every face-down card with the chosen card back, where the Blue, Green and Red backs are a white border around a fine diagonal diamond lattice in that colour.

Covers: REQ-101, REQ-102

## Notes
Settings UI: src/ui/settings/ (SettingsScreen, SettingsDialog, settings-save.ts). Use a native radio input group (or role=radiogroup/radio) so E01-S03 only adds the outline/check mark, touch sizing and keyboard verification.

Plan key: E01-S02 · Dream: tlh-fixes-and-prefs
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Given the Settings screen, When the Card back setting is shown, Then it is one radio group named "Card back" with exactly four swatches in the order Logo, Blue, Green, Red, each named with its choice name, and exactly one is checked [REQ-101.1, REQ-101.2, REQ-101.3]
- [ ] #2 Given the Card back swatches, When each swatch is compared with the table's face-down card for the same choice, Then it is drawn with the same art [REQ-101.2]
- [ ] #3 Given a fresh install, When Settings is opened, Then the Card back swatch Blue is the one checked [REQ-101.5]
- [ ] #4 Given Blue is selected, When I select the Red swatch, Then Red is saved immediately with no separate Save step and face-down cards show the red cross-hatch back [REQ-101.4]
- [ ] #5 Given I selected Red, When the app is closed and reopened, Then Settings shows Red selected and face-down cards show the red cross-hatch back [REQ-101.7]
- [ ] #6 Given a hand in progress with face-down cards, When I change the Card back to Green from the Settings overlay and close it, Then face-down cards show the green cross-hatch back from the next screen update [REQ-101.9]
- [ ] #7 Given each of Logo, Blue, Green and Red chosen in Settings in turn, When every screen that can show a face-down card is visited (table seats, half-size seat marker, showdown and any other face-down card), Then every face-down card uses the chosen back and none uses another back [REQ-102.5]
- [ ] #8 Given each of Logo, Blue, Green and Red chosen in Settings in turn, When a face-down card's accessible name is read, Then it is "Face-down card" [REQ-102.6]
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Every acceptance criterion has at least one automated test (unit, property or Playwright) that passes
- [ ] #2 `npm run lint`, `npm run typecheck` and `npm test` pass with zero errors
- [ ] #3 Coverage thresholds from the original baseline still hold
- [ ] #4 Stories that add or change a screen: Playwright test of the flow in Chromium and WebKit, and axe reports zero serious or critical violations
- [ ] #5 No new network requests beyond the app's own files [REQ-102.8]
- [ ] #6 Slow and timing checks stay opt-in (`npm run test:slow`), never in every CI push [REQ-105.1]
- [ ] #7 CI workflow is green on the story's branch
- [ ] #8 Story documentation is written and published to Backlog.md
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. CardBackSwatch (aria-hidden seat-marker art) exported from PlayingCard
2. Card back radio group (name card-back, CARD_BACKS order) in Settings Display after Deck colours; saves at once via changeSettings
3. Component tests incl. all-screens sweep per back; one e2e journey (Red from the screen, Green from the overlay, reload)
4. Docs: navigation order, settings.md (incl. line-50 rewrap)

Full spec: doit/TASK-14.2/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Build blocked-1: settings-overlay locked test counts 7 inputs; unlocked under TASK-12.3 to re-pin to 11 (recorded deviation).

Build blocked-2: e2e/settings.spec.ts pins the control list/Tab order; unlocked under its owners to add the Card back radios (recorded deviation).
<!-- SECTION:NOTES:END -->
