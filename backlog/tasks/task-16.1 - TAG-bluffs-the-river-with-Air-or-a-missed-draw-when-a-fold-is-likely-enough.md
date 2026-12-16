---
id: TASK-16.1
title: TAG bluffs the river with Air or a missed draw when a fold is likely enough
status: Done
assignee:
  - '@claude'
created_date: '2026-12-14T16:22:00Z'
updated_date: '2026-12-16T01:10:00Z'
labels:
  - dream-bot-bluffing
milestone: m-5
dependencies:
  - TASK-17.2
references:
  - dreams/bot-bluffing/requirements.md
documentation:
  - doc-303
  - doc-304
  - doc-309
parent_task_id: TASK-16
priority: high
type: feature
ordinal: 4000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
As a player, I want TAG bots that sometimes bet the river as a bluff when their opponents are likely enough to fold, so that I face real, math-based river bluffs and learn when to call them down.

REQ-110 river bluff, first bluff rule, TAG only. The bot's value decision is today's move (advice plus style deviations, v1.1.0). On the river, when the value decision is check (no one has bet the river yet), the hand class (range model, original REQ-035.5) is Air or Draw (a missed draw), the bot has at most 2 live opponents, and the estimated fold chance is at least the bet's break-even fold rate, one seeded roll from the bot's generator (botRandom(botDecisionSeed(code, view)), original REQ-028.1) against the river-bluff probability authored in src/bots/styles/tag.json (with a written justification, like existing deviations) decides whether to bet instead (bet when the roll is below the probability). Fold chance = product over live opponents of their fold share: the share of combos in that opponent's current range, narrowed by the bot's typical-player range model (BOT_ADVICE, the E02-S02 river narrowing), that are Air or Draw on the river. Break-even fold rate = bet / (pot + bet). A bluff never replaces a value bet or raise and a bluff rule only ever produces a bet or raise, never a fold or call. The rule reads only the PlayerView and the typical-player range model: no observed statistics, nothing carried between hands (original REQ-029.2, REQ-029.3). Hand class names (Air, Pair, Draw, Strong) are written 'Draw hand' etc.; the random value is the 'seeded roll'.

## Requirements covered
- REQ-110 (Must): Bluff rules — When a bot's value decision on the flop, turn or river is check, call or fold, the bot shall replace it with a bet or raise only through one of the three bluff rules (continuation bet, semi-bluff, river bluff) and only when that rule's conditions hold.

Covers: REQ-110

## Notes
Likely shape: a bluff step in src/bots after the style's value decision, shared by later rules and styles. Fold shares can reuse estimateOpponentRanges with BOT_ADVICE. Bot behaviour changes: run and record the Mixed 6-max --check-styles playtest (global DoD); TAG bands are tuned in E01-S07. Optionally add a lint/import rule that keeps the bluff code from importing statistics or session modules (REQ-110.9 guard; not an acceptance criterion).

Plan key: E01-S01 · Dream: bot-bluffing
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given a TAG on the river with Kc9d (Air) or Qh9h with two hearts on the board (missed flush draw), no one has bet the river, 1 live opponent whose narrowed range has a fold share of 0.20, a pot of 4 big bets (break-even fold rate 1 / (4 + 1) = 0.20) and a seeded roll below the authored river-bluff probability, When it decides, Then it bets 1 big bet instead of checking [REQ-110.1, REQ-110.4]
- [x] #2 Given the same spot with the seeded roll at or above the authored river-bluff probability, or with a Pair or Strong hand whose value decision is check, or on a river where an opponent has already bet, When the TAG decides, Then its move is its value decision [REQ-110.1]
- [x] #3 Given the bluffing spot with 2 live opponents whose fold shares are 0.5 and 0.4 (fold chance 0.20) and a seeded roll below the probability, When the TAG decides, Then it bets; and with 3 live opponents it makes its value decision whatever the fold shares [REQ-110.3]
- [x] #4 Given one opponent with fold share 0.19 against a break-even fold rate of 0.20 and a seeded roll below the probability, When the TAG decides, Then it checks [REQ-110.4]
- [x] #5 Given a river opponent whose range, as the typical-player model narrows it for that opponent's actions this hand, holds 120 combinations (28 Strong, 50 Pair, 12 Draw hands that missed, 30 Air), When the TAG computes that opponent's fold share, Then it is 0.35 ((30 + 12) / 120), and with two such opponents the fold chance is 0.1225 (0.35 x 0.35) [REQ-110.4]
- [x] #6 Given river spots whose value decision is bet, raise, call or fold, When the TAG decides with any seeded roll, Then a value bet or raise is unchanged and every move that differs from the value decision is a bet or raise, never a fold or call [REQ-110.5]
- [x] #7 Given tag.json, When it is parsed, Then it holds the river-bluff probability with a justification of at least 10 words, and a copy whose justification is missing is rejected with a StyleValidationError naming the river-bluff rule [REQ-110.6]
- [x] #8 Given the same river view and the same seeded generator, When the TAG decides once in a fresh session and once after 30 or more observed hands of user statistics and other hands were played, Then both decisions are identical [REQ-110.8, REQ-110.9]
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
1. src/bots/bluff.ts: foldShare, foldChance, breakEvenFoldRate, riverBluff, MAX_BLUFF_OPPONENTS=2
2. style.ts parses optional bluffs list; tag.json river-bluff 0.35 with justification
3. decideTag passes postflop advice move through riverBluff with the seeded generator
4. Re-pin 3 TAG move tests + sit-and-go seed 13 (unlocked)
5. Acceptance tests; npm test, e2e, test:slow, Mixed --check-styles figures

Full spec: doit/TASK-16.1/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Build: src/bots/bluff.ts riverBluff (≤2 opponents, fold chance ≥ break-even, seeded roll), tag.json river-bluff 0.35; 4 re-pins; npm test/e2e pass; test:slow only 3 TASK-16.7 failures (postflop-folding now passes); Mixed --check-styles passes (TAG agg 59.6→60.5); gate PASS

Follow-ups (Step 6a): none created; heads-up bluff share 21.7% owned by TASK-16.7 (factors TASK-16.5); MINOR/LOW/NIT below value bar.

tests/bots/river-bluff.acceptance.test.ts unlocked by TASK-16.3 Q-2 (autopilot): re-pin for the TAG continuation-bet bluff; independent oracle, no assertion removed or loosened.

tests/bots/river-bluff.acceptance.test.ts unlocked by TASK-16.4 Q-2 (autopilot): re-pin for the TAG semi-bluff; independent oracle/values, no assertion removed or loosened.

TASK-16.8 Q-2 (auto-accepted, after user-approved Q-1): unlocked a locked test owned here so TASK-16.8 can re-pin its expected values for the Maniac's new bluff rules; no assertion removed.

TASK-16.9 Q-3 (auto-accepted): unlocked a locked test owned here so TASK-16.9 can re-pin expected values for the Rock's semi-bluffs and value bar 85; no assertion removed.

Locked test tests/bots/river-bluff.acceptance.test.ts unlocked for re-pin by TASK-16.14 Q-1 (autopilot, auto-accepted recommended; not a user decision): Calling station bluff entries absent -> probability 0, same check count.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
TAG now bluffs the river (new src/bots/bluff.ts, tag.json river-bluff 0.35): with Air or a missed draw, checked to, at most 2 live opponents, a seeded roll under 0.35 and a fold chance at least the break-even rate, it bets instead of checking; value bets/raises are never changed. Verified: npm test 2123 passed, e2e 900 passed, judge PASS round 1; slow group has 3 expected TASK-16.7 failures (WTSD 43.24/42.43, 3-seat aggression 62.8), postflop-folding AC#2 now passes. Mixed 6-max --check-styles passes (TAG aggression 59.6 to 60.5). River-bluff share: all-TAG 6-max 14.68% of bets, heads-up 21.7% (above band, TASK-16.7 tuning). Review: 4 locked tests re-pinned (tag-mixing TASK-6.2, tag-short-handed TASK-7.37/7.46, tag-short-handed-river TASK-7.47, sit-and-go-levels TASK-5.4 word 12 to 13); qa.md Q-1/Q-2 and assumptions A-1..A-7 were auto-accepted. Risks: re-pinned TAG tests derive expectations via riverBluff (rule proven by acceptance file); tie epsilon untested.
<!-- SECTION:FINAL_SUMMARY:END -->
