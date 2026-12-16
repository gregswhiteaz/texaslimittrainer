---
id: TASK-16.4
title: TAG semi-bluffs draws on the flop and turn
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
references:
  - dreams/bot-bluffing/requirements.md
documentation:
  - doc-303
  - doc-304
  - doc-312
parent_task_id: TASK-16
priority: high
type: feature
ordinal: 7000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
As a player, I want TAG bots that sometimes semi-bluff their draws before the river, so that I learn that aggression on draw-heavy boards is not always a made hand.

REQ-110.1 semi-bluff: flop or turn; hand class Draw; a bet when no one has bet the street or a raise of a single bet; value decision check, call or fold. No fold-chance condition (REQ-110.4). At most 2 live opponents (REQ-110.3). REQ-110.2: no check-raise bluffs — once the bot has checked on a street it never bets or raises as a bluff later on that street (any rule). Probability authored in tag.json with justification (REQ-110.6), decided by a seeded roll from the bot's generator.

## Requirements covered
- REQ-110 (Must): Bluff rules — When a bot's value decision on the flop, turn or river is check, call or fold, the bot shall replace it with a bet or raise only through one of the three bluff rules (continuation bet, semi-bluff, river bluff) and only when that rule's conditions hold.

Covers: REQ-110

## Notes
Bot behaviour changes: run and record the Mixed 6-max --check-styles playtest.

Plan key: E01-S04 · Dream: bot-bluffing
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given a TAG with a flush draw on the flop, no one has bet, value decision check, 1 live opponent and a seeded roll below the authored semi-bluff probability, When it decides, Then it bets [REQ-110.1]
- [x] #2 Given a TAG with an open-ended straight draw on the turn facing a single bet, value decision call or fold, and a seeded roll below the probability, When it decides, Then it raises [REQ-110.1]
- [x] #3 Given a TAG with a Draw hand on the turn facing a bet and a raise (two bets), When it decides with any seeded roll, Then the semi-bluff rule does not apply and its move is its value decision [REQ-110.1]
- [x] #4 Given a TAG with Air facing no bet on the turn, or a Draw hand on the river, When it decides, Then the semi-bluff rule is not used [REQ-110.1]
- [x] #5 Given a semi-bluff spot where every opponent's narrowed range has fold share 0, When the TAG decides with a seeded roll below the probability, Then it still bets or raises [REQ-110.4]
- [x] #6 Given a TAG that checked the flop with a Draw hand and an opponent then bets, When it acts again on that flop with any seeded roll, Then it never raises as a bluff, and on the turn the semi-bluff rule applies again [REQ-110.2]
- [x] #7 Given a semi-bluff spot with 3 live opponents, When the TAG decides, Then its move is its value decision [REQ-110.3]
- [x] #8 Given tag.json, When it is parsed, Then it holds the semi-bluff probability with a justification of at least 10 words, and a copy without one is rejected [REQ-110.6]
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
1. semi-bluff rule in src/bots/bluff.ts (Draw, flop/turn, checked to or facing a single bet, <=2 live opponents, no check-raise, seeded roll < 0.3, never replaces a value bet); BLUFF_RULES + tag.json entry
2. bluffTrace dispatch: flop c-bet then semi-bluff; turn semi-bluff; river bluff
3. Independent tests/support/semi-bluff-oracle.ts; 7 locked re-pins + bot-turn.test.ts fix (Q-2)
4. Acceptance tests; npm test, e2e, test:slow, Mixed --check-styles and all-TAG measurements

Full spec: doit/TASK-16.4/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Build: TAG semi-bluff (p 0.3) via semiBluffTrace/bluffTrace dispatch; independent semi-bluff oracle; 7 locked re-pins + bot-turn fix; npm test 2152, e2e 900; test:slow only check-styles-three-seats fails (3-seat agg 62.1, TASK-16.7) — short-handed WTSD now passes (41.7/41.5); Mixed --check-styles passes (TAG agg 62.8); all-TAG HU c-bet 69.9%, river share 10.1%; gate PASS. Deviation: trace reason written as literal 'semi-bluff' (BLUFF_REASON lookup didn't typecheck).

Follow-ups (Step 6a): none created; check-styles-three-seats owned by TASK-16.7; TASK-16.5 must keep Mixed TAG aggression <= 66 (in scope).

TASK-16.8 Q-2 (auto-accepted, after user-approved Q-1): unlocked a locked test owned here so TASK-16.8 can re-pin its expected values for the Maniac's new bluff rules; no assertion removed.

TASK-16.9 Q-3 (auto-accepted): unlocked a locked test owned here so TASK-16.9 can re-pin expected values for the Rock's semi-bluffs and value bar 85; no assertion removed.

Locked test tests/bots/semi-bluff.acceptance.test.ts unlocked for re-pin by TASK-16.14 Q-1 (autopilot, auto-accepted recommended; not a user decision): Calling station bluff entries absent -> probability 0, same check count.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
TAG now semi-bluffs Draw hands on the flop (after the c-bet rule) and turn: a bet when no one has bet, or a raise of a single bet, at most 2 live opponents, never after its own check, one seeded roll below tag.json semi-bluff 0.3, no fold-chance condition. Added semiBluffTrace and the bluffTrace dispatch in src/bots/bluff.ts, plus an independent oracle tests/support/semi-bluff-oracle.ts. 7 locked tests re-pinned (no assertion loosened; v1.0.0 fixture untouched) and bot-turn.test.ts fixed.
Verified: lint, typecheck, npm test (2152 passed), e2e 900 passed, judge PASS with a 40,344-decision oracle replay (0 mismatches, no value bet replaced, no check-raise bluff). Mixed 6-max --check-styles passes: TAG aggression 61.7 to 62.8, user 1.64 to 1.61 BB/100. All-TAG HU c-bet 69.9%, river-bluff share 10.1%. test:slow: only check-styles-three-seats (62.1, TASK-16.7) still fails; short-handed WTSD now passes.
Review: assumptions A-1..A-8 and probability 0.3 (Q-1) and the re-pins (Q-2) were auto-accepted. Follow-up: TASK-16.5 must keep Mixed TAG aggression under 66 (62.8 now); TASK-16.7 owns the 3-seat failure. NIT: literal 'semi-bluff' instead of BLUFF_REASON lookup.
<!-- SECTION:FINAL_SUMMARY:END -->
