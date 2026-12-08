---
id: TASK-13.18
title: Serve the app and its offline/install files from the GitHub Pages base path
status: Done
assignee:
  - '@claude'
created_date: '2026-12-08T16:13:00Z'
updated_date: '2026-12-08T17:54:00Z'
labels:
  - dream-limit-holdem-trainer
milestone: m-2
dependencies: []
references:
  - tools/pwa/install-plugin.ts
  - vite.config.ts
  - src/pwa/register-service-worker.ts
  - backlog/decisions
documentation:
  - doc-285
parent_task_id: TASK-13
priority: medium
type: feature
ordinal: 293000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The app is going to be published at https://gregswhiteaz.github.io/texaslimittrainer/ (decision-12, which supersedes decision-10). Until now every build assumed it was served at `/` on localhost: the web app manifest (`id`, `start_url`, `scope`, icon `src`), the manifest and apple-touch-icon links injected into `<head>` (tools/pwa/install-plugin.ts) and Vite (no `base` set) all use `/`. Served from a sub-path, the install prompt, icons and offline cache would point at the wrong URLs. The service-worker registration already uses `import.meta.env.BASE_URL`. TASK-1.18 deploys the build once this lands. The local install at localhost:4180 must keep working.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given a production build for GitHub Pages, When it is served under /texaslimittrainer/, Then every app file, the manifest, every icon and sw.js load from under /texaslimittrainer/ and no request goes to the site root
- [x] #2 Given that build, When the web app manifest is read, Then id, start_url and scope are /texaslimittrainer/ and every icon src is under it
- [x] #3 Given that build served under /texaslimittrainer/ and visited once, When the network is disabled, Then every screen still loads (the TASK-13.4 offline behaviour holds under the sub-path)
- [x] #4 Given that build, When it is opened in Chromium, Then the browser reports it installable with the TLH Trainer name and icons
- [x] #5 Given the default build served locally with npm run preview, When it is opened at http://localhost:4180/, Then it loads, works offline and installs exactly as before (manifest scope /)
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. install-plugin follows Vite's resolved base (manifest id/start_url/scope/icons, head links); default build unchanged
2. npm run build:pages = vite build --base /texaslimittrainer/ (for TASK-1.18)
3. e2e: one sub-path journey (load, manifest, offline, Chromium install) on a new preview server; offline helper takes a path
4. Unit tests for the plugin; docs (README, docs/ui/install.md)

Full spec: doit/TASK-13.18/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Build: install plugin follows Vite's base; npm run build:pages (vite build --base /texaslimittrainer/); e2e/pages-base.spec.ts on a sub-path preview server (port 4177); default build manifest/head byte-identical; gate PASS

Follow-ups: TASK-1.18 AC#4-#6 added (favicon under base, published wording in docs, trailing-slash URL). decision-12 empty body not tracked (decision CLI takes only a title).

Locked test unlocked by TASK-1.18 Q-1 (auto-accepted 2026-12-08) for an additive edit (Pages deploy job / favicon link); no assertion weakened.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Install plugin now follows Vite's resolved base, so the manifest id/start_url/scope, icon srcs and head links sit under /texaslimittrainer/ (npm run build:pages); the default build at / is byte-identical. Verified: npm test (2047 passed) and npm run e2e (867 passed), lint/typecheck clean, judge PASS with its own holdout run in Chromium and WebKit; offline and installability proven under the sub-path. Review assumptions A-1..A-5 (stock --base flag, absolute prefixed URLs, extra e2e server on 4177, CSP journey, screen-level offline check). Caveat on AC#1: index.html has no link rel=icon, so the browser's automatic /favicon.ico goes to the site root (404 on Pages); Playwright does not record it (J-1-01, LOW). Follow-ups for TASK-1.18: favicon link, README/install.md still say not published, no-trailing-slash redirect check on the live URL, empty decision-12 body.
<!-- SECTION:FINAL_SUMMARY:END -->
