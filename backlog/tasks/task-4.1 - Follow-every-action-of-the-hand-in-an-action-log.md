---
id: TASK-4.1
title: Follow every action of the hand in an action log
status: Done
assignee:
  - '@claude'
created_date: '2026-11-17T22:46:00Z'
updated_date: '2026-11-29T17:54:00Z'
labels:
  - dream-limit-holdem-trainer
milestone: m-2
dependencies:
  - TASK-3.3
references:
  - dreams/limit-holdem-trainer/requirements.md
documentation:
  - doc-1
  - doc-2
  - doc-224
parent_task_id: TASK-4
priority: medium
type: feature
ordinal: 103000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
As a player, I want to read every action of the current hand in order in an action log, so that I can follow who bet what even when bots act at Rapid speed.

Action log panel on the Table screen (storyboard Table, right-hand panel). Lists every action of the current hand in order: each entry names the player, the action and the amount (e.g. "Ben bets $4", "Ava posts small blind $2", "You raise to $8"; folds and checks have no amount). Street changes appear as their own entries with the new board cards and the pot (e.g. "Flop: K♠ 9♦ 4♣ (pot $26)", likewise Turn and River). The log is cleared when a new hand starts. Entries are built from the same engine events that drive the table (E03-S03), so they show only public information. Collapse/expand and its persistence are E04-S02.

## Requirements covered
- REQ-023 (Should): Action log — The Table screen shall show an action log listing every action of the current hand in order, which the user can collapse and expand.

Covers: REQ-023

## Notes
Keep entry formatting in a pure function over engine events so it can be unit tested headlessly. Money formatting follows E03-S16 ($1,240); in a sit-and-go (E05) amounts are chip numbers without $, like the action bar. No-leak note (not a REQ-023 check): entries are built only from public engine events, so folded or mucked hole cards (REQ-019.5, owned by E01-S15) never appear in the log; keep a regression test for this in the formatter's unit tests.

Plan key: E04-S01 · Dream: limit-holdem-trainer
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given the scripted 6-max $4/$8 hand #133 of the Table storyboard up to Ben's flop bet, When the action log is read, Then its entries in order are "Ava posts small blind $2", "Ben posts big blind $4", "Cal folds", "Dee folds", "You raise to $8", "Eli calls $8", "Ava folds", "Ben calls $4", "Flop: K♠ 9♦ 4♣ (pot $26)", "Ben bets $4" [REQ-023.1, REQ-023.2]
- [x] #2 Given a scripted hand containing a check, a bet, a call, a raise, a fold and a call all-in, When each action is taken, Then a log entry naming that player and that action is appended, and every bet, call, raise and all-in entry shows its exact dollar amount [REQ-023.1]
- [x] #3 Given a scripted hand that reaches the river, When the flop, turn and river are dealt, Then the log shows a Flop entry with the 3 flop cards, a Turn entry with the turn card and a River entry with the river card, each with the pot total at that moment, placed between the last action of the previous street and the first action of the new street [REQ-023.2]
- [x] #4 Given 1,000 seeded table hands at Rapid speed, When each hand ends, Then the log entries equal the engine's action history for that hand in order and amount, with one street entry per dealt street [REQ-023.1, REQ-023.2]
- [x] #5 Given the log holds the entries of hand 133, When hand 134 starts, Then the log holds no entry from hand 133 and its first entries are hand 134's blind posts [REQ-023.3]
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
1. Pure src/table/action-log.ts: public hand history -> log lines (posts/folds/checks/calls/bets/raises to, ' all-in' suffix, street entries with cards and pot), money via amountText; never receives hole cards
2. ActionLog panel (section 'Action log' + ol, scrolls to newest, focusable only when overflowing) in the right column; replaced by the Hand Review panel while it is open
3. Log clears on new hand
4. Unit tests (hand 133 wording, all action kinds, streets, no-leak regression), 1,000-hand seeded equality acceptance test (~2 s, normal suite), e2e in Chromium/WebKit with axe; copy-list entries added

Full spec: doit/TASK-4.1/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Build: action-log.ts formatter over public history, ActionLog panel in the right column (review replaces it while open), 1,000-hand equality test; 7 mutation checks fail as expected; 1687 unit + 531 e2e pass; gate PASS

CI red (run 46287588906): no-leak unit test re-ran 1,000 hands under coverage and timed out (43.6 s); fix brief written (move full sweep into the acceptance loop, small sample in unit test).

Judge r1 FAIL only on SPEC-11 (CI red, the no-leak unit test timeout). doit.py verdict counted 3 failures for one round because it was run 3 times (verdict is not idempotent); reset item_failures SPEC-11 to 1 — genuine send-back count is 1.

Follow-ups: none in this project. doit.py verdict non-idempotency is a doit-skill tooling issue (outside this repo) — reported to the user, not a backlog task. doc-224.

Locked test tests/ui/action-log.acceptance.test.tsx amended by TASK-4.3 D-3 (action-log Collapse/Expand toggle counted / allowed; exact counts kept, no checks dropped); unlocked under TASK-4.1 with reason logged — relock after TASK-4.3 merges.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Added an Action log panel to the Table (right column, replaced by Hand Review while it is open). It lists every action in order, with a flop/turn/river entry showing the new cards and the pot. Built from a pure formatter over public hand history, so hole cards cannot reach it. Verified: 11/11 SPEC items, lint, typecheck, npm test, e2e, CI green; 1,000-hand scan shows only board cards; 108 live-play runs matched the table. Round 1 failed only because the 1,000-hand unit test timed out in CI under coverage, so the full scan moved to the acceptance loop. Review: Q-1 (log replaced by review panel) and Q-2 (' all-in' suffix) were auto-accepted, plus A-1..A-8 in the story doc. Risks: SPEC-07's locked Verification line names only the unit test; the full scan is in tests/table/action-log.acceptance.test.ts. Follow-up: doit.py verdict is not idempotent.
<!-- SECTION:FINAL_SUMMARY:END -->
