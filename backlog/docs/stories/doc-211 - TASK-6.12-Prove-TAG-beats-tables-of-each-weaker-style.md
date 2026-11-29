---
id: doc-211
title: 'TASK-6.12: Prove TAG beats tables of each weaker style'
type: other
created_date: '2026-11-29T05:11:00Z'
updated_date: '2026-11-29T05:11:00Z'
---
# TASK-6.12: Prove TAG beats tables of each weaker style

Status: Done (Maniac table still FAILS, split to TASK-6.32) · Completed: 2026-11-28 · Epic: TASK-6 — Face distinct opponents · Milestone: m-2 · Requirements: REQ-030.1, REQ-030.3, REQ-062.1 (REQ-030.2 run and reported only) · Branch: doit/TASK-6.12

## What was asked
Show that a TAG bot wins against a table of five bots of one weaker style: Calling stations, Maniacs, Rocks. The pass bar is that TAG's lower 95% BB/100 bound is above 0 over 100,000 hands. To run those tables, the playtest `--lineup` option must accept a per-seat list of style tokens, and reject bad tokens or a seat count that differs from `--size`. Spec: doit/TASK-6.12/spec.md.

Current acceptance criteria (after Q-3): #1 Calling stations, #2 Rocks, #3 list validation, #4 shard pooling. The old AC#2 (five Maniacs) is no longer on this task.

## PLEASE REVIEW FIRST: TAG does NOT beat five Maniacs (Q-3, option B)
At seed 42 over 100,000 hands, TAG against five Maniacs measures **-3.85 BB/100 (95% CI -5.08 to -2.61)**. That is a clear loss, not noise. Fixing it means tuning shared advice rules, every bot, the style bands and the golden spots, which is outside this story. The orchestrator therefore (autopilot, recommended option):
- removed the old AC#2 (REQ-030.2) from TASK-6.12;
- created **TASK-6.32 "Make TAG beat a table of five Maniacs"**, which owns the Maniac pass bar;
- kept the Maniac table in this task's `--strength` run, so it is reported and fails.

Consequence: `npm run playtest:million -- --strength` and the `tag-strength` workflow **exit 1 until TASK-6.32 lands**. No check in `npm test`, `test:slow` or push CI requires a Maniac pass. If you want REQ-030.2 revised instead of TAG tuned, TASK-6.32's last AC already hands that decision to you.

## Assumptions made without asking — please review
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| A-1 | A `--lineup` value is a per-seat list if it has a comma or is exactly one of the four tokens. Anything else keeps the preset error. | yes | Keeps the locked TASK-6.6 preset-error test green. | Treat every non-preset value as a list |
| A-2 | In a list, seat 1 is the user seat (plays TAG, never replaced, one `Bot: User, TAG, seat 1` row). Seats 2+ are bots with the preset names. | yes | One unbroken TAG row per run. | Make every seat a bot |
| A-3 | The CLI echoes the list text in Options, Line-up and Replay lines. Replay accepts lists. `--styles` with a list is an error. | yes | Every printed Replay command stays runnable. | Disallow lists in replay |
| A-4 | Cross-shard pooling rebuilds each row's tally from the printed 2-decimal BB/100 and CI, then merges with a parallel Welford combination. | yes | Shards are separate processes and stdout is the only channel. Pooled values are within about ±0.01 BB/100 of exact. | Add an exact tally line to every report |
| A-5 | Weaker styles with several seats pool each (bot, hand) as one observation. This is approximate. The verdict uses TAG only. | yes | REQ-030 is about TAG. | Pool per seat |
| A-6 | `--strength` default is 300,000 hands, split evenly over the three line-ups, at most 100,000 per shard, seeds 42 upward, size 6, cash. | yes | Same runs as the ACs. | Change the plan |
| A-7 | `--strength` with `--lineups`, a bad `--hands` or a repeated flag gives an exact error. | yes | Mirrors existing `--lineups` errors. | — |
| A-8 | A strength verdict is FAIL when TAG's pooled lower bound is ≤ 0, `n/a`, or missing. The result is PASS only if every shard and every verdict passes. | yes | REQ-030 fit criterion. | — |

## Clarifications and decisions
All four questions were auto-accepted at the recommended option (autopilot).
- Q-1: seat 1 of a per-seat list must be `tag` (D-1).
- Q-2: CLI interface and texts approved as written, including `playtest:million -- --strength` (D-2, D-3).
- Q-3: option B, split out the Maniac AC to TASK-6.32 (D-5). See the section above.
- Q-4: the strength workflow runs on manual dispatch only, no `schedule:` (D-4). This spends no Actions minutes unless someone runs it.

## What was built
- `playtest --lineup tag,maniac,maniac,maniac,maniac,maniac` seats a TAG user plus five bots by style. Busted bots are replaced by the same style in cash, as with presets. Bad tokens, a wrong seat count, or a non-`tag` seat 1 give an error that names the accepted tokens and the expected seat count, exit non-zero, and play nothing.
- `npm run playtest:million -- --strength` runs the three tables as shards, pools each style's BB/100 and CI, prints one `TAG strength … PASS|FAIL` line per table, and exits 1 unless all three pass.
- `.github/workflows/tag-strength.yml` runs it on manual dispatch (contents: read, pinned actions, 90 minute timeout).

Files:
- `src/bots/lineup.ts`: `seatStyleList(styles)`.
- `src/playtest/runner.ts`: `PlaytestOptions.seatStyles`.
- `src/playtest/cli.ts`: list parsing, validation, echo, replay, USAGE.
- `src/playtest/winrate.ts`: `mergeTally`.
- `src/playtest/shards.ts`: `--strength` plan, `parseBotRows`, `poolStrength`, verdict lines, exit code.
- `.github/workflows/tag-strength.yml` (new), `package.json` (`test:slow` adds the new slow test), `README.md`.
- Tests: four new acceptance files (`tests/playtest/lineup-list`, `million-strength`, `tag-strength`, `tests/ci/tag-strength-workflow`) plus cases in the cli, shards, winrate, lineup and runner tests.

No bot, advice, style-data or golden-spot changes. No new dependencies.

## Measured results (seed 42, 100,000 hands per table, shard rows)
| Table | TAG BB/100 | 95% CI | Verdict |
|---|---|---|---|
| 5 Calling stations (AC#1) | 10.91 | 9.74 to 12.07 | PASS |
| 5 Maniacs (old AC#2, REQ-030.2) | -3.85 | -5.08 to -2.61 | **FAIL** (TASK-6.32) |
| 5 Rocks (AC#2) | 5.54 | 5.03 to 6.04 | PASS |

These are the shard rows. The pooled lines can differ by 0.01 on a bound (A-4 rounding): pooled lower bounds were 9.75, -5.08 and 5.04. The judge reproduced the builder's numbers exactly in an independent 15m48s `--strength` run: Shards passed 3 of 3, 0 invariant violations, Result FAIL, exit 1.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01, 03 | AC#1, AC#2 | Opt-in slow test plus judge re-run of shards 1 and 3 | PASS | Rows above |
| SPEC-04, 05, 06, 07, 08 | AC#3, REQ-062.1 | Acceptance and unit tests, judge holdouts | PASS | Exact lines and errors, run and replay |
| SPEC-09 to 13 | AC#4 | Acceptance and property tests (`mergeTally`) | PASS | Pooled within 0.02 of exact |
| SPEC-14, 15 | CI and opt-in | Workflow test, `test:slow` listing | PASS | Dispatch only |
| SPEC-16, 17 | lint, typecheck, tests, scope | `npm run lint`, `typecheck`, `npm test` | PASS | 1629 passed, 62 skipped, coverage held |

- Branch CI 46226527419 and Visual 46226527381 on e7f80c0e: green.
- Locked acceptance tests: 4 files, 67 assertions, no skips beyond the opt-in slow tests.
- Judge round 1: all 16 items PASS, holdouts 80/80, integrity clean, no fix rounds.
- Recorded deviation (SPEC-08): the runner unit test uses seed 0, not seed 3. Seed 3 busts no Maniac within 50 hands at size 3, so it could not show replacement. The test asserts replacements > 0, so it can fail.

## Review
No blocking findings in round 1 (code and security).

### Non-blocking review notes (deliberately not fixed)
- MINOR `src/playtest/shards.ts:640`: `millionMain` recomputes `strengthLines(results)` just to read `.passed`, after `formatMillionReport` already computed the verdicts. Two sources of one decision must be kept in sync.
- NIT `tests/playtest/cli.test.ts:747`: redundant `seatStyleList` assertion.
- NIT security `.github/workflows/tag-strength.yml:16`: checkout keeps the default `persist-credentials: true`. No exploit path (dispatch only, read-only token).
- LOW judge J-1-01: pooled bound can differ by 0.01 from the shard row (A-4 tolerance). This doc quotes shard rows.

## How to try it
- `npm run playtest -- --hands 2000 --size 6 --seed 42 --lineup tag,rock,rock,rock,rock,rock`
- `npm run playtest -- --lineup tag,joker,rock,rock,rock,rock` (error, exit 2)
- `npm run playtest:million -- --strength` (about 16 minutes, exits 1 until TASK-6.32)
- Actions tab: run the `tag-strength` workflow manually.

## Run metrics
Questions 4 (all auto-accepted) · assumptions 8 · review rounds 1 · judge rounds 1 · gate runs 2 · escalations 0 · sendbacks 0 · changed lines 1076 across 17 files.

## Known limitations and follow-ups
- [trainer] Make TAG beat five Maniacs (REQ-030.2): owned by existing TASK-6.32. Until then `--strength` and the workflow exit 1.
- No other follow-ups. The MINOR and NIT notes above are below the value bar.

Not tracked (infra, below the value bar): `persist-credentials: false` on the workflow checkout (no failure, no exploit path).

## Lessons for the factory (proposals — not applied)
- The spec's §9 found the Maniac failure only after the task was drafted. For "prove X beats Y" stories, a quick 10,000-hand probe at spec time would split the task before approval.
- Spec test seeds should be probed when written (seed 3 was unusable for SPEC-08).
