---
id: TASK-12.5
title: Choose the default speed for new sessions in Settings
status: Done
assignee:
  - '@claude'
created_date: '2026-11-17T22:47:00Z'
updated_date: '2026-12-12T22:43:00Z'
labels:
  - dream-limit-holdem-trainer
milestone: m-2
dependencies:
  - TASK-12.1
  - TASK-2.11
references:
  - dreams/limit-holdem-trainer/requirements.md
documentation:
  - doc-1
  - doc-2
  - doc-253
parent_task_id: TASK-12
priority: medium
type: feature
ordinal: 160000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
As a learner, I want to set Rapid or Realistic as my default speed, so that every new game starts at the pace I prefer without changing it each time.

Settings 'Default speed': Rapid or Realistic, default Rapid. Writes the same settings-store value that E02-S11 reads to pre-fill Game Config's speed (REQ-012.3: speed always comes from this setting, never from the last session). The default speed does not change the speed of a session already running (that is the table's speed control, E03-S14); it applies from the next Game Config shown.

## Requirements covered
- REQ-012 (Could): Remember last configuration — When the Game Config screen opens, TLH Trainer shall pre-fill every field with the values used for the most recently started session.
- REQ-050 (Should): Settings options — The Settings screen shall offer default speed, auto-open Hand Review, show opponent styles and four-colour deck, and each change shall take effect immediately and persist across launches.

Covers: REQ-012, REQ-050

Plan key: E12-S04 · Dream: limit-holdem-trainer
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given a fresh install, When the Settings screen is shown, Then Default speed offers exactly Rapid and Realistic with Rapid selected [REQ-050.1]
- [x] #2 Given the last session was started at Rapid and Default speed is Realistic in Settings, When Game Config opens, Then Realistic is pre-selected [REQ-050.1, REQ-012.3]
- [x] #3 Given Default speed is Realistic, When the app is closed and relaunched, Then Settings shows Realistic and Game Config pre-selects Realistic [REQ-050.1]
- [x] #4 Given a session running at Rapid, When the user sets Default speed to Realistic in the Settings overlay and closes it, Then the running session stays at Rapid and the next Game Config pre-selects Realistic [REQ-050.1, REQ-050.5]
- [x] #5 Given the last session was started at Realistic and Default speed is Rapid in Settings, When Game Config opens, Then Rapid is pre-selected [REQ-050.1, REQ-012.3]
- [x] #6 Given the settings store created by TASK-12.1, When the default speed is chosen in Settings, Then it is written through a validated write API next to readSettings() and read back on the next launch
- [x] #7 Given the Settings screen controls, When a control's change event fires, Then a component-level test (event-capable renderer) shows the handler is called with the merged record, and not at all while settings are loading
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 Every acceptance criterion has at least one automated test (unit, property or Playwright) that passes
- [x] #2 `npm run lint`, `npm run typecheck` and `npm test` pass with zero errors [REQ-059.1, REQ-059.4]
- [x] #3 The golden-spot suite passes 100% (applies from the story that creates the suite, E07-S14, onward) [REQ-039.4]
- [x] #4 Coverage thresholds hold: >= 90% engine/bots/advice/statistics, >= 70% overall [REQ-059.3]
- [x] #5 Engine, bots, advice and statistics code imports no UI or browser-only code [REQ-059.2]
- [x] #6 Stories that touch the engine, bots or advice: a 10,000-hand playtest reports zero invariant violations (applies once the playtest runner exists, E01-S07, onward) [REQ-056.1]
- [x] #7 Stories that add or change a screen: Playwright test of the screen flow in Chromium and WebKit, and axe reports zero serious or critical violations (axe tooling is provisioned in the toolchain story E01-S01) [REQ-057.1]
- [x] #8 No new network requests beyond the app's own files [REQ-058.1]
- [x] #9 Strategy-content stories: text is original and every chart, range or golden spot carries its justification [REQ-061.2]
- [x] #10 CI workflow is green on the story's branch (applies once the CI story E01-S02 is done; E01-S01 instead passes the same checks locally) [REQ-064.2]
- [x] #11 Story documentation is written and published to Backlog.md
- [x] #12 Stories that add a screen or dialog: once the offline service worker exists (E13-S07), the screen works with the network disabled
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Settings Play section: 'Default speed' fieldset with Rapid/Realistic radios (44x44), saved via writeSettings
2. Re-pin locked Settings e2e + opponent-styles test (Q-4)
3. happy-dom dev dependency for the AC#7 real-event test only (Q-1)
4. Acceptance + e2e: persists across relaunch, current session unaffected, next Game Config uses it, layout 1280x720 wide fonts

Full spec: doit/TASK-12.5/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
AC added from TASK-12.1 follow-up (doc-141): store exists with defaults but nothing writes or reads it yet.

AC added from TASK-12.2 follow-up (doc-142).

Build: Settings Play 'Default speed' radios (Rapid/Realistic) saved via writeSettings; locked Settings tests re-pinned (Q-4); happy-dom 21.0.4 dev dependency for the real-event test (Q-1); gate PASS

Locked test amended by TASK-12.6 Q-1 (D-5) for the new review-panel toggle; no assertion dropped.

Locked test edit approved under TASK-12.7 Q-1 (Deck colours radios).

Locked test(s) unlocked for TASK-12.4 D-7 (Q-4..Q-8, auto-accepted): Reset all data button/dialog re-pins, no assertion removed.

TASK-14.3 (Q-1, autopilot): locked tests unlocked to add cardBack: 'blue' to Settings literals / expected records; no assertion removed.

TASK-14.2 (autopilot): e2e/settings.spec.ts unlocked to add the Card back radios to the pinned control list and Tab order.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Added a Default speed fieldset (Rapid/Realistic radios) to the Settings Play section; it saves at once through writeSettings and Game Config already opens at it. Verified: judge 13/13 in Chromium and WebKit, full e2e 643 passed, review had no findings. Review: new dev dependency happy-dom 21.0.4 (exact-pinned, dev-only, used by one test), the layout, and locked re-pins in e2e/settings.spec.ts and opponent-styles.acceptance. AC#4 is checked through Home/Settings/Resume; the overlay path is an AC on TASK-12.3.
<!-- SECTION:FINAL_SUMMARY:END -->
