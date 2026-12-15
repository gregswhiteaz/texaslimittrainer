---
id: doc-316
title: 'TASK-16.11: Replays reproduce every bot bluff'
type: other
created_date: '2026-12-15T12:36:00Z'
updated_date: '2026-12-15T12:36:00Z'
---
# TASK-16.11: Replays reproduce every bot bluff

Status: Done (pending merge) · Completed: 2026-12-15 · Epic: TASK-16 — Play against bots that bluff · Milestone: m-6 · Requirements: REQ-110 (REQ-110.8, REQ-110.12) · Branch: doit/TASK-16.11

## What was asked
As a player, I want a replayed hand to reproduce every bot bluff, so I can study the exact bluff I faced. Three acceptance criteria: (1) 1,000 seeded Mixed 6-max hands replay with every bot action, bluffs included, identical; (2) replay codes captured at v1.1.0 deal the same hole cards and board now; (3) hand history and statistics stored by v1.1.0 load without migration with the same values. Spec: doit/TASK-16.11/spec.md.

Result: this is a test-only story. Bot bluffs already come from the seeded per-decision generator, so there is no `src/` change. The story adds the tests and fixtures that prove the guarantees.

## Assumptions made without asking — please review
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| A-1 | The 1,000-hand replay runs in the normal suite, not the slow group. | yes | About 5 s without coverage, about 25 s under `npm test` coverage; it is a correctness check, not a speed check. | Gate behind `TLH_SLOW_TESTS=1` and run 100 hands per push |
| A-2 | AC#1 uses the TASK-6.15 setup: cash, 6 seats, Mixed, playtest seed 15, user seat on random legal moves from `Xoshiro128(2026)`. | yes | Same seed as the locked TASK-6.15 test; 38 bluffs in 1,000 hands (17 continuation-bet, 14 semi-bluff, 7 river). | Another seed or user policy |
| A-3 | Both v1.1.0 fixtures are single-line JSON in `tests/fixtures/v1.1.0/`; `tests/fixtures` added to `.prettierignore`. | yes | The stored-data fixture is about 217 KB; Prettier would expand it to ~7,000 lines. Side effect: `.prettierignore` is on the tooling list, so CI also runs the tooling tests once. | Format the fixtures and raise the line budget |
| A-4 | AC#2 fixture is 40 replay codes: 30 `handReplayCode(2026, k, game)` plus 10 from `newReplayCode()`, covering table sizes 2–10, cash and sit-and-go, sng levels 1–10. | yes | Broad coverage of playtest-style and app-style codes. | Capture more codes |
| A-5 | "Hand history and statistics" means everything read from storage at launch and on screens, plus derived views (15 statistics views, latest report tiles, paused session restore). Time zone pinned to America/Phoenix. | yes | These are the calls the app makes. | Render real screens in happy-dom |
| A-6 | v1.1.0 stored data is a scripted 2-session history: 16-hand cash Mixed 6-max (ended, with report) and 8-hand sit-and-go (paused), plus non-default settings. | yes | Covers both games, ended and paused sessions, report, trend chunks, settings, meta. | More hands (500+ would exercise chart points, about 4 MB) |
| A-7 | No `tools/ci/sweep-weights.json` entry for the new files. | yes | Lean CI rule. | Add measured weights |

All were accepted in qa.md (no ask items, autopilot).

## Clarifications and decisions
No questions were asked. Decisions:
- D-1: No `src` change. AC#1 compares the replay's full action list with the original and finds each bluff from the original run's `onBet` records.
- D-2: AC#1 also checks the app's worker path: the state before each bluff is rebuilt and `handleAdviceRequest({kind:'bot'})` with the replay-derived seed must return the same action.
- D-3: AC#3 seeds a fresh `IDBFactory` from the fixture's own store definitions at the captured version, and checks "without migration" by opening through `openHandStore` with a spy copy of `APP_SCHEMA`.
- D-4: One shared helper, `tests/support/v110-compat.ts`, is used both by the tests and (copied unchanged) by the one-off capture at tag v1.1.0, so the two can't drift.

## What was built
Test-only. No `src/`, `e2e/` or `tools/` change, no new dependency, `package.json` unchanged.
- `tests/playtest/bluff-replay.acceptance.test.ts` — SPEC-01/02: replays 1,000 hands with `replayWithBots`; checks 0 violations, equal actions and results, each bluff's action at its index in the original, the replay and the worker path. Not vacuous: at least one bluff of each reason and at least 100 hands with user and bot actions. Per-style counts are not pinned, so later bot tuning does not re-pin it.
- `tests/playtest/v110-deals.acceptance.test.ts` — SPEC-03/04: every v1.1.0 code deals the same hole cards and board, also when replayed against today's Mixed bots (bot actions not compared).
- `tests/storage/v110-stored-data.acceptance.test.ts` — SPEC-05..08: opens with no migration step, reads back with v1.1.0 values, and a final dump shows nothing was rewritten.
- `tests/support/v110-compat.ts` — shared helpers (`checkOrCall`, `dealToRiver`, `storedReads`, `dumpStores`, `seedStores`).
- `tests/fixtures/v1.1.0/deals.json` (7.9 KB, 40 deals) and `stored-data.json` (217 KB; DB version 6, 24 hands, 2 sessions, 1 report) — captured once from tag v1.1.0 (`4254c346`) in a scratch worktree; never regenerate.
- `.prettierignore` — `tests/fixtures`.
- `docs/storage/migrations.md`, `docs/storage/hand-records.md` — a paragraph each.

Scope note: SPEC-05 pins DB_VERSION 6 on purpose. A future schema change (for example v2.0 tournaments) must re-pin it, deliberately, and the migrations doc says so.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01 | AC#1 | 1,000-hand replay test | PASS | 4.9 s no coverage, ~25.6 s under `npm test` |
| SPEC-02 | AC#1 | worker path reproduces all bluffs | PASS | 0.15 s |
| SPEC-03/04 | AC#2 | 40 v1.1.0 codes deal same cards | PASS | judge also dealt them with v1.1.0 code: identical |
| SPEC-05..08 | AC#3 | no migration, same values, nothing rewritten | PASS | judge read the dump with v1.1.0 code: identical |
| SPEC-09 | DoD#2, #3 | lint, typecheck, `npm test` | PASS | 2,197 tests passed, 69 skipped; coverage thresholds met (lines 91.59%) |
| SPEC-10 | DoD#4 | no slow/timing checks, package.json unchanged | PASS | grep clean |
| SPEC-11 | DoD#5–7 | no `src`/`e2e`/`tools` change | PASS | diff empty |
| SPEC-12 | DoD#8, #9 | CI green, docs published | Docs done; CI not yet run | see below |

- Also run by the builder: `npm run e2e` 904 passed, 48 skipped; `npm run test:slow` had one failure, `tests/playtest/check-styles-three-seats.acceptance.test.ts`, which is owned by TASK-16.7 and was not touched.
- Judge round 1: PASS, 12/12, no unproven AC or DoD. The judge confirmed the fixtures independently at v1.1.0: 40/40 deals match and the stored-data reads match. Provenance check: v1.1.0's bots reproduce 224/224 stored bot actions, while today's bots reproduce 223/224 (one TAG fold becomes a call, session a, hand 15, action 11). REQ-110.12 allows this ("bot actions may differ"). It also shows the stored data really came from v1.1.0.
- CI: branch CI had not run before the judge; main CI runs after merge (SPEC-12 / DoD#8 is therefore unconfirmed on the branch).

## Review
Round 1: code review had no findings; security review skipped (test-only change). No blocking findings.

### Non-blocking review notes (deliberately not fixed)
None.

## How to try it
```
npx vitest run tests/playtest/bluff-replay.acceptance.test.ts tests/playtest/v110-deals.acceptance.test.ts tests/storage/v110-stored-data.acceptance.test.ts
```
(8 tests, about 5 s without coverage.)

## Run metrics
Questions 0 · assumptions logged 7 · review rounds 1 · judge rounds 1 · gate runs 1 · escalations 0 · sendbacks 0 · changed lines about 500 (gate), 9 files.

## Known limitations and follow-ups
- The v1.1.0 stored-data test pins DB_VERSION 6. A schema change (for example v2.0 tournaments) must re-pin it deliberately; this is documented in `docs/storage/migrations.md`. This is intended behaviour, not a defect.
- Branch CI was not run before the judge; main CI runs after merge.
- `check-styles-three-seats` fails in `test:slow` — existing, owned by TASK-16.7.
- No other follow-ups.

## Lessons for the factory (proposals — not applied)
Nothing went wrong or slow in this run.
