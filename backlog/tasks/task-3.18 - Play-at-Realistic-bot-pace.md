---
id: TASK-3.18
title: Play at Realistic bot pace
status: Done
assignee:
  - '@claude'
created_date: '2026-11-17T23:04:00Z'
updated_date: '2026-11-29T04:05:00Z'
labels:
  - dream-limit-holdem-trainer
milestone: m-2
dependencies:
  - TASK-3.13
  - TASK-1.9
references:
  - dreams/limit-holdem-trainer/requirements.md
documentation:
  - doc-1
  - doc-2
  - doc-3
  - doc-210
parent_task_id: TASK-3
priority: high
type: feature
ordinal: 119000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
As a learner, I want bots to pause for a random, human-like time before acting, so that the table feels like a real game.

Realistic: each bot waits a random delay between 0.8 s and 3.0 s before acting (REQ-011.2); the delay is drawn independently for each bot action. The delay applies only before a bot's action: when the user is to act the action bar is enabled at once (REQ-024.4). Speed comes from the session configuration (choice E02-S11, Settings default E12). Builds on the pace mechanism of E03-S13.

## Requirements covered
- REQ-011 (Should): Speed choice — The Game Config screen shall let the user choose Rapid or Realistic speed, defaulting to the speed set in Settings.
- REQ-024 (Must): Between hands — When a hand ends, TLH Trainer shall show the result, and shall deal the next hand only after the user clicks Deal next hand if the Hand Review panel is open, or automatically after 1.5 seconds if it is not.

Covers: REQ-011, REQ-024

Plan key: E03-S18 · Dream: limit-holdem-trainer
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given Realistic speed in a timed session of 200 bot actions, When the gaps before each bot action are measured, Then every gap is between 0.8 s and 3.0 s [REQ-011.2]
- [x] #2 Given Realistic speed and 200 measured bot-action gaps, When their distribution is checked, Then the gaps are not all equal, the shortest is under 1.2 s and the longest is over 2.6 s [REQ-011.2]
- [x] #3 Given Realistic speed and a bot acts immediately before the user's turn, When the bot's action is displayed, Then the user's action bar is enabled within 100 ms with no 0.8-3.0 s delay [REQ-024.4]
- [x] #4 Given Realistic speed and every other player still in the hand is all-in so only the user can act, When the previous action completes, Then the user's action bar is enabled within 100 ms with no bot delay [REQ-024.4]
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
1. Widen Speed to 'rapid' | 'realistic'; botActionDelayMs: Rapid 0 (no draw), Realistic uniform 800-2900 ms from one crypto word (separate from replay/bot RNG, never stored)
2. Headless scheduleBotAction (src/table/bot-pace.ts): decision starts at once, applied at max(delay, decision time); cancel on pause, redraw on resume; 0 ms while leaving
3. No delay before the user's turn; all-in-but-user hands never schedule a bot step
4. Deterministic fake-clock Vitest (200 actions) + Playwright paused-clock checks every push; real wall-clock 200-action run only in opt-in slow group

Full spec: doit/TASK-3.18/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Build BLOCKED on SPEC-08 'All-in' seat label (no such UI exists); resolved as recorded deviation A-8/Q-4: all-in proven by 'Big blind $4' + stack '$0'. Other recorded deviations in qa.md Q-4.

Build: Realistic pace (800-2900 ms crypto draw, scheduleBotAction, 0 ms while leaving); 1615 unit pass, realistic+rapid e2e pass, slow 200-action run passed 7.5 min; playtest 0 violations; gate PASS

Follow-ups: TASK-2.11 AC#7 (0 ms bot delay while leaving, untested here). Rest not tracked (doc-210).
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Added the Realistic bot pace. Each bot action waits a CSPRNG-drawn 800-2900 ms (separate from replay/bot RNG), via new headless scheduleBotAction. The user's bar enables at once and Rapid is unchanged. Realistic is not yet selectable on Game Config (TASK-2.11). Verified: npm test 1615 pass, lint/typecheck clean, every-push e2e green in Chromium and WebKit, opt-in real-time run of 207 gaps (819-2883 ms), CI 46221999432 and Visual 46221999397 green, judge PASS in 1 round. Assumptions to review: delay range/shape (Q-1), separate CSPRNG word (Q-2), 0 ms bot delay while leaving (Q-3, untested), SPEC-08 all-in proven by Big blind $4 and a $0 stack because no All-in label exists (A-8). Follow-up: D-4 test added to TASK-2.11 as AC#7.
<!-- SECTION:FINAL_SUMMARY:END -->
