---
id: TASK-6.14
title: Keep each bot's style fixed whatever the user does
status: Done
assignee:
  - '@claude'
created_date: '2026-11-17T22:46:00Z'
updated_date: '2026-11-30T09:45:00Z'
labels:
  - dream-limit-holdem-trainer
milestone: m-2
dependencies:
  - TASK-6.6
references:
  - dreams/limit-holdem-trainer/requirements.md
documentation:
  - doc-1
  - doc-2
  - doc-238
parent_task_id: TASK-6
priority: medium
type: feature
ordinal: 140000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
As a learner, I want bots whose style parameters never change in response to my play, so that I can practise exploiting a predictable opponent.

Style parameters are loaded from the style data files at session start and are immutable for the session. No bot code path reads the user's actions or statistics to change parameters. Fit: two playtests with different user strategies and the same seeds give each bot identical parameters.

## Requirements covered
- REQ-029 (Should): Fixed styles (no adaptation) — A bot shall keep the same style parameters for the whole session regardless of how the user plays.

Covers: REQ-029

## Notes
Suggested mechanism: freeze style parameters at session start. REQ-029.2 (bots use the typical-player basis only) is enforced from M2 in E06-S02.

Plan key: E06-S13 · Dream: limit-holdem-trainer
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given two 6-max Mixed playtests with the same seed where seat 1 always calls in one and always folds or checks in the other, When every hand ends, Then each bot's style parameters are identical in both runs and equal to its style file [REQ-029.1]
- [x] #2 Given a bot decision point (view, replay code and seat) evaluated at hand 1 of a session, When the same decision point is evaluated after 5,000 hands in which the user raised at every opportunity, Then the bot's action is identical [REQ-029.1]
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
1. parseStyle deep-freezes style data (Maps/Sets get throwing mutators)
2. Acceptance: AC#1 two 300-hand Mixed playtests (always-call vs check/fold) give identical params equal to the style files
3. Acceptance: AC#2 decision points identical after 500 always-raise hands (5,000 in the opt-in slow group)
4. Unit test for the freeze; playtest output byte-identical

Full spec: doit/TASK-6.14/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Build: parseStyle deep-freezes style data (mutators throw); acceptance tests for AC#1/AC#2 (500 hands every push, 5,000 opt-in); 10k mixed playtest output byte-identical; gate PASS
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Bot style data is now deeply frozen at runtime in parseStyle (Map/Set mutators throw), so styles cannot change during a session (REQ-029.1). Added acceptance tests for both ACs (AC#2 re-evaluates hand 1-3 decision points after a long always-raise run, 500 hands by default, 5,000 in test:slow) and a freeze unit test. Verified: npm test 1775 passed, judge 7/7, 10,000-hand playtest byte-identical to main, holdout mutants caught. Review A-1 to A-4. Risks: change is 384 lines vs 320 budget (test code); freeze is a bug guard, not a security control. No follow-ups.
<!-- SECTION:FINAL_SUMMARY:END -->
