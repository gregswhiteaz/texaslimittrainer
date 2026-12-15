---
id: doc-320
title: >-
  TASK-16.8: The Maniac bluffs with up to 3 opponents instead of betting any
  hand
type: other
created_date: '2026-12-15T21:01:00Z'
updated_date: '2026-12-15T21:01:00Z'
---
# TASK-16.8: The Maniac bluffs with up to 3 opponents instead of betting any hand

Status: Done (pending orchestrator close) · Completed: 2026-12-15 · Epic: TASK-16 — Play against bots that bluff · Milestone: m-6 · Requirements: REQ-111.3, REQ-111.4, REQ-111.6, REQ-111.8, REQ-110.3, REQ-110.4 (v1.4), REQ-110.6, REQ-110.7 · Branch: doit/TASK-16.8

## What was asked
Replace the Maniac's "check, bet instead" postflop deviation (probability 0.6, any hand) with chosen bluffs. The Maniac uses all three bluff types (river, continuation bet, semi-bluff) with up to 3 live opponents. In the 100,000-hand Mixed 6-max playtest, its river bluffs must be 25-50% of its river bets and its heads-up c-bet rate 80-95%. Probabilities and factors are authored in `maniac.json` with justifications. Its REQ-027 bands (aggression 65-85%) must still hold, and `--check-styles` must fail when a Maniac band is missed. Spec: doit/TASK-16.8/spec.md.

## Assumptions made without asking — please review
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| A-1 | Maniac bluff bands are judged only on `--check-styles` runs with `--lineup mixed`, `--size 6`, `--game cash`. A band table without Maniac bluff bands judges nothing. | yes | REQ-111.3 defines them on the 100k Mixed 6-max playtest; mirrors TASK-16.7 A-1. | Widen the `judged` condition in `src/playtest/cli.ts` |
| A-2 | Style description rewritten: "...bets most of the time when everyone checks to it" becomes "...bluffs often with weak hands and draws when one, two or three opponents are left." Not shown in the app. | yes | Task note. | Restore the old sentence |
| A-3 | The bluff layer runs on the Maniac's value move after its deviations, as a second draw from the same generator. Preflop never bluffs. | yes | Keeps every first-draw pin in the Maniac acceptance tests; TAG does the same. | Apply bluffs to raw advice before deviations |
| A-4 | Under the v1.4 exemption the Maniac's river and c-bet traces still carry `foldChance` and `breakEvenFoldRate` (computed, not checked), so `BluffTrace`, bet records and the report keep their shape. | yes | TASK-16.10's audit can read it. | Make `foldChance` optional |
| A-5 | The 100k AC test runs in-process through `main` (seed 42), is opt-in, and is listed in `test:slow`. | yes | DoD#4 / REQ-117.4. | Run the CLI only |

## Clarifications and decisions
- **Q-1 (parked, user answered "yes", 2026-12-15).** Under REQ-110.4 as written in v1.3 (pure bluff only when fold chance is at least break-even), no `maniac.json` setting met both the Maniac bluff bands and the other styles' REQ-027 bands. Maniac river share topped out at 23.0% (floor 25%), and removing the check-to-bet deviation pushed TAG aggression above 66 and Rock above 55 (spec §3 rows 1-3). The user approved amending REQ-110.4 (baseline v1.4, dream Q-25): the Maniac's river bluffs and c-bets skip the fold-chance check. TAG, Rock and Calling station are unchanged.
- **Chosen settings (D-5):** river 0.8, c-bet 1, semi-bluff 1, scare-card factor 1.3, acting-last factor 1.2. The spec's first choice, row 5 (river 0.6), passed seeds 42 and 7 but failed Rock aggression on seed 1234 (55.4 vs band 55). Row 6 changes only the river probability.
- **Q-2 (auto-accepted).** Locked re-pins, each commented `// TASK-16.8:` with the same check counts and nothing loosened. Files, with the owner task the file was unlocked under:
  - `tests/bots/maniac.acceptance.test.ts` (TASK-6.4, 6.25)
  - `tests/bots/river-bluff.acceptance.test.ts` (TASK-16.1)
  - `tests/bots/continuation-bet.acceptance.test.ts` (TASK-16.3)
  - `tests/bots/semi-bluff.acceptance.test.ts` (TASK-16.4)
  - `tests/bots/bluff-factors.acceptance.test.ts` (TASK-16.5)
  - Three added later:
    - `tests/bots/calling-station-postflop.acceptance.test.ts` (TASK-6.17)
    - `tests/playtest/tag-bluff-profile.acceptance.test.ts` (TASK-16.7)
    - `tests/playtest/check-styles-not-judged.acceptance.test.ts` (TASK-6.31). It now injects a band table without the Maniac's bluff bands, because a 1,000-hand sample cannot judge them. The default-bands run gives river share 54.4% and exits 1.
  - The remaining owners named in qa.md (TASK-16.2, 5.4, 15.2) cover the bet-record, sit-and-go-levels and lone-fold-stats re-pins.
- **Q-3 (auto-accepted, recorded deviation from SPEC-14 "no e2e change").** Three seeded e2e replays with the Maniac seat (Cal) changed result and were re-pinned exactly (assertion counts and exactness kept; unlocked under TASK-3.4, 9.3, 9.1, 15.2):
  - `e2e/next-hand.spec.ts`: winner line `$50` to `$34`.
  - `e2e/review-numbers.spec.ts`: clicks `call,call,call,call` to `call,call,check,call`, and the graded user actions.
  - `e2e/review.spec.ts`: winner line `$50` to `$26`, plus the same hand's pinned review entries (flop and turn now Check/Correct, river Major error), badge colours (red, blue, blue, red) and hand-2 stacks (`$172`, `$148`).
- **Q-4 (auto-accepted).** The gate `base_commit` was bf395feb, before the main merge 9b2d747d, so about 490 merged lines of TASK-16.7 and dream v1.4 counted against this story (budget 1360 vs fail-above 1200). Corrected to 9b2d747d.
- **Spec error:** §10 judge step 2 expected exit 0 for the 1,000-hand seed 42 Mixed run with default bands. SPEC-09 (exit 1, `Outside band: Maniac river bluff share 54.4%`) is correct and was observed.

## What was built
- `src/bots/bluff.ts`: `MANIAC_MAX_BLUFF_OPPONENTS = 3` and `maxBluffOpponents(style)` used by all three rules (others stay at 2). `needsFoldChance(style, rule)` is false for the Maniac's river bluff and c-bet.
- `src/bots/maniac.ts`: `decideManiacTraced` applies the deviation draw, then `bluffTrace` postflop with a second draw. `decideManiac` returns its action. `src/bots/decide.ts` routes the Maniac through it so bet records carry bluff reasons.
- `src/bots/styles/maniac.json`: check-to-bet deviation removed (five deviations remain); `bluffs` river 0.8 / c-bet 1 / semi 1 and `bluffFactors` scare 1.3 / last 1.2, each with a justification (at least 10 words, enforced by the parser); new description.
- `src/playtest/style-check.ts`: `STYLE_BANDS.Maniac` gets `riverBluffShare [25, 50]`, `headsUpCbetRate [80, 95]`. `src/playtest/cli.ts`: the Maniac is judged on Mixed 6-max cash `--check-styles` runs; help line updated. `docs/stats/style-stats.md` updated. `package.json`: `test:slow` lists the new profile test.
- New tests: `tests/bots/maniac-bluff.acceptance.test.ts` (SPEC-01..04), `tests/playtest/maniac-bluff-profile.acceptance.test.ts` (SPEC-05..08, 10; the 100k test is opt-in via `TLH_SLOW_TESTS=1`). Unit re-pins in `cli.test.ts`, `style.test.ts`, `maniac.test.ts`.
- No new dependencies.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01..03 | deviation removed, 3-vs-4 opponent limit, json values and justifications | maniac-bluff acceptance + judge holdout spots | PASS | TAG still limited to 2; 9-word justification rejected |
| SPEC-04 | Maniac exempt from fold chance | acceptance + holdout with real ranges | PASS | Maniac bluffed at fold chance 0.062 vs break-even 0.333; TAG did not |
| SPEC-05, 12 | 100k Mixed bands | CLI seeds 42/7/1234, exit 0 | PASS | see figures below |
| SPEC-06..09 | band edges, judging scope, 1,000-hand re-pin | tests + holdouts | PASS | edges inclusive; Tough, other sizes, SnG not judged |
| SPEC-10..14 | opt-in slow test, help text, lint/typecheck/test, docs, scope | suite runs | PASS | npm test 561 files, 2244 tests passed (71 skipped); lint and typecheck exit 0 |

100k-hand Mixed 6-max, `--check-styles`, exit 0, invariant violations 0:

| Seed | Maniac river share (band 25-50) | HU c-bet (80-95) | Maniac c-bet / semi / river bluffs | TAG AGG | Rock AGG | Maniac AGG |
|---|---|---|---|---|---|---|
| 42 | 47.4% (8296/17511) | 82.0% (19579/23880) | 16423 / 5055 / 8296 | 65.1 | 54.2 | 77.6 |
| 7 | 47.0% (8271/17590) | 81.6% (19500/23911) | 16257 / 5311 / 8271 | 65.1 | 53.0 | 77.4 |
| 1234 | 47.5% (8241/17332) | 82.0% (19335/23573) | 16331 / 5057 / 8241 | 65.5 | 54.9 | 77.2 |

- All-TAG 100k seed 42 unchanged from TASK-16.7: river share 11.0%, HU c-bet 74.3%.
- `playtest:million -- --strength`: PASS. TAG lower 95% bound is 10.59 vs Calling stations, 5.12 vs Rocks, -3.44 vs Maniacs (reported only; was -5.04).
- `test:slow`: 36 files, 164 tests passed. The new 100k profile test took 473 s under the group's parallel load against a 600 s timeout; the judge ran it alone in 290.8 s.
- `npm run e2e`: 906 passed, 48 skipped after the re-pins. Branch CI run 49640546413 was green (all 11 jobs).
- Thin margins: Rock AGG 54.9 vs 55 on seed 1234, TAG 65.5 vs 66, river share 47.5 vs 50.
- Judge round 1: PASS, 14/14 SPEC items, integrity clean. The build was blocked once (blocked-1.json: e2e failures plus the gate base) and resolved through Q-3/Q-4.

## Review
Round 1: no blocking findings (code review: no BLOCKER or MAJOR; security review skipped as not applicable).

### Non-blocking review notes (deliberately not fixed)
- MINOR: `e2e/review.spec.ts` (about line 202) still carries "TASK-17.2: Major error before river bet ranges kept the bluff share" comments, now misleading because the river grade is Major again. Judge J-1-01 raised the same point.
- NIT: the re-pinned badge test shows only Major and Correct colours, so the amber Minor colour is no longer exercised in that e2e. It is still covered by `tests/ui/review-badge.acceptance.test.tsx`.
- Judge J-1-02 (story doc pending) is satisfied by this document.

## How to try it
- `npm run -s playtest -- --hands 100000 --seed 42 --lineup mixed --size 6 --check-styles` (about 3 minutes; look for the `Bluffs: Maniac` line with bands).
- `TLH_SLOW_TESTS=1 npx vitest run tests/playtest/maniac-bluff-profile.acceptance.test.ts`
- `npm test`, `npm run e2e`, `npm run playtest:million -- --strength`

## Run metrics
Questions: 4 (Q-1 parked and answered by the user; Q-2 to Q-4 auto-accepted) · assumptions logged: 5 · review rounds: 1 · judge rounds: 1 (PASS) · gate runs: 8 (two failed only on a coverage-directory lock collision with a concurrent `npm test`; early runs failed the line budget due to the stale base) · escalations: 1 (blocked-1) · changed lines vs the corrected base: about 870 (about 20 tracked files +194/-104, two new test files of 299 and 274 lines, plus the e2e re-pins).

## Known limitations and follow-ups
- Margins are thin; a later change to any style's aggression could push Rock (54.9 vs 55) or TAG (65.5 vs 66) out of band on some seed. The 100k check across three seeds already guards this.
- The 100k profile test (473 s under parallel load vs 600 s timeout) could time out on a slower machine. It is opt-in (`test:slow`), so no task: [infra] below the value bar, no failure seen.
- No follow-up tasks needed. TASK-16.10 (audit) and TASK-16.13 (speed) already own the related work.

Not tracked (infra, below the value bar):
- [infra] 100k profile test close to its 600 s timeout in the slow group. It passed in every run and is opt-in.
- [infra] Gate collisions on the coverage-folder lock when `npm test` runs concurrently with the gate. It was a self-inflicted clash, not a test failure.
- Stale TASK-17.2 comments in `e2e/review.spec.ts` and the unexercised Minor badge in that e2e (covered by the unit test): cosmetic, below the bar.

## Lessons for the factory (proposals — not applied)
- The spec's §5 re-pin table missed three locked files (calling-station-postflop, tag-bluff-profile, check-styles-not-judged) and the three seeded e2e replays, costing a blocked build and extra rounds. Proposal: the spec stage should run the full `npm test` and `npm run e2e` in a scratch worktree with the intended change and list every failing file.
- `state.json` `base_commit` was stale after a mid-story merge of main, which made the scope budget fail. Proposal: have the gate warn when `base_commit` is not an ancestor-aligned merge base, or have the merge step update it.
- Spec §10 judge step 2 contradicted SPEC-09 (exit 0 vs 1). Proposal: derive judge steps from the SPEC items rather than writing them separately.
- Running `npm test` in the background while the gate ran caused two false gate failures. Proposal: the builder prompt should say never to run suites while a gate may run.
