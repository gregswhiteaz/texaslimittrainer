---
id: TASK-12.6
title: Turn off automatic opening of the Hand Review panel
status: Done
assignee:
  - '@claude'
created_date: '2026-11-17T22:47:00Z'
updated_date: '2026-12-12T21:05:00Z'
labels:
  - dream-limit-holdem-trainer
milestone: m-2
dependencies:
  - TASK-12.3
  - TASK-9.7
references:
  - dreams/limit-holdem-trainer/requirements.md
documentation:
  - doc-1
  - doc-2
  - doc-265
parent_task_id: TASK-12
priority: medium
type: feature
ordinal: 161000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
As a learner, I want to stop the Hand Review panel opening after every hand, so that I can play hands back to back and review only when I choose.

Settings toggle 'Open the hand review panel after every hand', default on. Wires the setting that E09-S07 reads: when off, the panel does not open by itself and the grade summary badge appears instead (badge behaviour is E09-S07). Saved at once and kept across launches. A change made mid-session via the overlay applies from the next hand end.

## Requirements covered
- REQ-050 (Should): Settings options — The Settings screen shall offer default speed, auto-open Hand Review, show opponent styles and four-colour deck, and each change shall take effect immediately and persist across launches.

Covers: REQ-050

Plan key: E12-S05 · Dream: limit-holdem-trainer
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given a fresh install, When the Settings screen is shown, Then 'Open the hand review panel after every hand' is on [REQ-050.2]
- [x] #2 Given the user turned auto-open off in Settings, When a hand in which the user made a decision other than folding preflop ends, Then the Hand Review panel does not open and the grade summary badge is shown [REQ-050.2]
- [x] #3 Given auto-open is off, When the app is closed and relaunched, Then the toggle is still off [REQ-050.2]
- [x] #4 Given auto-open is on and the overlay is opened during a hand, When the user turns it off, closes the overlay and the hand ends, Then the panel does not open for that hand [REQ-050.2, REQ-050.5]
- [x] #5 Given auto-open is off and the user clicks the grade badge just as the next hand's auto-deal renders, When the next hand starts, Then no review from an earlier hand is held (a held review whose hand number differs from the table's is dropped) and the next hand is not stalled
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
1. Play-section checkbox 'Open the hand review panel after every hand' (autoOpenReview already stored)
2. Wire App -> TableScreen -> Table; read at hand end
3. AC#5: scopeToHand/reviewFromBadge keyed on shown hand number
4. Three locked tests amended (D-5); new acceptance + e2e (1280x720 wide font)

Full spec: doit/TASK-12.6/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
AC added from TASK-9.7 follow-up (code review MINOR badge-click-races-auto-deal-render / judge J-1-02, doc-121): when the hand number changes, setReview(r => r && r.hand.handNumber !== table.handNumber ? null : r).

Build: Settings > Play checkbox 'Open the hand review panel after every hand' (default on); off = review opens only from the badge, scoped to that hand. Locked edits D-5 + Q-2 (settings-overlay count 3->4, owner TASK-12.3). Gate PASS (13 files, budget warn).

Step 6a: no follow-up tasks. Suggested happy-dom Table test for the render-time review drop is a minor test-quality gap (line is covered via pure scopeToHand tests, A-3) and no planned story touches that Table code — recorded as below the value bar.

TASK-14.3 (Q-1, autopilot): locked tests unlocked to add cardBack: 'blue' to Settings literals / expected records; no assertion removed.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Added a Settings Play checkbox 'Open the hand review panel after every hand' (default on, saved at once, wired App -> TableScreen -> Table), so a reviewed hand shows the grade badge instead of the panel when off; overlay changes apply from the next hand end. Also fixed the TASK-9.7 badge-click race: Table's hand-number block now drops a held review as well as the badge (pure scopeToHand/reviewFromBadge). Verified: npm test 1937 passed, lint/typecheck clean, Playwright Chromium+WebKit green, CI green, judge PASS 12/12, review clean. Assumptions to review: A-1..A-4 (loading default on, read only at hand end, race proven by pure tests only, reuse .settings-toggle). Locked-test edits: three D-5 edits plus Q-2 re-pin of the overlay input count 3->4 (deviates from SPEC-10's file list). Risk/follow-up: the Table render-time review drop has no direct test (accepted, A-3); one trainer follow-up suggested for a happy-dom Table test.
<!-- SECTION:FINAL_SUMMARY:END -->
