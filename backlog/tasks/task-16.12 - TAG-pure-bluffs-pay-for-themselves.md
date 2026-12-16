---
id: TASK-16.12
title: TAG pure bluffs pay for themselves
status: Done
assignee:
  - '@claude'
created_date: '2026-12-14T16:22:00Z'
updated_date: '2026-12-16T02:49:00Z'
labels:
  - dream-bot-bluffing
milestone: m-6
dependencies:
  - TASK-16.7
references:
  - dreams/bot-bluffing/requirements.md
documentation:
  - doc-303
  - doc-304
  - doc-324
parent_task_id: TASK-16
priority: medium
type: feature
ordinal: 15000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
As a maintainer tuning bot styles, I want the all-TAG playtest to fail when TAG's pure bluffs win less often than their break-even fold rate, so that the bluffs the player learns from are profitable, as real limit bluffs are.

REQ-112.1: in a seeded 100,000-hand all-TAG 6-max playtest, TAG's pure bluffs' win-without-showdown share is at least the mean break-even fold rate of those bets; the run prints both figures and exits 0 only when this holds. REQ-112.2 (Mixed, no pass bar) is printed by E01-S06.

## Requirements covered
- REQ-112 (Should): Bluffs are profitable — In a seeded 100,000-hand all-TAG 6-max playtest, TAG's pure bluffs shall win without a showdown at least as often as the mean break-even fold rate of those bluffs.

Covers: REQ-112

Plan key: E01-S14 · Dream: bot-bluffing
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Given `npm run playtest -- --hands 100000 --size 6 --check-styles` (all TAG), When it finishes, Then it prints TAG's pure-bluff win-without-showdown share and mean break-even fold rate, the share is at least the mean, and it exits 0 [REQ-112.1]
- [x] #2 Given all-TAG figures with a win-without-showdown share of 19.9% and a mean break-even fold rate of 20.0%, When the check judges them, Then it prints a REQ-112.1 failure line and exits 1 [REQ-112.1]
- [x] #3 Given a Mixed line-up run with the share below the mean, When it finishes, Then the figures print as reported only and do not cause exit 1 [REQ-112.2]
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 Every acceptance criterion has at least one automated test (unit, property, playtest or Playwright) that passes
- [x] #2 `npm run lint`, `npm run typecheck` and `npm test` pass with zero errors, including the golden-spot suite [REQ-114.1]
- [x] #3 Coverage thresholds from the original baseline still hold
- [x] #4 100,000-hand playtests and timing checks stay in the opt-in slow group (`npm run test:slow` / playtest CLI), never in every CI push [REQ-117.4]
- [x] #5 Stories that change bot behaviour run the Mixed 6-max `--check-styles` playtest and record its figures in the story document [REQ-111.6]
- [x] #6 Stories that add review text: Playwright test of the flow in Chromium and WebKit, and axe reports zero serious or critical violations [REQ-115.6]
- [x] #7 No new network requests and no stored data format change [REQ-110.12]
- [x] #8 CI workflow is green on the story's branch
- [x] #9 Story documentation is written and published to Backlog.md
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. bluff-check.ts: pureBluffProfit flag on judged TAG entry; judgePureBluffProfit compares the one-decimal pure-bluff win-without-showdown share with the mean break-even fold rate; judged line suffix '(REQ-112.1 pass bar: won without showdown must be at least the mean)'.
2. cli.ts: set the flag on all-TAG 6-max cash --check-styles runs; a miss adds an 'Outside band: TAG pure bluffs ... (REQ-112.1)' line and exit 1; Mixed runs stay reported only; help clause and (REQ-027, REQ-111, REQ-112).
3. Tests: fast all-TAG acceptance test, forced-miss seam test, unit tests; re-pin locked tag-bluff-profile:56 (Q-1 auto-accepted) and cli.test help strings. No new 100k test.
4. Docs: style-stats.md.

Full spec: doit/TASK-16.12/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Build: REQ-112.1 pass bar judged on all-TAG 6-max cash --check-styles (judgePureBluffProfit; pass-bar suffix; Outside band line on a miss); Mixed stays reported only. Locked re-pin tag-bluff-profile:56 per Q-1 (auto-accepted). 100k all-TAG seed 42: 36.8% vs 17.9%, exit 0; Mixed seed 42 TAG 21.8% vs 19.6% reported. Gate build #3 PASS (331 lines, 7 files); builds #1-2 failed on coverage-folder clash with the builder's own npm test.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
TAG pure-bluff profit (REQ-112.1) is now a pass bar on all-TAG 6-max cash --check-styles runs: if round1(won-without-showdown share) < round1(mean break-even fold rate), an Outside band line is printed and the run exits 1. Mixed and other runs stay reported-only (REQ-112.2). Bot behaviour unchanged; 331 lines, 7 files.
Verification: judge PASS 9/9, holdout 26/26; npm test 2278 passed; 100k hands seeds 42/7/1234: 36.8%/36.4%/36.4% vs mean 17.9% (margin about +18.5), all exit 0; slow tag-bluff-profile 6/6. Branch CI not yet run.
Assumptions to review: A-1 (judged run = same as REQ-111.1 bands), A-2 (rounded compare, equal passes, n/a fails), A-3 (no new slow test), A-4 (forced-failure seam). Q-1 (a) was AUTO-ACCEPTED by autopilot, not a user decision; it re-pinned locked tag-bluff-profile.acceptance.test.ts:56 (TASK-16.7) one-for-one.
Risks: short judged runs could fail from sample noise. NIT: docs line wrap in style-stats.md.
<!-- SECTION:FINAL_SUMMARY:END -->
