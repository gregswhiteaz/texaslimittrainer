# Spec: TASK-13.15 — Tell me when my session report could not be saved on Leave table

Status: READY (approved 2026-12-02)
Task: TASK-13.15 · Parent/epic: TASK-13 · Requirements: REQ-053 (follow-up of TASK-13.3 Q-3) · Dream: limit-holdem-trainer

## 1. Summary
Today, when Leave table (or See results, or the sit-and-go timed end) can't write the Session Report, App logs
`Session could not be ended` and goes Home without a word (`src/ui/App.tsx:310-317`). After this task the
ending screen shows a message that the report could not be saved, with Retry and Back to Home. Retry runs the
same end again. When it works, the Session Report opens, and the session is ended exactly once. The task also
fixes the TASK-10.11 D-3 key-order test: today it checks a report with no hands, so it can't fail.

What exists already: TASK-13.3's `SaveFailedDialog` (`src/ui/table/SaveFailedDialog.tsx`) covers **hand**
writes on the Table only. Nothing tells the user about a failed **report** write. The only trace is the
console error, checked by `e2e/session-end-retry.spec.ts:70`. The ending screen is an empty busy `<main>`
(`src/ui/App.tsx:615-616`).

## 2. Scope
- In scope:
  - A pure-ish helper `endLeftSession` that runs one end attempt and returns an outcome, and never rejects.
    It replaces the inline chain in App's ending effect (`App.tsx:302-331`), including today's
    `ConstraintError` → `getReport` fallback.
  - App keeps the ending screen when an attempt fails and shows the new `EndFailedScreen` there. Retry runs
    another attempt (one at a time). Back to Home goes Home as today.
  - New `src/ui/error/EndFailedScreen.tsx` (a screen, not a `<dialog>`, Q-2).
  - Test-only init script `e2e/support/end-faults.ts`, a new acceptance e2e file and a markup test. Unit tests
    for `endLeftSession`.
  - AC#3: a key-order assertion in `tests/table/session-report-time.test.ts` on a report built **with** a
    stored hand.
  - An edit to the unlocked `e2e/session-end-retry.spec.ts` (Q-4). A docs paragraph in
    `docs/ui/navigation.md`.
- Not doing:
  - No change to `HandStore.endSession` / `ended()` / its transaction (`src/storage/hand-store.ts:189-200, 531-533`).
  - No change to Game Config's "End session and start" path (`endPausedSessions`, `App.tsx:450-470`,
    `e2e/end-session-hardening.spec.ts`). It already keeps the user on Game Config with focus on Start game
    (TASK-2.21).
  - No change to Home's `endFinishedSessions` sweep (`App.tsx:236-247`). It stays a silent, logged background
    retry for finished sit-and-go sessions.
  - No change to `SaveFailedDialog`, its copy or the Table. No new Table timers and no timers anywhere. No
    automatic retry.
  - No change to `sessionReport` or the stored report format. AC#3 is a test-only change.
  - No locked-test edits (§5 sweep).
- Scope budget: files=11, lines=560

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | Retry ends the session at the `endedAt` of the first attempt: the `Date` taken once writes settled after Leave table. It is kept in the failure state. | yes | The user left at that moment. `playingMs` is unaffected either way. Waiting on the message isn't session time. | `new Date()` at each Retry |
| A-2 | Every failed attempt, Retry included, logs `console.error('Session could not be ended', error)` as today. | yes | `e2e/session-end-retry.spec.ts:70` keys on this text. Same rule as TASK-13.3 A-5. | Log the first failure only |
| A-3 | The failure screen focuses its `<h1>` on mount (`useHeadingFocus(true)`), as the Report and error screens do. After a failed Retry, focus returns to Retry. | yes | The Leave button has unmounted. A heading announces the screen. Focus back on Retry follows TASK-13.14 D-3 (WebKit leaves focus on the body when a focused button is disabled). | Focus Retry on mount |
| A-4 | Retry has a synchronous in-flight guard (a ref), and the button is disabled while an attempt runs. A second activation in the same task starts nothing. | yes | TASK-13.14 found that a render-time state check lets two clicks in one task both start a write. | Disabled button only |
| A-5 | The new init script throws `DOMException('Injected failure', 'UnknownError')` from `IDBDatabase.prototype.transaction` for the first N read-write transactions whose scope includes `reports`. It counts every such transaction in `__tlhEndAttempts`. | yes | Same technique as `failFirstSessionEnd` (`e2e/session-end-retry.spec.ts:30-45`). `ended()` opens the transaction inside its Promise executor (`hand-store.ts:194-200`), so the throw rejects that attempt and nothing is written. | Abort the transaction after its puts |
| A-6 | The AC#3 test uses one hand-built `ReportHand` with no `decisions`, so `sessionReport` returns `{ ...report, style }` (`session-report.ts:224`). | yes | The smallest report where both keys exist. The fixture shape is copied from `tests/table/session-report-style.acceptance.test.ts:24-47`. | A hand with decisions (adds errors/leakCounts/hints after style; order unchanged) |

## 3. Current system
- `src/ui/App.tsx`
  - :38 — `Screen` has `{ name: 'ending'; sessionId }`. :116-118 — `endingScreen` ref, so StrictMode's second
    effect run does not end the session twice.
  - :299-331 — the ending effect: `tableWritesSettled()` → `endSession(sessionId, new Date())`. A report goes
    to the `report` screen; `null` (0 hands) goes Home. A rejection that is not `ConstraintError` logs and
    goes Home (**the silent Home this task removes**). A `ConstraintError` reads `getReport` (another tab
    ended it first, TASK-5.12 A-3): a report shows it, and null or a failure takes the same silent Home.
  - :376-382 — `leave(sessionId)` → `closeTable()` → `{ name: 'ending', sessionId }`.
  - :615-616 — `case 'ending'`: `<main className="screen" aria-busy="true"></main>`.
  - :617-623 — `ReportScreen` with `onHome` → `{ name: 'home', returned: true }`.
- Every way to end a session from the Table goes through `onLeave(sessionId)` → `App.leave`:
  - the header and bust-dialog Leave table (`src/ui/table/Table.tsx:903`);
  - See results (`Table.tsx:876`);
  - the sit-and-go timed end (`Table.tsx:829`).
  So one change in App covers "Leave table / See results".
- `src/storage/hand-store.ts:189-200` — `ended()` runs in one strict transaction over `sessions`, `reports`,
  `hands`. A failure changes nothing. An already-ended session rejects with `ConstraintError`. So a retry
  after a real failure ends the session exactly once. A retry after an unreported commit gets
  `ConstraintError`, and the existing `getReport` fallback shows the stored report.
- `src/table/session-report.ts:206-238` — `playingMs` is spread into the base literal (:218) before `style`
  is added (:221-224, D-3 of TASK-10.11). `tests/table/session-report-time.test.ts:66-67` checks
  `Object.keys(report(300, 5_400_000)).at(-1) === 'playingMs'` on a report with **no** hands. `style` is
  absent there, so moving `playingMs` after `style` would not fail it (doc-269).
- Screen-list rule: `appScreens` (`e2e/support/play-money.ts:58-69`) collects routes from `name: '…'` in App's
  `Screen` type and dialogs from files containing `<dialog`. The locked `tests/ui/screen-list.acceptance.test.ts`
  pins both lists. A screen (no `<dialog`) under the existing `ending` route changes neither list.
- Screen pattern: `src/ui/error/ErrorScreen.tsx:12-15`: `<main className="screen error-screen">`, an `<h1>`
  with `useHeadingFocus`, `<p className="error-message">`. Report actions: `.report-actions`
  (`src/ui/styles.css:350-355`). Primary button style: `.screen .report-home, .screen .error-home`
  (`styles.css:357-367`). `button-outline` for the secondary action (`ReportScreen.tsx:137`).
- Tests: Vitest (`npm test`). Markup tests use `renderToString`. Playwright runs Chromium and WebKit against
  `npm run preview`. Helpers: `e2e/support/hand-records.ts` (`playToResult`, `header`, `handOver`,
  `storedSessions`, `storedReports`), `e2e/support/paused-clock.ts` (`runUntil`, `axeWithPausedClock` :230),
  `e2e/support/table-harness-bundle.ts` (`stubReplayWords`).
- Existing code to reuse (path → what to reuse instead of writing new):
  - `src/ui/App.tsx:306-330` → move the outcome logic, including the `ConstraintError` fallback, into
    `endLeftSession`; don't write a second copy
  - `src/ui/error/ErrorScreen.tsx` + `src/ui/useHeadingFocus.ts` → the screen markup and heading focus
  - `src/ui/table/SaveFailedDialog.tsx:24-32` → the `wasRetrying` effect that focuses Retry after a failed retry
  - `e2e/session-end-retry.spec.ts:30-45` → `failFirstSessionEnd`, generalised into `e2e/support/end-faults.ts`
  - `tests/table/session-report-style.acceptance.test.ts:24-47` → the `act`/`hand` fixture shape for A-6
  - `src/ui/report/ReportScreen.tsx:141` → the existing `Back to Home` label

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | The message is a full screen shown on the existing `ending` route (`EndFailedScreen`), not a `<dialog>` | A modal `<dialog>` like `SaveFailedDialog` | The Table has already closed (`closeTable`), so there is nothing to put a modal over. With no new route and no `<dialog>`, no locked screen-list or play-money edit is needed. | yes | Approved by user (Q-2; auto-accepted 2026-12-02) |
| D-2 | Copy and actions | see Q-1, Q-3 | Mirrors "Last hand not saved" / "Retry the save, or …" (`SaveFailedDialog.tsx:3-5`) and the existing `Back to Home` label | yes | Approved by user (Q-1, Q-3; auto-accepted 2026-12-02) |
| D-3 | One attempt function, `endLeftSession`, used by both the effect and Retry. It never rejects. | Keep the inline chain and duplicate it for Retry | One place for the outcome rules, unit-testable without a browser | no | n/a |
| D-4 | Failure state lives in a separate App state, `endFailure`, not in the `ending` Screen object | Add fields to the `ending` Screen | The ending effect re-runs when the `ending` object changes (`App.tsx:302-305`). Keeping the object stable means Retry can never start an extra end through the effect. | no | n/a |

## 5. Design

### Files to create / modify
- `src/ui/end-left-session.ts` — new: `endLeftSession` and the `EndOutcome` type
- `src/ui/error/EndFailedScreen.tsx` — new: the failure screen; exports `END_FAILED_HEADING`, `END_FAILED_MESSAGE`
- `src/ui/App.tsx` — ending effect uses `endLeftSession`; `endFailure` state; Retry and Back to Home handlers; `case 'ending'` renders `EndFailedScreen` while failed
- `src/ui/styles.css` — add `.screen .end-failed-retry` to the primary-button selector list (:357)
- `tests/ui/end-left-session.test.ts` — new unit tests (SPEC-05)
- `tests/ui/end-failed-screen.acceptance.test.tsx` — new markup test (SPEC-06)
- `tests/table/session-report-time.test.ts` — AC#3 key-order assertion with a stored hand (SPEC-08)
- `e2e/support/end-faults.ts` — new init script `failSessionEnds(count)` and `endAttempts(page)`
- `e2e/session-end-failed.spec.ts` — new acceptance e2e (SPEC-01, 02, 03, 07)
- `e2e/session-end-retry.spec.ts` — unlocked edit (Q-4, approved): click Back to Home on the failure screen; import the helper
- `docs/ui/navigation.md` — rewrite the last sentence of :154 ("If the session cannot be ended …")

### Components, interfaces and data
- `src/ui/end-left-session.ts`:
  ```ts
  export type EndOutcome =
    | { readonly kind: 'report'; readonly report: SessionReport }
    | { readonly kind: 'home' }      // 0 completed hands: the session was deleted
    | { readonly kind: 'failed' };   // nothing changed; already logged
  /** One end attempt of a left session. Never rejects. */
  export function endLeftSession(
    ender: Pick<SessionEnder, 'endSession' | 'getReport'>,
    sessionId: string,
    endedAt: Date,
  ): Promise<EndOutcome>;
  ```
  Rules (exactly today's, `App.tsx:306-330`, except that failure is now an outcome and not a Home):
  - `endSession` resolves a report → `report`; resolves `null` → `home`.
  - It rejects with anything other than a `ConstraintError` `DOMException` → log
    `console.error('Session could not be ended', error)` → `failed`.
  - It rejects with `ConstraintError` → `getReport(sessionId)`:
    - a report → `report`;
    - `null` → log (with the `ConstraintError`) → `failed`;
    - a rejection → log (with that error) → `failed`.
- App:
  ```ts
  const [endFailure, setEndFailure] =
    useState<{ readonly sessionId: string; readonly endedAt: Date; readonly retrying: boolean } | null>(null);
  const endInFlight = useRef(false);
  ```
  - The ending effect: `tableWritesSettled()`, then `const endedAt = new Date()`, then
    `endLeftSession(sharedHandStore(), id, endedAt)`, then `apply(outcome, id, endedAt)`.
  - `apply`:
    - `report` → `setEndFailure(null)`, report screen;
    - `home` → `setEndFailure(null)`, `{ name: 'home', returned: true }`;
    - `failed` → `setEndFailure({ sessionId, endedAt, retrying: false })`, and the screen stays `ending`.
  - `retryEnd()`: does nothing if `endFailure === null` or `endInFlight.current`. Otherwise it sets the ref,
    sets `retrying: true` and calls `endLeftSession(sharedHandStore(), sessionId, endedAt)` (A-1). On settle
    it clears the ref and calls `apply`.
  - `endFailedHome()`: `setEndFailure(null)`, then `{ name: 'home', returned: true }`.
  - `leave()` also calls `setEndFailure(null)`.
  - `case 'ending'`: `endFailure !== null && endFailure.sessionId === screen.sessionId` →
    `<EndFailedScreen retrying={endFailure.retrying} onRetry={retryEnd} onHome={endFailedHome} />`.
    Otherwise the existing busy `<main>`, unchanged.
- `EndFailedScreen({ retrying, onRetry, onHome })`:
  - `useHeadingFocus(true)` on the `<h1>` (A-3);
  - focuses Retry when `retrying` goes from `true` to `false`, as in `SaveFailedDialog.tsx:28-32`;
  - no timers.

### Rules and algorithms
- Server markup, dry-run with `react-dom/server` `renderToString` (copy per Q-1). Not retrying:
  ```html
  <main class="screen error-screen"><h1>Session report not saved</h1><p class="error-message">The session report could not be saved. Retry the save, or go back to Home.</p><div class="report-actions"><button type="button" class="end-failed-retry">Retry</button><button type="button" class="button-outline">Back to Home</button></div></main>
  ```
  Retrying: the same, except `<button type="button" class="end-failed-retry" disabled="">Retry</button>`.
- Exactly once:
  - A failed attempt changes nothing (strict transaction).
  - At most one attempt runs at a time (A-4).
  - A success sets `endFailure` to null and leaves the `ending` screen, so no further attempt can start.
  - An attempt that committed but was reported as failed is caught by the `ConstraintError` fallback on Retry.
  Example: Leave at hand 2 with 1 injected failure → attempt 1 fails (screen shows) → Retry → attempt 2 ends
  the session → report "Cash · 6 players · $4/$8 · 2 hands". `__tlhEndAttempts` = 2, 1 stored report, the session has an
  `endedAt`.
- Back to Home: the session stays unended and resumable, as after today's silent Home. A finished sit-and-go
  is then ended by Home's existing `endFinishedSessions` sweep.

### Error handling and configuration
- Only the fixed copy is shown. Error objects go to the console (A-2).
- No configuration and no timers.

### Locked-test sweep
Checked against every `doit/*/state.json` `locked_tests`. **No locked test breaks.**
- `tests/table/session-report-time.test.ts` is **not** locked. The locked TASK-10.11 file is
  `tests/table/session-report-time.acceptance.test.ts`, and it is unchanged. AC#3 adds an assertion and loosens
  nothing.
- `e2e/session-end-retry.spec.ts` (TASK-10.1 fix brief r2) **breaks**: it expects Resume right after the failed
  Leave (:67). It is not locked. Edited per Q-4 (Approved by user (Q-4; auto-accepted 2026-12-02)).
- Unaffected:
  - `tests/ui/screen-list.acceptance.test.ts` (TASK-2.15/11.1/12.1): no new route and no `<dialog`.
  - `e2e/play-money.spec.ts` (TASK-2.15/10.2/11.1/12.1/12.3): it records the busy ending `<main>` (:57-66,
    :183). Ends don't fail there.
  - `e2e/a11y-sweep.spec.ts` `check('ending')` (:295-298): a held, not a failed, end.
  - `e2e/session-report.spec.ts`, `tests/ui/report-screen.acceptance.test.tsx`,
    `tests/storage/session-end*.acceptance.test.ts` (TASK-10.x): successful ends and the storage layer.
  - `e2e/save-failed.spec.ts` (TASK-13.3): its write faults hit only transactions over `hands` + `meta`
    (`e2e/support/write-faults.ts:31`). `ended()` has no `meta` in scope.
  - `e2e/sit-and-go-leave.spec.ts`, `e2e/leave-mid-hand.spec.ts`, `e2e/report-*.spec.ts`: successful ends.
  - `e2e/end-session-hardening.spec.ts`: Game Config path, unchanged.

## 6. Behaviour specification

### SPEC-01: A failed report write on Leave table shows the message with Retry and does not go Home
- Verifies: AC#1
- Behaviour: Given a paused clock, `stubReplayWords`, `failSessionEnds(1)`, a new default cash game and 2
  completed hands. When the user clicks Leave table, Then:
  - the heading `Session report not saved` (level 1) is focused;
  - `END_FAILED_MESSAGE` is visible, with the enabled buttons `Retry` and `Back to Home`;
  - after `page.clock.runFor(5000)` the screen is still shown, and `navigation "Main menu"` has count 0;
  - `endAttempts` = 1, the stored session has no `endedAt`, and the stored reports are `[]`;
  - a console error contains `Session could not be ended`, and no `pageerror` fires;
  - `axeWithPausedClock` reports zero serious or critical violations.
- Verification: acceptance `e2e/session-end-failed.spec.ts::a failed report write on Leave table shows the message with Retry and does not go Home`

### SPEC-02: Retry after storage recovers opens the Session Report and ends the session once
- Verifies: AC#2
- Behaviour: Given SPEC-01's failure screen. When the user clicks Retry, Then:
  - the `Session report` heading is focused;
  - `.report-header-line` reads `Cash · 6 players · $4/$8 · 2 hands`;
  - `endAttempts` = 2;
  - exactly one stored session has the id, and it has a string `endedAt`;
  - the stored reports are exactly one, for that id, with `handsPlayed` 2.
  And after Back to Home, the Resume session button has count 0.
- Verification: acceptance `e2e/session-end-failed.spec.ts::Retry after storage recovers opens the Session Report and ends the session once`

### SPEC-03: Retry while storage still fails keeps the message and focuses Retry
- Verifies: AC#1, AC#2
- Behaviour: Given `failSessionEnds(2)` and the failure screen after Leave table at hand 1. When the user clicks
  Retry, Then:
  - the failure screen is still shown, and Retry is enabled and focused;
  - `endAttempts` = 2, and the stored reports are `[]`.
  When Retry is clicked again, Then the Session Report opens (`1 hand`), `endAttempts` = 3, and there is 1
  stored report.
- Verification: acceptance `e2e/session-end-failed.spec.ts::Retry while storage still fails keeps the message and focuses Retry`

### SPEC-04: Back to Home keeps the session paused, and leaving it again shows its report
- Verifies: AC#1
- Behaviour: Given `failSessionEnds(1)` and the failure screen after Leave table at hand 1. When the user clicks
  Back to Home, Then:
  - Home shows `Resume session…`;
  - the stored session has no `endedAt`, and the stored reports are `[]`.
  Resume → Leave table then opens the report for the same session id (the rest of the existing test,
  unchanged).
- Verification: acceptance `e2e/session-end-retry.spec.ts::Leave table after a failed end of the same resumed session shows its report`

### SPEC-05: endLeftSession maps every end result to one outcome and never rejects
- Verifies: AC#1, AC#2
- Behaviour: Given a fake ender. When `endLeftSession(ender, ID, T)` runs, Then:
  - `endSession` → report R gives `{kind:'report', report: R}`;
  - `endSession` → `null` gives `{kind:'home'}`;
  - `endSession` rejecting `DOMException('x','UnknownError')` gives `{kind:'failed'}`, with one
    `console.error('Session could not be ended', error)`;
  - `ConstraintError` then `getReport` → R gives `report`;
  - `ConstraintError` then `getReport` → `null` gives `failed`;
  - `ConstraintError` then `getReport` rejecting gives `failed`;
  - `endSession` is called exactly once per call, with `(ID, T)`.
- Verification: unit `tests/ui/end-left-session.test.ts::endLeftSession maps every end result to one outcome`

### SPEC-06: The failure screen's markup
- Verifies: AC#1
- Behaviour: Given `renderToString(<EndFailedScreen retrying={false} … />)`, Then it equals the §5 markup.
  With `retrying={true}`, Retry carries `disabled=""`. `END_FAILED_HEADING` = `Session report not saved` and
  `END_FAILED_MESSAGE` = `The session report could not be saved. Retry the save, or go back to Home.` (Q-1, approved).
- Verification: acceptance `tests/ui/end-failed-screen.acceptance.test.tsx::the failure screen shows the heading, message, Retry and Back to Home`

### SPEC-07: Two Retry activations in one task start one attempt
- Verifies: AC#2
- Behaviour: Given the failure screen (`failSessionEnds(1)`). When `page.evaluate` calls `click()` twice on the
  Retry button in one task, Then the report opens, `endAttempts` = 2 (not 3), and no console error contains
  `ConstraintError`.
- Verification: acceptance `e2e/session-end-failed.spec.ts::two Retry activations in one task start one end attempt`

### SPEC-08: playingMs comes before style in a report with stored hands
- Verifies: AC#3
- Behaviour: Given `sessionReport(record(300 hands, playingMs 5_400_000), ENDED, [HAND])`, where HAND is a
  6-seat `ReportHand` with the user on seat 1 and no `decisions` (A-6). When `Object.keys` is taken, Then:
  - `style` is present;
  - `keys.indexOf('playingMs')` ≥ 0;
  - `keys.indexOf('playingMs') < keys.indexOf('style')`;
  - `keys.slice(-2)` equals `['playingMs', 'style']`.
  The existing `.at(-1)` check on the no-hand report stays.
- Verification: unit `tests/table/session-report-time.test.ts::timeTiles omits the row without playingMs and the pace below 10 hands or at 0 ms`

### SPEC-09: The key-order test fails when the order is swapped
- Verifies: AC#3
- Behaviour: Given `src/table/session-report.ts` changed so that `playingMs` is no longer spread at :218 and is
  added after `style` instead (`{ ...report, style, ...(playingMs) }` at :224). When
  `npx vitest run tests/table/session-report-time.test.ts` runs, Then it fails on the SPEC-08 assertion. With
  the change reverted, it passes.
- Verification: manual mutation check by the Judge: apply the swap, run `npx vitest run tests/table/session-report-time.test.ts` (expect exit ≠ 0), then `git checkout src/table/session-report.ts` and rerun (expect exit 0)

## 7. Edge cases
- Retry fails again → SPEC-03.
- Double activation → SPEC-07, A-4.
- Unreported commit, then Retry → `ConstraintError` → `getReport` → report (SPEC-05 `ConstraintError` cases).
  Ended once.
- Another tab ended it first → same fallback (SPEC-05).
- 0 completed hands → `home` outcome, unchanged (SPEC-05). There is no report to save, so no message.
- See results / sit-and-go timed end → the same `App.leave` path (`Table.tsx:829, 876`). Covered by the same
  code. No separate e2e (sit-and-go set-up is slow, and the path is identical from `leave` on).
- StrictMode double effect → the `endingScreen` ref guard is kept. The failure state is separate (D-4).
- Browser Back on the failure screen → none: no history entry is pushed for `ending` (`closeTable` already
  stepped back). N/A.
- Leaving mid-hand with a failed end → same `ending` path. Covered by SPEC-01's code.

## 8. Security considerations
N/A for trust boundaries: no new input; the test-only fault script lives in `e2e/`, never imported by `src/`. No
new dependencies, secrets or randomness. Logged errors are storage errors with no user data beyond the
session id (unchanged).

## 9. Non-functional
- No timers. Retry starts exactly one IndexedDB transaction (counted by SPEC-02/03/07).
- Accessibility: zero serious/critical axe violations on the failure screen (SPEC-01). Focus rules in A-3.

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run build && npx playwright test e2e/session-end-failed.spec.ts e2e/session-end-retry.spec.ts`
- New tests (path → SPEC ids):
  - `e2e/session-end-failed.spec.ts` → SPEC-01, SPEC-02, SPEC-03, SPEC-07
  - `e2e/session-end-retry.spec.ts` (edited) → SPEC-04
  - `tests/ui/end-left-session.test.ts` → SPEC-05
  - `tests/ui/end-failed-screen.acceptance.test.tsx` → SPEC-06
  - `tests/table/session-report-time.test.ts` (edited) → SPEC-08; SPEC-09 is a mutation check on it
- Judge end-to-end scenario: run the new e2e file in Chromium and WebKit. Then, by hand in `npm run preview`
  with DevTools, block IndexedDB writes to `reports` (or paste A-5's script before load). Play 2 hands, then
  Leave table: you should see "Session report not saved", Retry and Back to Home. Remove the block, click
  Retry, and the Session Report for 2 hands should open. Back to Home should show no Resume.

## 11. Open questions
None. Resolved in `doit/TASK-13.15/qa.md`:
- Q-1 copy: heading "Session report not saved", message "The session report could not be saved. Retry the save, or go back to Home.", buttons "Retry" and "Back to Home". Approved by user (Q-1; auto-accepted 2026-12-02).
- Q-2 presentation: a full screen on the existing `ending` route, with no `<dialog>` (D-1). Approved by user (Q-2; auto-accepted 2026-12-02).
- Q-3 second action: Back to Home; the session stays paused and resumable. Approved by user (Q-3; auto-accepted 2026-12-02).
- Q-4 `e2e/session-end-retry.spec.ts`: add one Back to Home click on the failure screen and keep the rest; it becomes SPEC-04's acceptance test. Approved by user (Q-4; auto-accepted 2026-12-02).

## 12. Clarifications log
See `doit/TASK-13.15/qa.md`.
