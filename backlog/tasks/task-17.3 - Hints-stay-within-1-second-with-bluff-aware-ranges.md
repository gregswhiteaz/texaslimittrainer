---
id: TASK-17.3
title: Hints stay within 1 second with bluff-aware ranges
status: In Progress
assignee:
  - '@claude'
created_date: '2026-12-14T16:22:00Z'
updated_date: '2026-12-16T06:17:00Z'
labels:
  - dream-bot-bluffing
milestone: m-6
dependencies:
  - TASK-17.2
references:
  - dreams/bot-bluffing/requirements.md
documentation:
  - doc-303
  - doc-304
parent_task_id: TASK-17
priority: medium
type: feature
ordinal: 17000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
As a player, I want the hint card to keep appearing within a second now that bet ranges include bluffs, so that practice stays quick.

REQ-117.2 keeps original REQ-055.1: the hint card is shown within 1.0 s at the 95th percentile with the new narrowing (E02-S01, E02-S02). The timing lives in the opt-in slow group (tests/advice/postflop.perf.test.ts under npm run test:slow / ADVICE_PERF_SCALE=1), never in every CI push (REQ-117.4). Add scenarios where opponents bet on the flop, turn and river so the bluff-share narrowing is exercised, multiway included.

## Requirements covered
- REQ-117 (Should): Bot and hint speed kept — TLH Trainer shall keep the original response times and playtest speed with the bluff rules and the new range narrowing in place.

Covers: REQ-117

## Notes
If narrowing is slow, memoise the per-combo class per board as callingRange already does.

Plan key: E02-S03 · Dream: bot-bluffing
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Given timing scenarios where one and two opponents bet on the flop, turn and river, When the hint's advice is timed at scale 1 on the reference machine, Then the p95 is at most 1.0 s for every scenario and the run prints each p95 against its bound [REQ-117.2]
- [ ] #2 Given a plain npm test or CI push, When the suite runs, Then the bluff-narrowing timing scenarios are skipped, and they run under npm run test:slow [REQ-117.4]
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

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. tests/advice/postflop.perf.test.ts: new opt-in bluff-share scenarios (one and two opponents betting on flop, turn and river; 3-way where one opponent bets), each first proving the bluff-share narrowing ran (final range = narrowRange(..., 'bet', P), keeps a bluff combo, differs from the plain bet filter), then timing recommendPostflop at a fixed 1000 ms p95 bound and printing each p95.
2. Skipped in plain npm test/CI; runs under npm run test:slow (file already listed).
3. README perf note. No src change; existing scenario targets untouched (failing scale-1 headroom spot tracked in TASK-17.4).

Full spec: doit/TASK-17.3/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Spec Q-1: pre-existing failing scale-1 headroom check left untouched (autopilot chose (c), not a user decision); user-decision task TASK-17.4 created.
<!-- SECTION:NOTES:END -->
