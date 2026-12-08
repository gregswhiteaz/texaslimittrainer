---
id: TASK-13.18
title: Serve the app and its offline/install files from the GitHub Pages base path
status: In Progress
assignee:
  - '@claude'
created_date: '2026-12-08T16:13:00Z'
updated_date: '2026-12-08T16:40:00Z'
labels:
  - dream-limit-holdem-trainer
milestone: m-2
dependencies: []
references:
  - tools/pwa/install-plugin.ts
  - vite.config.ts
  - src/pwa/register-service-worker.ts
  - backlog/decisions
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
- [ ] #1 Given a production build for GitHub Pages, When it is served under /texaslimittrainer/, Then every app file, the manifest, every icon and sw.js load from under /texaslimittrainer/ and no request goes to the site root
- [ ] #2 Given that build, When the web app manifest is read, Then id, start_url and scope are /texaslimittrainer/ and every icon src is under it
- [ ] #3 Given that build served under /texaslimittrainer/ and visited once, When the network is disabled, Then every screen still loads (the TASK-13.4 offline behaviour holds under the sub-path)
- [ ] #4 Given that build, When it is opened in Chromium, Then the browser reports it installable with the TLH Trainer name and icons
- [ ] #5 Given the default build served locally with npm run preview, When it is opened at http://localhost:4180/, Then it loads, works offline and installs exactly as before (manifest scope /)
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. install-plugin follows Vite's resolved base (manifest id/start_url/scope/icons, head links); default build unchanged
2. npm run build:pages = vite build --base /texaslimittrainer/ (for TASK-1.18)
3. e2e: one sub-path journey (load, manifest, offline, Chromium install) on a new preview server; offline helper takes a path
4. Unit tests for the plugin; docs (README, docs/ui/install.md)

Full spec: doit/TASK-13.18/spec.md
<!-- SECTION:PLAN:END -->
