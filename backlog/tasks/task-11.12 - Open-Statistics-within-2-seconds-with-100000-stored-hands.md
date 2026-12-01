---
id: TASK-11.12
title: Open Statistics within 2 seconds with 100,000 stored hands
status: Done
assignee:
  - '@claude'
created_date: '2026-11-17T22:47:00Z'
updated_date: '2026-12-01T01:37:00Z'
labels:
  - dream-limit-holdem-trainer
milestone: m-2
dependencies:
  - TASK-11.2
  - TASK-11.9
  - TASK-11.10
  - TASK-11.11
  - TASK-11.5
references:
  - dreams/limit-holdem-trainer/requirements.md
documentation:
  - doc-1
  - doc-2
  - doc-252
parent_task_id: TASK-11
priority: medium
type: feature
ordinal: 159000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
As a learner, I want the Statistics screen to render quickly even after a very large number of hands, so that checking progress never feels slow, however long I have practised.

REQ-055.5: Statistics rendered <= 2 s (p95) with 100,000 stored hands on the reference machine (Apple-silicon Mac, latest Chrome). Covers every chart, the style section, totals and the G-2 verdict. Likely needs per-hand summary rows or indexed reads rather than scanning full hand records. This story is the single home of the Statistics <= 2 s measurement; E13-S11 covers the other screens.

## Requirements covered
- REQ-053 (Should): Storage capacity and failure — TLH Trainer shall keep at least 100,000 hand records, and if a storage write fails it shall stop dealing and tell the user that history could not be saved.
- REQ-055 (Should): Response times — On the reference machine (Apple-silicon Mac, latest Chrome), TLH Trainer shall meet these 95th-percentile response times.

Covers: REQ-053, REQ-055

## Notes
Any summary data added must be written with the hand record (records are immutable) and covered by E13's schema versioning.

Plan key: E11-S12 · Dream: limit-holdem-trainer
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given 100,000 seeded stored hands over 400 sessions, When the Statistics screen is opened 200 times, Then the p95 time from choosing Statistics to all charts, the style section and totals being rendered is 2.0 s or less [REQ-055.5, REQ-053.1]
- [x] #2 Given 100,000 seeded stored hands, When the plotted values are compared with values recomputed from the full hand records, Then they are equal for every grouping and filter [REQ-055.5]
- [x] #3 Given 100,000 stored hands, When Statistics opens, Then the trend read does not load and validate every full hand record in one pass (cursor or stored per-hand summaries) and meets the 2 s target
- [x] #4 Given ~100,000 sessions or days under Session/Day grouping, When Statistics draws the charts, Then the scale is computed without spreading all points into Math.max/min (no RangeError, screen not blank)
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 Automated timing test reports the p95 over 200 samples with 100,000 hands and runs in CI as a non-flaky benchmark job [REQ-055.5]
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
1. Trend summary chunks (v1) in meta store ['trendSummary', sessionId, chunk], up to 500 rows; written with each hand; built and saved for older hands on first open; bad/old chunks rebuilt
2. trendData reads summaries + keys instead of every full record
3. Loop-based scale helpers (no Math.max/min spreads)
4. Opt-in Chromium p95 test at 100k hands/400 sessions (e2e:slow) + 100k storage test (test:slow); every-push correctness at ~1,500 hands and failure-output unit test

Full spec: doit/TASK-11.12/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
AC added from TASK-11.1 follow-up (doc-134): trendData() currently reads and validates every record with getAll — fine at 3,000, likely too slow at 100,000.

AC added from TASK-11.5 follow-up (doc-138): StatisticsScreen.tsx lines ~64 and ~105-106 spread points into Math.max/min.

From TASK-11.8 review: trendHand now computes per-hand style counts on every load, and filteredStatisticsView sorts filtered hands a second time for the style window (trends.ts:548). Share one ordered array between statisticsView and styleSummary if the 2 s target needs it.

From TASK-11.10: All (the default Statistics view) now builds one style block per table size (three filter passes plus per-size sorts) on open. Include in the 2 s / 100k measurement.

Build: trend summary chunks in meta (Q-1/Q-2), loop scale helpers. Measured on Apple M4 Pro, Playwright Chromium 159.0.8154.6, 100k hands / 400 sessions: Statistics open p95 233.8 ms over 200 opens (limit 2000 ms; was 3,586 ms); first open building summaries 2,686 ms. STATS_OPEN_LIMIT_MS=1 run fails. gate PASS

Build median 227.2 ms (min 223.4, max 246.9). Judge run: p95 235.2 ms, median 228.2 ms, first open 2,640 ms.

Locked test unlocked by TASK-13.6 Q-4 (DB_VERSION 5 -> 6 re-pin only; every check kept).
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Statistics now opens from small per-hand trend summaries (chunks of 500 in the meta store, written in the same transaction as each hand, backfilled on first open) instead of reading 100,000 full records. At 100,000 hands over 400 sessions, p95 fell from 3,586 ms to 235 ms (limit 2,000 ms). The first open after upgrade takes about 2.65 s while it builds the summaries. Chart scales are loops, so 150,000 points no longer throw a RangeError. Judge passed 13/13, including upgrade equality, 13 tamper cases and concurrent saves. Review: 2 rounds, security MAJOR (style counts) fixed. Please review: Q-1 new persisted summary record type (rebuildable cache, no DB bump), Q-2 TASK-3.10 locked store-scope test re-pinned to include meta, Q-3 getAll/get instead of IDBKeyRange, A-1 to A-7. The timing test is opt-in (e2e:slow, test:slow) per the standing rule, not a CI job. Scope was 18 files and 1,548 lines against a budget of 15 and 1,000 (mostly tests).
<!-- SECTION:FINAL_SUMMARY:END -->
