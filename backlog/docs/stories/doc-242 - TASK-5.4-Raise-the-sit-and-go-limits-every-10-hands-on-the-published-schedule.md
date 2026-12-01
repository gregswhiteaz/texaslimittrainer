---
id: doc-242
title: 'TASK-5.4: Raise the sit-and-go limits every 10 hands on the published schedule'
type: other
created_date: '2026-11-30T13:25:00Z'
updated_date: '2026-11-30T13:25:00Z'
---
# TASK-5.4: Raise the sit-and-go limits every 10 hands on the published schedule

Status: Done · Completed: 2026-11-30 · Epic: TASK-5 — Play a sit-and-go · Milestone: m-2 · Requirements: REQ-008.2, REQ-008.3, REQ-041.2, REQ-052.2 · Branch: doit/TASK-5.4

## What was asked
Before this story every sit-and-go hand was dealt, recorded and saved at level 1 (20/40). The story completes the REQ-008.2 schedule (levels 1-10) and ties each hand to its level by hand number: level = min(ceil(hand / 10), 10). Hands 1-10 play 20/40, 11-20 30/60, 21-30 40/80, then 60/120, 100/200, 150/300, 200/400, 300/600, 400/800, and 600/1,200 from hand 91 on. Blinds are half the small bet and the small bet. Hand records, session records, the header and the playtest all follow the live level. The short-stack note (REQ-041.2) uses the current big bet. Spec: doit/TASK-5.4/spec.md.

## Assumptions made without asking — please review
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| Q-1 | The playtest CLI gets a `--level <1-10>` replay option (only with `--replay-code` and `--game sng`). A violation's `Replay:` line prints it. | yes | A later-level hand can't be replayed exactly without it. | Remove the option from `src/playtest/cli.ts`. |
| Q-2 | The playtest `Table:` line is unchanged. It still names the starting limits (`sit-and-go 20/40 (blinds 10/20)`). | yes | Two locked tests pin it. | Reword the line and update those tests. |
| Q-3 | TASK-1.16's locked `tests/playtest/games.acceptance.test.ts` was unlocked. Line 112 now expects each hand's level stakes, `sitAndGoStakes(sitAndGoLevel(k))` with k the hand's position in its sit-and-go. A stale comment was fixed. | no (done) | The old line demanded level 1 for every hand. No assertion was dropped or loosened. | Revert the file. |
| Q-4 | The locked TASK-5.8 see-results e2e and its matching acceptance test, and the TASK-5.11 leave e2e, were unlocked. Their seeds were re-pinned so they still play out at levels 3 and 4. Every asserted result is unchanged. | no (done) | Under the old seeds the e2e helper can't click a short "Call all-in N" button, and one hand ended before "Folded" showed. | Revert the seeds. The specs then fail at hands 30 and 40. |
| A-1 | The level number stops at 10. Hands 91 and later are stored as `level: 10`. | yes | TASK-5.5 shows "Level 10 (final)". REQ-008.2 says the limits stay at L10. | Let the number grow while the limits clamp. |
| A-2 | The level comes only from `TableState.handNumber`. A resume restores `stakes` from `handsPlayed + 1`. It does not read the stored `level`. An abandoned hand is not counted. | yes | One source of truth. | Restore from the stored level and cross-check it. |
| A-3 | The Table header and Home's Resume subtitle show the current level's limits. Hand 24 reads `Sit-and-go · 6 players · 40/80 · Hand #24`. No wording changes. | yes | Otherwise the header says 20/40 while 40/80 is being bet. TASK-5.5/5.6 replace these lines later. | Keep level-1 limits in both lines. |
| A-4 | `tableStake(config)` keeps meaning "the starting limits". The Session Report header (and the chip validation on load) still uses it, so a sit-and-go report shows 20/40 (SC-1). | yes | The report spans several levels, and changing it would edit locked report tests. | Show the final level's limits in the report. |
| A-5 | The playtest's `GAMES.sng` stays level-1 rules. Per-hand rules are built from it with the hand's level. | yes | A locked TASK-5.1 test pins it. | Remove `stakes`/`level` from the sng rules. |
| A-6 | The literal 10,000-hand runs are in the opt-in slow group (`TLH_SLOW_TESTS=1`). Every push runs the same checks on 1,000 hands. | yes | Standing rule that slow checks stay opt-in. | Run 10,000 hands on every push. |
| A-7 | AC#1 and AC#3 run the app's table code, not the playtest runner. AC#1 uses a pinned replay-word prefix. The user folds every decision and all 100 hands of a 10-player sit-and-go are dealt. AC#3 restores a session after 100 and 149 hands. | yes | A bot-only 10-player game lasts 109-212 hands, so a pinned seed keeps the test deterministic. | Drive AC#1 through the playtest runner. |

Q-1 to Q-4 were auto-accepted (recommended answers). Please look hardest at A-3 and A-4.

## Clarifications and decisions
Q-1 to Q-4 are in the table above (autopilot, answers in qa.md). Q-4 was raised in build, when two locked e2e seeds failed at the higher levels. Other decisions:
- The `--level` errors read: "only valid with --replay-code.", "only valid with --game sng.", "must be a whole number from 1 to 10.".
- The SPEC-11 `runPlaytest` example uses 80 hands, not 40. Seed 5 heads-up first finishes at hand 62, so 40 hands has no restart to check.
- SPEC-01's pinned replay prefix is [12, 1, 2, h], found by search. The user folds, all 100 hands are dealt, and some blinds post all-in short.

## What was built
The level is derived from the hand number in one place and flows out to deal, records, header and playtest.
- `src/engine/sit-and-go.ts`: `SIT_AND_GO_LEVELS` has all 10 levels. New `HANDS_PER_LEVEL = 10` and `sitAndGoLevel(handNumber)`.
- `src/table/session.ts`: `tableLevel(config, handNumber = 1)` and new `handStakes(config, handNumber)`. `dealHand` deals at the hand's level and stores those stakes. `nextHand` moves a sit-and-go's `stakes` to the next hand's level.
- `src/table/session-record.ts`: the session record writes the live `level`. `restoreSession` sets `stakes` from `handsPlayed + 1`.
- `src/table/hand-record.ts`: the hand record writes the live `level` and that level's `stake`. Field names and types are unchanged.
- `src/table/table-view.ts`: `limitsText(config, handNumber = 1)` feeds the header and the Resume subtitle (A-3).
- `src/playtest/runner.ts`: each sit-and-go counts its own hands from 1. Hand k is dealt at `sitAndGoLevel(k)`. A fresh sit-and-go, after a finish or a violation, restarts at level 1. `HandSetup.level` and `HandRecord.level` are new (sng only), and replays use them.
- `src/playtest/cli.ts`: `--level <1-10>` replay option, with usage text, `Options:` echo and a `--level` on the sng `Replay:` line.
- `package.json`: the new playtest acceptance test joins `test:slow`.
- Advice code is untouched. The short-stack note already reads `view.stakes.bigBet`, and the new tests prove it follows the level.
- Tests: `tests/engine/sit-and-go.test.ts`, `tests/playtest/{runner,cli}.test.ts`, and new `tests/table/sit-and-go-levels.acceptance.test.ts` and `tests/playtest/sit-and-go-levels.acceptance.test.ts`. Re-pinned: `tests/playtest/games.acceptance.test.ts` (Q-3), `e2e/sit-and-go-see-results.spec.ts`, `tests/ui/sit-and-go-see-results.acceptance.test.tsx` and `e2e/sit-and-go-leave.spec.ts` (Q-4). Also changed: the unlock records under `doit/TASK-1.16`, `doit/TASK-5.8` and `doit/TASK-5.11`.

## How it was verified
| Check | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01..03 | AC#1-3: limits per 10 hands, hand 11 blinds 15/30 with 60 turn bets, hands 101 and 150 at 600/1,200 | New table acceptance test (app table code) | Pass | gates/build-1.json |
| SPEC-04, 07 | AC#4, AC#8: hand and session records hold the live level and stake | Table acceptance test | Pass | judge/round-1.json |
| SPEC-05 | AC#5: the short-stack note follows the big bet (790 chips at level 3 vs level 2) | Table acceptance test | Pass | judge/round-1.json |
| SPEC-06, 08 | AC#6, AC#7: the playtest levels hold with 0 violations, and more than one sit-and-go completes | Playtest acceptance test, 1,000 hands every push and 10,000 under `TLH_SLOW_TESTS=1` | Pass | The judge ran `npm run playtest -- --game sng --size 9 --hands 10000 --seed 7`: exit 0, 7.8 s, 0 violations |
| SPEC-09..12 | Header and Resume limits, schedule unit tests, runner plumbing, CLI `--level` | Unit and acceptance tests | Pass | gates/build-1.json |
| SPEC-13..15 | Existing checks green, e2e flows keep their results, docs | Full suite, e2e, doc check | Pass | judge/verdict-1.json |

- `npm test` passed: 436 files passed and 11 skipped, 1805 tests passed and 68 skipped. Coverage was 90.56% statements. Lint and typecheck had 0 errors.
- With `TLH_SLOW_TESTS=1`, the sit-and-go-levels, games, sit-and-go-playtest and sit-and-go-empty-seats tests passed 20 of 20.
- The judge's holdout ran 835 checks.
- The judge played a live 2-player sit-and-go in Chromium and WebKit. Hands 1-10 showed 20/40 and posted 10/20. Hand 11 showed 30/60 and posted 15/30. Hand 11's stored record had level 2 and stake 30/60, and the session record had level 2. After a reload mid-hand 12, Resume read "Sit-and-go · 2 players · 30/60 · 11 hands · paused", and the resumed hand showed 30/60 and posted 15/30.
- Judge round 1 passed 15 of 15 items. All ACs and DoD items are checked, and `doit.py test-integrity` was clean.
- Build: the first e2e run gave 9 passed and 5 failed. The see-results bust tests timed out at hand 30 (level 3), and the leave mid-hand test failed in WebKit at hand 40 (level 4). One build block (Q-4) fixed both by re-pinning seeds. The root cause is that the e2e helper can't click a "Call all-in N" button.

## Review
Review took 1 round. The code reviewer had no blocking findings. The security reviewer had none at all. It covered the CLI `--level` parsing (a validated integer) and tampered stored levels (ignored on restore, since stakes come from `handsPlayed`).

### Non-blocking review notes (deliberately not fixed)
- MINOR, `src/table/session.ts:723`: no test fails if `nextHand`'s stakes update is removed. A mutation left the table, ui and storage tests green. This became TASK-5.5 AC#6 (judge J-1-02).
- MINOR, `tests/playtest/runner.test.ts:667`: the restart at level 1 after a violation is untested. Only the restart after a finish is asserted. The judge verified the behaviour is correct (J-1-03).

## How to try it
- `npm test` and `npm run typecheck`.
- `TLH_SLOW_TESTS=1 npx vitest run tests/playtest/sit-and-go-levels.acceptance.test.ts`
- `npm run playtest -- --game sng --size 9 --hands 10000 --seed 7`
- Replay a later-level hand with `--replay-code <words> --game sng --level 3`.
- In the app: New game, Sit-and-go, 2 players. The header limits go from 20/40 to 30/60 at hand 11.

## Run metrics
Questions 4 (auto-accepted) · assumptions 7 (A-1 to A-7) · review rounds 1 · judge rounds 1 · gate runs 1 · escalations 0 · build blocks 1 · changed lines 847 across 17 files (budget 14 files and 750 lines, a warning only).

## Known limitations and follow-ups
- The Session Report header and the Home snapshot header show the starting limits 20/40 for a sit-and-go (SC-1, A-4). This is a possible later story and is not tracked.
- The playtest `Table:` line names the starting limits only (Q-2).
- The `nextHand` stakes-update test gap is now TASK-5.5 AC#6.

Not tracked:
- J-1-03: the violation-restart test gap is below the value bar.
- SC-2: stale level-1 comments in locked e2e specs.

## Lessons for the factory (proposals — not applied)
- The spec's seed re-check (§3) predicted the code impact but missed that two locked e2e seeds would fail at higher levels. This cost a build block and an unlock round. Proposal: when a story changes game rules, have the spec run every locked e2e and acceptance seed that deals sit-and-go hands, and list the needed re-pins up front.
- The e2e helper can't click a "Call all-in N" button. Any seed where the user faces a short call breaks the helper. This did not cause a failure in this story beyond the re-pins, so it is not tracked as a follow-up.
- Scope came in at 17 files and 847 lines against a budget of 14 and 750. The unlocked tests and records account for the overrun. Proposal: count unlocked re-pins and lock records in the budget at spec time.
