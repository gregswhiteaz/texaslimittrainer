---
id: TASK-3.17
title: Operate every table control with native buttons and large targets
status: Done
assignee:
  - '@claude'
created_date: '2026-11-17T22:46:00Z'
updated_date: '2026-11-29T13:08:00Z'
labels:
  - dream-limit-holdem-trainer
milestone: m-2
dependencies:
  - TASK-3.11
  - TASK-3.15
  - TASK-3.14
  - TASK-3.2
  - TASK-3.3
references:
  - dreams/limit-holdem-trainer/requirements.md
documentation:
  - doc-1
  - doc-2
  - doc-220
parent_task_id: TASK-3
priority: medium
type: feature
ordinal: 125000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
As a learner, I want every control on the Table screen to be a native, focusable control at least 44 x 44 px, so that I can play long sessions without misclicks and use the keyboard focus if I want.

Applies to all Table screen controls: action buttons, Leave table, speed control, seat stats targets, dialog buttons. Controls are native buttons, links or form fields reachable with Tab and activated with Enter or Space while focused (this is not a shortcut: REQ-022.3 still forbids single-key shortcuts when nothing is focused). Interactive targets are at least 44 x 44 CSS px. Action buttons' 44 x 44 px size is verified in E03-S02 and not re-measured here.

## Requirements covered
- REQ-057 (Should): Accessibility and usability — Every screen shall meet WCAG 2.1 AA contrast and control-labelling rules, and every grade or status shown in colour shall also be shown as text.

Covers: REQ-057

Plan key: E03-S17 · Dream: limit-holdem-trainer
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given the Table screen during the user's turn, When the user presses Tab repeatedly, Then focus reaches every action button, Leave table, the speed control and every bot seat's stats target, and each is a native button, link or form field [REQ-057.2]
- [x] #2 Given the Call button has keyboard focus, When the user presses Enter, Then the user calls [REQ-057.2]
- [x] #3 Given the Fold button has keyboard focus, When the user presses Space, Then the user folds [REQ-057.2]
- [x] #4 Given the bust dialog is open, When the user tabs to Rebuy and presses Enter, Then the rebuy happens [REQ-057.2]
- [x] #5 Given the Table screen and the bust dialog at 1280 x 720, When Leave table, the speed control, every seat stats target and the dialog buttons are measured, Then each is at least 44 x 44 CSS px [REQ-057.4]
- [x] #6 Given a bot seat's stats target has keyboard focus, When the user presses Enter or Space, Then the stats panel (VPIP, PFR, Aggression, over N hands) opens and Escape or moving focus away closes it [REQ-031, REQ-057.2]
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
1. Native transparent <button class=seat-stats-target aria-expanded> over each bot seat, named '<Name>'s stats'; seat geometry unchanged
2. Enter/Space toggle and pin the panel via the existing click toggle; Escape on the button closes it; focus leaving closes it; mouse press doesn't move focus
3. Playwright: Tab reaches every action button, Leave table, Speed and each stats target; Enter calls, Space folds, bust-dialog Rebuy via Tab+Enter; 44x44 px measurements at 1280x720
4. Update 3 locked + 1 unlocked button-count tests (Q-3)

Full spec: doit/TASK-3.17/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
AC (keyboard opens/closes seat stats panel) added from TASK-3.14 follow-up.

Q-3: unlocked 3 locked files (4 locks incl. TASK-3.15 co-owner); noted on owners.

Build: native seat-stats-target button per bot seat (Enter/Space toggle, Escape/blur close), keyboard + 44 px e2e; recorded deviations: overlay inset -1px to match seat outer box; SPEC-04 plays the next hand to its result before checking rebuys (saved after a hand); full e2e 511 pass; gate PASS

Follow-ups: none above the value bar (doc-220). Note: tests/ui/table.acceptance.test.tsx is locked under both TASK-3.1 and TASK-3.15, hence TASK-3.15 in the summary.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Every Table control (action bar, Rebuy, Home, Hint, speed, dialogs) is now keyboard operable with native buttons and at least 44x44 targets. Each bot seat gets a native overlay stats button named "<Name>'s stats" (Enter/Space toggle and pin, Escape or focus-out closes). Verified: branch CI green on f6fc69a6, full e2e 511 passed, judge round 1 PASS 8/8, keyboard-only play checked in the built preview. Review: Q-1 button name, Q-2 keyboard behaviour, Q-3 three locked button-count test edits (TASK-3.1, TASK-3.15 and TASK-2.14 suites). Deviations: overlay inset -1px; SPEC-04 plays the next hand before checking rebuys. Risks: overlay is 2px smaller on a to-act bot seat (focus ring only). No follow-ups.
<!-- SECTION:FINAL_SUMMARY:END -->
