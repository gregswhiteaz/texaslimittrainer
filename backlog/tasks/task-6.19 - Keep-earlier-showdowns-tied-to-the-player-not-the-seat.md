---
id: TASK-6.19
title: Keep earlier showdowns tied to the player, not the seat
status: Done
assignee:
  - '@claude'
created_date: '2026-11-18T07:03:00Z'
updated_date: '2026-12-15T00:10:00Z'
labels:
  - dream-limit-holdem-trainer
  - follow-up
milestone: m-1
dependencies:
  - TASK-1.5
references:
  - doc-13
documentation:
  - doc-148
parent_task_id: TASK-6
priority: medium
type: feature
ordinal: 172000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Follow-up from TASK-1.5. earlierShowdowns is keyed by seat number. When a busted cash bot is replaced (REQ-007.5) or seats change in a sit-and-go, a new occupant would inherit the previous player's shown hands, so bots could profile the wrong player. The list is also shared by reference across views.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given a bot at seat 4 is replaced, When later views are built, Then no earlier showdown of the previous seat-4 player is attributed to the new bot
- [x] #2 Given the session appends an earlier showdown, When any seat policy receives it, Then the entry is frozen and cannot be changed by a policy
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Pure helpers rememberShowdown (frozen, capped) and forgetSeats in src/engine/player-view.ts
2. Playtest runner adds each finished hand's showdown, then forgets seats in replaced, so a seat's history covers only its current player
3. Re-pin the locked style-bots test's expected list (Q-1); new acceptance test at 3 seats with replacements; playtest output unchanged

Full spec: doit/TASK-6.19/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
From TASK-6.9: the playtest runner now passes earlier showdowns (runner.ts, last 1,000, keyed by seat). Its seat-vs-player attribution and freezing are this task's ACs #1–#2 — cover the runner too.

Build: rememberShowdown (frozen, capped) and forgetSeats; runner forgets replaced seats after each hand; locked style-bots expected list re-pinned (Q-1); playtest output byte-identical to base on 4 runs incl. Mixed with replacements; new tests fail without forgetSeats. gate PASS.

Judge r1 PASS 6/6: 9 playtest CLI runs (Mixed/Tough/Soft, 3/6/9 seats, cash and sit-and-go, up to 45 replacements) byte-identical to main; holdout over ~13k hands and 700+ replacements matched an independent model, 0 shown hands from a previous player, lists capped at 1000 and deep-frozen. New tests fail on main. CI 45704655073 green.

Follow-ups: none new (TASK-6.23 AC added at spec time).

tests/playtest/style-bots.acceptance.test.ts unlocked by TASK-16.2 Q-1 (autopilot): seam key list gains onBet, expected count 3 -> 4; no assertion removed or loosened.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Earlier showdowns are now tied to the player, not the seat. In a cash line-up playtest, runPlaytest forgets a replaced seat's shown hands when the bot is replaced, and the list, entries and hands it hands to policies are deep-frozen (new rememberShowdown/forgetSeats in src/engine/player-view.ts). Verified: lint, typecheck and npm test pass (1416 tests), judge round 1 PASS 6/6, and playtest output is byte-identical to main in 9 configurations. Review: Q-1 (locked TASK-6.9 style-bots expected list re-pinned), D-1 (seat keys kept, no persisted-format change), assumptions A-1..A-5. Follow-up: app bots get no earlier showdowns yet; TASK-6.23 has an AC to apply forgetSeats. Known: one NIT on a unit-test fixture and a duplicate relock_pending entry in TASK-6.9 state.
<!-- SECTION:FINAL_SUMMARY:END -->
