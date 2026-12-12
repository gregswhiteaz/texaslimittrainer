# Spec: TASK-15.1 — Show the check panel after a Correct lone preflop fold

Status: READY (approved 2026-12-12)
Task: TASK-15.1 · Parent/epic: TASK-15 · Requirements: REQ-103 (103.1–.5, .11, .13), REQ-105 (105.1) · Dream: tlh-fixes-and-prefs

## 1. Summary
When the user's first decision of a hand is a preflop Fold and that fold is graded Correct, the table shows the
check panel: a square black panel with rounded corners and a green check, centred over the felt. It appears at the
moment of the fold, before the bots finish the hand, stays 1.0 s, then disappears. The panel takes no focus and
lets clicks and taps through. Auto-deal timing does not change (1.5 s after the result), and the panel is always
gone before that deal. The grade comes from the grade request the session already sends to the advice worker as
soon as the user acts (TASK-9.3). No second grader is added (D-1, Q-1).

## 2. Scope
- In scope:
  - `src/table/check-panel.ts` (new): `CHECK_PANEL_MS` and the pure rule `showsCheckPanel(index, decision)`.
  - `src/table/decision-grades.ts`: `requestNewGrades` takes an optional `onGraded(index, entry)` callback, called
    once when each newly requested grade resolves.
  - `src/ui/table/useTableSession.ts`: a new option, `onDecisionGraded(handNumber, index, entry)`, fed from that
    callback.
  - `src/ui/table/useCheckPanel.ts` (new): the panel's 1.0 s visibility timer.
  - `src/ui/table/CheckPanel.tsx` (new): the panel markup.
  - `src/ui/table/Table.tsx`: wiring, and a `checkPanel` prop on `TableView`.
  - `src/ui/styles.css`: the panel styles.
  - Tests, one e2e journey, and docs.
- Not doing:
  - The "Correct fold" live-region announcement and reduced-motion handling (REQ-103.6/.7). These are TASK-15.4. The
    panel ships with no animation at all: it appears and disappears in one frame.
  - Pausing the panel timer while Settings is open (REQ-103.12). This is TASK-15.5. In this story the timer keeps
    running while the overlay is open. The deal is frozen anyway, so the panel still can't overlap a deal.
  - Mode, speed, hint and Leave-table tests (REQ-103.8–.10). These are TASK-15.3. The design already gives a
    Leave-table fold no panel, because `foldUserToLeave` adds no user decision (`src/table/session.ts:593-601`), so
    no grade is requested for it.
  - Opening the review after a wrong lone preflop fold (REQ-104). This is TASK-15.2. `opensReview` /
    `afterHandReview` (`src/table/review.ts:46-59`) are unchanged.
  - Any change to the grade, the stored hand record, the review, the badge or the auto-deal code
    (`nextHandDelay`, `src/table/session.ts:663-667`).
  - Grading on the main thread (D-1).
  - A settings switch for the panel (requirements "Out of scope").
  - A real-time (wall-clock) latency measurement of the 100 ms target. See A-3: the every-push check is
    deterministic.
  - Changes to the 200-hand throughput test (A-5).
- Scope budget: files=12, lines=800

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | "The table" that the panel is centred over is the felt oval, `.table-felt`. The panel is a child of the felt, and the felt gets `position: relative`. | yes | The felt is the visible table. `.table-ring` has uneven padding (56 px top, 76 px bottom; `src/ui/styles.css:766-770`), so its centre is 10 px off the felt's centre. The `section[aria-label="Table"]` also contains the hint card and the action row. | Centre over `.table-ring` or over the whole `Table` section. |
| A-2 | The panel's 1.0 s starts when the worker's grade reaches the Table (a few ms after the fold), not at the click itself. | yes | The panel can only show once the grade is known (D-1). The gap is one worker round trip and is far below the ±0.1 s tolerance. | Start the timer at the click and shorten it by the wait. |
| A-3 | AC#2 (within 100 ms) is verified under the paused page clock: after the click or key press the panel is visible with 0 ms of fake time advanced, once the worker reply has landed (`settle`). No wall-clock bound runs in CI. | yes | This shows no timer or deal wait comes before the panel. Wall-clock bounds are timing checks, which must stay opt-in (standing rule, DoD#7). At the user's turn the worker has nothing else queued (bot steps start only on a 0 ms timer, `src/table/bot-pace.ts:12-17`), so the round trip is one preflop chart lookup. | A slow-group real-time test (`e2e:slow`). |
| A-4 | AC#8 "click or tap" is checked with a mouse click at the panel's centre on a probe button the test inserts under the panel, plus computed `pointer-events: none` on the panel. There is no touch emulation. | yes | No table control sits under the felt centre at 1280×720 (the board and pot are there). `pointer-events: none` applies to taps exactly as to clicks. The Playwright projects are desktop, without `hasTouch` (`playwright.config.ts:16-18`). | A `hasTouch` context with `page.touchscreen.tap`. |
| A-5 | DoD#1 is met by running the existing 200-hand Rapid check unchanged (`e2e/rapid-pace.spec.ts::200 rapid hands with a folding user finish in under 60 minutes`, via `npm run e2e:slow`). The DoD text names `npm run test:slow`, but this check lives under `npm run e2e:slow`; it is the same check under the correct command (qa.md, detective note), not a scope change. Its scripted user folds whenever Fold is enabled. Every Correct lone fold in it now shows the panel. | yes | The check already exists and is opt-in. The panel adds no wait (D-3), so the result can only change if the panel delays the deal, which is exactly what the check would catch. The DoD's "every fold graded Correct, auto-open off" setup matters only once TASK-15.2 makes wrong folds wait. `toNextHand` already handles a held hand (`e2e/rapid-pace.spec.ts:189-204`). | Rescript the check to deal only Correct folds (a locked-test edit; better done with TASK-15.2). |
| A-6 | The axe check of the panel state runs inside the new journey through the shared sweep helper `checkState(page, 'table:check-panel', 'paused')` (`e2e/support/a11y-sweep.ts:26`). The locked `e2e/a11y-sweep.spec.ts` is not edited. | yes | The shared sweep plays fixed hands under `WORDS = [0x9e3779b9, 1, 2, 3]`. Reaching a Correct lone fold there would mean reordering a locked journey. The helper is the sweep's own per-state check. | Add a state to `a11y-sweep.spec.ts` (locked edit). |
| A-7 | A grade that resolves for a hand other than the one the Table is showing is ignored. A grade that rejects shows no panel. The existing save-failed path reports it (TASK-13.3). | yes | It can't happen in normal play: the grade lands within ms and the next deal is ≥ 1.5 s later. This guard keeps a stale reply from flashing on a new hand. | No guard. |
| A-8 | The seeded hands use the replay words `[664, 1, 2, 3]` (stubbed for every hand). A simulation through the worker's own bot path gives: hand 1, user 7♠ 2♦, a Correct fold, and the bots then play to the river; hand 2, 3♣ 8♠, Correct; hand 3, 8♥ A♣, Correct. SPEC-02 pins these facts, so a wrong pin fails fast in a unit test. | yes | AC#1 names 7-2 offsuit. The bots keep playing after the fold, so "before the bots finish" is observable. Three Correct folds in a row give a click hand and a key hand. | Search other words if SPEC-02 shows the pin is wrong. |

## 3. Current system
- **Stack.** React 19 + TypeScript + Vite PWA. Tests: Vitest 5 (happy-dom for components, `// @vitest-environment
  happy-dom`) and Playwright (Chromium + WebKit, 1280×720, `playwright.config.ts:3,16-18`). Coverage thresholds:
  70 % lines overall, 90 % for `src/{engine,bots,advice,stats,playtest,table}/**` (`vite.config.ts:34-37`).
  `npm test` = `vitest run --coverage`. Slow checks: `npm run test:slow` / `npm run e2e:slow` with
  `TLH_SLOW_TESTS=1` (`package.json` scripts).
- **Grades today (A-1 of the task, resolved).** Each user decision is graded by the advice worker as soon as it is
  made. The effect in `useTableSession` calls `requestNewGrades(grades.current, table, d =>
  requestDecisionGrade(createAdviceWorker, d))` on every table change (`src/ui/table/useTableSession.ts:316-319`).
  `requestDecisionGrade` posts a `grade` request and maps the reply with `decisionEntry`
  (`useTableSession.ts:158-167`, `src/table/hand-record.ts:173-205`). The Table learns the grades only at hand end,
  through `onHandGraded` (`useTableSession.ts:280-281`, `Table.tsx:798-805`). **Codebase answer:** the fold's grade
  is already requested at fold time. It only needs to be surfaced per decision when it resolves, so nothing needs
  grading again (D-1).
- **Preflop grade.** `gradeView` → `recommend` → `recommendPreflop`, a chart lookup (`src/advice/grade.ts:153-163`,
  `src/advice/recommend.ts:86-98`, `src/advice/preflop.ts:143-183`). Preflop advice does not read the
  observed-stats snapshot. The worker grades with `userAdviceOptions(observed)`
  (`src/table/advice-service.ts:80-85`).
- **Main-thread rule.** REQ-055.6 (original requirements line 1029): "Equity and advice computation runs off the
  main thread". TASK-9.3 A-3 / SPEC-09 ("no main-thread fallback"; guard test
  `tests/ui/review-numbers.acceptance.test.tsx:29-40,306-307`).
- **Lone preflop fold.** `opensReview` is false iff there is no decision, or exactly one decision that is a preflop
  fold (`src/table/review.ts:46-51`). A user who folds takes no further decision, so "first decision is a preflop
  Fold" is the same as "lone preflop fold". A preflop fold after a call or raise has index ≥ 1.
- **Leave-table fold.** `foldUserToLeave` folds through `forceFold` and never changes `userDecisions`
  (`src/table/session.ts:593-601`).
- **Auto-deal.** `NEXT_HAND_DELAY_MS = 1500`. The deal timer starts when the hand is done and not held
  (`src/table/session.ts:658-667`, `useTableSession.ts:391-413`). `holdNextHand` turning off starts a *fresh*
  delay (`useTableSession.ts:58`), so holding the deal on the panel would push it later (D-3).
- **Bots at Rapid.** 0 ms delay, and the decision starts on the next macrotask (`src/table/bot-pace.ts:12-17`,
  `session.ts:619`). Under a paused page clock, no bot acts until fake time advances.
- **Layout.** `.table-ring` (relative, padding 56/96/76) holds `.table-felt` (372 px tall flex column, 14 px border;
  `src/ui/styles.css:766-790`). Seats and the banter layer stack at z-index 1–4 (`styles.css:1008-1197`). The banter
  layer is the precedent for a non-blocking overlay (`pointer-events: none`, `styles.css:1117-1123`).
- **Existing code to reuse:**
  - `src/table/decision-grades.ts` `requestNewGrades` → the one place each decision's grade request is created; add
    the notify hook there.
  - `src/table/hand-record.ts` `HandRecordDecision` (`street`, `action`, `grade.grade`) → the input of
    `showsCheckPanel`. No new grade type.
  - `src/table/advice-service.ts` `handleAdviceRequest` + `decisionEntry` → the worker path in unit tests (pattern:
    `workerEntry`, `tests/ui/review-numbers.acceptance.test.tsx:62-73`).
  - `tests/support/table-scenarios.ts` `userTableAfter`, `REVIEW_DECK`, `CALL_THEN_FOLD`, `raiseThenFold`,
    `PREFLOP_FOLD_ONLY` → the AC#6 hands.
  - `e2e/support/paused-clock.ts` `installPausedClock`, `settle`, `slices`, `slicesUntil`, `runUntilMyTurn`,
    `flush` → the deterministic e2e clock.
  - `e2e/support/table-harness-bundle.ts` `stubReplayWords` → seeded decks. `e2e/support/table-locators.ts`
    `yourActions`, `handOver`, `header`, `tableSection`.
  - `e2e/support/a11y-sweep.ts` `checkState` → the axe and play-money check (A-6).
  - The ref-callback pattern in `useTableSession` (`useTableSession.ts:255-265`) → so a new callback never restarts
    timers.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | The panel is driven by the advice worker's grade of the fold. The session already requests it at fold time. When it resolves, `onDecisionGraded` passes it to the Table, which shows the panel if `showsCheckPanel(0, entry)`. Nothing is graded on the main thread. | Synchronous `gradeView(view, 'fold')` in `Table.onAct` | One source of truth: the panel's grade is the stored grade. It keeps REQ-055.6 and TASK-9.3 A-3. The worker answers one preflop chart lookup in about one round trip, and nothing else is queued at the user's turn (A-3), so 100 ms holds. The FIFO worker answers the grade before the next bot request, which is posted later, so the panel shows before the bots finish. | yes | Q-1 |
| D-2 | Panel look: 120 × 120 CSS px, `border-radius: 20px`, background `#000000`. Centred: a 72 × 72 px SVG check, stroke `#34c759`, `stroke-width="3"` in a 24-unit viewBox (9 px at 72 px), round caps and joins, path `M5 12.5 L10 17.5 L19 7`. No animation. | 96 px or 160 px; `#2ecc71`; filled check glyph | 120 px fits the 372 px felt with room around the board. `#34c759` on black has a contrast ratio of about 9.5:1, and it is distinct from the felt green `#2f6b4f`. | yes | Q-2 |
| D-3 | The panel does not hold the deal (`holdNextHand` is not used). "Never dealt while visible" holds by timing: the panel shows at most a worker round trip after the fold and lasts 1000 ms. The result comes at or after the fold, and the deal is 1500 ms after the result, so the deal always comes ≥ 500 ms after the panel has gone. | Add `\|\| checkPanelVisible` to `holdNextHand` | A hold would restart the 1.5 s delay when released (`useTableSession.ts:58`) and break "1.5 s after the result" (AC#5). | no | n/a |
| D-4 | The notify hook lives in `requestNewGrades` (pure, unit-testable): `onGraded(index, entry)` is called on fulfilment of each *new* request only. Retried grades (`retryFailedGrades`) never notify. | A `.then` inside `useTableSession` | Keeps the hook logic testable without a React or worker fixture. A retry after a failed save comes after the hand's result and must not flash a late panel. | no | n/a |
| D-5 | The panel is `aria-hidden="true"` and contains no focusable element (SVG `focusable="false"`). It is rendered only while visible, not hidden with CSS. | `visibility` toggling | Keeps it out of the tab order and the accessibility tree. TASK-15.4 adds the separate polite live region. Unmounting makes "no longer visible" exact. | no | n/a |

## 5. Design

### Files to create / modify
- `src/table/check-panel.ts` — new: `CHECK_PANEL_MS`, `showsCheckPanel`.
- `src/table/decision-grades.ts` — `requestNewGrades(grades, table, request, onGraded?)`.
- `src/ui/table/useTableSession.ts` — `onDecisionGraded` option, fed through a ref.
- `src/ui/table/useCheckPanel.ts` — new: the visibility timer hook.
- `src/ui/table/CheckPanel.tsx` — new: the panel markup.
- `src/ui/table/Table.tsx` — `TableView` `checkPanel` prop; `Table` wiring.
- `src/ui/styles.css` — `.table-felt { position: relative }`, `.check-panel` rules.
- `tests/table/check-panel.acceptance.test.ts` — new: SPEC-02, SPEC-03.
- `tests/table/decision-grades.test.ts` — extend: SPEC-04.
- `tests/ui/check-panel.acceptance.test.tsx` — new: SPEC-05, SPEC-06.
- `e2e/check-panel.spec.ts` — new: the one journey, SPEC-01, SPEC-07..SPEC-11.
- `docs/ui/review.md` — the lone-fold row and a "Check panel" section.

### Components, interfaces and data
- `src/table/check-panel.ts`
  ```ts
  /** REQ-103.3: how long the check panel stays visible. */
  export const CHECK_PANEL_MS = 1000;
  /** REQ-103.1/.11: true iff `decision` is the hand's first user decision (index 0), a preflop Fold, graded Correct. */
  export function showsCheckPanel(index: number, decision: HandRecordDecision): boolean;
  ```
  The rule is `index === 0 && decision.street === 'preflop' && decision.action.type === 'fold' &&
  decision.grade.grade === 'correct'`. It never throws.
- `src/table/decision-grades.ts`
  ```ts
  export function requestNewGrades(
    grades: DecisionGrades,
    table: TableState,
    request: (decision: UserDecision) => Promise<HandRecordDecision>,
    onGraded?: (index: number, entry: HandRecordDecision) => void,
  ): DecisionGrades;
  ```
  For each newly requested decision at hand index `i` (its position in `table.userDecisions`), `onGraded(i, entry)`
  is called once when that request fulfils. It is not called on rejection, and the rejection stays handled as today.
  The tracker returned is unchanged in shape and contents (same promises), so `gradedDecisions` and
  `retryFailedGrades` are unaffected.
- `src/ui/table/useTableSession.ts` — new option:
  ```ts
  /** Called once per user decision when its grade (requested as the decision is made) resolves, with the hand's
   *  number, the decision's 0-based index in the hand and its stored entry; never for a retried grade (TASK-15.1). */
  readonly onDecisionGraded?: (handNumber: number, index: number, decision: HandRecordDecision) => void;
  ```
  It is read through a ref like the other callbacks (`:255-265`). The effect passes `(i, e) =>
  decisionGradedRef.current?.(table.handNumber, i, e)` as `onGraded`, using the `table` of that effect run. No other
  behaviour changes.
- `src/ui/table/useCheckPanel.ts`
  ```ts
  /** The check panel's visibility: show() makes it visible at once and (re)starts a CHECK_PANEL_MS timer that hides
   *  it; no timer runs while hidden or after unmount. */
  export function useCheckPanel(): { readonly visible: boolean; readonly show: () => void };
  ```
  `show` is stable (same function every render).
- `src/ui/table/CheckPanel.tsx`
  ```tsx
  export function CheckPanel(): React.JSX.Element
  // <div className="check-panel" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false" …><path …/></svg></div>
  ```
- `src/ui/table/Table.tsx`
  - `TableViewProps.checkPanel?: boolean` (default `false`). When true, `<CheckPanel />` is the last child of
    `.table-felt`. With `false` the markup is byte-identical to today, so existing `renderToString` tests are
    unchanged.
  - `Table`: `const check = useCheckPanel()`, plus a `shownHand` ref holding the `table.handNumber` last rendered.
    `onDecisionGraded = useCallback((handNumber, index, entry) => { if (handNumber === shownHand.current &&
    showsCheckPanel(index, entry)) check.show(); }, [check.show])`. It is passed to `useTableSession`, and
    `checkPanel={check.visible}` goes to `TableView`. Nothing else in `Table` changes (review, badge, hold).
- CSS (`src/ui/styles.css`, next to the table rules):
  ```css
  .table-felt { position: relative; }            /* add to the existing rule: containing block of .check-panel */
  .check-panel { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); z-index: 5;
    box-sizing: border-box; width: 120px; height: 120px; display: flex; align-items: center;
    justify-content: center; background: #000000; border-radius: 20px; pointer-events: none; }
  .check-panel svg { display: block; width: 72px; height: 72px; }
  ```
  z-index 5 sits above the banter layer (4). The felt gets no z-index, so it creates no stacking context.

### Rules and algorithms
- When the panel shows (REQ-103.1, .11): the hand's decision at index 0 is a preflop Fold and its worker grade is
  `correct`, including a Correct fold by the `alternative` rule (`grade.ts:107-108`). Examples:
  - 7♠ 2♦, first decision Fold preflop, graded `correct` → panel.
  - A♥ A♠, first decision Fold preflop, graded `major` → no panel.
  - Call preflop (index 0, `call`) and later Fold (index 1, any street) → no panel at either grade.
  - Raise preflop (index 0, `raise`) → no panel.
  - Call preflop, then Fold on the flop (index 1, `flop`) → no panel.
  - Leave-table forced fold: no user decision, no grade, no panel.
- Timeline at Rapid (fold at t = 0, fake ms): grade lands at t ≈ 0 + round trip → panel visible → hidden at that +
  1000. The result is at r ≥ 0, and the deal at r + 1500 ≥ 1500 > 1000 + round trip. Example: the bots finish at
  r = 300, the panel is gone at ≈ 1000, and the deal is at 1800.

### Error handling and configuration
- A rejected grade: no panel. The existing log plus the save-failed dialog at hand end are unchanged (TASK-13.3).
- A grade for a hand no longer shown: ignored (A-7).
- Unmount while visible (Leave table between hands, Home): the timer is cleared. Nothing runs after unmount.
- There is no configuration and no setting (requirements Out of scope).

## 6. Behaviour specification

### SPEC-01: The panel appears at the fold, before the bots finish (seeded 7-2 offsuit)
- Verifies: AC#1, AC#2, DoD#2, DoD#5
- Behaviour: Given a fresh profile, a paused page clock (`installPausedClock`), every replay code stubbed to
  `[664, 1, 2, 3]` (`stubReplayWords`), New game with defaults (Cash, 6 players, Rapid) and `runUntilMyTurn` on
  hand #1, where "Your cards" shows `7s` and `2d`. When the user's Fold button gets a `click` (hand #1:
  `dispatchEvent('click')` with focus on Leave table, see SPEC-08), Then after `settle(page)`, with **0 ms** of fake
  time advanced since the click, one `.check-panel` is visible and no `Hand over` status exists. Then on hand #2
  (Correct fold), a real `locator.click()` on Fold, and on hand #3 (Correct fold), focus on Fold then
  `keyboard.press('Enter')`: each shows the panel after `settle` with 0 ms of fake time advanced since the input.
  `performance.now()` read in the page is the same before the input and when the panel first appears, as recorded
  by an init-script MutationObserver.
- Verification: acceptance `e2e/check-panel.spec.ts::a Correct lone preflop fold flashes the check panel for 1 s without delaying the next deal`

### SPEC-02: The seeded hands are Correct lone preflop folds on the worker's grade
- Verifies: AC#1, DoD#2
- Behaviour: Given `seatSession()` and the replay code `replayCodeFromWords([664, 1, 2, 3])` for every hand, with
  each bot step decided exactly as the worker does (`handleAdviceRequest({ kind: 'bot', view, style, seed })` from
  `botTurn`), When the user folds at their first turn in hands 1, 2 and 3, Then the user's hole cards are
  `7s 2d`, `3c 8s` and `8h Ac`. Each fold's worker entry (`handleAdviceRequest` `grade` → `decisionEntry`) has
  `grade.grade === 'correct'`, and `showsCheckPanel(0, entry)` is true. In hand 1, at least one bot action follows the
  user's fold before the hand has a result.
- Verification: acceptance `tests/table/check-panel.acceptance.test.ts::the pinned replay words deal 7-2 offsuit and two more Correct lone folds`

### SPEC-03: No panel for any other decision pattern
- Verifies: AC#6, DoD#2
- Behaviour: Given each finished hand below, with every user decision graded by the worker path, When
  `showsCheckPanel(i, entries[i])` is evaluated for every index `i`, Then it is false for all of them:
  (a) `CALL_THEN_FOLD` (call, then fold preflop);
  (b) `userTableAfter(REVIEW_DECK, '3:fold 4:fold 5:call 6:fold 1:fold 2:check 2:bet 5:fold')` (call preflop, fold
  only on the flop);
  (c) `raiseThenFold(userTableAfter(REVIEW_DECK, '3:fold 4:fold'))` (raise preflop, then fold);
  (d) a lone preflop fold of A♥ A♠ (`userTableAfter({ 4: 'Ah', 10: 'As' }, '3:fold 4:fold 5:fold')`), graded not
  `correct`.
  Also, directly: `showsCheckPanel(1, <preflop fold, correct>)`, `showsCheckPanel(0, <flop fold, correct>)`,
  `showsCheckPanel(0, <preflop raise, correct>)` and `showsCheckPanel(0, <preflop fold, minor>)` are all false, and
  `showsCheckPanel(0, <preflop fold, correct>)` is true.
- Verification: acceptance `tests/table/check-panel.acceptance.test.ts::call-then-fold, a flop-only fold, a preflop raise and a wrong fold show no panel`

### SPEC-04: Each new grade notifies once with its index; retries never notify
- Verifies: AC#1, AC#6, DoD#2
- Behaviour: Given a table with two user decisions and `request` returning promises `p0`, `p1`, When
  `requestNewGrades(NO_GRADES, table1, request, onGraded)` runs after decision 1 and again with `table2` after
  decision 2, Then `request` is called once per decision. `onGraded` is called with `(0, e0)` after `p0` fulfils and
  `(1, e1)` after `p1` fulfils, once each. A rejecting `p1` gives no call and no unhandled rejection, and
  `gradedDecisions` still rejects with its error. `retryFailedGrades` on that tracker, then resolved, calls `onGraded`
  no further time. Without `onGraded` the behaviour and the returned tracker are as before (existing tests pass).
- Verification: unit `tests/table/decision-grades.test.ts::onGraded fires once per new grade with its index and never for a retry`

### SPEC-05: The panel is visible from show() for exactly 1.0 s
- Verifies: AC#4, DoD#2
- Behaviour: Given a happy-dom probe component using `useCheckPanel()` and `vi.useFakeTimers()`, When `show()` is
  called inside `act`, Then `visible` is true in the same commit (no timer advanced). After
  `advanceTimersByTime(999)` it is still true. After 1 more ms it is false, and `vi.getTimerCount()` is 0. A second
  `show()` 500 ms after the first keeps it visible until 1000 ms after the second. Unmounting while visible leaves
  `vi.getTimerCount() === 0`. `CHECK_PANEL_MS === 1000`.
- Verification: acceptance `tests/ui/check-panel.acceptance.test.tsx::the check panel shows at once and hides 1000 ms after the last show`

### SPEC-06: Panel markup is non-focusable and only present when shown
- Verifies: AC#3, AC#7, DoD#2
- Behaviour: Given `renderToString(<TableView table={FLOP_BET} onAct={noop} onLeave={noop} checkPanel />)`, Then the
  `.table-felt` element's last child is `<div class="check-panel" aria-hidden="true">` containing exactly one `<svg`
  with `focusable="false"`, and no `tabindex`, `<button`, `<a`, `<input` inside the panel. The same render without
  `checkPanel` (and with `checkPanel={false}`) contains no `check-panel` and equals today's markup for that table.
- Verification: acceptance `tests/ui/check-panel.acceptance.test.tsx::the check panel markup is aria-hidden, unfocusable and absent unless shown`

### SPEC-07: Shape, colours and centring
- Verifies: AC#3, DoD#5
- Behaviour: Given the panel visible on hand #1 of SPEC-01 (1280×720, Chromium and WebKit), When measured in the
  page, Then the panel's bounding box has width = height (±0.5 px). Its computed `border-*-radius` are all > 0 px
  (D-2: 20px), and its computed `background-color` is `rgb(0, 0, 0)`. The SVG's box centre equals the panel's centre
  (±1 px), and the check path's computed `stroke` is a green (`rgb(52, 199, 89)` per D-2). The panel's centre equals
  the `.table-felt` box centre (±1 px) on both axes.
- Verification: acceptance `e2e/check-panel.spec.ts::a Correct lone preflop fold flashes the check panel for 1 s without delaying the next deal`

### SPEC-08: Focus stays put and the panel is not in the tab order
- Verifies: AC#7, DoD#5
- Behaviour: Given hand #1 at the user's turn with focus on the `Leave table` button, When Fold is triggered by
  `dispatchEvent('click')` (which does not move focus) and the panel appears, Then `document.activeElement` is still
  the Leave table button. The panel has no `tabindex` attribute and no element matching
  `a, button, input, select, textarea, [tabindex]`. After `keyboard.press(Tab)` (the project's button tab key via
  `buttonTabKey`), `document.activeElement` is not inside `.check-panel`.
- Verification: acceptance `e2e/check-panel.spec.ts::a Correct lone preflop fold flashes the check panel for 1 s without delaying the next deal`

### SPEC-09: Clicks pass through the panel to the control beneath
- Verifies: AC#8, DoD#5
- Behaviour: Given the visible panel, and a probe `<button>` the test appends to `.table-felt`, absolutely
  positioned at the felt centre, 40 × 40 px, z-index 1, counting its `click` events, When `page.mouse.click` hits the
  panel's centre, Then the probe's count is 1. `document.elementFromPoint(centre)` is the probe (not the panel or a
  descendant), and the panel's computed `pointer-events` is `none`. The probe is removed before the axe check.
- Verification: acceptance `e2e/check-panel.spec.ts::a Correct lone preflop fold flashes the check panel for 1 s without delaying the next deal`

### SPEC-10: Gone after 1.0 s; next hand 1.5 s after the result and never while visible
- Verifies: AC#4, AC#5, DoD#5
- Behaviour: Given the hand #1 panel first seen at fake time `s` (MutationObserver record), When the test advances
  50 ms slices, Then after 19 slices (950 ms) the panel is still visible, and after 2 more (1050 ms) there is none.
  The recorded hide time minus `s` is in [900, 1100]. When slices continue until the header reads `Hand #2`, Then the
  deal time minus the time `Hand over` first appeared is in [1400, 1600]. At every recorded header change,
  `.check-panel` was absent, and the panel's hide time is before the deal time.
- Verification: acceptance `e2e/check-panel.spec.ts::a Correct lone preflop fold flashes the check panel for 1 s without delaying the next deal`

### SPEC-11: Accessibility and network
- Verifies: DoD#5, DoD#6
- Behaviour: Given the visible panel on hand #1 (probe removed), When `checkState(page, 'table:check-panel',
  'paused')` runs, Then axe reports no serious or critical violation and the play-money check passes. Every request
  the page made during the journey has origin `http://localhost:4173`. The journey runs in both Playwright projects
  (Chromium and WebKit).
- Verification: acceptance `e2e/check-panel.spec.ts::a Correct lone preflop fold flashes the check panel for 1 s without delaying the next deal`

### SPEC-12: The 200-hand Rapid throughput check still passes (opt-in)
- Verifies: DoD#1, DoD#7
- Behaviour: Given the existing opt-in check (A-5), When it runs with the panel in place, Then it completes 200 hands
  in under 60 minutes and ≥ 200 hands/hour. It runs only with `TLH_SLOW_TESTS=1`, in Chromium. No timing assertion is
  added to `npm test`, `npm run e2e` or CI: SPEC-01..SPEC-11 use fake clocks only.
- Verification: command `npm run e2e:slow -- --project=chromium -g "200 rapid hands"`

### SPEC-13: Project checks, coverage and CI
- Verifies: DoD#2, DoD#3, DoD#4, DoD#8
- Behaviour: `npm run lint`, `npm run typecheck` and `npm test` pass with zero errors, and the coverage thresholds in
  `vite.config.ts:34-37` hold (enforced by `npm test`). `npm run e2e` passes in Chromium and WebKit, including the
  unchanged `e2e/review-badge.spec.ts` (lone fold → no badge) and `e2e/next-hand.spec.ts` (1.5 s deal). No file under
  `src/engine`, `src/bots`, `src/advice`, `src/stats`, `src/storage` changes. CI is green on `doit/TASK-15.1`.
- Verification: command `npm run lint && npm run typecheck && npm test && npm run e2e && git diff --quiet main -- src/engine src/bots src/advice src/stats src/storage`

### SPEC-14: Story documentation
- Verifies: DoD#9
- Behaviour: `docs/ui/review.md` gains a "Check panel (TASK-15.1)" section covering: when it shows (`showsCheckPanel`
  rule and examples), where the grade comes from (D-1), its look (D-2), the 1.0 s timer, that it never holds the deal
  (D-3), non-focus and non-blocking behaviour, and the follow-ups TASK-15.3/.4/.5. The lone-fold row of the table at
  `docs/ui/review.md:94` notes "the check panel if graded Correct". The story doc is published to Backlog.md in the
  docs stage.
- Verification: manual `grep -n "Check panel" docs/ui/review.md` finds the section, and `backlog doc list --plain` lists the TASK-15.1 doc.

## 7. Edge cases
- Correct fold by the `alternative` rule: shows the panel (rule is `grade === 'correct'`). Covered by SPEC-03's
  direct cases.
- User in the big blind with no raise: Fold is not offered (`IMPOSSIBLE_PAIRS` check/fold, `grade.ts:70-76`). N/A.
- No user decision (a walk, `BB_WALK`): no grade, no panel. Nothing new.
- Fold after a hint: the grade ignores `hinted`, so it shows. Tested in TASK-15.3.
- Leave-table forced fold: no decision, no panel (§2). Tested in TASK-15.3.
- Grade rejects (worker failure): no panel (D-4, SPEC-04). Save-failed is unchanged.
- Stale grade for an earlier hand: ignored (A-7).
- Unmount while visible: the timer is cleared (SPEC-05).
- Settings overlay opened during the panel: the timer runs on in this story. The deal is frozen, so there is no
  overlap. TASK-15.5 adds the pause.
- Sit-and-go end, or the user busted after a fold: a lone fold can't bust the user (blinds only, with chips left
  to act). A sit-and-go end follows the same 1.5 s rule (`sitAndGoEndDelay`), and the panel is gone before it (D-3).
- Very slow worker (> 1.5 s): the panel would show later and could still be up at a deal. N/A in practice: at the
  user's turn only this request is queued (A-3). No extra guard.
- Concurrency of two panels: at most one Correct lone fold per hand, and hands are ≥ 1.5 s apart. `show()` restarts
  anyway (SPEC-05).

## 8. Security considerations
No new trust boundary, input surface, storage, network request (SPEC-11) or dependency. The panel's only input is
the worker's grade entry, already used for the stored record. There are no secrets, logs, injection risks or
randomness changes. N/A.

## 9. Non-functional
- Latency: panel visible after one worker round trip from the Fold input. Target ≤ 100 ms (REQ-103.13). It is
  checked deterministically with 0 fake ms (SPEC-01, A-3).
- Duration: 1000 ms (±100 ms in the browser, exact under fake timers): SPEC-05, SPEC-10.
- Throughput: no added wait per hand (D-3). 200-hand Rapid check under 60 min, opt-in (SPEC-12).
- Main-thread work: one `setState` and a tiny DOM subtree. No advice computation on the main thread (D-1).
- Accessibility: not focusable, not in the tab order, `aria-hidden`, axe clean (SPEC-06, SPEC-08, SPEC-11). The check
  green `#34c759` on black is ≈ 9.5:1.

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run dev`, then New game → Start game (Rapid), and fold a junk hand such as 7-2 offsuit at your first turn
- New tests:
  - `tests/table/check-panel.acceptance.test.ts` → SPEC-02, SPEC-03
  - `tests/table/decision-grades.test.ts` (extended) → SPEC-04
  - `tests/ui/check-panel.acceptance.test.tsx` → SPEC-05, SPEC-06
  - `e2e/check-panel.spec.ts` (the story's one e2e journey, both projects) → SPEC-01, SPEC-07, SPEC-08, SPEC-09,
    SPEC-10, SPEC-11
  - Existing, unchanged: `e2e/rapid-pace.spec.ts` 200-hand check (opt-in) → SPEC-12
- Judge end-to-end scenario: `npm run dev`, fresh profile, New game → Start game (Rapid). At your first turn with a
  junk hand (for example 7-2 offsuit or 8-3 offsuit outside the big blind), click Fold. A square black panel with a
  green check appears at once in the middle of the felt, while the bots are still acting, and is gone after about
  1 s. The next hand deals about 1.5 s after "Hand over", with no click. Repeat with Tab to Fold and Enter. While the
  panel shows, focus does not move and clicks go through it. Call preflop on another hand and then fold, or raise:
  no panel. Fold A-A preflop: no panel (the review for that is TASK-15.2). Repeat in Safari/WebKit.

## 11. Open questions
None. Q-1 (grade source: the advice worker's grade via the per-decision `onDecisionGraded` hook, D-1) and Q-2
(120 × 120 px panel, 20 px radius, `#000000` background, 72 px check in `#34c759`, no animation, D-2) are answered
in `qa.md`. DoD#1 is proven by the existing 200-hand check under `npm run e2e:slow` (A-5, SPEC-12).

## 12. Clarifications log
See `doit/TASK-15.1/qa.md`.
