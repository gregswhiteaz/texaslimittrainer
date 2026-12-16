---
id: TASK-13.11
title: Prove every screen passes automated accessibility checks
status: Done
assignee:
  - '@claude'
created_date: '2026-11-17T22:46:00Z'
updated_date: '2026-12-16T06:58:00Z'
labels:
  - dream-limit-holdem-trainer
milestone: m-2
dependencies:
  - TASK-2.12
  - TASK-2.6
  - TASK-2.4
  - TASK-2.16
  - TASK-2.17
  - TASK-3.11
  - TASK-10.2
  - TASK-8.1
  - TASK-9.1
  - TASK-10.1
  - TASK-13.1
  - TASK-13.3
  - TASK-13.7
  - TASK-13.8
references:
  - dreams/limit-holdem-trainer/requirements.md
documentation:
  - doc-1
  - doc-2
  - doc-279
parent_task_id: TASK-13
priority: medium
type: feature
ordinal: 130000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
As a learner, I want every screen to pass automated accessibility checks, so that I can read and operate the trainer comfortably during long sessions.

A Playwright + axe suite in `npm run e2e` (so CI fails on any violation) runs in Chromium and WebKit over the screens and states built in earlier waves and in this epic, enumerated in AC1-AC3. Statistics (E11-S01), Settings (E12-S01), the Settings overlay (E12-S03), the reset dialog (E12-S08), the storage warning (E12-S09) and sit-and-go screens (E05) are in the same wave: each owning story carries its own axe check (global DoD and story DoD), and once they exist the suite's route list picks them up. The same sweep extends the no-real-money check of E02 to the screens and dialogs it visits.

## Requirements covered
- REQ-057 (Should): Accessibility and usability — Every screen shall meet WCAG 2.1 AA contrast and control-labelling rules, and every grade or status shown in colour shall also be shown as text.
- REQ-061 (Should): Legal and content — TLH Trainer shall use play money only and shall contain only strategy text and data written for this project.

Covers: REQ-057, REQ-061

## Notes
Add each same-wave screen (Statistics, Settings, sit-and-go) to the suite's route list when it lands; their pass/fail is owned by their stories.

Plan key: E13-S12 · Dream: limit-holdem-trainer
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given Splash (loading and load error), Home (first use, with last-session snapshot, with Resume session, with update notice) and Game Config (Cash game and Sit-and-go selected), When axe runs in Chromium and WebKit, Then it reports zero serious or critical violations [REQ-057.1]
- [x] #2 Given the Table on the user's turn, with the hint card open, with the Hand Review panel open, with the rebuy dialog after busting, with the Leave-mid-hand dialog and with the last-hand-not-saved message, When axe runs in Chromium and WebKit, Then it reports zero serious or critical violations [REQ-057.1]
- [x] #3 Given the Session Report, the unexpected-error screen and the migration-error screen, When axe runs in Chromium and WebKit, Then it reports zero serious or critical violations [REQ-057.1]
- [x] #4 Given a screen with a deliberately unlabelled button in a test build, When the accessibility suite runs, Then it fails naming the screen and the rule [REQ-057.1]
- [x] #5 Given the accessibility suite is part of `npm run e2e`, When CI runs on a push, Then a serious or critical violation fails the workflow [REQ-057.1]
- [x] #6 Given every screen and dialog listed in AC1-AC3, When its text and controls are inspected, Then none offers a deposit, payment, purchase, cash-out, wager of real money or real-money conversion [REQ-061.1]
- [x] #7 Given the all-screens accessibility run, When it scans the Table screen, Then it includes the state with the Hand Review panel open and the state after Close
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
1. e2e/support/a11y-sweep.ts: checkState (axe + play-money) with state-named failures; sweptScreenIds
2. e2e/a11y-sweep.spec.ts on 4173: 24 states across both browsers, every SCREEN_LIST id swept; unlabelled-button and Deposit fixtures prove the gate fails
3. tests/ci/a11y-sweep.acceptance.test.ts: sweep runs every push, not opt-in
4. docs/ui/accessibility.md

Full spec: doit/TASK-13.11/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
AC added from TASK-9.1 follow-up (doc-26).

Deploy dependency on TASK-1.18 removed by user decision (2026-12-01): the app will not be published to GitHub Pages. 'Deployed' / 'deployed base path' / 'served over HTTPS' in this story means the production build served locally (e.g. vite preview) at base path '/' on localhost, which browsers treat as a secure context for service workers and install. (Unblocked transitively via TASK-13.4.)

Build: e2e/a11y-sweep.spec.ts (24 states, every SCREEN_LIST id, both browsers, every push ~13 s; fixtures prove the gate fails); 0 serious/critical violations; no src change; gate PASS

Locked e2e/a11y-sweep.spec.ts unlocked for TASK-13.16 (user decision, version 1.0.0): update-notice text re-pinned 0.0.0 -> 1.0.0; no assertion removed.

Release v1.1.0 (user request 2026-12-12): a11y sweep update-notice text re-pinned to 1.1.0.

e2e/a11y-sweep.spec.ts unlocked by TASK-18.1 Q-2 (autopilot): one added sweep state for the bluff label; no assertion removed or loosened.

TASK-18.2 Q-3: one additive a11y-sweep test 'Hand Review with an air bluff label' (scene review-air-bluff); no existing check changed.

Locked e2e/a11y-sweep.spec.ts unlocked by TASK-18.3 Q-3 (autopilot, auto-accepted recommended; not a user decision): additive test 'Hand Review with a bluff-catching tip' and axe registration of table:review-bluff-check.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Added an accessibility sweep (e2e/a11y-sweep.spec.ts, support/a11y-sweep.ts, CI tooling test, docs/ui/accessibility.md). It checks 24 states in Chromium and WebKit with axe plus a play-money check on every push (about 13 s) and covers every SCREEN_LIST id. Measured first: 0 serious/critical violations on all 24 states, so no src/ change. Verified: judge PASS on 10/10 items, including mutations (removed label, real-money text and a fake screen id all fail naming state and rule). e2e 834 passed, lint, typecheck and unit tests clean, CI green. Assumptions to review: A-1..A-6 (D-1: sweep runs on 4173 because the CSP build blocks blob workers). Risks: 2 gate failures from machine load, not code. Follow-ups: only 2 optional NITs (sit-and-go state marker; 'copied' comment should say 'adapted').
<!-- SECTION:FINAL_SUMMARY:END -->
