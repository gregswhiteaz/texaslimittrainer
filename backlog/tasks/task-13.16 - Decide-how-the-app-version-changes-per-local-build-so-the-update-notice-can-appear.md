---
id: TASK-13.16
title: >-
  Decide how the app version changes per local build so the update notice can
  appear
status: Done
assignee: []
created_date: '2026-12-02T07:55:00Z'
updated_date: '2026-12-02T20:12:00Z'
labels:
  - spike
  - follow-up
  - dream-limit-holdem-trainer
milestone: m-2
dependencies:
  - TASK-13.8
references:
  - doc-276
parent_task_id: TASK-13
priority: low
ordinal: 289000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
From TASK-13.8 (doc-276). The 'Updated to version <x>' notice (REQ-065.3) shows only when the version string changes, and it comes from package.json, which is 0.0.0. The user rebuilds locally (decision-10) without bumping it, so the notice never appears in practice. Options: keep as is (bump package.json by hand when wanted); derive the version from the build (date, git short hash, or package.json + hash); or drop the notice. This is a requirements choice for the user.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The user decides how the app version changes per local build (keep manual bump, derive from build, or drop the notice) and the decision is recorded
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
User decision 2026-12-02 (decision-11): keep the manual bump, starting at version 1.0.0. package.json/package-lock.json set to 1.0.0; how to bump documented in docs/ui/offline.md (npm version <x.y.z> --no-git-tag-version, then npm run build). Locked e2e/a11y-sweep.spec.ts (TASK-13.11) re-pinned 'Updated to version 0.0.0' -> '1.0.0' (no assertion removed); a11y-sweep + update e2e 20/20, npm test 2045 passed, lint/typecheck clean.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
User chose a manual version bump starting at 1.0.0 (decision-11). package.json is now 1.0.0, docs/ui/offline.md explains how to bump it, and the a11y sweep's expected update-notice text was re-pinned to 1.0.0. From the next bump on, Home shows 'Updated to version <x>' once after a rebuild.
<!-- SECTION:FINAL_SUMMARY:END -->
