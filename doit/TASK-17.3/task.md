File: /Users/gregwhite/Documents/claudeworkspaces/limitholdem/backlog/tasks/task-17.3 - Hints-stay-within-1-second-with-bluff-aware-ranges.md

Task TASK-17.3 - Hints stay within 1 second with bluff-aware ranges
==================================================

Status: ○ To Do
Priority: Medium
Type: feature
Ordinal: 17000
Created: 2026-12-14 16:22 (UTC)
Updated: 2026-12-14 16:32 (UTC)
Labels: dream-bot-bluffing
Milestone: m-6
Parent: TASK-17 - Get hints and grades that account for bluffs
References: dreams/bot-bluffing/requirements.md
Documentation: doc-303, doc-304

Dependency Graph:
--------------------------------------------------
Depends on (1 direct, 2 total):
└─ TASK-17.2 - River bet ranges keep the balanced share of Air and missed draws [completed]
   └─ TASK-17.1 - Flop and turn bet ranges keep the balanced bluff share [completed]

Dependents (1 direct, 1 total):
└─ TASK-17 - Get hints and grades that account for bluffs [To Do]

Description:
--------------------------------------------------
As a player, I want the hint card to keep appearing within a second now that bet ranges include bluffs, so that practice stays quick.

REQ-117.2 keeps original REQ-055.1: the hint card is shown within 1.0 s at the 95th percentile with the new narrowing (E02-S01, E02-S02). The timing lives in the opt-in slow group (tests/advice/postflop.perf.test.ts under npm run test:slow / ADVICE_PERF_SCALE=1), never in every CI push (REQ-117.4). Add scenarios where opponents bet on the flop, turn and river so the bluff-share narrowing is exercised, multiway included.

## Requirements covered
- REQ-117 (Should): Bot and hint speed kept — TLH Trainer shall keep the original response times and playtest speed with the bluff rules and the new range narrowing in place.

Covers: REQ-117

## Notes
If narrowing is slow, memoise the per-combo class per board as callingRange already does.

Plan key: E02-S03 · Dream: bot-bluffing

Acceptance Criteria:
--------------------------------------------------
- [ ] #1 Given timing scenarios where one and two opponents bet on the flop, turn and river, When the hint's advice is timed at scale 1 on the reference machine, Then the p95 is at most 1.0 s for every scenario and the run prints each p95 against its bound [REQ-117.2]
- [ ] #2 Given a plain npm test or CI push, When the suite runs, Then the bluff-narrowing timing scenarios are skipped, and they run under npm run test:slow [REQ-117.4]

Definition of Done:
--------------------------------------------------
- [ ] #1 Every acceptance criterion has at least one automated test (unit, property, playtest or Playwright) that passes
- [ ] #2 `npm run lint`, `npm run typecheck` and `npm test` pass with zero errors, including the golden-spot suite [REQ-114.1]
- [ ] #3 Coverage thresholds from the original baseline still hold
- [ ] #4 100,000-hand playtests and timing checks stay in the opt-in slow group (`npm run test:slow` / playtest CLI), never in every CI push [REQ-117.4]
- [ ] #5 Stories that change bot behaviour run the Mixed 6-max `--check-styles` playtest and record its figures in the story document [REQ-111.6]
- [ ] #6 Stories that add review text: Playwright test of the flow in Chromium and WebKit, and axe reports zero serious or critical violations [REQ-115.6]
- [ ] #7 No new network requests and no stored data format change [REQ-110.12]
- [ ] #8 CI workflow is green on the story's branch
- [ ] #9 Story documentation is written and published to Backlog.md

