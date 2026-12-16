---
id: doc-322
title: 'TASK-16.10: Playtest audit checks every recorded bluff against the bluff rules'
type: other
created_date: '2026-12-16T00:56:00Z'
updated_date: '2026-12-16T00:56:00Z'
---
# TASK-16.10: Playtest audit checks every recorded bluff against the bluff rules

Status: Done (pending merge) · Completed: 2026-12-15 · Epic: TASK-16 — Play against bots that bluff · Milestone: m-6 · Requirements: REQ-110 (.1, .2, .3, .4 v1.4, .5, .11) · Branch: doit/TASK-16.10

## What was asked
Every `--check-styles` playtest run should audit each bluff the harness recorded (TASK-16.2 bet records). The audit recomputes from the hand log what it can. It checks the REQ-110 bluff conditions, which are bluff type, hand class, live opponents, no check-raise, fold chance against break-even, and value decision. It prints `Bluff audit: <n> bluffs audited, <v> violations`. Each broken condition adds a line naming the hand, the player action and the condition, and the run exits 1. Spec: doit/TASK-16.10/spec.md.

Acceptance criteria:
- AC#1: the Mixed 6-max 100,000-hand run reports the audited count and 0 violations, exit 0.
- AC#2: an injected TAG river bluff with 3 live opponents, or a c-bet bluff with a Pair, exits 1 naming the hand and the condition.
- AC#3: an injected pure bluff below its break-even fold rate names the fold-chance condition.
- AC#4: an injected bluff after a check on the same street names the check-raise condition.
- AC#5: an injected bluff whose value decision was a bet, or a bluff-rule decision that was a fold or call, names the value-decision condition.

## Assumptions made without asking — please review
Autopilot ran this story. Q-1 and Q-2 were AUTO-ACCEPTED (the recommended options). They are not user decisions. Assumptions A-1 to A-10 and the deviation below were also accepted without the user.

| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| Q-1 (auto-accepted) | The audit runs inside every `--check-styles` run, and violations fail the style check (exit 1). No new flag. | yes | A 100k run had 0 violations, so no existing check run changes exit code. | Gate behind a new `--audit-bluffs` flag in `cli.ts` |
| Q-2 (auto-accepted) | Output text: summary `Bluff audit: <n> bluffs audited, <v> violations` after the `Bluff limits:` lines. Violations are `Bluff audit violation: hand <h>, player action <a>, seat <s> <style> <reason>, <condition> condition: <detail>`. | yes | Keeps the locked line-order and `Outside band:` filters intact. | Change `auditViolationText` / `bluffAuditLines` and the help clause |
| A-1 | Only hands with no invariant violation and a result are audited. | yes | A stopped hand's log is incomplete. | Audit them too |
| A-2 | "Recorded bluff" = a record whose reason is not `value`. Value records are not audited. | yes | AC wording. | Audit value records too |
| A-3 | Re-derived from the log: seat, street, action, style, hand class, live opponents, bets on street, checked this street, last preflop raiser, break-even rate. Taken from the record: value decision and fold chance. | yes | The bot's private view isn't available to the audit. | Recompute only the listed items |
| A-4 | Per-style conditions reuse `src/bots/bluff.ts` and the style data (`maxBluffOpponents`, `needsFoldChance`, `semiBluffMayRaise`, rule probability > 0). The Maniac's river bluffs and c-bets are exempt from the fold-chance condition (REQ-110.4 v1.4). | yes | Respect the per-style rules already built. | REQ-110 conditions only |
| A-5 | `playHand` also records a traced decision with a non-null bluff whose action is not a bet or raise. `BluffCheck.add` skips it, so tallies are unchanged. | yes | AC#5 needs a "bluff-rule decision that was a fold or call" to reach the audit. Real bots never produce one. | A separate seam for bluff traces |
| A-6 | One violation line per broken condition per record. A record that doesn't fit the log gives only a `record` line. A non-bet bluff gives only `value-decision`. | yes | Precise messages, no cascades. | First broken condition only |
| A-7 | At most 20 violation lines, then `Bluff audit: <k> more violations not listed`. | yes | A systematic bug would print tens of thousands of lines. | List all |
| A-8 | No new 100,000-hand test. AC#1 is covered by a fast 3,000-hand test, the 100k CLI run recorded below, and the existing locked slow test `rock-bluff-profile.acceptance.test.ts` (same command, exit 0 required). | yes | Slow tests stay opt-in. | Add a new slow test (about +200-300 s) |
| A-9 | Fold-chance ties use the bots' tolerance (`foldChance + TIE_EPSILON < breakEven`). The recomputed break-even rate must match the record within 1e-9. | yes | Same rule as the bots. | Exact comparison |
| A-10 | Injection tests use Mixed 6-max seed 42 with wide bands, inject once at the first matching TAG spot, and grow from 600 to 3,000 hands until injected. | yes | Real hand logs exercise the recomputation. | Hand-built fixtures |
| Deviation (approved by autopilot, not the user) | Per-style conditions (style-rule, live-opponent limit, needs-fold-chance) use the style on the bet record, not the style from the hand log. Spec §5 step 3 said to use log values. SPEC-09 needs the record style: a Maniac bluff into 3 opponents relabelled TAG must give `record` plus `live-opponents`. | yes | A mismatch always also yields a `record` violation, so a mislabelled bluff can't pass silently. The reviewer and judge found it sound. | Switch `bluff-audit.ts` to the log style and adjust SPEC-09 |

## Clarifications and decisions
- Q-1 and Q-2 were auto-accepted by autopilot (see the table). Full text in doit/TASK-16.10/qa.md.
- D-1: new module `src/playtest/bluff-audit.ts`, separate from `bluff-check.ts`, which holds the figures.
- D-2: stable condition ids: `record`, `style-rule`, `bluff-type`, `hand-class`, `live-opponents`, `check-raise`, `fold-chance`, `value-decision`.
- D-3: the audit fails the run through `extraOutside`, so no new exit path is needed.
- Scope note: "unrecorded bluffs" (value records whose value decision differs from the action) are not audited. At spec time 0 were measured in the 100k run. It is below the value bar and has no follow-up.

## What was built
- `src/playtest/bluff-audit.ts` (new): `auditBluff(record, hand)` returns one violation per broken condition and never throws. `BluffAudit` is fed like `BluffCheck` (`onBet`, then `add(hand)`) and skips violating hands. `bluffAuditLines` gives the summary and the capped violation lines.
- `src/playtest/cli.ts`: every `--check-styles` run (not replay) feeds a `BluffAudit`. The summary goes into `extraLines` after the `Bluff limits:` lines. Violations go into `extraOutside`, so the run exits 1. The help line gains a clause.
- `src/playtest/runner.ts`, `bet-record.ts`, `bluff-check.ts`: a traced decision with a non-null bluff that is not a bet or raise is now recorded (A-5). `betRecord` throws only for a non-bet/raise action with no bluff. `BluffCheck.add` skips such records.
- `src/bots/bluff.ts`: `TIE_EPSILON` exported (no behaviour change).
- `docs/stats/style-stats.md`: "Bluff audit (TASK-16.10, REQ-110)" paragraph.
- Tests: `tests/playtest/bluff-audit.acceptance.test.ts` (locked), `bluff-audit.test.ts`, `bet-record.test.ts`, `cli.test.ts`.
- Example violation line: `Bluff audit violation: hand 56, player action <a>, seat <s> TAG river bluff, live-opponents condition: 3 live opponents, at most 2`.
- No bot behaviour, UI, storage, network or engine change. No new dependencies.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01 | AC#1 | acceptance, Mixed 3,000 hands and all-TAG 300 hands | PASS | exit 0, 0 violation lines, count equals the non-value records, line placement |
| SPEC-02 | AC#1, DoD#5 | 100k Mixed 6-max seed 42 `--check-styles` | PASS | see figures below |
| SPEC-03 | AC#2 | acceptance, injected TAG river bluff with 3 live opponents | PASS | one exact `live-opponents` line, exit 1 |
| SPEC-04 | AC#2 | acceptance, injected c-bet with a Pair | PASS | one exact `hand-class` line |
| SPEC-05 | AC#3 | acceptance, fold chance at half of break-even | PASS | one exact `fold-chance` line |
| SPEC-06 | AC#4 | acceptance, semi-bluff raise after a check | PASS | one exact `check-raise` line |
| SPEC-07 | AC#5 | acceptance, bluff that replaced a bet, and a bluff rule that called | PASS | `value-decision` lines. The call is not tallied in `Bluffs:` |
| SPEC-08 | AC#1 | acceptance, line placement and non-check runs | PASS | no audit line without `--check-styles`. Sit & Go check run: 0 violations |
| SPEC-09, 10, 11, 12 | AC#2-5 | unit tests | PASS | per-condition and per-style cases, 20-line cap, violating hands skipped, non-bet record not tallied, help line |
| SPEC-13 | DoD#2, #3, #8 | lint, typecheck, `npm test` | PASS locally. Branch CI not run yet | 565 files passed, 12 skipped. 2264 tests passed, 72 skipped |
| SPEC-14 | DoD#5-7, #9 | docs paragraph, no UI/storage/engine change | PASS | judge round 1 |

SPEC-02 figures (judge J-1-02, and the builder's identical run): 100,000-hand Mixed 6-max, seed 42, `--check-styles`, exit 0, about 192 s.
- `Bluff audit: 36032 bluffs audited, 0 violations`
- `Style check: passed`, `Invariant violations: 0`, no `Outside band:` line.
- 36,032 equals the sum of the run's own `Bluffs:` tallies: Maniac 16,421 + 5,042 + 8,277, TAG 2,980 + 1,660 + 1,271, Rock 381. These match the spec-time prototype.
- Style lines (builder run): TAG VPIP 18.8 / PFR 14.4 / AGG 65.2; Calling station 59.7 / 7.1 / 18.6; Maniac 55.6 / 53.0 / 77.7; Rock 8.4 / 7.0 / 50.7.
- Judge holdout audits (in process, clean runs): Mixed 6-max seed 7, Mixed 10-max, Mixed heads-up, all-TAG seed 99, Tough 6-max Sit & Go and Soft 9-max all gave 0 violations. Each audited exactly the non-value record count. Holdout 44/44.

Gates: build #1 FAIL (the builder's own `npm test` held the coverage folder, so the gate's run hit "coverage report directory already in use"; no test failed). Build #2 PASS. Scope 904 changed lines against a budget of 850 (warning only; the fail line is 1700), 11 files.
Judge round 1: PASS. 14 of 14 SPEC items passed, holdout 44/44, integrity PASS. No send-backs.

## Review
Code review round 1: 0 blocking findings. Security review skipped: playtest audit tooling and one exported constant, with no storage, network, URL, HTML, dependency or CI change.

### Non-blocking review notes (deliberately not fixed)
- NIT, `src/playtest/bluff-audit.ts:119`: per-style conditions use the record's style, not the log's. This is the approved deviation. A mislabelled style always also gives a `record` violation. No fix needed.

## How to try it
- Full audit: `npm run -s playtest -- --hands 100000 --seed 42 --lineup mixed --size 6 --check-styles`. It takes about 3 minutes and prints `Bluff audit: 36032 bluffs audited, 0 violations`.
- Quick look: `npm run -s playtest -- --hands 3000 --seed 42 --lineup mixed --size 6 --check-styles`. It audits 1,195 bluffs. It exits 1 only because the Rock's VPIP is under its band at that sample size.
- Tests: `npx vitest run tests/playtest/bluff-audit.acceptance.test.ts tests/playtest/bluff-audit.test.ts`.

## Run metrics
Questions asked 0 (2 auto-accepted) · assumptions logged 10 plus 1 deviation · review rounds 1 · judge rounds 1 · gate runs 2 (1 fail, 1 pass) · escalations 0 · changed lines 904 (budget 850) in 11 files.

## Known limitations and follow-ups
- Branch CI has not run yet (J-1-01). The merge and main's CI come after this document. DoD#8 depends on that run.
- The fold chance and the value decision are taken from the record. The bot's private view isn't available to the audit, so they are not recomputed.
- Unrecorded bluffs (value records whose decision differs from the action) are not audited. 0 were measured, so this is below the value bar.
- Runs without `--check-styles`, and replay mode, are not audited.
- Follow-ups: none. Not tracked (infra, below the value bar): the coverage-folder clash in the gate (below).

## Lessons for the factory (proposals — not applied)
- [infra] Gate build #1 failed because the builder's own `npm test` was still holding the coverage folder. It caused a spurious failure and one wasted gate run. Proposal: tell the builder in the build prompt not to run `npm test` once it has handed off to the gate, or have the gate give vitest its own `--coverage.reportsDirectory`. Not a product bug and no real test failed, so this is not a follow-up task.
- Spec §5 step 3 said "checks use log values" while SPEC-09 needed the record style. The builder caught it and made a recorded deviation. Proposal: the Spec Detective should cross-check each rule step against the matching SPEC-item example for consistency.
- The scope budget (850 lines) was estimated at about 230 lines of code and the build came in at 904. The test files (about 550 lines) were the overrun. Proposal: size the budget from the number of injection tests.
