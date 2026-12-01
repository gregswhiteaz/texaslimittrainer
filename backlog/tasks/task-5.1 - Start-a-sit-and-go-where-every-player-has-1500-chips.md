---
id: TASK-5.1
title: Start a sit-and-go where every player has 1,500 chips
status: Done
assignee:
  - '@claude'
created_date: '2026-11-17T22:46:00Z'
updated_date: '2026-11-30T13:37:00Z'
labels:
  - dream-limit-holdem-trainer
milestone: m-2
dependencies:
  - TASK-2.4
  - TASK-3.10
  - TASK-1.16
references:
  - dreams/limit-holdem-trainer/requirements.md
documentation:
  - doc-1
  - doc-2
  - doc-230
parent_task_id: TASK-5
priority: medium
type: feature
ordinal: 104000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
As a learner, I want to start a sit-and-go in which every player begins with 1,500 chips, so that I can practise tournament-style play where everyone starts equal.

Game Config already passes game type Sit-and-go with no stake (E02-S04). This story makes Start game play the sit-and-go structure: the engine receives a sit-and-go table definition instead of a cash stake; every player (user and bots) starts with 1,500 chips at level 1 (small bet 20, big bet 40, blinds 10/20). There is no buy-in and no rebuy in a sit-and-go. The session record (E03-S11) stores game type sit-and-go and the starting player count. The playtest CLI's `--game sng` option (E01) plays successive sit-and-gos with this structure, each starting fresh, until the requested number of hands is reached. Rising limits are E05-S02, empty seats E05-S04, finishing E05-S05.

## Requirements covered
- REQ-008 (Should): Sit-and-go structure — In a sit-and-go, every player shall start with 1,500 chips, the limits shall rise every 10 hands following the published schedule, and the sit-and-go shall end when one player holds all chips.

Covers: REQ-008

## Notes
Model the sit-and-go as a table definition with a level schedule so E05-S02 only adds levels. PlayerView must expose game type and the current level's big bet (E07-S17 needs both).

Plan key: E05-S01 · Dream: limit-holdem-trainer
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given Game Config with Sit-and-go and 6 players chosen, When the user chooses Start game, Then the Table opens with the user and 5 bots each holding 1,500 chips and the first hand posts blinds of 10 and 20 [REQ-008.1, REQ-008.2]
- [x] #2 Given each table size from 2 to 10, When a sit-and-go starts, Then every seated player holds exactly 1,500 chips before the first hand [REQ-008.1]
- [x] #3 Given a sit-and-go has started, When the session record is read, Then it holds game type sit-and-go, the starting player count and no stake or buy-in [REQ-008.1, REQ-008.6]
- [x] #4 Given `npm run playtest -- --game sng --size 6 --hands 10000 --seed 42`, When it runs, Then every sit-and-go it plays starts with 1,500 chips per player, the chips at each table always total 9,000, zero invariant violations are reported and it exits 0 [REQ-008.1]
- [x] #5 Given the same sit-and-go playtest seed and options, When it is run twice, Then the two outputs are byte-identical [REQ-008.1]
- [x] #6 Given the sit-and-go level constants, When the engine and playtest set up a sit-and-go, Then HandConfig/PlayerView carry game type and level, and the playtest's SNG_STAKES/SNG_STARTING_CHIPS are merged with src/table/session.ts SIT_AND_GO_LEVEL_1/SIT_AND_GO_STARTING_CHIPS (one source of truth)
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
1. New src/engine/sit-and-go.ts (starting chips 1,500 + level schedule, level 1 only)
2. Replace duplicate SNG constants in playtest runner
3. Add gameType/level to HandConfig, HandState, PlayerView (validated)
4. Acceptance tests for AC#1-AC#6; 10k-hand runs in slow group, 1k in every push
5. Playtest sng output byte-identical to base

Full spec: doit/TASK-5.1/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Follow-up from TASK-1.5 (doc-13): PlayerView cannot show game type or sit-and-go level until HandConfig carries them; add both to HandConfig and PlayerView here.

AC added from TASK-2.4 follow-up

Build: engine sit-and-go module (1,500 chips, level schedule), gameType/level on HandConfig/HandState/PlayerView, playtest uses engine constants (sng output hash unchanged); gate PASS

Follow-up: TASK-5.4 AC#8 (session/hand record level must come from the live level, not hardcoded 1).

TASK-5.5 Q-1: locked header test unlocked; sit-and-go header expectation re-pinned (no assertion dropped).
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Sit-and-go start now reads one engine definition (1,500 chips, level-1 limits 20/40, blinds 10/20, via src/engine/sit-and-go.ts). Game type and level are carried on HandConfig, HandState and PlayerView, and the playtest's duplicate constants are removed. Verified: judge round 1 passed 15 of 15 SPEC items, with unit, acceptance and Playwright tests, 10,000-hand playtest runs that are clean and byte-identical, and one review round with no blocking findings. Assumptions to review: Q-1, Q-2 and A-1 to A-8 (always-present view fields, an additive edit to a TASK-1.5 locked test, 10,000-hand checks opt-in). Follow-up: TASK-5.4 should read the live level in hand-record.ts:239 and session-record.ts:158. The line budget was 628 against 520, mostly tests.
<!-- SECTION:FINAL_SUMMARY:END -->
