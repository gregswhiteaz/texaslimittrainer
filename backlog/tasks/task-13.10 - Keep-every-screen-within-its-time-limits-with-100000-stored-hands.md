---
id: TASK-13.10
title: Keep every screen within its time limits with 100,000 stored hands
status: Done
assignee:
  - '@claude'
created_date: '2026-11-17T22:46:00Z'
updated_date: '2026-12-02T12:21:00Z'
labels:
  - dream-limit-holdem-trainer
milestone: m-2
dependencies:
  - TASK-13.9
  - TASK-8.3
  - TASK-9.8
  - TASK-6.13
  - TASK-3.6
  - TASK-10.1
references:
  - dreams/limit-holdem-trainer/requirements.md
documentation:
  - doc-1
  - doc-2
  - doc-278
parent_task_id: TASK-13
priority: medium
type: feature
ordinal: 115000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
As a learner, I want every screen to stay responsive after 100,000 stored hands, so that years of practice never make the trainer slow or unusable.

Seed IndexedDB with 100,000 hand records (with sessions and reports) and verify the screens built in earlier waves still open and the REQ-055 limits hold (p95 over 200 samples on the reference machine): hint card <= 1.0 s, Hand Review panel <= 1.0 s, bot decision <= 100 ms, no frame over 100 ms during advice computation; launch to Home <= 3 s is E13-S10. Statistics with 100,000 hands (<= 2 s) is measured only in E11-S12 and Settings with 100,000 hands is checked in E12-S08, so this story does not repeat them. Likely needs indexed queries (by session id) rather than full scans.

## Requirements covered
- REQ-053 (Should): Storage capacity and failure — TLH Trainer shall keep at least 100,000 hand records, and if a storage write fails it shall stop dealing and tell the user that history could not be saved.
- REQ-055 (Should): Response times — On the reference machine (Apple-silicon Mac, latest Chrome), TLH Trainer shall meet these 95th-percentile response times.

Covers: REQ-053, REQ-055

Plan key: E13-S11 · Dream: limit-holdem-trainer
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given storage seeded with 100,000 hand records across 500 sessions, When Splash, Home, Game Config, the Table, the Hand Review panel and the Session Report are each opened, Then each opens without error [REQ-053.1]
- [x] #2 Given the 100,000-hand seed, When 200 hints and 200 hand ends are timed at the table, Then p95 is at most 1.0 s for the hint card and at most 1.0 s for the Hand Review panel [REQ-053.1, REQ-055.1, REQ-055.2]
- [x] #3 Given the 100,000-hand seed, When 200 bot decisions are timed and the table is profiled during advice computation, Then bot decision p95 is at most 100 ms and no frame exceeds 100 ms [REQ-053.1, REQ-055.3, REQ-055.6]
- [x] #4 Given the 100,000-hand seed, When the user ends a session and opens its Session Report, Then the report opens with values for that session only [REQ-053.1]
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
1. Measure A-10 first (review panel, bot decision, frames at 100,000 hands, both browsers)
2. e2e/screen-scale.spec.ts: every-push 1,000-hand screen walk; opt-in 100,000-hand walk + report equality, hint p95/frames, review/bot p95/frames
3. Shared seed + play helpers (e2e/support/scale-play.ts, tests/support/screen-scale.ts with unit tests)
4. docs/storage/hand-records.md results table

Full spec: doit/TASK-13.10/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Deploy dependency on TASK-1.18 removed by user decision (2026-12-01): the app will not be published to GitHub Pages. 'Deployed' / 'deployed base path' / 'served over HTTPS' in this story means the production build served locally (e.g. vite preview) at base path '/' on localhost, which browsers treat as a secure context for service workers and install. (Unblocked transitively via TASK-13.4.)

Build: e2e/screen-scale.spec.ts (every-push 1,000-hand walk; opt-in 100,000-hand walk, hint/review/bot p95 and frames). At 100,000 hands p95: review 29/13 ms, bot 1.2/12 ms, hint 30.9/32 ms; longest frame 33.4/20 ms (Chromium/WebKit). No src change; gate PASS
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Tests only; nothing in src/ changed. New e2e/screen-scale.spec.ts, helpers and unit tests prove that with 100,000 stored hands (500 sessions) every screen opens without error and the REQ-055 limits hold in Chromium and WebKit. p95 at 100,000 hands, Chromium/WebKit: hint 30.9/32.0 ms, review panel 29.0/13.0 ms, bot decision 1.2/12.0 ms, worst frame gap 33.4/20.0 ms. A-10 was measured first and held. The 1,000-hand wiring walk runs on every push and the 100,000-hand checks are opt-in (npm run e2e:slow). Verified: npm test 2034 passed, lint and typecheck clean, judge round 2 passed 8/8, CI green (judge round 1 failed on a CI-only unit timeout, fixed). Review assumptions A-1 to A-10, especially A-3 (timing in the test pages) and A-4 (uncontended bot round trip). Risk: the first Statistics open on seeded data takes 3-4 s (not tracked, seeded data only).
<!-- SECTION:FINAL_SUMMARY:END -->
