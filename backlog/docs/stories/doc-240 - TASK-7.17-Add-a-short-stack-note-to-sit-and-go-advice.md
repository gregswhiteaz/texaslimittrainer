---
id: doc-240
title: 'TASK-7.17: Add a short-stack note to sit-and-go advice'
type: other
created_date: '2026-11-30T11:28:00Z'
updated_date: '2026-11-30T11:28:00Z'
---
# TASK-7.17: Add a short-stack note to sit-and-go advice

Status: Done · Completed: 2026-11-30 · Epic: TASK-7 · Milestone: m-2 · Requirements: REQ-041 (REQ-041.2, REQ-041.3) · Branch: doit/TASK-7.17

## What was asked
As a learner, I want a one-sentence short-stack note when my sit-and-go stack is under 10 big bets of the current level. The note is a field separate from the three-sentence explanation, and it appears on every hint and review entry. The recommendation itself stays the cash-style one (no ICM or bubble strategy). Two correctness ACs came with it: preflop advice for a hero who cannot afford a full call or raise must be a legal all-in and must not throw (AC#7), and postflop pot odds on a short all-in call or side pots must count only what the hero can win and pay (AC#8). Spec: doit/TASK-7.17/spec.md.

## Assumptions made without asking — please review
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| Q-1 | Note wording: "Short stack: you have fewer than 10 big bets left, so you can make only a few more bets before you are all in." Fixed text, no live count. | yes | User-visible text the ACs do not fix. | Edit `SHORT_STACK_NOTE` in `src/advice/explanations.ts`. |
| Q-2 / D-3 | The threshold uses `stack`, the chips behind at the decision, not the stack at the start of the hand. | yes | Matches "how many bets I can still make". | Change the field read in `shortStackNote()`. |
| A-1 | `shortStackNote` is an optional key, present only when the note applies (not `null`). | yes | Existing deep-equal tests on `recommend()` output (one locked, TASK-7.6) stay green with no edits. | Make it `string \| null` and edit three tests, one locked. |
| A-2 | The grade result carries the note through `result.recommendation.shortStackNote`, not a new top-level `GradeResult` field. | yes | `GradeResult.recommendation` is the unchanged recommendation. A top-level field would break locked `toStrictEqual` checks. | Add a top-level field and unlock `grade.acceptance.test.ts`. |
| A-3 | On a short all-in call only `pot` (so `requiredEquityPct`) changes. `equityPct` stays the share against every live opponent. | yes | AC#8 asks only about call amount and pot. | Compute equity per side pot (larger change). |
| A-4 | AC#7 needs tests only. `recommendPreflop` already returns the engine's all-in call or raise from `legalActions` and does not throw, confirmed over all 1,326 hand combos. | yes | The chart stays the authority (REQ-041.3). | Force a call or raise whenever short (a strategy change). |
| A-5 | Tests use level 1 (20/40), the only engine level. Hand-built views at 30/60 and 40/80 cover TASK-5.4 AC#5 at the advice layer: 790 chips at 40/80 gives the note, 790 at 30/60 does not. | yes | `createHand` accepts any stakes with any level. | Re-test once TASK-5.4 adds levels. |

Other decisions: D-1 attaches the note in `recommend()` (like `approximateLabel`), so leaf recommenders, golden spots and bots are untouched. D-2 uses a strict `<` on 10 big bets. D-5 applies the new pot rule only when `callAmount < owed`, so full calls keep today's numbers exactly.

## Clarifications and decisions
Q-1 (wording) and Q-2 (which stack) were answered in `doit/TASK-7.17/qa.md`. See the table above. The spec's open-questions section is empty.

## What was built
- `recommend()` adds `shortStackNote` only for a sit-and-go hero with `stack < 10 × bigBet`. The same recommendation object feeds the grade result, so the review entry carries the note too.
- Short all-in call pot (postflop). With `heroLevel = totalContribution + callAmount`, `pot = hero.totalContribution + Σ min(other.totalContribution, heroLevel)` over every other dealt-in player, folded ones included. `requiredEquityPct` uses it, and `impliedRequiredEquityPct` is null (no chips left behind).
- Worked example: pot 120 and 17.2% required equity became pot 105 and 19.2%, so a call at 18% equity becomes a fold.
- Files:
  - `src/advice/recommend.ts`: `SHORT_STACK_BIG_BETS`, `shortStackNote(view)`, optional `Recommendation.shortStackNote`.
  - `src/advice/explanations.ts`: `SHORT_STACK_NOTE`.
  - `src/advice/postflop.ts`: short-call pot rule.
  - `docs/advice/postflop-rules.md` and `docs/advice/explanations.md`: rule, worked example, note text and trigger.
  - `tests/advice/short-stack-note.acceptance.test.ts`, `short-all-in.acceptance.test.ts` and `short-stack-note.test.ts`: new. No existing test was edited.
- No new dependencies.

**Behaviour change to know about.** The pot-odds fix changes advice in short all-in call spots. The old formula overstated the pot. Bots use the same advice, so their short-stack calls change too. No pinned bot, golden-spot or locked test outcome changed.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01..03 | AC#1-3: 9 big bets gets one note, exactly 10 none, cash none | acceptance tests | pass | `short-stack-note.acceptance.test.ts` |
| SPEC-04 | AC#4: SNG and cash advice identical apart from the note | acceptance test | pass | same file |
| SPEC-05, 06 | AC#5, 6: preflop chart and grade result carry the note | acceptance tests | pass | same file |
| SPEC-07 | AC#7: legal all-in, no throw | acceptance test over 1,326 combos | pass | `short-all-in.acceptance.test.ts` |
| SPEC-08 | AC#8: short call and side-pot odds | acceptance test | pass | same file |
| SPEC-09, 10 | boundaries, levels (30/60, 40/80), full call unchanged | unit tests | pass | `short-stack-note.test.ts` |
| SPEC-11 | checks, golden spots, coverage, CI green | `npm test` (433 files, 1790 tests passed, 66 skipped), lint, typecheck | pass | build gate run 1 |
| SPEC-12 | 10,000-hand SNG playtest | `npm run -s playtest -- --game sng --size 9 --hands 10000 --seed 7 --check-advice` | pass | 76,669 advice points, 0 mismatches, 0 invariant violations |

Judge round 1 passed 12/12, and all 8 ACs and 12 DoD items were checked. The judge's holdout covered pots with 3 or more players and the TASK-5.4 AC#5 790-chip case. The code reviewer showed the AC#8 pot tests fail when the old formula is restored.

## Review
One round. Code review had no blocking findings, and security review had none at all (the note is a hard-coded constant chosen from engine-produced fields).

### Non-blocking review notes (deliberately not fixed)
- NIT: the test named "capped only on a short call" does not tell the capped formula from the old one on a full call. Applying the capped formula to every call would still pass it. SPEC-10's stated assertions are met.
- NIT: the change is 557 lines against a 460-line budget, mostly copied test helpers.

## How to try it
- `npm test`
- `npm run -s playtest -- --game sng --size 9 --hands 10000 --seed 7 --check-advice`
- Run `recommend()` on a sit-and-go view with 360 chips behind at 20/40, and read `shortStackNote`.

## Run metrics
Questions asked 2 (Q-1, Q-2; `state.json` shows 0) · assumptions logged 5 (A-1..A-5) · review rounds 1 · judge rounds 1 · gate runs 1 · escalations 0 · changed lines 557 · sendbacks 0.

## Known limitations and follow-ups
- Showing the note on screen is owned by TASK-8.x / TASK-9.9, which also handle `approximateLabel`.
- Whether to store the note in hand records is TASK-9.9's call.
- Equity is not recomputed per side pot (A-3). No follow-up is asked for.

Not tracked (infra, below the value bar): the two NITs above (test name, line budget). Neither caused a failure.

## Lessons for the factory (proposals — not applied)
- `state.json` shows `questions: 0` although two questions were answered in `qa.md`. The counter should be updated when Q entries are written.
- The line budget was exceeded by copied test helpers. The spec could suggest a shared helper file when several new test files need the same view builders.
