# Spec: TASK-13.14 — Harden the save-failed dialog's Retry: one write at a time, keep focus after a failed retry

Status: READY (no questions; 2026-12-02)
Task: TASK-13.14 · Parent/epic: TASK-13 · Requirements: REQ-053 (REQ-053.2, follow-up) · Dream: limit-holdem-trainer

## 1. Summary
TASK-13.3's save-failed dialog has two small flaws found by its judge (`doit/TASK-13.3/judge/round-1.json`,
J-1-01 and J-1-02). First, `retrySave` checks the render-time `handSave` value, so two Retry activations in one
task both start a write. The second write rejects with `ConstraintError` and the dialog can't be closed, although
the hand is stored. Second, in WebKit, after a mouse-clicked Retry fails, focus lands on the `<dialog>` rather
than on Retry. After this task, Retry starts at most one write at a time. A retry that finds the hand already
stored counts as saved. Focus returns to Retry whenever a retry fails.

## 2. Scope
- In scope:
  - `useTableSession.retrySave`: a synchronous in-flight guard (a ref, not a timer) so a second call while a
    retry's write runs does nothing.
  - `useTableSession.writeHand`: on a retry only, a `ConstraintError` from `HandStore.add` counts as a saved
    write.
  - `SaveFailedDialog`: focuses Retry when `retrying` goes from `true` to `false`.
  - Test-only additions to `e2e/support/write-faults.ts`: a hand-write counter and an "unreported write" fault.
    A new acceptance e2e file.
  - Docs: `docs/storage/hand-records.md` "Write failure" and "Immutability".
- Not doing:
  - No change to the first (non-retry) write. A `ConstraintError` there still shows the dialog (A-1).
  - No change to `HandStore.add`, the transaction or `completed()` (`src/storage/hand-store.ts:180-187, 486-507`).
  - No new timers, no automatic retry, no change to the dialog's copy, markup, CSS or open-time focus.
  - No edits to any locked test (§5 sweep: none breaks).
  - No speed checks.
- Scope budget: files=5, lines=230

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | Only a retried write treats `ConstraintError` as saved. The first attempt keeps today's handling. | yes | AC#2 names a retry. A first-attempt duplicate can't happen (new session id per mount, rising hand numbers; `docs/storage/hand-records.md:130-132`), so it would be a bug worth showing. | Treat it as saved on every attempt |
| A-2 | A retry that ends in `ConstraintError` logs nothing. It is a success, so `console.error('Hand record could not be saved', …)` is not written. | yes | TASK-13.3 A-5 logs failed attempts only. No test reads the log on this path. | Log a `console.warn` |
| A-3 | The new tests live in a new file, `e2e/save-failed-retry.spec.ts`. It copies the small `startGame`/`failHand` helpers from `e2e/save-failed.spec.ts` instead of moving them. | yes | `e2e/save-failed.spec.ts` is locked (TASK-13.3). Moving the helpers would need an unlock. | Unlock and extend the locked file |
| A-4 | The AC#2 test reproduces "already stored" with a test-only fault. The transaction commits, but the app is told it failed, so the dialog shows and the hand and session are really stored. | yes | This is the only real path to the state once AC#1 is fixed. It uses the init-script pattern from TASK-13.3 A-2. | Write a record from the test (it would need the app's record builder) |

## 3. Current system
- `src/ui/table/useTableSession.ts`
  - :270 — `const [handSave, setHandSave] = useState<HandSave>('saved')`.
  - :273-298 — `writeHand(hand)`: `gradedDecisions` → `gradedCallback` → `handWrite` → after `started.current`,
    `hand.store.add(record, session)`. On settle it calls `setHandSave('saved')`, or logs and calls
    `setHandSave('failed')` unless leaving. It `track`s the attempt and returns it.
  - :350 — the first attempt: `write.current = writeHand(lastHand.current)`.
  - :366-367 — no deal or timed end unless `handSave === 'saved'`. Deal timers then wait for `write.current` to
    resolve (TASK-13.3 D-1).
  - :467-475 — `retrySave` guards on the closure's `handSave` (J-1-01's cause), then sets `'retrying'`, reruns
    failed grades (`retryFailedGrades`) and `write.current = writeHand(hand)`.
- `src/storage/hand-store.ts`
  - :486-507 — `add` writes `hands` (`add`), then the `meta` summary, and puts `sessions`, all in one readwrite
    transaction.
  - :180-187 — `completed()` rejects with `request.error ?? transaction.error`. A duplicate
    `(sessionId, handNumber)` (`src/storage/migrations.ts:182` keyPath) rejects with the `hands` request's
    `ConstraintError` and changes nothing.
  - Because the record and session share one transaction, a stored hand means its session state was stored with
    it. So treating the retry's `ConstraintError` as saved is safe (`docs/storage/hand-records.md:129-131`).
- `src/ui/table/SaveFailedDialog.tsx` — `showModal()` in `useLayoutEffect` (open-time focus goes to Retry, the
  first button). Retry is `disabled={retrying}`. Disabling a focused button in WebKit, after a mouse click
  (WebKit doesn't focus buttons on click), leaves focus on the dialog (J-1-02).
- `src/ui/table/Table.tsx:964` — passes `{ retrying: handSave === 'retrying', onRetry: retrySave }` or null.
- `e2e/support/write-faults.ts` — the init script `installWriteFaults` patches `IDBObjectStore.prototype.add/put`
  for hand-write transactions (readwrite, scope holds `hands` and `meta`). It provides `armWriteFault` and
  `writeFaultsFired`.
- The `ConstraintError` test idiom: `error instanceof DOMException && error.name === 'ConstraintError'`
  (`src/ui/App.tsx:318`, `src/storage/hand-store.ts:586`).
- Tests: Vitest (`npm test`). Playwright runs Chromium and WebKit (`playwright.config.ts:16-18`) against
  `npm run preview`.
- Existing code to reuse (path → what to reuse instead of writing new):
  - `e2e/save-failed.spec.ts:24-79` → copy `WORDS`, `fakeSlice`, `dialog`/`retry` locators, `handNumbers`,
    `handsPlayed`, `startGame`, `failHand`, `expectDialogShown` (A-3)
  - `e2e/support/hand-records.ts` → `advanceToHand`, `playToResult`, `header`, `storedRecords`, `storedSessions`
  - `e2e/support/paused-clock.ts` → `installPausedClock`, `slices`
  - `e2e/support/table-harness-bundle.ts` → `stubReplayWords`
  - `e2e/support/write-faults.ts` → `installWriteFaults`, `armWriteFault`, `writeFaultsFired`, the `take` scope test

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | A `retryInFlight` ref is set synchronously at the top of `retrySave` and cleared in `writeHand`'s settle handlers, before `setHandSave`. | Debounce or timer; disable the button only | Synchronous, so a second call in the same task is a no-op. No timer (standing rule). The judge's suggested fix. | no | n/a |
| D-2 | `ConstraintError` is mapped to success on the `hand.store.add(...)` call only, and only when `writeHand` is called with `retry = true`. | Map any rejection of the whole chain | A grade failure or a start-record failure can't be mistaken for "already stored". | no | n/a |
| D-3 | Focus is restored in `SaveFailedDialog` with a `useEffect` on `retrying` that remembers the previous value in a ref. When it goes `true → false`, it calls `retryButton.current?.focus()`. | Focus in Table; `autoFocus` | The dialog owns its buttons. `autoFocus` only applies on mount. | no | n/a |

## 5. Design

### Files to create / modify
- `src/ui/table/useTableSession.ts` — `retryInFlight` guard; `writeHand(hand, retry)` maps a retry's `ConstraintError` to saved
- `src/ui/table/SaveFailedDialog.tsx` — Retry button ref; refocus Retry after a failed retry
- `e2e/support/write-faults.ts` — `handWritesStarted(page)` counter and `armUnreportedWrite(page)` fault
- `e2e/save-failed-retry.spec.ts` — new acceptance e2e (SPEC-01, SPEC-02, SPEC-03)
- `docs/storage/hand-records.md` — "Write failure" and "Immutability" updates (SPEC-05)

### Components, interfaces and data
- `useTableSession.ts`:
  ```ts
  const retryInFlight = useRef(false);
  const writeHand = useCallback((hand: HandToWrite, retry = false): Promise<void> => { … }, [sessionId, startedAt]);
  ```
  - Inside `writeHand`, the store call becomes
    `hand.store.add(record, session).catch((error: unknown) => { if (retry && isConstraintError(error)) return; throw error; })`,
    where `isConstraintError(e)` = `e instanceof DOMException && e.name === 'ConstraintError'` (local helper).
  - The settle handlers become: on resolve `retryInFlight.current = false; setHandSave('saved')`. On reject
    `retryInFlight.current = false;`, then the existing log and `setHandSave('failed')` unless leaving.
  - `retrySave`:
    ```ts
    const hand = lastHand.current;
    if (retryInFlight.current || handSave !== 'failed' || leavingRef.current || hand === null) return;
    retryInFlight.current = true;
    setHandSave('retrying');
    grades.current = retryFailedGrades(…);   // unchanged
    write.current = writeHand(hand, true);
    ```
  - The public return type is unchanged (`handSave`, `retrySave`).
- `SaveFailedDialog.tsx`:
  - `const retryButton = useRef<HTMLButtonElement>(null); const wasRetrying = useRef(retrying);`
  - `useEffect(() => { if (wasRetrying.current && !retrying) retryButton.current?.focus(); wasRetrying.current = retrying; }, [retrying]);`
  - `<button ref={retryButton} type="button" className="save-failed-retry" …>`. Markup dry-run: `ref` isn't
    rendered by `renderToString`, so the locked markup strings
    (`tests/ui/save-failed-dialog.acceptance.test.tsx:42-48`,
    `<button type="button" class="save-failed-retry">Retry</button>` and the `disabled=""` form) are unchanged.
- `e2e/support/write-faults.ts` (nothing is imported from `src/`):
  - The window gains `__tlhHandWritesStarted?: number` (set to 0 by `installWriteFaults`) and
    `__tlhUnreportedWrites?: number`.
  - A helper `handWrite(store)` = `store.transaction.mode === 'readwrite' && scope contains 'hands' and 'meta'`
    (the existing scope test in `take`, factored out).
  - In the patched `add`, when `this.name === 'hands' && handWrite(this)`:
    1. `__tlhHandWritesStarted += 1` (before any fault, so a faulted attempt counts too).
    2. If `__tlhUnreportedWrites > 0`: decrement it, `__tlhWriteFaultsFired += 1`, call the real `add`, then
       override the transaction's own `oncomplete` property. Its setter stores, through
       `IDBTransaction.prototype`'s `oncomplete` setter, a handler that calls `transaction.onerror` with a new
       `Event('error')` instead of the given handler. Its getter delegates to the prototype. Return the real
       request. The transaction commits for real, but `completed()` rejects (with `null`).
    3. Otherwise, the existing `take`/quota-fault path, unchanged.
  - Exports `armUnreportedWrite(page: Page, count = 1): Promise<void>` and
    `handWritesStarted(page: Page): Promise<number>`.
  - `WriteFaultStore`, `armWriteFault` and `writeFaultsFired` keep their signatures and behaviour.

### Rules and algorithms
- One write at a time: from the moment `retrySave` passes its guard until that write settles, every further
  `retrySave` call returns at once. Example: two `click()` calls in one task → `handWritesStarted` rises by 1.
- Already stored on retry: a retried `add` that rejects with `ConstraintError` resolves the attempt. So
  `handSave` = `'saved'`, the dialog closes, `write.current` resolves and the normal next-hand rule applies
  (auto-deal 1500 ms, TASK-13.3 D-1).
- Focus: dialog open → Retry (unchanged). Retry clicked → `retrying` true (disabled). The write fails →
  `retrying` false → Retry is focused. The write succeeds → the dialog unmounts (no focus work).

### Error handling and configuration
- Errors other than a retry's `ConstraintError` behave as today: logged, and the dialog stays.
- No new configuration and no new user-visible text.

### Locked-test sweep (registry: `doit/*/state.json` `locked_tests`)
None breaks, so no unlock is needed:
- `e2e/save-failed.spec.ts` (TASK-13.3): single clicks only. The faults are `QuotaExceededError`/abort, never
  `ConstraintError`. The open-time focus assertion (:90) is unchanged. The refocus only adds focus where
  Chromium already had it.
- `tests/ui/save-failed-dialog.acceptance.test.tsx` (TASK-13.3): markup unchanged (dry-run above).
- `e2e/play-money.spec.ts` (TASK-11.1, 12.1, 10.2, 2.15, 12.3): one fault, then one Retry that succeeds.
  Unaffected.
- `e2e/grade-failure.spec.ts` (TASK-9.10), `e2e/hand-records.spec.ts` (TASK-3.9, 1.55): Leave path only.
  Unaffected.
- `tests/ui/screen-list.acceptance.test.ts`, `tests/ui/english-copy.acceptance.test.tsx`,
  `tests/ui/bust-*.acceptance.test.tsx`, `tests/ui/dialog-detector.acceptance.test.ts`: no new dialog or copy.
- `tests/storage/hand-records.acceptance.test.ts` (TASK-3.9): `HandStore` unchanged.
- `e2e/hand-records-kill.spec.ts`, `e2e/bust-continue.spec.ts`, `e2e/settings-save-failed.spec.ts`: they don't
  use `write-faults.ts` or Retry.

## 6. Behaviour specification

### SPEC-01: Two Retry activations in one task start exactly one write
- Verifies: AC#1
- Behaviour: Given the app with `installWriteFaults` and a paused clock, a new default game, and hand 2's write
  failed by `armWriteFault(page, 'hands', 1)` (now used up), so the dialog shows. Let `n0` =
  `handWritesStarted(page)`. When Retry is activated twice in one task
  (`retry.evaluate((b) => { b.click(); b.click(); })`), Then:
  - the dialog is hidden;
  - the stored hand numbers poll to `[1, 2]` and the stored session's `handsPlayed` = 2;
  - the header reaches `Hand #3` within (1500 + 1000) ms of fake time;
  - after that, `handWritesStarted(page) - n0` = 1, the dialog is still hidden, and no `pageerror` fired.
- Verification: acceptance `e2e/save-failed-retry.spec.ts::two Retry activations in one task start one write, close the dialog and deal on`

### SPEC-02: A retry that finds the hand already stored closes the dialog
- Verifies: AC#2
- Behaviour: Given the same setup, but with `armUnreportedWrite(page)` armed during hand 2 instead of a quota
  fault. When hand 2's result shows and 3000 ms pass, Then the dialog shows, and the stored hand numbers are
  `[1, 2]` with `handsPlayed` = 2 (the write really committed). When the user clicks Retry, Then:
  - the dialog is hidden;
  - the stored hand numbers stay `[1, 2]` and `handsPlayed` = 2;
  - the header reaches `Hand #3` within (1500 + 1000) ms of fake time;
  - `writeFaultsFired(page)` = 1 and no `pageerror` fired.
- Verification: acceptance `e2e/save-failed-retry.spec.ts::a retry that finds the hand already stored closes the dialog and deals on`

### SPEC-03: Focus returns to Retry after a mouse-clicked Retry fails
- Verifies: AC#3
- Behaviour: Given hand 2's write failed with `armWriteFault(page, 'hands', 2)`, so the dialog shows. When the
  user clicks Retry with the mouse (`retry(page).click()`), `writeFaultsFired` polls to 2 and 3000 ms pass,
  Then Retry is enabled and `toBeFocused()`, in both the chromium and webkit projects. The dialog is visible and
  the header reads `Hand #2`.
- Verification: acceptance `e2e/save-failed-retry.spec.ts::after a mouse-clicked Retry fails, focus is back on Retry`

### SPEC-04: Project checks
- Verifies: AC#1, AC#2, AC#3
- Behaviour: Given the finished build, When the project checks run, Then lint, typecheck, Vitest with coverage
  and the e2e suite (Chromium and WebKit) pass with zero errors. All locked tests are untouched (§5 sweep).
- Verification: command `npm run lint && npm run typecheck && npm test && npm run e2e`

### SPEC-05: Documentation
- Verifies: AC#1, AC#2
- Behaviour: Given the finished build, When `docs/storage/hand-records.md` is read, Then:
  - "Write failure" says that Retry starts one write at a time (a second activation while it runs does
    nothing), that a retry rejected with `ConstraintError` means the hand and session are already stored and
    counts as saved, and that focus returns to Retry after a failed retry;
  - "Immutability" still says `add` never overwrites, and notes this retry case.
- Verification: manual `docs/storage/hand-records.md` sections "Write failure" and "Immutability"

## 7. Edge cases
- Double activation: SPEC-01. Keyboard Enter held down: same guard.
- Already stored: SPEC-02. A first-attempt `ConstraintError`: still shows the dialog (A-1). It can't occur today.
- Retry fails again: the guard is cleared and focus returns (SPEC-03). A further Retry works (existing
  `e2e/save-failed.spec.ts` "Retry while storage still fails").
- Leave table during a retry: unchanged. `leavingRef` stops the dialog, and the guard is cleared on settle.
- Unmount during a retry (Back, Home): the settle handler sets a ref and calls a no-op `setState`. No change from
  today.
- Grade failure on retry: not a `ConstraintError`, so the dialog stays as today (D-2).

## 8. Security considerations
- Trust boundaries: none new. No new dependencies, no randomness, no new logging. Test-only hooks stay in
  `e2e/support` and are never imported from `src/`.

## 9. Non-functional
- Accessibility: focus stays on a real control after a failed retry in both engines (SPEC-03).
- No speed or scale checks are added.

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run build && npm run preview` (then New game → Start game. Fail a write via DevTools to see
  the dialog.)
- New tests: `e2e/save-failed-retry.spec.ts` → SPEC-01, SPEC-02, SPEC-03 (run with
  `npx playwright test e2e/save-failed-retry.spec.ts e2e/save-failed.spec.ts`).
- Judge end to end: in WebKit and Chromium, arm two quota faults, click Retry with the mouse, and check that
  focus is on Retry. Then double-click-in-one-task Retry, and check one write, the dialog closed and hand 3
  dealt.

## 11. Open questions
- (none)

## 12. Clarifications log
See `doit/TASK-13.14/qa.md`.
