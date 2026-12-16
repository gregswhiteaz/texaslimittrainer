# Spec: TASK-18.3 — Bluff-catching tip on a river call against a single bet

Status: READY (locked by autopilot 2026-12-15; no user approval)
Task: TASK-18.3 · Parent/epic: TASK-18 · Requirements: REQ-116 (.1 call case, .2, .3, .5, .6, .7, .8; .4 trivially — one bettor) · Dream: bot-bluffing

## 1. Summary
On the Hand Review entry of a river decision where the user **called** the river's only bet, a separate line after the
explanation reads "Bluff check: Ben's $8 bet into $40 must make you fold 16.7% of the time (1 in 6). Calling $8 to win
$48 pays if Ben is bluffing at least 14.3% of the time (1 in 7)." It is computed at display time by a new pure
`bluffCheckTip(view, action, names, unit)` in `src/table/review.ts` from the decision's `PlayerView` (its public
`actions`, pots and the legal call) — nothing new is stored. The function is shaped so TASK-18.4 only has to lift
this story's scope gate to cover folds, raises and bet-then-raise.

## 2. Scope
- In scope:
  - `src/advice/postflop.ts`: extract the existing owed / call amount / pot computation of `recommendPostflop` into an
    exported pure `callOdds(view)` and call it from `recommendPostflop` (pure refactor, identical numbers; D-1).
  - `src/table/review.ts`: new exported `bluffCheckTip`; new optional `StoredReviewEntry.bluffCheck` filled by
    `storedReviewEntries` (display-time only; D-2).
  - `src/ui/table/ReviewPanel.tsx`: render the tip as its own paragraph directly after the explanation (Q-1 (a), auto-accepted (recommended), not a user decision).
  - `src/ui/styles.css`: the tip shares the explanation's rule (Q-2 (a), auto-accepted (recommended), not a user decision).
  - Test support: `REVIEW_BLUFF_CHECK`, `REVIEW_BEN_VALUE_CALLED` and `sitAndGoTableAfter(level, fixed, moves)` in
    `tests/support/table-scenarios.ts`; scene `'review-bluff-check'` in `e2e/support/table-scenes.tsx` and the
    `TableScene` union in `e2e/support/table-harness-bundle.ts`.
  - Tests: new `tests/table/bluff-check.acceptance.test.ts`, `tests/table/bluff-check.test.ts`,
    `tests/ui/review-bluff-check.acceptance.test.tsx`; one additive test in `e2e/a11y-sweep.spec.ts`, unlocked under its owner TASK-13.11 for this additive edit only (Q-3 (a), auto-accepted (recommended), not a user decision).
  - `docs/ui/review.md`: a "Bluff check tip" section (text, formulas, example) and a row in "What an entry shows".
- Not doing:
  - Tips on river **folds** or **raises**, or on river calls facing two or more river bets/raises (bet-then-raise,
    re-raise, the user's own bet raised) — TASK-18.4. In this story those entries show no tip (A-2).
  - Any change to the stored hand record, `HandRecordDecision`, `decisionRecord`, storage, the advice worker protocol,
    grading, explanations, bots, playtests, `package.json` or CI (`src/table/hand-record.ts`, `src/storage/**`,
    `src/workers/**`, `src/bots/**`, `src/playtest/**`, `.github/**`).
  - Changing any number the advice shows: `callOdds` must reproduce `recommendPostflop`'s `owed`, `callAmount` and
    `pot` exactly (the golden-spot suite pins this).
  - The tip on the hint card or anywhere outside the Hand Review panel.
  - A new e2e spec file or a second e2e journey; new slow tests; editing or loosening any existing assertion in a
    locked test (prototype found no re-pin needed, §3). The only locked-file edit is the additive test in `e2e/a11y-sweep.spec.ts`, unlocked under its owner TASK-13.11 for that purpose (Q-3 (a)).
- Scope budget: files=12, lines=560   (postflop.ts ≈ 45 net incl. moved lines; review.ts ≈ 45; ReviewPanel 1;
  styles 1; table-scenarios ≈ 45; table-scenes 3; harness-bundle 1; a11y-sweep.spec ≈ 25;
  bluff-check.acceptance ≈ 190; bluff-check.test ≈ 110; review-bluff-check ui test ≈ 60; docs ≈ 40)

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | `c` is the legal call's amount and `w` is `recommendPostflop`'s `pot` for the decision's view (both from `callOdds`). On a short all-in call (call < owed) that means `c` = the chips the user can actually put in and `w` = the capped pot the user can win, so `r` still equals the entry's Required equity. `b` and `P` always come from the public actions (`b` = the bettor's `added`, `P` = Σ `added` of every earlier action). | yes | REQ-116.3 defines `r` as "the required equity already shown"; AC#2 pins equality. In every non-all-in case `c` = owed and `w` = pots + street contributions, exactly the REQ text. | `c` = full amount owed and `w` = uncapped pot on short all-ins (then `r` ≠ Required equity). |
| A-2 | Scope gate of this story: the tip is returned only when the decision is on the river, the user's action is `call`, something is owed, and the decision view's river actions hold exactly one `bet`/`raise`. Every other river entry shows no tip until TASK-18.4 lifts the gate. | yes | Task text: "This story covers the call against a single river bet; fold, raise and bet-then-raise follow in E03-S04". | Ship the general last-bettor rule now (would implement TASK-18.4's cases without its ACs). |
| A-3 | "1 in n" is computed from the exact fraction with integers: `n = floor((2·(P+b) + b) ÷ (2·b))` (nearest whole number of (P+b)/b, halves up); `m` likewise from (w+c)/c. Not from the rounded percentage. | yes | Exact; avoids float error at the .5 boundary that AC#3 pins (36/8 = 4.5 → 5, 44/8 = 5.5 → 6). Same results as 100 ÷ rounded % on every AC value. | `Math.round(100 / pct)`. |
| A-4 | Percentages use the project's existing `toPct` (one decimal, half up, `src/advice/postflop.ts:105`) and `formatPct` (`src/advice/explain.ts:26`) — the same pair that formats the entry's Required equity, so `r` is character-identical to it. | yes | Reuse; AC#2. | A local rounding helper. |
| A-5 | The bet/raise word is the bettor's `ActionRecord.type` (`bet` here; `raise` becomes reachable in TASK-18.4). | yes | REQ-116.2 `<bet|raise>`; the engine records the first river aggression as `bet`. | Always "bet" in this story. |
| A-6 | The e2e/a11y scene `REVIEW_BLUFF_CHECK` is AC#1's hand (moves in §5): its river entry shows exactly AC#1's text. The existing `review-bluff`, `review-shown` and `review-header` scenes also gain a tip (their user calls Ben's single river bet) — expected, nothing pins its absence (prototype, §3). | yes | One scene that states AC#1 literally in the browser. | Reuse `review-bluff` (its tip reads "$8 bet into $26", not an AC text). |

## 3. Current system
- Review data path: `storedReviewEntries(hand, decisions, unit)` (`src/table/review.ts:186-223`) builds one
  `StoredReviewEntry` (`:149-171`) per stored decision, pairing it with `hand.userDecisions[i].view` (`:199`) and a
  seat→name map (`:197`). Optional display-only fields use the `...(x === null ? {} : { field: x })` pattern
  (`:219-220`). It is called only in memory: `Table.tsx:828` (`onHandGraded`, with `amountUnit(config)`) and the test
  scene page (`e2e/support/table-scenes.tsx:159-162`). `StoredReviewEntry` is never written to storage (grep:
  no use under `src/storage`, `src/table/hand-record.ts` or workers) — so a new optional field on it is **not** a stored
  format change (DoD#2, DoD#9, REQ-110.12). The persisted type is `HandRecordDecision` (`src/table/hand-record.ts:52-…`),
  untouched.
- Required equity today: `recommendPostflop` computes `owed = currentBet − hero.streetContribution`
  (`src/advice/postflop.ts:145`), `callAmount` = the legal call's amount (`:146-153`), `pot` = all pots + all street
  contributions, or the capped pot on a short all-in call (`:155-165`), and on the river (`riverBet` is 0 off the turn,
  `:204-205`) `requiredEquityPct = toPct(callAmount ÷ (pot + callAmount))` (`:206-207`). The worker stores it as
  `HandRecordDecision.requiredEquityPct` (`src/table/hand-record.ts:204`); the review shows it as
  `formatPct(decision.requiredEquityPct)` → "Required equity 14.3%" (`src/table/review.ts:214-215`,
  `ReviewPanel.tsx:119`). So `r = toPct(c ÷ (w + c))` with `c, w` from the same code equals the shown value (AC#2).
- `PlayerView` (`src/engine/player-view.ts:38-66`) carries `actions` (every `ActionRecord` so far, blinds first),
  `pots`, `players[].streetContribution`, `currentBet` and `legalActions`. `ActionRecord.added` = chips moved from the
  stack by that record (`src/engine/hand.ts:59-67`); for a raise it is the raise-to amount minus the raiser's earlier
  chips on the street — exactly REQ-116.3's `b`. Σ `added` of the actions before an action = the chips in the middle
  at that moment (no chips are returned mid-hand), i.e. REQ-116.3's `P`.
- Money: `amountText(n, unit)` / `amountUnit(config)` (`src/table/money.ts:20-26`) — `$8`, `$1,240` in cash; `40`,
  `1,600` in Sit & Go.
- Panel: `ReviewPanel.tsx:84-135` renders each entry `<li data-entry data-street class="review-entry">`; the
  explanation is `<p data-part="explanation">` (`:122`), followed by the short-stack note (`:123-125`) and the
  "Opponent ranges" list (`:126-132`). CSS: `.review-entry [data-part='explanation']` (`src/ui/styles.css:1830-1836`,
  14 px, `#c9ced6`).
- Sentence counting: `sentencesOf(text)` (`src/advice/golden.ts:148-151`).
- Scenes: `userTableAfter(fixed, moves)` (`tests/support/table-scenarios.ts:399-418`; default cash $4/$8, $160
  stacks, button 6: SB seat 1 Ava, BB seat 2 Ben, user seat 5) and private `playUserMoves` (`:421-…`). No helper yet
  for a Sit & Go hand at a chosen level; `sitAndGoStakes(level)` (`src/engine/sit-and-go.ts:39-42`; level 1 = 10/20/20/40,
  level 7 = 100/200/200/400). Scene registry `SCENES` / `REVIEW_SCENES` (`e2e/support/table-scenes.tsx:63-91,
  201-208`), `TableScene` union (`e2e/support/table-harness-bundle.ts:~476`).
- A11y sweep: `e2e/a11y-sweep.spec.ts:330-346` holds the TASK-18.1/18.2 additive review tests (`openTableScene` →
  visible text → `checkState(page, '<state>', 'real')`). Locked, owner TASK-13.11; `tests/ci/a11y-sweep.acceptance.test.ts`
  forbids skip/only/slow gates in it.
- Locked tests touching this area (owner): `e2e/a11y-sweep.spec.ts` (TASK-13.11), `e2e/review-bluff.spec.ts`,
  `tests/ui/review-bluff.acceptance.test.tsx`, `tests/table/bluff-labels.acceptance.test.ts` (TASK-18.1),
  `tests/table/bluff-streets.acceptance.test.ts`, `tests/ui/review-air-bluff.acceptance.test.tsx` (TASK-18.2),
  `tests/ui/review-*.acceptance.test.tsx`, `e2e/review*.spec.ts` (TASK-9.x), `tests/ui/sit-and-go-*.acceptance.test.tsx`,
  golden-spot suite `tests/golden/**` (REQ-114.1).
- **Prototype (spec time, throwaway worktree at HEAD `96b20104`, removed):** §5 design applied in full (callOdds
  extraction, `bluffCheckTip`, panel line, CSS, scenes, additive sweep test). Results: `npm test` — 574 files passed,
  12 skipped; 2301 tests passed, 77 skipped; exit 0; coverage All files 91.44 % stmts / 91.52 % branches (thresholds
  hold). `npm run e2e` — 908 passed, 48 skipped, 0 failed, exit 0 (the new sweep test passed in Chromium and WebKit; `table.visual` snapshots unaffected). Tip texts produced for every AC hand in §6 exactly match the AC
  strings. Existing scenes that gain a tip: `REVIEW_BEN_BLUFFS` ("Bluff check: Ben's $8 bet into $26 must make you
  fold 23.5% of the time (1 in 4). Calling $8 to win $34 pays if Ben is bluffing at least 19.0% of the time (1 in
  5)."), `REVIEW_DEE_MUCKS` ("… $8 bet into $26 … 23.5% (1 in 4). Calling $8 to win $42 … 16.0% … (1 in 6)."),
  `REVIEW_LOST_48` ("… $8 bet into $82 … 8.9% … (1 in 11). Calling $8 to win $90 … 8.2% … (1 in 12)."). **Re-pins of
  locked tests: none.** `e2e/a11y-sweep.spec.ts` is unlocked under its owner TASK-13.11 for an additive edit only (one
  new test + its axe registration as `table:review-bluff-check`; no existing assertion changed or loosened).
- Tests run: `npm test` (vitest + coverage), `npm run e2e` (Playwright, Chromium + WebKit, builds its own servers on
  4173-4177), strictly one at a time; `npm run test:slow` is opt-in and untouched.
- Existing code to reuse (path → what to reuse instead of writing new):
  - `src/advice/postflop.ts` → move the owed/callAmount/pot block into `callOdds`; reuse `toPct`.
  - `src/advice/explain.ts` → `formatPct`.
  - `src/table/money.ts` → `amountText`; the `unit` already passed to `storedReviewEntries`.
  - `src/table/review.ts` → the `names` map in `storedReviewEntries`, the optional-field spread pattern, the
    `RangeError('Seat <n> is not at the table')` message used by `shownOpponents`/`bluffLabels`.
  - `src/advice/golden.ts` → `sentencesOf` for the three-sentence check.
  - `tests/support/table-scenarios.ts` → `userTableAfter`, `REVIEW_DECK`, `BEN_BLUFF_DECK`/`BEN_BLUFF_MOVES`,
    `fixedDeck`, `playUserMoves`; `tests/ui/review-bluff.acceptance.test.tsx` → its `done`/`openReview`/`text`/`panelOf`
    helper patterns (copy, do not import from a locked test).
  - `e2e/support/table-harness-bundle.ts` → `buildTableScenes`, `openTableScene`; `e2e/support/a11y-sweep.ts` →
    `checkState`.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | Extract `callOdds(view): { owed, callAmount, pot }` from `recommendPostflop` (same code, same error) and use it in both places. | Recompute pot and call in review.ts; read `decision.requiredEquityPct` for `r` and compute only `m`. | One definition of `c` and `w`, so `r` = Required equity by construction (AC#2), including short all-ins (A-1); `m` needs `c` and `w` anyway. Golden suite guards the refactor. | no | n/a |
| D-2 | Display-time path: `storedReviewEntries` calls `bluffCheckTip(view, decision.action, names, unit)` and sets optional `StoredReviewEntry.bluffCheck`; the panel renders it. No field is added to `HandRecordDecision`. | Store the tip text in the hand record. | REQ-110.12 / DoD#2/#9: `StoredReviewEntry` is an in-memory view model (§3), so this changes no stored format. | no | n/a |
| D-3 | `bluffCheckTip` reads only the view's public data (actions, pots, contributions, legal call), the user's action, seat names and the unit — never shown cards, hole cards of others, bot styles or the replay code. | Pass the `CompletedHand`. | REQ-116.7 by construction: the tip cannot depend on whether the bettor bluffed. | no | n/a |
| D-4 | Tip markup/placement/style: a plain `<p data-part="bluff-check">` directly after `<p data-part="explanation">`, before the short-stack note and "Opponent ranges"; no role, no aria-live, read in document order (Q-1 (a)); styled like the explanation (14 px, `#c9ced6`, wraps) by adding `.review-entry [data-part='bluff-check']` to the explanation rule (Q-2 (a)). | Q-1 (b) after the short-stack note, (c) last in the entry; Q-2 (b) bold "Bluff check:" lead-in, (c) muted 13 px note. | User-visible; matches the explanation it extends, no new styling. | yes | Q-1, Q-2: auto-accepted (recommended), not a user decision |
| D-5 | DoD#1/#8 (Playwright Chromium + WebKit, axe): one additive test `Hand Review with a bluff-catching tip` in `e2e/a11y-sweep.spec.ts` on the new `'review-bluff-check'` scene, registered with axe as `table:review-bluff-check`; no new e2e file (Q-3 (a)). | Q-3 (b) additive test in locked `e2e/review-bluff.spec.ts` plus sweep registration; (c) new e2e spec file. | One locked-file edit, additive only; TASK-18.1/18.2 precedent. | yes | Q-3: auto-accepted (recommended), not a user decision |

## 5. Design

### Files to create / modify
- `src/advice/postflop.ts` — export `CallOdds`, `callOdds(view)`; `recommendPostflop` uses it.
- `src/table/review.ts` — export `bluffCheckTip`; `StoredReviewEntry.bluffCheck?`; set in `storedReviewEntries`.
- `src/ui/table/ReviewPanel.tsx` — `<p data-part="bluff-check">` after the explanation (Q-1 (a)).
- `src/ui/styles.css` — add `.review-entry [data-part='bluff-check']` to the explanation's selector list (Q-2 (a)).
- `tests/support/table-scenarios.ts` — `sitAndGoTableAfter`, `REVIEW_BLUFF_CHECK`, `REVIEW_BEN_VALUE_CALLED`.
- `e2e/support/table-scenes.tsx` — scene `'review-bluff-check': REVIEW_BLUFF_CHECK`, added to `REVIEW_SCENES`.
- `e2e/support/table-harness-bundle.ts` — `| 'review-bluff-check'` in `TableScene`.
- `tests/table/bluff-check.acceptance.test.ts` — new (SPEC-01..06, SPEC-08).
- `tests/table/bluff-check.test.ts` — new unit tests (SPEC-10..13).
- `tests/ui/review-bluff-check.acceptance.test.tsx` — new (SPEC-07).
- `e2e/a11y-sweep.spec.ts` — locked (owner TASK-13.11), now unlocked under TASK-13.11 for an additive edit only: one new test plus its axe registration; no existing assertion changed (SPEC-09, Q-3 (a)).
- `docs/ui/review.md` — "Bluff check tip (TASK-18.3)" section; entry-table row; title lists TASK-18.3 (SPEC-14).

### Components, interfaces and data
- `src/advice/postflop.ts` (pure):
  ```ts
  export interface CallOdds { readonly owed: number; readonly callAmount: number; readonly pot: number; }
  /** Error('No legal call for seat <n>') when something is owed but no call is legal (unchanged message). */
  export function callOdds(view: PlayerView): CallOdds;
  ```
  Body = today's `postflop.ts:144-165` verbatim (owed; callAmount from the legal `call`; pot, short-all-in capped).
  `recommendPostflop` keeps its street/`toAct` checks first, then `const { owed, callAmount, pot } = callOdds(view)`.
- `src/table/review.ts`:
  ```ts
  export function bluffCheckTip(
    view: PlayerView,
    action: Action,
    names: ReadonlyMap<SeatNumber, string>,
    unit: AmountUnit = 'dollars',
  ): string | null;
  ```
  - `StoredReviewEntry` gains `readonly bluffCheck?: string` — present only when the tip is not null.
  - `storedReviewEntries` computes `bluffCheckTip(view, decision.action, names, unit)` per entry and spreads
    `{ bluffCheck }` when not null. Signature, order, errors otherwise unchanged.

### Rules and algorithms
- Gate (A-2): return null unless `view.street === 'river'`, `action.type === 'call'`, `callOdds(view).owed > 0`, and
  exactly one record in `view.actions` has `street === 'river'` and `type` `bet` or `raise`. (TASK-18.4 replaces the
  `call` and "exactly one" conditions with "the last river bet/raise".)
- With that record `x` at index `i` in `view.actions`:
  - `b = x.added`; `P = Σ view.actions[0..i-1].added`; `Name = names.get(x.seat)` (missing →
    `RangeError('Seat <n> is not at the table')`); word = `x.type`.
  - `{ callAmount: c, pot: w } = callOdds(view)` (A-1).
  - `f = formatPct(toPct(b / (P + b)))`, `n = floor((2(P+b) + b) / (2b))`;
    `r = formatPct(toPct(c / (w + c)))`, `m = floor((2(w+c) + c) / (2c))` (A-3, A-4).
  - Text (`$x` = `amountText(x, unit)`):
    `Bluff check: ${Name}'s ${$b} ${word} into ${$P} must make you fold ${f} of the time (1 in ${n}). Calling ${$c} to win ${$w} pays if ${Name} is bluffing at least ${r} of the time (1 in ${m}).`
- Worked examples (all produced by the prototype; cash $4/$8 `userTableAfter(REVIEW_DECK, moves)` unless noted):
  - AC#1 / `REVIEW_BLUFF_CHECK`: `'3:fold 4:fold 5:raise 6:fold 1:call 2:call 1:check 2:check 5:check 1:check 2:bet
    5:call 1:fold 2:bet 5:call'` → P = 40, b = 8, c = 8, w = 48 → "Bluff check: Ben's $8 bet into $40 must make you fold
    16.7% of the time (1 in 6). Calling $8 to win $48 pays if Ben is bluffing at least 14.3% of the time (1 in 7)."
    (river Required equity "14.3%").
  - AC#2: `'3:fold 4:fold 5:call 6:call 1:call 2:check 1:bet 2:call 5:call 6:call 1:bet 2:call 5:call 6:fold 1:bet
    2:fold 5:call'` → "Bluff check: Ava's $8 bet into $56 must make you fold 12.5% of the time (1 in 8). Calling $8 to
    win $64 pays if Ava is bluffing at least 11.1% of the time (1 in 9)." (Required equity "11.1%").
  - AC#3: `'3:fold 4:fold 5:call 6:fold 1:call 2:check 1:check 2:check 5:check 1:bet 2:fold 5:call 1:bet 5:call'` →
    exactly AC#3's text (36/8 = 4.5 → 5; 44/8 = 5.5 → 6).
  - AC#4 (Sit & Go, `sitAndGoTableAfter(level, REVIEW_DECK, moves)`, unit `'chips'`):
    level 1, `'3:fold 4:fold 5:call 6:fold 1:call 2:check 1:check 2:bet 5:call 1:call 1:check 2:bet 5:call 1:fold 2:bet
    5:call'` → "Bluff check: Ben's 40 bet into 200 must make you fold 16.7% of the time (1 in 6). Calling 40 to win 240
    pays if Ben is bluffing at least 14.3% of the time (1 in 7)."; level 7, `'3:fold 4:fold 5:raise 6:fold 1:call 2:call
    1:check 2:check 5:check 1:check 2:check 5:check 1:check 2:bet 5:call 1:fold'` → "Bluff check: Ben's 400 bet into
    1,200 must make you fold 25.0% of the time (1 in 4). Calling 400 to win 1,600 pays if Ben is bluffing at least
    20.0% of the time (1 in 5)."
  - AC#5: `'3:fold 4:fold 5:raise 6:fold 1:fold 2:call 2:bet 5:call 2:bet 5:call 2:check 5:check'` → flop "Call $4",
    turn "Call $8", river "Check": no entry has a tip.
  - AC#6: `'3:fold 4:fold 5:raise 6:fold 1:fold 2:call 2:check 5:check 2:check 5:check 2:check 5:bet 2:call'` → river
    "Bet $8": no tip; AC#5's river "Check": no tip.
  - AC#8: `REVIEW_BEN_BLUFFS` (Ben Q♥ 9♥, missed flush, bluff label shown) and `REVIEW_BEN_VALUE_CALLED` (same moves
    `BEN_BLUFF_MOVES + ' 5:call'`, `{ ...BEN_BLUFF_DECK, 1: 'Kc', 7: 'Jd' }` — Ben two pair, no bluff label) → both
    river tips "Bluff check: Ben's $8 bet into $26 must make you fold 23.5% of the time (1 in 4). Calling $8 to win $34
    pays if Ben is bluffing at least 19.0% of the time (1 in 5)." (prototype: Ben's shown hands "King high" with label
    "Ben bluffed the river with a missed flush draw." vs "Two pair, kings and jacks" with no label).
  - Short all-in (`CALL_ALL_IN` view): `callOdds` → `{ owed: 4, callAmount: 3, pot: 13 }`, equal to
    `recommendPostflop`'s `callAmount` 3 and `pot` 13.
- `sitAndGoTableAfter(level, fixed, moves)`: `seatSession({ gameType: 'sit-and-go', button: 6 })`,
  `stakes = sitAndGoStakes(level)`, `createHand({ stakes, seats: session.stacks, button: 6, deck: fixedDeck(fixed),
  gameType: 'sit-and-go', level })`, `replayCode: SCENARIO_CODE`, then `playUserMoves(table, moves)`.

### Error handling and configuration
- Unknown bettor seat → `RangeError('Seat <n> is not at the table')` (cannot happen for a real hand).
- `callOdds` keeps `Error('No legal call for seat <n>')` (unreachable for a stored river call decision).
- No settings, no storage, no network. Unit defaults to `'dollars'` like the other review formatters.

## 6. Behaviour specification
SPEC-01..06 and SPEC-08 build the finished hand with the §5 moves, then
`storedReviewEntries(hand, hand.userDecisions.map(decisionRecord), unit)` and read each entry's `bluffCheck`.

### SPEC-01: River call of a single bet shows the exact tip
- Verifies: AC#1
- Behaviour: Given `REVIEW_BLUFF_CHECK` finished (Ben bet $8 into $40 on the river, the user called $8), When the review
  entries are built, Then the river entry's `bluffCheck` is exactly "Bluff check: Ben's $8 bet into $40 must make you
  fold 16.7% of the time (1 in 6). Calling $8 to win $48 pays if Ben is bluffing at least 14.3% of the time (1 in 7)."
- Verification: acceptance `tests/table/bluff-check.acceptance.test.ts::a river call of Ben's $8 bet into $40 shows the bluff check`

### SPEC-02: Bluffing share equals the entry's Required equity
- Verifies: AC#2
- Behaviour: Given the AC#2 hand (Ava bet $8 into $56, the user called), When the entries are built, Then the river
  tip contains "Ava's $8 bet into $56 must make you fold 12.5% of the time (1 in 8)", and the percentage after
  "bluffing at least " equals that entry's `requiredEquity` ("11.1%"); the same equality holds for the AC#1, AC#3 and
  both AC#4 hands.
- Verification: acceptance `tests/table/bluff-check.acceptance.test.ts::the bluffing share equals the entry's required equity`

### SPEC-03: Halves round up in "1 in n"
- Verifies: AC#3
- Behaviour: Given the AC#3 hand (Ava bet $8 into $28, the user called $8), When the entries are built, Then the river
  tip is exactly "Bluff check: Ava's $8 bet into $28 must make you fold 22.2% of the time (1 in 5). Calling $8 to win
  $36 pays if Ava is bluffing at least 18.2% of the time (1 in 6)."
- Verification: acceptance `tests/table/bluff-check.acceptance.test.ts::one in n rounds 4.5 and 5.5 up`

### SPEC-04: Sit & Go amounts are chips with thousands separators
- Verifies: AC#4
- Behaviour: Given the two AC#4 Sit & Go hands built with `unit = 'chips'`, When the entries are built, Then the river
  tips are exactly AC#4's two strings ("Bluff check: Ben's 40 bet into 200 …(1 in 7)." and "Bluff check: Ben's 400 bet
  into 1,200 … Calling 400 to win 1,600 … 20.0% of the time (1 in 5).") and neither contains "$".
- Verification: acceptance `tests/table/bluff-check.acceptance.test.ts::sit and go tips use chips with thousands separators`

### SPEC-05: No tip on flop or turn calls
- Verifies: AC#5
- Behaviour: Given the AC#5 hand (the user called Ben's flop and turn bets, then checked the river), When the entries
  are built, Then the flop and turn entries (user actions "Call $4" and "Call $8") have no `bluffCheck` property.
- Verification: acceptance `tests/table/bluff-check.acceptance.test.ts::flop and turn calls show no tip`

### SPEC-06: No tip on a river check or bet with nothing owed
- Verifies: AC#6
- Behaviour: Given the AC#5 hand's river "Check" entry and the AC#6 hand's river "Bet $8" entry, When the entries are
  built, Then neither has a `bluffCheck` property.
- Verification: acceptance `tests/table/bluff-check.acceptance.test.ts::a river check or bet shows no tip`

### SPEC-07: The tip is its own line after a ≤3-sentence explanation
- Verifies: AC#7
- Behaviour: Given `REVIEW_BLUFF_CHECK`'s review rendered by `ReviewPanel` (`renderToString`), When the river entry is
  read, Then it holds exactly one `<p data-part="bluff-check">` with AC#1's text, it is the element immediately after
  `<p data-part="explanation">` in that `<li data-street="river">`, the explanation text does not contain "Bluff check"
  and `sentencesOf(explanation)` has at most 3 items; the flop and turn entries hold no `data-part="bluff-check"`.
- Verification: acceptance `tests/ui/review-bluff-check.acceptance.test.tsx::the tip is a separate line right after the explanation`

### SPEC-08: Same amounts, same tip, whether or not the bettor bluffed
- Verifies: AC#8
- Behaviour: Given `REVIEW_BEN_BLUFFS` (Ben shows a missed flush draw; `bluffLabels` names it) and
  `REVIEW_BEN_VALUE_CALLED` (same actions, Ben shows two pair; `bluffLabels` returns []), When both reviews are built,
  Then the two river tips are identical strings (the §5 text) and neither contains "bluffed", "semi-bluff", "missed",
  "value", Ben's hole cards or his shown hand name.
- Verification: acceptance `tests/table/bluff-check.acceptance.test.ts::the tip is the same whether the bettor bluffed or not`

### SPEC-09: Browser journey and accessibility sweep
- Verifies: DoD#1, DoD#8, DoD#9
- Behaviour: Given the `'review-bluff-check'` table scene opened in Chromium and WebKit at 1280 × 720, When the Hand
  Review shows, Then `li[data-street="river"] [data-part="bluff-check"]` has exactly AC#1's text, the page has exactly
  one `[data-part="bluff-check"]`, the river explanation's next element sibling is that tip, the panel does not scroll
  horizontally (`scrollWidth − clientWidth = 0`), no http(s) request was made, and
  `checkState(page, 'table:review-bluff-check', 'real')` reports no serious or critical axe violation.
- Verification: acceptance `e2e/a11y-sweep.spec.ts::Hand Review with a bluff-catching tip`

### SPEC-10: callOdds reproduces the advice's numbers
- Verifies: DoD#4
- Behaviour: Given the user's decision views of the AC#1, AC#2, AC#3 and AC#4 hands (every street) and the
  `CALL_ALL_IN` scene's view, When `callOdds(view)` and `recommendPostflop(view)` run, Then `callOdds(view).callAmount`
  and `.pot` equal the recommendation's `callAmount` and `pot`; the golden-spot suite still passes unchanged.
- Verification: unit `tests/table/bluff-check.test.ts::callOdds matches recommendPostflop`

### SPEC-11: Out-of-story river decisions show no tip yet
- Verifies: AC#6
- Behaviour: Given river decision views where the user faces a single bet but folds or raises, and a view where the
  river holds a bet and a raise before the user calls, When `bluffCheckTip` runs, Then it returns null (A-2); for a
  preflop, flop or turn view it returns null.
- Verification: unit `tests/table/bluff-check.test.ts::bluffCheckTip covers only a river call of a single bet`

### SPEC-12: The bettor's name and the default unit
- Verifies: AC#1
- Behaviour: Given AC#1's river view, When `bluffCheckTip` runs with a `names` map lacking seat 2, Then it throws
  `RangeError('Seat 2 is not at the table')`; and with the full map and `unit` omitted it returns AC#1's text (dollars
  default).
- Verification: unit `tests/table/bluff-check.test.ts::bluffCheckTip names the bettor and defaults to dollars`

### SPEC-13: No stored format, bot or CI change
- Verifies: DoD#2, DoD#6, DoD#7, DoD#9
- Behaviour: Given the finished branch, When it is diffed against `main`, Then `src/table/hand-record.ts`,
  `src/storage/`, `src/workers/`, `src/bots/`, `src/playtest/`, `package.json` and `.github/` are unchanged (so the hand
  record format, the slow group and bot behaviour are untouched; no `--check-styles` run is required).
- Verification: command `git diff --quiet main -- src/table/hand-record.ts src/storage src/workers src/bots src/playtest package.json .github`

### SPEC-14: Documentation of the tip
- Verifies: DoD#2, DoD#11
- Behaviour: Given `docs/ui/review.md`, Then it has a "Bluff check tip (TASK-18.3)" section stating the text
  template, `f = b ÷ (P + b)`, `r = c ÷ (w + c)` (= Required equity), the half-up "1 in n" rule, the cash/Sit & Go
  units, when it shows and when not (flop/turn, nothing owed; folds/raises/bet-then-raise in TASK-18.4), the
  placement, that it is computed at display time with nothing stored, and AC#1's example; the "What an entry shows"
  table has a `bluff-check` row. The story document is published to Backlog.md.
- Verification: manual `grep -n "Bluff check" docs/ui/review.md` and `backlog doc list --plain` shows the TASK-18.3 story document

### SPEC-15: Full gates
- Verifies: DoD#3, DoD#4, DoD#5, DoD#10
- Behaviour: `npm run lint`, `npm run typecheck`, `npm test` (incl. golden spots and coverage thresholds) and
  `npm run e2e` pass; CI on `doit/TASK-18.3` is green.
- Verification: command `npm run lint && npm run typecheck && npm test && npm run e2e`

## 7. Edge cases
- Bettor calls after the bet before the user (multi-way): `w` includes the callers, `P` does not
  (`REVIEW_DEE_MUCKS`: "$8 bet into $26 … to win $42") — covered by the prototype; asserted in SPEC-02 via equality.
- User checks then calls on the same river: the check entry has no tip, the call entry has one (SPEC-01: Ben's turn
  bet and river bet hands have the user's river call only; SPEC-06 covers the check).
- Bettor all-in for less than a full bet: `b` = his `added`, `c` = the legal call — the same formulas apply (A-1).
- User short all-in call: `c`, `w` from `callOdds` (capped), so `r` = Required equity (A-1; SPEC-10 covers callOdds on
  `CALL_ALL_IN`).
- River with bet + raise, or user fold/raise: no tip in this story (SPEC-11, A-2).
- Lone preflop fold reviews, preflop-only hands: no river entry, no tip (SPEC-11 street gate).
- Concurrency, interruption, permissions, invalid input: N/A — pure function over in-memory data.

## 8. Security considerations
- Trust boundaries: none new. The tip is built from the in-memory `CompletedHand` view, never from storage; it is
  rendered as a React text node (no HTML).
- Hidden information: the function reads no hole cards except the viewer's own view (which it ignores), never
  `hand.shown`, the deck or the replay code (D-3, REQ-116.7, REQ-043.6).
- No new dependencies, network requests (SPEC-09) or randomness.

## 9. Non-functional
- Cost: O(actions) per entry at review build time (< 1 ms); no worker round trip.
- Layout: the tip wraps inside the 400 px panel; no horizontal scroll at 1280 × 720 (SPEC-09).
- Accessibility: axe zero serious/critical on the review-with-tip state in Chromium and WebKit (SPEC-09).

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run dev`, start a cash game, call a bot's single river bet and read the river entry of the Hand
  Review (or `npx playwright test e2e/a11y-sweep.spec.ts -g "bluff-catching tip"`)
- New tests (path → SPEC ids): `tests/table/bluff-check.acceptance.test.ts` → SPEC-01..06, 08;
  `tests/ui/review-bluff-check.acceptance.test.tsx` → SPEC-07; `tests/table/bluff-check.test.ts` → SPEC-10..12;
  `e2e/a11y-sweep.spec.ts` (additive) → SPEC-09.
- End-to-end scenario for the Judge: run `npx playwright test e2e/a11y-sweep.spec.ts -g "bluff-catching tip"` (both
  projects), then `npm run dev`, play cash hands calling bots' river bets until a river call of a single bet happens,
  and check the river entry shows the tip right below the explanation with numbers matching §5 and the entry's
  Required equity; a river check or bet entry shows none.

## 11. Open questions
None. Q-1 (a), Q-2 (a) and Q-3 (a) were auto-accepted (recommended), not a user decision; recorded in D-4 and D-5 (§4) and in `doit/TASK-18.3/qa.md`.

## 12. Clarifications log
See `doit/TASK-18.3/qa.md`.
