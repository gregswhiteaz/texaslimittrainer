---
id: TASK-13.8
title: Get new versions at the next launch, never mid-session
status: Done
assignee:
  - '@claude'
created_date: '2026-11-17T22:46:00Z'
updated_date: '2026-12-02T07:55:00Z'
labels:
  - dream-limit-holdem-trainer
milestone: m-2
dependencies:
  - TASK-13.4
  - TASK-13.6
references:
  - dreams/limit-holdem-trainer/requirements.md
documentation:
  - doc-1
  - doc-2
  - doc-276
parent_task_id: TASK-13
priority: medium
type: feature
ordinal: 129000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
As a learner, I want new versions applied only when I next launch the app, so that an update never changes the app in the middle of my session.

When a newer version is deployed, the service worker downloads it in the background while the app runs; the new version waits and is activated only on the next launch (no skipWaiting while a client is open; no forced reload). On the first launch of the new version, migrations run first (E13-S04), then Home shows 'Updated to version <x>' (the version string from E12-S01) once; the last-run version is stored in app meta so the notice is not repeated.

## Requirements covered
- REQ-065 (Should): Install, offline and updates — After the first visit, TLH Trainer shall run fully offline, and when a newer version is deployed it shall apply the update at the next launch and tell the user which version they are on.

Covers: REQ-065

## Notes
E2E: serve build N, load, deploy build N+1 to the same origin, assert the waiting worker, relaunch.

Plan key: E13-S08 · Dream: limit-holdem-trainer
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given version N is running with a session at the table and version N+1 is deployed, When the service worker detects it, Then N+1 is downloaded in the background and the running app stays on version N with no reload until it is closed [REQ-065.2]
- [x] #2 Given version N+1 was downloaded during a session, When the user plays 10 more hands, Then every hand is played by version N and the session continues without interruption [REQ-065.2]
- [x] #3 Given version N+1 was downloaded, When the app is closed and launched again, Then version N+1 runs and Settings shows its version [REQ-065.2]
- [x] #4 Given the first launch of version N+1 after an update from N, When Home opens, Then it shows "Updated to version N+1" with the actual version number [REQ-065.3]
- [x] #5 Given the update notice was shown once, When the app is launched again on the same version, Then Home does not show the notice [REQ-065.3]
- [x] #6 Given a fresh install of version N+1 with no earlier version, When Home opens, Then no update notice is shown [REQ-065.3]
- [x] #7 Given the stored database is newer than the running build (VersionError on open, e.g. an older cached build after an update), When the app launches, Then it does not show Home over failing storage but tells the user to reload to get the latest version, and writes nothing
- [x] #8 Given the service worker installs a new version, When it fetches the precache files, Then each request bypasses the browser HTTP cache (cache: 'reload'), so a host with a long max-age can never produce a cache that mixes files from two builds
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
1. Precache install bypasses HTTP cache (cache:'reload'); keep no-skipWaiting
2. Store last-run version in meta appVersion; Home shows 'Updated to version <x>' once after a version change
3. VersionError → NewerDataError → 'A newer version of TLH Trainer is needed' screen, nothing written
4. Isolated e2e update server (build N 1.0.0 → N+1 1.0.1, same origin) proving background download, no mid-session switch, notice on relaunch
5. Locked re-pins per D-7 (Q-5, Q-6)

Full spec: doit/TASK-13.8/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
AC added from TASK-13.7 follow-up (doc-257: VersionError/blocked/timeout opens still show Home with failing storage)

Deploy dependency on TASK-1.18 removed by user decision (2026-12-01): the app will not be published to GitHub Pages. 'Deployed' / 'deployed base path' / 'served over HTTPS' in this story means the production build served locally (e.g. vite preview) at base path '/' on localhost, which browsers treat as a secure context for service workers and install. (Unblocked transitively via TASK-13.4.)

AC added from TASK-13.4 follow-up (review r1 MINOR: install fetches went through the HTTP cache).

Build: cache:'reload' precache, appVersion meta + Home 'Updated to version' notice, NewerDataError screen, isolated e2e update server (4175/4176, ~7 s/project); D-7 locked re-pins; gate PASS

Step 6a: spike TASK-13.16 created (how the version changes per local build so the update notice can appear).
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Version updates now apply only at the next launch: install fetches bypass the HTTP cache, Home shows 'Updated to version N' once (last-run version in meta key appVersion), and a database newer than the build shows a 'newer version needed' screen and writes nothing. Verified: judge passed all 16 SPEC items in round 1; npm test 512 files green, e2e 818 passed, judge real-build checks passed in Chromium and WebKit; review took 2 rounds with no blocking findings. Review: Q-1 to Q-6 auto-accepted; flag Q-3 (new builds apply two launches later; option B visibilitychange update() would be one launch sooner); A-1 to A-11; D-7 edited two locked tests (TASK-2.10, TASK-12.4). Risks: package.json is 0.0.0 and local rebuilds do not bump it, so the notice will not appear in practice; spike candidate on per-build versioning. Scope 30 files, about 1465 lines vs 29/1350.
<!-- SECTION:FINAL_SUMMARY:END -->
