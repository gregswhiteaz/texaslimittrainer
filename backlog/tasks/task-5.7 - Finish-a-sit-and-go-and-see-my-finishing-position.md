---
id: TASK-5.7
title: >-
  Finish a sit-and-go by busting or winning all the chips and see my finishing
  position
status: Done
assignee:
  - '@claude'
created_date: '2026-11-17T22:47:00Z'
updated_date: '2026-11-30T04:53:00Z'
labels:
  - dream-limit-holdem-trainer
milestone: m-2
dependencies:
  - TASK-5.2
  - TASK-10.12
  - TASK-3.4
references:
  - dreams/limit-holdem-trainer/requirements.md
documentation:
  - doc-1
  - doc-2
  - doc-232
parent_task_id: TASK-5
priority: medium
type: feature
ordinal: 151000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
As a learner, I want the sit-and-go to end with my finishing position when it is decided, so that I get a clear tournament result without waiting for the bots to play it out.

When the user's stack is 0 at the end of a hand, the sit-and-go ends for the user: no further hand is dealt and the remaining hands are not played out. Finishing position = number of players left including the user = 1 + the number of other players holding chips after that hand (if a bot busts in the same hand it is not counted). When the user holds all chips, the sit-and-go ends with position 1. The session record stores finishing position and starting player count; the session then ends and the Session Report opens (E10-S01) showing e.g. '3rd of 6' (E10-S11). No rebuy is offered and no prize money is shown. With the Hand Review panel open, see E05-S06. Without it, the Session Report opens 1.5 s after the final result is shown (REQ-008.13). Leave table in a sit-and-go is E05-S10.

## Requirements covered
- REQ-008 (Should): Sit-and-go structure — In a sit-and-go, every player shall start with 1,500 chips, the limits shall rise every 10 hands following the published schedule, and the sit-and-go shall end when one player holds all chips.

Covers: REQ-008

## Notes
Use the E10-S01 report builder; the result text comes from E10-S11.

Plan key: E05-S05 · Dream: limit-holdem-trainer
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given a 6-player sit-and-go with the user and 2 bots holding chips, When the user's stack is 0 at the end of a hand and the Hand Review panel is not open, Then no further hand is dealt and the Session Report opens with the result '3rd of 6' [REQ-008.5, REQ-008.6]
- [x] #2 Given 4 players hold chips at the start of a hand, When the user and one bot both reach 0 in that hand, Then the user's finishing position is 3rd (the 2 bots still holding chips plus the user) [REQ-008.5]
- [x] #3 Given a 2-player sit-and-go, When the user's stack reaches 0, Then the result is '2nd of 2' [REQ-008.5, REQ-008.6]
- [x] #4 Given a 9-player sit-and-go, When the user wins the last chips of the last remaining bot, Then no further hand is dealt and the Session Report opens with the result '1st of 9' [REQ-008.6]
- [x] #5 Given the user busts in a sit-and-go, When the result is shown, Then no Rebuy or add-chips control is offered and no hand record exists for any later hand of that session [REQ-008.5]
- [x] #6 Given an ended sit-and-go, When its session record and Session Report are read, Then the session holds the finishing position and starting player count and no screen shows a prize or money amount for the result [REQ-008.6]
- [x] #7 Given a sit-and-go hand ends with the user's stack at 0 and the Hand Review panel closed, When the final result is shown, Then the Session Report opens 1.5 s after the result is shown and not before [REQ-008.13]
- [x] #8 Given a sit-and-go that ended (user busted or won all the chips), When the user returns to Home, Then it is not offered for Resume, because its session record has endedAt set (until TASK-5.2's interim 'over' step it reopened as 'over')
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
1. sitAndGoFinishingPosition(table): 1 + seats with chips when user on 0; 1 when user holds all
2. sessionRecord writes finishingPosition for an over sit-and-go (existing field)
3. sitAndGoEndDelay: 1.5 s after the final hand when nothing holds; hook then ends the session via onLeft (endSession sets endedAt)
4. findPausedSession skips an unended record with finishingPosition
5. Acceptance + unit tests; e2e bust '3rd of 6' and win '1st of 9'

Full spec: doit/TASK-5.7/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
AC#8 added from TASK-5.2 follow-up (SC-2)

Deviation (build): SPEC-09 'no $' read as no money amount/prize anywhere on the report and no $ in the header/Result list (W$SD stat label exists). See qa.md.

Build: finishing position on the final write, Session Report 1.5 s after the final hand via the Leave path (endedAt set), finished sessions not offered for Resume; gate PASS
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Sit-and-go end is built: when the user busts or wins every chip, no further hand is dealt, no rebuy is offered, and 1.5 s later (review panel closed) the Session Report opens with the finishing position (3rd of 6, 2nd of 2, 1st of 9). The session record stores finishingPosition; a finished session is never offered for Resume. Verified: judge PASS 13/13, npm test 1747 passed, golden 300/300, 10k-hand playtest 0 violations, Playwright 591 passed (new spec in Chromium and WebKit, axe clean), plus a manual browser run. Assumptions to review: A-1 to A-7 in the doc, and D-build-1 (SPEC-09 'no $' read as no $ in the header and Result list and no money amount or 'prize' on the report, because of the existing W$SD label). Risks: the common bust where the user made decisions has no automatic report until TASK-5.8 (Leave table is the interim route); table chips may still show $ (TASK-5.3); the hook-level hold test belongs to TASK-5.8 AC#3. A session left by pressing Home inside the 1.5 s window stays unended with no report but still counts in Statistics.
<!-- SECTION:FINAL_SUMMARY:END -->
