# Spec: TASK-16.2 — Playtest records whether each bot bet or raise was value or a bluff rule

Status: READY (approved 2026-12-14, autopilot)
Task: TASK-16.2 · Parent/epic: TASK-16 · Requirements: REQ-110.11, REQ-110.12 · Dream: bot-bluffing

## 1. Summary
The headless playtest harness gets a per-bet record: for every bot bet and raise it says whether a value decision
or which bluff rule ('continuation-bet bluff', 'semi-bluff', 'river bluff') made it, with the inputs the
E01-S11 audit (TASK-16.10) needs. The bots gain "traced" decision entry points that return the action plus its
reason; the app worker keeps calling the action-only entry points, so nothing new reaches the advice engine, the
hand record, storage or the UI. Bot actions are unchanged (same draws, same moves), so no pinned output moves.

## 2. Scope
- In scope:
  - `src/bots/bluff.ts`: `BluffReason`, `BluffTrace`, `StyleDecision`, `riverBluffTrace` (riverBluff becomes its
    `.action`).
  - `src/bots/tag.ts`: `decideTagTraced` (decideTag becomes its `.action`).
  - `src/bots/decide.ts`: `decideStyleTraced` (decideStyle becomes its `.action`).
  - `src/playtest/bet-record.ts` (new): `BET_REASONS`, `BetReason`, `BetRecord`, `DecisionTrace`, `DecisionSink`,
    `betRecord`.
  - `src/playtest/policy.ts` / `src/playtest/runner.ts`: optional sink through the policy factories; new seam
    `PlaytestSeams.onBet` called once per accepted bot bet/raise.
  - Tests: one new acceptance file, one new unit file.
- Not doing:
  - No CLI output, report line or flag (TASK-16.6 prints bluff figures). `PlayedHand`, `PlaytestSummary`,
    `formatHand` and every CLI string stay byte-identical.
  - No audit of the records against the bluff rules (TASK-16.10).
  - No new bluff rules (continuation-bet TASK-16.3, semi-bluff TASK-16.4) and no change to any bot decision,
    style file, probability or RNG draw order.
  - No change under `src/advice`, `src/engine`, `src/table`, `src/storage`, `src/stats`, `src/ui`, `src/pwa`,
    `public`, `e2e`, `package.json`, CI config. No new e2e journey, no new dependency.
  - No edits to any existing locked test; the 3 known opt-in slow failures (TASK-16.7-owned) stay untouched.
- Scope budget: files=8, lines=640   (bluff.ts ≈ 40; tag.ts ≈ 20; decide.ts ≈ 15; policy.ts ≈ 25; runner.ts ≈ 30;
  bet-record.ts ≈ 75; acceptance test ≈ 330 (5 ACs, about 65 lines each incl. the shared 1,000-hand run and the
  app-worker hand driver); unit test ≈ 100)

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | Records cover every seat played by the harness's bot policies: in line-up / seatStyles runs the bot seats (seat 1, the user stand-in, is not recorded); in the default all-TAG run every seat, style 'TAG'. Seats played by `userPolicy` or a custom `makePolicy` that ignores the sink are not recorded. | yes | Mirrors how style-check counts seats (`src/playtest/style-check.ts:86-93`, its A-1), which TASK-16.6 will report alongside. | Record seat 1 in line-up runs too |
| A-2 | 'value' = every bot bet or raise not produced by a bluff rule, including TAG's preflop mixed alternatives and the Maniac's random raises. | yes | REQ-110: only the three bluff rules turn a value decision into a bluff; mixing is not a bluff rule. | A separate 'mixed' reason |
| A-3 | `betsOnStreet` = bets and raises already made on the street before this action, the big blind counting as 1 preflop. | yes | Same counting as `cappedStreets` (`src/playtest/runner.ts:315`) and `MAX_BETS_PER_STREET`. River bluff in AC#3 = 0. | Exclude the big blind |
| A-4 | `liveOpponents` = other seats not folded, all-in seats included. | yes | Same count the river-bluff rule uses (`src/bots/bluff.ts:59`), so the audit compares like with like. | Exclude all-in seats |
| A-5 | `handClass` is `classifyCombo(holeCards, board)` postflop and `null` preflop. | yes | The class needs a board (`src/advice/ranges.ts:562`); bluff rules are postflop only. | Omit preflop records |
| A-6 | `foldChance` is set only for pure bluffs ('continuation-bet bluff', 'river bluff'); `breakEvenFoldRate` is set for every bluff (semi-bluffs included); both are `null` on 'value' records. | yes | AC#3: a semi-bluff record has "the same fields with no fold chance". | Null break-even on semi-bluffs |
| A-7 | Records are delivered through a callback seam `PlaytestSeams.onBet`, not stored on `PlayedHand`; they are emitted only for actions the engine accepted (`result.ok`), in action order. Without `onBet` no record is built. | yes | Keeps PlayedHand, CLI output and cli.test.ts literals unchanged; memory stays O(1) in hands; zero cost for runs that don't ask. | A `bets` array on PlayedHand |
| A-8 | `valueDecision` stores the value action's type ('fold' / 'check' / 'call' / 'bet' / 'raise'). | yes | AC#3 states "the value decision 'check'". | Store the full Action |
| A-9 | The bluff reason strings live in `src/bots/bluff.ts` (`BluffReason`), mapped from `BluffRule` by a `Record<BluffRule, BluffReason>` so TASK-16.3/16.4 must name their reason when they add a rule. | yes | One source of truth; the typechecker forces the mapping. | Reason strings only in the playtest module |

## 3. Current system
- TypeScript, Vitest (`npm test` = `vitest run --coverage`), ESLint + Prettier (`npm run lint`), `tsc` typecheck;
  playtest CLI via `npm run playtest` (Node type stripping + `tools/playtest/resolve-ts.js`).
- Bot entry points: `decideStyle(view, style, random)` (`src/bots/decide.ts:10`) dispatches to `decideTag` /
  `decideManiac` / `decideCallingStation` / `decideRock`. `decideTag` (`src/bots/tag.ts:71`) passes postflop
  advice moves through `riverBluff` when a seeded generator is given (`src/bots/tag.ts:80-82`). `riverBluff`
  (`src/bots/bluff.ts:47-63`) returns the bet only when all river-bluff conditions hold; `foldChance`
  (`:26`) and `breakEvenFoldRate` (`:35`) are already exported.
- Only bluff rule so far: `BLUFF_RULES = ['river-bluff']` (`src/bots/style.ts:62`).
- App path: the advice worker's bot request calls `decideStyle` (`src/table/advice-service.ts:53`, `:70-73`) and
  answers a bare `Action`; `stepBot` uses `decideTag` (`src/table/session.ts:810-816`). Neither changes.
- Harness: `PolicyFactory = (code, seat) => SeatPolicy` (`src/playtest/runner.ts:119`); `playHand` builds one
  policy per dealt-in seat (`:260`) and loops `policy(view)` → `engine.applyAction` → `onAction` hook (`:273-290`).
  `runPlaytest` builds per-hand seams with `seatStylesPolicyFactory(seats)` for line-up runs (`:413`); the default
  is `allTag` (`:198`). Policies come from `src/playtest/policy.ts` (`seededTagPolicy` `:13-16`,
  `seatStylesPolicyFactory` `:44-53`, user seat = seededTagPolicy).
- Stored hand record: `HandRecord` / `handRecord` / `parseHandRecord` (`src/table/hand-record.ts:74-108, 220, 467`).
  `git diff v1.1.0 HEAD -- src/table/hand-record.ts src/storage src/engine/hand.ts src/engine/player-view.ts
  src/table/session.ts` is empty at spec time, so the current shape is the v1.1.0 shape.
- No file under `src/` outside `src/playtest/` imports from `src/playtest/` (checked at spec time).
- Existing code to reuse:
  - `src/bots/bluff.ts` → `foldChance`, `breakEvenFoldRate`, `MAX_BLUFF_OPPONENTS` live-count logic.
  - `src/advice/ranges.ts` → `classifyCombo`, `StrengthClass` for `handClass`.
  - `src/playtest/runner.ts` → `runPlaytest`, `playHand`, `handReplayCode`; `toAction` for matching actions.
  - `src/table/session.ts` → `seatSession`, `dealHand`, `nextStep`, `botTurn`, `applyBotDecision`, `userActions`,
    `applyUserAction`, `completedHand` (app-path hand driver, as in `tests/table/bot-step-seeded.acceptance.test.ts`).
  - `src/table/advice-service.ts` → `handleAdviceRequest` (the worker's handler, no real Worker needed).
  - `src/storage/hand-store.ts` → `openHandStore(new IDBFactory())` with `fake-indexeddb` for "stored history"
    (pattern in `tests/storage/hand-records.acceptance.test.ts:33-46`).

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | Traced entry points (`decideStyleTraced`, `decideTagTraced`, `riverBluffTrace`) return `StyleDecision {action, value, bluff}`; the existing action-only functions return `.action` and stay what the app calls. | A global/side-channel flag; returning the reason from decideStyle itself | Task note's suggested way; the worker response type stays `Action`, so AC#4 holds by construction. | no | n/a |
| D-2 | The sink reaches policies as an optional third `PolicyFactory` parameter; `playHand` passes it to `makePolicy` only (never `userPolicy`). | A new seam per factory; wrapping policies | Existing factories with 2 params stay assignable; no existing caller changes. | no | n/a |
| D-3 | Spec-time probe pins (seed 42, Mixed, 6 seats): hand 790, seat 6 (TAG) river bet 8 is a river bluff with 2 live opponents, Air, pot before the bet 86 (break-even 8/94), fold chance 17/105; seat 4 (Maniac) bet the flop for value. App path: `seatSession()` dealt `replayCodeFromWords([6, 7, 2, 1])`, bots answered by `handleAdviceRequest`, user check/call → seat 1 (TAG) river-bluffs. | Search for a hand inside the test | Fixed, reviewable pins; the oracle (unseeded `decideTag` = check) is independent of the code under test. | no | n/a |

## 5. Design

### Files to create / modify
- `src/bots/bluff.ts` — add `BluffReason`, `BluffTrace`, `StyleDecision`, `BLUFF_REASON`, `riverBluffTrace`; `riverBluff` returns `riverBluffTrace(...).action`.
- `src/bots/tag.ts` — add `decideTagTraced`; `decideTag` returns `decideTagTraced(...).action`.
- `src/bots/decide.ts` — add `decideStyleTraced`; `decideStyle` returns `decideStyleTraced(...).action`.
- `src/playtest/bet-record.ts` — new: reason list, record type, sink types, `betRecord` builder.
- `src/playtest/policy.ts` — optional `sink` on `seededTagPolicy` and on the factory returned by `seatStylesPolicyFactory` (bot seats only).
- `src/playtest/runner.ts` — `PolicyFactory` third param, `PlaytestSeams.onBet`, emission in `playHand`, `allTag` forwards the sink.
- `tests/playtest/bet-record.acceptance.test.ts` — new: AC#1–AC#5.
- `tests/playtest/bet-record.test.ts` — new: `betRecord` field rules, sink plumbing edges.

### Components, interfaces and data
```ts
// src/bots/bluff.ts
export type BluffReason = 'continuation-bet bluff' | 'semi-bluff' | 'river bluff';
export const BLUFF_REASON: Readonly<Record<BluffRule, BluffReason>> = { 'river-bluff': 'river bluff' };
export type BluffTrace =
  | { readonly reason: 'continuation-bet bluff' | 'river bluff'; readonly foldChance: number; readonly breakEvenFoldRate: number }
  | { readonly reason: 'semi-bluff'; readonly breakEvenFoldRate: number };
/** action = what the bot plays; value = the move without bluff rules; bluff non-null iff a bluff rule replaced value. */
export interface StyleDecision { readonly action: Action; readonly value: Action; readonly bluff: BluffTrace | null }
export function riverBluffTrace(view, value, style, random): StyleDecision; // same checks and draw order as today
export function riverBluff(view, value, style, random): Action;              // = riverBluffTrace(...).action

// src/bots/tag.ts
export function decideTagTraced(view: PlayerView, options?: TagOptions): StyleDecision;
// src/bots/decide.ts
export function decideStyleTraced(view: PlayerView, style: StyleName, random: BotRandom): StyleDecision;

// src/playtest/bet-record.ts
export const BET_REASONS = ['value', 'continuation-bet bluff', 'semi-bluff', 'river bluff'] as const;
export type BetReason = (typeof BET_REASONS)[number];
export interface DecisionTrace { readonly view: PlayerView; readonly style: StyleName; readonly decision: StyleDecision }
export type DecisionSink = (trace: DecisionTrace) => void;
export interface BetRecord {
  readonly hand: number;            // PlayedHand.number
  readonly actionNumber: number;    // 1-based among player actions, blinds excluded (as HandViolation)
  readonly seat: SeatNumber;
  readonly style: StyleName;
  readonly street: 'preflop' | 'flop' | 'turn' | 'river';
  readonly action: Action;          // the bet or raise played
  readonly reason: BetReason;
  readonly handClass: StrengthClass | null;   // null preflop (A-5)
  readonly liveOpponents: number;             // A-4
  readonly betsOnStreet: number;              // A-3
  readonly checkedThisStreet: boolean;        // the seat has a 'check' on this street in view.actions
  readonly valueDecision: Action['type'];     // A-8
  readonly foldChance: number | null;         // pure bluffs only (A-6)
  readonly breakEvenFoldRate: number | null;  // bluffs only (A-6)
}
/** Builds the record; throws RangeError if decision.action is not a bet or raise. */
export function betRecord(hand: number, actionNumber: number, trace: DecisionTrace): BetRecord;

// src/playtest/runner.ts
export type PolicyFactory = (code: ReplayCode, seat: SeatNumber, sink?: DecisionSink) => SeatPolicy;
export interface PlaytestSeams { …existing; /** Called once per accepted bot bet/raise, in order. */ readonly onBet?: (record: BetRecord) => void }
```
- Invariant: `decideStyle(view, s, botRandom(n))` deep-equals `decideStyleTraced(view, s, botRandom(n)).action`
  for every view, style and seed, and consumes the same draws (so every pinned playtest, golden and e2e output is
  unchanged).
- For non-TAG styles and every TAG preflop decision: `value = action`, `bluff = null`.
- TAG postflop with `random`: `value = advice.move`; `action`/`bluff` from `riverBluffTrace`.

### Rules and algorithms
- `playHand`: when `seams.onBet` is set, it builds `sink = (t) => { last = t }` and calls `makePolicy(code, seat,
  sink)`; `userPolicy(code, seat)` gets no sink. Before each `policy(view)` it sets `last = null`. After
  `engine.applyAction` returns `ok`, if the action type is 'bet' or 'raise' and `last !== null` and
  `last.decision.action === action` (same object), it calls `onBet(betRecord(number, actionNumber, last))`
  before the `onAction` violation handling ends the loop. Without `onBet`, no sink is created.
- `betRecord`: `reason = bluff?.reason ?? 'value'`; `foldChance = bluff && 'foldChance' in bluff ? bluff.foldChance
  : null`; `breakEvenFoldRate = bluff?.breakEvenFoldRate ?? null`; street = `view.street`; the rest from `view`.
- Worked example (D-3, hand 790): actions on the river before seat 6 are checks → `betsOnStreet 0`,
  `checkedThisStreet false`; two other seats are still in → `liveOpponents 2`; `breakEvenFoldRate = 8 / (86 + 8) = 0.0851…`;
  `foldChance = 17/105 = 0.1619…`; `valueDecision 'check'`; `reason 'river bluff'`. Seat 4's flop bet 4:
  `reason 'value'`, `valueDecision 'bet'`, both rates null. Preflop raises in that hand: seat 2 raise 8
  (`betsOnStreet 1`), seat 4 raise 12 (`2`), seat 6 raise 16 (`3`).

### Error handling and configuration
- `betRecord` throws `RangeError('Not a bet or raise')` when `trace.decision.action.type` is not bet/raise
  (unreachable from playHand; guards direct callers).
- No configuration, no defaults beyond "no `onBet` → no records".

## 6. Behaviour specification

### SPEC-01: River bluff and flop value bet are recorded as such
- Verifies: AC#1, DoD#1
- Behaviour: Given `runPlaytest({ hands: 1000, seed: 42, size: 6, lineUp: 'Mixed' }, onHand, { onBet })`, When
  hand 790 is recorded, Then the record with `seat 6, street 'river', action {bet 8}` has `reason 'river bluff'`
  and `style 'TAG'`, the record with `seat 4, street 'flop', action {bet 4}` has `reason 'value'` and
  `style 'Maniac'`, and the oracle `decideTag(view)` (no generator, so no bluff) on seat 6's river view is a check.
- Verification: acceptance `tests/playtest/bet-record.acceptance.test.ts::AC#1 a TAG river bluff is recorded as river bluff and another bot's flop bet as value`

### SPEC-02: One record per bot bet and raise in a 1,000-hand Mixed 6-max run
- Verifies: AC#2, DoD#1, DoD#4
- Behaviour: Given the same 1,000-hand run (0 violations), When it finishes, Then the number of records equals
  the number of 'bet'/'raise' entries in `hand.record.actions` by seats with `hand.lineUp[seat-1].kind === 'bot'`,
  summed over all hands; matched one-to-one by (hand, actionNumber) each record's seat, type and amount equal the
  action's; every `reason` is exactly one of `BET_REASONS`; at least one record is 'river bluff' and at least one
  'value'; no record has seat 1. The run takes ≈2 s (spec-time probe), within the every-push suite.
- Verification: acceptance `tests/playtest/bet-record.acceptance.test.ts::AC#2 every bot bet and raise has exactly one record with one reason`

### SPEC-03: The river-bluff record carries the audit inputs; a semi-bluff record has no fold chance
- Verifies: AC#3, DoD#1
- Behaviour: Given hand 790's river-bluff record, When read, Then it equals `{ hand 790, actionNumber 19, seat 6,
  style 'TAG', street 'river', action {seat 6, bet, 8}, reason 'river bluff', handClass 'air', liveOpponents 2,
  betsOnStreet 0, checkedThisStreet false, valueDecision 'check' }` with `breakEvenFoldRate` ≈ 8/94 (independently
  computed as 8 / (sum of `added` of `hand.final.actions` before the bet + 8), to 1e-9) and `foldChance` ≈ 17/105
  (to 1e-9) and `foldChance >= breakEvenFoldRate`. And Given `betRecord` on a river-bluff view with a decision whose
  bluff is `{ reason: 'semi-bluff', breakEvenFoldRate: 0.2 }`, Then the record has every same field, `reason
  'semi-bluff'`, `breakEvenFoldRate 0.2` and `foldChance null`.
- Verification: acceptance `tests/playtest/bet-record.acceptance.test.ts::AC#3 a river bluff record holds the audit fields and a semi-bluff record has no fold chance`

### SPEC-04: Nothing reaches the worker messages, PlayerView, advice inputs, hand record or stored history
- Verifies: AC#4, DoD#1, DoD#7
- Behaviour: Given `seatSession()` dealt `replayCodeFromWords([6, 7, 2, 1])`, bots answered only through
  `handleAdviceRequest({ kind: 'bot', view, style, seed })` (from `botTurn`) and applied with `applyBotDecision`,
  the user checking or calling, When the hand ends, Then (a) a bot river bet occurred whose unseeded
  `decideTag(view)` is a check (a bluff happened); (b) every request's keys are exactly
  `id, kind, view, style, seed` and every response `value` has keys ⊆ `seat, type, amount`; (c) every view's keys
  equal the pinned PlayerView list `seat, holeCards, stakes, button, street, board, players, pots, currentBet,
  betCount, toAct, actions, legalActions, earlierShowdowns, gameType, level`; (d) the recursive key sets of
  `completedHand(table)`, `handRecord(...)` and the record read back from `openHandStore(new IDBFactory())` contain
  no key matching `/bluff|reason|valueDecision|foldChance|breakEven|handClass|liveOpponents|betsOnStreet/i`; and
  (e) no `.ts`/`.tsx` file under `src/` outside `src/bots/` and `src/playtest/` contains
  `decideStyleTraced|decideTagTraced|riverBluffTrace|StyleDecision|BluffTrace|BetRecord|BetReason|betRecord` as a
  whole word or imports from a `playtest/` path, and `src/table/advice-service.ts` imports `decideStyle`.
- Verification: acceptance `tests/playtest/bet-record.acceptance.test.ts::AC#4 a bot bluff played through the worker leaves no reason in messages, views, hand record or store`

### SPEC-05: The saved hand record of a bluff hand has the v1.1.0 shape
- Verifies: AC#5, DoD#7
- Behaviour: Given the SPEC-04 hand saved through `openHandStore(new IDBFactory()).add` and read back, When its
  keys are compared with the v1.1.0 schema pinned in the test, Then the top-level keys are exactly `sessionId,
  handNumber, completedAt, replayCode, gameType, stake, level, stakes, lineUp, button, userSeat, seats,
  userHoleCards, actions, decisions, board, shown, result` (no `forcedFold` / `unreviewable` on this hand); each seat's keys are exactly `seat, kind, botId, name, style, startingStack`; each action's keys
  exactly `street, seat, type, amount, added`; each decision's keys exactly `street, action, recommended,
  alternative, ruleId, basis, equityPct, requiredEquityPct, opponentBasis, explanation, grade, hinted`; and the
  read-back record deep-equals `parseHandRecord(structuredClone(saved))`.
- Verification: acceptance `tests/playtest/bet-record.acceptance.test.ts::AC#5 a saved bluff hand record has exactly the v1.1.0 fields`

### SPEC-06: The stored format and app code are unchanged since v1.1.0
- Verifies: AC#5, DoD#7
- Behaviour: Given the finished branch, When diffed against tag v1.1.0, Then there is no change to the stored
  record code or the app's bot path.
- Verification: command `git diff --exit-code v1.1.0 -- src/table/hand-record.ts src/table/session-record.ts src/storage src/engine/hand.ts src/engine/player-view.ts src/table/advice-service.ts src/ui`

### SPEC-07: betRecord field rules at the edges
- Verifies: AC#3, AC#2
- Behaviour: Given hand-built views (createHand + applyAction + playerView): (a) a preflop raise by the first
  raiser has `betsOnStreet 1`, `handClass null`, `reason 'value'`, both rates null; (b) a flop check-raise (the
  seat checked, then raises) has `checkedThisStreet true`, `betsOnStreet 1`; (c) a decision whose action is a
  call throws RangeError('Not a bet or raise'); (d) `playHand` with `onBet` and a custom `makePolicy` that ignores
  the sink emits no records, and `playHand` with `onBet` and the default factory (all TAG) emits records for any
  seat including seat 1 with style 'TAG' (A-1); (e) a `userPolicy` seat is never recorded; (f) an engine-rejected
  bet (stub engine returning `ok: false`) emits no record.
- Verification: unit `tests/playtest/bet-record.test.ts::betRecord fields and sink plumbing`

### SPEC-08: Traced and action-only entry points agree
- Verifies: DoD#2, DoD#5
- Behaviour: Given every bot decision of the 1,000-hand run, When `decideStyle` and `decideStyleTraced` are
  called with fresh `botRandom(seed)` of the same seed, Then the actions deep-equal (checked inside the AC#2 run
  by replaying each recorded view: `decideStyle(view, style, botRandom(botDecisionSeed(code, view)))` equals the
  record's action). Plus the whole existing suite (bot-replay, golden spots, re-pinned TAG tests) passes unedited.
- Verification: unit `tests/playtest/bet-record.test.ts::traced decisions equal the action-only decisions`

### SPEC-09: Suite, lint, typecheck, coverage and slow group
- Verifies: DoD#2, DoD#3, DoD#4, DoD#8
- Behaviour: `npm run lint`, `npm run typecheck`, `npm test` (with coverage thresholds) pass; `npm run test:slow`
  shows exactly the 3 known TASK-16.7-owned failures (tag-short-handed-playtest 3/4-seat WTSD, check-styles-three-seats
  aggression) and no other; no 100,000-hand run added to the every-push suite; CI green on the branch.
- Verification: command `npm run lint && npm run typecheck && npm test && npm run test:slow`

### SPEC-10: Mixed 6-max check-styles figures are unchanged
- Verifies: DoD#5
- Behaviour: Given `npm run -s playtest -- --hands 100000 --seed 42 --size 6 --lineup mixed --check-styles`, When
  it finishes, Then it exits 0 and prints exactly TASK-16.1's "After" figures: TAG 18.8 / 14.4 / 60.5, Calling
  station 59.7 / 7.1 / 17.7, Maniac 55.6 / 53.0 / 82.3, Rock 8.4 / 7.0 / 50.0, 40,280 hands ended at showdown, user
  seat BB/100 1.67; the figures go into the story document.
- Verification: command `npm run -s playtest -- --hands 100000 --seed 42 --size 6 --lineup mixed --check-styles`

### SPEC-11: Not applicable DoD items recorded
- Verifies: DoD#6, DoD#9
- Behaviour: No review text is added, so no new Playwright/axe test (DoD#6 N/A; existing `npm run e2e` still
  passes unchanged). Story documentation is written and published with `backlog doc` by the factory's docs step.
- Verification: manual `npm run e2e` passes (run alone); `backlog doc list --plain` shows the TASK-16.2 story doc

## 7. Edge cases
- Empty / boundary: a hand with no bot bet → no records (covered implicitly by SPEC-02 counts); preflop bets
  (SPEC-07a); check-raise (SPEC-07b); short all-in bet/raise amounts are ordinary 'bet'/'raise' actions (counted in
  SPEC-02).
- Invalid input: `betRecord` on a non-bet decision (SPEC-07c).
- Engine rejection / violation mid-hand: record only for accepted actions (SPEC-07f).
- Non-bot seats: userPolicy and custom factories (SPEC-07d/e).
- Duplicates: one record per action — the sink is cleared before each decision and matched by object identity
  (SPEC-02 one-to-one).
- Concurrency / interruption / permissions / dependency failure: N/A — synchronous in-process harness.
- Replacement bots: same style seat, recorded under that style (covered by SPEC-02 over 1,000 hands).

## 8. Security considerations
N/A for trust boundaries: no new input surface, network, storage or dependency. The design goal is
non-leakage of bot reasoning to the player, verified by SPEC-04/05/06. Randomness unchanged (seeded botRandom; the
traced path draws exactly what the action-only path draws).

## 9. Non-functional
- The 1,000-hand Mixed run in the acceptance file takes about 2 s (probe: 2.06 s without records); the file's
  total stays under 10 s. Recording costs nothing when `onBet` is absent.
- No 100,000-hand or timing checks added to the every-push suite (DoD#4); performance with bluff rules is
  TASK-16.13's.

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run -s playtest -- --hands 100000 --seed 42 --size 6 --lineup mixed --check-styles`
- New tests: `tests/playtest/bet-record.acceptance.test.ts` → SPEC-01..05; `tests/playtest/bet-record.test.ts` →
  SPEC-07, SPEC-08.
- Judge scenario: run `npx vitest run tests/playtest/bet-record.acceptance.test.ts tests/playtest/bet-record.test.ts`;
  in a scratch script run `runPlaytest({hands: 1000, seed: 42, size: 6, lineUp: 'Mixed'}, …, { onBet })`, print
  hand 790's records and the reason counts; mutate (e.g. map river-bluff to 'value', drop the sink clear, pass the
  sink to userPolicy) and confirm the acceptance file fails; run the SPEC-06 git diff; run the check-styles
  command and compare with SPEC-10. Run `npm test`, `npm run e2e` and `npm run test:slow` one at a time, never
  concurrently.

## 11. Open questions
(none)

## 12. Clarifications log
See `doit/TASK-16.2/qa.md`.
