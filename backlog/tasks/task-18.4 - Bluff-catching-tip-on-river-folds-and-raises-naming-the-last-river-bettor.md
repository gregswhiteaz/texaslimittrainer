---
id: TASK-18.4
title: Bluff-catching tip on river folds and raises, naming the last river bettor
status: In Progress
assignee:
  - '@claude'
created_date: '2026-12-14T16:22:00Z'
updated_date: '2026-12-16T07:45:00Z'
labels:
  - dream-bot-bluffing
milestone: m-6
dependencies:
  - TASK-18.3
references:
  - dreams/bot-bluffing/requirements.md
documentation:
  - doc-303
  - doc-304
parent_task_id: TASK-18
priority: medium
type: feature
ordinal: 23000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
As a player, I want to see the bluff-catching odds on every river decision where I faced a bet or raise, so that I can check my river folds and raises against the bluffing odds, not only my calls.

REQ-116.1, .3 and .4: the tip of E03-S03 also appears when the user folded or raised facing a river bet or raise, and <Name> with its amounts is the last player who bet or raised on the river (the bet/raise word follows that player's action). For a raise, b is the raise-to amount minus the raiser's earlier chips on the river, and P is the pot before that raise including earlier river bets; w is the pot when the user acts, the bet or raise included; c is what the user owed; r = c ÷ (w + c). The user's own choice (call, fold or raise) never changes c or w: both are fixed when the user acts.

## Requirements covered
- REQ-116 (Should): Bluff-catching tip on river decisions — When the user faced a bet or raise on the river, the review entry for that decision shall show the bluff-catching tip.

Covers: REQ-116

Plan key: E03-S04 · Dream: bot-bluffing
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Given a river where Ben bet $8 into $40 and the user folded, When the review opens, Then the fold entry reads "Bluff check: Ben's $8 bet into $40 must make you fold 16.7% of the time (1 in 6). Calling $8 to win $48 pays if Ben is bluffing at least 14.3% of the time (1 in 7)." [REQ-116.1]
- [ ] #2 Given a river where Ben bet $8 into $40 and the user raised to $16, When the review opens, Then the raise entry reads "Bluff check: Ben's $8 bet into $40 must make you fold 16.7% of the time (1 in 6). Calling $8 to win $48 pays if Ben is bluffing at least 14.3% of the time (1 in 7)." (c is the $8 the user owed and w the $48 pot when the user acted; the user's own raise changes neither) [REQ-116.1]
- [ ] #3 Given a river with $40 in the pot where Ava bet $8 and then Ben raised to $16 before the user acted, When the review opens, Then the tip reads "Bluff check: Ben's $16 raise into $48 must make you fold 25.0% of the time (1 in 4). Calling $16 to win $64 pays if Ben is bluffing at least 20.0% of the time (1 in 5)." [REQ-116.4, REQ-116.3]
- [ ] #4 Given a river with $40 in the pot where the user bet $8, Ben raised to $16 and the user called, When the review opens, Then the user's bet entry (nothing owed) shows no tip and the call entry reads "Bluff check: Ben's $16 raise into $48 must make you fold 25.0% of the time (1 in 4). Calling $8 to win $64 pays if Ben is bluffing at least 11.1% of the time (1 in 9)." [REQ-116.4, REQ-116.5]
- [ ] #5 Given a river with $40 in the pot where Ben bet $8, the user raised to $16, Ben re-raised to $24 and the user called, When the review opens, Then the call entry reads "Bluff check: Ben's $16 raise into $64 must make you fold 20.0% of the time (1 in 5). Calling $8 to win $80 pays if Ben is bluffing at least 9.1% of the time (1 in 11)." (b excludes Ben's earlier $8 on the river) [REQ-116.3, REQ-116.4]
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Cases are unit/component tests; no new e2e journey (E03-S03's journey and sweep state cover the rendering)
- [ ] #2 Every acceptance criterion has at least one automated test (unit, property, playtest or Playwright) that passes
- [ ] #3 `npm run lint`, `npm run typecheck` and `npm test` pass with zero errors, including the golden-spot suite [REQ-114.1]
- [ ] #4 Coverage thresholds from the original baseline still hold
- [ ] #5 100,000-hand playtests and timing checks stay in the opt-in slow group (`npm run test:slow` / playtest CLI), never in every CI push [REQ-117.4]
- [ ] #6 Stories that change bot behaviour run the Mixed 6-max `--check-styles` playtest and record its figures in the story document [REQ-111.6]
- [ ] #7 Stories that add review text: Playwright test of the flow in Chromium and WebKit, and axe reports zero serious or critical violations [REQ-115.6]
- [ ] #8 No new network requests and no stored data format change [REQ-110.12]
- [ ] #9 CI workflow is green on the story's branch
- [ ] #10 Story documentation is written and published to Backlog.md
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. src/table/review.ts: bluffCheckTip shows the tip on every river decision where the user owes chips (fold, call, raise), naming the last river bet/raise in view.actions (b = its added chips, P = sum of earlier added, word = its type); drops the action parameter; c and w still from callOdds so r = Required equity.
2. Tests: acceptance tests for all five AC strings incl. bet entry with no tip; component test for fold and raise entries; re-pin unlocked tests/table/bluff-check.test.ts (TASK-18.3), same check count.
3. Docs: docs/ui/review.md. No UI, e2e, storage or CI change; existing a11y sweep registration covers Playwright/axe.

Full spec: doit/TASK-18.4/spec.md
<!-- SECTION:PLAN:END -->
