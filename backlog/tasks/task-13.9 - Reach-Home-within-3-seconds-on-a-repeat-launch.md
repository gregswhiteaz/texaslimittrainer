---
id: TASK-13.9
title: Reach Home within 3 seconds on a repeat launch
status: Done
assignee:
  - '@claude'
created_date: '2026-11-17T22:46:00Z'
updated_date: '2026-12-02T09:40:00Z'
labels:
  - dream-limit-holdem-trainer
milestone: m-2
dependencies:
  - TASK-13.4
  - TASK-2.12
references:
  - dreams/limit-holdem-trainer/requirements.md
documentation:
  - doc-1
  - doc-2
  - doc-277
parent_task_id: TASK-13
priority: medium
type: feature
ordinal: 114000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
As a learner, I want the app to reach Home within 3 seconds when I launch it again, so that starting a practice session never feels like a chore.

Measured on the reference machine (Apple-silicon Mac, latest Chrome) from launch to Home interactive, on a repeat launch (app files cached by the service worker, no pending migration). Includes splash loading of the rules engine and strategy data (E02-S12). Timing test reports p95 over 200 samples.

## Requirements covered
- REQ-053 (Should): Storage capacity and failure — TLH Trainer shall keep at least 100,000 hand records, and if a storage write fails it shall stop dealing and tell the user that history could not be saved.
- REQ-055 (Should): Response times — On the reference machine (Apple-silicon Mac, latest Chrome), TLH Trainer shall meet these 95th-percentile response times.

Covers: REQ-053, REQ-055

Plan key: E13-S10 · Dream: limit-holdem-trainer
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given the installed app with files cached and no pending migration, When it is launched 200 times, Then the p95 time from launch to Home interactive is at most 3.0 s [REQ-055.4]
- [x] #2 Given storage seeded with 100,000 hand records, When the app is launched 200 times, Then the p95 time to Home interactive is still at most 3.0 s [REQ-055.4, REQ-053.1]
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 The timing test runs on demand and its p95 result is recorded in the story notes for the reference machine [REQ-055.4]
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
1. Launch-timing helper (navigation start → Home menu settled) with unit tests
2. Every push: one-launch wiring check on the CSP build (SW-served, positive time, same-origin only), both browsers
3. Opt-in slow group: 200 repeat launches, empty store and 100,000 hands, p95 ≤ 3000 ms in both browsers
4. Shared seedScaleHands export; docs/ui/splash.md

Full spec: doit/TASK-13.9/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Deploy dependency on TASK-1.18 removed by user decision (2026-12-01): the app will not be published to GitHub Pages. 'Deployed' / 'deployed base path' / 'served over HTTPS' in this story means the production build served locally (e.g. vite preview) at base path '/' on localhost, which browsers treat as a secure context for service workers and install. (Unblocked transitively via TASK-13.4.)

Build BLOCKED on SPEC-03 vs A-5 seed layout (last session was a finished SnG); resolved as recorded deviation Q-1 (auto-accepted): session 399 seeded as a paused cash session.

Build: launch-speed e2e (every-push wiring check; opt-in 200-launch p95 empty + 100,000 hands, both browsers). p95: Chromium 100.00 ms / 105.40 ms, WebKit 115.00 ms / 119.00 ms (limit 3000 ms). Q-1 seed deviation; gate PASS

Judge r1 PASS (8/8). Orchestrator strengthening for J-1-01 (SW-served guard could not fail): e2e/launch-speed.spec.ts unlocked under TASK-13.9.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Tests only; nothing in src/ changed. Added e2e/launch-speed.spec.ts (fast wiring check on every push; two opt-in timing tests in the slow group, 200 repeat launches each, empty store and 100,000 hands, Chromium and WebKit), pure p95 helpers with unit tests, a shared in-page seeder, and a Launch time section in docs/ui/splash.md. Measured p95 (limit 3000 ms): Chromium 98.10 ms empty and 106.40 ms at 100,000 hands; WebKit 110.00 ms and 117.00 ms. Verified: judge round 1 PASS 8/8, npm test 2024 passed, npm run e2e 820 passed, review round 2 clean. Q-1 (auto-accepted): session 399 of the 100,000-hand seed was a finished sit-and-go, so it is seeded as a paused cash session. Judge finding J-1-01 (service worker guard could not fail) fixed with fromServiceWorker plus a document-start controller check, proven by mutation. Assumptions A-1 to A-7 are in the doc for review. Risk: none known. TASK-13.10 overlaps AC#2 for Home.
<!-- SECTION:FINAL_SUMMARY:END -->
