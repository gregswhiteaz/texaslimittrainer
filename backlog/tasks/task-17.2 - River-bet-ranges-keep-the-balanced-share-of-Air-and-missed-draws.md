---
id: TASK-17.2
title: River bet ranges keep the balanced share of Air and missed draws
status: Done
assignee:
  - '@claude'
created_date: '2026-12-14T16:22:00Z'
updated_date: '2026-12-14T21:52:00Z'
labels:
  - dream-bot-bluffing
milestone: m-5
dependencies:
  - TASK-17.1
references:
  - dreams/bot-bluffing/requirements.md
documentation:
  - doc-303
  - doc-304
  - doc-308
parent_task_id: TASK-17
priority: high
type: feature
ordinal: 3000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
As a player, I want river advice that counts busted hands as possible bluffs when an opponent bets, so that the advice calls down with bluff-catchers at the right price instead of folding.

REQ-113.2: on the river a bet keeps Strong and Pair (k combos) plus a = floor(k / (P + 1)) combos chosen from Air and Draw together (a Draw on the river is a missed draw), P = pot before the bet / big bet. Fractional P is used unrounded (v1.1, Q-20). Same fixed lowest-showdown-value-first order as E02-S01 (lower high card, then lower second card, then fixed suit order clubs < diamonds < hearts < spades, higher card's suit first), same too-few rule (keep all Air and Draw, add nothing else). Check, call and raise rows unchanged. REQ-113.7: bots (BOT_ADVICE, typical-player basis only, never observed stats) and hints use the same estimateOpponentRanges narrowing; confirm it with a test so they cannot drift. Re-pin any river golden spots that move, with reasons (REQ-114.1); grading rules unchanged (REQ-114.2).

## Requirements covered
- REQ-113 (Must): Range model includes bluffs — When the range model narrows an opponent's range for a bet, it shall keep the balanced bluff share of Air hands alongside the classes it keeps today.
- REQ-114 (Must): Advice regression and calling results — When the range model changes, the project shall re-check the golden-spot suite and the grading rules, and an advice-following seat's river calls against bot bets shall break even or better.

Covers: REQ-113, REQ-114

## Notes
Bot decisions change again on the river: run and record the Mixed 6-max --check-styles playtest (global DoD).

Plan key: E02-S02 · Dream: bot-bluffing
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given a river view where the opponent bet into a pot of 3 big bets with 8 Strong and Pair combos, 3 Draw combos and 3 Air combos in range, When the range is narrowed, Then it keeps the 8 Strong and Pair combos plus the 2 Air-or-Draw combos with the lowest showdown value (floor(8 / 4) = 2) [REQ-113.2, REQ-113.3]
- [x] #2 Given the river board Kh 9h 4c 2s Jd and a bettor range of the Strong and Pair combos KsKc, 9s9c, AdKd and QsJs (k = 4) and the missed draws Ah8h, 7h6h and 5h3h, When the opponent bets with P = 3, Then the narrowed range is KsKc, 9s9c, AdKd, QsJs and 5h3h (a = floor(4 / 4) = 1, five high is the lowest showdown value), 5 combos; and with P = 1 (a = floor(4 / 2) = 2) it is those 4 plus 5h3h and 7h6h, 6 combos, with Ah8h dropped in both [REQ-113.2, REQ-113.3]
- [x] #3 Given a river bet with 8 Strong and Pair combos, P = 1 (a = 4) and only 3 Air and Draw combos, When the range is narrowed, Then all 3 are kept and no other combo is added (11 combos) [REQ-113.4]
- [x] #4 Given a river view where the opponent checked, called or raised, When the range is narrowed, Then the result is exactly today's (Pair, Draw, Air / Pair, Draw / Strong, Draw) [REQ-113.5]
- [x] #5 Given the same flop, turn and river views seen from a bot seat, When the bot's advice and the hint's typical-player advice estimate the opponents' ranges, Then the narrowed combos are identical on every street [REQ-113.7]
- [x] #6 Given a bot decision in a session where the user has 30 or more observed hands, When the bot estimates ranges, Then it uses the typical-player basis only and passes no observed stats [REQ-113.7]
- [x] #7 Given the golden-spot suite after the river change, When npm test runs, Then it passes at 100%, each re-pinned spot has a one-line reason and the changed-spot list (or 'none') is recorded in the story document [REQ-114.1]
- [x] #8 Given the graded-examples golden file, When it runs after the river change, Then every example passes with the grading rules unchanged [REQ-114.2]
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 docs/advice/range-model.md documents the river rule (Air and Draw together, missed draws) with a worked river example and states that bots and hints share the narrowing [REQ-113.8]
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
1. narrowRange river bets: keep Strong+Pair (k) plus floor(k/(P+1)) of Air+Draw by airKey; estimateOpponentRanges passes P on every street
2. Re-author 2 river golden spots; log in golden-spots.md
3. Re-pin moved tests (calling-station B, maniac H, games seed 47, cli, e2e review River grade, TASK-17.1 river unit test)
4. Docs: range-model.md river worked example
5. Full npm test, e2e, test:slow (3 TASK-16.7 files expected red), Mixed --check-styles figures

Full spec: doit/TASK-17.2/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Build: river bets keep Strong+Pair plus floor(k/(P+1)) Air+Draw by airKey; 2 river golden spots re-authored; re-pins (calling-station B, maniac H, games seed 47, cli, e2e review River Minor); npm test 2113 pass, e2e 900 pass, test:slow only the 4 TASK-16.7-owned failures (WTSD 43.4/45.8/44.9, 3-seat agg 62.6); Mixed --check-styles passes; gate PASS

Follow-ups (Step 6a): none created; stale REVIEW_WORDS comment not tracked (below value bar); WTSD/aggression gaps owned by TASK-16.7.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
River bets now keep floor(k/(P+1)) Air and missed-draw combos (Strong+Pair = k), so hints, grades and bots see balanced river bettor ranges (ranges.ts ~20 lines). 2 river golden spots re-authored (aks->77, jts river 9s), no recommended action changed; re-pins: calling-station B, maniac H, games AC#7 seed 47, cli, review e2e River Major->Minor, TASK-17.1 river unit test. Verified: npm test 2113 pass, e2e 900 pass, judge PASS; test:slow has only the 4 expected TASK-16.7 failures (WTSD 43.4/45.8/44.9, 3-seat aggression 62.6, all improved). Mixed 6-max --check-styles passes (TAG aggr 59.1->59.6, Station 18.6->18.4, Rock 49.8->50.5, Maniac 82.6->82.5). Review: 6 auto-accepted assumptions (A-1..A-6) and D-6 e2e re-pin in story doc. Minor stale REVIEW_WORDS comment at e2e/review.spec.ts:28, not tracked.
<!-- SECTION:FINAL_SUMMARY:END -->
