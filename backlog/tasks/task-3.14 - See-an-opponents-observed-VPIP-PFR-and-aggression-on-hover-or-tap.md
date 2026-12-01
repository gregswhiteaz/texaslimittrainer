---
id: TASK-3.14
title: See an opponent's observed VPIP, PFR and aggression on hover or tap
status: Done
assignee:
  - '@claude'
created_date: '2026-11-17T22:46:00Z'
updated_date: '2026-11-29T09:54:00Z'
labels:
  - dream-limit-holdem-trainer
milestone: m-2
dependencies:
  - TASK-3.3
  - TASK-3.9
  - TASK-7.12
references:
  - dreams/limit-holdem-trainer/requirements.md
documentation:
  - doc-1
  - doc-2
  - doc-217
parent_task_id: TASK-3
priority: medium
type: feature
ordinal: 102000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
As a learner, I want to see a bot's observed style stats by hovering over or tapping its seat, so that I learn to read opponents from their numbers.

Stats panel per bot seat with VPIP %, PFR % and aggression % observed in the current session and "over N hands", computed with the shared style-stat functions (E07-S08) from this session's hand records (aggression is postflop-only, REQ-045.3). Below 10 observed hands each value shows "—" with the hand count. A replacement bot (E06-S08) starts from zero: stats are keyed by bot id, not seat. The panel closes when the pointer leaves the seat or the user taps elsewhere.

## Requirements covered
- REQ-031 (Should): Opponent stats on hover or tap — When the user hovers over or taps a bot's seat, the Table screen shall show that bot's VPIP, PFR and aggression as observed this session and the number of hands they are based on.

Covers: REQ-031

Plan key: E03-S15 · Dream: limit-holdem-trainer
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given a scripted 20-hand session, When the user hovers over a bot's seat, Then the panel shows VPIP %, PFR % and aggression % equal to the values recomputed from the session's hand records and "over 20 hands" [REQ-031.1]
- [x] #2 Given a bot observed for 9 hands, When the user taps its seat, Then each value shows "—" and the panel shows "over 9 hands" [REQ-031.2]
- [x] #3 Given a bot observed for exactly 10 hands, When the user hovers over its seat, Then each value is shown as a percentage [REQ-031.2]
- [x] #4 Given seat 3's bot busted after 25 hands and was replaced, When the user hovers over seat 3 in the next hand, Then the seat shows the new bot's name and $160 and the panel shows "—" values "over 0 hands" [REQ-031.3]
- [x] #5 Given the stats panel is open from hovering, When the pointer leaves the seat, Then the panel closes [REQ-031.4]
- [x] #6 Given the stats panel is open from tapping, When the user taps elsewhere on the screen, Then the panel closes [REQ-031.4]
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
1. Session record observed entries gain optional postflopAggressive/postflopCalls (0 when absent) so aggression survives resume
2. useTableSession exposes per-bot observed counts as state (keyed by bot id, so replacements start at 0)
3. Seat stats panel on hover (mouse/pen) or tap: VPIP / PFR / Aggression via shared styleStats/formatStat, '—' below 10 hands, 'over N hands'; closes on pointer leave or tap elsewhere
4. Unit + Playwright (hover and hasTouch tap, Chromium/WebKit, axe) incl. replacement-bot and 9/10-hand boundaries

Full spec: doit/TASK-3.14/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
From TASK-6.8 (D-7): bot identity is the never-reused display name (Ava…Ivy, then Jay…Zed, 'Jay 2'…); SessionSeat has no id field — add one only if this story needs more than the name.

Q-1: unlocked TASK-8.6 e2e/observed-resume.spec.ts; noted on owner.

Build: opponent stats panel (hover/tap, keyed by bot id), observed counts as state, session record keeps postflop counts; 1662 unit + 481 e2e pass; gate PASS

Follow-ups: TASK-3.17 new AC (keyboard opens/closes the seat stats panel). Rest not tracked (doc-217).
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Hovering (mouse) or tapping (touch) a bot seat opens a stats panel showing VPIP, PFR, Aggression and "over N hands" from the session's observed counts; "—" below 10 hands; a replacement bot starts at 0. Closes on mouse leave or tap outside. To make aggression survive a resume, the session record now also stores postflopAggressive/postflopCalls per bot (older records load as 0; locked TASK-8.6 e2e helper amended, no assertion loosened). Verified: CI green, judge round 1 PASS 12/12, full e2e 481 passed; review r1 MAJOR (touch test could not fail) fixed in r2. Assumptions to review: Q-1 persisted-format change, Q-2 panel wording, A-1..A-7 in the doc. Risk: panel is pointer-only until TASK-3.17 (keyboard); AC added there.
<!-- SECTION:FINAL_SUMMARY:END -->
