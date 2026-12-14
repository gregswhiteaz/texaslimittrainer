---
id: TASK-17.1
title: Flop and turn bet ranges keep the balanced bluff share
status: Done
assignee:
  - '@claude'
created_date: '2026-12-14T16:21:00Z'
updated_date: '2026-12-14T19:52:00Z'
labels:
  - dream-bot-bluffing
milestone: m-5
dependencies: []
references:
  - dreams/bot-bluffing/requirements.md
documentation:
  - doc-303
  - doc-304
  - doc-307
parent_task_id: TASK-17
priority: high
type: feature
ordinal: 1000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
As a player, I want advice that treats an opponent's flop or turn bet as possibly a bluff, so that the advice stops telling me to fold to every bet now that bots bluff.

REQ-113 amends original REQ-035.5 (bet row only). Today KEEP.bet in src/advice/ranges.ts keeps Strong, Pair, Draw and drops all Air. New rule for a flop or turn street whose most aggressive action by the opponent was a bet (AGGRESSION order raise > bet > call > check is unchanged): keep every Strong, Pair and Draw combo (k of them) plus a = floor(k / (P + 1)) Air combos, where P = pot before that bet / that street's bet size (small bet on the flop, big bet on the turn); a fractional P is used as is, with no rounding before the floor (v1.1, Q-20). Air then makes up 1 / (P + 2) of the result. Air combos are chosen in a fixed order, lowest showdown value first: lower high card first, then lower second card, then a fixed suit order (v1.1, Q-20): clubs < diamonds < hearts < spades (the engine's SUIT_CHARS 'cdhs' order in src/engine/cards.ts), compared on the higher card's suit first, then the lower card's suit, so identical views give identical ranges (original REQ-036). If the range has fewer than a Air combos, keep all of them and add nothing else. Check, call and raise narrowing is unchanged; the existing 'nothing left' safety rule is unchanged. The rule applies on both the typical-player and the observed basis and never reads a bot's style or settings (import boundary, original REQ-035.3). Because bots use the same estimateOpponentRanges (BOT_ADVICE, opponentRanges 'actions'), this also changes bot decisions. The golden-spot suite (tests/golden, 120 postflop spots plus preflop and graded examples) must still pass at 100%: every spot whose expected answer moves is re-pinned with a one-line reason and listed in the story document (REQ-114.1). Grading rules (original REQ-038) do not change (REQ-114.2).

## Requirements covered
- REQ-113 (Must): Range model includes bluffs — When the range model narrows an opponent's range for a bet, it shall keep the balanced bluff share of Air hands alongside the classes it keeps today.
- REQ-114 (Must): Advice regression and calling results — When the range model changes, the project shall re-check the golden-spot suite and the grading rules, and an advice-following seat's river calls against bot bets shall break even or better.

Covers: REQ-113, REQ-114

## Notes
Bot decisions change with the narrowing, so the global DoD's Mixed 6-max --check-styles playtest applies; record its figures. callingRange/CONTINUE_CLASSES (how opponents respond to the hero's bet) are not part of this rule. Pot before the bet can be derived from view.actions on that street plus the pot at street start.

Plan key: E02-S01 · Dream: bot-bluffing
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given the range {KhKd, 8h7h, AhKh, 9h9d, 6h5h, Th9h, QhJh, Ac2c} on the flop Ks 8d 7c, When the opponent bets with P = 3, Then the narrowed range is the 6 Strong, Pair and Draw combos plus QhJh (floor(6 / 4) = 1 Air combo, queen high before ace high), 7 combos; and with P = 6 it keeps no Air (floor(6 / 7) = 0), 6 combos [REQ-113.1, REQ-113.3]
- [x] #2 Given a turn view where the opponent bet $8 into a $20 pot (P = 2.5 big bets) with 7 Strong, Pair and Draw combos and 4 Air combos in range, When the range is narrowed, Then it keeps the 7 combos plus the 2 Air combos with the lowest showdown value (floor(7 / 3.5) = 2, P used unrounded; rounding P to 3 would wrongly give 1) [REQ-113.1, REQ-113.3]
- [x] #3 Given the same flop range with P = 1 (a = floor(6 / 2) = 3) but only 2 Air combos, When the opponent bets, Then both Air combos are kept, every Strong, Pair and Draw combo is kept and no other combo is added (8 combos) [REQ-113.4]
- [x] #4 Given a bet that keeps one Air combo from Air combos Jh5c, Jd3s and Jc3h, When the bluff combo is chosen, Then it is Jc3h (same jack high; second card 3 before 5 leaves Jd3s and Jc3h; suit order clubs < diamonds < hearts < spades on the jack gives Jc before Jd), and the same view narrowed twice, or with the range in a different input order, gives an identical range [REQ-113.3]
- [x] #5 Given the worked-example range on Ks 8d 7c, When the opponent checks, calls or raises, Then the result is exactly today's: check keeps Pair, Draw and Air; call keeps Pair and Draw; raise keeps Strong and Draw, with no Air added [REQ-113.5]
- [x] #6 Given the hero holds Ad Qd on Ks 8d 7c and the opponent with the worked-example range bets the flop with P = 3, When the hint is shown, Then its range for that opponent contains QhJh and its equity figure is strictly higher than the same hint computed with every Air combo dropped (today's rule), because Ad Qd is ahead of queen high [REQ-113.1]
- [x] #7 Given an opponent on the observed basis (at least 30 observed hands, resized start range) who bets the flop, When the range is narrowed, Then the same floor(k / (P + 1)) Air rule applies to the resized range, and the ranges module imports nothing from src/bots or style data [REQ-113.6]
- [x] #8 Given the golden-spot suite after the change, When npm test runs, Then it passes at 100%, every spot whose expected answer changed carries a one-line re-pin reason, and the list of changed spots (or 'none') is recorded in the story document [REQ-114.1]
- [x] #9 Given the graded-examples golden file, When it runs after the change, Then every example passes with the grading rules and thresholds (original REQ-038) unchanged, and any grade that moved did so only because the recommended action moved [REQ-114.2]
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 docs/advice/range-model.md: the bet row of the narrowing table and a flop worked example show the balanced Air share; docs/advice/postflop-rules.md 'They never bluff' note amended to say bet ranges include the balanced bluff share [REQ-113.8]
- [x] #2 Every acceptance criterion has at least one automated test (unit, property, playtest or Playwright) that passes
- [x] #3 `npm run lint`, `npm run typecheck` and `npm test` pass with zero errors, including the golden-spot suite [REQ-114.1]
- [x] #4 Coverage thresholds from the original baseline still hold
- [x] #5 100,000-hand playtests and timing checks stay in the opt-in slow group (`npm run test:slow` / playtest CLI), never in every CI push [REQ-117.4]
- [x] #6 Stories that change bot behaviour run the Mixed 6-max `--check-styles` playtest and record its figures in the story document [REQ-111.6]
- [x] #7 Stories that add review text: Playwright test of the flow in Chromium and WebKit, and axe reports zero serious or critical violations [REQ-115.6]
- [x] #8 No new network requests and no stored data format change [REQ-110.12]
- [x] #9 CI workflow is green on the story's branch
- [x] #10 Story documentation is written and published to Backlog.md
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. narrowRange gains optional pot-in-bets; flop/turn bets keep floor(k/(P+1)) Air combos, lowest showdown value first (c<d<h<s)
2. P computed from the view's actions per street; hints, bots and golden suite pass it
3. Re-author 7 golden fold spots + gutshot graded example; log in golden-spots.md
4. Re-pin moved numbers in earlier tests (unlocked under owners, no assertion dropped)
5. Update range-model.md (worked example) and postflop-rules.md
6. Record Mixed 6-max --check-styles figures; 2 all-TAG WTSD slow tests expected red until TASK-16.7

Full spec: doit/TASK-17.1/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Recorded deviation (Q-5, autopilot): golden re-authoring may change line/board, not only hole cards, for spots where hole cards cannot reach a ≥10.5 fold margin (3 impossible, 2 borderline); id pattern, street, size, position and action kept.

Build: narrowRange keeps floor(k/(P+1)) Air on flop/turn bets (potInBetsBefore), 7 golden spots + 2 graded examples re-authored/re-pinned (Q-1,Q-2,Q-5,Q-6), Q-3 re-pins, docs; 3 opt-in slow tests expected red until TASK-16.7 (Q-4, Q-7); Mixed --check-styles passes (TAG agg 61.2→59.1); gate PASS

Follow-ups (Step 6a): TASK-16.7 ACs already added (WTSD ≤ 42 at 6-max/3/4 seats; 3-seat aggression >65), from Q-4/Q-7. TASK-16.15 and TASK-17.2 already own the other items; no new tasks.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Flop and turn bet ranges now keep floor(k/(P+1)) Air combos (lowest showdown value first); river, check/call/raise unchanged. Only src/advice/ranges.ts changed; bots share it. Golden suite 100%: 7 fold spots and 2 graded examples re-authored or re-pinned (listed in docs/advice/golden-spots.md), plus 13 earlier tests re-pinned incl. e2e/review.spec.ts re-point (Q-8, supersedes SPEC-16 'no e2e change'). Verified: npm test 2106 pass, e2e 900 pass, lint/typecheck pass, judge PASS round 2. Mixed 6-max check-styles passed: TAG agg 61.2 to 59.1, user 1.17 to 2.10 BB/100. 3 expected opt-in slow failures (2 WTSD files 46.9/49.0/48.5 > 42, check-styles-three-seats agg 62.1) owned by TASK-16.7 ACs. Review assumptions A-1..A-7, D-1..D-6, Q-1..Q-8 (all auto-accepted) in the story doc.
<!-- SECTION:FINAL_SUMMARY:END -->
