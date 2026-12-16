---
id: TASK-18.3
title: Bluff-catching tip on a river call against a single bet
status: In Progress
assignee:
  - '@claude'
created_date: '2026-12-14T16:22:00Z'
updated_date: '2026-12-16T06:59:00Z'
labels:
  - dream-bot-bluffing
milestone: m-6
dependencies: []
references:
  - dreams/bot-bluffing/requirements.md
documentation:
  - doc-303
  - doc-304
parent_task_id: TASK-18
priority: medium
type: feature
ordinal: 19000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
As a player, I want to see the bluff-catching odds on a river decision where I called a bet, so that I learn how often a bettor must be bluffing for my river call to pay.

REQ-116: on the review entry of a river decision where the user owed chips, a separate line after the explanation reads "Bluff check: <Name>'s $<b> <bet|raise> into $<P> must make you fold <f>% of the time (1 in <n>). Calling $<c> to win $<w> pays if <Name> is bluffing at least <r>% of the time (1 in <m>)." f = b ÷ (P + b) with b the chips the bettor put in with that bet or raise and P the pot before that action (earlier river bets included); w is the pot when the user acts, the bet or raise included, and r = c ÷ (w + c), the required equity the entry already shows (original REQ-033), c the amount owed; percentages one decimal, "1 in n" rounded to the nearest whole number, halves up. Amounts use the review's unit (REQ-116.8, v1.3 Q-22): dollars ('$8') in cash games and plain chips with thousands separators ('40', '1,600') in Sit & Go, via amountText/amountUnit in src/table/money.ts like other review amounts; the '$' in the template marks the cash form. Uses only public amounts and never says whether the bettor was bluffing. No tip on flop or turn entries or on river decisions where the user owed nothing. The explanation keeps its three-sentence limit (original REQ-037.1). Computed at display time from the decision's view and the hand's public actions: no stored hand-record change. This story covers the call against a single river bet; fold, raise and bet-then-raise follow in E03-S04.

## Requirements covered
- REQ-116 (Should): Bluff-catching tip on river decisions — When the user faced a bet or raise on the river, the review entry for that decision shall show the bluff-catching tip.

Covers: REQ-116

## Notes
Suggested: a pure bluffCheckTip(view, hand actions, names) in src/table/review.ts feeding a new optional StoredReviewEntry field rendered as <p data-part="bluff-check"> after data-part="explanation".

Plan key: E03-S03 · Dream: bot-bluffing
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Given a river where Ben bet $8 into a $40 pot and the user called $8, When the review opens, Then that entry shows "Bluff check: Ben's $8 bet into $40 must make you fold 16.7% of the time (1 in 6). Calling $8 to win $48 pays if Ben is bluffing at least 14.3% of the time (1 in 7)." [REQ-116.1, REQ-116.2, REQ-116.3]
- [ ] #2 Given a river call of Ava's $8 bet into $56, When the review opens, Then the tip reads fold 12.5% (1 in 8), and its bluffing share equals the entry's Required equity value [REQ-116.3]
- [ ] #3 Given a river where Ava bet $8 into a $28 pot and the user called $8, When the review opens, Then the tip reads "Bluff check: Ava's $8 bet into $28 must make you fold 22.2% of the time (1 in 5). Calling $8 to win $36 pays if Ava is bluffing at least 18.2% of the time (1 in 6)." (4.5 and 5.5 round half up) [REQ-116.3]
- [ ] #4 Given a Sit & Go river where Ben bet 40 into a 200 pot and the user called 40, When the review opens, Then the tip reads "Bluff check: Ben's 40 bet into 200 must make you fold 16.7% of the time (1 in 6). Calling 40 to win 240 pays if Ben is bluffing at least 14.3% of the time (1 in 7)." with no '$', and with a 400 bet into 1200 it reads "Bluff check: Ben's 400 bet into 1,200 must make you fold 25.0% of the time (1 in 4). Calling 400 to win 1,600 pays if Ben is bluffing at least 20.0% of the time (1 in 5)." [REQ-116.8]
- [ ] #5 Given a hand where the user called bets on the flop and turn, When the review opens, Then neither the flop nor the turn entry shows a tip [REQ-116.5]
- [ ] #6 Given a river decision where the user checked or bet with nothing owed, When the review opens, Then that entry shows no tip [REQ-116.5]
- [ ] #7 Given a river call entry, When the review opens, Then the tip is its own line after the explanation and the explanation still has at most three sentences [REQ-116.6]
- [ ] #8 Given two river calls with the same amounts, one where the bettor showed a bluff and one where the bettor showed a value hand, When the reviews open, Then both tips are identical and neither states whether the bettor was bluffing [REQ-116.7]
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 One Playwright journey (Chromium and WebKit) reaches a scripted river call and sees the tip; the review-with-tip state is registered in the shared a11y sweep (e2e/a11y-sweep.spec.ts) and axe reports zero serious or critical violations
- [ ] #2 No change to the stored hand-record format; docs/ui/review.md documents the tip line, its formulas and an example
- [ ] #3 Every acceptance criterion has at least one automated test (unit, property, playtest or Playwright) that passes
- [ ] #4 `npm run lint`, `npm run typecheck` and `npm test` pass with zero errors, including the golden-spot suite [REQ-114.1]
- [ ] #5 Coverage thresholds from the original baseline still hold
- [ ] #6 100,000-hand playtests and timing checks stay in the opt-in slow group (`npm run test:slow` / playtest CLI), never in every CI push [REQ-117.4]
- [ ] #7 Stories that change bot behaviour run the Mixed 6-max `--check-styles` playtest and record its figures in the story document [REQ-111.6]
- [ ] #8 Stories that add review text: Playwright test of the flow in Chromium and WebKit, and axe reports zero serious or critical violations [REQ-115.6]
- [ ] #9 No new network requests and no stored data format change [REQ-110.12]
- [ ] #10 CI workflow is green on the story's branch
- [ ] #11 Story documentation is written and published to Backlog.md
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Extract the owed/call/pot block of recommendPostflop into an exported callOdds (identical code; golden spots guard it).
2. src/table/review.ts: pure bluffCheckTip from the decision's view and public actions (b = bettor's added chips, P = sum of earlier added, c and w from callOdds, r = Required equity, 1 in n halves up), only for a river call against a single bet; amounts via amountText/amountUnit; optional in-memory StoredReviewEntry field (no stored format change).
3. ReviewPanel: <p data-part="bluff-check"> right after the explanation, same style (Q-1/Q-2 auto-accepted).
4. Tests: unit tests for every AC text incl. Sit & Go and rounding, no tip on flop/turn/no-owe, bluff vs value identical; one added a11y-sweep test with a new review-bluff-check scene registered with axe (Q-3 auto-accepted; locked file unlocked under TASK-13.11, additive only).
5. Docs.

Full spec: doit/TASK-18.3/spec.md
<!-- SECTION:PLAN:END -->
