---
id: doc-252
title: 'TASK-11.12: Open Statistics within 2 seconds with 100,000 stored hands'
type: other
created_date: '2026-11-30T22:16:00Z'
updated_date: '2026-11-30T22:16:00Z'
---
# TASK-11.12: Open Statistics within 2 seconds with 100,000 stored hands

Status: Done · Completed: 2026-11-30 · Epic: TASK-11 — Track progress over time · Milestone: m-2 · Requirements: REQ-053, REQ-055 (REQ-055.5) · Branch: doit/TASK-11.12

## What was asked
With 100,000 stored hands, opening Statistics had to take at most 2 seconds (p95). Reading 100,000 full hand records of about 6 KB each from IndexedDB was nearly all of the time (p95 3,586 ms before). The charts also had to keep working at about 100,000 points. `Math.max(...points)` throws a RangeError at that size. Spec: doit/TASK-11.12/spec.md.

## Assumptions made without asking — please review
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| Q-1 (flagged) | New persisted record type: v1 trend-summary chunks in the existing `meta` store, keyed `['trendSummary', sessionId, chunk]`. A rebuildable cache: no DB version bump, no migration. | yes | Locked tests pin the store list and DB version 5, so a new store was not possible. | Delete the chunks. The next open rebuilds them from the full records. |
| Q-2 | TASK-3.10's locked store-scope test (and `hand-store.test.ts`) were re-pinned so the `add` transaction scope includes `meta`. No assertion was dropped. | yes | A summary row is written in the same transaction as the hand. | Stop writing summaries in `add`, then restore the old scope. |
| Q-3 | `trendData` uses `meta.getAll()` plus per-key `hands.get`, not `IDBKeyRange`. | yes | Vitest (node, fake-indexeddb) has no global `IDBKeyRange`. | Switch to key ranges when the test environment supports them. |
| A-1 | The timing test makes one warm-up open, which builds the summaries. It is not counted in the 200 samples, but its time is printed. | yes | Seeded raw records stand for an upgraded install. The samples measure the steady state. | Count the warm-up (p95 still passes). |
| A-2 | Seed layout: 400 sessions × 250 hands. 2, 6 or 10 seats. Every 4th session is a sit-and-go and the rest are cash. The last session is paused. Hands are clones of small pools of played records. | yes | Every part of the screen is rendered and so counts in the time. | Use one table size. |
| A-3 | "Rendered" means the totals, a Major point, a BB/100 point, 3 style blocks, the sit-and-go table and the G-2 verdict are all present. The timer starts just before the button click. | yes | AC#1: all charts, the style section and totals. | Wait for networkidle (not tied to rendering). |
| A-4 | Summaries are chunked by 500 hands: `chunk = floor((handNumber-1)/500)`. | yes | One record per session read in 77 ms, one per hand in about 1,280 ms. Chunks keep writes small in long sessions. | One record per session, or per hand. |
| A-5 | A hand whose full record fails `parseHandRecord` gets no summary. It is re-read and skipped on each open. | yes | Invalid records do not occur in normal use. | Store a skip marker. |
| A-6 | If the backfill write fails, the read still returns its data, and the write is retried on the next open. Not logged. | yes | The write is a cache fill. | Log with `console.error`. |
| A-7 | The pure chart-scale helpers live in `src/stats/trends.ts`. | yes | Unit-testable and UI-free. | Move them into `StatisticsScreen.tsx`. |
| Conflict | The standing opt-in rule for slow tests overrides DoD#1's "benchmark job in CI". The timing test runs only in `e2e:slow` and `test:slow`. | yes | User rule: speed and scale checks never run in every push. | Add a CI job. |

## Clarifications and decisions
- Q-2 and Q-3 were raised during the build. The build blocked once (`blocked.json`) because the spec said no existing test needed edits, but two tests pinned the `add` scope. The answers are in the table above; the block was resolved and the file removed.
- The TASK-11.8 and TASK-11.10 perf notes that were left on this task are settled: compute cost is 22–42 ms at 100,000 hands, so it is not the bottleneck and was not optimised.

## What was built
- Each `HandStore.add` writes the hand's summary row into its `meta` chunk in the same strict transaction.
- `trendData()` reads the summaries and the hand keys. It reads a full record only for a hand with no valid summary, then saves the backfilled summaries. It returns the same `TrendData` as before.
- Chart scales are now loops (`majorScaleMax`, `bb100Scale`) instead of spreads.
- Files:
  - `src/stats/trend-summary.ts` — new: chunk format, row build, validation, merge.
  - `src/storage/hand-store.ts` — `add` and `trendData` changes.
  - `src/stats/trends.ts` and `src/ui/stats/StatisticsScreen.tsx` — loop-based scales.
  - Tests:
    - `tests/stats/trend-summary.test.ts`
    - `tests/stats/chart-scale.test.ts`
    - `tests/ui/statistics-scale.acceptance.test.tsx`
    - `tests/storage/trend-summary.acceptance.test.ts`
    - `tests/storage/trend-summary-100k.acceptance.test.ts`
    - `tests/support/statistics-speed.ts` and `tests/support/statistics-speed.test.ts`
    - `e2e/statistics-speed.spec.ts`
  - Re-pinned tests: `tests/storage/session-records.acceptance.test.ts` and `tests/storage/hand-store.test.ts`.
  - `package.json` (`test:slow` list), `docs/stats/trends.md`, `README.md`.
- No new dependencies.

## How it was verified
Apple M4 Pro, Playwright Chromium 159.0.8154.6, 100,000 hands over 400 sessions, 200 opens.

| | Before | After (build) | After (judge) |
|---|---|---|---|
| p95 | 3,586 ms | 233.8–234.1 ms | 235.2 ms |
| Median | — | 227.2 ms | 228.2 ms |
| First open (builds summaries) | — | about 2.65 s | 2,640 ms |

- Judge round 1 passed 13/13 SPEC items. All ACs and DoD items are checked. Gates passed on 3 runs (build, fix 2, fix 3).
- The forced failure `STATS_OPEN_LIMIT_MS=1` fails the test as intended (p95 234.2 ms > 1 ms).
- With the old spread restored temporarily, `statistics-scale.acceptance.test.tsx` fails with `RangeError: Maximum call stack size exceeded`.
- The opt-in 100,000-hand equality test passes (about 38 s).
- Judge holdout checks:
  - Upgrade path: on a store seeded with full records only, the first open exactly equals the pre-change read for all 180 views. Later opens make zero full-record reads.
  - Tampering: 13 kinds of tampered chunk all fall back to the exact pre-change values and are rebuilt to the original.
  - Concurrent saves: a hand saved during the backfill is counted once.
  - Real app: after real hands, values are identical across reading from summaries, a reopen, and a forced rebuild.

## Review
Two rounds.
- Round 1 security MAJOR, fixed: unchecked summary style counts could push WTSD above 100%. `parseRow` now accepts only counts that `handStyleCounts` could produce.
- Round 1, fixed as real defects:
  - A failed summary request could abort the hand write. The request errors are now contained (`preventDefault` and `stopPropagation`).
  - Chunk keys were not checked against their contents. They now are.
- Round 2: no blocking findings.

### Non-blocking review notes (deliberately not fixed)
- MINOR: `saveSummaries` copies the row array for each row it adds, which is quadratic. This affects the first open only.
- MINOR: `completedAt` is checked with `Date.parse` only, not in canonical form.
- MINOR: `unhintedMajors` and `cash.net` have no upper bounds. This is no worse than tampering with the full record.

## How to try it
- `npm test` (452 files passed, 12 skipped at build).
- `TLH_SLOW_TESTS=1 npx vitest run tests/storage/trend-summary-100k.acceptance.test.ts`
- `TLH_SLOW_TESTS=1 npx playwright test e2e/statistics-speed.spec.ts --project=chromium -g "100,000"`
- `STATS_OPEN_LIMIT_MS=1` makes the timing test fail on purpose.

## Run metrics
Questions asked: 2 (Q-2, Q-3; `state.json` records 0) · assumptions logged: 7 plus Q-1 (`state.json` records 0) · review rounds 2 · judge rounds 1 · gate runs 3 · escalations 0 · changed lines 1,548 across 18 files. This is over the budget of 15 files and 1,000 lines, which is a warning only; most of the extra lines are tests.

## Known limitations and follow-ups
- The first open after an upgrade takes about 2.65 s, because it builds the summaries. Later opens take about 0.23 s. This is a one-time cost and is within the spirit of the AC, which measures the steady state (A-1).
- 100,000 SVG dots are still drawn. This is out of scope.
- No follow-ups are proposed.

### Not tracked (infra, below the value bar)
- Quadratic row grouping in `saveSummaries` (first open only).
- `completedAt` canonical form, and `unhintedMajors` / `cash.net` upper bounds. These are no worse than tampering with the full record.

## Lessons for the factory (proposals — not applied)
- The spec said "no existing test needs editing", but two tests pinned the `add` transaction scope. The build blocked, and this cost a round trip. Proposal: the spec step should grep for tests that pin the touched interfaces (such as transaction scopes) before it says that.
- The spec's §5 used `IDBKeyRange`, which the Vitest environment lacks. Proposal: check that spec APIs exist in the test environment before approval.
- `state.json` shows `questions: 0` and `assumptions: 0` although both were logged. Proposal: have the counters updated when Q/A entries are added.
