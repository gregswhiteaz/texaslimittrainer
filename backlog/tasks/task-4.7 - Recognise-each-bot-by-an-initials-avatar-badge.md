---
id: TASK-4.7
title: Recognise each bot by an initials avatar badge
status: Done
assignee:
  - '@claude'
created_date: '2026-11-17T22:46:00Z'
updated_date: '2026-12-01T08:42:00Z'
labels:
  - dream-limit-holdem-trainer
milestone: m-2
dependencies:
  - TASK-3.3
  - TASK-6.8
references:
  - dreams/limit-holdem-trainer/requirements.md
documentation:
  - doc-1
  - doc-2
  - doc-261
parent_task_id: TASK-4
priority: low
type: feature
ordinal: 135000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
As a player, I want to see an avatar badge with each bot's initials on a seat colour, so that I can tell the bots apart at a glance.

Each bot seat shows an avatar badge drawn in code: the first two letters of the bot's display name (unique names from E06-S06) on a colour assigned to its seat. Badge text must meet 4.5:1 contrast against the badge colour. When a busted bot is replaced (E06-S08, REQ-007.5), the seat's badge shows the new bot's initials.

## Requirements covered
- REQ-070 (Could): Bot avatars — Each bot seat shall show an avatar badge drawn in code containing the bot's initials on a colour assigned to its seat.

Covers: REQ-070

## Notes
Seat colour palette should come from theme tokens; keep it seat-indexed so a replacement bot keeps the seat colour.

Plan key: E04-S06 · Dream: limit-holdem-trainer
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given a 6-max table with bots named Ava, Ben, Cal, Dee and Eli, When the table is shown, Then their badges read "Av", "Be", "Ca", "De" and "El" [REQ-070.1]
- [x] #2 Given every name in the bot name list, When its badge is rendered, Then the badge text equals the first two letters of the name [REQ-070.1]
- [x] #3 Given tables of 2 to 10 seats, When each seat's badge colour and text colour are checked, Then the contrast ratio is at least 4.5:1 for every seat and axe reports no colour-contrast violation [REQ-070.2]
- [x] #4 Given seat 3's bot Cal busts and is replaced by a new bot named Gus, When the next hand is dealt, Then seat 3's badge reads "Gu" [REQ-070.3]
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
1. Seat palette (10 colours) in theme.ts; initials helper
2. Avatar pill before each bot name (hidden from screen readers; none for user/empty seats)
3. table-copy avatar entry; harness scenes players-2..10
4. Tests: contrast, axe, layout at 1280x720 wide font, replacement keeps seat colour
5. Regenerate 4 TASK-4.4 table baselines (2 macOS local, 2 Linux via Visual workflow)

Full spec: doit/TASK-4.7/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
From TASK-6.8 (D-7): bot identity is the never-reused display name (Ava…Ivy, then Jay…Zed, 'Jay 2'…); SessionSeat has no id field — add one only if this story needs more than the name.

Build: initials avatar badges with 10-colour seat palette; macOS baselines regenerated, Linux pending Visual workflow; gate PASS
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Each bot seat now shows an aria-hidden initials badge (first two letters of the name) on a seat-indexed colour; replacements keep the seat colour. Verified: npm test 1919 passed, 110 e2e passed, judge r1 PASS 11/11, review 0 blocking. Review: Q-1 (AC#4 'Gus' tested as Jay -> 'Ja'), Q-2 pill layout, Q-3 palette, A-1..A-8; 4 regenerated table-preflop baselines await your review (only name rows changed). Risk: none known; one NIT on PLAYER_SCENES duplication.
<!-- SECTION:FINAL_SUMMARY:END -->
