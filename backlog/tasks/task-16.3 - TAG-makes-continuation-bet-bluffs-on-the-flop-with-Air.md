---
id: TASK-16.3
title: TAG makes continuation-bet bluffs on the flop with Air
status: Done
assignee:
  - '@claude'
created_date: '2026-12-14T16:22:00Z'
updated_date: '2026-12-16T01:10:00Z'
labels:
  - dream-bot-bluffing
milestone: m-5
dependencies:
  - TASK-16.1
  - TASK-17.1
references:
  - dreams/bot-bluffing/requirements.md
documentation:
  - doc-303
  - doc-304
  - doc-311
parent_task_id: TASK-16
priority: high
type: feature
ordinal: 6000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
As a player, I want TAG bots that sometimes continuation-bet the flop with Air after raising before the flop, so that I learn to defend against c-bets instead of folding every flop I miss.

REQ-110.1 continuation-bet bluff: flop; the bot made the last preflop raise; no one has bet the flop yet; hand class Air; value decision check. Conditions shared with the river rule: at most 2 live opponents (REQ-110.3), fold chance (product of opponents' fold shares, the share of Air combos in each opponent's range narrowed by the typical-player model; E02-S01 flop narrowing) at least the break-even fold rate bet / (pot + bet) (REQ-110.4), a seeded roll against the c-bet probability authored in tag.json with a justification (REQ-110.6, REQ-110.8).

## Requirements covered
- REQ-110 (Must): Bluff rules — When a bot's value decision on the flop, turn or river is check, call or fold, the bot shall replace it with a bet or raise only through one of the three bluff rules (continuation bet, semi-bluff, river bluff) and only when that rule's conditions hold.

Covers: REQ-110

## Notes
Bot behaviour changes: run and record the Mixed 6-max --check-styles playtest.

Plan key: E01-S03 · Dream: bot-bluffing
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given a TAG that made the last preflop raise, holding Air on the flop with no flop bet yet, 1 live opponent with fold share 0.17, a pot of 5 small bets (break-even fold rate 1 / 6 = 0.167) and a seeded roll below the authored c-bet probability, When it decides, Then it bets instead of checking [REQ-110.1, REQ-110.4]
- [x] #2 Given the same flop but the TAG only called preflop, or another player re-raised after its raise, When it decides with any seeded roll, Then it makes no continuation-bet bluff [REQ-110.1]
- [x] #3 Given the TAG was the last preflop raiser and an opponent has already bet the flop, When it decides with Air, Then the c-bet rule does not apply and its move is its value decision [REQ-110.1]
- [x] #4 Given the c-bet spot with a Draw hand or a Pair hand whose value decision is check, When the TAG decides, Then the c-bet rule is not used [REQ-110.1]
- [x] #5 Given the c-bet spot with fold share 0.16 against a break-even fold rate of 0.167 and a seeded roll below the probability, When the TAG decides, Then it checks [REQ-110.4]
- [x] #6 Given a flop opponent whose range, as the typical-player model narrows it for that opponent's actions this hand, holds 100 combinations (15 Strong, 40 Pair, 25 Draw, 20 Air), When the TAG computes that opponent's fold share, Then it is 0.20 (20 / 100): on the flop only Air counts, not Draw [REQ-110.4]
- [x] #7 Given the c-bet spot with 3 live opponents, When the TAG decides, Then its move is its value decision; and with 2 live opponents whose fold shares are 0.5 and 0.4 (fold chance 0.20, above the break-even fold rate 0.167) and a seeded roll below the c-bet probability, Then it bets [REQ-110.3]
- [x] #8 Given tag.json, When it is parsed, Then it holds the c-bet probability with a justification of at least 10 words, and a copy without one is rejected [REQ-110.6]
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
1. continuation-bet rule in src/bots/bluff.ts (last preflop raiser, flop checked to, Air, <=2 live opponents, seeded roll < 0.6, fold chance >= break-even); BLUFF_RULES + tag.json entry
2. decideTag hooks the rule on the flop; trace reason 'continuation-bet bluff'
3. Independent oracle tests/support/cbet-oracle.ts; re-pin 4 locked tests (Q-2)
4. Acceptance tests; npm test, e2e, test:slow (3 TASK-16.7 expected), Mixed --check-styles, HU c-bet rate

Full spec: doit/TASK-16.3/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Build: TAG continuation-bet bluff (prob 0.6) via bluffTrace; independent cbet oracle; 4 re-pins; npm test 2141, e2e 900; test:slow only 3 TASK-16.7 failures (WTSD 42.10/42.02, 3-seat agg 61.9); Mixed --check-styles passes (TAG agg 61.7); all-TAG HU c-bet 69.0%, river-bluff share 10.4%; gate PASS

Follow-ups (Step 6a): none created; slow failures owned by TASK-16.7 (noted).

tests/bots/continuation-bet.acceptance.test.ts unlocked by TASK-16.4 Q-2 (autopilot): re-pin for the TAG semi-bluff; independent oracle/values, no assertion removed or loosened.

TASK-16.8 Q-2 (auto-accepted, after user-approved Q-1): unlocked a locked test owned here so TASK-16.8 can re-pin its expected values for the Maniac's new bluff rules; no assertion removed.

TASK-16.9 Q-3 (auto-accepted): unlocked a locked test owned here so TASK-16.9 can re-pin expected values for the Rock's semi-bluffs and value bar 85; no assertion removed.

Locked test tests/bots/continuation-bet.acceptance.test.ts unlocked for re-pin by TASK-16.14 Q-1 (autopilot, auto-accepted recommended; not a user decision): Calling station bluff entries absent -> probability 0, same check count.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
TAG now bluffs the flop (continuation bet): when it made the last preflop raise, nobody has bet, its value move is check, hand is Air, <=2 live opponents, seeded roll < 0.6 (tag.json) and fold chance >= break-even, it bets. New continuationBetTrace/bluffTrace in src/bots/bluff.ts; river rule unchanged. Verified: npm test 2141 passed, e2e 900 passed, judge PASS; 4 locked tests re-pinned (TASK-16.1, 6.2, 7.37/7.46, 16.2) via independent oracle tests/support/cbet-oracle.ts, nothing loosened. Mixed 6-max check-styles passes (TAG aggression 60.5->61.7, showdowns 40,280->40,027); all-TAG HU c-bet 69.0%, river-bluff share 10.4%. Test:slow still fails the same 3 TASK-16.7 checks, 3-seat TAG aggression further away (61.9 vs >65, noted on TASK-16.7). Review assumptions A-1..A-7 in the story doc; Q-1/Q-2 were auto-accepted.
<!-- SECTION:FINAL_SUMMARY:END -->
