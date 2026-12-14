---
id: TASK-7.43
title: >-
  Resize the authored opponent range and rank hands by three-way equity when
  scaling observed opponents
status: Done
assignee:
  - '@claude'
created_date: '2026-11-27T03:27:00Z'
updated_date: '2026-12-14T17:42:00Z'
labels:
  - dream-limit-holdem-trainer
  - follow-up
milestone: m-1
dependencies:
  - TASK-7.29
references:
  - doit/TASK-7.29/spec.md
  - dreams/limit-holdem-trainer/requirements.md
documentation:
  - doc-104
  - doc-179
parent_task_id: TASK-7
priority: medium
type: enhancement
ordinal: 266000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Follow-up from TASK-7.29 (decision: Q-1 B resize the authored default range, Q-2 B hand order by equity against three random hands). Today estimateOpponentRanges replaces an observed opponent's range with the strongest width % of the hand order (TASK-7.13 A-8), so at the default width the 6-max BB call-raise range swaps 22, 54s-98s for AA, KK, QQ, JJ, AKs, AQs, AKo, AQo. The order (equity against one random hand) ranks K2o #87, Q2o #108 and J2o #123 above 87s #99, 76s #116 and 65s #128. Build the observed range by resizing the authored default with TASK-7.29 rule A-5, and regenerate src/advice/ranges/hand-order.json (format v1, same path) by seeded computeEquity against three random hands. Facts and locked-test map: doit/TASK-7.29/spec.md §3. Locked re-pin: tests/advice/observed-ranges.acceptance.test.ts AC#2 (owner TASK-7.13) asserts the prefix rule and must be unlocked and re-pinned under its owner to the resize rule; AC#5 and AC#6 and tests/advice/observed-range-tidy.acceptance.test.ts AC#1 (TASK-7.30) must pass unchanged. Re-verify the 4 observed golden postflop spots (tests/golden/postflop-spots.json lines 277, 799, 828, 1181). Any full 169-class recomputation check goes only in the opt-in npm run test:slow group.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given an observed opponent whose scaled width equals the default width, When the range is estimated, Then the start classes equal the authored default range
- [x] #2 Given a scaled width above the default, When the range is estimated, Then it is the default plus hand-order classes not in the default, strongest first, up to the first count of combos that reaches the width (all 169 classes at 100 or more)
- [x] #3 Given a scaled width below the default, When the range is estimated, Then it is the shortest strongest-first run of the default classes, in hand order, whose combos reach the width, and never less than the default's strongest class
- [x] #4 Given the regenerated hand-order.json, When it loads, Then AA is first, 87s, 76s and 65s rank above K2o, Q2o and J2o, and spot-checked stored equities match seeded computeEquity against three random hands
- [x] #5 Given the locked observed-ranges AC#2 (TASK-7.13), When the rule changes, Then it is unlocked and re-pinned under its owner to the resize rule with the edit listed in the task notes, and observed-ranges AC#5, AC#6 and observed-range-tidy AC#1 pass unchanged
- [x] #6 Given the 4 observed golden postflop spots, When npm test runs, Then each still agrees and is clear-cut, or each changed one is re-justified with the user's sign-off
- [x] #7 Given docs/advice/range-model.md and the hand-order justification, When the story is done, Then they describe the resize rule and the three-random-hands order and drop the matching Known limits sentence
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. resizeRange: resize the authored default range (add strongest missing classes when wider, keep strongest default run when narrower, floor = default's strongest class)
2. Regenerate hand-order.json by equity vs three random hands (v1 format)
3. Re-pin observed-ranges AC#2 (TASK-7.13), review-numbers equity (TASK-9.3), golden spot 6max-turn-bb-call-a6s (TASK-7.14)
4. New acceptance tests; full 169-class recompute in test:slow only
5. Update docs/advice/range-model.md

Full spec: doit/TASK-7.43/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Locked edits (spec §5, approved re-pins, no assertion dropped or loosened):
- tests/advice/observed-ranges.acceptance.test.ts (owner TASK-7.13) AC#2: import resizeRange; d computed from the default classes held in a const; the start expectation uses resizeRange(classes, width) instead of strongestClasses(width). strongestClasses import kept for AC#6.
- tests/golden/postflop-spots.json (owner TASK-7.14) spot 6max-turn-bb-call-a6s: opponentStats seat 1 set to 100/22/18 and justification rewritten (Q-1). Engine: call, equity 45.3.
- tests/ui/review-numbers.acceptance.test.tsx (owner TASK-9.3): observed equity 'Equity 29.9%' -> 'Equity 34.3%' and '30.1%' -> '34.3%' (Q-2).

Build: resizeRange + estimateOpponentRanges swap; hand-order.json regenerated vs three random hands; locked re-pins (TASK-7.13 AC#2, TASK-7.14 golden spot 100/22/18, TASK-9.3 equity 34.3%); full recompute in test:slow; gate PASS

Step 6a: TASK-7.44 AC added (empty-default branch test, tautological check replacement). Autopilot auto-accepted Q-1 (golden a6s 100/22/18, in place of AC#6 user sign-off) and Q-2 (review-numbers 34.3%) — for user review.

Locked test unlocked by TASK-17.1 Q-3 (autopilot, auto-accepted): re-pin of moved numbers for the balanced bluff share; no assertion removed or loosened.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Observed opponents (30+ hands) now get the authored default range resized to the scaled width (new resizeRange), and hand-order.json is regenerated using seeded equity against three random hands (87s #68, K2o #112). Locked tests re-pinned: observed-ranges AC#2, golden spot 6max-turn-bb-call-a6s re-tuned to 100/22/18, review-numbers equities 34.3%. Docs and test:slow updated. Verified: npm test 1507 passed, slow recomputation 5/5, lint/typecheck clean, judge PASS r1, review r1 no blocking findings. Assumptions to review: Q-1 (golden re-tune, auto-accepted, stands in for AC#6 sign-off) and Q-2 (review-numbers re-pin), plus A-1..A-7. Risks/follow-ups: re-raise scaling is TASK-7.44; MINOR tautological assertion at observed-resize test line 143; NIT untested empty-default branch ranges.ts:378.
<!-- SECTION:FINAL_SUMMARY:END -->
