---
id: doc-312
title: 'TASK-16.4: TAG semi-bluffs draws on the flop and turn'
type: other
created_date: '2026-12-15T05:38:00Z'
updated_date: '2026-12-15T05:38:00Z'
---
# TASK-16.4: TAG semi-bluffs draws on the flop and turn

Status: Done · Completed: 2026-12-14 · Epic: TASK-16 — Play against bots that bluff · Milestone: m-5 · Requirements: REQ-110 (110.1-110.6, 110.8, 110.11, 110.12; REQ-111.1/.6 measured only) · Branch: doit/TASK-16.4

## What was asked
TAG never bluffed a draw, so on draw-heavy boards its bets and raises always meant a made hand. This story adds the third bluff rule, the semi-bluff, for TAG only. On the flop or turn, holding a Draw (flush draw or open-ender, no pair), with at most 2 live opponents and no earlier check of its own on the street, TAG replaces a value check (no one has bet) with a bet. It replaces a value call or fold (facing exactly one bet) with a raise. One seeded roll must come in below the probability authored in `tag.json`. There is no fold-chance condition (REQ-110.4). Eight ACs, covered by SPEC-01..SPEC-13 in doit/TASK-16.4/spec.md.

## Assumptions made without asking — please review
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| A-1 | "Raise of a single bet" means exactly one bet or raise record on the street. A short all-in counts as a bet. If no legal raise exists (cap, everyone all-in) the rule does not fire. | yes | REQ-110.1 wording; same counting as `BetRecord.betsOnStreet` | Count only full bets |
| A-2 | A value fold facing one bet may become the raise. A value check becomes only a bet. A value bet or raise is never touched (REQ-110.5). | yes | AC#2 text | Replace only calls |
| A-3 | REQ-110.2 is enforced inside `semiBluffTrace` via `checkedThisStreet`. The c-bet and river rules cannot fire after the bot's own check, so they are unchanged. | yes | `bluff.ts` rule conditions | Add the check to all three rules |
| A-4 | Dispatch: river → river bluff; flop → c-bet, then semi-bluff if the c-bet did not fire; turn → semi-bluff. Each decision draws at most once. | yes | Keeps the two existing rules byte-identical | One merged flop rule |
| A-5 | Rule id and trace reason are `semi-bluff`. The trace carries `breakEvenFoldRate`. `foldChance` is null. | yes | Existing `BluffTrace` variant | n/a |
| A-6 | Live opponents = other seats not folded, all-in included. | yes | Consistency with the other rules | Exclude all-in |
| A-7 | Without `options.random` TAG never semi-bluffs. | yes | Same as TASK-16.1 A-6 / TASK-16.3 A-7 | n/a |
| A-8 | AC#4 "Draw on the river: semi-bluff not used" means no decision has a `semi-bluff` trace on the river. The river bluff may still fire for a missed draw. | yes | REQ-110.1 counts Draw as a river-bluff class | n/a |

## Clarifications and decisions
- Q-1 (auto-accepted, recommended): TAG semi-bluff probability **0.3**. Mixed TAG aggression is 62.8 against the 66 ceiling, which leaves 3.2 points for TASK-16.5's factors. HU c-bet is 69.9% and river-bluff share 10.1%. The user seat is 1.61 BB/100. The alternatives were 0.4 (TAG aggression 63.1, user 1.50) and 0.2 (fewer than 600 semi-bluffs per 20k hands).
- Q-2 (auto-accepted, recommended): re-pin 7 locked tests and fix 1 unlocked unit test (listed below). No assertion was removed or loosened.
- D-2: new `semiBluffTrace` plus `checkedThisStreet`. `continuationBetTrace`, `riverBluffTrace` and `riverBluff` are unchanged.
- D-3: re-pins of TAG flop/turn expectations use an independent oracle (below), so exact equality is kept and the pins fail if the rule is wrong.

## What was built
- `src/bots/style.ts` — `BLUFF_RULES = ['river-bluff', 'continuation-bet', 'semi-bluff']`. This is the whole parser change.
- `src/bots/bluff.ts` — `BLUFF_REASON['semi-bluff']`, `checkedThisStreet(view)`, `semiBluffTrace(view, value, style, random)`. `bluffTrace` now dispatches: flop is c-bet then semi-bluff, turn is semi-bluff, river is river bluff.
- `src/bots/tag.ts` — doc comment only.
- `src/bots/styles/tag.json` — `semi-bluff` entry, probability 0.3, with a justification of at least 10 words.
- `semiBluffTrace` fires only when all hold, in this order: flop or turn; no own check this street; zero bets and a value check with a legal bet, or exactly one bet and a value call/fold with a legal raise; the rule exists in the style file; `classifyCombo` is `draw`; at most 2 live opponents; and one `drawDeviation` roll succeeds. The move is the legal bet or raise, with trace `{ reason: 'semi-bluff', breakEvenFoldRate }`.
- `tests/bots/semi-bluff.acceptance.test.ts` (new, 10 tests, 85 asserts, locked) and the SPEC-11 case in `tests/bots/style.test.ts`.
- `tests/support/semi-bluff-oracle.ts` (new) — `expectedSemiBluffMove(view, value, seed)`, written from REQ-110.1/.2/.3/.5. It reads the probability from raw `tag.json` and the seed's first draw. It never imports `semiBluffTrace`, `bluffTrace` or `decideTag`. Composed as `expectedSemiBluffMove(view, street === 'flop' ? expectedFlopMove(view, advice, seed) : advice, seed)`.

### Locked re-pins (each commented `// TASK-16.4:`; no assertion removed or loosened)
| Test | Owner | Change |
|---|---|---|
| `river-bluff.acceptance` | TASK-16.1 | AC#7 problem list gains the semi-bluff entry |
| `tag-mixing.acceptance` | TASK-6.2 | river → `riverBluff`; flop/turn via the oracle |
| `tag-short-handed.acceptance` | TASK-7.37 / 7.46 | same expression with `engine` |
| `continuation-bet.acceptance` | TASK-16.3 | REQ-110.5 playtest compares with the semi-bluff oracle |
| `maniac.acceptance` | TASK-6.4 / 6.25 | examples A, D, E, H: moved points, codes, seeds |
| `games.acceptance` | TASK-1.16 | AC#7 seed 47 → 48 |
| `lone-fold-stats.acceptance` | TASK-15.2 | hand-3 replay words → `[0x9e3779b9, 1, 2, 103]`; v1.0.0 fixture untouched |

Unlocked fix: `tests/table/bot-turn.test.ts` later-streets loop now uses the seeded `decideTag(next.view, { random: botRandom(next.seed) })`, as `stepBot` does. No change under src/advice, engine, table, playtest, ui, package.json or CI. No storage or format change.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01 | AC#1 | acceptance + judge holdout (400 seeds) | PASS | bets 4 exactly when first roll < 0.3; break-even 4/24; one draw |
| SPEC-02 | AC#2 | acceptance + holdout | PASS | value call and value fold both become raise 16; break-even 16/42 |
| SPEC-03 | AC#3 | acceptance + holdout | PASS | two bets: value move for every seed |
| SPEC-04 | AC#4 | acceptance + holdout | PASS | Air, pair, gutshot and river Draw never get a semi-bluff trace |
| SPEC-05 | AC#5 | acceptance | PASS | fold share 0 still bets/raises |
| SPEC-06 | AC#6 | acceptance + 40k-hand replay | PASS | no check-raise bluff; rule returns on the next street |
| SPEC-07 | AC#7 | acceptance | PASS | 3 live opponents → value move |
| SPEC-08 | AC#8 | acceptance + style.test | PASS | tag.json parses; copy without justification rejected |
| SPEC-09/10 | REQ-110.5/.11 | playtest + harness record | PASS | judge's oracle replay below |
| SPEC-11..13 | parser, re-pins, playtest | unit, full suite, playtest | PASS | see below |

- `npm run lint`, `npm run typecheck`: clean. `npm test`: 545 files passed (12 skipped), 2152 tests passed (69 skipped), coverage lines 91.43%, golden suite unchanged. `npm run e2e`: 900 passed, 48 skipped, 0 failed. Gates build-1 and fix-2: PASS.
- Judge round 1, verdict PASS, no failed items. Its independent oracle replayed every flop and turn decision of the all-TAG 6-max run (seed 42, 20,000 hands, 40,344 decisions). No value bet or raise was replaced and there was no check-raise bluff. All 598 roll-below Draw spots played the legal bet or raise. The only other differences were 1,676 Air c-bets by the preflop raiser. There were 0 mismatches.
- `npm run test:slow`: 134 tests, 133 passed. Only `check-styles-three-seats` fails (3-seat TAG aggression 62.1, needs > 65; owned by TASK-16.7, file unedited). The two TASK-16.7 short-handed WTSD checks now pass (3 seats 41.7, 4 seats 41.5, limit 42). Mixed style-bands TAG aggression is 62.8 / 62.6 / 62.8 (seeds 42, 7, 1234).

### Mixed 6-max `--check-styles` (seed 42, 100,000 hands, exit 0, 0 invariant violations)
| Figure (VPIP / PFR / aggression) | Before (TASK-16.3) | After (p 0.3) |
|---|---|---|
| TAG | 18.8 / 14.4 / 61.7 | 18.8 / 14.4 / 62.8 (band 45-66) |
| Calling station | 59.7 / 7.1 / 17.2 | 59.7 / 7.1 / 16.9 |
| Maniac | 55.6 / 53.0 / 82.0 | 55.6 / 53.0 / 81.4 |
| Rock | 8.4 / 7.0 / 49.6 | 8.4 / 7.0 / 49.3 |
| Ended at showdown | 40,027 | 39,864 |
| User seat BB/100 | 1.64 | 1.61 (CI 0.68 to 2.53) |

All-TAG 6-max (seed 42, 20,000 hands): HU c-bet rate 69.9% (4,588 / 6,559), river-bluff share 10.1% (407 / 4,028), semi-bluffs flop bet / flop raise / turn bet / turn raise = 180 / 52 / 306 / 60, aggression 61.8.

## Review
Code review round 1: no blocker or major findings. Security review skipped (pure bot logic, style data and tests; no storage, network or dependency change).

### Non-blocking review notes (deliberately not fixed)
- NIT `src/bots/bluff.ts:186`: `semiBluffTrace` writes the literal `'semi-bluff'` instead of `BLUFF_REASON['semi-bluff']`. This was a recorded builder deviation, because `BLUFF_REASON`'s value type is the wide `BluffReason` union. Behaviour is identical. The map entry is used only for the `Record` type.

## How to try it
- `npx vitest run tests/bots/semi-bluff.acceptance.test.ts`
- `npm run -s playtest -- --hands 100000 --seed 42 --size 6 --lineup mixed --check-styles`
- `npm run test:slow` (opt-in; expect only `check-styles-three-seats` to fail until TASK-16.7).

## Run metrics
Questions 2 (auto-accepted) · assumptions 8 spec-time (state.json counter 0) · review rounds 1 · judge rounds 1 · gate runs 2 · escalations 0 · sendbacks 0 · changed lines 621 (gate) across 15 files.

## Known limitations and follow-ups
- [trainer] `check-styles-three-seats` (3-seat TAG aggression 62.1, needs > 65) still fails. It is already owned by TASK-16.7, which should now also expect the two short-handed WTSD checks to pass. No new task.
- [trainer] TASK-16.5 scare-card and acting-last factors multiply every rule's probability. Keep Mixed TAG aggression (now 62.8) at or under 66. This is already part of TASK-16.5's scope.
- Not tracked (below the value bar): the `BLUFF_REASON` literal NIT is cosmetic with identical behaviour.

## Lessons for the factory (proposals — not applied)
- Each new bluff rule (TASK-16.1, 16.3, 16.4) moves the same family of locked fixtures (maniac examples, games seed, lone-fold replay words, tag-mixing). Proposal: the spec step could prototype the full suite up front, as it did here, and the spec template could keep a "known fixture families" checklist so the re-pin list is complete at approval. The spec prototype already predicted all 8 edits exactly here, so nothing went wrong this run.
