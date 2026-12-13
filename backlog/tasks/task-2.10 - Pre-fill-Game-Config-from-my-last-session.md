---
id: TASK-2.10
title: Pre-fill Game Config from my last session
status: Done
assignee:
  - '@claude'
created_date: '2026-11-17T22:46:00Z'
updated_date: '2026-12-13T04:45:00Z'
labels:
  - dream-limit-holdem-trainer
milestone: m-2
dependencies:
  - TASK-2.4
  - TASK-2.8
references:
  - dreams/limit-holdem-trainer/requirements.md
documentation:
  - doc-1
  - doc-2
  - doc-208
parent_task_id: TASK-2
priority: high
type: feature
ordinal: 112000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
As a learner, I want Game Config to show the values of my last started session, so that I can start another session with fewer clicks.

The last configuration is created and updated on each Start game (not on Resume). When Game Config opens, game type, table size, stake, line-up preset and per-seat styles are pre-filled from the most recently started session. Speed is NOT remembered: it is always pre-filled from the Settings default speed (REQ-012.3, E02-S11). On first use (and after Reset all data, E12) the defaults are Cash game, 6 players, $4/$8, Mixed preset, Rapid.

## Requirements covered
- REQ-005 (Must): Choose game type and table size — The Game Config screen shall let the user choose the game type (Cash game or Sit-and-go) and the number of players from 2 to 10 including the user.
- REQ-012 (Could): Remember last configuration — When the Game Config screen opens, TLH Trainer shall pre-fill every field with the values used for the most recently started session.

Covers: REQ-005, REQ-012

Plan key: E02-S10 · Dream: limit-holdem-trainer
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given the last started session was Cash, 9 players, $10/$20, Tough with seat 2 changed to Rock, When Game Config opens, Then exactly those values are pre-filled [REQ-012.1]
- [x] #2 Given a fresh install, When Game Config opens, Then it shows Cash game, 6 players, $4/$8, the Mixed preset with its seat styles and Rapid [REQ-012.2]
- [x] #3 Given the user started session A and later resumed an older paused session B, When Game Config opens, Then it shows session A's values [REQ-012.1]
- [x] #4 Given the user changed fields on Game Config and chose Cancel, When Game Config opens again, Then it shows the last started session's values [REQ-012.1]
- [x] #5 Given a stored last configuration fixture whose game type is Sit-and-go, When Game Config opens, Then Sit-and-go is selected as the game type [REQ-012.1, REQ-005.1]
- [x] #6 Given a stored config whose stake is not one of the six CASH_STAKES, When Game Config opens, Then the stake falls back to $4/$8 and no unlisted stake reaches the table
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
1. Pure helpers in src/table/last-config.ts (lastConfigOf, parseLastConfig, configPrefill) with stake fallback to $4/$8
2. Persist one 'lastConfig' record in the IndexedDB meta store on each Start game that opens a Table (not Resume/Cancel)
3. App reads it at launch; Game Config pre-fills game type, players, stake, preset, per-seat styles; speed stays Rapid
4. Unit/renderToString tests + Playwright for Resume/Cancel/fresh-install flows; update locked players-choice line 152 (Q-2)

Full spec: doit/TASK-2.10/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
AC added from TASK-2.3 follow-up (validate stored stake against CASH_STAKES)

Q-2: unlocked TASK-2.2's e2e/players-choice.spec.ts for line 152 (auto-accepted recommended).

Build: last-config record in meta store ('lastConfig'), src/table/last-config.ts helpers, Game Config pre-fill via App startTable; 1604 unit + 431 e2e pass; gate PASS

Follow-ups: none above the value bar (see doc-208 'Not tracked').

Locked test tests/ui/game-config-prefill.acceptance.test.tsx and e2e/last-config.spec.ts amended by TASK-2.11 Q-2 (Game Config Speed is now a Rapid/Realistic radio group; expected values updated, no checks dropped); unlocked under TASK-2.10 with reason logged.

Locked test unlocked by TASK-13.6 Q-4 (DB_VERSION 5 -> 6 re-pin only; every check kept).

Locked test(s) amended by TASK-2.25 Q-2 (bot-row labels by clockwise position); no assertion dropped.

Locked e2e/last-config.spec.ts unlocked for TASK-13.8 Q-5 (D-7): skip appVersion meta record; no assertion removed.

TASK-1.62 (autopilot): e2e/last-config.spec.ts unlocked to add a flush before seeding (race fix); exact error count 1 kept.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Game Config now opens pre-filled from the last started session (game type, size, cash stake, preset, per-row bot styles), saved in the existing meta store under 'lastConfig' on each new Table open (not Resume/Cancel). Fresh install shows Cash/6/$4-$8/Mixed/Rapid; invalid stake falls back to $4/$8; bad records fall back to defaults. Verified: npm test 1604 pass, e2e 431 pass (Chromium+WebKit), judge PASS, 14/14 SPEC items. Review MAJOR (sparse styles bypass) fixed. Assumptions A-1..A-8 to review (Q-1, Q-2 auto-accepted; players-choice.spec.ts line 152 amended). Risks: 2 MINOR + 1 NIT notes, no follow-up tasks.
<!-- SECTION:FINAL_SUMMARY:END -->
