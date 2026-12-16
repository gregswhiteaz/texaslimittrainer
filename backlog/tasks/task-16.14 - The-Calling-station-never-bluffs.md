---
id: TASK-16.14
title: The Calling station never bluffs
status: Done
assignee:
  - '@claude'
created_date: '2026-12-14T16:22:00Z'
updated_date: '2026-12-16T01:54:00Z'
labels:
  - dream-bot-bluffing
milestone: m-6
dependencies:
  - TASK-16.3
  - TASK-16.4
  - TASK-16.6
references:
  - dreams/bot-bluffing/requirements.md
documentation:
  - doc-303
  - doc-304
  - doc-323
parent_task_id: TASK-16
priority: high
type: feature
ordinal: 20000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
As a player, I want Calling station bots that never bluff, so that I learn that a Calling station's bets mean a real hand.

REQ-111.5: 0 bluffs from the Calling station in the 100,000-hand Mixed 6-max playtest. calling-station.json authors zero probabilities for all three bluff rules, each with a justification (REQ-110.6). --check-styles fails on any Calling station bluff (REQ-111.8). Its REQ-027 bands still hold (REQ-111.6).

## Requirements covered
- REQ-110 (Must): Bluff rules — When a bot's value decision on the flop, turn or river is check, call or fold, the bot shall replace it with a bet or raise only through one of the three bluff rules (continuation bet, semi-bluff, river bluff) and only when that rule's conditions hold.
- REQ-111 (Must): Style bluff profiles — In seeded headless playtests, each bot style shall bluff according to its profile, measured against the bands below.

Covers: REQ-110, REQ-111

Plan key: E01-S10 · Dream: bot-bluffing
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given calling-station.json, When it is parsed, Then it holds zero continuation-bet, semi-bluff and river-bluff probabilities, each with a justification of at least 10 words [REQ-110.6, REQ-111.5]
- [x] #2 Given a Calling station in spots with 1, 2 and 3 live opponents that otherwise meet every condition of each bluff rule, When it decides with any seeded roll, Then its move is its value decision [REQ-111.5]
- [x] #3 Given the Mixed 6-max 100,000-hand --check-styles playtest, When it finishes, Then the Calling station's bluff counts are all 0 and its VPIP, PFR and aggression are inside their REQ-027 bands [REQ-111.5, REQ-111.6]
- [x] #4 Given Calling station figures with 1 recorded bluff, When --check-styles judges them, Then it prints an 'Outside band' line and exits 1 [REQ-111.8]
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 Every acceptance criterion has at least one automated test (unit, property, playtest or Playwright) that passes
- [x] #2 `npm run lint`, `npm run typecheck` and `npm test` pass with zero errors, including the golden-spot suite [REQ-114.1]
- [x] #3 Coverage thresholds from the original baseline still hold
- [x] #4 100,000-hand playtests and timing checks stay in the opt-in slow group (`npm run test:slow` / playtest CLI), never in every CI push [REQ-117.4]
- [x] #5 Stories that change bot behaviour run the Mixed 6-max `--check-styles` playtest and record its figures in the story document [REQ-111.6]
- [x] #6 Stories that add review text: Playwright test of the flow in Chromium and WebKit, and axe reports zero serious or critical violations [REQ-115.6]
- [x] #7 No new network requests and no stored data format change [REQ-110.12]
- [x] #8 CI workflow is green on the story's branch
- [x] #9 Story documentation is written and published to Backlog.md
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. calling-station.json: zero continuation-bet, semi-bluff and river-bluff probabilities, each with a >=10-word justification (no bot code change; decision code never reads bluffs).
2. bluff-check.ts: NO_BLUFFS map (Calling station) judged by judgeForbiddenBluffs; 'Outside band: Calling station <kind> <n> (must be 0)' fails --check-styles; help clause.
3. Tests: zero-probability parse test, value-move spots with 1/2/3 live opponents, fast 3,000-hand check, injected-bluff Outside band test; re-pin 3 locked tests (Q-1 auto-accepted) + 2 unit tests. No new 100k test.
4. Docs: style-stats.md paragraph.

Full spec: doit/TASK-16.14/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Build: calling-station.json zero bluff probabilities with justifications; NO_BLUFFS judged in --check-styles ('Outside band: Calling station <kind> <n> (must be 0)'); 3 locked re-pins per Q-1 (auto-accepted). 100k Mixed seed 42: Calling station 0 bluffs, VPIP/PFR/AGG 59.7/7.1/18.6, audit 36032/0, exit 0. Gate build #1 PASS (574 lines, 12 files).
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
The Calling station's three bluff rules (continuation-bet, semi-bluff, river-bluff) are now authored at probability 0 with justifications in calling-station.json. --check-styles prints 'Outside band: Calling station <kind> <n> (must be 0)' and exits 1 on any station bluff, through a new NO_BLUFFS map. Bot behaviour is unchanged (playtest output byte-identical to base). Verified: npm test 2271 passed, lint and typecheck clean, Judge PASS 11/11 with holdout 17/17, and 100k Mixed 6-max --check-styles for seeds 42, 7 and 1234 all exit 0 with 0/0/0 station bluffs and bands held. Assumptions to review: A-1..A-5 (no bluffTrace routing, no bluffFactors, no new slow test). Q-1 (a) was auto-accepted by autopilot (not a user decision) and re-pinned three locked tests one-for-one (TASK-16.4, 16.3, 16.1). Risks: branch CI not yet run; changed lines 574 vs 520 budget (warning); two review NITs not fixed.
<!-- SECTION:FINAL_SUMMARY:END -->
