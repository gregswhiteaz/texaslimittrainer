---
id: TASK-16.8
title: The Maniac bluffs with up to 3 opponents instead of betting any hand
status: In Progress
assignee:
  - '@claude'
created_date: '2026-12-14T16:22:00Z'
updated_date: '2026-12-15T15:00:00Z'
labels:
  - dream-bot-bluffing
milestone: m-6
dependencies:
  - TASK-16.3
  - TASK-16.5
  - TASK-16.6
references:
  - dreams/bot-bluffing/requirements.md
documentation:
  - doc-303
  - doc-304
parent_task_id: TASK-16
priority: high
type: feature
ordinal: 11000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
As a player, I want Maniac bots whose wild betting comes from frequent chosen bluffs, so that I learn to call down a Maniac lighter for a reason I can see.

REQ-111.4: remove the Maniac's postflop 'check, bet instead' deviation (probability 0.6, any hand) from maniac.json; its other five deviations are unchanged. REQ-111.3 / REQ-110.3: the Maniac uses all three bluff types with up to 3 live opponents; in the 100,000-hand Mixed 6-max playtest its river bluffs are 25-50% of its river bets and its heads-up continuation-bet rate (E01-S06 definition: flops where it made the last preflop raise, has exactly one live opponent and no one has bet the flop before its turn) is 80-95%. Probabilities and factors authored in maniac.json with justifications (REQ-110.6, REQ-110.7). REQ-111.6: the Maniac's REQ-027 bands (aggression 65-85%) still hold, which the removed deviation used to support. REQ-111.8: --check-styles fails when a Maniac band is missed.

## Requirements covered
- REQ-110 (Must): Bluff rules — When a bot's value decision on the flop, turn or river is check, call or fold, the bot shall replace it with a bet or raise only through one of the three bluff rules (continuation bet, semi-bluff, river bluff) and only when that rule's conditions hold.
- REQ-111 (Must): Style bluff profiles — In seeded headless playtests, each bot style shall bluff according to its profile, measured against the bands below.

Covers: REQ-110, REQ-111

## Notes
Update maniac.json's description if it still says the Maniac bets most of the time whatever it holds.

Plan key: E01-S09 · Dream: bot-bluffing
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Given maniac.json, When it is parsed, Then it has no postflop check-to-bet deviation and its other five deviations keep their streets, actions, probabilities and justifications [REQ-111.4]
- [ ] #2 Given a Maniac river-bluff spot with 3 live opponents whose fold chance meets the break-even fold rate and a seeded roll below its probability, When it decides, Then it bets; with 4 live opponents it makes no bluff [REQ-110.3, REQ-111.3]
- [ ] #3 Given maniac.json, When it is parsed, Then it holds continuation-bet, semi-bluff and river-bluff probabilities and scare-card and acting-last factors, each with a justification of at least 10 words [REQ-110.6, REQ-110.7]
- [ ] #4 Given the Mixed 6-max 100,000-hand --check-styles playtest, When it finishes, Then the Maniac's continuation-bet bluff, semi-bluff and river bluff counts are each above 0, its river bluff share is within 25.0-50.0% and its heads-up continuation-bet rate (the E01-S06 definition, flops where an opponent bet before its turn excluded) within 80.0-95.0% [REQ-111.3]
- [ ] #5 Given Maniac figures with a river bluff share of 24.9% or a heads-up continuation-bet rate of 95.1%, When --check-styles judges them, Then it prints an 'Outside band' line and exits 1 [REQ-111.8]
- [ ] #6 Given the same Mixed run, When it finishes, Then the Maniac's VPIP, PFR and aggression are inside their REQ-027 bands [REQ-111.6]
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

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
doit: parked — under REQ-110.4 no maniac.json setting meets AC#4 (river share max 23.0% vs floor 25%) together with AC#6 (removing the check-to-bet deviation pushes TAG aggression >66 and Rock >55). Recommended: amend REQ-110.4 so the Maniac's river and c-bet bluffs skip the fold-chance condition (row 5 passes every band). Needs the user's decision. See doit/TASK-16.8/spec.md and qa.md.
<!-- SECTION:NOTES:END -->
