---
id: TASK-1.18
title: Deploy the app to GitHub Pages from main when all checks pass
status: Done
assignee:
  - '@claude'
created_date: '2026-11-17T22:46:00Z'
updated_date: '2026-12-08T19:07:00Z'
labels:
  - dream-limit-holdem-trainer
milestone: m-2
dependencies:
  - TASK-1.8
  - TASK-13.18
references:
  - dreams/limit-holdem-trainer/requirements.md
documentation:
  - doc-1
  - doc-2
  - doc-286
parent_task_id: TASK-1
priority: medium
type: feature
ordinal: 109000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
As a learner, I want each green build of main published to GitHub Pages, so that I always open the latest working version of the trainer.

The GitHub Actions workflow deploys the `npm run build` output to GitHub Pages only from the main branch and only when lint, typecheck, tests, the 10,000-hand playtest and the build all pass.

## Requirements covered
- REQ-064 (Should): Continuous integration and deployment — On every push to GitHub, a GitHub Actions workflow shall run lint, typecheck, tests, a 10,000-hand playtest and the build, and on the main branch shall deploy the build to GitHub Pages when all pass.

Covers: REQ-064

## Notes
Set Vite `base` to the Pages path; service-worker scope is handled by E13.

Plan key: E01-S18 · Dream: limit-holdem-trainer
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given a push to main where lint, typecheck, tests, the 10,000-hand playtest and the build all pass, When the workflow finishes, Then the build is deployed to GitHub Pages [REQ-064.3]
- [x] #2 Given a push to main where any check fails, When the workflow finishes, Then no deployment happens [REQ-064.3]
- [x] #3 Given a push to another branch or a pull request where all checks pass, When the workflow finishes, Then no deployment happens [REQ-064.3]
- [ ] #4 Given the deployed site, When https://gregswhiteaz.github.io/texaslimittrainer/ is opened, Then the browser tab shows the TLH Trainer icon and no request goes to https://gregswhiteaz.github.io/favicon.ico (index.html links an icon under the base path)
- [x] #5 Given the site is live, When README.md and docs/ui/install.md are read, Then they give the published URL instead of saying the app is not published anywhere
- [x] #6 Given the deployed site, When https://gregswhiteaz.github.io/texaslimittrainer (no trailing slash) is opened, Then it reaches the app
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
1. checks job builds with npm run build:pages and, on push to main only, uploads dist as the Pages artifact
2. New deploy job (actions/deploy-pages, pinned): needs every CI job, runs only on push to main when all succeeded (tooling may be skipped); pages: write + id-token: write; github-pages environment; pages concurrency group
3. Acceptance test evaluates the real deploy if: over a truth table (ACs #2/#3); extend pinned job/action/branch-protection tests (Q-1)
4. Base-aware <link rel=icon> (icons/icon-192.png) via installHeadTags; pages-base e2e checks it
5. README + docs/ui/install.md give the published URL (Q-2)
6. Post-merge: verify live site, favicon, no-slash URL (SPEC-07..09)

Full spec: doit/TASK-1.18/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
WON'T DO — user decision 2026-12-01 (decision-10): the repo will be private and the app is not published. Deployment clauses of REQ-064 (REQ-064.2 deploy on main, REQ-064.3 deploy only when checks pass) are dropped; CI checks on every push remain. Left in To Do only because the project has no Won't-do status; autopilot must not pick it.

Closed as won't do by the user on 2026-12-02 when declaring coding complete. Status set to Done because the project has no Won't-do status; acceptance criteria intentionally left unticked.

REOPENED 2026-12-08 by the user (decision-12 supersedes decision-10): publish to https://gregswhiteaz.github.io/texaslimittrainer/. REQ-064.2/064.3 deploy clauses are back in scope. Depends on TASK-13.18, which makes the build work under the /texaslimittrainer/ base path. The repo must stay public for free GitHub Pages; the Pages source (GitHub Actions) is set in the repo settings.

AC#4-#6 added from TASK-13.18 follow-ups (doc-285): J-1-01 favicon at site root, published-wording in docs, trailing-slash URL.

Build: checks job builds build:pages and uploads the Pages artifact on main pushes; new deploy job (deploy-pages v5.0.1) needs all jobs, runs only on green main pushes; favicon link under base; README/install.md give the URL; acceptance test evaluates the real deploy if: over a truth table; gate PASS

Follow-ups: decision-12 body still empty (decision CLI takes only a title) — not tracked, recorded in doc-286. ACs #1, #4, #6 pending post-merge live checks (SPEC-07/08/09).

Live verification 2026-12-08 after merge (main 5babd60b, CI run 48136760675 green, Deploy to GitHub Pages success): SPEC-07 PASS (deployment sha = main, site title TLH Trainer, assets and manifest scope under /texaslimittrainer/); SPEC-09 PASS (no-slash URL 301 to /texaslimittrainer/, app loads). SPEC-08 automated part PASS: icon link exactly as specified, no /favicon href, icon-192.png served as image/png with IHDR 192x192 (the spec's one-line command exits 1 on macOS only because od leaves a trailing space; each sub-check passes). AC#4 left unticked pending the user's manual Chrome DevTools check that nothing requests https://gregswhiteaz.github.io/favicon.ico.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Added the GitHub Pages deploy to ci.yml. checks now builds build:pages and, on a main push only, uploads dist. A new 'Deploy to GitHub Pages' job needs every other job and runs only on a green main push (skipped tooling allowed), with least-privilege Pages permissions, the github-pages environment and a non-cancelling pages group. index.html now links the 192x192 icon under the base, so nothing is requested from the site root. README and install.md give the published URL. Verification: lint, typecheck, npm test (2052 passed) and e2e (869 passed) green; branch CI run 48131455118 green with deploy skipped; judge PASS; the deploy if: is evaluated over a truth table and 13 mutations are all caught. ACs #2, #3, #5 ticked; ACs #1, #4, #6 pending the post-merge live checks SPEC-07/08/09 plus a manual Chrome favicon check. Assumptions A-1..A-7 to review (shared build artifact, no configure-pages, icon-192 as tab icon). Risks: decision-12 body still empty; a newer main push can cancel an in-flight deploy.
<!-- SECTION:FINAL_SUMMARY:END -->
