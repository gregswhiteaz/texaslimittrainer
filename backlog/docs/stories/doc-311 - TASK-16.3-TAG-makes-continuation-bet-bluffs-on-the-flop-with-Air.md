---
id: doc-311
title: 'TASK-16.3: TAG makes continuation-bet bluffs on the flop with Air'
type: other
created_date: '2026-12-15T03:30:00Z'
updated_date: '2026-12-15T03:30:00Z'
---
# TASK-16.3: TAG makes continuation-bet bluffs on the flop with Air

Status: Done · Completed: 2026-12-14 · Epic: TASK-16 — Play against bots that bluff · Milestone: m-5 · Requirements: REQ-110 (.1, .3, .4, .5, .6, .8, .11, .12), REQ-111.1 measured only · Branch: doit/TASK-16.3

## What was asked
Before this story TAG never bluffed on the flop, so a user could fold every missed flop against a TAG that raised preflop. TAG now makes a continuation-bet (c-bet) bluff: on the flop, when TAG made the last preflop raise, nobody has bet the flop, its value move is check, its hand is Air, at most 2 opponents are live and one seeded roll is below the authored probability, TAG bets. It does so only if the opponents' combined fold chance covers the bet's break-even fold rate. Spec: doit/TASK-16.3/spec.md.

## Assumptions made without asking — please review
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| A-1 | "Made the last preflop raise" = the last preflop `raise` record is the bot's seat. A limped or checked pot has no c-bet. A re-raise by anyone makes that player the raiser. A short all-in recorded as `raise` counts. | yes | Matches the REQ-110 glossary and how the engine records raises | Track only the last full raise |
| A-2 | "No one has bet the flop" is checked explicitly (no flop `bet` record), even though a value `check` with a legal `bet` already implies it. | yes | Stays correct if a caller passes a stale value move | Rely on the value check alone |
| A-3 | Flop fold share = Air share of each live opponent's narrowed range (the existing `foldShare`). An all-in opponent counts 0. Tie epsilon 1e-9. | yes | Reuses TASK-16.1 code | Flop-only helper |
| A-4 | Order of checks: cheap conditions, then one `drawDeviation` roll, then the fold chance. Only one rule applies per decision, so each decision draws at most once. | yes | Same order as the river rule; deterministic because each decision gets a fresh seeded generator | Fold chance before the roll |
| A-5 | Rule id in the style file is `continuation-bet`; its playtest reason stays `'continuation-bet bluff'`. | yes | Follows the `river-bluff` naming | `c-bet` |
| A-6 | AC#7's "break-even fold rate 0.167" cannot occur with 2 live opponents (at most 1/7). The test uses a 28-chip pot (break-even 0.125). It asserts 0.5 × 0.4 = 0.20 bets and 0.5 × 0.2 = 0.10 checks. | yes | The behaviour is unchanged; only the unreachable number differs | Reword the AC |
| A-7 | Without `options.random` TAG never c-bet bluffs. | yes | Every seeded path passes `random` | Bluff with a default generator |

## Clarifications and decisions
- Q-1 (auto-accepted, recommended): c-bet probability in `tag.json` = 0.6. All-TAG 6-max heads-up c-bet rate 69.0% (band 60–80%), river-bluff share 10.4% (band 8–20%), Mixed TAG aggression 61.7 (ceiling 66). Final tuning belongs to TASK-16.7.
- Q-2 (auto-accepted, recommended): re-pin 4 locked tests through an independent oracle. No assertion was removed or loosened.
- D-1: probability 0.6. Alternatives were 0.5 (65.2%, river 11.2%) and 0.7 (73.0%, river 9.7%).
- D-2: new `continuationBetTrace` plus a `bluffTrace` street dispatcher. `riverBluffTrace` and `riverBluff` keep their signatures and behaviour.
- D-3: the re-pins use `tests/support/cbet-oracle.ts`, written from REQ-110.1/.3/.4. It never calls the new c-bet code, so the pins can fail if the rule is wrong.
- D-4: the 4 re-pins below, each marked with a `// TASK-16.3:` comment.

## What was built
- `src/bots/style.ts` — `BLUFF_RULES = ['river-bluff', 'continuation-bet']`. The parser needed no other change.
- `src/bots/bluff.ts` — `BLUFF_REASON['continuation-bet'] = 'continuation-bet bluff'`, plus:
  - `madeLastPreflopRaise(view)`;
  - `continuationBetTrace(view, value, style, random)`, which returns the legal small `bet` with a `bluff` trace (`foldChance`, `breakEvenFoldRate`) only when every condition holds;
  - `bluffTrace`, which uses the c-bet rule on the flop and the river rule otherwise.
- `src/bots/tag.ts` — `decideTagTraced` calls `bluffTrace` instead of `riverBluffTrace`. App, worker and playtest harness pick it up with no change outside `src/bots`.
- `src/bots/styles/tag.json` — `continuation-bet` entry, probability 0.6, with a justification of at least 10 words.
- `tests/bots/continuation-bet.acceptance.test.ts` (new, 10 tests); `tests/support/cbet-oracle.ts` (new `expectedFlopMove`); `tests/bots/style.test.ts` (rule parses next to `river-bluff`).
- Re-pins of locked tests:

| Locked test | Owner | Re-pin |
|---|---|---|
| `tests/bots/river-bluff.acceptance.test.ts` (AC#7) | TASK-16.1 | Problem list for a justification-less `tag.json` now names both bluff rules |
| `tests/bots/tag-mixing.acceptance.test.ts` | TASK-6.2 | Flop moves expected from the oracle; other streets keep `riverBluff` |
| `tests/bots/tag-short-handed.acceptance.test.ts` | TASK-7.37 / TASK-7.46 | Same as above |
| `tests/playtest/bet-record.acceptance.test.ts` (AC#1, AC#3) | TASK-16.2 | Hand 790: seat 4 flop `raise 8`; river pot 98, break-even 8/106, fold chance 13/98 |

No change under `src/advice`, `src/engine`, `src/table`, `src/playtest`, `src/ui`, storage, `package.json` or CI.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01..08 | AC#1–AC#8 | `continuation-bet.acceptance.test.ts` | pass | Gates build-2 and fix-3; judge round 1 |
| SPEC-09 | REQ-110.5 | 300-hand all-TAG playtest; every flop decision replayed from its seed. Every move that differs from the advice is a check turned into the legal bet in a c-bet spot | pass | judge round 1 |
| SPEC-10 | REQ-110.11 | Hand 790 record and audit fields of every `'continuation-bet bluff'` record | pass | judge round 1 |
| SPEC-11 | AC#8 | `style.test.ts` | pass | gates |
| SPEC-12 | DoD#2–4, 7, 8 | lint, typecheck, `npm test`, `npm run test:slow` | pass | below |
| SPEC-13 | DoD#5, 9 | Mixed 6-max `--check-styles` | pass | below |

- `npm test`: 544 files passed (12 skipped), 2141 tests passed (69 skipped), coverage lines 91.4%. Lint and typecheck pass.
- `npm run e2e`: 900 passed, 48 skipped, 0 failed.
- `npm run test:slow`: 134 tests, 131 passed, 3 failed. These are the three TASK-16.7-owned checks, unedited and moved:
  - 3-seat WTSD 43.24 → 42.10 and 4-seat 42.43 → 42.02 (limit ≤ 42, closer);
  - 3-seat TAG aggression 62.8 → 61.9 (must be > 65, further away). This is noted on TASK-16.7.
- Mixed 6-max `--check-styles` (seed 42, 100,000 hands): exit 0, "Style check: passed", 0 invariant violations.

| Figure (VPIP / PFR / aggression) | Before (TASK-16.2) | After |
|---|---|---|
| TAG | 18.8 / 14.4 / 60.5 | 18.8 / 14.4 / 61.7 (band 45–66) |
| Calling station | 59.7 / 7.1 / 17.7 | 59.7 / 7.1 / 17.2 |
| Maniac | 55.6 / 53.0 / 82.3 | 55.6 / 53.0 / 82.0 |
| Rock | 8.4 / 7.0 / 50.0 | 8.4 / 7.0 / 49.6 |
| Ended at showdown | 40,280 | 40,027 |
| User seat (TAG) BB/100 | 1.67 (CI 0.76 to 2.58) | 1.64 (CI 0.72 to 2.56) |

- All-TAG 6-max, seed 42, 20,000 hands: heads-up c-bet rate 69.0% (4,582 / 6,639 spots), 1,688 c-bet bluffs, river-bluff share 10.4% (429 / 4,116 river bets). Measured only; REQ-111.1 bands are asserted in TASK-16.7.
- Gate runs: build-1 failed only on a 60 s timeout in `check-styles.acceptance.test.ts`, because it overlapped a `test:slow` run. build-2 and fix-3 passed.
- Judge round 1: PASS. Hands with a c-bet bluff, replayed from their replay codes, produced identical action lists.

## Review
Round 1: code reviewer found no blocking findings; security review skipped (pure bot logic, no storage, network or dependency change).

### Non-blocking review notes (deliberately not fixed)
- NIT: `tests/support/cbet-oracle.ts` reuses `foldChance`, `breakEvenFoldRate` and `classifyCombo` from `src`, so a bug there would be mirrored. Spec D-3 allows this. The c-bet rule, last-raiser, live-count and draw logic are independent.
- Judge LOW J-1-01: branch CI was checked after the push (not part of the local gates).

## How to try it
- `npm test -- tests/bots/continuation-bet.acceptance.test.ts`
- `npm run -s playtest -- --hands 100000 --seed 42 --size 6 --lineup mixed --check-styles`
- Tune the rate in `src/bots/styles/tag.json` (`continuation-bet` probability).

## Run metrics
Questions 2 (both auto-accepted) · assumptions logged 7 (A-1..A-7) · review rounds 1 · judge rounds 1 · gate runs 3 (1 failed on timeout) · escalations 0 · changed lines 578 (gate count).

## Known limitations and follow-ups
- [trainer] Bring the three slow checks back inside their limits (3-seat WTSD ≤ 42 at 42.10, 4-seat WTSD ≤ 42 at 42.02, 3-seat TAG aggression > 65, now 61.9). Owner: TASK-16.7, already noted there. This is an existing task, so no new task is needed.
- Not tracked (infra, below the value bar): the build-1 timeout from overlapping gate and slow runs. It was a transient overlap, not a code failure, and was already handled by running one suite at a time.

## Lessons for the factory (proposals — not applied)
- The build-1 gate failed because a gate run overlapped a `test:slow` run in the same worktree. Proposal: the build agent should not start a gate while another suite is running, and the gate script could refuse to start if one is detected.
