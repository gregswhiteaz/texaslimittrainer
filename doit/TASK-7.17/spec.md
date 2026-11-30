# Spec: TASK-7.17 — Add a short-stack note to sit-and-go advice

Status: READY (approved 2026-11-30)
Task: TASK-7.17 · Parent/epic: TASK-7 · Requirements: REQ-041 (REQ-041.2, REQ-041.3) · Dream: limit-holdem-trainer

## 1. Summary
In a sit-and-go, when the user's stack is under 10 big bets of the current level, every recommendation from
`recommend()` (and so every hint, `gradeView()` grade and review entry built on it) gains one authored sentence in a
new field `shortStackNote`, separate from the three-sentence explanation. The recommendation itself stays the
cash-style one. The task also closes two follow-ups that came from TASK-7.2 and TASK-7.3. Preflop advice must
return a legal all-in move when the hero can't afford a full call or raise. Postflop pot odds on a short all-in
call must count only the chips the hero can win. This story adds no screen text. The hint card and the review
panel show the note in TASK-8.4 and TASK-9.9.

## 2. Scope
- In scope:
  - `src/advice/recommend.ts`: the `SHORT_STACK_BIG_BETS` threshold, the pure helper `shortStackNote(view)`,
    the optional `shortStackNote` field on `Recommendation`, and `recommend()` attaching it.
  - `src/advice/explanations.ts`: the authored constant `SHORT_STACK_NOTE` (the one sentence, Q-1).
  - `src/advice/postflop.ts`: on a short all-in call (`callAmount < owed`), `pot` counts only the chips the hero
    can win (§5 Rules). Nothing else in the postflop rules changes.
  - `docs/advice/postflop-rules.md`: the **Pot** input definition gains the short-call rule.
    `docs/advice/explanations.md`: the "Not in the explanation" section quotes the note and its trigger.
  - Tests: one acceptance file for the note (AC#1–AC#6), one acceptance file for short all-ins (AC#7, AC#8), and
    one unit file.
- Not doing:
  - Showing the note on the hint card or in review entries (TASK-8.4, TASK-9.9). `hintCard`, `HintCardView`,
    `ReviewEntry`, `StoredReviewEntry` and every `.tsx` file stay unchanged.
  - Storing the note in hand records (`decisionEntry`, `HandRecordDecision`). The persisted format is unchanged.
  - The rising-level schedule and level 2+ stakes (TASK-5.4). The note reads `view.stakes.bigBet`, so it follows
    the level automatically once TASK-5.4 lands.
  - Any tournament strategy: ICM, bubble play, push/fold, or a chart or threshold change for short stacks
    (REQ-041.3). Equity and the rule order stay as they are.
  - Changing equity for side pots. Equity stays the hero's pot share against every live opponent (A-3).
  - Adding the field to `PreflopRecommendation` / `PostflopRecommendation` or to the top level of `GradeResult`.
  - Bots reading the note. Bots call `recommend()` and ignore the extra field.
  - Editing any existing test file, locked or unlocked (see §10 for the audit).
- Scope budget: files=8, lines=460   (recommend.ts ≈ 25, explanations.ts ≈ 6, postflop.ts ≈ 15, two docs ≈ 12,
  note acceptance test ≈ 190, all-in acceptance test ≈ 150, unit test ≈ 60)

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | `shortStackNote` is an optional field that is present only when the note applies. Advice with no note has no such key, rather than `null`. | yes | Existing tests deep-compare `recommend()` output with `{ ...leaf, approximateLabel }`: locked `tests/advice/table-sizes.acceptance.test.ts:219-222` (TASK-7.6), and unlocked `tests/advice/postflop.test.ts:567-576` and `tests/advice/approximate-label.test.ts:51-66`. All of these use cash views. An always-present `null` would break all three and force a locked-test unlock, as happened twice in TASK-7.16. An absent key keeps them green with no edits. Hand-built `Recommendation` literals (`tests/table/hint.test.ts:45-70`) also still typecheck. | `shortStackNote: string \| null`, always present (needs the three test edits, one of them locked). |
| A-2 | The grade result carries the note through `result.recommendation.shortStackNote`, not through a new top-level `GradeResult` field. | yes | `GradeResult.recommendation` is "the recommendation the grade was based on, unchanged (same reference)" (`src/advice/grade.ts:62-63`). `gradeView` grades the `recommend()` result (`src/advice/grade.ts:162`). The review entry keeps the whole `GradeResult` (`src/table/review.ts:101`). This follows TASK-7.16 A-2. | A top-level field (breaks locked `toStrictEqual` checks in `tests/advice/grade.acceptance.test.ts`). |
| A-3 | On a short all-in call, only `pot` (and so `requiredEquityPct` and `impliedRequiredEquityPct`) changes. `equityPct` stays the pot share against every live opponent. | yes | AC#8 asks only that "the call amount and pot reflect only what the hero can win and must pay". The hero contests the main pot against every live opponent, so the equity input is already the right one for that pot. | Recompute equity per side pot (a larger change to the rules; not asked for). |
| A-4 | AC#7 "a legal all-in action" means the following. When the chart's action is call or raise, the returned `move` is the engine's all-in call or all-in raise from `view.legalActions`, which uses the whole stack. When it is fold or check, the move is that fold or check. A probe on the current code shows that `recommendPreflop` already does this and does not throw (the engine caps the call at the stack, `src/engine/hand.ts:441`, and the raise at the stack, `src/engine/hand.ts:435`). So AC#7 needs tests only, with no code change. | yes | The chart cell stays the authority (REQ-041.3, no short-stack strategy). The engine already offers the all-in amounts. | Force a call or raise whenever the hero is short (that would be a tournament-strategy change). |
| A-5 | The note's tests use level 1 (20/40, big bet 40), the only level the engine has (`src/engine/sit-and-go.ts:7-9`). A unit test also checks hand-built views at the TASK-5.4 stakes 30/60 and 40/80, so TASK-5.4 AC#5 (790 chips: note at level 3, none at level 2) already holds at the advice layer. | yes | `createHand` accepts any stakes with any level (`src/engine/hand.ts:276-282` validates only the level/game-type pairing). | Wait for TASK-5.4 to test other levels. |

## 3. Current system
- TypeScript (strict), Vitest (`npm test` = `vitest run --coverage`), ESLint + Prettier (`npm run lint`), `tsc`
  (`npm run typecheck`) (`package.json` scripts). Coverage ≥ 90% lines for engine/bots/advice/stats/playtest/table
  (`vite.config.ts`).
- `recommend(view, options)` dispatches to the leaf recommender and returns `{ ...leaf, approximateLabel }`
  (`src/advice/recommend.ts:71-81`). `Recommendation` is the leaf union `&` `{ approximateLabel }`
  (`src/advice/recommend.ts:33-36`).
- Game type and level are on the view: `PlayerView.gameType` and `PlayerView.level`. The comment there says
  "null in cash; the level's big bet is `stakes.bigBet`" (`src/engine/player-view.ts:61-63`). So "big bets of the
  current level" = `view.stakes.bigBet`. `PublicPlayer.stack` is the chips behind and `startingStack` is the stack
  at the start of the hand (`src/engine/hand.ts:299-302`).
- The advice code never reads `gameType` or `level` (`grep` over `src/advice`, `src/bots`: no hits). So AC#4 (the
  same advice in cash and sit-and-go) already holds for the leaf. This task must keep it that way.
- Sit-and-go stakes: only level 1, `{ smallBlind: 10, bigBlind: 20, smallBet: 20, bigBet: 40 }`
  (`src/engine/sit-and-go.ts:7-9`). TASK-5.4 adds levels 2–10. Its AC#5 depends on this story's note.
- User advice paths. All go through `recommend()`, so the note reaches every one:
  - Worker `recommend` and `grade` (`src/table/advice-service.ts:68-90`).
  - `gradeView` = `gradeDecision(recommend(view, advice), userAction)` (`src/advice/grade.ts:153-163`).
  - Review: `reviewEntries` → `gradeView`. `ReviewEntry.result` is the whole `GradeResult`
    (`src/table/review.ts:79-104`).
- Engine short all-ins: `legalActions` offers `call` for `min(owe, stack)` and a bet/raise to
  `min(fullBetTarget, streetContribution + stack)` (`src/engine/hand.ts:429-450`). Pots are built per
  contribution level of the non-folded seats. The top pot is uncapped (`src/engine/hand.ts` `buildPots`).
- Postflop pot today: `pot = Σ pots + Σ streetContribution`, and `callAmount = legal call amount`
  (`src/advice/postflop.ts:143-153`). This is documented in `docs/advice/postflop-rules.md:23-24`. Required equity
  is `call ÷ (pot + call)`, with the turn river-bet term `R` already capped by the chips left after the call
  (`src/advice/postflop.ts:190-199`). On a short call the bettor's full bet is counted, which overstates the pot.
  Probe: 3 seats at 10/20/20/40, hero (BB, 25 behind) faces a flop raise to 40. Today it gives `callAmount 25,
  pot 120, requiredEquityPct 17.2`. The hero can win only 105, so the required equity should be 19.2.
- Preflop short stacks: `recommendPreflop` turns an unaffordable raise into a call (`canRaise` is false when
  `legalActions` has no raise, `src/advice/preflop.ts:164-168`) and then picks `move` from `legalActions`
  (`src/advice/preflop.ts:173`). Probe results: a 15-chip UTG facing the big blind with AA gives `call 15`, and
  with 32o gives `fold`. The BB with 10 behind facing a raise gives `call 10`. None of them throw.
- Authored advice text lives in `src/advice/explanations.ts` (header comment, REQ-061.2). Its prose
  documentation `docs/advice/explanations.md:90-92` already says short-stack notes are separate fields.
- Existing code to reuse:
  - `tests/advice/approximate-label.acceptance.test.ts:16-62` → the `viewAt`/`flopView` pattern (`createHand` +
    `applyAction` + `playerView`), the stubbed `equity`, and `workerRecommend`. Copy them, because locked files
    export nothing. Add `gameType`/`level`/per-seat stacks to `createHand`.
  - `src/table/advice-service.ts` → `handleAdviceRequest` for the worker `recommend` and `grade` checks.
  - `src/advice/postflop.ts` → `toPct` for the expected percentages.
  - `src/engine/sit-and-go.ts` → `SIT_AND_GO_LEVELS[0]` / `sitAndGoStakes(1)` for the level-1 stakes.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | Attach the note in `recommend()` (like `approximateLabel`), as an optional key (A-1). | Inside the leaf recommenders. | `recommend()` is the single user advice entry point. The leaves stay unchanged, so golden spots and bots are untouched. | no | n/a |
| D-2 | Trigger: `view.gameType === 'sit-and-go'` and the hero's stack `< SHORT_STACK_BIG_BETS × view.stakes.bigBet`, with `SHORT_STACK_BIG_BETS = 10` and a strict inequality. AC#1 (9 big bets) gets a note. AC#2 (exactly 10) gets none. | `≤`. | AC#1 and AC#2 fix the boundary. | no | n/a (AC text) |
| D-3 | The stack that counts is the hero's chips behind at the decision (`PublicPlayer.stack`). | The stack at the start of the hand (`startingStack`). | Matches the story's "how many bets I can still make". This also decides how TASK-5.4 AC#5 (790 chips) is read. | yes | user (Q-2) |
| D-4 | Note text: one fixed sentence, `SHORT_STACK_NOTE` in `src/advice/explanations.ts`. Wording: `Short stack: you have fewer than 10 big bets left, so you can make only a few more bets before you are all in.` | Text with the live big-bet count. | User-visible text that the ACs don't fix. | yes | user (Q-1) |
| D-5 | Short-call pot rule (§5). It applies only when `callAmount < owed`. A full call keeps today's formula exactly, so every existing deep-stack, golden-spot and locked postflop number is unchanged. | Always use the capped formula. That would differ from today in the rare forced-fold case where a folded seat's chips sit above the live top level. The uncapped top pot is the hero's to win there. | Smallest correct change. Golden spots use deep stacks (`src/advice/golden.ts:183`). | no | n/a |

## 5. Design

### Files to create / modify
- `src/advice/recommend.ts` — `SHORT_STACK_BIG_BETS`, `shortStackNote(view)`, the optional
  `shortStackNote` on `Recommendation`, and `recommend()` attaching it.
- `src/advice/explanations.ts` — `export const SHORT_STACK_NOTE` (authored sentence, Q-1).
- `src/advice/postflop.ts` — the winnable `pot` on a short all-in call. The `pot` doc comment is updated.
- `docs/advice/postflop-rules.md` — the **Pot** bullet gains the short-call rule and the worked example from §5.
- `docs/advice/explanations.md` — "Not in the explanation" names the note, quotes its text and gives its trigger.
- `tests/advice/short-stack-note.acceptance.test.ts` — new; SPEC-01..SPEC-06.
- `tests/advice/short-all-in.acceptance.test.ts` — new; SPEC-07, SPEC-08.
- `tests/advice/short-stack-note.test.ts` — new; SPEC-09, SPEC-10.

### Components, interfaces and data
```ts
// src/advice/explanations.ts
/** One sentence added to sit-and-go advice when the user's stack is under 10 big bets (REQ-041.2). */
export const SHORT_STACK_NOTE = 'Short stack: you have fewer than 10 big bets left, so you can make only a few more bets before you are all in.';

// src/advice/recommend.ts
/** Big bets of the current level below which sit-and-go advice adds SHORT_STACK_NOTE (REQ-041.2). */
export const SHORT_STACK_BIG_BETS = 10;
/** SHORT_STACK_NOTE when view is a sit-and-go and the viewer's `stack` (chips behind) < SHORT_STACK_BIG_BETS × stakes.bigBet;
 *  else null. Never throws for a view whose seat is dealt in. */
export function shortStackNote(view: PlayerView): string | null;
export type Recommendation = (PreflopRecommendation | PostflopRecommendation) & {
  readonly approximateLabel: ApproximateLabel | null;
  /** shortStackNote(view); present only when it is not null (REQ-041.2). */
  readonly shortStackNote?: string;
};
```
- `recommend()` computes the leaf and `approximateLabel` exactly as today. It then adds `shortStackNote: note`
  only when `shortStackNote(view)` is not null. The key order is `...leaf, approximateLabel, shortStackNote`.
- Invariants: the note never changes `action`, `move`, `explanation`, `alternative` or any number. The
  explanation never contains the note. The result stays plain JSON data (it crosses the worker boundary).

### Rules and algorithms
- **Note** (level 1, big bet 40, threshold 400 chips):

  | game | hero `stack` (chips behind) | note |
  |---|---|---|
  | sit-and-go | 360 (9 big bets) | `SHORT_STACK_NOTE` |
  | sit-and-go | 399 | `SHORT_STACK_NOTE` |
  | sit-and-go | 400 (10 big bets) | absent |
  | cash, stakes 10/20/20/40 | 200 (5 big bets) | absent |
  | sit-and-go, stakes 40/80 (TASK-5.4 L3) | 790 | `SHORT_STACK_NOTE` (790 < 800) |
  | sit-and-go, stakes 30/60 (TASK-5.4 L2) | 790 | absent (790 ≥ 600) |

- **Short all-in call pot** (postflop). Let `owed = currentBet − hero.streetContribution` and
  `callAmount` = the legal call amount.
  - If `callAmount === owed` (a full call, or nothing owed): `pot = Σ pots.amount + Σ players.streetContribution`
    (unchanged).
  - If `callAmount < owed` (short all-in call): `heroLevel = hero.totalContribution + callAmount`, and
    `pot = hero.totalContribution + Σ over every other dealt-in player p of min(p.totalContribution, heroLevel)`.
    Folded players count too, since their chips up to the hero's level are in pots the hero can win.
  - `requiredEquityPct` and `impliedRequiredEquityPct` use this `pot` with their existing formulas. On a short call
    `hero.stack − callAmount = 0`, so the river-bet term `R` is 0 and `impliedRequiredEquityPct` is null (existing
    rules, `src/advice/postflop.ts:192-199`).
  - Worked example (short call): 3 seats at 10/20/20/40, button seat 1, stacks 500/500/45. Preflop: seat 1 calls
    20, seat 2 calls 10, seat 3 checks. Flop: seat 2 checks, seat 3 checks, seat 1 bets 20, seat 2 raises to 40.
    Seat 3 (25 behind, total 20) owes 40, so the legal call is 25. heroLevel = 45. pot = 20 + min(40,45) +
    min(60,45) = 105. `callAmount 25`, `requiredEquityPct = toPct(25/130) = 19.2`. With stubbed equity 0.18 the
    advice is `fold` (`pot-odds-fold`). Today's formula gives pot 120 and 17.2%, which would call.
  - Worked example (side pot, full call): 3 seats at 10/20/20/40, button seat 1, stacks 500/500/30. Preflop: seat
    1 raises to 40, seat 2 calls 30, seat 3 calls 10 all-in. That leaves pots 90 (seats 1–3) and 20 (seats 1–2).
    Flop: seat 2 checks, seat 1 bets 20. Seat 2 owes 20 and calls 20 in full: `pot = 110 + 20 = 130`,
    `callAmount 20`, `requiredEquityPct = toPct(20/150) = 13.3` (unchanged from today).
- **Preflop short stack** (no code change, A-4). The chart action is made legal as today. `move` is the
  `legalActions` entry of that type, so a call or raise is the engine's all-in amount when the hero is short.

### Error handling and configuration
- No new errors. `shortStackNote` reads `view.players` for `view.seat`. A view's seat is always dealt in
  (`playerView` throws otherwise, `src/engine/player-view.ts:73`). If the seat is somehow missing, return null.
- No configuration. The threshold is the constant `SHORT_STACK_BIG_BETS`.

## 6. Behaviour specification

### SPEC-01: a sit-and-go stack under 10 big bets adds exactly one short-stack sentence
- Verifies: AC#1, DoD#1
- Behaviour: Given a sit-and-go hand at level 1 (`createHand({ stakes: sitAndGoStakes(1), gameType: 'sit-and-go',
  level: 1, … })`) where the user's seat has 360 chips behind (9 big bets of 40) and is to act,
  When `recommend(view)` is called on the flop with stubbed equity, and the worker
  `handleAdviceRequest({ id: 1, kind: 'recommend', view })` replies, Then both results have `shortStackNote`
  exactly equal to `SHORT_STACK_NOTE`. That value is a non-empty string with exactly one sentence (it matches
  `/^[^.!?]+[.!?]$/`). The `explanation` does not contain it.
- Verification: acceptance `tests/advice/short-stack-note.acceptance.test.ts::AC#1 a sit-and-go stack of 9 big bets adds exactly one short-stack sentence`

### SPEC-02: exactly 10 big bets adds no note
- Verifies: AC#2, DoD#1
- Behaviour: Given the same set-up with the user's stack at exactly 400 chips (10 big bets), When `recommend(view)`
  is called preflop and on the flop (stubbed equity), and through the worker, Then no result has an own
  `shortStackNote` key (`'shortStackNote' in result` is false), and `JSON.stringify(result)` does not contain
  `SHORT_STACK_NOTE`.
- Verification: acceptance `tests/advice/short-stack-note.acceptance.test.ts::AC#2 a sit-and-go stack of exactly 10 big bets adds no note`

### SPEC-03: cash games never get the note
- Verifies: AC#3, DoD#1
- Behaviour: Given a cash hand (`gameType` default `'cash'`, level null) at stakes 10/20/20/40 with the user's
  stack at 200 chips (5 big bets), When `recommend(view)` is called preflop and on the flop, and through the
  worker, Then no result has a `shortStackNote` key.
- Verification: acceptance `tests/advice/short-stack-note.acceptance.test.ts::AC#3 a cash stack of 5 big bets adds no note`

### SPEC-04: sit-and-go and cash advice are identical apart from the note
- Verifies: AC#4, DoD#1
- Behaviour: Given two hands with the same stakes (10/20/20/40), seats, stacks (user 360), button, deck and
  actions, one with `gameType: 'sit-and-go', level: 1` and one cash, When `recommend` is called for the user's
  view in each (one preflop decision, and one flop decision with stubbed equity, and one heads-up flop decision
  with the default equity), Then, with `shortStackNote` removed from the sit-and-go result, the two results are
  `toStrictEqual`. Action, move, explanation, every number and `approximateLabel` match. The sit-and-go result
  has the note and the cash result has none.
- Verification: acceptance `tests/advice/short-stack-note.acceptance.test.ts::AC#4 sit-and-go and cash advice match apart from the note`

### SPEC-05: the preflop chart recommendation carries the note
- Verifies: AC#5, DoD#1
- Behaviour: Given a sit-and-go level-1 preflop decision for a seat that isn't a blind, with 360 chips, When
  `recommend(view)` is called, Then `basis` is `'chart'` and `shortStackNote === SHORT_STACK_NOTE` (exactly one
  sentence, as in SPEC-01). Without the note, the result `toStrictEqual`s `{ ...recommendPreflop(view),
  approximateLabel: approximateLabel(view.players.length) }`.
- Verification: acceptance `tests/advice/short-stack-note.acceptance.test.ts::AC#5 a sit-and-go preflop chart recommendation at 9 big bets carries the note`

### SPEC-06: the grade result for a review entry carries the same note
- Verifies: AC#6, DoD#1
- Behaviour: Given the sit-and-go 9-big-bet views of SPEC-01 (flop) and SPEC-05 (preflop) and a legal user action,
  When `gradeView(view, action)` is called (with the same equity stub as the recommendation on the flop) and when
  the worker `handleAdviceRequest({ id: 1, kind: 'grade', view, userAction })` replies (preflop), Then
  `result.recommendation.shortStackNote` equals `recommend(view).shortStackNote` and equals `SHORT_STACK_NOTE`. The
  grade and rule id equal those of `gradeDecision(recommend(view), action)`.
- Verification: acceptance `tests/advice/short-stack-note.acceptance.test.ts::AC#6 the grade for a review entry carries the same short-stack sentence`

### SPEC-07: preflop advice for a hero who can't afford a full call or raise is a legal all-in move
- Verifies: AC#7, DoD#1
- Behaviour: Given (a) 3 seats at 10/20/20/40, button seat 1, stacks 15/500/500, seat 1 first to act owing 20
  with 15 behind, and (b) 3 seats, stacks 500/500/50, seat 1 raises to 40, seat 2 folds, and the BB (seat 3, 30
  behind) owes 20, where a full raise would go to 60 but the legal raise is to 50. When `recommendPreflop(view)` is
  called for every one of the 1,326 hole-card combinations (the view's `holeCards` replaced), Then it never throws,
  and `move` is always an element of `view.legalActions` (deep equal). In (a) every `call` move is `{ type: 'call', amount: 15 }` (all in), AA gives that call and 32o gives fold. In
  (b) every `raise` move is `{ type: 'raise', amount: 50 }` (all 30 behind; legal although short of the full 60),
  AA gives that raise (situation `blind-defence`), and a `call` move is the full call of 20. The same views through
  `recommend()` don't throw either.
- Verification: acceptance `tests/advice/short-all-in.acceptance.test.ts::AC#7 preflop advice when the hero cannot afford a full call or raise is a legal all-in move`

### SPEC-08: postflop pot odds on a short all-in call or side pots count only what the hero can win and pay
- Verifies: AC#8, DoD#1
- Behaviour: Given the two worked examples in §5, When `recommendPostflop(view, { equity })` is called with
  stubbed equity, Then (short call, equity 0.18) the result has `callAmount: 25, pot: 105, requiredEquityPct:
  19.2, impliedRequiredEquityPct: null, requiredCountsRiverBet: false, action: 'fold', ruleId: 'pot-odds-fold'`,
  and `move` equals the fold in `legalActions`. With equity 0.2 the action is `call` with `move { type: 'call',
  amount: 25 }`. And (side pot, full call, equity 0.3) the result has `callAmount: 20, pot: 130,
  requiredEquityPct: 13.3`.
- Verification: acceptance `tests/advice/short-all-in.acceptance.test.ts::AC#8 postflop pot odds count only what the hero can win and must pay`

### SPEC-09: shortStackNote boundaries, levels and game types
- Verifies: AC#1, AC#2, AC#3, DoD#4
- Behaviour: Given hand-built views (a real view with `stakes`, `gameType`, `level` and the hero's stack fields
  replaced), When `shortStackNote(view)` is called, Then it returns every row of the §5 note table exactly:
  `SHORT_STACK_NOTE` for sit-and-go 360 and 399 at big bet 40, and for 790 at big bet 80. It returns null for
  sit-and-go 400 at big bet 40, for 790 at big bet 60, and for cash 200 and cash 0. It also returns null when the
  `stack` is ≥ the threshold while `startingStack` is below it, and the note when `stack` is below it while `startingStack` is ≥ it. This pins the Q-2 choice. And
  `SHORT_STACK_BIG_BETS === 10`.
- Verification: unit `tests/advice/short-stack-note.test.ts::shortStackNote applies below 10 big bets of the current level in sit-and-go only`

### SPEC-10: a full call keeps today's pot exactly
- Verifies: AC#8, DoD#4
- Behaviour: Given a postflop view where an opponent is all in for less than the bet on this street (a side pot
  forms on this street) and the hero has chips to call in full, When `recommendPostflop(view, { equity })` is
  called, Then `pot` equals `Σ pots.amount + Σ streetContribution` and `callAmount` equals `owed`. For a turn short
  call, `requiredCountsRiverBet` is false and `requiredEquityPct === toPct(callAmount / (pot + callAmount))`.
- Verification: unit `tests/advice/short-stack-note.test.ts::postflop pot is unchanged for a full call and capped only on a short call`

### SPEC-11: checks, golden spots, coverage, boundary and CI stay green
- Verifies: DoD#2, DoD#3, DoD#4, DoD#5, DoD#7, DoD#8, DoD#9, DoD#10, DoD#11, DoD#12
- Behaviour: Given the branch, When the full checks run, Then lint, typecheck and the whole Vitest suite pass with
  zero errors. That includes the golden-spot suite (`tests/golden/`, deep stacks, so the pot is unchanged), the
  postflop-rules document consistency tests (`tests/advice/postflop.acceptance.test.ts:242`), coverage thresholds
  and the import boundary (`tests/toolchain/boundary.test.ts`; `recommend.ts` imports only advice and engine
  modules). DoD#7 and DoD#12 do not apply, because no screen or dialog changes. DoD#8: no network code. DoD#9: the
  note text is original, written for this project, and documented in `docs/advice/explanations.md`. The pot rule
  is justified in `docs/advice/postflop-rules.md`. DoD#10: CI runs on push. DoD#11: the orchestrator publishes the
  story doc.
- Verification: command `npm run lint && npm run typecheck && npm test`

### SPEC-12: a 10,000-hand sit-and-go playtest has zero invariant violations and stable advice
- Verifies: DoD#6
- Behaviour: Given the branch, When the playtest runs 10,000 sit-and-go hands at 9 seats with the advice
  recomputation check on, Then it reports `Invariant violations: 0` and exits 0. Short stacks and short all-in
  calls occur in sit-and-go play, so the note path and the new pot rule run there.
- Verification: command `npm run -s playtest -- --game sng --size 9 --hands 10000 --seed 7 --check-advice | grep -x "Invariant violations: 0"`

## 7. Edge cases
- Boundary 399/400 chips and other big-bet sizes: SPEC-02, SPEC-09.
- A cash game with a tiny stack: SPEC-03, SPEC-09.
- The stack crosses the threshold during a hand (for example 420 at the start, 380 behind after calling): the
  outcome follows `stack` (Q-2): no note at 420, a note at 380. SPEC-09 pins it.
- The hero can't afford the call preflop, or can call but not make a full raise: SPEC-07.
- A short all-in call postflop: SPEC-08 (flop), SPEC-10 (turn: R = 0).
- Side pots from earlier streets, or an opponent all in for less on this street, with a full call: SPEC-08,
  SPEC-10 (pot unchanged).
- A folded seat's chips above the hero's level on a short call: excluded by the min() rule. The worked example
  covers folded chips below the level (seat 2's earlier chips are not folded, but the rule treats folded and live
  seats alike).
- The hero is all in or not to act: N/A, because the leaf recommenders already throw RangeError for a seat that is
  not to act, and an all-in seat never acts.
- Concurrency, interruption, permissions, duplicates: N/A (pure functions on plain data).

## 8. Security considerations
- Trust boundary: worker messages are already shape-checked (`src/table/advice-service.ts:55-67`). The note is
  computed from the view's own fields and is a constant string. Nothing is read from the message. No other
  change.
- No authn/authz, secrets, injection, logging, new dependencies or randomness. N/A.

## 9. Non-functional
- Latency: one find and one comparison per `recommend()` call, and one extra pass over ≤ 10 players on a short
  postflop call. This is negligible. No speed test is added (the standing rule keeps speed checks in the opt-in
  `TLH_SLOW_TESTS=1` group, and none is needed).
- Determinism: the note and the pot are pure functions of the view, so `--check-advice` stays clean (SPEC-12).
- The new tests use stubbed equity except one heads-up default-equity flop (exact, a few ms), so they stay in
  the default fast suite.

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run playtest -- --game sng --size 9 --hands 10000 --seed 7 --check-advice` (end to end through the advice engine in sit-and-go)
- New tests:
  - `tests/advice/short-stack-note.acceptance.test.ts` → SPEC-01, SPEC-02, SPEC-03, SPEC-04, SPEC-05, SPEC-06
  - `tests/advice/short-all-in.acceptance.test.ts` → SPEC-07, SPEC-08
  - `tests/advice/short-stack-note.test.ts` → SPEC-09, SPEC-10
- Test audit (the TASK-7.16 lesson): grep of `tests/` and `e2e/` for deep comparisons of `recommend()` output,
  casts to `Recommendation`/`PreflopRecommendation`/`PostflopRecommendation`, and exact key lists.
  - Deep comparisons of `recommend()` with a leaf: `tests/advice/table-sizes.acceptance.test.ts:219-222` (LOCKED,
    owner TASK-7.6, `toEqual`), `tests/advice/postflop.test.ts:567-576` (unlocked, `toStrictEqual`) and
    `tests/advice/approximate-label.test.ts:51-66` (unlocked, rest-destructure + `toStrictEqual`). All use cash
    views, so with A-1 (an absent key) they need **no edit**. If the user overrides A-1 with an always-present
    `null`, all three need editing, and the TASK-7.6 file needs `doit.py unlock`.
  - Casts and annotations: `tests/ui/review-numbers.acceptance.test.tsx:215,250` (LOCKED, TASK-9.3 / TASK-7.43),
    `tests/ui/hint.acceptance.test.tsx:106-111` and `tests/ui/hint-toggle.acceptance.test.tsx:83-88` (LOCKED, TASK-8.1),
    `tests/table/hinted.acceptance.test.ts:123` (LOCKED, TASK-8.2), `tests/advice/determinism.acceptance.test.ts:132-136,198`
    (LOCKED, TASK-7.15), `tests/advice/explanations.acceptance.test.ts:43,147` (LOCKED, TASK-7.10),
    `tests/bots/tag-playtest.acceptance.test.ts:20-27` (LOCKED, TASK-6.1),
    `tests/advice/approximate-label.acceptance.test.ts:57-85` (LOCKED, TASK-7.16), `e2e/review-numbers.spec.ts:190`
    (LOCKED, TASK-9.3). An optional field
    keeps every cast valid, so **no edit**.
  - Hand-built literals: `tests/table/hint.test.ts:45-70` (`Recommendation`),
    `tests/advice/advice-hardening.acceptance.test.ts:81-83` (LOCKED, TASK-7.33; `PostflopRecommendation`, unchanged type). **No edit.**
  - Exact key lists: `src/playtest/advice-check.ts:36-44` compares two `recommend()` results on the same view, so
    both have the same keys. **No edit.**
  - Pot numbers: the locked postflop tests with small stacks (`tests/advice/postflop-folding.acceptance.test.ts:150-180`,
    TASK-7.32) use full calls (call 8 with 12+ behind), so they are unchanged under D-5. The golden spots use
    `GOLDEN_STACK` deep stacks.
  - Sit-and-go tests that touch advice (`tests/ui/sit-and-go-chips.acceptance.test.tsx`,
    `tests/ui/sit-and-go-no-dollar.acceptance.test.tsx` [LOCKED, TASK-5.3]) pass the result through `hintCard` and
    `decisionRecord`, which copy only named fields. **No edit.**
  - Risk: bots call `recommend()` (`src/bots/rock.ts:30`, `maniac.ts:27`, `calling-station.ts:41`), so short-call
    pot spots can change a bot's postflop decision in seeded runs. No test pins seeded bot chip outcomes that
    depend on such a spot (audit of `toBe(<number>)` in `tests/playtest`, `tests/bots`). If any seeded test does
    change, the builder must stop and report it, not edit it.
- Judge scenario:
  1. Run `npx vitest run tests/advice/short-stack-note tests/advice/short-all-in` and check that all tests pass.
  2. In a Vitest scratch file, build a 3-seat sit-and-go level-1 hand with the user at 360 chips. Call
     `handleAdviceRequest({ id: 1, kind: 'recommend', view })` and check
     `value.shortStackNote === SHORT_STACK_NOTE`. Repeat at 400 chips (no key) and in cash at 200 (no key).
  3. Run `npm run playtest -- --game sng --size 9 --hands 10000 --seed 7 --check-advice` and check that it shows
     `Invariant violations: 0`.
  4. `git diff main --stat` touches only the eight files in §5.

## 11. Open questions
- None. Q-1 (note wording) and Q-2 (the stack is the chips behind at the decision) were answered in `doit/TASK-7.17/qa.md`.

## 12. Clarifications log
See `doit/TASK-7.17/qa.md`.
