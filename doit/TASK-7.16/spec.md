# Spec: TASK-7.16 — Label advice as approximate at non-reference table sizes

Status: READY
Task: TASK-7.16 · Parent/epic: TASK-7 · Requirements: REQ-041 (REQ-041.1 only) · Dream: limit-holdem-trainer

## 1. Summary
Every recommendation the user's advice path produces (`recommend()`, and so every hint, `gradeView()` grade and
review entry built on it) gains a field `approximateLabel`. At 3, 4, 5 and 7 dealt-in seats it reads
`approximate (based on 6-max)`, at 8 it reads `approximate (based on full ring)`, and at 2, 6, 9 and 10 it is
`null`. This is the data that the display stories TASK-8.4 (hint card) and TASK-9.9 (review entries) will show.
This story adds no screen text.

## 2. Scope
- In scope:
  - A pure helper `approximateLabel(dealtIn)` and the label type/constants in `src/advice/recommend.ts`.
  - `recommend()` returns its leaf recommendation plus `approximateLabel`. The `Recommendation` type gains the
    field.
  - `gradeView()` results carry the label through `result.recommendation.approximateLabel`. This needs no grade
    code change because `gradeView` already grades the `recommend()` result (`src/advice/grade.ts:162`).
  - Tests: one acceptance file and one unit file. Fix the one unlocked unit-test helper that hand-builds a
    `PostflopRecommendation` and passes it where a `Recommendation` is now required (`tests/table/hint.test.ts:46`).
- Not doing:
  - Showing the label on the hint card or the review panel (TASK-8.4, TASK-9.9). `hintCard`, `HintCardView`,
    `ReviewEntry`, `StoredReviewEntry` and every `.tsx` file stay unchanged.
  - Storing the label in hand records (`HandRecordDecision`, `decisionEntry`). The persisted format is unchanged.
  - The short-stack note (REQ-041.2) and any tournament logic (REQ-041.3).
  - Adding the field to `PreflopRecommendation` / `PostflopRecommendation` or to the top level of `GradeResult`,
    or changing `recommendPreflop`, `recommendPostflop`, `gradeDecision`, golden-spot code or charts (D-1, D-2).
  - Refactoring the duplicated reference-size names in `src/ui/config/GameConfigScreen.tsx:49-70` and
    `src/stats/healthy-ranges.ts:35-41` (a scope concern only).
  - Any change to advice output other than the new field: action, explanation, numbers and bot decisions stay
    identical.
- Scope budget: files=4, lines=230   (recommend.ts ≈ 30, acceptance test ≈ 150, unit test ≈ 40, hint.test.ts ≈ 5)

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | "Table size" means the number of dealt-in seats in the decision's view (`view.players.length`), not the size chosen on the setup screen. In a sit-and-go that shrinks from 9 to 7 players, advice is labelled `approximate (based on 6-max)`. | yes | The advice engine already picks its chart and ranges from `view.players.length` (`src/advice/preflop.ts:151`, `src/advice/ranges.ts:693`), so the label names the reference size the advice really used. A label based on the chosen size would be wrong after eliminations. | Use the session's configured size (needs table config in the advice layer, which only sees a `PlayerView`). |
| A-2 | The grade result "carries" the label through `result.recommendation.approximateLabel`, not through a new top-level `GradeResult` field. | yes | `GradeResult.recommendation` is documented as the recommendation the grade was based on, the same reference (`src/advice/grade.ts:62-63`). A top-level field would change every `gradeDecision` result and break the locked `toStrictEqual` checks in `tests/advice/grade.acceptance.test.ts:150-165` (TASK-7.4). | Add a top-level `approximateLabel` to `GradeResult` (needs a locked-test edit). |
| A-3 | The field is named `approximateLabel` and typed `ApproximateLabel \| null`, where `ApproximateLabel = 'approximate (based on 6-max)' \| 'approximate (based on full ring)'`. | yes | A literal union makes misspelt labels a type error. `null` matches the codebase's convention for absent values (`alternative`, `impliedRequiredEquityPct`). | `string \| null`; `{ approximate: boolean; reference }`. |

## 3. Current system
- TypeScript (strict), Vitest (`npm test` = `vitest run --coverage`), ESLint + Prettier (`npm run lint`), `tsc`
  (`npm run typecheck`) (`package.json` scripts). Coverage thresholds: ≥ 90% lines for
  `src/{engine,bots,advice,stats,playtest,table}/**` (`vite.config.ts:20-22`).
- `recommend(view, options)` dispatches to `recommendPreflop` or `recommendPostflop` and returns the result
  as is (`src/advice/recommend.ts:41-50`). `Recommendation = PreflopRecommendation | PostflopRecommendation`
  (`src/advice/recommend.ts:7`).
- Reference sizes: `referenceSizeOf(dealtIn)` gives 2 → `heads-up`, 3–7 → `6-max`, 8–10 → `full-ring`, and
  throws RangeError otherwise (`src/advice/preflop.ts:60-66`). Exact sizes are 2, 6, 9 and 10 (requirements
  REQ-005.4, `dreams/limit-holdem-trainer/requirements.md:124`).
- User advice paths:
  - Worker `recommend` → `recommend(view, userAdviceOptions(observed))` (`src/table/advice-service.ts:76-81`).
  - Worker `grade` / `decisionRecord` → `gradeView` (`src/table/hand-record.ts:208-211`).
  - Review → `reviewEntries` → `gradeView`, and `ReviewEntry.result` keeps the whole `GradeResult`
    (`src/table/review.ts:79-104`).
  - `gradeView` = `gradeDecision(recommend(view, advice), userAction)` (`src/advice/grade.ts:153-163`).
- Hand records copy selected fields only (`decisionEntry`, `src/table/hand-record.ts:172-204`), so a new
  recommendation field doesn't reach storage.
- Existing user-visible wording to stay consistent with: the setup-screen note
  `Advice will be approximate (based on 6-max).` / `(based on full ring).`
  (`src/ui/config/GameConfigScreen.tsx:66-70`) and the stats title `(6-max, approximate)`
  (`src/stats/healthy-ranges.ts:157`). The new labels use the same reference names (`6-max`, `full ring`).
- Import boundary (DoD#5): `tests/toolchain/boundary.test.ts`. `src/advice/recommend.ts` keeps importing only
  advice and engine modules.
- Existing code to reuse:
  - `src/advice/preflop.ts` → `referenceSizeOf` (mapping and RangeError for sizes outside 2–10).
  - `tests/advice/table-sizes.acceptance.test.ts:59-80` → the `viewAt(n, hero, hc, steps)` pattern
    (`createHand` with seats 1..n, button 1, stacked deck, `applyAction`, `playerView`). Copy it into the new test.
    Locked test files can't be imported from, and they export nothing.
  - `tests/advice/postflop.acceptance.test.ts` `fixedEquity` / the `equity` option of `RecommendOptions` → stub
    equity so multiway postflop checks don't sample (keeps the test fast).
  - `src/table/advice-service.ts` → `handleAdviceRequest` for the worker-path checks.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | Attach the label in `recommend()` (a wrapper spread `{ ...leaf, approximateLabel }`). The `Recommendation` type becomes `(PreflopRecommendation \| PostflopRecommendation) & { readonly approximateLabel: ApproximateLabel \| null }`. | Add the field inside `recommendPreflop`/`recommendPostflop`. | `recommend()` is the single entry point of every user advice path (§3). Changing the leaves would break the locked `toStrictEqual` in `tests/advice/postflop.acceptance.test.ts:124` (TASK-7.3/7.9) and many hand-built literals, for no user benefit. | no | n/a |
| D-2 | No top-level field on `GradeResult` (see A-2). | Top-level field. | Avoids editing a locked test. The review entry already holds `result.recommendation`. | no | n/a |
| D-3 | The label text comes straight from the ACs: `approximate (based on 6-max)` and `approximate (based on full ring)`. These are lower-case data strings. Capitalisation and placement on screen are for TASK-8.4/9.9. | — | The ACs fix the text exactly, so nothing needs asking. | no | n/a (AC text) |

## 5. Design

### Files to create / modify
- `src/advice/recommend.ts` — `ApproximateLabel` type, `APPROXIMATE_LABELS` constant, `approximateLabel()`,
  widened `Recommendation`, and `recommend()` attaching the field.
- `tests/advice/approximate-label.acceptance.test.ts` — new; SPEC-01..SPEC-04.
- `tests/advice/approximate-label.test.ts` — new; SPEC-05.
- `tests/table/hint.test.ts` — the `postflop()` helper (line 46) returns a `Recommendation` with
  `approximateLabel: null` so `hintCard(...)` still typechecks. No assertion changes.

### Components, interfaces and data
```ts
// src/advice/recommend.ts
export type ApproximateLabel = 'approximate (based on 6-max)' | 'approximate (based on full ring)';
/** Label per approximate table size (REQ-041.1, REQ-005.4). */
export const APPROXIMATE_LABELS: Readonly<Partial<Record<number, ApproximateLabel>>>;
//   { 3: '…6-max)', 4: '…6-max)', 5: '…6-max)', 7: '…6-max)', 8: '…full ring)' }
/** The label for advice at `dealtIn` seats; null at 2, 6, 9, 10. RangeError outside 2–10 (from referenceSizeOf). */
export function approximateLabel(dealtIn: number): ApproximateLabel | null;
export type Recommendation = (PreflopRecommendation | PostflopRecommendation) & {
  /** approximateLabel(view.players.length) (REQ-041.1). */
  readonly approximateLabel: ApproximateLabel | null;
};
```
- `approximateLabel(n)` first calls `referenceSizeOf(n)` so that sizes outside 2–10 (and non-integers) throw the
  existing RangeError. It then returns `APPROXIMATE_LABELS[n] ?? null`. The builder may derive the text from
  the reference size instead of a table, as long as the outputs match SPEC-05 exactly.
- `recommend()` computes the leaf recommendation exactly as today, then returns
  `{ ...leaf, approximateLabel: approximateLabel(view.players.length) }`. Its errors propagate unchanged (the
  leaf runs first, so its RangeErrors win).
- Invariants: the value is plain JSON data (it crosses the worker boundary), it is the same for every decision
  of one hand at a fixed dealt-in count, and it never changes `action`, `move`, `explanation` or any number.

### Rules and algorithms
| dealt-in seats | reference | approximateLabel |
|---|---|---|
| 2 | heads-up | null |
| 3, 4, 5, 7 | 6-max | `approximate (based on 6-max)` |
| 6 | 6-max | null |
| 8 | full ring | `approximate (based on full ring)` |
| 9, 10 | full ring | null |

Worked example: a 5-seat hand, hero on the flop facing a bet. `recommend(view)` gives the same action and numbers
as before, plus `approximateLabel: 'approximate (based on 6-max)'`. `gradeView(view, 'fold')` gives
`result.recommendation.approximateLabel === 'approximate (based on 6-max)'`.

### Error handling and configuration
- No new errors. `approximateLabel(1)` / `(11)` throw the existing
  `RangeError('No reference size for <n> dealt-in seats')`. A real view always has 2–10 players, so
  `recommend()` never hits this.
- No configuration.

## 6. Behaviour specification

### SPEC-01: 6-max-mapped sizes are labelled approximate (based on 6-max)
- Verifies: AC#1, DoD#1
- Behaviour: Given a hero decision view with 3, 4, 5 or 7 dealt-in seats, When `recommend(view)` is called
  (preflop for every one of these sizes, and on the flop at 4 and 7 seats with stubbed equity), Then the result's
  `approximateLabel` is exactly `'approximate (based on 6-max)'`. The worker reply
  `handleAdviceRequest({ id: 1, kind: 'recommend', view })` has `ok: true` and its `value.approximateLabel` is
  the same string.
- Verification: acceptance `tests/advice/approximate-label.acceptance.test.ts::AC#1 advice at 3, 4, 5 and 7 players is labelled approximate (based on 6-max)`

### SPEC-02: size 8 is labelled approximate (based on full ring)
- Verifies: AC#2, DoD#1
- Behaviour: Given a hero decision view with 8 dealt-in seats, When `recommend(view)` is called preflop and on
  the flop (stubbed equity), Then `approximateLabel` is exactly `'approximate (based on full ring)'`. The worker
  `recommend` reply carries the same value.
- Verification: acceptance `tests/advice/approximate-label.acceptance.test.ts::AC#2 advice at 8 players is labelled approximate (based on full ring)`

### SPEC-03: reference sizes carry no approximate label
- Verifies: AC#3, DoD#1
- Behaviour: Given a hero decision view with 2, 6, 9 or 10 dealt-in seats, When `recommend(view)` is called
  (preflop for each size, and on the flop at 2 and 10 seats with stubbed equity), Then `approximateLabel` is
  `null`, and no string value anywhere in the result (checked through `JSON.stringify`) contains `approximate`.
  The worker `recommend` reply has `approximateLabel: null`.
- Verification: acceptance `tests/advice/approximate-label.acceptance.test.ts::AC#3 advice at 2, 6, 9 and 10 players carries no approximate label`

### SPEC-04: a graded decision at size 5 carries the recommendation's label
- Verifies: AC#4, DoD#1
- Behaviour: Given a hero decision view with 5 dealt-in seats (one preflop, one on the flop with stubbed
  equity), and a legal user action, When `gradeView(view, action)` is called and when the worker
  `handleAdviceRequest({ id: 1, kind: 'grade', view, userAction })` replies, Then in both results
  `recommendation.approximateLabel` is exactly `'approximate (based on 6-max)'` and equals
  `recommend(view).approximateLabel` (same options). The grade, rule id and margin match
  `gradeDecision(recommend(view), action)`.
- Verification: acceptance `tests/advice/approximate-label.acceptance.test.ts::AC#4 a graded decision at 5 players carries the same approximate label as the recommendation`

### SPEC-05: approximateLabel maps every size and rejects impossible sizes
- Verifies: AC#1, AC#2, AC#3, DoD#4
- Behaviour: Given `approximateLabel(n)`, When n runs over 2..10, Then the outputs are exactly
  `[null, '…6-max)', '…6-max)', '…6-max)', null, '…6-max)', '…full ring)', null, null]` (full strings). When n is
  1, 11 or 4.5, Then it throws RangeError. And `recommend(view)` with the label removed deep-equals the leaf
  (`recommendPreflop(view)` preflop, `recommendPostflop(view, { equity })` postflop), so no other field changes.
- Verification: unit `tests/advice/approximate-label.test.ts::approximateLabel maps 2-10 and rejects other sizes`

### SPEC-06: checks, golden spots, coverage, boundary and CI stay green
- Verifies: DoD#2, DoD#3, DoD#4, DoD#5, DoD#7, DoD#8, DoD#9, DoD#10, DoD#11, DoD#12
- Behaviour: Given the branch, When the full checks run, Then lint, typecheck and the whole Vitest suite pass
  with zero errors. This includes the golden-spot suite (`tests/golden/`, unaffected because golden code calls
  the leaf recommenders), the coverage thresholds and the import boundary (`tests/toolchain/boundary.test.ts`).
  N/A notes: DoD#7 and DoD#12 don't apply (no screen or dialog changes). DoD#8: no network code is added.
  DoD#9: the label text comes from the ACs and is not strategy content. DoD#10: CI runs on push. DoD#11: the
  orchestrator publishes the story doc.
- Verification: command `npm run lint && npm run typecheck && npm test`

### SPEC-07: 10,000-hand playtest has zero invariant violations and advice is stable
- Verifies: DoD#6
- Behaviour: Given the branch, When the playtest runs 10,000 hands at an approximate size with the advice
  recomputation check on, Then it reports `Invariant violations: 0` and exits 0.
- Verification: command `npm run -s playtest -- --hands 10000 --seed 42 --size 5 --check-advice | grep -x "Invariant violations: 0"`

## 7. Edge cases
- Boundary sizes 2/3, 6/7, 7/8 and 8/9: all covered by SPEC-01..03 and SPEC-05.
- Sizes outside 2–10 / non-integers: SPEC-05 (RangeError). A real `PlayerView` can't produce them.
- A sit-and-go that shrinks during play: the label follows the dealt-in count of each view (A-1). Covered by
  the per-size checks, since the label depends only on `view.players.length`.
- Folded or all-in players still count as dealt in (`view.players` lists every dealt-in seat,
  `src/engine/player-view.ts:44`). This matches the chart choice, so no separate case is needed.
- A caller-supplied `chart` option: `recommendPreflop` already rejects a chart whose reference size differs
  (`src/advice/preflop.ts:153-157`), so the label can't disagree with the chart used. N/A.
- Concurrency, interruption, permissions, duplicates: N/A (a pure function on plain data).

## 8. Security considerations
- Trust boundary: worker messages are already shape-checked (`src/table/advice-service.ts:62-67`). The new
  field is computed from `view.players.length`, never read from the message. N/A otherwise.
- No authn/authz, secrets, injection, logging, new dependencies or randomness. N/A.

## 9. Non-functional
- Advice latency: one object spread per `recommend()` call, which is negligible. No speed test is added (the
  standing rule keeps speed checks in the opt-in slow group, and none is needed here).
- Determinism: the label is a pure function of the view, so `--check-advice` stays clean (SPEC-07).

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run playtest -- --hands 10000 --seed 42 --size 5 --check-advice` (end to end through the advice engine at an approximate size)
- New tests:
  - `tests/advice/approximate-label.acceptance.test.ts` → SPEC-01, SPEC-02, SPEC-03, SPEC-04
  - `tests/advice/approximate-label.test.ts` → SPEC-05
- Locked tests touched: none. Checked: `tests/advice/postflop.acceptance.test.ts:124` (TASK-7.3/7.9) uses
  `toStrictEqual` on `recommendPostflop`, which is unchanged (D-1). `tests/advice/grade.acceptance.test.ts:150-165`
  (TASK-7.4) uses `toStrictEqual` on `gradeDecision` with hand-built inputs, which is unchanged (D-2).
  `tests/ui/game-config-players.acceptance.test.tsx` (TASK-2.2) checks the setup note, which is unchanged.
  Locked tests that compare `recommend()` with `recommend()` (`tests/ui/hint*.acceptance.test.tsx`,
  `tests/ui/hint-worker.acceptance.test.ts`) stay equal on both sides.
- Unlocked test edited: `tests/table/hint.test.ts` (`postflop()` helper type and field only).
- Judge scenario:
  1. Run `npx vitest run tests/advice/approximate-label` and check that all tests pass.
  2. In a quick script or the Vitest file, build a 5-seat preflop view and call
     `handleAdviceRequest({ id: 1, kind: 'recommend', view })`. Check that
     `value.approximateLabel === 'approximate (based on 6-max)'`. Repeat at 6 seats (null) and at 8 seats
     (full ring).
  3. Run `npm run playtest -- --hands 10000 --seed 42 --size 5 --check-advice` and check that it shows
     `Invariant violations: 0`.
  4. `git diff main --stat` touches only the four files listed in §5.

## 11. Open questions
- None.

## 12. Clarifications log
See `doit/TASK-7.16/qa.md`.
