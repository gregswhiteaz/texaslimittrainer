---
id: TASK-4.5
title: See each player's bet as chips in front of their seat
status: Done
assignee:
  - '@claude'
created_date: '2026-11-17T22:46:00Z'
updated_date: '2026-11-29T20:28:00Z'
labels:
  - dream-limit-holdem-trainer
milestone: m-2
dependencies:
  - TASK-4.4
  - TASK-3.4
  - TASK-3.8
references:
  - dreams/limit-holdem-trainer/requirements.md
documentation:
  - doc-1
  - doc-2
  - doc-227
parent_task_id: TASK-4
priority: medium
type: feature
ordinal: 132000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
As a player, I want to see the chips each player has put in this street in front of their seat, so that I can follow where the money goes on every street.

While a betting round is in progress, each seat with chips put in on the current street shows a chip stack (chip art from E04-S03) with the amount in front of the seat. When the street ends, those stacks move into the pot and the pot amount updates. When the hand ends, the pot moves to each winner's seat with the amount won (split pots: each winner's share; side pots: each pot to its winner, E03-S07). Timing of the movement is E04-S05; this story makes the state changes correct.

## Requirements covered
- REQ-068 (Should): Bet chips in front of players — While a betting round is in progress, the Table screen shall show each player's chips put in on that street as a chip stack with its amount in front of their seat, and shall move those chips into the pot when the street ends and the pot to the winner when the hand ends.

Covers: REQ-068

## Notes
Drive chip positions from engine state after each action so the shown amounts can never drift from the engine.

Plan key: E04-S04 · Dream: limit-holdem-trainer
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given a scripted 6-max $4/$8 hand, When each action is taken, Then the amount shown in front of every seat equals that seat's current-street contribution, and a seat with no chips put in this street shows no chip stack [REQ-068.1]
- [x] #2 Given a new $4/$8 hand after the blinds are posted, When the table is shown, Then the small blind shows a chip stack of $2 and the big blind a chip stack of $4 in front of their seats [REQ-068.1]
- [x] #3 Given preflop ends with three players each having put in $8 and a folded small blind's $2, When the flop is dealt, Then no chip stack remains in front of any seat and the pot shows $26 [REQ-068.2]
- [x] #4 Given every other player folds to Ava's $8 turn bet, When the hand ends, Then Ava's bet joins the pot and the pot moves to Ava's seat showing the amount won and her stack increases by that amount [REQ-068.2, REQ-068.3]
- [x] #5 Given Ben wins a $122 pot at showdown, When the hand ends, Then the pot moves to Ben's seat with "$122" shown there and the pot area is empty [REQ-068.3]
- [x] #6 Given two players split a $60 pot, When the hand ends, Then $30 moves to each winner's seat with "$30" shown at each [REQ-068.3]
- [x] #7 Given a main pot of $60 won by the short stack and a side pot of $80 won by another player, When the hand ends, Then $60 moves to the short stack's seat and $80 to the other winner's seat, each with its amount [REQ-068.3]
- [x] #8 Given chips drawn for each seat's street amount, When they are shown, Then the decision whether the 'This street $X' text line stays is recorded and tested
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 Every acceptance criterion has at least one automated test (unit, property or Playwright) that passes
- [x] #2 `npm run lint`, `npm run typecheck` and `npm test` pass with zero errors [REQ-059.1, REQ-059.4]
- [x] #3 The golden-spot suite passes 100% (applies from the story that creates the suite, E07-S14, onward) [REQ-039.4]
- [x] #4 Coverage thresholds hold: >= 90% engine/bots/advice/statistics, >= 70% overall [REQ-059.3]
- [x] #5 Engine, bots, advice and statistics code imports no UI or browser-only code [REQ-059.2]
- [x] #6 Stories that touch the engine, bots or advice: a 10,000-hand playtest reports zero invariant violations (applies once the playtest runner exists, E01-S07, onward) [REQ-056.1]
- [x] #7 Stories that add or change a screen: Playwright test of the screen flow in Chromium and WebKit, and axe reports zero serious or critical violations (axe tooling is provisioned in the toolchain story E01-S01) [REQ-057.1]
- [x] #8 No new network requests beyond the app's own files [REQ-058.1]
- [x] #9 Strategy-content stories: text is original and every chart, range or golden spot carries its justification [REQ-061.2]
- [x] #10 CI workflow is green on the story's branch (applies once the CI story E01-S02 is done; E01-S01 instead passes the same checks locally) [REQ-064.2]
- [x] #11 Story documentation is written and published to Backlog.md
- [x] #12 Stories that add a screen or dialog: once the offline service worker exists (E13-S07), the screen works with the network disabled
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Pure bet-marker/won-pill model from engine state: each seat's current-street amount (0 = none), won amounts at hand end (excluding returned bets; split and side pots per winner)
2. Bet marker (chips + amount) as a child of each seat li, absolutely positioned just outside the seat edge by slot rule; won pill at the winner seat's top-left at hand end; pot line unchanged
3. Visible 'This street' line removed, kept as screen-reader text (Q-1)
4. Unit + Playwright for AC scenes (blinds, flop gather $26, fold-out, showdown $122, split $30, side pots $60/$80) incl. 6/10-seat no-overlap layout under default/wide/mono fonts; regenerate the 4 table visual baselines (darwin by builder, linux via Visual workflow) — awaiting user review

Full spec: doit/TASK-4.5/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
AC added from TASK-3.3 follow-up (doc-24).

Build: bet markers in front of seats + won pill at hand end, This-street text screen-reader only, 6/10-seat layout under 3 fonts; recorded deviations: user bet 12 px above seat (clears To act badge), won pill beside top/user seats (corner hit header/board/band), sr-only street text forced to 1x1 box; darwin baselines regenerated; full e2e 569 pass; gate PASS

Follow-ups: none above the value bar. Awaiting user review: the four regenerated table baselines (doc-227).
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Bet and won chips now show beside each seat, read from engine state each render; the visible 'This street' line became screen-reader text. Verified: judge round 1 PASS 12/12, full e2e 569 passed, CI + Visual green, live play 15 hands at 6 seats and 10 at 10 seats with no mismatch or overlap. Review: four regenerated table-preflop baselines (chromium/webkit x darwin/linux); autopilot decision Q-1/D-3 (visible street line removed; two locked toBeVisible checks pass only via sr-only text, SPEC-08 adds real chip checks); A-4 (Ava fold-out pill shows $12, uncalled $8 returns to stack); recorded deviations (user bet 12 px above, won pill beside top/user seats, 1x1 sr-only). Follow-up: CSS comment on won-pill placement keyed on betSide (MINOR).
<!-- SECTION:FINAL_SUMMARY:END -->
