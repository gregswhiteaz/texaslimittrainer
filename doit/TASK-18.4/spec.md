# Spec: TASK-18.4 — Bluff-catching tip on river folds and raises, naming the last river bettor

Status: READY (locked by autopilot 2026-12-16; no user approval)
Task: TASK-18.4 · Parent/epic: TASK-18 · Requirements: REQ-116 (.1 fold/raise, .3 raise amounts, .4 last bettor; .2, .5, .7, .8 unchanged from TASK-18.3) · Dream: bot-bluffing

## 1. Summary
TASK-18.3's display-time `bluffCheckTip` in `src/table/review.ts` shows the river bluff-catching tip only on a call of
the river's single bet (its A-2 scope gate). This story lifts that gate: every river review entry where the user owed
chips — whether the user called, folded or raised — shows the tip, naming the **last** player who bet or raised on the
river before the user acted, with that player's `b` (chips added by that action) and `P` (pot before it). `c` and `w`
come from the decision's view only, so the user's own choice never changes them and `r` stays equal to the entry's
Required equity. Nothing is stored; no UI, CSS, e2e or CI change.

## 2. Scope
- In scope:
  - `src/table/review.ts`: `bluffCheckTip` gate becomes "river, something owed, at least one river bet/raise"; the
    named action is the last river `bet`/`raise` record in the view; the `action` parameter is removed (A-1);
    `storedReviewEntries` call and the `StoredReviewEntry.bluffCheck` doc comment updated.
  - Re-pin of TASK-18.3's unit test `tests/table/bluff-check.test.ts` (unit, not locked; owner TASK-18.3): its
    "no tip on fold / raise / bet-then-raise" assertions become the new expected tips; assertion count kept at 11 (§3).
  - New tests: `tests/table/bluff-check-river.acceptance.test.ts` (AC#1–#5 on built review entries) and
    `tests/ui/review-bluff-check-river.acceptance.test.tsx` (component rendering of two river entries with tips).
  - `docs/ui/review.md`: "Bluff check tip" section and the `bluff-check` table row updated to the new rule.
- Not doing:
  - Any change to `ReviewPanel.tsx`, `styles.css`, the hint card, explanations, grading, advice numbers, bots,
    playtests, storage, the hand record, workers, `package.json` or `.github/**`.
  - Any e2e change: no new e2e journey, no new sweep test, no new scene. DoD#7 is met by the existing locked sweep
    test `e2e/a11y-sweep.spec.ts::Hand Review with a bluff-catching tip` (registration `table:review-bluff-check`),
    which renders the same `<p data-part="bluff-check">` element this story's tips use (A-3).
  - Editing any locked acceptance test (prototype: none needs a re-pin, §3).
  - New user-visible wording: the tip text template is TASK-18.3's, unchanged; "raise" is the already-supported
    `<bet|raise>` word (REQ-116.2).
- Scope budget: files=5, lines=300   (review.ts ≈ 15; bluff-check.test.ts ≈ 40; bluff-check-river.acceptance ≈ 130;
  review-bluff-check-river ui test ≈ 75; docs ≈ 25)

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | `bluffCheckTip` drops its `action` parameter: `bluffCheckTip(view, names, unit = 'dollars')`. When something is owed the user's legal choices are fold, call and raise (`src/engine/hand.ts:438-441`), and all three show the same tip, so the action cannot matter. | yes | Makes REQ-116's "the user's own choice never changes c or w" true by construction; the only callers are `storedReviewEntries` and the TASK-18.3 unit test (re-pinned anyway). | Keep the unused parameter (`_action`) for signature stability. |
| A-2 | The named action is the last record in `view.actions` with `street === 'river'` and `type` `bet` or `raise` (`findLastIndex`). `b` = its `added`; `P` = Σ `added` of every earlier record; word = its `type`. A short all-in bet/raise (legal as `bet`/`raise` "all-in for the whole stack when that is less", `src/engine/hand.ts:423-449`) is named like any other. | yes | REQ-116.3/.4 literally: `added` is "raise-to minus the raiser's earlier river chips" (`src/engine/hand.ts:64-66`); the view's actions end before the user's decision. | Track the last aggressor via `currentBet` changes. |
| A-3 | DoD#7 (Playwright Chromium + WebKit, axe) is met by re-running the existing sweep test "Hand Review with a bluff-catching tip" (`table:review-bluff-check`): the markup, placement and style of the tip are unchanged and only which entries carry it changes; fold/raise rendering is covered by the new component test. No locked e2e file is edited. | yes | DoD#1 forbids a new e2e journey; standing lean-CI rule; TASK-18.3 registered the state. | Add a sweep test on a new fold/raise scene (needs a scene + locked-file additive edit, owner TASK-13.11). |
| A-4 | The AC#3 hand ends with the user calling Ben's raise and Ava calling (`… 5:call 1:call`); AC#2's ends with Ben calling the user's raise (`2:call`). The ACs fix only the decision under review; the tip is computed from the view before the user acts, so the ending does not change it. | yes | Needed to finish the hand for `completedHand`. | User folds in AC#3. |
| A-5 | TASK-18.3's A-1 carries over: `c` = the legal call amount and `w` = the advice's pot from `callOdds(view)` (capped on a short all-in call), so `r` equals the Required equity in every case. | yes | AC strings and REQ-116.3 "the required equity already shown". | n/a |

## 3. Current system
- `bluffCheckTip(view, action, names, unit)` (`src/table/review.ts:192-224`): gate `view.street !== 'river' ||
  action.type !== 'call'` → null (`:203`); `callOdds(view)` → `owed`, `c`, `w` (`:204`); owed ≤ 0 → null (`:205`);
  collects river `bet`/`raise` indices and returns null unless exactly one (`:206-209`, TASK-18.3's A-2); then
  `b = x.added`, `P` = Σ earlier `added`, text with `oneIn` (`:187-190`) and `formatPct(toPct(…))` (`:211-223`).
  Called once from `storedReviewEntries` (`:246`), result spread as optional `bluffCheck` (`:264`).
- Required equity for fold and raise entries (codebase answer to the "does r still equal Required equity?" point):
  the stored `requiredEquityPct` comes from `decisionRecord` → `gradeView(view, action.type, …)`
  (`src/table/hand-record.ts:211-214`), which runs `recommend(view, …)` on the **view only**; the user's action is
  used solely for the legality check and grading (`src/advice/grade.ts:153-163`). On the river `requiredEquityPct =
  toPct(callAmount ÷ (pot + callAmount))` from `callOdds(view)` (`src/advice/postflop.ts:218-221`, `riverBet` = 0 off
  the turn) whenever owed > 0, and the entry shows it (`src/table/hand-record.ts:204`, `src/table/review.ts:257-258`,
  `ReviewPanel.tsx:116-121`). So for fold, raise and call entries alike `r` = Required equity; no case differs
  (prototype: fold 14.3% = 14.3%, raise 14.3% = 14.3%, AC#3 20.0%, AC#4 11.1%, AC#5 9.1%, all equal). Not an `ask`.
- When owed > 0 on the river the last river `bet`/`raise` is never the user's own: only `bet`/`raise` records raise
  `currentBet` (an all-in for less is a legal `bet`/`raise`, `src/engine/hand.ts:423-449`), and owed =
  `currentBet − streetContribution` (`src/advice/postflop.ts:132`). On the river owed > 0 implies at least one river
  bet/raise (no blinds), so the "no bet found" branch is defensive only.
- `ActionRecord.added` = chips moved by that record (`src/engine/hand.ts:59-67`); for a raise it is the raise-to minus
  the raiser's earlier street chips — REQ-116.3's `b` (AC#5: Ben's re-raise to $24 after his $8 bet adds 16).
- `Array.prototype.findLast*` is already used in `src` (`src/engine/hand.ts:605`); `lib` ES2023 (`tsconfig.json:4`).
- Panel: `ReviewPanel.tsx:122-123` renders `<p data-part="bluff-check">` right after the explanation whenever
  `entry.bluffCheck` is set — unchanged; a river with two user decisions (AC#4, AC#5) renders two
  `<li data-street="river">` entries, each with its own tip or none.
- Test scenes: `userTableAfter(REVIEW_DECK, moves)` (`tests/support/table-scenarios.ts:400-…`; cash $4/$8, blinds
  $2/$4, $160 stacks, button 6, seats 1 Ava (SB), 2 Ben (BB), 3 Cal, 4 Dee, 5 user, 6 Eli); `REVIEW_BLUFF_CHECK`
  (`:728-731`) is AC#1's hand of TASK-18.3; `REVIEW_BEN_BLUFF_FOLDED_TO` (`:734-737`) is an existing river fold scene.
- Locked tests in this area (owner): `tests/table/bluff-check.acceptance.test.ts`,
  `tests/ui/review-bluff-check.acceptance.test.tsx` (TASK-18.3); `e2e/a11y-sweep.spec.ts` (TASK-13.11, with
  TASK-18.1/18.2/18.3 additive tests); `tests/table/bluff-labels.acceptance.test.ts`,
  `tests/ui/review-bluff.acceptance.test.tsx` (TASK-18.1; the latter asserts `REVIEW_BEN_BLUFF_FOLDED_TO`'s review does
  not contain `review-bluff` — the tip's `data-part="bluff-check"` does not contain that string); golden spots
  `tests/golden/**`.
- **Prototype (spec time, throwaway worktree at HEAD `3a1ab346`, removed afterwards):** §5 change to
  `src/table/review.ts` plus the §5 re-pin of `tests/table/bluff-check.test.ts`. Tips printed for the five AC hands
  (§5 moves) match the AC strings character for character, and each tip's bluffing share equals the entry's Required
  equity; AC#4's bet entry and every flop/turn entry show none. Existing scene that newly gains a tip:
  `REVIEW_BEN_BLUFF_FOLDED_TO` river Fold → "Bluff check: Ben's $8 bet into $26 must make you fold 23.5% of the time
  (1 in 4). Calling $8 to win $34 pays if Ben is bluffing at least 19.0% of the time (1 in 5)." (no test pins its
  absence). Results: `npm test` — 577 files passed, 12 skipped; 2312 tests passed, 77 skipped; exit 0;
  coverage All files 91.46 % stmts / 91.55 % branches (thresholds hold). `npm run e2e` — 908 passed, 48 skipped,
  0 failed, exit 0 (sweep test `table:review-bluff-check` unchanged and green in Chromium and WebKit; visual snapshots
  unaffected).
- **Re-pins:** only `tests/table/bluff-check.test.ts` (unit, owner TASK-18.3, not locked): test
  "bluffCheckTip covers only a river call of a single bet" becomes "bluffCheckTip names the last river bettor on every
  river decision that owes chips"; its fold/raise `toBeNull` checks are replaced (the action parameter is gone) and
  its bet-then-raise `toBeNull` becomes the expected tip; a re-raise tip and a nothing-owed null are added so the file
  keeps 11 `expect(` calls (11 → 11). No locked test is re-pinned.
- Tests run: `npm test` (vitest + coverage), `npm run e2e` (Playwright, Chromium + WebKit), one at a time.
- Existing code to reuse (path → what to reuse instead of writing new):
  - `src/table/review.ts` → the whole TASK-18.3 body of `bluffCheckTip` (text, `oneIn`, `formatPct`/`toPct`,
    `RangeError`), only the gate and the bettor lookup change.
  - `src/advice/postflop.ts` → `callOdds` for `c`, `w`, `owed`.
  - `tests/support/table-scenarios.ts` → `userTableAfter`, `REVIEW_DECK`; `tests/table/bluff-check.acceptance.test.ts`
    → its `done`/`entriesOf`/`bluffingShare` helper patterns (copy; do not import from a locked test);
    `tests/ui/review-bluff-check.acceptance.test.tsx` → its `text`/`renderToString` pattern (copy).

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | Lift the gate inside the existing pure `bluffCheckTip`; no new function, field or UI. | A second function for fold/raise. | One rule for every river decision; TASK-18.3 shaped the function for this. | no | n/a |
| D-2 | Drop the `action` parameter (A-1). | Keep it unused. | The user's choice cannot affect the tip; signature says so. | no | n/a |
| D-3 | No e2e edit; DoD#7 by the existing sweep test (A-3). | New sweep test on a fold/raise scene. | DoD#1 and lean-CI rule; unchanged markup. | no | n/a |

## 5. Design

### Files to create / modify
- `src/table/review.ts` — new gate and last-bettor lookup in `bluffCheckTip`; drop `action`; update call and comments.
- `tests/table/bluff-check.test.ts` — re-pin (owner TASK-18.3, unit): SPEC-08.
- `tests/table/bluff-check-river.acceptance.test.ts` — new: SPEC-01..05, SPEC-07.
- `tests/ui/review-bluff-check-river.acceptance.test.tsx` — new: SPEC-06.
- `docs/ui/review.md` — title adds TASK-18.4; "Bluff check tip" section and table row updated (SPEC-11).

### Components, interfaces and data
```ts
/** RangeError('Seat <n> is not at the table') if the named bettor has no name. */
export function bluffCheckTip(
  view: PlayerView,
  names: ReadonlyMap<SeatNumber, string>,
  unit: AmountUnit = 'dollars',
): string | null;
```
- `storedReviewEntries` calls `bluffCheckTip(view, names, unit)`; `StoredReviewEntry.bluffCheck?` unchanged in type.
  `StoredReviewEntry` is in-memory only (TASK-18.3 §3), so no stored format changes.

### Rules and algorithms
- Return null unless `view.street === 'river'` and `callOdds(view).owed > 0`.
- `i` = index of the last record in `view.actions` with `street === 'river'` and `type` `bet`|`raise`; none → null.
- `x = view.actions[i]`; `Name = names.get(x.seat)` (missing → `RangeError`); `b = x.added`;
  `P = Σ view.actions[0..i-1].added`; word = `x.type`; `{ callAmount: c, pot: w } = callOdds(view)`.
- `f = formatPct(toPct(b/(P+b)))`, `n = oneIn(P+b, b)`; `r = formatPct(toPct(c/(w+c)))`, `m = oneIn(w+c, c)`; text
  exactly as TASK-18.3: `Bluff check: ${Name}'s ${$b} ${word} into ${$P} must make you fold ${f} of the time (1 in
  ${n}). Calling ${$c} to win ${$w} pays if ${Name} is bluffing at least ${r} of the time (1 in ${m}).`
- Worked examples (cash $4/$8, `userTableAfter(REVIEW_DECK, moves)`; `RIVER40` = `'3:fold 4:fold 5:raise 6:fold
  1:call 2:call 1:check 2:check 5:check 1:check 2:bet 5:call 1:fold'` — preflop 3 × $8 = $24, turn Ben $8 + user $8,
  Ava folds → $40 on the river, Ben vs user):
  - AC#1 `RIVER40 + ' 2:bet 5:fold'`: b = 8, P = 40 → f = 8/48 = 16.67% → 16.7%, 48/8 = 6 → "1 in 6"; c = 8,
    w = 48 → r = 8/56 = 14.29% → 14.3%, 56/8 = 7 → "1 in 7". Exactly AC#1's text. Required equity 14.3%.
  - AC#2 `RIVER40 + ' 2:bet 5:raise 2:call'` (user raises to $16): the view is taken before the user acts, so the
    raise entry's numbers are AC#1's: exactly AC#2's text. Required equity 14.3%.
  - AC#3 `'3:fold 4:call 5:raise 6:fold 1:call 2:call 4:fold 1:bet 2:call 5:call 1:check 2:check 5:check 1:bet
    2:raise 5:call 1:call'`: preflop Dee limps $4 then folds to the raise, Ava/Ben/user $8 each → $28; flop Ava bets
    $4, Ben and user call → $40; turn checked. River: Ava bets $8, Ben raises to $16. Last river bettor = Ben,
    word "raise", b = 16 (no earlier river chips), P = 40 + 8 = 48 → f = 16/64 = 25.0%, 64/16 = 4 → "1 in 4"; c = 16,
    w = 40 + 8 + 16 = 64 → r = 16/80 = 20.0%, 80/16 = 5 → "1 in 5". Exactly AC#3's text. Required equity 20.0%.
  - AC#4 `RIVER40 + ' 2:check 5:bet 2:raise 5:call'`: bet entry owed 0 → no tip. Call entry: Ben raise to $16, his
    earlier river chips 0 → b = 16; P = 40 + 8 = 48 → 25.0% (1 in 4); c = 16 − 8 = 8, w = 40 + 8 + 16 = 64 →
    r = 8/72 = 11.11% → 11.1%, 72/8 = 9 → "1 in 9". Exactly AC#4's text. Required equity 11.1%.
  - AC#5 `RIVER40 + ' 2:bet 5:raise 2:raise 5:call'`: raise entry = AC#1's tip. Call entry: Ben re-raises to $24
    after his $8 → b = 24 − 8 = 16; P = 40 + 8 + 16 = 64 → f = 16/80 = 20.0%, 80/16 = 5 → "1 in 5"; c = 24 − 16 = 8,
    w = 40 + 24 + 16 = 80 → r = 8/88 = 9.09% → 9.1%, 88/8 = 11 → "1 in 11". Exactly AC#5's text. Required equity 9.1%.
  - Unit (bet-then-raise into a $24 river, TASK-18.3's re-pinned view `'3:fold 4:fold 5:raise 6:fold 1:call 2:call
    1:check 2:check 5:check 1:check 2:check 5:check 1:bet 2:raise'`): Ava $8, Ben raise to $16 → b = 16, P = 32,
    f = 16/48 = 33.3% (1 in 3); c = 16, w = 48, r = 16/64 = 25.0% (1 in 4).

### Error handling and configuration
- Unknown named seat → `RangeError('Seat <n> is not at the table')` (unchanged). `callOdds` errors unchanged.
- No settings, storage, network. Unit defaults to `'dollars'`.

## 6. Behaviour specification
SPEC-01..05 and SPEC-07 build the finished hand with the §5 moves, then
`storedReviewEntries(hand, hand.userDecisions.map(decisionRecord))` and read the river entries' `bluffCheck`.

### SPEC-01: River fold shows the tip
- Verifies: AC#1
- Behaviour: Given `RIVER40 + ' 2:bet 5:fold'` finished, When the review entries are built, Then the river entry with
  `userActionText` "Fold" has `bluffCheck` exactly "Bluff check: Ben's $8 bet into $40 must make you fold 16.7% of the
  time (1 in 6). Calling $8 to win $48 pays if Ben is bluffing at least 14.3% of the time (1 in 7)."
- Verification: acceptance `tests/table/bluff-check-river.acceptance.test.ts::a river fold to Ben's $8 bet shows the bluff check`

### SPEC-02: River raise shows the tip with the owed c and pre-action w
- Verifies: AC#2
- Behaviour: Given `RIVER40 + ' 2:bet 5:raise 2:call'` finished, When the entries are built, Then the river entry with
  `userActionText` "Raise to $16" has `bluffCheck` exactly AC#2's text (identical to AC#1's), i.e. "Calling $8 to win
  $48", not $16 or $56.
- Verification: acceptance `tests/table/bluff-check-river.acceptance.test.ts::a river raise of Ben's $8 bet shows the same tip as a call`

### SPEC-03: The last river raiser is named, with raise amounts
- Verifies: AC#3
- Behaviour: Given the AC#3 hand (Ava bet $8 into $40, Ben raised to $16, then the user called), When the entries are
  built, Then the user's river entry has `bluffCheck` exactly "Bluff check: Ben's $16 raise into $48 must make you
  fold 25.0% of the time (1 in 4). Calling $16 to win $64 pays if Ben is bluffing at least 20.0% of the time (1 in
  5)." and it does not contain "Ava".
- Verification: acceptance `tests/table/bluff-check-river.acceptance.test.ts::a bet then a raise names Ben, the last river raiser`

### SPEC-04: User's bet raised — bet entry none, call entry tip
- Verifies: AC#4
- Behaviour: Given `RIVER40 + ' 2:check 5:bet 2:raise 5:call'` finished, When the entries are built, Then the river
  "Bet $8" entry has no `bluffCheck` property and the river "Call $8" entry has `bluffCheck` exactly AC#4's text.
- Verification: acceptance `tests/table/bluff-check-river.acceptance.test.ts::the user's raised bet shows no tip and the call shows Ben's raise`

### SPEC-05: Re-raise amount excludes the raiser's earlier river chips
- Verifies: AC#5
- Behaviour: Given `RIVER40 + ' 2:bet 5:raise 2:raise 5:call'` finished, When the entries are built, Then the river
  "Call $8" entry has `bluffCheck` exactly AC#5's text ("Ben's $16 raise into $64 … 20.0% … (1 in 5). Calling $8 to
  win $80 … 9.1% … (1 in 11).") and the river "Raise to $16" entry has AC#1's text.
- Verification: acceptance `tests/table/bluff-check-river.acceptance.test.ts::a re-raise counts only Ben's added chips`

### SPEC-06: Each river entry renders its own tip after its explanation
- Verifies: AC#4, AC#5, DoD#1
- Behaviour: Given the AC#5 and AC#4 hands rendered by `ReviewPanel` (`renderToString`), When the two
  `<li data-street="river">` entries of each are read, Then in AC#5 both entries hold exactly one
  `<p data-part="bluff-check">` — the first with AC#1's text, the second with AC#5's — each the element immediately
  after that entry's `<p data-part="explanation">`; in AC#4 the first river entry (Bet $8) holds none and the second
  holds AC#4's text; flop and turn entries hold none.
- Verification: acceptance `tests/ui/review-bluff-check-river.acceptance.test.tsx::each river decision shows its own tip after its explanation`

### SPEC-07: The bluffing share equals Required equity on folds and raises too
- Verifies: AC#1, AC#2, DoD#2
- Behaviour: Given the five AC hands, When the entries are built, Then every river entry with a `bluffCheck` has a
  non-null `requiredEquity` and the percentage after "bluffing at least " equals it (fold 14.3%, raise 14.3%, AC#3
  20.0%, AC#4 11.1%, AC#5 9.1% and 14.3%).
- Verification: acceptance `tests/table/bluff-check-river.acceptance.test.ts::the bluffing share equals required equity for calls, folds and raises`

### SPEC-08: bluffCheckTip unit behaviour (re-pinned TASK-18.3 unit test)
- Verifies: AC#3, AC#5
- Behaviour: Given the TASK-18.3 river view, a bet-then-raise view into $24, the AC#5 re-raise view and a river
  view with nothing owed, When `bluffCheckTip(view, NAMES)` runs, Then it returns AC1's text, "Bluff check: Ben's $16
  raise into $32 must make you fold 33.3% of the time (1 in 3). Calling $16 to win $48 pays if Ben is bluffing at
  least 25.0% of the time (1 in 4).", AC#5's text and null; preflop/flop/turn views → null; a names map without
  seat 2 → `RangeError('Seat 2 is not at the table')`. The file keeps 11 `expect(` calls.
- Verification: unit `tests/table/bluff-check.test.ts::bluffCheckTip names the last river bettor on every river decision that owes chips`

### SPEC-09: Browser rendering and accessibility (existing sweep test)
- Verifies: DoD#7
- Behaviour: Given the unchanged `'review-bluff-check'` scene, When the existing sweep test runs in Chromium and
  WebKit, Then the river tip has AC#1's text of TASK-18.3, is the explanation's next sibling, the panel does not scroll
  horizontally, no http(s) request is made and `table:review-bluff-check` reports zero serious/critical axe
  violations (A-3).
- Verification: command `npx playwright test e2e/a11y-sweep.spec.ts -g "bluff-catching tip"`

### SPEC-10: No stored format, bot, e2e or CI change
- Verifies: DoD#1, DoD#5, DoD#6, DoD#8
- Behaviour: Given the finished branch, When it is diffed against `main`, Then `src/table/hand-record.ts`,
  `src/storage`, `src/workers`, `src/bots`, `src/playtest`, `src/ui`, `e2e`, `package.json` and `.github` are
  unchanged (no new e2e journey, no slow-group or bot change so no `--check-styles` run, no new request, no stored
  format change).
- Verification: command `git diff --quiet main -- src/table/hand-record.ts src/storage src/workers src/bots src/playtest src/ui e2e package.json .github`

### SPEC-11: Documentation
- Verifies: DoD#10
- Behaviour: `docs/ui/review.md` title lists TASK-18.4; the "Bluff check tip" section states that the tip shows on
  every river entry where the user owed chips (call, fold or raise), names the last river bettor/raiser with `b` =
  chips added by that action and `P` = pot before it, that `c`/`w` are fixed when the user acts, gives AC#5's example,
  no longer says "TASK-18.4"/"no tip yet" or `bluffCheckTip(view, action, …)`; the `bluff-check` table row matches.
  The story document is published to Backlog.md.
- Verification: manual `grep -n "last player who bet or raised\|TASK-18.4" docs/ui/review.md` and `backlog doc list --plain` shows the TASK-18.4 story document

### SPEC-12: Full gates
- Verifies: DoD#2, DoD#3, DoD#4, DoD#9
- Behaviour: `npm run lint`, `npm run typecheck`, `npm test` (incl. golden spots and coverage thresholds) and
  `npm run e2e` pass; CI on `doit/TASK-18.4` is green.
- Verification: command `npm run lint && npm run typecheck && npm test && npm run e2e`

## 7. Edge cases
- Multi-way: a caller between the last raise and the user adds to `w`, not to `P` (TASK-18.3 `REVIEW_DEE_MUCKS`
  precedent; formula unchanged).
- Bettor and a different later raiser (AC#3): the later raiser is named (SPEC-03).
- Raiser with earlier river chips (AC#5): `b` excludes them (SPEC-05, SPEC-08).
- User's own bet raised (AC#4): bet entry owed 0 → none; call entry names the raiser (SPEC-04, SPEC-06).
- Two user decisions on one river (AC#5): each entry uses its own view (SPEC-05, SPEC-06).
- Short all-in bet/raise by the bettor: recorded as `bet`/`raise` with its `added` (A-2). User short all-in call:
  `c`, `w` capped (A-5; TASK-18.3 SPEC-10 covers `callOdds`).
- Nothing owed on the river (check, bet): none (SPEC-04, SPEC-08). Flop/turn: none (SPEC-06, SPEC-08).
- Concurrency, interruption, permissions, invalid input: N/A — pure function over in-memory data.

## 8. Security considerations
- No new trust boundary, input, dependency, network request or randomness. The tip reads only the view's public
  actions, pots and legal call plus seat names (REQ-116.7); rendered as a React text node.

## 9. Non-functional
- O(actions) per entry at review build time (< 1 ms). Layout and axe unchanged (SPEC-09).

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run dev`, start a cash game, fold or raise facing a bot's river bet and read the river entry of
  the Hand Review
- New tests (path → SPEC ids): `tests/table/bluff-check-river.acceptance.test.ts` → SPEC-01..05, 07;
  `tests/ui/review-bluff-check-river.acceptance.test.tsx` → SPEC-06; re-pinned `tests/table/bluff-check.test.ts` →
  SPEC-08; existing `e2e/a11y-sweep.spec.ts` (unchanged) → SPEC-09.
- End-to-end scenario for the Judge: run `npx playwright test e2e/a11y-sweep.spec.ts -g "bluff-catching tip"` (both
  projects); then `npm run dev`, play cash hands until you fold to and raise a bot's river bet, and check each river
  entry shows the tip right after the explanation with numbers matching §5's formulas and the entry's Required equity.

## 11. Open questions
None.

## 12. Clarifications log
See `doit/TASK-18.4/qa.md`.
