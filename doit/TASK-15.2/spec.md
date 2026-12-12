# Spec: TASK-15.2 — Open the Hand Review after a wrong lone preflop fold

Status: READY (approved 2026-12-12, autopilot: no ask items)
Task: TASK-15.2 · Parent/epic: TASK-15 · Requirements: REQ-104 (104.1–104.8), amends original REQ-024.3, REQ-043.11/.12 · Dream: tlh-fixes-and-prefs

## 1. Summary
Today a lone preflop fold (the user's only decision in the hand is a preflop Fold) never opens the Hand Review, and
the next hand auto-deals 1.5 s after the result. From now on, the table waits for that fold's grade. A Correct fold
keeps today's behaviour (no review, no badge, auto-deal 1.5 s after the result). A Minor or Major error opens the
Hand Review with one entry for the fold, whatever the auto-open setting. The next hand then waits for Deal next hand.
Grading, stored records, error rates and leak statistics do not change.

## 2. Scope
- In scope:
  - `src/table/review.ts`: a new `isLonePreflopFold(hand)`, a new pure rule `afterGradedLoneFold(hand, decisions)`,
    and updated doc comments on `opensReview` / `afterHandReview` (REQ-043.12 as amended by REQ-104.5). Their
    behaviour does not change: they still describe the hand-end decision made before grades are known.
  - `src/ui/table/Table.tsx`: hold the deal from the end of a lone-preflop-fold hand until its grades are known, then
    either release the hold (Correct) or open the review (Minor/Major).
  - Tests: one new unit/acceptance file for the rule and the pinned seeds, one AC#7 stats-fixture test with its
    fixture, and one new e2e journey.
  - A one-line edit to `e2e/offline.spec.ts`, whose `else` branch asserts that a lone preflop fold never shows Deal
    next hand. Under REQ-104 that is no longer true (A-4).
  - Docs: `docs/ui/review.md`.
- Not doing:
  - Any change to grading, `decision-grades.ts`, `useTableSession.ts`, hand or session records, `session-report.ts`,
    `src/stats/**`, `src/advice/**`, `src/engine/**`, `src/bots/**` or `src/storage/**`.
  - Any change to the check panel (TASK-15.1). It already shows only for a Correct fold (`src/table/check-panel.ts:7-13`).
  - Mode, speed, hint and Leave-table tests of the check panel (TASK-15.3). Announcements (TASK-15.4). Settings
    pause (TASK-15.5).
  - Editing the locked TASK-9.7 / TASK-4.x unit acceptance tests (`tests/table/review-badge.acceptance.test.ts`,
    `tests/table/review.acceptance.test.ts`). The kept `opensReview` / `afterHandReview` behaviour still satisfies
    them (D-1).
  - Rescripting the 200-hand opt-in check `e2e/rapid-pace.spec.ts` (A-5).
- Scope budget: files=9, lines=800

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | "v1.0.0" for the AC#7 fixture is commit `6168bccf` (package version 1.0.0, the last commit before TASK-15.1 code). The fixture is captured once by running the same scripted-session builder in a `git worktree` at `6168bccf`. It is stored as JSON with a `"capturedAt": "6168bccf"` field and is never regenerated from new code. | yes | There are no git tags. `af7cb6a9` set version 1.0.0, and nothing up to `6168bccf` touched grading or stats. | Capture at `af7cb6a9`; use the deployed Pages build. |
| A-2 | AC#7 is verified headlessly. The scripted session goes through the same worker-path functions the app uses (`handleAdviceRequest` for bots and grades, `decisionEntry`, `handWrite`), then `sessionReport` / `rateTiles` read the result. A `git diff` guard (SPEC-11) shows the write path is unchanged. | yes | This story changes only Table display logic and the review rule, and the write path (`useTableSession.writeHand`) is untouched. Driving a real Session Report in e2e would add a second journey (lean CI rule). | An e2e that opens the Session Report. |
| A-3 | AC#8's four game/speed cases are one parameterised e2e journey (`for (const c of CASES) test(...)`, 4 instances × 2 browsers), each in its own page with a fresh profile. This counts as the story's one e2e journey. | yes | A fresh profile per case avoids a resumed-session prompt and leftover settings. The cases share all code. | Four contexts inside one `test` via `browser.newContext({ baseURL, viewport })` (precedent `e2e/action-bar.spec.ts:98-101`). |
| A-4 | `e2e/offline.spec.ts:151` (`else await expect(dealNext(offline)).toHaveCount(0)`) is narrowed to hands with no user decision (`!played.acted`). With the pinned words, hand 5 (and 11, 17) is a lone J♠9♠ small-blind fold graded Major, which now opens the review. The loop that follows already clicks Deal next hand when it is shown (`:154-160`). | yes | The assertion encodes the pre-REQ-104 rule, and it would fail or flake once the grade lands. `e2e/privacy.spec.ts` has no such `else` and already handles a held hand. | Leave it and accept flakes; skip lone-fold hands. |
| A-5 | The opt-in 200-hand Rapid check is left unchanged. Its scripted user folds whenever Fold is enabled, so some folds are now wrong and hold the hand. `toNextHand` already waits `NEXT_HAND_DELAY_MS` and then clicks Deal next hand on a held hand (`e2e/rapid-pace.spec.ts:189-204`), so the time per hand is unchanged and it still runs only with `TLH_SLOW_TESTS=1`. | yes | REQ-105.1's "every fold graded Correct" phrasing is about TASK-15.1's panel timing. The pace is the same either way. | Rescript it to deal only Correct folds (locked edit). |
| A-6 | After a Correct lone fold, the deal is held until the hand's grades are known, then dealt 1.5 s later. The grade usually lands before the result (bots act after the fold), or a worker round trip after it (folded to the user in the small blind, where the hand ends at the fold). In both cases the deal stays within the existing 1.4–1.6 s window (0 fake ms under the paused clock). | yes | Holding until graded is the only way to never auto-deal past a wrong fold, even with a slow worker. `holdNextHand` turning off starts a fresh delay (`useTableSession.ts:403-413`). | Decide at hand end from `onDecisionGraded` and accept a race when the grade is slower than 1.5 s. |
| A-7 | A repeat `onHandGraded` for the same hand (a retried save, `useTableSession.ts:286-291`) never re-opens a review the user closed. A review is opened only while the hand is still awaiting its first grading. | yes | Opening it again would surprise the user. | Re-open on every grading. |

## 3. Current system
- **Stack.** React 19 + TypeScript + Vite. Vitest (`npm test` = `vitest run --coverage`, thresholds in
  `vite.config.ts:34-37`: 90 % for `src/table/**`). Playwright, Chromium + WebKit (`npm run e2e`). Slow checks are
  opt-in (`npm run test:slow`, `npm run e2e:slow`, `TLH_SLOW_TESTS=1`; `package.json` scripts). All five commands
  named in the Test plan exist in `package.json`.
- **Review rule today.** `opensReview` is false iff there are no decisions or a single preflop fold
  (`src/table/review.ts:46-51`). `afterHandReview(hand, autoOpen)` returns `'none'` for those hands, otherwise
  `'panel'` / `'badge'` (`:53-59`).
- **Table wiring.** `onHandComplete` calls `afterHandReview`. `'panel'` sets a held review with `entries: null`, and
  `'badge'` sets the badge (`src/ui/table/Table.tsx:799-804`). `onHandGraded` fills the entries
  (`:805-812`). The deal is held while `review !== null` (`:844`). A held review with `entries: null` already renders
  **Deal next hand** with no panel (`Table.tsx:664-676`, `tests/ui/review-pending.acceptance.test.tsx`). So a
  separate hold state is needed for "awaiting the fold's grade", one that renders nothing (D-2).
- **Grades.** Each decision is graded by the worker as it is made (`useTableSession.ts:383-389`). `writeHand` awaits
  `gradedDecisions` and calls `onHandGraded` *before* the record is stored (`useTableSession.ts:281-291`). The deal
  timer also waits for `write.current` (`:427-434`). A failed grade leaves `handSave !== 'saved'`, so no deal
  happens (`:401`).
- **Order of callbacks.** `onHandComplete` is called synchronously in the session effect (`:375`). `onHandGraded`
  runs later, after at least a microtask (`Promise.all`). So the hold set in `onHandComplete` renders before any
  1.5 s timer can fire.
- **Check panel.** `showsCheckPanel(0, entry)` needs `grade === 'correct'` (`src/table/check-panel.ts:7-13`), so a
  Minor/Major fold shows none (AC#4 already holds; this story only verifies it).
- **Seeds (simulated with the worker's own bot and grade path, as `tests/table/check-panel.acceptance.test.ts:35-58`):**
  - `[189, 1, 2, 3]`, default seating (user seat 5, button 6): hand 1, user `As Ac` in the cutoff, unopened, Fold →
    `major`, advice Raise (cash "Raise to $8"), 3 bot actions after the fold. The same in `sit-and-go`.
  - `[1353, 1, 2, 3]` with button 4 (e2e: `stubSeatingWords([0, 4])` → user seat 5, button 4, per `drawSeating`,
    `src/table/session.ts:299-305`): hand 1, user `2d 2h` in the small blind, folded to, Fold → `minor`. The
    explanation ends "Calling is also fine, because this hand is close to the line." The hand ends at the fold (0
    bot actions after). The same in `sit-and-go`.
  - Session script for AC#7 (`seatSession({ button: 4 })`): hand 1 `[1353,1,2,3]` 22 SB Fold → minor; hand 2
    `[830,1,2,3]` `Ac Ah` on the button Fold → major; hand 3 `[0x9e3779b9,1,2,3]` check-or-call to the end.
  - Existing pinned words `[0x9e3779b9, 1, 2, 3]`: lone folds in hands 1–4 are Correct. Hand 5 is `Js 9s` in the
    small blind, Major (A-4).
- **Existing code to reuse:**
  - `src/table/review.ts` `storedReviewEntries` → the one review entry (grade, advice, explanation).
  - `src/ui/table/Table.tsx` `reviewGraded`, `scopeToHand`, `HeldReview` → hold and scoping of the review.
  - `src/table/advice-service.ts` `handleAdviceRequest` + `src/table/hand-record.ts` `decisionEntry` → the worker path
    in node tests (helpers `workerEntry` / `workerBotStep` pattern in `tests/table/check-panel.acceptance.test.ts:35-58`).
  - `src/table/session-record.ts` `handWrite`, `src/table/session-report.ts` `sessionReport`, `rateTiles` → AC#7.
  - `tests/support/table-scenarios.ts` `PREFLOP_FOLD_ONLY` (lone fold graded major), `CALL_THEN_FOLD`, `BB_WALK`,
    `RAISE_TAKES_BLINDS` → unit cases.
  - `e2e/support/paused-clock.ts` (`installPausedClock`, `settle`, `slices`, `slicesUntil`, `runUntilMyTurn`),
    `e2e/support/table-harness-bundle.ts` (`stubReplayWords`, `stubSeatingWords`), `e2e/support/table-locators.ts`
    (`handOver`, `header`, `yourActions`), `e2e/support/a11y-sweep.ts` `checkState` → the journey.
  - Settings auto-open toggle steps: `e2e/auto-open-review.spec.ts:54-66`. Sit-and-go radio:
    `e2e/a11y-sweep.spec.ts:242`. Game Config Speed radiogroup: `e2e/default-speed.spec.ts:33-36`. Review entry
    reader (`data-part` street/you/advice/grade/explanation): `e2e/review.spec.ts:152-170`,
    `src/ui/table/ReviewPanel.tsx:75-109`.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | Keep `opensReview` / `afterHandReview` as the hand-end (pre-grade) rule, unchanged in behaviour, with doc comments updated to say a lone preflop fold is decided by its grade later. Add `isLonePreflopFold` and `afterGradedLoneFold`. | Change their signatures to take grades | Avoids editing locked TASK-9.7/TASK-4.x acceptance tests, and keeps the at-hand-end decision synchronous. | no | n/a |
| D-2 | The Table holds the deal with a new `foldWait` state (the lone-fold `CompletedHand` awaiting grades) that renders nothing. `holdNextHand` becomes `holdNextHand \|\| review !== null \|\| foldWait !== null`. | Hold with a pending `HeldReview` (`entries: null`) | A pending review renders Deal next hand at once, which would flash for Correct folds. | no | n/a |
| D-3 | The deal waits for the grade (A-6), not a timer race. | Decide at hand end from `onDecisionGraded` | No auto-deal can slip past a wrong fold, even with a slow worker. | no | n/a |

## 5. Design

### Files to create / modify
- `src/table/review.ts` — `isLonePreflopFold`, `afterGradedLoneFold`; doc comments on `opensReview` / `afterHandReview`.
- `src/ui/table/Table.tsx` — `foldWait` hold; open the review for a wrong lone fold in `onHandGraded`.
- `tests/table/lone-fold-review.acceptance.test.ts` — new: SPEC-02, SPEC-03, SPEC-04.
- `tests/table/lone-fold-stats.acceptance.test.ts` — new: SPEC-08.
- `tests/table/lone-fold-session.v1.0.0.json` — new: the AC#7 fixture (A-1).
- `e2e/lone-fold-review.spec.ts` — new: the journey, SPEC-01, SPEC-05, SPEC-06, SPEC-07, SPEC-09.
- `e2e/offline.spec.ts` — narrow one assertion (A-4).
- `docs/ui/review.md` — the lone-fold row and a "Review after a wrong lone preflop fold (TASK-15.2)" section.

### Components, interfaces and data
- `src/table/review.ts`
  ```ts
  /** REQ-043.12 as amended by REQ-104.5: true iff the user's only decision in the hand was a preflop fold. */
  export function isLonePreflopFold(hand: CompletedHand): boolean;
  /** REQ-104.1/.2/.5: once a hand's stored entries are known. For a lone preflop fold: 'panel' if its grade is
   *  'minor' or 'major' (whatever auto-open), 'deal' if 'correct'. null for any other hand (decided at hand end
   *  by afterHandReview). RangeError('Review needs one stored decision per user decision') if a lone fold's
   *  decisions do not have length 1. */
  export function afterGradedLoneFold(
    hand: CompletedHand,
    decisions: readonly HandRecordDecision[],
  ): 'panel' | 'deal' | null;
  ```
  `opensReview` and `afterHandReview` keep their code. Their comments state that they are the hand-end rule, and that
  for a lone preflop fold the table then waits for `afterGradedLoneFold`.
- `src/ui/table/Table.tsx` (`Table` only; `TableView` unchanged):
  - `const [foldWait, setFoldWait] = useState<CompletedHand | null>(null)`, mirrored in a ref for synchronous reads.
  - `onHandComplete`: as today, plus `setFoldWait(isLonePreflopFold(hand) ? hand : null)`.
  - `onHandGraded(hand, decisions)`: as today, then `const after = afterGradedLoneFold(hand, decisions)`. If
    `after !== null` and `foldWaitRef.current === hand`: clear `foldWait`, and if `after === 'panel'`,
    `setReview({ hand, entries, open: true })`. If the hand is no longer awaited (a retry, A-7): do nothing more.
  - `holdNextHand: holdNextHand || review !== null || foldWait !== null`.
  - `onDealNext` and the render-time hand-number change (`:903-910`) also clear `foldWait`.
  - The badge is never set for a lone fold (the existing `'none'` path), so no badge appears in either case (AC#6).

### Rules and algorithms
- Lone preflop fold = `userDecisions.length === 1 && [0].action.type === 'fold' && [0].view.street === 'preflop'`.
  - A♠A♣ in the cutoff, Fold, graded major → review opens with 1 entry, "Major error", Deal next hand waits.
  - 2♦2♥ in the SB, folded to, Fold, graded minor, auto-open off → review opens, "Minor error".
  - 7♠2♦ Fold, graded correct → no review, no badge, check panel (TASK-15.1), deal 1.5 s after the result.
  - Call then fold, raise then fold, any postflop decision → unchanged (`afterHandReview`: panel or badge).
  - No decision (BB walk) → unchanged: nothing, auto-deal.
- Timeline (wrong fold, Rapid): fold at t=0 → `foldWait` set at the result → grade known → review opens → nothing is
  dealt until Deal next hand is clicked, however long it takes.

### Error handling and configuration
- A grade fails → `onHandGraded` is not called. `foldWait` stays, and the existing save-failed dialog and its
  no-deal rule apply. A successful Retry grades the hand and applies the rule once.
- Leave table while `foldWait` is set: the session leaves as today (`holdNextHand || leaving`).
- No new setting. The auto-open setting no longer affects lone preflop folds.

## 6. Behaviour specification

### SPEC-01: A wrong lone preflop fold opens the review with one entry (Major, pocket aces)
- Verifies: AC#1, AC#8, DoD#1, DoD#4
- Behaviour: Given a fresh profile, a paused clock, `stubReplayWords([189,1,2,3])`, default seating, and New game with
  game type and speed per case, When the user's cards read `As Ac` and the user clicks Fold at the first turn and the
  hand ends (`Hand over`), Then after `settle`, the review panel (`aside.review-panel`) is visible with exactly one
  `li[data-entry]`. Its street is `Preflop`, you `Fold`, advice `Raise to $8` (cash) or starting `Raise to` (sit-and-go),
  and grade `Major error`. Its explanation starts "No one has entered the pot yet and you sit in the cutoff (CO)". The
  cases are: cash Rapid with auto-open on, and sit-and-go Rapid with auto-open off.
- Verification: acceptance `e2e/lone-fold-review.spec.ts::a wrong lone preflop fold opens the review and waits for Deal next hand`

### SPEC-02: Pinned seeds give the expected lone folds on the worker path
- Verifies: AC#1, AC#2, AC#8, DoD#1
- Behaviour: Given `seatSession(cfg)` with bots stepped as the worker does, When the user folds at the first turn of
  hand 1, Then the following hold. For `[189,1,2,3]` with `cfg` `{}` and `{ gameType: 'sit-and-go' }`: cards
  `As Ac`, position Cutoff, worker grade `major`, at least one bot action after the fold. For `[1353,1,2,3]` with
  `{ button: 4 }` and `{ button: 4, gameType: 'sit-and-go' }`: cards `2d 2h`, Small blind, every earlier action a
  fold, grade `minor`, explanation containing "Calling is also fine", and the hand done with 0 bot actions after the
  fold. For each, `afterGradedLoneFold(hand, [entry])` is `'panel'` and `showsCheckPanel(0, entry)` is false.
- Verification: acceptance `tests/table/lone-fold-review.acceptance.test.ts::the pinned replay words deal a Major aces fold and a Minor small-blind twos fold`

### SPEC-03: The graded lone-fold rule
- Verifies: AC#1, AC#2, AC#4, AC#5, DoD#1
- Behaviour: `isLonePreflopFold` is true for `PREFLOP_FOLD_ONLY` and false for `CALL_THEN_FOLD`,
  `RAISE_TAKES_BLINDS`, `BB_WALK` and a call-then-flop-fold hand. `afterGradedLoneFold(lone, [e])` is `'panel'` for
  e graded `major` and for `minor`, and `'deal'` for `correct`. It is `null` for each non-lone hand with its entries,
  and it throws `RangeError('Review needs one stored decision per user decision')` for a lone fold with 0 or 2
  entries. `afterHandReview` and `opensReview` give the same results as before for all those hands (with both
  auto-open values).
- Verification: unit `tests/table/lone-fold-review.acceptance.test.ts::a lone preflop fold opens the review only when graded Minor or Major`

### SPEC-04: Minor small-blind fold with auto-open off opens the review
- Verifies: AC#2, AC#6, AC#8, DoD#1
- Behaviour: Given `stubSeatingWords([0,4])` after `stubReplayWords([1353,1,2,3])`, auto-open turned off in Settings,
  and New game per case (cash Realistic; sit-and-go Realistic with auto-open on), When the user, holding `2d 2h` in the
  small blind with every earlier seat folded, clicks Fold, Then the hand ends at once. After `settle`, the review
  panel shows one entry: `Preflop`, `Fold`, advice starting `Raise to`, `Minor error`, with an explanation containing
  "Calling is also fine". No `.review-badge` exists at any point while the hand's result is shown.
- Verification: acceptance `e2e/lone-fold-review.spec.ts::a wrong lone preflop fold opens the review and waits for Deal next hand`

### SPEC-05: The next hand waits for Deal next hand
- Verifies: AC#3, AC#8, DoD#1
- Behaviour: In every case of the journey, once the review is open, When fake time advances 5000 ms in 50 ms slices
  with no input, Then the header still ends `Hand #1`, the review is still open and `Deal next hand` is visible. When
  `Deal next hand` is clicked, Then the header reads `Hand #2` (via `slicesUntil`).
- Verification: acceptance `e2e/lone-fold-review.spec.ts::a wrong lone preflop fold opens the review and waits for Deal next hand`

### SPEC-06: No check panel and no badge after a wrong lone fold
- Verifies: AC#4, AC#6, DoD#1
- Behaviour: In every case, an init-script MutationObserver records any `.check-panel` or `.review-badge` that is
  added. From the Fold to the deal of hand #2, neither is ever recorded.
- Verification: acceptance `e2e/lone-fold-review.spec.ts::a wrong lone preflop fold opens the review and waits for Deal next hand`

### SPEC-07: Correct lone folds are unchanged (auto-open on and off)
- Verifies: AC#5, AC#6, DoD#1
- Behaviour: The existing journeys still pass unchanged. `e2e/review.spec.ts::a preflop fold or a big-blind walk opens no
  review and the next hand deals after 1.5 s` covers auto-open on, with Correct lone folds in hands 1–3 of
  `[0x9e3779b9,1,2,3]`. `e2e/review-badge.spec.ts::a lone preflop fold shows no badge` covers auto-open off, with
  no badge and a deal gap in [1400, 1600] ms. `e2e/check-panel.spec.ts` (deal 1.4–1.6 s after the result) also
  passes, which shows the `foldWait` hold adds no visible delay.
- Verification: acceptance `e2e/review.spec.ts::a preflop fold or a big-blind walk opens no review and the next hand deals after 1.5 s`

### SPEC-08: Session Report numbers equal the v1.0.0 fixture
- Verifies: AC#7, DoD#1
- Behaviour: Given the scripted session of §3 (`seatSession({ button: 4 })`; hand 1 22 SB Fold minor, hand 2 AA
  button Fold major, hand 3 check-or-call), with bots and grades on the worker path, each hand written with
  `handWrite` (fixed `sessionId`, `startedAt`, `completedAt`, `playingMs`), When `sessionReport(lastSession,
  endedAt, records)` is built, Then `report.errors`, `rateTiles(report)`, `report.leakCounts` and `report.hints` deep-equal
  the fixture `tests/table/lone-fold-session.v1.0.0.json` (captured at `6168bccf`, A-1). The fixture's `errors.major`
  ≥ 1 and `errors.minor` ≥ 1.
- Verification: acceptance `tests/table/lone-fold-stats.acceptance.test.ts::a session with a Minor and a Major lone fold reports the v1.0.0 error counts, rates and leaks`

### SPEC-09: Accessibility, network, both browsers
- Verifies: DoD#4, DoD#5
- Behaviour: In the cash Rapid case, with the review open after the Major fold, `checkState(page, 'table:lone-fold-review',
  'paused')` reports no serious or critical axe violation and the play-money check passes. Every request in every
  case has origin `http://localhost:4173`. The journey runs in Chromium and WebKit.
- Verification: acceptance `e2e/lone-fold-review.spec.ts::a wrong lone preflop fold opens the review and waits for Deal next hand`

### SPEC-10: Slow checks stay opt-in; the 200-hand check still passes
- Verifies: DoD#6
- Behaviour: No timing or throughput assertion is added to `npm test`, `npm run e2e` or CI. The journey uses only the
  paused clock. The existing opt-in check runs unchanged (A-5): 200 hands in under 60 min, ≥ 200 hands/hour.
- Verification: command `npm run e2e:slow -- --project=chromium -g "200 rapid hands"`

### SPEC-11: Project checks, coverage, CI, untouched write path
- Verifies: DoD#2, DoD#3, DoD#7
- Behaviour: `npm run lint`, `npm run typecheck` and `npm test` pass with zero errors, and the coverage thresholds hold.
  `npm run e2e` passes, including the edited `e2e/offline.spec.ts` (A-4). No file in the write and stats path changes.
  CI is green on `doit/TASK-15.2`.
- Verification: command `npm run lint && npm run typecheck && npm test && npm run e2e && git diff --quiet main -- src/engine src/bots src/advice src/stats src/storage src/table/decision-grades.ts src/table/hand-record.ts src/table/session-record.ts src/table/session-report.ts src/table/session.ts src/ui/table/useTableSession.ts src/table/check-panel.ts`

### SPEC-12: Story documentation
- Verifies: DoD#8
- Behaviour: In `docs/ui/review.md`, the lone-fold table row (`:94`) is split: Correct → nothing / nothing (check
  panel); Minor or Major → the panel / the panel. A new section explains `afterGradedLoneFold`, the `foldWait` hold,
  Deal next hand and the unchanged statistics. The story doc is published to Backlog.md in the docs stage.
- Verification: manual `grep -n "wrong lone preflop fold" docs/ui/review.md` finds the section, and `backlog doc list --plain` lists the TASK-15.2 doc.

## 7. Edge cases
- Hand ends at the fold (folded to the SB): the grade lands after the result; `foldWait` holds the deal meanwhile (SPEC-02, SPEC-04).
- Slow worker (> 1.5 s): still held (D-3). Grade failure: save-failed path, no deal (§5).
- Retried save calls `onHandGraded` again: the review is not re-opened (A-7).
- Leave table during the wait or with the review open: leaves as today.
- Sit-and-go end or a bust after a lone fold: N/A. A fold cannot bust the user or end the sit-and-go.
- Auto-open toggled mid-hand: irrelevant for lone folds. Other hands are unchanged.
- Correct by the `alternative` rule: `grade === 'correct'` → `'deal'` (SPEC-03).

## 8. Security considerations
No new input, storage, network request, dependency or randomness. The fixture is static test data. N/A.

## 9. Non-functional
- Correct lone folds: deal still 1.5 s after the result (±100 ms; 0 extra fake ms). SPEC-07.
- Throughput: 200-hand Rapid check unchanged, opt-in (SPEC-10).
- Accessibility: the review panel is the existing component. The axe check is clean (SPEC-09).

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run dev`, then New game → Start game, and Fold pocket aces (or any strong hand) at your first turn
- New tests:
  - `tests/table/lone-fold-review.acceptance.test.ts` → SPEC-02, SPEC-03
  - `tests/table/lone-fold-stats.acceptance.test.ts` + `tests/table/lone-fold-session.v1.0.0.json` → SPEC-08
  - `e2e/lone-fold-review.spec.ts` (one parameterised journey, CASES = cash/Rapid/AA/on, cash/Realistic/22-SB/off,
    sit-and-go/Rapid/AA/off, sit-and-go/Realistic/22-SB/on) → SPEC-01, SPEC-04, SPEC-05, SPEC-06, SPEC-09
  - Existing, unchanged → SPEC-07. Opt-in → SPEC-10.
- Judge end-to-end scenario: `npm run dev`, fresh profile, New game → Start game. Fold a strong hand such as aces at
  your first turn. When the hand ends, the Hand Review opens with one Preflop entry: You Fold, Advice Raise, Major
  error, and an explanation. No green check panel and no badge. Wait 5+ s: no new hand. Click Deal next hand: the next
  hand deals. Turn auto-open off in Settings and repeat (it still opens). Fold a junk hand (7-2 offsuit): the check
  panel flashes, no review, and the next hand deals by itself after about 1.5 s. Repeat in a Sit-and-go at Realistic
  speed, and in WebKit.

## 11. Open questions
- none

## 12. Clarifications log
See `doit/TASK-15.2/qa.md`.
