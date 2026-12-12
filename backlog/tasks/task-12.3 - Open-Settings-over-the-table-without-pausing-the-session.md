---
id: TASK-12.3
title: Open Settings over the table without pausing the session
status: Done
assignee:
  - '@claude'
created_date: '2026-11-17T22:46:00Z'
updated_date: '2026-12-12T22:31:00Z'
labels:
  - dream-limit-holdem-trainer
milestone: m-2
dependencies:
  - TASK-12.2
  - TASK-3.10
  - TASK-3.4
  - TASK-4.9
  - TASK-3.18
references:
  - dreams/limit-holdem-trainer/requirements.md
documentation:
  - doc-1
  - doc-2
  - doc-264
parent_task_id: TASK-12
priority: medium
type: feature
ordinal: 138000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
As a learner, I want to open Settings from the Table header as an overlay, so that I can change an option mid-session without leaving or pausing my game.

The Table header (E03-S03) gets a Settings control. It opens the same Settings content as an overlay above the table; the session is neither paused (no Resume entry is created, unlike the header Home control of REQ-004.9) nor ended (no report). While the overlay is open play is frozen: bots do not act, the auto-deal timer (E03-S04) and the session clock (E04-S09) pause; closing the overlay resumes from the same point, so the table returns to exactly the same state. Changes made in the overlay apply from the next screen update (e.g. hiding style labels takes effect as soon as the overlay closes or immediately behind it). The overlay is a modal dialog: focus moves into it and returns to the Settings control on close.

## Requirements covered
- REQ-050 (Should): Settings options — The Settings screen shall offer default speed, auto-open Hand Review, show opponent styles and four-colour deck, and each change shall take effect immediately and persist across launches.
- REQ-057 (Should): Accessibility and usability — Every screen shall meet WCAG 2.1 AA contrast and control-labelling rules, and every grade or status shown in colour shall also be shown as text.

Covers: REQ-050, REQ-057

Plan key: E12-S03 · Dream: limit-holdem-trainer
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given a session during the user's turn on the turn street, When the user chooses Settings in the Table header, Then Settings is shown as an overlay above the table and the table remains rendered behind it [REQ-050.5, REQ-050.7]
- [x] #2 Given the overlay was opened during the user's turn on the turn street, When the user closes it, Then the same hand number, street, board, stacks, pot and seat to act are shown, the user is still to act and no action was taken for the user [REQ-050.7]
- [x] #3 Given the Settings overlay is open over a session, When the stored session is read, Then its status is active (not paused, not ended) and no Session Report exists for it [REQ-050.7]
- [x] #4 Given style labels are shown and the overlay is open mid-hand, When the user turns 'Show opponent styles' off and closes the overlay, Then the table shows no style labels without waiting for the next hand [REQ-050.5]
- [x] #5 Given the overlay is open, When the user presses Tab repeatedly, Then focus stays within the overlay; and When the overlay closes, Then focus returns to the Settings control in the Table header [REQ-050.7, REQ-057.2]
- [x] #6 Given bot Ben is about to act at Realistic speed, When the user opens the Settings overlay and keeps it open for 10 s, Then no bot acts while it is open; When the overlay closes, Then Ben's action follows with the normal pacing from that point [REQ-050.8]
- [x] #7 Given a hand ended with the Hand Review panel closed and 0.5 s of the 1.5 s auto-deal delay elapsed, When the user opens the overlay for 10 s and then closes it, Then no hand is dealt while it is open and the next hand is dealt 1.0 s after closing [REQ-050.8]
- [x] #8 Given the header session clock shows 12:00 of playing time, When the overlay is open for 60 s and then closed, Then the clock still shows 12:00 on closing and the stored elapsed playing time excludes those 60 s [REQ-050.8]
- [x] #9 Given a session at Rapid, When the user changes Default speed to Realistic in the Settings overlay opened from the table, Then the current session stays at Rapid (header and stored session) and the next New game's Game Config shows Realistic [REQ-012.3; from TASK-12.5 AC#4]
- [x] #10 Given the SessionClock with ticking=false (a bot action scheduled) or the Settings overlay open, When time passes, Then no refresh timer runs and the shown time does not advance until ticking resumes; a unit test pins both the stop and the resume
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 axe reports zero serious or critical violations on the table with the Settings overlay open, in Chromium and WebKit [REQ-057.1]
- [x] #2 Every acceptance criterion has at least one automated test (unit, property or Playwright) that passes
- [x] #3 `npm run lint`, `npm run typecheck` and `npm test` pass with zero errors [REQ-059.1, REQ-059.4]
- [x] #4 The golden-spot suite passes 100% (applies from the story that creates the suite, E07-S14, onward) [REQ-039.4]
- [x] #5 Coverage thresholds hold: >= 90% engine/bots/advice/statistics, >= 70% overall [REQ-059.3]
- [x] #6 Engine, bots, advice and statistics code imports no UI or browser-only code [REQ-059.2]
- [x] #7 Stories that touch the engine, bots or advice: a 10,000-hand playtest reports zero invariant violations (applies once the playtest runner exists, E01-S07, onward) [REQ-056.1]
- [x] #8 Stories that add or change a screen: Playwright test of the screen flow in Chromium and WebKit, and axe reports zero serious or critical violations (axe tooling is provisioned in the toolchain story E01-S01) [REQ-057.1]
- [x] #9 No new network requests beyond the app's own files [REQ-058.1]
- [x] #10 Strategy-content stories: text is original and every chart, range or golden spot carries its justification [REQ-061.2]
- [x] #11 CI workflow is green on the story's branch (applies once the CI story E01-S02 is done; E01-S01 instead passes the same checks locally) [REQ-064.2]
- [x] #12 Story documentation is written and published to Backlog.md
- [x] #13 Stories that add a screen or dialog: once the offline service worker exists (E13-S07), the screen works with the network disabled
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Gear Settings control in Table header (settingsOverlay prop)
2. SettingsDialog overlay (h2 Settings, Close, Escape) reusing Settings content
3. useTableSession frozen option: freeze bots, suspend next-hand/SnG waits (frozen-wait.ts), stop clock
4. clockTicking helper + unit test (AC#10)
5. TASK-2.15 locked tests extended (D-6); e2e with paused clock, 1280x720 wide font

Full spec: doit/TASK-12.3/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
AC added from TASK-12.5 Q-3 (overlay path of TASK-12.5 AC#4).

AC added from TASK-4.9 follow-up (doc-263: SessionClock ticking prop has no unit test; REQ-050.8 clock pause will touch the same component)

Builder BLOCKED (SPEC-15): spec D-6 missed tests/ui/play-money.test.ts (fixture lists dialogs). Resolved as a recorded deviation: fixture-only SettingsDialog addition, unlocked with reason (same as TASK-13.3).

Build: Settings overlay over the table (gear control, SettingsDialog), frozen session (bots, waits, clock), D-6 locked test extensions, play-money fixture deviation; gate PASS

Locked test re-pinned by TASK-12.6 (overlay input count 3->4 for the new review toggle); no assertion dropped.

Locked test edit approved under TASK-12.7 Q-1 (Deck colours radios).

Locked test edit approved under TASK-12.8 Q-1 (Bot banter toggle).

Locked test(s) unlocked for TASK-12.4 D-7 (Q-4..Q-8, auto-accepted): Reset all data button/dialog re-pins, no assertion removed.

TASK-14.2 (autopilot): settings-overlay acceptance test unlocked to re-pin the loading-input count 7 -> 11 for the Card back radios.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Added a Settings gear to the Table header opening Settings (Play, Display, Your data, version) as a modal over the table. Session stays live. While open, bots, next-hand and sit-and-go-end waits (remaining time kept) and the session clock are frozen; close resumes. SettingsScreen HTML is unchanged. Verified: npm test 1934 pass, lint/typecheck pass, full Playwright 721 pass, judge r1 PASS 16/16, review 0 blocking. Review Q-1, Q-2 and A-1..A-7. Risks: spec missed tests/ui/play-money.test.ts (fixture-only fix); overlay may scroll a few px at 1280x720; bubble timers keep running behind overlay.
<!-- SECTION:FINAL_SUMMARY:END -->
