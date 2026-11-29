---
id: TASK-4.6
title: Watch deals and chip moves animate without slowing my play
status: Done
assignee:
  - '@claude'
created_date: '2026-11-17T22:46:00Z'
updated_date: '2026-11-29T23:31:00Z'
labels:
  - dream-limit-holdem-trainer
milestone: m-2
dependencies:
  - TASK-4.5
  - TASK-3.13
  - TASK-3.18
references:
  - dreams/limit-holdem-trainer/requirements.md
documentation:
  - doc-1
  - doc-2
  - doc-228
parent_task_id: TASK-4
priority: medium
type: feature
ordinal: 133000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
As a player, I want to see table changes animate within my speed setting's time limit, so that the table feels alive while I still play 200+ hands an hour.

Animated events: dealing cards (hole cards and board), bet chips to the pot at street end, pot to the winner at hand end (state changes from E04-S04). Each animation lasts at most 250 ms at Rapid and at most 600 ms at Realistic (speed from the session, E03-S13/E03-S14). With the operating system's reduce-motion setting on, changes appear without animation. Animations never delay the action bar becoming enabled by more than the animation's own duration. Protects G-5.

## Requirements covered
- REQ-011 (Should): Speed choice — The Game Config screen shall let the user choose Rapid or Realistic speed, defaulting to the speed set in Settings.
- REQ-069 (Should): Speed-aware animation — TLH Trainer shall animate dealing, chips to the pot and the pot to the winner for at most 250 ms per animation at Rapid speed and at most 600 ms at Realistic speed, and shall show no motion when the operating system's reduce-motion setting is on.

Covers: REQ-011, REQ-069

## Notes
Use the Web Animations API or CSS transitions with durations taken from a single speed-to-duration map; read prefers-reduced-motion with matchMedia and react to changes.

Plan key: E04-S05 · Dream: limit-holdem-trainer
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given reduce-motion is off, When cards are dealt, bet chips move to the pot at the end of a street and the pot moves to the winner, Then each of the three events runs an animation [REQ-069.1]
- [x] #2 Given Rapid speed, When each animation of dealing, chips to the pot and pot to the winner is timed in Chromium and WebKit, Then each lasts at most 250 ms [REQ-069.2]
- [x] #3 Given Realistic speed, When each animation of dealing, chips to the pot and pot to the winner is timed in Chromium and WebKit, Then each lasts at most 600 ms [REQ-069.2]
- [x] #4 Given the speed is changed from Rapid to Realistic during a session, When the next deal is animated, Then it uses the Realistic limit of at most 600 ms [REQ-069.2]
- [x] #5 Given the browser emulates prefers-reduced-motion: reduce, When a hand is dealt, a street ends and the hand ends, Then no CSS transition or animation runs and each change is shown in its final state in the next frame [REQ-069.3]
- [x] #6 Given Rapid speed and the user is first to act on the flop, When the flop is dealt, Then the action bar is enabled no more than 250 ms after the flop deal starts; and at Realistic no more than 600 ms after [REQ-069.4]
- [x] #7 Given an animation is running when the user's turn begins, When the bar becomes enabled, Then the delay caused by the animation is at most that animation's measured duration [REQ-069.4]
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 With animations on at Rapid, E03-S13's bot-pacing check still passes: each bot action is displayed within 300 ms of the previous action [REQ-011.1]
- [x] #2 With animations on at Rapid, the Hand Review panel not opening and the user folding every hand, 200 hands complete in under 60 minutes (REQ-024 fit criterion)
- [x] #3 Every acceptance criterion has at least one automated test (unit, property or Playwright) that passes
- [x] #4 `npm run lint`, `npm run typecheck` and `npm test` pass with zero errors [REQ-059.1, REQ-059.4]
- [x] #5 The golden-spot suite passes 100% (applies from the story that creates the suite, E07-S14, onward) [REQ-039.4]
- [x] #6 Coverage thresholds hold: >= 90% engine/bots/advice/statistics, >= 70% overall [REQ-059.3]
- [x] #7 Engine, bots, advice and statistics code imports no UI or browser-only code [REQ-059.2]
- [x] #8 Stories that touch the engine, bots or advice: a 10,000-hand playtest reports zero invariant violations (applies once the playtest runner exists, E01-S07, onward) [REQ-056.1]
- [x] #9 Stories that add or change a screen: Playwright test of the screen flow in Chromium and WebKit, and axe reports zero serious or critical violations (axe tooling is provisioned in the toolchain story E01-S01) [REQ-057.1]
- [x] #10 No new network requests beyond the app's own files [REQ-058.1]
- [x] #11 Strategy-content stories: text is original and every chart, range or golden spot carries its justification [REQ-061.2]
- [x] #12 CI workflow is green on the story's branch (applies once the CI story E01-S02 is done; E01-S01 instead passes the same checks locally) [REQ-064.2]
- [x] #13 Story documentation is written and published to Backlog.md
- [x] #14 Stories that add a screen or dialog: once the offline service worker exists (E13-S07), the screen works with the network disabled
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Pure src/table/motion.ts: MOTION_MS speed map (Rapid 200, Realistic 500), motionPlan comparing previous vs current table (deals, chips-to-pot, pot-to-winner)
2. useTableMotion hook: Web Animations over the final-state DOM (decorative only — bar/bot/next-hand timers untouched), ghost chips for chips-to-pot, sequenced hand-end; reduce-motion via matchMedia (checked per start, listener finishes running animations); nothing animates on mount
3. Unit tests for the plan + e2e table-motion spec (Chromium/WebKit) logging Element.animate durations, speed switch, reduced motion, bar timing

Full spec: doit/TASK-4.6/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Build: motion.ts plan + useTableMotion Web Animations (decorative, reduce-motion aware, sequenced hand end); recorded deviation: SPEC-01 deal count is 6 (seat 3 folded), not 7; full e2e 583 pass; slow 200-rapid-hands test failed once at hand 196 on a random bust (Rebuy dialog), passed on rerun — chance, not animation; gate PASS

Follow-up: TASK-3.30 (slow 200-hand pace test stalls on Rebuy dialog, J-1-01). Judge r1 PASS 9/9.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Added animations for card deals, bet chips flying to the pot, and the pot flying to the winner. Rapid is 200 ms and Realistic 500 ms, and the speed is read per animation. They are decoration only, so the action bar, bot pacing and auto-deal are unchanged. Reduce motion turns them off. Verified: npm test 1716 passed, e2e 583 passed, 0 failed, CI green, judge PASS on 9/9 items. Assumptions to review: Q-1 (timing and feel) and Q-2 (chips to pot, then pot to winner), plus A-1..A-6 in the doc. Follow-up: the locked 200 rapid hands test lacks Rebuy handling (J-1-01, predates this task). Risk: the won pill overlaps the Hand over band for up to about 1 s at Realistic (cosmetic).
<!-- SECTION:FINAL_SUMMARY:END -->
