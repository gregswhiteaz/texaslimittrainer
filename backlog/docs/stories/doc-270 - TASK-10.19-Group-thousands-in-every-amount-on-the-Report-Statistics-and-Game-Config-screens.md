---
id: doc-270
title: >-
  TASK-10.19: Group thousands in every amount on the Report, Statistics and Game
  Config screens
type: other
created_date: '2026-12-01T22:27:00Z'
updated_date: '2026-12-01T22:27:00Z'
---
# TASK-10.19: Group thousands in every amount on the Report, Statistics and Game Config screens

Status: Done · Completed: 2026-12-01 · Epic: TASK-10 — Read the session report · Milestone: m-2 · Requirements: REQ-060.4 · Branch: doit/TASK-10.19

## What was asked
TASK-3.19 added `src/table/money.ts` (locale-independent `groupDigits`/`dollars`/`chips`), and the Table now reads `$1,240`. The Session Report and Game Config still printed `+$1240` and `$600/$1200`. The ACs:
1. A report with a +$1,240 result and stakes of $1,000 or more shows every amount of 1,000 or more grouped, on both the report and Game Config.
2. Statistics shows every amount and count with the same grouping as the Table.
3. A sit-and-go report groups chip amounts and shows no `$`.

Spec: doit/TASK-10.19/spec.md.

## Assumptions made without asking — please review
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| A-1 | The playtest CLI and engine invariant messages keep ungrouped `$1240`. | yes | The ACs name only three screens. The CLI is a developer tool, and about 15 locked playtest test files pin its output. | Separate story with its own re-pin sweep |
| A-2 | The Home "Last session" Hands tile and stake line, and the Table resume line, stay ungrouped. Home's BB/100 tile does change, because it reuses the Report's tile value. | yes | Out of the three-screen scope. The BB/100 change is a side effect of one shared function. | Group Home's Hands tile and resume line (`home-snapshot.ts:71,84`, `table-view.ts:113`) and re-pin the home-snapshot tests |
| A-3 | In-app stakes stop at $20/$40 (buy-in $800), so Game Config shows nothing at 1,000 or more today. AC#1 is checked by adding a $600/$1,200 stake to `CASH_STAKES` in the test with `vi.mock`. | yes | The only way to show a stake of 1,000 or more on the real component without adding a stake to the app. | Export and unit-test a pure `stakeOptionText` helper |
| A-4 | Of the one-decimal rates, only BB/100 is grouped. Errors /100, hint % and Statistics Major-error values keep `toFixed(1)`. | yes | Those cannot realistically reach 1,000. BB/100 can: one $4/$8 hand winning $400 gives `+5,000.0`. | Group every one-decimal rate via a shared helper |
| A-5 | A sit-and-go report has no chip tiles. AC#3's chips are the header limits (always 20/40 in-app). The 1,000 or more case is checked with a hand-built 1,000/2,000 report. | yes | Nothing else on a sit-and-go report is a chip amount. | — |
| A-6 | Grouping is display only. Stored fields stay numbers, and nothing parses grouped text. | yes | Standing rule. | — |

## Clarifications and decisions
- **Q-1 (auto-accepted, recommended option (a)):** Do Report counts and BB/100 also get thousands separators? Yes: hands, decisions, rebuys, hands per hour, leak evidence counts, and the integer part of BB/100. This matches Statistics, which already groups counts, and REQ-060.4 "throughout". It **reverses TASK-10.11 A-6**, where pace was a plain integer. It re-pins the locked `e2e/report-time.spec.ts:168` (owner TASK-10.11, `'1000'` to `'1,000'`) and the unlocked `tests/table/session-report-errors.test.ts:76` (`'1500'` to `'1,500'`). Alternatives were (b) counts only and (c) money only. Listed for the user's review.

## What was built
Display-only change. All Report and Game Config text now goes through `money.ts`. No new dependencies, no change to `money.ts` or to stored data.
- `src/table/session-report.ts`:
  - `signedDollars` uses `dollars`.
  - `signedTenths` groups its integer part.
  - `reportView` shows header limits with `amountText` in the report's unit (dollars for cash, chips for a sit-and-go) and groups the hand count and Rebuys.
  - `rateTiles`, `hintTile` and `timeTiles` group their counts.
- `src/stats/leaks.ts`: `leakEvidence` groups both counts (shown only on the Report).
- `src/ui/config/GameConfigScreen.tsx`: stake option text and Buy-in amount via `dollars`.
- Statistics needed no source change. It already groups through `countText`, and BB/100 picks up the shared `signedTenths`.
- Docs: `docs/storage/reports.md` (Display rules, new Thousands rule) and `docs/stats/leaks.md`.
- New tests: `tests/table/session-report-grouping.test.ts`, `tests/ui/report-money.acceptance.test.tsx`, `tests/ui/game-config-money.acceptance.test.tsx`, `tests/ui/statistics-money.acceptance.test.tsx`, `e2e/report-money.spec.ts`.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01 | AC#1 | acceptance, cash report groups every amount and count | pass | report-money.acceptance |
| SPEC-02 | AC#3 | acceptance, sit-and-go groups chips with no `$` | pass | report-money.acceptance |
| SPEC-03 | AC#1 | acceptance, stake list and buy-in grouped ($600/$1,200 stake mocked in) | pass | game-config-money.acceptance |
| SPEC-04 | AC#2 | acceptance, Statistics groups amounts and counts | pass | statistics-money.acceptance |
| SPEC-05 | AC#1-3 | unit, grouping does not read the locale (German-locale stub) | pass | session-report-grouping.test.ts |
| SPEC-06 | AC#1, AC#3 | Playwright, big stored report reads grouped | pass | e2e/report-money.spec.ts |
| SPEC-07 | AC#1 | Playwright, grouped report fits at 1280x720 with default and wide fonts | pass | e2e/report-money.spec.ts |
| SPEC-08 | AC#1-3 | `npm test && npm run lint && npm run typecheck && npm run e2e` | pass | gates/fix-3.json |

- Gates: build-1 PASS, fix-2 FAIL, fix-3 PASS. Run 2 failed only because a vitest coverage-directory lock clashed with a concurrent local `npm test`, not because of a test failure.
- Judge round 1: PASS (8/8), end to end with large values, stored data unchanged. No send-backs.

## Review
Round 1: code review clean (no blocking findings), security review clean.

### Non-blocking review notes (deliberately not fixed)
- NIT: `tests/table/session-report-grouping.test.ts:55` `configText` repeats the Game Config SSR render and regexes from `game-config-money.acceptance.test.tsx`. It is needed for the German-stub check, but adds to the line overrun. It could be trimmed to the Buy-in regex.

## How to try it
- `npm test`, `npm run lint`, `npm run typecheck`, `npm run e2e`.
- Targeted: `npx vitest run tests/table/session-report-grouping.test.ts tests/ui/report-money.acceptance.test.tsx tests/ui/game-config-money.acceptance.test.tsx tests/ui/statistics-money.acceptance.test.tsx` and `npx playwright test e2e/report-money.spec.ts`.

## Run metrics
Questions 1 (auto-accepted) · assumptions 6 · review rounds 1 · judge rounds 1 · gate runs 3 (1 infra-lock failure) · escalations 0 · changed lines 658 (budget 600; mostly tests) across 12 files.

## Known limitations and follow-ups
Trackable:
- [trainer] Group the Home "Last session" Hands tile and stake line (`src/table/home-snapshot.ts:71,84`) and the Table resume line (`src/table/table-view.ts:113`), and re-pin the home-snapshot tests. This is a user-visible gap, since Home's BB/100 is now grouped but its Hands count is not. Preferred route: an AC on an existing planned Home or session-card story, chosen by the orchestrator.

Not tracked (below the value bar):
- [trainer] Playtest CLI and engine invariant messages stay ungrouped (A-1). Developer tool, no user-visible effect.
- [infra] Coverage-dir lock failure in gate run 2. It caused one failed gate run, but it was a self-inflicted overlap and passed on rerun, so it is not tracked.

## Lessons for the factory (proposals — not applied)
- The builder ran a local `npm test` while the stop-hook gate ran, so both hit the same vitest coverage directory and gate run 2 failed. This is a repeat. Proposal: tell the builder not to run `npm test` once the gate may start, or have the gate wait for or retry on the "coverage report directory is already in use" error.
- The spec writer hit its turn limit on the large re-pin sweep (locating every test that pins ungrouped text). Proposal: for display-format stories, have the spec writer grep for pinned strings first and delegate the sweep, or raise its turn budget.
- Line budget overshoot (658 vs 600) came from tests. Proposal: when the spec lists four new test files, set the budget with the tests counted.
