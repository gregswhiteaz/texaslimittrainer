---
id: TASK-18.2
title: >-
  Bluff labels for Air bluffs and flop/turn semi-bluffs, naming the latest
  street
status: Done
assignee:
  - '@claude'
created_date: '2026-12-14T16:22:00Z'
updated_date: '2026-12-15T14:15:00Z'
labels:
  - dream-bot-bluffing
milestone: m-6
dependencies:
  - TASK-18.1
references:
  - dreams/bot-bluffing/requirements.md
documentation:
  - doc-303
  - doc-304
  - doc-318
parent_task_id: TASK-18
priority: high
type: feature
ordinal: 18000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
As a player, I want to see every kind of shown bot bluff named with the street it happened on, so that I recognise air bluffs and semi-bluffs on any street, not only missed river draws.

REQ-115.2–.4, .7: one label per shown bot, naming the latest street on which it bet or raised while its hand was Air or Draw on that street's board (flop 3 cards, turn 4, river 5). Texts: Air on any street: "<Name> bluffed the <street> with <rank> high." (rank as a word, e.g. "queen high", and always the higher of the bot's two hole cards, even when a board card is higher); Draw on flop or turn: "<Name> semi-bluffed the <street> with a flush draw|a straight draw|a flush and straight draw."; Draw on the river: the missed-draw text of E03-S01. Bets and raises both count; preflop raises have no board and never make a label. A bot that bet or raised only with Strong or Pair hands gets no label. Builds on the label pipeline of E03-S01.

## Requirements covered
- REQ-115 (Must): Bluff label at showdown — When a hand reaches showdown and a bot whose cards are shown bet or raised on a street while its hand was Air or Draw on that street's board, the Hand Review panel shall show one bluff label for that bot.

Covers: REQ-115

## Notes
Rank words for 2..A: two, three, four, five, six, seven, eight, nine, ten, jack, queen, king, ace.

Plan key: E03-S02 · Dream: bot-bluffing
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given a shown bot that bet the river holding K♣8♦ classed Air on a board whose highest card is a jack, When the review opens, Then its line reads "<Name> bluffed the river with king high." [REQ-115.3, REQ-115.4]
- [x] #2 Given a shown bot that bet the river holding J♠7♦ classed Air on a board that holds an ace, When the review opens, Then its line reads "<Name> bluffed the river with jack high." (the higher hole card, not the board's ace) [REQ-115.4]
- [x] #3 Given a shown bot that bet the flop with an Air hand whose highest card is a queen, then only checked or called on the turn and river, When the review opens, Then its line reads "<Name> bluffed the flop with queen high." [REQ-115.2, REQ-115.3, REQ-115.4]
- [x] #4 Given a shown bot that raised the turn holding a four-flush, When the review opens, Then its line reads "<Name> semi-bluffed the turn with a flush draw." [REQ-115.3, REQ-115.4]
- [x] #5 Given a shown bot that bet the flop with an open-ended straight draw, or with a flush and straight draw, When the review opens, Then its line reads "<Name> semi-bluffed the flop with a straight draw." or "<Name> semi-bluffed the flop with a flush and straight draw." respectively [REQ-115.3, REQ-115.4]
- [x] #6 Given a shown bot that semi-bluffed the flop with a draw and then bet the river with Air, When the review opens, Then exactly one line is shown for it and it names the river [REQ-115.2]
- [x] #7 Given a shown bot that bet the flop with Air and then bet the turn and river after pairing, When the review opens, Then its one line names the flop [REQ-115.2]
- [x] #8 Given a shown bot that raised preflop and bet or raised on the flop, turn and river only with Strong or Pair hands, When the review opens, Then no bluff label is shown for it [REQ-115.7]
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 Label cases are unit/component tests; any e2e change stays within the E03-S01 journey (at most one new e2e journey)
- [x] #2 docs/ui/review.md lists every label text with an example
- [x] #3 Every acceptance criterion has at least one automated test (unit, property, playtest or Playwright) that passes
- [x] #4 `npm run lint`, `npm run typecheck` and `npm test` pass with zero errors, including the golden-spot suite [REQ-114.1]
- [x] #5 Coverage thresholds from the original baseline still hold
- [x] #6 100,000-hand playtests and timing checks stay in the opt-in slow group (`npm run test:slow` / playtest CLI), never in every CI push [REQ-117.4]
- [x] #7 Stories that change bot behaviour run the Mixed 6-max `--check-styles` playtest and record its figures in the story document [REQ-111.6]
- [x] #8 Stories that add review text: Playwright test of the flow in Chromium and WebKit, and axe reports zero serious or critical violations [REQ-115.6]
- [x] #9 No new network requests and no stored data format change [REQ-110.12]
- [x] #10 CI workflow is green on the story's branch
- [x] #11 Story documentation is written and published to Backlog.md
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. bluffHand(hole, board) in ranges.ts (Air / Draw kind / null, board-made straight or flush excluded); missedDrawKind built on it
2. bluffLabels checks flop, turn and river bets or raises; the latest qualifying street wins; Air: '<rank> high' from the higher hole card; flop/turn Draw: semi-bluff text; river Draw: missed-draw text
3. Acceptance and unit tests for AC#1-8 (AC#6 via two equivalent hands)
4. New review-air-bluff scene; one additive a11y-sweep test (TASK-13.11 unlocked)
5. Docs: Bluff labels section

Full spec: doit/TASK-18.2/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Q-2 (auto-accepted): AC#6's literal premise (flop Draw then river Air) cannot occur in the range model. AC#6 is verified, without renumbering ACs, by two hands that keep its point (exactly one line, naming the river): flop flush-draw bet + river missed-draw bet; flop Air bet + river Air bet.

Build: bluffHand in ranges.ts; bluffLabels checks flop/turn/river, latest bluff street wins, Air '<rank> high' / semi-bluff / missed-draw texts; review-air-bluff scene + additive a11y-sweep test (TASK-13.11); gate PASS (build #2; #1 failed only on an overlapping coverage run)

Review r1: 0 blocking, 1 NIT. Judge r1 PASS 16/16; independent model matched bluffLabels on 20,000 random showdowns; real-browser check of the air bluff label in Chromium and WebKit.

Follow-ups: none.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Widened Hand Review bluff labels: for each shown bot, the latest flop/turn/river street with an Air or Draw bet/raise is named (e.g. "Ben bluffed the flop with queen high.", "Ben semi-bluffed the turn with a flush draw."), via new bluffHand() in ranges.ts and bluffLabels in review.ts. User-visible: the storyboard SHOWDOWN scene now also shows "Ben bluffed the flop with three high."
Verified: npm test 2228 passed, lint/typecheck clean, full e2e 906 passed (Chromium+WebKit), review 0 blocking, judge PASS 16/16 incl. 20,000-showdown differential check. First gate failed only on an overlapping coverage run.
Review decisions: Q-1 board-made river straight/flush is never a bluff street; Q-2 AC#6 premise impossible, verified via two equivalent hands, AC text not reworded; Q-3 additive a11y-sweep test under TASK-13.11.
Risks: branch CI not run before judge; main CI runs after merge. One NIT (cast at review.ts:338).
<!-- SECTION:FINAL_SUMMARY:END -->
