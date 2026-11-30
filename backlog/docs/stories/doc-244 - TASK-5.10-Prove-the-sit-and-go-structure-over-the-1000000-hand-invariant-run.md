---
id: doc-244
title: >-
  TASK-5.10: Prove the sit-and-go structure over the 1,000,000-hand invariant
  run
type: other
created_date: '2026-11-30T15:23:00Z'
updated_date: '2026-11-30T15:23:00Z'
---
# TASK-5.10: Prove the sit-and-go structure over the 1,000,000-hand invariant run

Status: Done · Completed: 2026-11-30 · Epic: TASK-5 — Play a sit-and-go · Milestone: m-2 · Requirements: REQ-056.1, REQ-056.2, REQ-008.1, REQ-008.3, REQ-008.4 · Branch: doit/TASK-5.10

## What was asked
Extend the 1,000,000-hand invariant run so it also plays sit-and-gos, checks their structure (1,500 starting chips, blind level by hand number, no busted seat dealt in again, ends with one player holding all chips) and fails on any problem. Spec: doit/TASK-5.10/spec.md.

## Assumptions made without asking — please review
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| Q-1 (auto-accepted) | `million-lineups.yml` now runs `npm run playtest:million -- --games`. That job proves 500k cash line-up hands per dispatch instead of 1M; `million.yml` still proves 1M cash hands. Job time drops from about 13.7 to about 11.6 of its 30 min. A locked TASK-6.9 workflow test had its expected run line re-pinned. | yes | Only option that keeps Actions minutes flat or lower and keeps one line-up job. | Revert the run line and the one test string. |
| A-1 | Hand split: cash gets ceil(T/2), sit-and-go floor(T/2), spread over 27 shards each (leftovers to earliest shards). 1,000,000 gives 500,000 each; minimum `--hands` is 54. | yes | Keeps total and runtime flat. | Change `planGameShards`. |
| A-2 | Shard order game-major, then preset, then size. Cash seeds equal the `--lineups` seeds; sit-and-go seeds are `1_000_000 + 100*(p+4) + size`. | yes | Cash shards are prefixes of TASK-6.9 shards; no seed collisions. | Change seed formula. |
| A-3 | Flag `--games`, mutually exclusive with `--lineups` and `--strength`. | yes | Same style as `--lineups`. | Rename flag. |
| A-4 | A headless sit-and-go ends only when one seat holds every chip, also after seat 1 busts. The app's user-bust early end (REQ-008.5) is not simulated. | yes | Matches how `runPlaytest` already plays sit-and-gos. | Stop on seat 1 bust. |
| A-5 | `problems` counts hands with at least one structure problem; only the first message is printed. | yes | Mirrors `Invariant violations:` / `First violation:`. | Count every problem. |
| A-6 | No live dispatch of the workflow in this task; AC proven by local runs and the workflow-file test. | yes | Spends no Actions minutes; GitHub only dispatches default-branch workflows. | Dispatch after merge. |
| A-7 | `tools/ci/sweep-weights.json` not edited; new acceptance file uses the default weight. | yes | Weights have their own tooling story. | Add a measured weight. |

## Clarifications and decisions
- Q-1 (see above): auto-accepted the recommended option, with the trade-off that the line-up job now proves 500k cash hands rather than 1M.
- D-1: add `--games` and switch `million-lineups.yml` to it (alternatives: a new workflow, changing `--lineups`, adding sit-and-go to `million.yml`; all cost more minutes or rewrite locked tests).
- D-2: the structure check is a separate `SitAndGoCheck` fed by the CLI `onHand`, reported as a `Sit-and-gos:` line, not a new invariant id (a new id would change hand flow and the REQ-056.1 list).
- D-3: a sit-and-go shard passes only with 0 invariant violations and 0 structure problems, and exactly one `Sit-and-gos:` line in its report.

## What was built
- `src/playtest/sng-check.ts` (new) — `SitAndGoCheck`, `SitAndGoTally`, `formatSitAndGoLines`.
- `src/playtest/cli.ts` — `--game sng` runs print `Sit-and-gos:` (plus first problem) after `Invariant violations:`; a structure problem exits 1. Cash and replay output unchanged.
- `src/playtest/shards.ts` — `--games`: `GAME_SHARDS`, `planGameShards` (reuses `planLineUpShards`), `Shard.game`, `--game sng` shard args, sit-and-go report parsing, combined report (hands by game type, per game/line-up/size, summed `Sit-and-gos:`), parse errors, usage line.
- `.github/workflows/million-lineups.yml` — run line `npm run playtest:million -- --games`, job name updated.
- `tests/ci/million-lineups-workflow.acceptance.test.ts` — locked TASK-6.9 test, expected run line re-pinned (per Q-1).
- Tests: `tests/playtest/million-games.acceptance.test.ts` (new, SPEC-01/03/05), `tests/playtest/sng-check.test.ts` (new, SPEC-02), updates to `shards.test.ts` and `cli.test.ts`.
- `README.md` — `--games` paragraph under "Million-hand playtest".

No new dependencies. Default, `--lineups` and `--strength` outputs are byte-identical to the base commit.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01 | `--games` plans and prints counts | acceptance tests | Pass | million-games.acceptance.test.ts |
| SPEC-02 | Check accepts real sit-and-gos, flags each broken rule | unit tests | Pass | sng-check.test.ts |
| SPEC-03 | Structure problem fails shard/run | acceptance tests | Pass | million-games.acceptance.test.ts |
| SPEC-04 | CLI prints check, exit 1 on problem | cli tests | Pass | cli.test.ts |
| SPEC-05 | Violation in sit-and-go prints replay code and actions | acceptance tests | Pass | million-games.acceptance.test.ts |
| SPEC-06 | Argument handling and plan edges | shards tests | Pass | shards.test.ts |
| SPEC-07 | Existing runs unchanged | byte-identical output check | Pass | judge round 1 |
| SPEC-08 | Full 1,000,000-hand run | `npm run playtest:million -- --games`, run locally twice (builder, judge) | Pass | below |
| SPEC-09/10 | Gates, N/A DoD items | gates/build-1.json, build-2.json | Pass | gates |

- Full run (both times): 1,000,000 hands (500k cash + 500k sit-and-go; Mixed/Tough/Soft, sizes 2–10, 54 shards), 0 violations, 5,801 sit-and-gos started and 5,774 ended with one player holding all chips, 0 structure problems, exit 0, about 5 minutes.
- Judge holdout: a sit-and-go mutant that never rises above level 1 failed the run and printed replay codes.
- Judge round 1: PASS, 10/10 items; all ACs and DoD items checked. No send-backs.

## Review
One round, no blocking findings. Security reviewer: no findings.

### Non-blocking review notes (deliberately not fixed)
- MINOR: `checkReport` in `src/playtest/shards.ts` (around line 251) carries the counts in a wrapper, giving a nested `sitAndGos.sitAndGos` that is harder to read than needed.
- MINOR: changed lines 895 against a budget of 700 (file budget of 10 met); most of the overrun is test code.

## How to try it
- `npm run playtest:million -- --games` (about 5 min locally; `--hands N` with N >= 54 for a smaller run).
- `npm run playtest -- --game sng` prints the `Sit-and-gos:` line.
- Dispatch the `million-lineups.yml` workflow (on demand) once merged to main.

## Run metrics
Questions 1 (auto-accepted) · assumptions logged 7 (A-1 to A-7) · review rounds 1 · judge rounds 1 · gate runs 2 · escalations 0 · changed lines 895.

## Known limitations and follow-ups
- There is no nightly schedule. The run is on-demand only, despite the task text saying "nightly".
- The repo is public, so hosted-runner minutes are not billed.
- No workflow was dispatched in this task. The first live dispatch of the new `--games` job is still to come.
- The line-up job now proves 500k cash line-up hands per dispatch (Q-1 trade-off).

Follow-ups: none proposed.

### Not tracked (below the value bar)
- MINOR: nested `sitAndGos.sitAndGos` in `checkReport`.
- Line budget overrun (895 vs 700), mostly tests.

## Lessons for the factory (proposals — not applied)
- The builder's gate collided with its own background `npm test` (coverage-dir lock), the same lesson as before. Proposal: the builder must not run `npm test` in the background while a gate may run, or the gate should use its own coverage directory.
