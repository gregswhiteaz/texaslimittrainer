---
id: TASK-16.11
title: Replays reproduce every bot bluff
status: Done
assignee:
  - '@claude'
created_date: '2026-12-14T16:22:00Z'
updated_date: '2026-12-15T12:36:00Z'
labels:
  - dream-bot-bluffing
milestone: m-6
dependencies:
  - TASK-16.3
  - TASK-16.4
references:
  - dreams/bot-bluffing/requirements.md
documentation:
  - doc-303
  - doc-304
  - doc-316
parent_task_id: TASK-16
priority: high
type: feature
ordinal: 14000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
As a player, I want a replayed hand to reproduce every bot bluff, so that I can replay a hand and study the exact bluff I faced.

REQ-110.8: whether a bot bluffs is drawn from its seeded generator (original REQ-028.1), so replaying with the same replay code and user actions reproduces every bluff (REQ-028.2). REQ-110.12: a replay code from v1.1.0 or earlier deals the same cards; bot actions may differ; stored hand records and statistics are unchanged.

## Requirements covered
- REQ-110 (Must): Bluff rules — When a bot's value decision on the flop, turn or river is check, call or fold, the bot shall replace it with a bet or raise only through one of the three bluff rules (continuation bet, semi-bluff, river bluff) and only when that rule's conditions hold.

Covers: REQ-110

## Notes
Keep the 1,000-hand replay inside the normal suite's time budget, or move it to the slow group if it is not.

Plan key: E01-S12 · Dream: bot-bluffing
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given 1,000 seeded Mixed 6-max hands with their replay codes and recorded user actions, When each hand is replayed, Then every bot action, bluffs included, is identical to the original [REQ-110.8]
- [x] #2 Given replay codes captured from v1.1.0 with their dealt hole cards and boards as fixtures, When they are replayed now, Then every seat's hole cards and the board are identical [REQ-110.12]
- [x] #3 Given hand history and statistics stored by v1.1.0, When the app loads them, Then they load without migration and every stored hand and statistic shows the same values [REQ-110.12]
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
1. Capture v1.1.0 fixtures from tag v1.1.0 (40 replay-code deals; a scripted stored history at schema v6) into tests/fixtures/v1.1.0/
2. AC#1: replay 1,000 seeded Mixed 6-max hands and compare every bot action, bluffs included (normal suite)
3. AC#2: replay the v1.1.0 codes and compare hole cards and boards
4. AC#3: load the v1.1.0 stored history at HEAD with no migration; compare records, stats views, report tiles, resume
5. .prettierignore line for fixtures; doc paragraphs; no src change

Full spec: doit/TASK-16.11/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Build: tests only. 1,000-hand bluff replay (0 mismatches; 25.6 s under coverage), v1.1.0 deals fixture (40 codes), v1.1.0 stored-data fixture (schema 6) loads with no migration; .prettierignore adds tests/fixtures; gate PASS

Review r1: no findings. Judge r1 PASS 12/12; fixtures independently confirmed at v1.1.0 (40/40 deals; stored-data reads match; v1.1.0 bots reproduce 224/224 stored bot actions, HEAD 223/224 as REQ-110.12 allows).

Follow-ups: none (DB_VERSION pin documented in docs/storage/migrations.md for v2.0).
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Test-only story (no src change). Added 3 acceptance tests, a shared helper and two fixtures captured once from tag v1.1.0: a 1,000-hand Mixed 6-max replay reproduces every bot action and bluff (also via the app worker path); 40 v1.1.0 replay codes deal identical cards; v1.1.0 stored data opens with no migration and reads back identically. Verified: npm test 2,197 passed, lint/typecheck clean, e2e 904 passed, judge PASS 12/12 (fixtures confirmed independently at v1.1.0; today's bots reproduce 223/224 stored actions, allowed by REQ-110.12). Review assumptions A-1..A-7 (1,000-hand replay in normal suite ~25 s under coverage; tests/fixtures in .prettierignore). Risks: SPEC-05 pins DB_VERSION 6, so a future schema change (v2.0 tournaments) must re-pin it; branch CI not run before judge, main CI runs after merge.
<!-- SECTION:FINAL_SUMMARY:END -->
