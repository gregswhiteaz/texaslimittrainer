---
id: TASK-18.1
title: Bluff label for a bot's missed draw bet on the river and shown at showdown
status: Done
assignee:
  - '@claude'
created_date: '2026-12-14T16:21:00Z'
updated_date: '2026-12-15T07:17:00Z'
labels:
  - dream-bot-bluffing
milestone: m-5
dependencies: []
references:
  - dreams/bot-bluffing/requirements.md
documentation:
  - doc-303
  - doc-304
  - doc-313
parent_task_id: TASK-18
priority: high
type: feature
ordinal: 2000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
As a player, I want to see a bot's missed-draw river bluff named in the Hand Review when its cards are shown, so that I learn that bots really bluff and what a river bluff looks like.

REQ-115: when a hand reaches showdown and a bot whose cards are shown bet or raised on the river with a Draw-class hand (range-model hand classes, classifyCombo in src/advice/ranges.ts, on the 5-card board), the Hand Review shows one line: "<Name> bluffed the river with a missed <flush draw|straight draw|flush and straight draw>." The label is computed only from the shown cards (CompletedHand.shown), the board and the public actions (CompletedHand.actions); it never reads the bot's style, bot id or the playtest harness record (REQ-110.11). Only bots whose cards were shown get a label: folded and mucked hands never, the user's own hand never. Lines sit directly below the panel's 'Shown at showdown' list, one per labelled bot, in seat order, as plain text a screen reader reads. A bot whose river bet was made with Strong or Pair gets no label. This slice covers river Draw only; Air texts, flop/turn semi-bluffs and the latest-street rule follow in E03-S02. It does not depend on E01: scripted table scenes produce the hands.

## Requirements covered
- REQ-115 (Must): Bluff label at showdown — When a hand reaches showdown and a bot whose cards are shown bet or raised on a street while its hand was Air or Draw on that street's board, the Hand Review panel shall show one bluff label for that bot.

Covers: REQ-115

## Notes
Suggested: a pure bluffLabels(hand) in src/table/review.ts next to shownOpponents (same 'reads only hand.shown' rule), classifying with classifyCombo per street board; a flush-vs-straight split needs a draw-kind helper alongside hasFlushDraw/openEnderStart (check that they report the draw on a 5-card board). Pass the lines to ReviewPanel as a prop like `shown`. Detail cases as unit and component tests; one e2e journey only.

Plan key: E03-S01 · Dream: bot-bluffing
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given a finished hand in which Ben bet the river holding Q♥9♥ on a board with exactly two hearts and no completed straight, and his cards are shown at showdown, When the Hand Review opens, Then it shows the line "Ben bluffed the river with a missed flush draw." [REQ-115.3]
- [x] #2 Given a shown bot that bet the river holding an open-ended four-card run that did not complete and no four-flush, When the review opens, Then its line reads "<Name> bluffed the river with a missed straight draw.", and holding both a four-flush and an open-ended run it reads "<Name> bluffed the river with a missed flush and straight draw." [REQ-115.3]
- [x] #3 Given a shown bot that bet the river with a Pair or Strong hand, When the review opens, Then no bluff label is shown for it [REQ-115.7]
- [x] #4 Given a river missed-draw bet that the user folded to (no showdown), or a missed-draw bettor whose cards were mucked or folded, When the review opens, Then no bluff label is shown for that bot [REQ-115.5]
- [x] #5 Given the user bet the river with a missed flush draw and showed at showdown, When the review opens, Then the user's hand gets no bluff label [REQ-115.5]
- [x] #6 Given two finished hands with identical shown cards, board and public actions but a different bot style (and a different harness record) at the bettor's seat, When the review is built for each, Then both show exactly the same bluff labels [REQ-115.1]
- [x] #7 Given two shown bots at seats 2 and 5 that both bet the river with missed draws, When the review opens, Then two label lines appear directly below the "Shown at showdown" list, seat 2's first, each as plain text a screen reader announces [REQ-115.6]
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 One Playwright journey (Chromium and WebKit) opens a scripted showdown scene and sees "Ben bluffed the river with a missed flush draw."; the review-with-bluff-label state is registered in the shared a11y sweep (e2e/a11y-sweep.spec.ts) and axe reports zero serious or critical violations [REQ-115.6]
- [x] #2 docs/ui/review.md documents the bluff label: source, who is labelled, placement, text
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
1. Exported missedDrawKind in src/advice/ranges.ts (true missed flush/straight draw only)
2. review.ts bluff labels from shown cards, board and river bet/raise actions only (no bot internals), seat order
3. ReviewPanel: <p class=review-bluff> lines below Shown at showdown
4. e2e scene REVIEW_BEN_BLUFFS (one journey) + one a11y-sweep state (Q-2)
5. Unit/component tests; npm test, e2e, test:slow

Full spec: doit/TASK-18.1/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Build: missedDrawKind (ranges.ts), bluffLabels (review.ts, from shown cards/board/river actions only), ReviewPanel label lines below Shown at showdown, e2e journey review-bluff + one a11y-sweep state (Q-2); npm test 2161, e2e 904; test:slow only check-styles-three-seats (TASK-16.7); gate PASS (build-1 failed only from overlap with the builder's own e2e run)

Follow-ups (Step 6a): none created; Air/semi-bluff labels owned by TASK-18.2; slow failure owned by TASK-16.7.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Added the river missed-draw bluff label to the Hand Review: missedDrawKind (src/advice/ranges.ts) and bluffLabels (src/table/review.ts, from shown cards, board and river bet/raise actions only) render one plain-text line per shown bot below 'Shown at showdown' (flush draw / straight draw / flush and straight draw). No label for the user, folded/mucked, Pair/Strong, check/call-only rivers, or board-made hands (Q-1). Verified: npm test 2162 passed, e2e 904 passed, judge PASS round 1 with browser screenshots; test:slow only check-styles-three-seats fails (TASK-16.7). Review round 1 MINOR (no river-bet-requirement test) fixed in round 2. Review: assumptions A-1..A-5 (seat order, markup, styling, bet/raise definition, e2e scene) and auto-accepted Q-1/Q-2 (one additive test in the locked a11y sweep, owner TASK-13.11). Completes m-5. Follow-ups: none new (Air/semi-bluffs are TASK-18.2).
<!-- SECTION:FINAL_SUMMARY:END -->
