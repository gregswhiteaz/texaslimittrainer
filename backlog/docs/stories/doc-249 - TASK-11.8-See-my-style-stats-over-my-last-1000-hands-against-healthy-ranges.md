---
id: doc-249
title: 'TASK-11.8: See my style stats over my last 1,000 hands against healthy ranges'
type: other
created_date: '2026-11-30T19:24:00Z'
updated_date: '2026-11-30T19:24:00Z'
---
# TASK-11.8: See my style stats over my last 1,000 hands against healthy ranges

Status: Done · Completed: 2026-11-30 · Epic: TASK-11 — Track progress over time · Milestone: m-2 · Requirements: REQ-049 (049.1, 049.2) · Branch: doit/TASK-11.8

## What was asked
On the Statistics screen, show the user's five style stats (VPIP, PFR, Aggression, WTSD, W$SD) over their most recent 1,000 hands, each against the healthy range for the chosen table size, with the same values, ranges and labels as the Session Report. The section follows the Statistics filters, shows "N of 5 in range (goal: 4)", uses all hands when there are fewer than 1,000, and shows a dash with "not enough data" when a stat has no data. Spec: doit/TASK-11.8/spec.md.

## Assumptions made without asking — please review
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| Q-1 (auto-accepted) | With Table size = All (the default) the section shows its heading and the note "Choose a table size to see your style stats against its healthy ranges." No tiles. Per-size blocks for All belong to TASK-11.10. | yes | Mixed sizes have different ranges. | Change `STYLE_CHOOSE_SIZE` handling in `StatisticsScreen.tsx`. |
| Q-2 (auto-accepted) | Five tiles in one row, each with value (`25.0%`), "healthy 20–28%" and the label in the report colours. Too few hands shows `—` and "not enough data". Count line below the tiles. | yes | Matches storyboard and report. | `StyleStats` in `StatisticsScreen.tsx` and `.stats-style*` in `styles.css`. |
| Q-3 (auto-accepted) | Caption "6-max · last 1,000 hands". It adapts: "last 400 hands", "last 1 hand", "no hands". | yes | Tells the user how many hands count. | `styleBasisText` in `style-summary.ts`. |
| Q-4 (auto-accepted) | The section is last on the screen, after the BB/100 and Sit-and-go cards. | yes | Storyboard order. | Move the `StyleStats` element. |
| A-1 | "Most recent 1,000" is the last `min(1000, n)` filtered hands in `orderHands` order (session start, sessionId, hand number). | yes | Same order the trends use. | Sort by `completedAt`. |
| A-2 | Hands from 3/4/5/7-player sessions count in the 6-max block, and 8/9-player hands count in full ring. No "approximate" marker. | yes | Existing `referenceSizeOf` mapping. | Add an "(approximate)" marker. |
| A-3 | `TrendHand.style` is present iff the source has the full hand fields (every real `HandRecord`). A hand without `style` adds zero counts but still takes a window place. | yes | Keeps `tests/stats/trends.test.ts` `toEqual` on minimal sources valid. | Make `style` required. |
| A-4 | `StatisticsView.style` is optional: `filteredStatisticsView` sets it, `statisticsView` does not. The screen draws the section iff it is present. | yes | Locked tests call `statisticsView` directly. | Add a table-size parameter to `statisticsView`. |
| A-5 | Values, ranges and labels follow the Session Report exactly: tenths rounded half up (`25.0%`), `20–28%`, `in range` / `too high` / `too low`, `not enough data` beside `—`. | yes | Task says "as in the report". Storyboard's whole percents could contradict a label. | Use whole percents. |
| A-6 | The section ignores the Group by select. Only the three filters change it. | yes | Grouping affects chart points only. | — |
| A-7 | The section is not drawn while loading or after a failed read. | yes | Those states already show only chart cards. | Show it with `aria-busy`. |

## Clarifications and decisions
Q-1 to Q-4 were auto-accepted (autopilot) with the recommended options (qa.md). Decisions in spec.md:
- D-1: each `TrendHand` carries its own `StyleCounts`, computed once in `trendHand` at read time. The window sums them. This avoids a second IndexedDB read.
- D-2: row code moved into exported `styleRows(reference, counts, ranges)` in `healthy-ranges.ts`. The Session Report and the new block share it, so there is one code path for values and labels.
- D-3 to D-5: the All note, tile layout and section position (see Q-1, Q-2, Q-4).

## What was built
Data flow: stored `HandRecord` → `trendHand` (adds `style` via `handStyleCounts(record, record.userSeat)`) → `filteredStatisticsView` takes the last 1,000 filtered hands, sums with `addStyleCounts`, builds a `StyleBlock` via `styleRows` → `StyleStats` section on the Statistics screen.

- `src/stats/style-summary.ts` (new): `styleBlock`, `styleSummary`, `styleCountText`, `styleBasisText` and the text constants.
- `src/stats/healthy-ranges.ts`: `styleRows`, `inRangeCount`, `RANGE_LABEL_KEYS` exported. `styleSection` output unchanged.
- `src/stats/trends.ts`: `TrendHand.style`, `StatisticsView.style`.
- `src/stats/style-stats.ts`: review fix (see Review).
- `src/ui/stats/StatisticsScreen.tsx`, `src/ui/styles.css`: the section and `.stats-style*` rules.
- `src/ui/report/ReportScreen.tsx`: uses the shared `RANGE_LABEL_KEYS`; no markup change.
- Storyboard `dreams/limit-holdem-trainer/storyboards/Stats.dc.html` and `docs/stats/trends.md` updated.
- Tests: `tests/stats/style-summary.acceptance.test.tsx`, `e2e/statistics-style.spec.ts` (new); `tests/stats/trends.test.ts`, `tests/stats/style-stats.test.ts` (edited).
No new dependencies. Engine, bots, advice and `healthy-ranges.json` untouched.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01..07 | AC#1-7 | Acceptance tests in `style-summary.acceptance.test.tsx` (1,000-hand window, range edges, 4 of 5 goal, 400 hands, no flop, filter recompute, zero hands) | pass | gates, judge round 1 |
| SPEC-08 | AC#1, 6, 7 | Unit test in `trends.test.ts` | pass | gates |
| SPEC-09, 10 | AC#1, 3, 7, DoD#7-8 | Playwright `e2e/statistics-style.spec.ts` incl. 1280x720 fit with default and wide fonts, axe | pass | judge round 1 |
| SPEC-11 | DoD#2, 4, 5, 10 | `npm run lint && npm run typecheck && npm test` | pass | gates/fix-2.json |
| SPEC-12 | DoD#11 | `docs/stats/trends.md` section | pass | judge |
| SPEC-13 | DoD#3, 6, 9, 12 | `npm test` incl. golden spots; no diff in engine, bots, advice, ranges JSON | pass | judge |

- Judge round 1: PASS, 13 of 13 items; all ACs and DoD items checked. The judge played 24 real hands at 6-max. With Table size All the "Choose a table size…" note showed. At 6-max it showed "6-max · last 24 hands", five tiles (value, healthy range, label) and "0 of 5 in range (goal: 4)", all matching the Session Report. The holdout proved the last-1,000 window over 1,480 hands across 6 sessions.
- Gate runs: 2 (build, fix r1), both PASS.

## Review
Two rounds (code and security each).
- Round 1 security MAJOR (`trends.ts:style-counts-trust-inconsistent-record`): a tampered stored record with a showdown and no flop could push WTSD above 100% and corrupt the "N of 5" count. Fix: `handStyleCounts` in `style-stats.ts` counts a showdown (and a won showdown) only when the flop was seen. A regression test in `style-stats.test.ts` covers it. Real records are unaffected. Round 2 security: no findings.

### Non-blocking review notes (deliberately not fixed)
- MINOR `style-summary.ts:25`: `SIZE_NAMES` duplicates the table-size labels in `TABLE_SIZE_OPTIONS`.
- MINOR `trends.ts`: a second `orderHands` sort runs on each filter change (performance; see follow-ups).
- NIT `trends.ts`: duplicate "all" guard.

## How to try it
`npm test`, `npx playwright test e2e/statistics-style.spec.ts`, or `npm run dev`, play some 6-max hands, open Statistics and set Table size to 6-max.

## Run metrics
Questions asked: 4 (auto-accepted) · assumptions logged: 7 (A-1..A-7) · review rounds: 2 · judge rounds: 1 · gate runs: 2 · escalations: 0 · changed lines: 999 in the last gate (excluding doit artifacts per gate tally).

## Known limitations and follow-ups
- Out of scope: per-size blocks under Table size All (TASK-11.10); the G-2 met/not met statement (TASK-11.11).
- [trainer] Per-hand style counts are computed on every load and a second sort runs per filter change. This could matter for the 2 s target at 100,000 hands. Already noted on, and owned by, TASK-11.12.

Not tracked (code quality, below the value bar): `SIZE_NAMES` duplicates the table-size labels; duplicate "all" guard.

## Lessons for the factory (proposals — not applied)
- Spec section 8 treated stored records as safe because `parseHandRecord` validated them, but that only checks shapes. Proposal: the spec template's security section should ask "which cross-field invariants does this code assume?" so such cases are caught before review.
