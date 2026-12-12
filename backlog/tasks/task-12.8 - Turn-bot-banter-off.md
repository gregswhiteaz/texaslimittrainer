---
id: TASK-12.8
title: Turn bot banter off
status: Done
assignee:
  - '@claude'
created_date: '2026-11-17T22:47:00Z'
updated_date: '2026-12-12T21:05:00Z'
labels:
  - dream-limit-holdem-trainer
milestone: m-2
dependencies:
  - TASK-12.1
  - TASK-4.2
references:
  - dreams/limit-holdem-trainer/requirements.md
documentation:
  - doc-1
  - doc-2
  - doc-271
parent_task_id: TASK-12
priority: low
type: feature
ordinal: 163000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
As a learner, I want to turn bot banter off, so that I can play without speech bubbles when I want to concentrate.

Settings toggle 'Bot banter', default on. When off, no bot shows a speech bubble (banter from E04-S07/S08). Saved at once, kept across launches; a mid-session change applies from the next table event. Banter choice uses its own seeded generator, so turning banter off never changes bot decisions.

## Requirements covered
- REQ-071 (Could): Bot banter — Where banter is turned on in Settings, a bot shall occasionally show a short, original speech-bubble line matching its style after table events, at most once per 10 hands per bot.

Covers: REQ-071

Plan key: E12-S07 · Dream: limit-holdem-trainer
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given a fresh install, When the Settings screen is shown, Then it has a 'Bot banter' toggle that is on [REQ-071.5]
- [x] #2 Given 'Bot banter' is off, When a 1,000-hand seeded 6-max Mixed session is played, Then zero speech bubbles are shown [REQ-071.5]
- [x] #3 Given the same seed played once with banter on and once with banter off, When the two hand histories are compared, Then every bot action is identical [REQ-071.5]
- [x] #4 Given 'Bot banter' was turned off, When the app is closed and relaunched, Then the toggle is still off [REQ-071.5]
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
1. 'Bot banter' checkbox (default on) last in Settings Display, shared screen + overlay; saves existing botBanter field (no format change)
2. App -> TableScreen -> Table -> useBanter(enabled): off shows and logs nothing, bot decisions untouched
3. Locked edits Q-1: settings.spec control list/Tab order, overlay input count 6->7, Display checkbox count 1->2
4. Tests: 1,000-hand no-bubble + on/off identical actions (vitest), e2e toggle/persist; slow opt-in browser replay check
5. Docs

Full spec: doit/TASK-12.8/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Build: 'Bot banter' checkbox last in Settings Display (screen + overlay); useBanter(enabled) shows/logs nothing when off, decisions untouched. Locked edits Q-1 (3). Slow opt-in replay spec. Gate PASS (14 files; 709 lines vs 620 warn, mostly tests).

Deviation Q-2: A-6 reversed — bot-banter replay e2e back in every-push suite (runs ~4 s), extended to H+5 hands (review r1 MAJOR).

TASK-14.3 (Q-1, autopilot): locked tests unlocked to add cardBack: 'blue' to Settings literals / expected records; no assertion removed.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Added a 'Bot banter' checkbox (last control of Display, default on) in Settings and the table overlay; it saves at once via the existing botBanter field, and useBanter gets an enabled flag so no bubble shows or is logged while off. Bot decisions are untouched (separate generator). Verified: all 13 SPEC items pass in judge round 1; npm test 1965/0, lint and typecheck clean, Chromium+WebKit e2e pass, 1,000-hand and 170-hand browser on/off runs give identical bot actions. Review: 2 rounds, 1 MAJOR + 2 MINOR fixed. To review: Q-1 (three locked-test edits in TASK-12.1/12.3/12.2 specs, no assertion removed), Q-2 (replay e2e runs on every push, about 6 s, reversing assumption A-6), assumptions A-1..A-5. No follow-ups.
<!-- SECTION:FINAL_SUMMARY:END -->
