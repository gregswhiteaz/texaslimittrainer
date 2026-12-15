---
id: TASK-16.2
title: Playtest records whether each bot bet or raise was value or a bluff rule
status: Done
assignee:
  - '@claude'
created_date: '2026-12-14T16:22:00Z'
updated_date: '2026-12-15T18:31:00Z'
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
  - doc-310
parent_task_id: TASK-16
priority: high
type: feature
ordinal: 5000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
As a maintainer tuning bot styles, I want the playtest harness to record which rule made each bot bet or raise, with the inputs that rule used, so that bluff counts, shares and audits can be measured without leaking anything to the player.

REQ-110.11: the playtest harness (src/playtest/runner.ts) keeps a record per bot bet and raise: 'value', 'continuation-bet bluff', 'semi-bluff' or 'river bluff'. This record exists only in the harness: it never reaches the advice engine (recommend/PlayerView), the hand record (CompletedHand, stored history) or the user interface (worker messages, screens). REQ-110.12: stored data format unchanged. Each record also carries what the E01-S11 audit needs: hand number, seat, style, street, the bot's hand class, live-opponent count, bets already made on the street, whether the bot had already checked that street, the bot's value decision, and for pure bluffs the estimated fold chance and the break-even fold rate.

## Requirements covered
- REQ-110 (Must): Bluff rules — When a bot's value decision on the flop, turn or river is check, call or fold, the bot shall replace it with a bet or raise only through one of the three bluff rules (continuation bet, semi-bluff, river bluff) and only when that rule's conditions hold.

Covers: REQ-110

## Notes
One way: decideStyle returns the action plus a reason only on a harness-facing entry point; the app worker calls the action-only entry point.

Plan key: E01-S02 · Dream: bot-bluffing
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given a seeded playtest hand in which a TAG bluffs the river and another bot value-bets the flop, When the harness records the hand, Then the river bet is recorded as 'river bluff' and the flop bet as 'value' [REQ-110.11]
- [x] #2 Given a seeded 1,000-hand Mixed 6-max playtest, When it finishes, Then the number of harness records equals the number of bot bets and raises in the played hands, each with exactly one of 'value', 'continuation-bet bluff', 'semi-bluff' or 'river bluff' [REQ-110.11]
- [x] #3 Given a recorded river bluff by a TAG with 2 live opponents, When its harness record is read, Then it holds the hand number, seat, style, street 'river', hand class, live opponents 2, bets already made on the street 0, checked-earlier-this-street false, the value decision 'check', the fold chance and the break-even fold rate; a semi-bluff record holds the same fields with no fold chance [REQ-110.11]
- [x] #4 Given a hand with a bot bluff played through the app's bot worker, When the hand record, the stored history and every worker message are inspected, Then none contains a bluff-rule or value field, and the PlayerView and advice inputs have no such field [REQ-110.11]
- [x] #5 Given a hand record saved from a hand with a bot bluff, When it is compared with the v1.1.0 hand record schema, Then the fields and format are identical [REQ-110.12]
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
1. Traced bot entry points (riverBluffTrace, decideTagTraced, decideStyleTraced) returning action/value/bluff; app worker keeps action-only calls
2. src/playtest/bet-record.ts: BetRecord, betRecord, reasons keyed by BluffRule
3. PolicyFactory sink + PlaytestSeams.onBet once per accepted bot bet/raise
4. Acceptance test (seed-42 hand 790 river bluff pin; app path replay unchanged)
5. npm test, e2e, test:slow (3 TASK-16.7 expected), Mixed --check-styles unchanged

Full spec: doit/TASK-16.2/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Build: traced bot decisions + playtest BetRecord via PlaytestSeams.onBet (value or bluff rule per bot bet/raise); bot behaviour unchanged (check-styles figures equal TASK-16.1 After); Q-1 locked seam list 3->4 keys; npm test 2130, e2e 900; test:slow only 3 TASK-16.7 failures; gate PASS

Follow-ups (Step 6a): none created; record consumers owned by TASK-16.6/16.10; reference-equality note below value bar.

tests/playtest/bet-record.acceptance.test.ts unlocked by TASK-16.3 Q-2 (autopilot): re-pin for the TAG continuation-bet bluff; independent oracle, no assertion removed or loosened.

TASK-16.8 Q-2 (auto-accepted, after user-approved Q-1): unlocked a locked test owned here so TASK-16.8 can re-pin its expected values for the Maniac's new bluff rules; no assertion removed.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
The playtest harness now records, per bot bet/raise, the rule that made it (value / river bluff; CBet and semi-bluff reasons reserved) with the audit inputs (hand class, live opponents, bets on street, fold chance, break-even fold rate). Delivered via the new PlaytestSeams.onBet seam over traced decision entry points (decideStyleTraced, decideTagTraced, riverBluffTrace); action-only entry points are their .action, so behaviour is unchanged. App worker, advice, hand record and stored v1.1.0 shape unchanged. Verified: lint, typecheck, npm test (2130 passed), e2e 900 passed, test:slow only the 3 expected TASK-16.7 failures; Mixed 6-max --check-styles unchanged (TAG 18.8/14.4/60.5, Station 59.7/7.1/17.7, Maniac 55.6/53.0/82.3, Rock 8.4/7.0/50.0, 40,280 showdowns, user 1.67 BB/100); seed-42 1,000 hands gave 2,231 records (2,216 value, 15 river bluffs, all TAG). Review: assumptions A-1..A-9 and Q-1 (locked TASK-6.19 seam pin 3 -> 4 keys, auto-accepted). Risks: runner matches trace to action by reference equality (NIT); size 795 lines/9 files vs 640/8 budget. No new follow-ups.
<!-- SECTION:FINAL_SUMMARY:END -->
