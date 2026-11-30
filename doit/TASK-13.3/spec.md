# Spec: TASK-13.3 — Stop dealing when the last hand could not be saved

Status: READY (approved 2026-11-30)
Task: TASK-13.3 · Parent/epic: TASK-13 · Requirements: REQ-053 (REQ-053.2) · Dream: limit-holdem-trainer

## 1. Summary
Today a failed hand write (the hand record and the session state, written in one IndexedDB transaction) is only
logged (`console.error('Hand record could not be saved')`, `src/ui/table/useTableSession.ts:281-283`) and the
table silently stops dealing (`useTableSession.ts:313-319`, `docs/storage/hand-records.md:132-138`). After this
task the table shows a modal message that the last hand could not be saved, with Retry and Leave table. Retry
repeats the write, asking again for any decision grade that failed. On success the next hand is dealt as usual.
On failure the message stays. Leave table runs the normal Leave table flow.

## 2. Scope
- In scope:
  - A save state in `useTableSession` (`handSave`: `'saved' | 'failed' | 'retrying'`) and `retrySave()`. The
    retry repeats the failed write with the same inputs and asks again only for the grades that failed.
  - A `SaveFailedDialog` component, rendered by `TableView` while a save has failed. It takes precedence over the
    bust dialog.
  - The sit-and-go final hand: the timed end waits for a successful save (Q-3, recommended option).
  - Test-only IndexedDB write-fault injection for Playwright (no hook in `src/`). New e2e and Vitest tests. Edits
    to the locked tests listed in §5.
  - Docs: `docs/storage/hand-records.md` "Write failure" and `docs/storage/sessions.md` per-hand write.
- Not doing:
  - A failed write while leaving mid-hand (the user already confirmed Leave): unchanged, the session ends as
    today (Q-3).
  - A failed report write on Leave table (`endSession`, `src/ui/App.tsx:274-285`; the story's Notes): unchanged,
    it still logs and goes Home. A follow-up is recommended (Q-3).
  - The start-record write (`useTableSession.ts:205-213`): unchanged. It logs and does not stop dealing, because
    every hand write puts the full session record.
  - No change to `HandStore.add`, its transaction or the trend summary (TASK-11.12 D-3 stays as is).
  - REQ-053.1 (100,000 records) and REQ-053.3 (persistent-storage warning).
  - No automatic retry and no change to the error text logged.
- Scope budget: files=17, lines=780

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | The AC#1 e2e fails hand 9's write, as the AC says. The other e2e tests fail hand 2's write, so hand 1 is stored before it. | yes | "Hand 9" is illustrative. Hand 2 keeps each test short and still shows that earlier stored hands are untouched. | Hand 9 in every test (about 9× the play time per test) |
| A-2 | Fault injection is a Playwright init script that patches `IDBObjectStore.prototype.add`/`put` for the hand-write transaction only (scope contains both `hands` and `meta`, `hand-store.ts:439-444`). A `hands` fault throws `DOMException('Injected quota failure', 'QuotaExceededError')` from `add`. Nothing is queued yet, so nothing commits. A `sessions` fault calls the real `put` and then `transaction.abort()`, which rolls the whole transaction back. | yes | Same approach as `e2e/support/hold-writes.ts` and `e2e/support/fault-injection.ts` (TASK-13.1 D-3). Runs in the real app, so AC#5's Leave flow and report are real. Browsers report quota failures as transaction failures, and the app treats every rejection the same (`completed`, `hand-store.ts:152-160`). | A failing `HandStore` in `records-harness.tsx`: it has no App, so no Leave-table flow |
| A-3 | Retry asks again only for the grades that rejected. Resolved grades are reused (`retryFailedGrades`). | yes | Fewer worker calls. Grading is deterministic, so the stored entries are identical either way. | Ask again for every grade of the hand |
| A-4 | The retried write stores exactly what the first attempt would have: the same `completedAt`, the same observed counts and the same table. `onHandComplete` is not called again. `onHandGraded` is called on each attempt whose grades resolve, which is idempotent (`reviewGraded` sets the same entries). | yes | The record describes the hand as it ended. Counting observed counts again would double them (TASK-8.6). | `completedAt` = retry time |
| A-5 | Every failed attempt, including retries, logs `console.error('Hand record could not be saved', error)` as today. | yes | Existing tests key on this text (`e2e/grade-failure.spec.ts:12`, `e2e/hand-records.spec.ts:302`). | Log only the first failure |
| A-6 | The `handSave` state is reset by a successful retry only. A remount (resume) starts at `'saved'`. | yes | A resumed session is stored ready for its next hand (`useTableSession.ts:202-204`). | — |

## 3. Current system
- `src/ui/table/useTableSession.ts`
  - :261-287 — at a done hand, `write.current` = `gradedDecisions(...)` → `gradedCallback` → `handWrite(...)` →
    `store.add(record, session)` (after the start record). The rejection is caught, logged and `track`ed.
  - :310-326 — the auto-deal timer deals only if `write.current` resolves.
  - :300-309 — the sit-and-go end calls `onLeft` on settle (`then(notify, notify)`).
  - :294-299 — leaving: `onLeft` on settle.
  - :351-373 — `dealNext`/`rebuy` do nothing after a failed write.
  - :105-116 — `track`/`tableWritesSettled`, which App awaits before `endSession` (`src/ui/App.tsx:271-286`).
- `src/storage/hand-store.ts:438-459` — `add` writes `hands`, then the `meta` summary on success (contained,
  :265-271, TASK-11.12 D-3), then puts `sessions`, all in one readwrite transaction. `completed()` (:152-160)
  rejects with the request error or the transaction error. So AC#1 and AC#2 both arrive as one rejected `add`,
  and a failure in either store leaves nothing committed.
- `src/table/decision-grades.ts` — `requestNewGrades` marks each request handled (TASK-9.10 D-1).
  `gradedDecisions` rejects with the first failed grade.
- `src/ui/table/Table.tsx`
  - :591-596 — `BustDialog`/`LeaveDialog` render.
  - :549-562 — Deal next hand.
  - :672 — `holdNextHand: holdNextHand || review !== null`.
  - :740-744 — `onLeaveClick`: at a done hand it calls `onLeave(sessionId)` at once.
  - `App.leave` (`App.tsx:333-337`) → ending screen → `endSession` → report, or Home if no hand is stored.
- `src/table/review.ts:47-59` — a lone preflop fold opens no review, so a fold-only hand auto-deals after
  `NEXT_HAND_DELAY_MS` = 1500 (`src/table/session.ts:659-667`).
- `src/ui/table/BustDialog.tsx` — the modal pattern: `showModal()` in `useLayoutEffect`, `onCancel`
  preventDefault, Escape keydown prevented. Styles: `src/ui/styles.css:1690-1728`.
- Settings save-failed pattern (TASK-12.11): a `role="alert"` paragraph, `src/ui/settings/SettingsScreen.tsx:53-56`.
  It is not reused: here the user must choose an action (Q-2).
- Screen-list rule (TASK-2.15): every component containing `<dialog` must be listed in
  `e2e/support/screen-list.ts`. The locked `tests/ui/screen-list.acceptance.test.ts` pins the dialog list, and
  the locked `e2e/play-money.spec.ts:167-168` must visit every entry.
- Playwright's role matching ignores modal inertness. It checks only the `inert` attribute
  (`node_modules/playwright-core/lib/coreBundle.js`, `isElementInert`). So with the dialog open,
  `getByRole('button', { name: 'Leave table' })` matches both the header button and the dialog button, and
  strict mode fails. Two locked tests do this after a failed write: `e2e/hand-records.spec.ts:305` and
  `e2e/grade-failure.spec.ts:83`.
- Saved-state helpers: `e2e/support/hand-records.ts` (`storedRecords`, `storedSessions`, `storedReports`,
  `playToResult`, `advanceToHand`, `headerHand`) and `e2e/support/paused-clock.ts` (`installPausedClock`,
  `runUntil`, `runUntilMyTurn`, `axeWithPausedClock`). The stored session's `handsPlayed`
  (`docs/storage/sessions.md`) shows how many hands the stored session state covers.
- Wide-font stand-in: `FONTS` in `e2e/default-speed.spec.ts:15-19` (copied from `e2e/hint-labels.spec.ts`).
- Tests: Vitest (`npm test`, coverage) with node or `// @vitest-environment happy-dom`. Markup tests use
  `renderToString` (`tests/ui/bust-continue.acceptance.test.tsx`). Playwright runs Chromium and WebKit against
  `npm run preview` on :4173.
- Existing code to reuse (path → what to reuse instead of writing new):
  - `src/ui/table/BustDialog.tsx` → the modal markup, Escape handling and CSS class pattern
  - `src/table/decision-grades.ts` → the tracker shape and the handled-rejection idiom for `retryFailedGrades`
  - `e2e/support/hold-writes.ts` → the init-script prototype-patch pattern for `write-faults.ts`
  - `e2e/support/fault-injection.ts` → `installFaults`, `armFault('reject-grade')`, `gradeFaulted` for AC#7
  - `e2e/support/hand-records.ts`, `e2e/support/paused-clock.ts`, `e2e/support/table-harness-bundle.ts`
    (`stubReplayWords`) → driving and reading the app

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | The save state lives in `useTableSession`. TableView renders from a `saveFailed` prop. Timers (auto-deal, sit-and-go end) are armed only while `handSave === 'saved'`. A successful retry sets `'saved'`, the effect re-runs, and the normal next-hand rule applies from that moment. | A separate store wrapper with its own retry queue | The hook already owns `write.current`, the timers and `tableWritesSettled` | no | n/a |
| D-2 | The message is a modal `<dialog>` (`SaveFailedDialog`), following `BustDialog` | A `role="alert"` banner with buttons (no locked screen-list or play-money edits) | The story says "dialog". Modal stops every other table control. | yes | user (Q-2, autopilot recommended, 2026-11-30) |
| D-3 | Locked-test edits, listed in §5 | New tests instead (the old assertions would then fail in strict mode) | Direct result of D-2 | yes (locked edit) | user (Q-5, autopilot recommended, 2026-11-30; unlocks run by the orchestrator) |

## 5. Design

### Files to create / modify
- `src/ui/table/useTableSession.ts` — `handSave` state, `retrySave()`, failure detection, timers gated on `'saved'`, sit-and-go end on success only
- `src/table/decision-grades.ts` — `retryFailedGrades(grades, table, request)`
- `src/ui/table/SaveFailedDialog.tsx` — new modal dialog; exports `SAVE_FAILED_HEADING`, `SAVE_FAILED_MESSAGE`
- `src/ui/table/Table.tsx` — `saveFailed` prop on `TableView`; renders the dialog; bust dialog suppressed while a save failed; wires `handSave`/`retrySave`
- `src/ui/styles.css` — add `.save-failed-dialog` / `.save-failed-actions` to the shared dialog selectors
- `tests/table/decision-grades-retry.test.ts` — new unit tests (SPEC-09)
- `tests/ui/save-failed-dialog.acceptance.test.tsx` — new markup tests (SPEC-08)
- `tests/ui/screen-list.acceptance.test.ts` — LOCKED edit: dialogs list adds `'SaveFailedDialog'`
- `e2e/support/write-faults.ts` — new init script `installWriteFaults`, `armWriteFault`, `writeFaultsFired`
- `e2e/support/fault-injection.ts` — count grade requests (`__tlhGradeRequests`, `gradeRequests(page)`)
- `e2e/support/screen-list.ts` — add `{ id: 'save-failed-dialog', kind: 'dialog', component: 'SaveFailedDialog' }`
- `e2e/save-failed.spec.ts` — new acceptance e2e (SPEC-01 to SPEC-07, SPEC-10)
- `e2e/play-money.spec.ts` — LOCKED edit: visit the save-failed dialog on hand 13
- `e2e/grade-failure.spec.ts` — LOCKED edit: unambiguous Leave table locator
- `e2e/hand-records.spec.ts` — LOCKED edit: unambiguous Leave table locator
- `docs/storage/hand-records.md` — rewrite "Write failure"
- `docs/storage/sessions.md` — the per-hand write paragraph (:85) points to the dialog

### Components, interfaces and data
- `decision-grades.ts`:
  ```ts
  /** The tracker with each pending grade replaced by `p.catch(() => request(table.userDecisions[i]))`, so only
   *  the grades that rejected are requested again, when awaited. Each new promise is marked handled. */
  export function retryFailedGrades(grades: DecisionGrades, table: TableState,
    request: (decision: UserDecision) => Promise<HandRecordDecision>): DecisionGrades
  ```
  The handNumber is unchanged. Requests start when a pending grade has settled as rejected, not when the tracker
  is built. A grade that rejects again can be retried again by a further call.
- `useTableSession` returns, in addition:
  ```ts
  /** 'saved' normally; 'failed' once the done hand's write rejected; 'retrying' while retrySave's write runs. */
  handSave: 'saved' | 'failed' | 'retrying';
  /** Repeats the failed write (A-4) after asking again for failed grades (A-3); a no-op unless 'failed' and not leaving. */
  retrySave: () => void;
  ```
  - The done-hand branch saves its inputs (`table`, `done`, `completedAt`, `counts`, `store`) in a ref, and one
    function `writeHand()` builds the chain used by both the first attempt and every retry.
  - On rejection, if the hook is not leaving, `handSave` becomes `'failed'` (and the error is logged, A-5).
  - `retrySave` sets `'retrying'`, then sets `grades.current = retryFailedGrades(...)`,
    `write.current = writeHand()`, and `track(write.current)`. On resolve it sets `'saved'`, on reject
    `'failed'`.
- `TableView` gets `saveFailed?: { readonly retrying: boolean; readonly onRetry: () => void } | null` (default
  null).
  - When `!leaving && saveFailed !== null`, it renders
    `<SaveFailedDialog retrying onRetry onLeave={onLeave} />`.
  - The bust dialog condition gains `&& saveFailed === null`.
  - `Table` passes `handSave === 'saved' ? null : { retrying: handSave === 'retrying', onRetry: retrySave }`.
- `SaveFailedDialog` markup (copy per Q-1: `SAVE_FAILED_HEADING` = "Last hand not saved", `SAVE_FAILED_MESSAGE` = "The last hand could not be saved, so no new hand will be dealt. Retry the save, or leave the table."):
  ```html
  <dialog class="save-failed-dialog" aria-labelledby="save-failed-heading">
    <h2 id="save-failed-heading">{SAVE_FAILED_HEADING}</h2>
    <p>{SAVE_FAILED_MESSAGE}</p>
    <div class="save-failed-actions">
      <button type="button" class="save-failed-retry" [disabled while retrying]>Retry</button>
      <button type="button" class="save-failed-leave">Leave table</button>
    </div>
  </dialog>
  ```
  It is opened with `showModal()` in `useLayoutEffect`. Escape is ignored (as `BustDialog`). Retry gets focus
  on open (Q-2).
- `e2e/support/write-faults.ts` (A-2):
  - `installWriteFaults()` init script, with window state
    `__tlhWriteFault?: { store: 'hands' | 'sessions'; remaining: number }` and `__tlhWriteFaultsFired: number`.
  - `armWriteFault(page, store, count)` and `writeFaultsFired(page)`.
  - Only readwrite transactions whose `objectStoreNames` contain both `hands` and `meta` are eligible. Each fault
    decrements `remaining` and increments the fired count.
  - Nothing is imported from `src/`.

### Rules and algorithms
- Deal rule: the hand after a done hand is dealt only while `handSave === 'saved'`. After a successful retry,
  dealing follows the existing rules from that moment:
  - auto-deal `NEXT_HAND_DELAY_MS` (1500 ms) later, unless held by the review panel;
  - Deal next hand / Continue as before;
  - on a bust, the bust dialog shows.
  Example: hand 2's write fails at t=0, so the dialog shows. Retry is clicked at t=10 000, and the write
  succeeds at t=10 020. Hand 3 is dealt at t=11 520 (timing per Q-2).
- Sit-and-go final hand (Q-3): the end timer (`sitAndGoEndDelay`) is armed only while `'saved'`, and `onLeft`
  fires only after a resolved write. A failed write shows the dialog instead.
- Leaving (`leaving && step === 'done'`): unchanged (`then(notify, notify)`). No dialog while leaving.
- Grades on retry: `[ok, rejected, ok]` → only decision 2 is requested again. A retry where the grade rejects
  again → `'failed'`, dialog again. A further Retry asks for it again.

### Error handling and configuration
- Error text shown to the user: fixed copy only (Q-1). Error objects go to `console.error` as today (A-5).
- Leave table in the dialog calls `TableView.onLeave` (the header's `onLeaveClick`). At a done hand that is
  `onLeave(sessionId)`, then the ending screen, then `endSession` once `tableWritesSettled()` resolves (retries
  are tracked). The report covers the stored hands only (Q-4).

### Locked-test edits (D-3, approved by Q-5)
- `tests/ui/screen-list.acceptance.test.ts:22` — `dialogs: ['BustDialog', 'EndSessionDialog', 'LeaveDialog', 'SaveFailedDialog']`.
- `e2e/play-money.spec.ts`:
  - add `page.addInitScript(installWriteFaults)` next to `stubReplayWords`;
  - after `checkPlayMoney(page, 'table')` on hand 13 (:132), call `armWriteFault(page, 'hands', 1)`;
  - after the hand-13 result, expect `getByRole('dialog', { name: SAVE_FAILED_HEADING })` visible, then
    `checkPlayMoney(page, 'save-failed-dialog')`, then click its Retry;
  - the existing bust-dialog steps then run unchanged.
- `e2e/grade-failure.spec.ts:83` and `e2e/hand-records.spec.ts:305` — replace
  `page.getByRole('button', { name: 'Leave table' })` with
  `page.getByRole('dialog', { name: SAVE_FAILED_HEADING }).getByRole('button', { name: 'Leave table' })`,
  importing `SAVE_FAILED_HEADING` from `../src/ui/table/SaveFailedDialog`. Every other assertion is unchanged.
- Unlock commands (one file per command, already run by the orchestrator after Q-5):
```
python3 /Users/gregwhite/.claude/skills/doit/scripts/doit.py unlock TASK-11.1 tests/ui/screen-list.acceptance.test.ts --reason "TASK-13.3 D-3: SaveFailedDialog joins the dialog list"
python3 /Users/gregwhite/.claude/skills/doit/scripts/doit.py unlock TASK-12.1 tests/ui/screen-list.acceptance.test.ts --reason "TASK-13.3 D-3: SaveFailedDialog joins the dialog list"
python3 /Users/gregwhite/.claude/skills/doit/scripts/doit.py unlock TASK-2.15 tests/ui/screen-list.acceptance.test.ts --reason "TASK-13.3 D-3: SaveFailedDialog joins the dialog list"
python3 /Users/gregwhite/.claude/skills/doit/scripts/doit.py unlock TASK-2.15 e2e/play-money.spec.ts --reason "TASK-13.3 D-3: the play-money walk visits the save-failed dialog"
python3 /Users/gregwhite/.claude/skills/doit/scripts/doit.py unlock TASK-10.2 e2e/play-money.spec.ts --reason "TASK-13.3 D-3: the play-money walk visits the save-failed dialog"
python3 /Users/gregwhite/.claude/skills/doit/scripts/doit.py unlock TASK-11.1 e2e/play-money.spec.ts --reason "TASK-13.3 D-3: the play-money walk visits the save-failed dialog"
python3 /Users/gregwhite/.claude/skills/doit/scripts/doit.py unlock TASK-12.1 e2e/play-money.spec.ts --reason "TASK-13.3 D-3: the play-money walk visits the save-failed dialog"
python3 /Users/gregwhite/.claude/skills/doit/scripts/doit.py unlock TASK-9.10 e2e/grade-failure.spec.ts --reason "TASK-13.3 D-3: Leave table is now also in the save-failed dialog; locate that one"
python3 /Users/gregwhite/.claude/skills/doit/scripts/doit.py unlock TASK-3.9 e2e/hand-records.spec.ts --reason "TASK-13.3 D-3: Leave table is now also in the save-failed dialog; locate that one"
python3 /Users/gregwhite/.claude/skills/doit/scripts/doit.py unlock TASK-1.55 e2e/hand-records.spec.ts --reason "TASK-13.3 D-3: Leave table is now also in the save-failed dialog; locate that one"
```
- Checked and unaffected:
  - `e2e/settings-save-failed.spec.ts` and `e2e/settings-save-held.spec.ts` (Settings only);
  - `e2e/bust-continue.spec.ts`, `e2e/rebuy.spec.ts`, `e2e/next-hand.spec.ts`, `e2e/leave-mid-hand.spec.ts`,
    `e2e/sit-and-go-*.spec.ts` (writes succeed, so the dialog never shows);
  - `tests/ui/bust-*.acceptance.test.tsx` and `tests/ui/english-copy.acceptance.test.tsx` (`saveFailed`
    defaults to null, so the markup is unchanged);
  - `tests/table/decision-grades*.test.ts` (existing functions unchanged).

## 6. Behaviour specification

### SPEC-01: A quota error saving hand 9 stops dealing and shows the message
- Verifies: AC#1, DoD#1, DoD#7
- Behaviour: Given the app with `installWriteFaults` and a paused clock, a new default game, the user folding
  each hand, and `armWriteFault(page, 'hands', 1)` armed during hand 9. When hand 9's result shows and 3000 ms of
  fake time pass, Then:
  - the header still reads `Hand #9`;
  - `getByRole('dialog', { name: SAVE_FAILED_HEADING })` is visible and contains `SAVE_FAILED_MESSAGE` and the
    enabled buttons `Retry` and `Leave table`;
  - `writeFaultsFired` = 1;
  - the stored `hands` hold hands 1–8 only;
  - the stored session's `handsPlayed` = 8;
  - no `pageerror` fires;
  - axe (`axeWithPausedClock`) reports zero serious or critical violations.
- Verification: acceptance `e2e/save-failed.spec.ts::a quota error saving hand 9 stops dealing and shows the message with Retry and Leave table`

### SPEC-02: A failed session-state write stops dealing and shows the same message
- Verifies: AC#2, DoD#1
- Behaviour: Given `armWriteFault(page, 'sessions', 1)` armed during hand 2 (A-1). When hand 2's result shows
  and 3000 ms pass, Then:
  - the header reads `Hand #2`;
  - the same dialog shows, with Retry and Leave table;
  - the stored `hands` hold hand 1 only (the abort also rolled back hand 2's record);
  - the stored session's `handsPlayed` = 1.
- Verification: acceptance `e2e/save-failed.spec.ts::a failed session-state write after the hand stops dealing and shows the same message`

### SPEC-03: Retry after storage recovers stores the hand and deals the next
- Verifies: AC#3, DoD#1
- Behaviour: Given the dialog shown after hand 2's `hands` fault (count 1, now used up). When the user clicks
  Retry, Then:
  - the dialog is hidden;
  - the stored `hands` hold hands 1 and 2;
  - the stored session's `handsPlayed` = 2;
  - the header reaches `Hand #3` within 1500 ms + 1000 ms of fake time (the normal next-hand rule, D-1).
- Verification: acceptance `e2e/save-failed.spec.ts::Retry after storage recovers stores the hand and the session and deals the next hand`

### SPEC-04: Retry while storage still fails deals nothing
- Verifies: AC#4, DoD#1
- Behaviour: Given the dialog after hand 2's `hands` fault armed with count 2. When the user clicks Retry and
  3000 ms pass, Then:
  - `writeFaultsFired` = 2;
  - the header reads `Hand #2`;
  - the dialog is visible with Retry enabled and Leave table;
  - the stored `hands` hold hand 1 only.
  A second Retry (the faults now used up) then stores hand 2 and deals hand 3.
- Verification: acceptance `e2e/save-failed.spec.ts::Retry while storage still fails deals nothing and shows the message again`

### SPEC-05: Leave table from the message ends the session
- Verifies: AC#5, DoD#1
- Behaviour: Given the dialog after hand 2's `hands` fault (count 1). When the user clicks the dialog's Leave
  table, Then:
  - the `Session report` h1 is visible;
  - the stored report for the session has `handsPlayed` = 1;
  - the stored session has a non-null `endedAt`;
  - no Table header is on screen;
  - the stored `hands` still hold hand 1 only (no hand 3 was dealt or written).
- Verification: acceptance `e2e/save-failed.spec.ts::Leave table from the message ends the session and shows its report`

### SPEC-06: The message held for 60 seconds deals nothing and no bot acts
- Verifies: AC#6, DoD#1
- Behaviour: Given the dialog after hand 2's `hands` fault. When 60 000 ms of fake time pass in 50 ms slices
  with no input, Then:
  - the header reads `Hand #2`;
  - the Table region's `data-action-count` equals its value when the dialog appeared;
  - the dialog is still visible;
  - the stored `hands` hold hand 1 only.
- Verification: acceptance `e2e/save-failed.spec.ts::the message held for 60 seconds deals no hand and no bot acts`

### SPEC-07: Retry after a failed grade requests the grade again, opens the review and deals on
- Verifies: AC#7, DoD#1
- Behaviour: Given `installFaults` and `installWriteFaults`, and `armFault(page, 'reject-grade')` before the
  user's first decision of hand 1. The user checks or calls to the result. When the hand ends, Then:
  - the save-failed dialog shows;
  - no `aside` is on screen;
  - nothing is stored.
  When the user then clicks Retry, Then:
  - `gradeRequests(page)` rises by exactly 1 (only the failed grade, A-3) before hand 1 is stored;
  - the stored hand 1 has one `decisions` entry per user decision of hand 1;
  - `getByRole('complementary', { name: 'Hand #1 review' })` is visible;
  - clicking `Deal next hand` shows `Hand #2`.
- Verification: acceptance `e2e/save-failed.spec.ts::Retry after a failed grade requests it again, stores the hand, opens the review and deals on`

### SPEC-08: Dialog markup and precedence over the bust dialog
- Verifies: AC#1, AC#4
- Behaviour: `renderToString(<TableView … saveFailed={…} />)`:
  - With `{ retrying: false }` there is exactly one `<dialog`, with `class="save-failed-dialog"` and
    `aria-labelledby="save-failed-heading"`. It contains `SAVE_FAILED_HEADING` and `SAVE_FAILED_MESSAGE`, and the
    buttons `Retry` (not disabled) then `Leave table`.
  - With `{ retrying: true }`, Retry has `disabled=""`.
  - On a busted cash table with the review null, the save-failed dialog is the only `<dialog` (no `bust-dialog`).
  - With `saveFailed` null, or with `leaving`, there is no `save-failed-dialog`.
- Verification: acceptance `tests/ui/save-failed-dialog.acceptance.test.tsx::the save-failed dialog shows only while a save failed and before the bust dialog`

### SPEC-09: retryFailedGrades asks again only for failed grades
- Verifies: AC#7
- Behaviour: Given a tracker for hand 4 with pending `[resolve(a), reject(e), resolve(c)]` and a counting
  `request`. When `gradedDecisions(retryFailedGrades(t, table, request), table)` is awaited, Then:
  - `request` was called once, with `table.userDecisions[1]`;
  - the result is `[a, b', c]`;
  - `handNumber` is 4.
  If the re-request rejects, the awaited result rejects with its error and no unhandled rejection occurs. A second
  `retryFailedGrades` on that tracker requests decision 1 again.
- Verification: unit `tests/table/decision-grades-retry.test.ts::retryFailedGrades requests only the failed grades again`

### SPEC-10: The dialog fits at 1280×720 with wide fonts
- Verifies: DoD#7
- Behaviour: Given a 1280×720 viewport, with default fonts and with the wide-font stand-in (`FONTS`, copied from
  `e2e/default-speed.spec.ts`). When the save-failed dialog shows, Then:
  - the dialog's bounding box lies inside the viewport;
  - both buttons are fully inside the dialog box, each at least 44 px high;
  - the dialog's `scrollWidth - clientWidth ≤ 0`.
- Verification: acceptance `e2e/save-failed.spec.ts::the save-failed message fits at 1280x720 with wide fonts`

### SPEC-11: Project checks
- Verifies: DoD#1, DoD#2, DoD#4, DoD#5, DoD#8, DoD#10
- Behaviour: Given the finished build, When the project checks run, Then:
  - Lint, typecheck and Vitest with coverage (overall ≥ 70%, headless folders ≥ 90%) pass with zero errors.
  - The e2e suite passes in Chromium and WebKit.
  - `src/table/decision-grades.ts` imports no UI code (`tests/toolchain/boundary.test.ts`).
  - `e2e/play-money.spec.ts` still sees only same-origin requests.
  - CI is green on `doit/TASK-13.3`.
- Verification: command `npm run lint && npm run typecheck && npm test && npm run e2e`

### SPEC-12: Documentation
- Verifies: DoD#11
- Behaviour: Given the finished build, When the docs are read, Then:
  - `docs/storage/hand-records.md` "Write failure" describes the dialog, Retry (failed grades requested again, the
    same record written) and Leave table, and drops "A visible message and Retry arrive with TASK-13.3".
  - `docs/storage/sessions.md:85` says a failed write shows the dialog.
  - The story doc is published to Backlog.
- Verification: manual the two doc files and the `backlog doc list --plain` entry for TASK-13.3

### SPEC-13: Not-applicable DoD items
- Verifies: DoD#3, DoD#6, DoD#9, DoD#12
- Behaviour: Given this story's diff, When the DoD items are checked, Then they do not apply, because:
  - There is no engine, bots, advice or stats change, so the golden-spot suite (in `npm test`) and the 10,000-hand
    playtest are unaffected.
  - There is no strategy content.
  - No service worker exists yet (E13-S07, TASK-13.7 is not done; `grep -rn serviceWorker src` finds nothing).
- Verification: command `git diff --stat main -- src/engine src/bots src/advice src/stats` prints nothing

## 7. Edge cases
- Repeated failure: SPEC-04. Retry stays disabled while its write runs (SPEC-08), so a double click cannot start
  two writes.
- Failure on a bust hand: the save-failed dialog replaces the bust dialog until saved (SPEC-08). The play-money
  walk then shows the bust dialog after Retry (§5).
- Failure on the sit-and-go final hand: the dialog shows and the end waits (Q-3). Covered by the D-1 timer gating;
  no separate e2e (Q-3).
- Failure while leaving mid-hand: no dialog; the session ends as today (Q-3).
- Grade failure plus storage failure: both are folded into one write chain. SPEC-07 covers the grade side, SPEC-04
  the storage side.
- Browser Back while the dialog shows: App's popstate goes Home and unmounts the table (`App.tsx:288-302`). Resume
  continues from the last stored session (hand 2 not stored). This is unchanged behaviour; no test.
- Partial commit (hand stored, session not): cannot occur. Both are in one transaction, and the `sessions` fault
  aborts it (A-2).
- Concurrency with other tabs: N/A. Each tab has its own session id.

## 8. Security considerations
- Trust boundaries: none new. The dialog shows fixed copy, never error text.
- Logs: unchanged (`console.error` with the error object).
- New dependencies: none. Randomness: none. The fault-injection code lives in `e2e/support` only and is not
  imported from `src/`.

## 9. Non-functional
- Accessibility: a native modal `<dialog>` named by its h2, focus on Retry, axe clean (SPEC-01). Buttons are at
  least 44 px high (SPEC-10).
- No speed or scale checks are added. If any are needed later, they belong in the opt-in slow group.

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run build && npm run preview`. Start a game, then in devtools run
  `IDBObjectStore.prototype.add = function () { throw new DOMException('x', 'QuotaExceededError') }` and let the
  hand end. Reload the page to restore storage.
- New tests:
  - `e2e/save-failed.spec.ts` → SPEC-01 to SPEC-07, SPEC-10 (Chromium and WebKit)
  - `tests/ui/save-failed-dialog.acceptance.test.tsx` → SPEC-08
  - `tests/table/decision-grades-retry.test.ts` → SPEC-09. Mutation check: re-requesting resolved grades, or not
    marking the new promise handled, must fail a test.
- Judge end-to-end, on a built preview:
  1. Make hand writes fail. Let a hand end and check: no new hand, the dialog with Retry and Leave table, nothing
     new stored.
  2. Wait a minute and check that nothing moved.
  3. Click Retry while it still fails: the dialog shows again.
  4. Restore writes and click Retry: the hand and the session are stored and the next hand is dealt.
  5. Repeat with Leave table and see the Session report.

## 11. Open questions
None. Answers (all recommended options, see `doit/TASK-13.3/qa.md`):
- Q-1: heading "Last hand not saved"; message "The last hand could not be saved, so no new hand will be dealt. Retry the save, or leave the table."; buttons "Retry" and "Leave table".
- Q-2: modal like Out of chips (Escape ignored), focus on Retry, Retry disabled while running, normal 1.5 s next-hand rule after success (D-2).
- Q-3: bust → save dialog first; sit-and-go final hand → save dialog, results after a successful Retry; leaving mid-hand unchanged; report-write failure unchanged (follow-up task).
- Q-4: Leave table makes no extra save attempt; the report covers stored hands only (flagged for user review).
- Q-5: locked-test edits in §5 approved (D-3).

## 12. Clarifications log
See `doit/TASK-13.3/qa.md`.
