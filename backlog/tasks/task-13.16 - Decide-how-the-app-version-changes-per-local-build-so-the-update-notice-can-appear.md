---
id: TASK-13.16
title: >-
  Decide how the app version changes per local build so the update notice can
  appear
status: To Do
assignee: []
created_date: '2026-12-02T07:55:00Z'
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
- [ ] #1 The user decides how the app version changes per local build (keep manual bump, derive from build, or drop the notice) and the decision is recorded
<!-- AC:END -->
