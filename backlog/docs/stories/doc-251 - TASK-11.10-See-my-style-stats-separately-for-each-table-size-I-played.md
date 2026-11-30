---
id: doc-251
title: 'TASK-11.10: See my style stats separately for each table size I played'
type: other
created_date: '2026-11-30T20:54:00Z'
updated_date: '2026-11-30T20:54:00Z'
---
# TASK-11.10: See my style stats separately for each table size I played

Status: Done · Completed: 2026-11-30 · Epic: TASK-11 — Track progress over time · Milestone: m-2 · Requirements: REQ-049 (049.1, 049.3) · Branch: doit/TASK-11.10

## What was asked
With Table size on All (the default), the Statistics style section used to show the TASK-11.8 interim note "Choose a table size". It now shows one block per table size that has hands in the current filter, in the order Heads-up, 6-max, Full ring. Each block has the same caption, five tiles and count line as the single-size view. It covers that size's most recent 1,000 hands and uses that size's healthy ranges. The single-size view is unchanged. Spec: doit/TASK-11.10/spec.md.

## Assumptions made without asking — please review
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| Q-1 | Blocks stack vertically under All. Each keeps the TASK-11.8 look (caption such as "6-max · last 1,000 hands", five tiles in a row, own count line). A 1px #2a2f37 divider and 16px spacing separate them. Auto-accepted. | yes | Smallest change from the single-size look. | `.stats-style-block` rules in `src/ui/styles.css` |
| Q-2 | When no size has a hand, All shows the heading plus "No hands yet for these filters." in `.stats-style-note`. Auto-accepted. | yes | Replaces the old "Choose a table size" note. | `STYLE_NO_HANDS` in `src/stats/style-summary.ts` |
| Q-3 | Edited TASK-11.8's locked `e2e/statistics-style.spec.ts` lines 125-129. The "Choose a table size" assertions under All became assertions that one 6-max block shows (caption, 5 tiles, count line, no note). Nothing else in the file changed. Auto-accepted. | yes | The old assertions describe behaviour this story removes. | Revert those lines |
| A-1 | A hand's block is its session's reference size (largest `dealtIn` through `referenceSizeOf`), the same mapping the Table size filter uses. The builder calls `filterTrendData(data, {...filter, tableSize: size})` per size. Game type and Line-up still narrow every block. | yes | One mapping for filter and blocks, so 4- and 6-player sessions both land in 6-max and each All block equals that size's single-size view. | Group per hand by its own `dealtIn` (would split a session whose seat count changed). |
| A-2 | Each block's window is the last `min(1000, n)` of that size's filtered hands in `orderHands` order. | yes | TASK-11.8 A-1 applied per size. | One shared 1,000 window (ruled out by AC#2). |
| A-3 | A hand whose session has no known size, or a size outside 2-10, is in no block. Only synthetic test input can produce this. | yes | Matches `filterTrendData`, which counts such hands only under All. | Add an "unknown" block. |
| A-4 | `StyleSummary` keeps `{kind:'block'}` for a single size and adds `{kind:'blocks'; blocks}` for All. `'choose-size'` and `STYLE_CHOOSE_SIZE` are removed. | yes | TASK-11.8's locked acceptance test reads `kind === 'block'`. | Single `blocks` variant (breaks the locked test). |
| A-5 | Each block renders in `<div class="stats-style-block" data-reference="<size>">`. The `h3`, `ul`, `li` and count `p` keep their exact TASK-11.8 markup. | yes | The locked regexes still match. One component serves both modes. | Sibling runs without a wrapper. |
| A-6 | Group by does not change the blocks. | yes | TASK-11.8 A-6. | — |

## Clarifications and decisions
- Q-1 to Q-3 were put to the autopilot with a recommended option and auto-accepted (see qa.md). No user answers were collected.
- D-1: build the All blocks by calling `filterTrendData` once per size, so each block matches its single-size view by construction.
- D-2: edit the locked e2e as in Q-3, first and with the exact text in spec §5.
- D-3: divider and spacing as in Q-1.

## What was built
Under All, `filteredStatisticsView` builds one block per size that has hands. `StyleStats` renders one or more blocks through one component, so single-size and All use the same markup. The new `styleBlocks` returns non-empty sizes in `STYLE_SIZE_ORDER`.
- `src/stats/style-summary.ts` → new `blocks` variant, `STYLE_SIZE_ORDER`, `STYLE_NO_HANDS`, `windowBlock` (the TASK-11.8 window, moved out of `styleSummary`), `styleBlocks`. `styleSummary` now takes a `ReferenceSize`.
- `src/stats/trends.ts` → per-size block building under All.
- `src/ui/stats/StatisticsScreen.tsx` → `StyleBlockView` wrapper, empty-All note.
- `src/ui/styles.css` → `.stats-style-block`, divider and spacing.
- `docs/stats/trends.md` → "Table size All" bullet and test list.
- `tests/support/style-expect.ts` → shared helpers that recompute expected tiles from raw records (no test-runner import).
- `tests/stats/style-by-size.acceptance.test.tsx` → new acceptance tests (AC#1-3).
- `tests/stats/trends.test.ts` → choose-size assertions replaced with block, narrowing, unknown-size and empty-note cases.
- `e2e/statistics-style.spec.ts` → locked lines 125-129 replaced (Q-3).
- `e2e/statistics-style-sizes.spec.ts` → new e2e: App flow, axe, request origin, layout at 1280x720 with default and wide fonts.
No new dependencies, no stored-format change.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01..03 | AC#1-3: one block per size, own window, 4+6-player merge | `tests/stats/style-by-size.acceptance.test.tsx` (3 tests), expected tiles rebuilt from raw records | pass | Per-size window (PFR differs from the all-hands value); merge PFR 60.0% differs from both parts |
| SPEC-04 | `styleBlocks`, narrowing, unknown size, empty note | `tests/stats/trends.test.ts` | pass | 23 tests pass across the two files |
| SPEC-05, 06 | App flow, axe, request origin, layout | `e2e/statistics-style-sizes.spec.ts` | pass | 24 e2e pass in Chromium + WebKit (style-sizes, style, statistics, filters, g2-verdict, back-focus) |
| SPEC-07..10 | Docs, locked-test edit, single-size unchanged, lint/types | Locked TASK-11.8 tests and gates | pass | Judge 10/10 |
- Gate 2: `npm test` exit 0 (447 files passed, 11 skipped; 1857 tests passed, 68 skipped; statements 90.81%), lint and typecheck pass.
- Judge round 1: PASS. It played 14 hands heads-up and 14 at 6 players in both browsers. Under All a Heads-up block then a 6-max block showed, each with its own caption, tiles and count line, separated by a divider. Each block's tiles matched its session's Session Report. Single-size views were identical to the matching block. All with Sit-and-go showed "No hands yet for these filters." The holdout proved each block uses its own last-1,000 window.
- Gate run 1 failed only because it ran while the builder's own `npm test` held the Vitest coverage directory lock. Run 2 passed.

## Review
One round. Code and security reviewers found no BLOCKER or MAJOR. Security: no findings. Tampered records land in no block, each session maps to exactly one size, and all strings go through React text nodes.

### Non-blocking review notes (deliberately not fixed)
- MINOR: `src/stats/trends.ts:590`. Under All, each of the three `filterTrendData` calls rebuilds the same size map and `orderHands` sorts from scratch. This is the D-1 design. Owned by TASK-11.12 (note already there).
- NIT: `styleBlocks` in `style-summary.ts:76` scans the input once per size with an inner filter. Filtering non-empty entries and sorting by `STYLE_SIZE_ORDER` would read more directly.
- NIT: `e2e/statistics-style-sizes.spec.ts:23` copies helpers (FONTS, menu, region, tableSize, session, box) from the locked `e2e/statistics-style.spec.ts`. Move them to `e2e/support/` if a third style e2e appears.

## How to try it
- `npx vitest run tests/stats/style-by-size.acceptance.test.tsx tests/stats/trends.test.ts`
- `npx playwright test e2e/statistics-style-sizes.spec.ts e2e/statistics-style.spec.ts`
- `npm test`, `npm run lint`, `npm run typecheck`
- In the app: play a few heads-up and 6-player sessions, open Statistics with Table size All.

## Run metrics
Questions: 3 (all auto-accepted) · assumptions: 6 (A-1..A-6) · review rounds: 1 · judge rounds: 1 · gate runs: 2 (1 failed from a lock clash) · escalations: 0 · changed lines: 691 (10 files).

## Known limitations and follow-ups
- Cost of the default All view (three filter passes plus sorts) is owned by TASK-11.12, which already carries a note. Suggested approach there: sort once and partition by size.
- No other follow-ups. The one-line NITs above are not tracked.

### Not tracked (infra, below the value bar)
- Copied e2e helpers (NIT above). No real failure caused.

## Lessons for the factory (proposals — not applied)
- [infra] Gate run 1 failed because the builder's own `npm test` and the gate both used the Vitest coverage directory. Proposal: tell builders not to run the full `npm test` while a gate may start, or give gate runs their own coverage directory. It caused a real (spurious) gate failure, but cost one rerun.
