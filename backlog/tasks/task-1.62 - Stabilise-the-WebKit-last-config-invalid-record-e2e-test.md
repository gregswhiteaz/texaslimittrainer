---
id: TASK-1.62
title: Stabilise the WebKit last-config invalid-record e2e test
status: Done
assignee:
  - '@claude'
created_date: '2026-12-12T20:52:00Z'
updated_date: '2026-12-13T05:05:00Z'
labels:
  - follow-up
  - dream-tlh-fixes-and-prefs
  - ci
milestone: m-4
dependencies:
  - TASK-14.1
references:
  - doc-293
documentation:
  - doc-302
parent_task_id: TASK-1
priority: medium
ordinal: 295000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
e2e/last-config.spec.ts:345 ('an invalid stored last configuration shows the defaults…') failed on WebKit in CI run 49022653605 (branch doit/TASK-14.1): it expected one 'Last configuration could not be read' console error and got two. It passed on a re-run and 5/5 locally, so it is a flake in a code check — it can turn main red.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given the invalid-stored-last-configuration journey, When it runs 20 times in WebKit (--repeat-each=20), Then it passes every time
- [x] #2 Given the journey's console-error assertion, When the fix is made, Then it still fails if no 'Last configuration could not be read' error is logged (no assertion weakened to 'any number')
- [x] #3 Given the cause of the second error, When investigated, Then it is either fixed in the app (one read, one error) or the test explains why two reads are correct and asserts the exact count
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. Root cause: test seeds the invalid record before the first page's read runs (race), so two errors are logged
2. reloadWithLast: await flush(page) before seeding; comment why exactly one error; opt-in TLH_E2E_MC_LAG knob in launch()
3. Verify: 20x WebKit repeat; lag repro with and without the flush; exact count 1 kept

Full spec: doit/TASK-1.62/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Build: flush before seeding in reloadWithLast, lag knob, comment; exact count 1 kept; 20/20 WebKit; race not reproduced locally (recorded); gate PASS

Judge reproduced the race (old page logs the error when given a pause between seeding and reload; 2 errors without the flush, exactly 1 with it at lag 50/300/1000). The plain TLH_E2E_MC_LAG run of the locked test cannot show it because the test reloads immediately after seeding.

Follow-ups: none.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Added 8 test-only lines to e2e/last-config.spec.ts. reloadWithLast now flushes queued React work before seeding the invalid record, which removes a harness race that made the WebKit run see 2 errors instead of 1. toHaveLength(1) is unchanged and nothing under src/ changed. Judge round 1 passed 4/4 and reproduced the race (2 errors without the flush, 1 with it). Branch CI and Visual are green at 08fb5fc6. Review: 1 NIT. For review: Q-1 (unlocking the TASK-2.10 locked spec, auto-accepted) and A-1..A-3. No follow-ups.
<!-- SECTION:FINAL_SUMMARY:END -->
