---
id: TASK-13.12
title: Install TLH Trainer to the Dock from Chrome or Safari
status: Done
assignee:
  - '@claude'
created_date: '2026-11-17T22:46:00Z'
updated_date: '2026-12-02T14:40:00Z'
labels:
  - dream-limit-holdem-trainer
milestone: m-2
dependencies:
  - TASK-4.4
  - TASK-2.12
references:
  - dreams/limit-holdem-trainer/requirements.md
documentation:
  - doc-1
  - doc-2
  - doc-280
parent_task_id: TASK-13
priority: medium
type: feature
ordinal: 134000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
As a learner, I want to install TLH Trainer as an app in my Dock, so that I can open it in its own window like any other Mac app.

Adds a web app manifest (name 'TLH Trainer', short_name, start_url and scope under the GitHub Pages base path from E01-S18, display standalone, charcoal background_color, theme colour from the brand) and app icons generated at build time from brand/tlh-logo.jpg (e.g. 192, 512 and maskable PNGs plus a 180 px apple-touch-icon). Safari (macOS Sonoma or later) installs via File > Add to Dock, which reads the page title, the apple-touch-icon link and the manifest; the Dock app opens in its own window. Chrome installs from the address-bar install control. The generated icons are added to the image-asset allow-list of E04-S03 so the build check passes and still rejects any other image (kept in this story because generating the icons is what requires the allow-list change). Installing itself cannot be automated in Playwright, so the two install paths are confirmed by a recorded manual check on macOS in addition to the automated manifest and meta-tag checks.

## Requirements covered
- REQ-060 (Should): Compatibility and look — TLH Trainer shall run and install as a PWA in the latest two major versions of Chrome and Safari on macOS at window sizes of 1280 × 720 and larger, using the branded dark theme.
- REQ-061 (Should): Legal and content — TLH Trainer shall use play money only and shall contain only strategy text and data written for this project.
- REQ-063 (Should): Test commands — The project shall provide npm scripts that run each check with one command.
- REQ-067 (Should): Table, chips and dealer button art — TLH Trainer shall draw the table felt, rail, chips and dealer button in code, using the TLH logo as the only image asset.

Covers: REQ-060, REQ-061, REQ-063, REQ-067

Plan key: E13-S06 · Dream: limit-holdem-trainer
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given `npm run build`, When the manifest in the output is validated, Then it has name "TLH Trainer", start_url and scope under the deployed base path, display standalone and icons of 192 and 512 px [REQ-060.2, REQ-063.4]
- [x] #2 Given the built app served over HTTPS in Chromium, When it has loaded, Then the browser reports it installable (the beforeinstallprompt event fires) [REQ-060.2]
- [x] #3 Given the built app loaded in WebKit, When its document head is read, Then it has the title "TLH Trainer", an apple-touch-icon link to the 180 px icon generated from the logo and a link to the manifest [REQ-060.2, REQ-060.3, REQ-063.4]
- [ ] #4 Given the app is added to the Dock from Safari on macOS, When it is launched from the Dock, Then it opens in its own window without browser tabs or address bar, named 'TLH Trainer' with the TLH logo icon (recorded manual check) [REQ-060.2, REQ-060.3]
- [ ] #5 Given the app is installed from the latest Chrome on macOS, When it is launched from the Dock, Then it opens in its own window without browser tabs or address bar, named 'TLH Trainer' with the TLH logo icon (recorded manual check) [REQ-060.2, REQ-060.3]
- [x] #6 Given the generated icons, When they are compared with brand/tlh-logo.jpg, Then each is derived from the logo (resized and padded only) and the manifest and apple-touch-icon reference them [REQ-060.3, REQ-061.3]
- [x] #7 Given `npm run build`, When the image-asset check runs, Then the logo and the generated icons pass and any other image file still fails naming the file [REQ-067.3]
- [x] #8 Given the installable app's icons, When they are generated, Then they come from the brand logo (dreams/limit-holdem-trainer/brand/tlh-logo.jpg or src/assets/tlh-logo.jpg) and no other image source
- [x] #9 Given npm run e2e has just run, When the user builds and serves or installs the app locally (npm run build then npm run preview, or the documented install steps), Then the served and installed index.html carries the Content-Security-Policy meta — the CSP-free e2e test build never occupies the folder the user serves (e.g. it builds into a test-only folder such as dist-e2e)
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 Manual install checks (Safari Add to Dock and Chrome install on macOS) recorded in the story notes with browser versions and a screenshot of each standalone window [REQ-060.2]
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
1. Build-only install plugin: manifest.webmanifest (name/short_name 'TLH Trainer', start_url/scope/id '/', standalone, charcoal colours) + 4 icons generated from the logo via jpeg-js + in-repo resize/PNG encoder; head links incl. apple-touch-icon
2. Image allow-list accepts the icons; locked build-images test re-pinned (Q-2, TASK-4.4)
3. e2e: CSP-free test build moves to dist-e2e; 4174 copies dist-csp to dist (AC#9); install spec proves Chromium installability + negative control
4. preview port 4180 (strictPort); README + docs/ui/install.md + offline.md port line
5. Manual Chrome/Safari Add-to-Dock check stays with the user (AC#4, AC#5, DoD#1 unticked at Done)

Full spec: doit/TASK-13.12/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
AC added from TASK-3.5 follow-up (doc-20).

Deploy dependency on TASK-1.18 removed by user decision (2026-12-01): the app will not be published to GitHub Pages. 'Deployed' / 'deployed base path' / 'served over HTTPS' in this story means the production build served locally (e.g. vite preview) at base path '/' on localhost, which browsers treat as a secure context for service workers and install. Manifest start_url/scope use '/'. The manual install check must confirm whether Safari Add to Dock accepts the localhost build; if not, record it and confirm the Chrome path.

AC added from TASK-13.5 follow-up (security MINOR / judge J-1-01: after npm run e2e, dist/ holds the CSP-free test build and npm run preview serves it as-is).

Build: install plugin (manifest + 4 icons from the logo via jpeg-js 0.4.4), preview port 4180, CSP-free e2e build moved to dist-e2e and dist/ refreshed from dist-csp (AC#9), Chromium installability e2e; D-7 locked re-pin; gate PASS. Manual Chrome/Safari Add-to-Dock check (AC#4, AC#5, DoD#1) left to the user.

Judge r1: all 12 automated SPEC items PASS; SPEC-09 (AC#4, AC#5, DoD#1: manual Chrome/Safari Add-to-Dock with versions + screenshots) is 'manual' per spec and stays unticked for the user. verdict.py reports exit 1 only because it counts 'manual' as not-pass; orchestrator ticked exactly the judge-proven items.

Step 6a: manual install proof (AC#4, AC#5, DoD#1) moved to tracker TASK-13.17 (user's manual check).
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Installable production build: build-only Vite plugin emits manifest.webmanifest and 4 icons (192, 512, maskable 512, apple-touch 180) generated from the TLH logo with new devDependency jpeg-js 0.4.4; head links injected after the CSP meta. vite preview now uses port 4180. CSP-free e2e build moved to dist-e2e and dist/ is refreshed from dist-csp (AC#9, closes the TASK-13.5 security MINOR). Verified: judge round 1 passed all 12 automated SPEC items (npm test 2042 passed, e2e 840 passed, CI green); Chromium fires beforeinstallprompt with a negative control. Review: 1 round, no blocking findings. Assumptions to review: Q-1 (new devDependency), Q-5 (app installed at localhost:4180 has separate storage from 4173; nothing deleted, docs/ui/install.md explains), plus A-1..A-8 and Q-2 locked-test re-pin. Open: AC#4, AC#5, DoD#1 need the user's manual Chrome and Safari install (README / docs/ui/install.md steps); Safari from localhost is unconfirmed. Scope 20 files / 921 lines vs budget 18 / 760.
<!-- SECTION:FINAL_SUMMARY:END -->
