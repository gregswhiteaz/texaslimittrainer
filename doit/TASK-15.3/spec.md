# Spec: TASK-15.3 — Apply the check panel rule in every mode, after a hint and on Leave table

Status: READY (approved 2026-12-12, autopilot; no ask items)
Task: TASK-15.3 · Parent/epic: TASK-15 · Requirements: REQ-103 (.8, .9, .10) · Dream: tlh-fixes-and-prefs

## 1. Summary
TASK-15.1 built the check panel (a 1.0 s green check after a Correct lone preflop fold) and proved it only in a
cash game at Rapid. This story proves the same rule holds in a cash game and in a Sit & Go, at Rapid and at
Realistic speed, after the user viewed a hint, and that a fold forced by Leave table shows no panel. It also pins
the stale-hand guard in `Table.tsx` with a test. Research shows all four behaviours already hold in the code (see
section 3), so **this story is tests plus one doc paragraph; no production code change is expected.** If a test
shows a real failure, the fix belongs in this story and is reported as a finding.

## 2. Scope
- In scope:
  - One parameterised Playwright journey (4 cases: cash/Sit & Go x Rapid/Realistic, x2 browsers) covering AC#1-3.
  - One Vitest acceptance file for the rule after a hint and after a Leave-table fold (pure functions).
  - One Vitest component test of `Table` that fires `onDecisionGraded` for a hand no longer on screen.
  - A short paragraph in `docs/ui/review.md` ("Check panel" section) stating the mode, hint and Leave-table rules.
- Not doing:
  - No change to `src/` (unless a test exposes a real bug; then the smallest fix, reported as a finding).
  - No edits to locked tests: `e2e/check-panel.spec.ts`, `tests/ui/check-panel.acceptance.test.tsx`,
    `tests/table/check-panel.acceptance.test.ts`, `e2e/lone-fold-review.spec.ts`, `e2e/a11y-sweep.spec.ts`.
  - No live region / reduced motion (TASK-15.4), no Settings-pause of the panel timer (TASK-15.5).
  - No new wall-clock timing checks (paused clock only); nothing added to `e2e:slow` / `test:slow`.
  - No new e2e journey beyond the one parameterised file.
- Scope budget: files=4, lines=520

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | The journey reuses TASK-15.1's pinned words `[664, 1, 2, 3]` (hand 1 7s 2d, hand 2 3c 8s, hand 3 8h Ac, each a Correct fold) with the default seating in all four cases. Cards depend only on the replay code (TASK-15.2 used the same words for cash and Sit & Go). If a case does not deal these cards, or hand 1 ends at the user's fold (so "before the bots finish" can't be shown), the builder sets all five bots to TAG (as `e2e/lone-fold-review.spec.ts:166-168`) or searches other words for that case, before the first green build. | yes | Known-good words; no search cost. | Search fresh words per case. |
| A-2 | AC#1's 1.0 s (+/-0.1 s) is measured under the paused page clock, as TASK-15.1 A-3: visible at 950 ms, gone by 1050 ms of fake time, and `hiddenAt - shownAt` in [900, 1100]. No wall-clock check. | yes | Timing checks must stay out of every CI push (DoD#6). | Add a real-time check to `e2e:slow`. |
| A-3 | AC#2 and AC#3 run in every case of the journey (hand 2: hint then Fold; hand 3: Leave table), not in one case only. | yes | Shows the rule is the same in every mode at little cost (fake time); keeps one parameterised journey. | Only the cash Rapid case does hands 2 and 3. |
| A-4 | "Viewed a hint" = the Hint toggle clicked and the hint card's `[data-part="hint-action"]` showing `/^Recommended: \S/` before Fold (as `e2e/hinted.spec.ts:25-26`). The hint stays open at the fold. | yes | That is how a user views a hint; the stored decision is then `hinted: true`. | Open and hide the hint before folding. |
| A-5 | AC#4 is tested by mounting `Table` with `useTableSession` replaced by `vi.mock` (precedent: `tests/ui/review-numbers.acceptance.test.tsx:31`), capturing the `onDecisionGraded` option and re-rendering with a later hand number. The real flow cannot produce a stale grade today (a lone fold holds the deal until its grade, TASK-15.2 `foldWait`, and `onGraded` runs before `gradedDecisions`), so a mocked session is the only way to reach the guard. | yes | Pins exactly the Table.tsx guard; deterministic. | Extract the guard to a pure function and unit-test that (would not pin the Table wiring). |
| A-6 | After Leave table is confirmed, "no check panel" is checked from the Confirm click until the Session report heading is visible (the Table is gone then). | yes | Covers the whole time the forced fold and the rest of the hand are on screen. | Stop checking at the hand result. |
| A-7 | DoD#4 axe: the screen is unchanged, so one `checkState(page, 'table:check-panel', 'paused')` call in the Sit & Go Realistic case is enough; `e2e/a11y-sweep.spec.ts` is not edited. | yes | No new screen; keeps CI lean. | Axe in every case. |

## 3. Current system
- React 19 + Vite + TypeScript; Vitest (happy-dom for UI) and Playwright (Chromium + WebKit, `playwright.config.ts:15-18`).
  `npm test` = `vitest run --coverage` (`package.json:14`), `npm run e2e` = `playwright test` (`package.json:19`).
- Rule: `showsCheckPanel(index, decision)` is true iff index 0, street preflop, action fold, grade `correct`
  (`src/table/check-panel.ts:7-14`). It never reads `hinted`, game type or speed.
- Grade source: `requestNewGrades` requests a grade per **new entry in `table.userDecisions`** and calls `onGraded`
  when it resolves (`src/table/decision-grades.ts:20-40`); `useTableSession` passes it on as
  `onDecisionGraded(table.handNumber, i, e)` (`src/ui/table/useTableSession.ts:326-331`).
- Hint: the grade request carries only `view`, `userAction` and `observed` (see the worker path in
  `tests/table/check-panel.acceptance.test.ts:36-45`); `hinted` is only stored on the entry by `decisionEntry`
  (`src/table/hand-record.ts:177-186`). So a hint cannot change the grade or the rule (AC#2 holds).
- Leave table: `leave()` calls `foldUserToLeave` (`src/ui/table/useTableSession.ts:481-486`), which force-folds and
  "userDecisions is never changed" (`src/table/session.ts:593-601`). No new decision means no grade request and no
  `onDecisionGraded` (AC#3 holds).
- Modes and speeds: the Table wiring (`src/ui/table/Table.tsx:831-838`, `:861`, `:1021`) has no game-type or speed
  branch; the panel timer `useCheckPanel` is a plain 1000 ms `setTimeout` (`src/ui/table/useCheckPanel.ts`) (AC#1 holds).
- Stale-hand guard: `onDecisionGraded` shows the panel only if `handNumber === shownHand.current`
  (`src/ui/table/Table.tsx:837`); `shownHand.current` follows `table.handNumber` in an effect (`Table.tsx:872-874`).
  It is untested (TASK-15.1 review MINOR).
- Existing code to reuse:
  - `e2e/check-panel.spec.ts:35-58` → copy the `recordPanel` MutationObserver init script pattern (locked file: copy, do not import from it).
  - `e2e/lone-fold-review.spec.ts:131-168` → New game flow: game radio (`'Cash game'` / `'Sit-and-go'`), Speed radiogroup, optional TAG line-up.
  - `e2e/support/paused-clock.ts` → `installPausedClock`, `runUntilMyTurn`, `runUntil`, `settle`, `flush`, `slices` (50 ms), `slicesUntil`.
  - `e2e/support/table-harness-bundle.ts` → `stubReplayWords`; `e2e/support/table-locators.ts` → `handOver`, `header`, `yourActions`.
  - `e2e/support/a11y-sweep.ts:26` → `checkState`.
  - `e2e/action-log-toggle.spec.ts:184-186` → Leave table → dialog Confirm → wait for heading `Session report`.
  - `e2e/hinted.spec.ts:14,25-26` → `button.hint-toggle` and the hint card locator.
  - `tests/table/check-panel.acceptance.test.ts:35-60` → worker-path `workerEntry` / `workerBotStep` pattern (copy; file is locked).
  - `src/table/decision-grades.ts:12` → `NO_GRADES`; `src/table/session.ts` → `seatSession`, `dealHand`, `nextStep`, `applyUserAction`, `foldUserToLeave`, `userActions`, `userObservedSnapshot`.
  - `src/engine/deck.ts` → `replayCodeFromWords`.
  - `tests/support/table-scenarios.ts` → `FLOP_BET` (a `TableState`, hand 133) for the mocked session.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | Tests only; no production change. | Refactor the guard into `check-panel.ts`. | Every AC already holds in code (section 3); a refactor adds risk to a locked-tested path. | no | n/a |
| D-2 | One new e2e file, parameterised over 4 cases; hands 1-3 in each case cover AC#1, AC#2, AC#3. | Separate journeys per AC. | Lean CI rule: at most one journey. | no | n/a |
| D-3 | AC#3 has both a pure-function test (no grade is requested after `foldUserToLeave`) and the e2e check. | e2e only. | The unit test fails fast and names the cause if a forced fold ever becomes a decision. | no | n/a |

## 5. Design

### Files to create / modify
- `e2e/check-panel-modes.spec.ts` — new; the parameterised journey (SPEC-01, SPEC-02, SPEC-03, SPEC-07).
- `tests/table/check-panel-modes.acceptance.test.ts` — new; hint and Leave-table rule tests (SPEC-04, SPEC-05).
- `tests/ui/check-panel-stale.acceptance.test.tsx` — new; Table-level stale-hand guard (SPEC-06).
- `docs/ui/review.md` — modify the "Check panel (TASK-15.1)" section: add a paragraph (SPEC-09).

### Components, interfaces and data
- No new production interfaces.
- e2e case type: `{ name: string; game: 'Cash game' | 'Sit-and-go'; speed: 'Rapid' | 'Realistic' }`, four cases:
  cash Rapid, cash Realistic, Sit & Go Rapid, Sit & Go Realistic. Each test is a fresh page/profile.
- The mocked session (SPEC-06) returns the full `useTableSession` result shape with `table` read from a mutable
  test variable; `act`, `dealNext`, `rebuy`, `leave`, `setSpeed`, `retrySave` are no-ops, `handSave: 'saved'`,
  `leaving: false`, `observed: {}`, `observedCounts: () => ({})`, `elapsedMs: () => 0`, `sessionId` 32 hex chars.

### Rules and algorithms
- Journey per case (paused clock, `stubReplayWords([664, 1, 2, 3])`, `recordPanel` init script):
  1. Home → New game → pick game and speed → Start game.
  2. Hand #1: `runUntilMyTurn`; cards `['2d','7s']`; click Fold; `settle`; panel count 1, `handOver` count 0
     (before the bots finish); `performance.now()` unchanged since the click (no fake time passed); then
     `slices(19)`+`flush` → panel still there; `slices(2)`+`flush` → panel gone; `hiddenAt - shownAt` in [900, 1100].
  3. Hand #2: wait for header `Hand #2`, `runUntilMyTurn`; cards `['3c','8s']`; click `button.hint-toggle`; wait for
     hint action `/^Recommended: \S/`; click Fold; `settle`; panel count 1.
  4. Hand #3: wait for header `Hand #3`, `runUntilMyTurn`; cards `['8h','Ac']`; record `shownAt.length` as `n`;
     click Leave table; dialog Confirm; `runUntil` heading `Session report` visible; `shownAt.length` still `n`.
  5. All requests are same-origin `http://localhost:4173`.

### Error handling and configuration
- N/A: no production code. Test failures must name the case (`test(\`... (${c.name})\`)`).

## 6. Behaviour specification

### SPEC-01: The panel shows at once and lasts 1.0 s in every game type and speed
- Verifies: AC#1, DoD#1, DoD#4
- Behaviour: Given a fresh profile and replay words [664, 1, 2, 3], When the user starts a game in each of the four
  cases (cash Rapid, cash Realistic, Sit & Go Rapid, Sit & Go Realistic) and clicks Fold on hand #1 holding 7s 2d,
  Then a `.check-panel` is present with 0 ms of fake time advanced since the click and no hand result yet, it is still
  present after 950 ms of fake time, it is gone after 1050 ms, and the recorded show-to-hide gap is 900-1100 ms;
  each case passes in Chromium and WebKit.
- Verification: acceptance `e2e/check-panel-modes.spec.ts::the check panel rule holds in every mode (<case name>)`

### SPEC-02: A Correct lone fold after viewing a hint shows the panel (journey)
- Verifies: AC#2
- Behaviour: Given hand #2 holding 3c 8s at the user's first preflop turn, When the user opens the hint, sees
  "Recommended: …", and clicks Fold, Then a `.check-panel` appears with no fake time advanced, in each of the four cases.
- Verification: acceptance `e2e/check-panel-modes.spec.ts::the check panel rule holds in every mode (<case name>)`

### SPEC-03: Leave table at the user's preflop turn shows no panel (journey)
- Verifies: AC#3
- Behaviour: Given hand #3 holding 8h Ac (a hand whose fold would be Correct) at the user's first preflop turn, When
  the user clicks Leave table and Confirm, Then no `.check-panel` is ever added from the Confirm click until the
  Session report heading is visible, in each of the four cases.
- Verification: acceptance `e2e/check-panel-modes.spec.ts::the check panel rule holds in every mode (<case name>)`

### SPEC-04: A hint does not change the grade or the rule
- Verifies: AC#2
- Behaviour: Given seatSession defaults and replay words [664, 1, 2, 3], hand 1 played by the worker path to the
  user's turn (cards 7s 2d), When the user's Fold is applied once with `hinted = true` and once with `hinted = false`
  and each decision is graded through `handleAdviceRequest` + `decisionEntry`, Then both entries have grade `correct`,
  `hinted` is `true` / `false` respectively, and `showsCheckPanel(0, entry)` is `true` for both.
- Verification: acceptance `tests/table/check-panel-modes.acceptance.test.ts::a hinted Correct lone fold still shows the check panel`

### SPEC-05: A Leave-table fold is not a decision, so no grade and no panel
- Verifies: AC#3
- Behaviour: Given the same table at the user's first preflop turn (`nextStep === 'user'`, `userDecisions` empty),
  When `foldUserToLeave` is applied and `requestNewGrades(NO_GRADES, folded, request, onGraded)` is called, Then the
  user is folded in `folded.hand`, `folded.userDecisions` has length 0, `request` and `onGraded` are called 0 times;
  and, as a control, the same call on the table after `applyUserAction(… fold …)` calls `request` once and `onGraded`
  once with index 0 and an entry for which `showsCheckPanel` is true.
- Verification: acceptance `tests/table/check-panel-modes.acceptance.test.ts::a fold forced by Leave table requests no grade and shows no check panel`

### SPEC-06: A grade for a hand no longer on screen shows no panel
- Verifies: AC#4
- Behaviour: Given `Table` mounted (happy-dom, fake timers) with `useTableSession` mocked to return `FLOP_BET` at
  hand number 133, When the captured `onDecisionGraded(133, 0, correctFold)` fires, Then one `.check-panel` is in the
  DOM (control); after 1000 ms it is gone; When the table is re-rendered at hand 134 and `onDecisionGraded(133, 0,
  correctFold)` fires, Then no `.check-panel` is in the DOM (also after advancing 0 ms and 1000 ms); When
  `onDecisionGraded(134, 0, correctFold)` fires, Then one `.check-panel` is in the DOM. `correctFold` is a stored
  entry with street preflop, action fold, grade `correct`. Removing `handNumber === shownHand.current` from
  `Table.tsx:837` must make this test fail.
- Verification: acceptance `tests/ui/check-panel-stale.acceptance.test.tsx::a grade for a hand no longer on screen shows no check panel`

### SPEC-07: No new network requests; axe clean with the panel up
- Verifies: DoD#4, DoD#5
- Behaviour: Given each journey case, When it finishes, Then every request URL has origin `http://localhost:4173`
  and at least one request was made; and in the Sit & Go Realistic case, `checkState(page, 'table:check-panel',
  'paused')` passes while the hand #1 panel is visible (zero serious or critical axe violations, no real-money text).
- Verification: acceptance `e2e/check-panel-modes.spec.ts::the check panel rule holds in every mode (<case name>)`

### SPEC-08: Quality gates, coverage and CI
- Verifies: DoD#2, DoD#3, DoD#6, DoD#7
- Behaviour: Given the branch, When the commands run (one after the other, never `npm test` and e2e at once), Then
  `npm run lint`, `npm run typecheck` and `npm test` exit 0 with coverage thresholds held; `npm run e2e` exits 0;
  `git diff --stat main -- src/` is empty (or lists only a reported bug fix); `package.json` `test:slow` and
  `e2e:slow` scripts are unchanged; the CI workflow is green on `doit/TASK-15.3`.
- Verification: command `npm run lint && npm run typecheck && npm test && npm run e2e`

### SPEC-09: Story documentation
- Verifies: DoD#8
- Behaviour: Given `docs/ui/review.md`, When the story is done, Then its "Check panel (TASK-15.1)" section has a
  paragraph stating the rule is the same in cash and Sit & Go at Rapid and Realistic, after a hint, that a
  Leave-table fold is not a decision and shows no panel, and that a grade for a hand no longer shown is ignored; and
  the story doc is published to Backlog.md.
- Verification: command `grep -n "Leave table" docs/ui/review.md && backlog doc list --plain | grep -i "TASK-15.3"`

## 7. Edge cases
- Hand ends at the user's fold (no bots left to finish): would make AC#1's "before the bots finish" vacuous → A-1 (pick line-up/words so hand #1 continues; asserted by `handOver` count 0 at the panel).
- Realistic bot waits (800-2900 ms) overlapping the 1.0 s window: covered by SPEC-01 Realistic cases.
- Grade arriving after the hand changed: SPEC-06.
- Leave table between hands (no fold at all): no decision, no grade; not a separate case (nothing to fold).
- Settings open during the panel: out of scope (TASK-15.5).
- Grade rejected: already covered by TASK-15.1 (no panel; save-failed path). N/A here.

## 8. Security considerations
N/A: test and doc changes only. No new input surfaces, storage, dependencies, network or randomness. SPEC-07 asserts
no new network origins.

## 9. Non-functional
- CI cost: one journey, 4 cases x 2 browsers = 8 tests, all on the paused clock (fake time); target under 60 s real
  time per test in CI. No wall-clock timing assertion (DoD#6).
- Vitest additions: two small files, under 2 s each.

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run e2e -- e2e/check-panel-modes.spec.ts` (by hand: `npm run dev`, start a Sit & Go at Realistic, fold 7-2 offsuit at your first turn)
- New tests:
  - `e2e/check-panel-modes.spec.ts` → SPEC-01, SPEC-02, SPEC-03, SPEC-07
  - `tests/table/check-panel-modes.acceptance.test.ts` → SPEC-04, SPEC-05
  - `tests/ui/check-panel-stale.acceptance.test.tsx` → SPEC-06
- Run `npm test` and `npm run e2e` one after the other, never at the same time.
- Locked tests that could break (planned re-pins): **none expected** — no production behaviour changes, no counts,
  Tab lists or pinned replay words change. Watch item only: `tests/ci/ci-shards.acceptance.test.ts` "no sweep shard
  weighs more than 1.5 times another" now sees two more acceptance files (default weight 1, `tools/ci/sweep-weights.json`);
  if it fails, the owner is this story and the fix is a weight entry in the unlocked `tools/ci/sweep-weights.json`,
  not a locked-test edit.
- Judge end-to-end: `npm run dev`; for each of cash Rapid and Sit & Go Realistic, fold 7-2 offsuit at the first turn
  (panel flashes ~1 s before the hand ends); on a later weak hand open Hint then Fold (panel flashes); on the next
  hand click Leave table → Confirm (no panel; Session report opens).

## 11. Open questions
- None.

## 12. Clarifications log
See `doit/TASK-15.3/qa.md`.
