---
id: TASK-16.13
title: Bot decisions and playtests stay fast with bluff rules
status: To Do
assignee: []
created_date: '2026-12-14T16:22:00Z'
updated_date: '2026-12-14T16:32:00Z'
labels:
  - dream-bot-bluffing
milestone: m-6
dependencies:
  - TASK-16.8
  - TASK-16.7
  - TASK-16.9
references:
  - dreams/bot-bluffing/requirements.md
documentation:
  - doc-303
  - doc-304
parent_task_id: TASK-16
priority: medium
type: feature
ordinal: 16000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
As a player, I want bots to keep answering quickly now that they weigh bluffs, so that hands keep flowing and practice volume stays high.

REQ-117.1: a bot decision including the bluff rules (fold-chance range work) takes at most 100 ms at p95 (original REQ-055.3; tests/support/bot-speed.ts, BOT_DECISION_LIMIT_MS). REQ-117.3: the 100,000-hand Mixed 6-max playtest takes at most 20% longer than on v1.1.0 on the same machine. REQ-117.4: these checks run only in the opt-in slow group, never in every CI push.

## Requirements covered
- REQ-117 (Should): Bot and hint speed kept — TLH Trainer shall keep the original response times and playtest speed with the bluff rules and the new range narrowing in place.

Covers: REQ-117

## Notes
Baseline: check out the v1.1.0 git tag into a temporary worktree, install and run it in the same slow run, then remove the worktree.

Plan key: E01-S16 · Dream: bot-bluffing
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Given bot-speed scenarios for every style including river and flop spots with 2 live opponents where the fold chance is computed, When they run in the slow group, Then each style's p95 is at most 100 ms and the run prints each p95 against the limit [REQ-117.1]
- [ ] #2 Given the v1.1.0 git tag checked out in a temporary worktree and the current build, each running the 100,000-hand Mixed 6-max playtest with seed 42 on the same machine in the same slow run, When the slow timing check finishes, Then it prints both runtimes and their ratio and fails when the ratio is above 1.20 [REQ-117.3]
- [ ] #3 Given a plain npm test or a CI push, When the suite runs, Then these timing checks are skipped, and they run under npm run test:slow [REQ-117.4]
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Every acceptance criterion has at least one automated test (unit, property, playtest or Playwright) that passes
- [ ] #2 `npm run lint`, `npm run typecheck` and `npm test` pass with zero errors, including the golden-spot suite [REQ-114.1]
- [ ] #3 Coverage thresholds from the original baseline still hold
- [ ] #4 100,000-hand playtests and timing checks stay in the opt-in slow group (`npm run test:slow` / playtest CLI), never in every CI push [REQ-117.4]
- [ ] #5 Stories that change bot behaviour run the Mixed 6-max `--check-styles` playtest and record its figures in the story document [REQ-111.6]
- [ ] #6 Stories that add review text: Playwright test of the flow in Chromium and WebKit, and axe reports zero serious or critical violations [REQ-115.6]
- [ ] #7 No new network requests and no stored data format change [REQ-110.12]
- [ ] #8 CI workflow is green on the story's branch
- [ ] #9 Story documentation is written and published to Backlog.md
<!-- DOD:END -->
