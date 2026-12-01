---
id: TASK-6.12
title: Prove TAG beats tables of each weaker style
status: Done
assignee:
  - '@claude'
created_date: '2026-11-17T22:46:00Z'
updated_date: '2026-12-01T02:27:00Z'
labels:
  - dream-limit-holdem-trainer
milestone: m-2
dependencies:
  - TASK-6.10
  - TASK-6.17
references:
  - dreams/limit-holdem-trainer/requirements.md
documentation:
  - doc-1
  - doc-2
  - doc-211
parent_task_id: TASK-6
priority: high
type: feature
ordinal: 100000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
As a learner, I want TAG bots proven to win against tables of any single weaker style, so that beating the bots means something because the TAG strategy behind them is sound.

Three 100,000-hand 6-max harness runs, one TAG against five bots of one weaker style each. These are not presets, so the playtest `--lineup` option also accepts an explicit comma-separated style per seat using the tokens tag, calling-station, maniac and rock (glossary: TAG, Calling station, Maniac, Rock); an unknown token or a seat count that does not match `--size` is rejected. Pass = TAG's lower 95% confidence bound (E06-S10) above 0 BB/100. If a run fails, tune TAG or the advice rules, keeping E06-S16/S17 bands and the golden spots green.

## Requirements covered
- REQ-030 (Should): TAG bot strength — In headless playtests of 100,000 hands, a TAG bot seated with five bots of any single weaker style shall win at a positive rate.
- REQ-062 (Must): Headless playtest CLI — The project shall provide a command-line playtest runner that plays seeded bot-only hands with the production engine, checks invariants after every action and reports results.

Covers: REQ-030, REQ-062

Plan key: E06-S12 · Dream: limit-holdem-trainer
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given `npm run playtest -- --hands 100000 --size 6 --seed 42 --lineup tag,calling-station,calling-station,calling-station,calling-station,calling-station`, When it completes, Then TAG's BB/100 lower 95% bound is above 0 [REQ-030.1]
- [x] #2 Given the same run with five Rocks (`--lineup tag,rock,rock,rock,rock,rock`), When it completes, Then TAG's BB/100 lower 95% bound is above 0 [REQ-030.3]
- [x] #3 Given `--lineup` with a per-seat list containing a token other than tag, calling-station, maniac or rock, or with a seat count different from `--size`, When the playtest starts, Then it prints the accepted tokens and the expected seat count and exits non-zero without playing [REQ-062.1]
- [x] #4 Given a TAG-strength run large enough to need the million tool's shards, When the combined report is printed, Then each style's BB/100 and 95% CI are pooled across shards (not only printed per shard)
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 The three strength runs are part of the nightly / on-demand CI job and their results are recorded in the story notes [REQ-030.1, REQ-030.2, REQ-030.3]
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
1. Playtest --lineup accepts a per-seat comma list (tag, calling-station, maniac, rock; seat 1 must be tag); wrong token/count prints tokens + expected count and exits non-zero
2. Runner seatStyles option: busted bots replaced with the same style; reports/replay echo the list
3. Million tool --strength mode: three line-ups, <=100k-hand shards, pooled BB/100 + 95% CI per style across shards, PASS/FAIL per table
4. Opt-in slow 100k Calling-station and Rock runs; manual-dispatch tag-strength workflow; Maniac table reported as FAIL until TASK-6.32

Full spec: doit/TASK-6.12/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
AC added from TASK-6.10 follow-up (cross-shard pooling of win rates)

From TASK-6.25 (doc-130): after bots switched to action ranges and Mixed tables keep their styles, the Maniac wins about +12 BB/100 at the fixed Mixed table because bots fold to it by design. Measure TAG vs Maniac tables with current bots before pinning thresholds. Also: TAG PFR sits only 0.6 above its band floor in Mixed 100k runs.

AC#2 (five Maniacs, REQ-030.2) moved to TASK-6.32 per autopilot Q-3 (recommended B): seed-42 100k run measured TAG -3.85 BB/100 (lower bound -5.08); passing needs shared advice-rule tuning. This task keeps per-seat --lineup, shard pooling, strength workflow and recorded results (Maniac run recorded as FAIL).

Build: per-seat --lineup lists, runner seatStyles, million --strength pooling, manual tag-strength workflow; AC#1 100k Calling stations TAG 10.91 BB/100 (CI 9.74-12.07) PASS; 1629 unit pass; gate PASS

Follow-ups: TASK-6.32 (five-Maniac pass bar, created at spec time per Q-3). Rest not tracked (doc-211).

Locked million-strength test re-pinned by TASK-6.32 Q-1 (user chose B: REQ-030.2 report-only); every check kept.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Added per-seat --lineup lists (tag,maniac,...), playtest:million --strength (pooled shards, TAG lower-bound verdicts, exit 1 unless all pass) and a manual-dispatch tag-strength workflow. Verified: npm test 1629 pass, lint/typecheck clean, CI green, judge 16/16 PASS. Seed-42 100k results: Calling stations TAG 10.91 BB/100 (CI 9.74 to 12.07) PASS; Rocks 5.54 (5.03 to 6.04) PASS; Maniacs -3.85 (-5.08 to -2.61) FAIL. The Maniac AC (REQ-030.2) was split to TASK-6.32 (Q-3, option B, autopilot), so --strength and the workflow exit 1 until it lands. 8 assumptions in the doc to review. Minor: strength verdict computed twice in shards.ts.
<!-- SECTION:FINAL_SUMMARY:END -->
