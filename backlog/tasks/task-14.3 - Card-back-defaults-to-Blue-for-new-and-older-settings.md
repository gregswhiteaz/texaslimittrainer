---
id: TASK-14.3
title: Card back defaults to Blue for new and older settings
status: Done
assignee:
  - '@claude'
created_date: '2026-12-12T17:45:00Z'
updated_date: '2026-12-12T21:37:00Z'
labels:
  - dream-tlh-fixes-and-prefs
milestone: m-4
dependencies:
  - TASK-14.1
references:
  - dreams/tlh-fixes-and-prefs/requirements.md
documentation:
  - doc-287
  - doc-288
  - doc-294
parent_task_id: TASK-14
priority: high
type: feature
ordinal: 4000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
As a player, I want my stored settings to carry a card back that defaults to Blue, so that the update never resets my preferences or breaks the app, and face-down cards follow my stored choice.

Foundation of the card-back setting, shipped before any picker so a redeploy never breaks existing users. The settings record gains a card back value (Logo, Blue, Green, Red); face-down cards are drawn with the stored back. On a fresh install or after the user's data is cleared (Reset data), the Card back is Blue. A stored settings record saved before this change has no card back field; it must load with Card back Blue and keep every other stored setting value (today parseSettings rejects records with missing fields, so the missing field must read as the default instead of failing). The Logo choice draws the v1.0.0 logo back unchanged.

## Requirements covered
- REQ-101 (Must): Card back setting — The Settings screen shall offer a Card back choice of Logo, Blue, Green or Red, shown as card-back swatches, and shall save the choice as soon as the user selects a swatch.
- REQ-102 (Must): Card back art — TLH Trainer shall draw every face-down card with the chosen card back, where the Blue, Green and Red backs are a white border around a fine diagonal diamond lattice in that colour.

Covers: REQ-101, REQ-102

## Notes
src/table/settings.ts parseSettings / DEFAULT_SETTINGS (add cardBack 'logo' | 'blue' | 'green' | 'red', default 'blue'); storage in src/storage/hand-store.ts; docs/storage/settings.md should note the new field and its default. ACs use stored-record fixtures; the Settings picker is E01-S02, which depends on this story.

Plan key: E01-S04 · Dream: tlh-fixes-and-prefs
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given a fresh install, When a hand is dealt, Then the stored Card back is Blue and every face-down card shows the Blue cross-hatch back [REQ-101.5]
- [x] #2 Given a stored settings record with Card back Logo, When the user's data is cleared (Reset data) and a hand is dealt, Then the stored Card back is Blue and every face-down card shows the Blue cross-hatch back [REQ-101.5]
- [x] #3 Given a stored settings record without a card back field and with Default speed Realistic, Auto-open review off, Four-colour deck on, When the app starts, Then Card back is Blue and Default speed, Auto-open review, Four-colour deck and every other stored setting keep their stored values [REQ-101.6]
- [x] #4 Given a stored settings record with Card back Logo, When a hand is dealt, Then every face-down card matches the v1.0.0 logo back unchanged [REQ-102.4]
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
1. Settings gains cardBack ('logo'|'blue'), default 'blue'; parseSettings reads a missing field as 'blue', rejects other values
2. CardBackContext at the App root feeds CardBack's default; explicit back prop overrides
3. Fixture updates: add cardBack: 'blue' to typed literals / expected records (owners' locked tests unlocked, Q-1)
4. Tests: settings-card-back unit, parseSettings rules, card-back-setting component, one e2e journey (old record loads as Blue)

Full spec: doit/TASK-14.3/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Build: Settings.cardBack ('logo'|'blue', default blue, missing reads as blue), CardBackContext at App root, fixture updates, one e2e journey; gate PASS

Follow-ups: none tracked (docs wrap NIT left for TASK-14.2, which edits docs/storage/settings.md).
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Card back is now a stored setting (cardBack: 'logo'|'blue', default Blue). Records saved before it (no field) load as Blue and keep all other values; no DB version bump or migration. Face-down cards read it through a new App-root CardBackContext, so Logo still draws the unchanged v1.0.0 back. Verified: all 13 SPEC items pass at judge round 1; npm test 2075 passed; typecheck/lint clean; branch CI and Visual green; 13 earlier-story locked tests only gained cardBack:'blue'. Review: 1 NIT (docs line wrap), no security findings. Assumptions to review: A-1 (other bad values still reset to defaults), A-3 (context, not prop). Follow-ups: no Settings control until TASK-14.2; Green/Red in TASK-14.5.
<!-- SECTION:FINAL_SUMMARY:END -->
