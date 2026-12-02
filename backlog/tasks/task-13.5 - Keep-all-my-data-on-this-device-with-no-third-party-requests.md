---
id: TASK-13.5
title: Keep all my data on this device with no third-party requests
status: Done
assignee:
  - '@claude'
created_date: '2026-11-17T22:46:00Z'
updated_date: '2026-12-02T06:18:00Z'
labels:
  - dream-limit-holdem-trainer
milestone: m-2
dependencies:
  - TASK-10.1
references:
  - dreams/limit-holdem-trainer/requirements.md
documentation:
  - doc-1
  - doc-2
  - doc-275
parent_task_id: TASK-13
priority: medium
type: feature
ordinal: 111000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
As a learner, I want the app to send nothing about me anywhere, so that my practice and mistakes stay private on my Mac.

No analytics, telemetry, tracking or third-party requests; no fonts, scripts or styles from CDNs. The app asks for and stores no personal information (no name, email, account, location or contact field). A Content-Security-Policy (as a meta tag in index.html, because GitHub Pages cannot set headers) restricts scripts, styles, connections and workers to the app's own origin. Fit: Playwright network log over a full session shows only same-origin requests for app files.

## Requirements covered
- REQ-058 (Should): Privacy and security — TLH Trainer shall keep all user data on the device and make no network requests other than loading and updating the app's own files from its host.

Covers: REQ-058

## Notes
React style props are applied through the CSSOM and are not blocked by style-src 'self'; avoid inline <style> injection by libraries.

Plan key: E13-S09 · Dream: limit-holdem-trainer
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given a full Playwright session (launch, Game Config, 30 hands with hints and reviews, Leave table and the Session Report), When the network log is read, Then every request is same-origin for an app file and none goes to any other host [REQ-058.1]
- [x] #2 Given the built bundle and package.json, When they are scanned, Then they contain no analytics, telemetry or tracking library and no URL of a third-party host loaded at runtime [REQ-058.1]
- [x] #3 Given the app source, When every form field in its UI components and every stored record type is listed by an automated scan, Then none asks for or holds a name, email, account, location or contact detail [REQ-058.2]
- [x] #4 Given the built index.html, When its Content-Security-Policy is read, Then script-src, style-src, connect-src and worker-src allow only 'self' [REQ-058.3]
- [x] #5 Given a test page of the built app that injects a script from another origin and fetches another origin, When it runs, Then both are blocked and a CSP violation is reported [REQ-058.3]
- [x] #6 Given the CSP is in force, When a full session runs in Chromium and WebKit, Then no CSP violation is reported by the app's own files [REQ-058.3]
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
1. Build-only Vite CSP plugin injects the meta CSP into index.html before the precache plugin hashes it
2. Two e2e preview servers: 4173 CSP-free test build (TLH_E2E_NO_CSP) for existing specs; 4174 real dist-csp build for e2e/privacy.spec.ts
3. Privacy e2e: 30-hand session + Home/Statistics/Settings with only same-origin app-file requests; injection probe blocked with violation event
4. Static + runtime checks that no personal data is stored or collected
5. docs/ui/privacy.md

Full spec: doit/TASK-13.5/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Deploy dependency on TASK-1.18 removed by user decision (2026-12-01): the app will not be published to GitHub Pages. 'Deployed' / 'deployed base path' / 'served over HTTPS' in this story means the production build served locally (e.g. vite preview) at base path '/' on localhost, which browsers treat as a secure context for service workers and install. The CSP stays a meta tag in index.html.

Build: build-only CSP meta plugin (before precache), two e2e preview servers (4173 CSP-free test build, 4174 real dist-csp), privacy e2e (30 hands ~7 s) + personal-data static/runtime checks; recorded deviations in qa.md; gate PASS

Step 6a: AC added to TASK-13.12 (served/installed build must carry the CSP; e2e CSP-free build moves out of dist/).
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Added a build-time Content-Security-Policy meta (default/script/style/connect/worker all 'self') to the built index.html via an in-repo Vite plugin; dev server unchanged. Added tests proving: a 30-hand session on the real build requests only the app's own files with zero CSP violations (Chromium and WebKit); injected cross-origin script/fetch are blocked and reported; no tracking library or third-party URL in bundle or package.json; no form field or stored record holds personal details. Verified: npm test 1998 passed, npm run e2e 808 passed 0 failed, CI green, judge PASS round 1 (13/13), review 1 round no blockers. Assumptions to review: A-1..A-11, especially Q-1 (test-only TLH_E2E_NO_CSP switch turns the CSP off in the 4173 e2e build, real build on 4174). Risk: after npm run e2e, dist/ holds the CSP-free build and npm run preview serves it without rebuilding; to be handled as an AC on TASK-13.12. NIT: 4174 server inherits TLH_E2E_NO_CSP from shell (SPEC-05 would fail loudly).
<!-- SECTION:FINAL_SUMMARY:END -->
