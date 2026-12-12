---
id: TASK-12.2
title: Hide opponent style labels at the table
status: Done
assignee:
  - '@claude'
created_date: '2026-11-17T22:46:00Z'
updated_date: '2026-12-12T22:43:00Z'
labels:
  - dream-limit-holdem-trainer
milestone: m-1
dependencies:
  - TASK-12.1
  - TASK-3.3
references:
  - dreams/limit-holdem-trainer/requirements.md
documentation:
  - doc-1
  - doc-2
  - doc-142
parent_task_id: TASK-12
priority: high
type: feature
ordinal: 99000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
As a learner, I want to turn off the opponent style labels at the table, so that I can practise reading opponents from their play instead of their label.

Settings toggle 'Show opponent styles at the table', default on. When off, the style label (e.g. 'Calling station') is not shown on any bot seat at the table (seat fields from E03-S03); names, stacks and everything else stay. The value is saved to the settings store at once and kept across launches. A change made mid-session (via the Settings overlay, E12-S03) applies from the next screen update. Style labels outside the table (Game Config line-up, Session Report, Statistics) are not affected by this toggle.

## Requirements covered
- REQ-021 (Must): Table display — The Table screen shall show, for every seat, the player name, style label (unless hidden in Settings), stack, chips put in on the current street, last action and whether the player still holds cards, together with the board, the pot total, the dealer button and which player is to act.
- REQ-050 (Should): Settings options — The Settings screen shall offer default speed, auto-open Hand Review, show opponent styles and four-colour deck, and each change shall take effect immediately and persist across launches.

Covers: REQ-021, REQ-050

## Notes
If the opponent-stats hover panel (E03-S15) shows a style label, it follows this toggle too.

Plan key: E12-S02 · Dream: limit-holdem-trainer
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given a fresh install, When the Settings screen is shown, Then 'Show opponent styles at the table' is on [REQ-050.3]
- [x] #2 Given 'Show opponent styles' is off and a 6-max table with bots Ben (Calling station) and Ava (TAG), When the table is shown, Then no seat shows a style label and Ben's seat still shows his name and stack [REQ-021.2, REQ-050.3]
- [x] #3 Given 'Show opponent styles' is on, When the table is shown, Then every bot seat shows its style label [REQ-050.3]
- [x] #4 Given the user turned 'Show opponent styles' off, When the app is closed, relaunched and a table is opened, Then the toggle is still off and no style labels are shown [REQ-050.3, REQ-021.2]
- [x] #5 Given 'Show opponent styles' is off, When the table renders, Then each seat's data-part="style" label and its ' · ' separator are absent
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
1. writeSettings(settings): validated whole-record write, durability strict
2. App reads settings once at launch (defaults until loaded; invalid record falls back to defaults) and holds them in state; one changeSettings handler saves each change
3. Settings Display section gets the 'Show opponent styles at the table' checkbox (44x44 input), disabled until settings load
4. Table hides bot style labels and their separators when off; applies on next table open / resume
5. Re-pin locked e2e/settings.spec.ts control list (44x44 check unchanged); new unit, storage and e2e tests

Full spec: doit/TASK-12.2/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
AC added from TASK-3.3 follow-up (doc-24).

Build: writeSettings (validated whole-record write); App reads settings at launch and saves each change; Display checkbox 'Show opponent styles at the table' (44x44 input); Table hides bot style labels when off. Locked e2e/settings.spec.ts re-pinned (control list; Tab order from the heading, Block 1). Full e2e 338 pass + settings fixed; gate PASS.

Judge r1 PASS 12/12, no findings: production preview Chromium/WebKit — toggle by keyboard and mouse persists across reload; labels and separators hidden for every bot; applies on Resume; invalid records fall back to defaults and are repaired; other non-default fields preserved; checkbox disabled while the read is held back; full e2e 340 pass. CI 45656465611 green.

Follow-ups: TASK-12.5 AC (component-level onChange test); TASK-12.9 note (surface failed settings saves).

Locked test unlocked for TASK-13.2 Q-1 (DB v5 meta store); version/store names re-pinned.

TASK-12.5 Q-4: locked Settings test(s) re-pinned for the Default speed radios (no assertion dropped).

Locked test unlocked by TASK-13.6 Q-4 (DB_VERSION 5 -> 6 re-pin only; every check kept).

Locked test amended by TASK-12.6 Q-1 (D-5) for the new review-panel toggle; no assertion dropped.

Locked test edit approved under TASK-12.8 Q-1 (Bot banter toggle).

Locked test(s) unlocked for TASK-12.4 D-7 (Q-4..Q-8, auto-accepted): Reset all data button/dialog re-pins, no assertion removed.

TASK-14.3 (Q-1, autopilot): locked tests unlocked to add cardBack: 'blue' to Settings literals / expected records; no assertion removed.

TASK-14.2 (autopilot): e2e/settings.spec.ts unlocked to add the Card back radios to the pinned control list and Tab order.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Added a native 'Show opponent styles at the table' checkbox to Settings (on by default). Off hides every bot's style label and separator at the table, keeping name and stack. The choice is saved at once with the new writeSettings (first settings write API, reused by TASK-12.5 and TASK-2.11) and read back at launch. Verified: npm test 1402 passed, e2e 340 passed on Chromium and WebKit, CI green, judge PASS 12/12; review r1 MAJOR (disabled-until-loaded guard untested) fixed in r2. Review: A-1 to A-8, Q-2 (checkbox input itself 44x44) and the locked settings.spec.ts Tab-order edit. Risks: failed saves are only logged; no test observes onChange calling withOpponentStyles; scope 619 vs 600 lines.
<!-- SECTION:FINAL_SUMMARY:END -->
