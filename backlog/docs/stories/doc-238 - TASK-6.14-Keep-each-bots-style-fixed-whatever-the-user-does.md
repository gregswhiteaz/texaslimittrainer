---
id: doc-238
title: 'TASK-6.14: Keep each bot''s style fixed whatever the user does'
type: other
created_date: '2026-11-30T09:45:00Z'
updated_date: '2026-11-30T09:45:00Z'
---
# TASK-6.14: Keep each bot's style fixed whatever the user does

Status: Done · Completed: 2026-11-30 · Epic: TASK-6 — Face distinct opponents · Milestone: m-2 · Requirements: REQ-029 (REQ-029.1) · Branch: doit/TASK-6.14

## What was asked
A bot's style parameters must stay the same for the whole session, whatever the user does. Two acceptance criteria:
1. Two Mixed playtests with opposite user strategies (always calls vs always folds or checks) leave every bot's style parameters identical and equal to its style file.
2. A bot decision point evaluated at hand 1 gives the same action after a long run in which the user raised at every opportunity.

Spec: doit/TASK-6.14/spec.md. Bots already behaved this way (styles parse once at module load and nothing adapts). The gap was that the parsed data was only read-only at compile time, so this story enforces it at runtime and proves it.

## Assumptions made without asking — please review
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| A-1 | "Immutable for the session" is enforced by deep-freezing in `parseStyle`. Maps and Sets keep real instances but get non-enumerable throwing `set`/`add`/`delete`/`clear` own properties, then are frozen. Error: `TypeError('Bot style data is fixed for the session (REQ-029.1)')`. | yes | `Object.freeze` alone does not stop `Map.prototype.set`. Real Map/Set keeps the six locked `parseStyle(...).toEqual(<STYLE>)` tests green. | Remove the freeze helpers in `src/bots/style.ts`. |
| A-2 | AC#1 strategies: "always calls" = call if legal else check; "always folds or checks" = check if legal else fold. AC#2 "raised at every opportunity" = first legal of raise, bet, call, check. | yes | Literal reading; fold is illegal when a check is free, and raise is impossible at the cap. | Change the policy in the test. |
| A-3 | AC#1 uses 300 hands per run, seed 14, 6 seats, Mixed lineup. "Style parameters" = the parsed style constant per style, snapshotted after every hand for every bot seat, compared across runs and with a fresh parse of the file read from disk. | yes | Fits the normal suite (about 2 s). All seats of a style share one constant. | Raise hand count. |
| A-4 | AC#2 decision points = every bot decision in hands 1 to 3 of a seed-14 Mixed session (33 points, all four styles), re-evaluated after the long run through both `seatStylesPolicyFactory` (playtest) and `handleAdviceRequest({kind:'bot'})` (worker). The long run is 500 hands in the normal suite and 5,000 with `TLH_SLOW_TESTS=1`. | yes | Hand 1 alone may not reach every style; two paths cover the real code. | Hand 1 only; one path. |

## Clarifications and decisions
No questions were asked (Q&A file: no ask items). D-2 (from the spec): the literal 5,000-hand run is opt-in slow; every push runs 500.

## What was built
- `src/bots/style.ts`: `parseStyle` now returns deeply frozen `BotStyleData`. Plain objects and arrays are `Object.freeze`d. The `mixedSpots` Map and each `RangeSpot.hands` Set get throwing mutators (`freezeCollection`, `refuseWrite`) and are frozen. A doc line on `BotStyleData` states the rule. Values, validation and signatures are unchanged.
- `tests/bots/fixed-styles.acceptance.test.ts` (new): AC#1 and AC#2 (SPEC-01 to SPEC-03).
- `tests/bots/style-frozen.test.ts` (new): deep freeze, every write throws, values and reads unchanged (SPEC-04, SPEC-05).
- `package.json`: acceptance file appended to `test:slow`.
- No bot decision, advice, playtest or app code changed. No new dependencies.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01 | AC#1 | Two 300-hand runs; 1,500 snapshots equal across runs and to a fresh disk parse; all four styles present | PASS | fixed-styles test; judge holdout deep walk found no unfrozen reachable object |
| SPEC-02 | AC#2 | 33 decision points re-evaluated after always-raise run, both decision paths | PASS | Passed at 500 and at 5,000 hands (about 11.7 s). Judge holdout: two bots adapting via module state both failed this test |
| SPEC-03 | slow listing | `test:slow` ends with the new file | PASS | package.json |
| SPEC-04/05 | freeze mechanism, values unchanged | style-frozen unit test | PASS | 37 asserts; existing `toEqual(<STYLE>)` tests pass unedited |
| SPEC-06 | behaviour unchanged | 10,000-hand Mixed playtest vs main | PASS | byte-identical, sha1 2451ef8f393521128fc7e1762b1f4efb6ab246af, 0 invariant violations |
| SPEC-07 | quality gates | `npm test`, lint, typecheck, format | PASS | 1775 passed, 66 skipped (opt-in); 428 files passed, 11 skipped; coverage 90.52% statements |

Judge round 1: PASS 7/7, test integrity PASS. Mutation checks: reverting style.ts makes the freeze test fail; two adaptive-bot mutants make AC#2 fail. Gate run: 1 (PASS).

## Review
One round, no blocking findings. Code review rubric all pass; security review had no findings.

### Non-blocking review notes (deliberately not fixed)
- NIT `ac1-only-sees-shared-constant` (fixed-styles.acceptance.test.ts:106): AC#1 reads only the shared style constants, so a bot that adapts through other module state would pass AC#1. AC#2 catches that, and the judge proved it with mutants. Optional one-line comment not added.
- Security note: `Map.prototype.set.call(map, ...)` bypasses the shadowed mutators. Only in-bundle code could do this and style data has no attacker-controlled source, so the guard protects against bugs, not attackers.

### Build deviations (accepted on review)
- AC#2 stores `step.action` directly as the baseline, because the spec's mention of `toAction` did not fit the type.
- Change size is 384 lines against a 320-line budget, mostly in the acceptance test.

## How to try it
- `npm test` (includes both new files; AC#2 runs 500 hands)
- `TLH_SLOW_TESTS=1 npx vitest run tests/bots/fixed-styles.acceptance.test.ts` (5,000-hand AC#2)
- `npm run -s playtest -- --hands 10000 --seed 42 --lineup mixed` (should match main output)

## Run metrics
Questions 0 · assumptions 4 · review rounds 1 · judge rounds 1 · gate runs 1 · escalations 0 · sendbacks 0 · changed lines 384 (4 files).

## Known limitations and follow-ups
- Out of scope: REQ-029.2 and REQ-029.3 (already covered by TASK-6.1/TASK-7.32 and TASK-6.20); `continueMemo` in ranges.ts (pure cache).
- No follow-ups.
- Not tracked: the NIT and the security note above (covered by AC#2 and not attacker-reachable).

## Lessons for the factory (proposals — not applied)
- The line budget (320) was exceeded by 64 lines, all in the test file; estimate acceptance-test size more generously in specs that need two scenario runs plus re-evaluation harness.
- The spec named a helper (`toAction`) that did not fit the type; spec authors should check helper signatures before naming them.
