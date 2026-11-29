---
id: doc-213
title: 'TASK-11.9: See my average sit-and-go finishing position per trend group'
type: other
created_date: '2026-11-29T06:49:00Z'
updated_date: '2026-11-29T06:49:00Z'
---
# TASK-11.9: See my average sit-and-go finishing position per trend group

Status: Done · Completed: 2026-11-28 · Epic: TASK-11 — Track progress over time · Milestone: m-2 · Requirements: REQ-048 (REQ-048.5, REQ-048.2) · Branch: doit/TASK-11.9

## What was asked
As a learner, I want the Statistics screen to show, per trend group, the average finishing position of my ended sit-and-gos (one decimal) and how many there are, so I can track tournament results next to cash results. A sit-and-go belongs to the group that contains its last hand. Hidden under the Cash filter; groups without an ended sit-and-go show no average. Spec: doit/TASK-11.9/spec.md.

## Assumptions made without asking — please review
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| A-1 | An "ended" sit-and-go is a valid stored session record with `finishingPosition` (with or without `endedAt`). | yes | `docs/storage/sessions.md` says the field is absent until the user's sit-and-go ends. | Also require `endedAt`. |
| A-2 | A sit-and-go's last hand is its last hand inside the current filter. If none of its hands pass the filter, or it has no stored hand, it is not shown. | yes | Matches how filters already drop hands. | Use `handsPlayed`. |
| A-3 | Per-500 shows complete 500-hand groups only (REQ-048.11), so a sit-and-go ending in the trailing remainder is not shown yet. | yes | Rows mirror the plotted groups. | Add a partial-group row. |
| A-4 | Average = exact mean rounded half away from zero to tenths via `bbPer100(sum, 100, count)`; (2+4+2)/3 shows `2.7`. | yes | Reuses existing drift-free rounding. | `Math.round(mean*10)/10`. |
| A-5 | Rows show group, average and count only; no "of N players" column. | yes | A group can mix table sizes. | Add an average-players column. |
| A-6 | The card shows iff the filtered hands include a sit-and-go hand and the chart is `points`. Cash filter or cash-only play: absent. | yes | One rule for Cash, All and Sit-and-go. | Key on `filter.gameType`. |

## Clarifications and decisions
- Q-1 (autopilot, auto-accepted as recommended; please review): card texts and layout. Third card "Sit-and-go results" after "Big bets won per 100 hands". Table columns `Group`, `Average finish`, `Sit-and-gos`. A group with no ended sit-and-go shows `—` and `0`. Note: "Lower is better. 1.0 means you won every sit-and-go."
- D-1: `TrendData.finishes` is optional (existing tests build literals without it); `trendData()` always sets it.
- D-2: `StatisticsView.sitAndGo` key is present only when the card shows, so the empty view still deep-equals.
- Recorded deviation (accepted by reviewer and judge): rows use each group's own hand list from `groupHands` instead of slicing by first/last hand number. Under Day grouping a sit-and-go that spans midnight is counted on its last hand's day.

## What was built
`trendData()` reads `finishingPosition` from valid session records into `finishes` (sessionId to position). `statisticsView` finds each session's last filtered hand, assigns it to the point's group, and builds one `SitAndGoRow` (count, average or null) per Major-chart point. `StatisticsScreen` renders the rows as a table.
- `src/stats/trends.ts` — `finishes`, `SitAndGoRow`, `StatisticsView.sitAndGo`, `SNG_*` texts, exported `groupLabel`; `filterTrendData` passes `finishes` through.
- `src/storage/hand-store.ts` — `trendData()` fills `finishes`.
- `src/ui/stats/StatisticsScreen.tsx`, `src/ui/styles.css` — third card and table styling.
- `docs/stats/trends.md` — "Sit-and-go results (TASK-11.9)" section.
- Tests: `tests/support/stat-records.ts` (`cloneSitAndGo`), `tests/stats/sit-and-go-results.acceptance.test.tsx`, `tests/storage/sit-and-go-results-3000.acceptance.test.ts`, `tests/storage/trend-data.test.ts`, `e2e/statistics-sit-and-go.spec.ts`.

No format, dependency or configuration changes.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01 | AC#1 | acceptance: per-500 shows 2.7 over 3 | pass | tests/stats/sit-and-go-results.acceptance.test.tsx |
| SPEC-02 | AC#2 | acceptance: per-session 3.0 and 1 | pass | same file |
| SPEC-03 | AC#3 | acceptance: Cash filter hides results | pass | same file |
| SPEC-04, 05 | edge rules | Day grouping, labels, rounding | pass | same file |
| SPEC-06 | AC#4 | 3,000 hands, 12 sit-and-gos, every grouping equals recomputation | pass | tests/storage/sit-and-go-results-3000.acceptance.test.ts (normal suite, ~0.5 s) |
| SPEC-07 | storage | trendData reads finishes, skips invalid | pass | tests/storage/trend-data.test.ts |
| SPEC-08 | DoD#7 | Chromium + WebKit flow with axe | pass | e2e/statistics-sit-and-go.spec.ts |
| SPEC-09..11 | DoD | checks, coverage, docs, N/A items | pass | gates/build-1.json, gates/fix-2.json |

- `npm test`: 378 files passed / 11 skipped; 1642 tests passed / 62 skipped; coverage 92.66% overall, `trends.ts` 100% statements.
- Judge round 1: PASS, full e2e 447 passed, no unproven AC or DoD.
- CI 46234572377 and Visual 46234572413 green on 35894d67.

## Review
Round 1: code and security reviewers, no blocking findings. Security: `finishingPosition` is only read through `parseSessionRecord` (whole number in 1..players, sit-and-go only); output is React text.

### Non-blocking review notes (deliberately not fixed)
- MINOR `src/stats/trends.ts:581`: `pointLabel` duplicates the string logic of the new `groupLabel`.
- NIT `src/stats/trends.ts:437`: `sitAndGoRows` takes a `pointHands(i)` callback and a cast; a precomputed array would be simpler.

## How to try it
`npm test`; `npm run e2e -- e2e/statistics-sit-and-go.spec.ts`. In the app, open Statistics with finished sit-and-go sessions stored; set the game-type filter to Cash to see the card disappear.

## Run metrics
Questions 0 (1 autopilot Q&A) · assumptions 6 (in spec) · review rounds 1 · judge rounds 1 · gate runs 2 · escalations 0 · changed lines 782 (budget 650; mostly new test files).

## Known limitations and follow-ups
- Sit-and-go rows do not show players per table or a chart of finishes (A-5).
- Follow-ups: none that meet the value bar. The MINOR/NIT items are cosmetic refactors with no user-visible or failure impact.
- Not tracked (infra, below the value bar): none.

## Lessons for the factory (proposals — not applied)
- The 650-line scope budget was exceeded (782) because three test files were counted; consider excluding test files from the budget or sizing it with them.
