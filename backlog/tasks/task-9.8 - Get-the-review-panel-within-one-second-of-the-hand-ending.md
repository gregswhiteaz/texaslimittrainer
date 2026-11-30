---
id: TASK-9.8
title: Get the review panel within one second of the hand ending
status: Done
assignee:
  - '@claude'
created_date: '2026-11-17T22:46:00Z'
updated_date: '2026-11-30T17:39:00Z'
labels:
  - dream-limit-holdem-trainer
milestone: m-2
dependencies:
  - TASK-9.3
references:
  - dreams/limit-holdem-trainer/requirements.md
documentation:
  - doc-1
  - doc-2
  - doc-247
parent_task_id: TASK-9
priority: medium
type: feature
ordinal: 107000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
As a learner, I want the review panel to appear within a second of each hand ending, so that reviewing never slows my practice down.

REQ-055.2: on the reference machine (Apple-silicon Mac, latest Chrome) the Hand Review panel is shown <= 1.0 s (p95) after the hand ends, measured by an automated timing test over 200 samples.

## Requirements covered
- REQ-055 (Should): Response times — On the reference machine (Apple-silicon Mac, latest Chrome), TLH Trainer shall meet these 95th-percentile response times.

Covers: REQ-055

Plan key: E09-S09 · Dream: limit-holdem-trainer
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given the reference machine and 200 scripted hands with 1 to 8 user decisions at 2, 6 and 10 players, When the timing test runs, Then it reports the p95 time from hand end to visible panel and that p95 is at most 1.0 s [REQ-055.2]
- [x] #2 Given a 10-seat table where grade requests share the advice worker with bot moves, When a hand ends, Then the review panel appears within one second and bot moves during the hand are not delayed by more than 400 ms by queued grade requests (measured, slow group)
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 The review timing test reports p95 over 200 samples in its output [REQ-055.2]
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
1. Pure helpers (tests/support/review-speed.ts) reusing bot-speed p95; every-push unit test proves failure outputs
2. Harness: real Table with auto-open review + logged production worker
3. e2e/review-speed.spec.ts opt-in Chromium: 200 reviewed hands over 2/6/10 (p95 <= 1.0 s); 10-seat contention check (bot waits <= 400 ms)
4. e2e:slow + README bullet

Full spec: doit/TASK-9.8/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
AC added from TASK-9.3 follow-up (doc-117: grade requests queue ahead of bot requests in the shared worker).

Build: opt-in Chromium review-speed test (e2e:slow only). Measured on Apple M4 Pro, Playwright Chromium: review panel p95 29.97 ms over 200 hands (2p 29.73, 6p 30.17, 10p 29.30; limit 1000 ms); 10-seat contention: longest bot wait 6.8 ms over 370 bot requests, 44 behind a grade (limit 400 ms). REVIEW_PANEL_LIMIT_MS=1 run fails. gate PASS

Measurement: Playwright Chromium 159.0.8154.6 (Apple M4 Pro). Decision spread (build run): 1x68 2x35 3x26 4x51 5x16 6x3 7x1 8x0.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Added opt-in Chromium timing tests (npm run e2e:slow) plus every-push unit tests; no src/ change. Review panel p95 29.97 ms over 200 hands (limit 1000 ms) on Apple M4 Pro, Playwright Chromium 159.0.8154.6; judge run 29.50 ms. At 10 seats the longest bot wait behind grades was 6.8 ms (judge 10.6 ms; limit 400 ms), so doc-117's second worker is not needed. Judge round 1 passed 9/9; forced failure with REVIEW_PANEL_LIMIT_MS=1 and a 300 ms grade-delay holdout confirmed the timing is real. Assumptions A-1 to A-12 to review (all reversible). Risks: one machine, Chromium only.
<!-- SECTION:FINAL_SUMMARY:END -->
