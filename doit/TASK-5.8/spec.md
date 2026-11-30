# Spec: TASK-5.8 — See results when I bust in a sit-and-go with the review open

Status: READY
Task: TASK-5.8 · Parent/epic: TASK-5 · Requirements: REQ-008 (REQ-008.9, REQ-008.11, REQ-008.5; REQ-043.10) · Dream: limit-holdem-trainer

## 1. Summary
When a sit-and-go hand ends the sit-and-go (the user on 0, or the user holding every chip) and the Hand Review
panel is held, the next-hand control under the table now reads "See results" instead of being hidden. Choosing
it ends the session through the existing Leave table path, and the Session Report opens with the finishing
position. Until it is chosen, nothing is dealt and the report does not open, also after Close. This closes
TASK-5.7's gap: today a real bust with a user decision leaves only Leave table as the way out (TASK-5.7 A-4).

## 2. Scope
- In scope:
  - `TableView`: while a review is held and the hand has a result, the `deal-next` button also shows when
    `sitAndGoOver(table)`. Its label is "See results" and it calls a new `onSeeResults` prop.
  - `Table`: passes `onSeeResults={() => onLeave(sessionId)}`, the same call Leave table makes between hands.
  - Tests: one Vitest acceptance file (static `TableView` renders and the e2e seeds) and one Playwright spec
    (Chromium and WebKit, axe). The Playwright spec is the hook-level proof that the timed end is held while
    the review is held (TASK-5.7 review note).
- Not doing:
  - No change to `src/table/**` (`sitAndGoOver`, `sitAndGoEndDelay`, `sitAndGoFinishingPosition`,
    `nextHandDelay`, `dealAfterDone`), `useTableSession`, `App`, the review panel, the report or the store.
  - No change to the cash Continue or Deal next hand behaviour (TASK-9.2, TASK-9.1), or to the timed end with
    no review held (TASK-5.7).
  - Leave table in a running sit-and-go (TASK-5.11). Home snapshot position (TASK-5.9). Rising levels
    (TASK-5.4).
  - No new control on the review panel itself. "The panel's next-hand control" is the existing `deal-next`
    button shown while the review is held (see §3).
  - No new CSS. "See results" is shorter than "Deal next hand" in the same `.deal-next` style.
- Scope budget: files=4, lines=380

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | See results ends the session at once. It calls `onLeave(sessionId)`, exactly as Leave table does between hands (src/ui/table/Table.tsx:726-730). App then waits for every table write (`tableWritesSettled`) before `endSession`, so the final hand and its `finishingPosition` are stored first (src/ui/App.tsx:266-286, 333-337). There is no extra 1.5 s wait. | yes | The user asked for the result. One end path (TASK-5.7 D-2). App's `leave` ignores a second call (`tableKey.current === null`, src/ui/App.tsx:334), so a double click is harmless. | Clear the review so the 1.5 s timed end runs (a delay after an explicit request). |
| A-2 | While the hand's grades are still pending (review held, panel not yet shown), See results already shows, as Deal next hand does then (TASK-9.10, tests/ui/review-pending.acceptance.test.tsx). | yes | Same condition as the existing control (`review !== null && result !== null`). | Show it only once the panel is shown. |
| A-3 | The e2e seeds are targets. Bust: 6-player sit-and-go, hand 30, seats 1-3 on 0, seat 4 4,000, user (seat 5) 60, seat 6 4,940. Win: 6-player, user 8,940, seat 6 60, the rest 0. The builder finds replay words with which the user (playing check/call) makes at least one decision that opens the review and busts, or wins every chip. If no words in a reasonable search do this, the builder may change the stacks or button, keep "3rd of 6" and "1st of 6", and record the words and outcome in the spec header comment (as TASK-9.2 A-5 and TASK-5.7 did). | yes | Words can only be found by running the engine and bots. SPEC-04 pins them in Vitest. | Fix the words in the spec now (not knowable without running). |
| A-4 | Leave table with the review held on a finished sit-and-go still ends the session at once (TASK-5.7 A-4). Home still pauses, and such a record is not offered for Resume (TASK-5.7 A-3). Both are unchanged, so no new test. | yes | Existing paths, already tested by TASK-5.7 and TASK-10.1. | Add tests for them here. |

## 3. Current system
- Stack: TypeScript strict, React 19, Vite, Vitest (+ coverage v8), Playwright (Chromium, WebKit) with axe,
  ESLint and Prettier (package.json:9-30). `npm test` = `vitest run --coverage`. Acceptance files are
  `*.acceptance.test.ts(x)`. Vitest has no DOM (no jsdom or Testing Library in package.json:36-57), so UI tests
  are `renderToString` of `TableView` and anything with timers or clicks is a Playwright test against the real
  app. Slow checks are opt-in (`test:slow`, `e2e:slow`, `TLH_SLOW_TESTS=1`).
- `src/ui/table/Table.tsx`
  - The next-hand control is the `deal-next` button in `.table-main`, outside the review panel. It renders
    when `!leaving && review !== null && result !== null && !sitAndGoOver(table)`. Its label is "Continue" on
    a cash bust, else "Deal next hand" (src/ui/table/Table.tsx:546-550). This is the control TASK-9.2 switched
    to Continue and that REQ-008.9 calls "the panel's Deal next hand control".
  - `review` is a `HeldReview` that stays non-null after Close (`open: false`), so the control stays on the
    table after Close (src/ui/table/Table.tsx:701-705; REQ-043.10). Close moves focus to it through
    `dealNextRef` (src/ui/table/Table.tsx:699-705).
  - `Table` passes `holdNextHand: holdNextHand || review !== null` and `onLeft: () => onLeave(sessionId)` to
    the hook (src/ui/table/Table.tsx:651-663). `onDealNext` clears the review and badge, then deals
    (src/ui/table/Table.tsx:706-710). Leave table between hands calls `onLeave(sessionId)` at once
    (src/ui/table/Table.tsx:726-730).
  - The cash bust dialog shows only with no held review (src/ui/table/Table.tsx:578-581). A sit-and-go never
    gets it (`gameType === 'cash'`).
- `src/ui/table/useTableSession.ts`: after a done hand, `sitAndGoEndDelay(table, holdNextHand || leaving)`
  (src/ui/table/useTableSession.ts:300) schedules `onLeft` 1.5 s later unless held. With the review held, it is
  null, so the session never ends by itself. Nothing in Vitest exercises this line with a held review.
- `src/table/session.ts`: `sitAndGoOver` (src/table/session.ts:525-534) is true for a finished sit-and-go hand
  where the user is on 0 or fewer than 2 seats hold chips. `userBusted` is cash-only (src/table/session.ts:505-
  512), so a sit-and-go never shows "Continue". `sitAndGoEndDelay` (src/table/session.ts:661-668).
- `src/ui/App.tsx`: `leave(sessionId)` → `'ending'` → `tableWritesSettled()` → `endSession` → `'report'`
  (src/ui/App.tsx:266-286, 333-337). `TableScreen` passes no `autoOpenReview`, so the app always opens the
  panel after a reviewed hand (src/ui/table/TableScreen.tsx:30-38, src/table/review.ts:50-53).
- `src/ui/table/ReviewPanel.tsx`: `<aside className="review-panel">` with a "Close review" button
  (src/ui/table/ReviewPanel.tsx:26, 50).
- Existing code to reuse:
  - `src/ui/table/Table.tsx` → the `deal-next` button, `dealNextRef` focus on Close, `onLeave(sessionId)`.
  - `src/ui/App.tsx` → `leave` / `'ending'` / `endSession` (no change).
  - `tests/support/table-scenarios.ts` → `sitAndGoFinished(stacks)` (6-seat finished sit-and-go hand,
    tests/support/table-scenarios.ts:515-522).
  - `tests/support/session-play.ts` → `playHand(table, code)` (user plays check/call) to pin the e2e words, as
    `tests/ui/bust-continue.acceptance.test.tsx:111-133` does.
  - `e2e/support/hand-records.ts` → `seedStoredSessions`, `storedSessions`, `storedReports`, `storedRecords`,
    `playToResult(page, hand, advance, { play: 'call' })`, `handOver`, `header`.
    `e2e/support/table-harness-bundle.ts` → `stubReplayWords`. `e2e/support/paused-clock.ts` →
    `axeWithPausedClock`. Patterns: `e2e/sit-and-go-finish.spec.ts` (seeded sit-and-go record → Resume →
    pinned words → paused clock) and `e2e/bust-continue.spec.ts` (review held after a bust, `runFor(5000)`
    hold check).

### Locked tests that pin behaviour this story touches (grep of every locked test)
I grepped every file in `locked_tests` of `doit/*/state.json` (396 files) for "See results", "Deal next hand",
"Continue", `deal-next`, `sitAndGoOver`, `sitAndGoEndDelay` and `holdNextHand`. Every hit stays true under this
spec, so **no locked test needs editing**:
- `tests/ui/sit-and-go-empty-seat.acceptance.test.tsx:83-94` (TASK-5.2): renders an over sit-and-go with a held
  review and asserts no `<button type="button" class="deal-next">Deal next hand</button>` and no
  "Deal next hand". The button now reads "See results", so both still hold. The bot-on-0 case still shows Deal
  next hand.
- `tests/ui/bust-continue.acceptance.test.tsx:64-99` (TASK-9.2): cash Continue, and a running sit-and-go (a bot
  on 0) with Deal next hand. Unchanged.
- `tests/ui/bust-dialog.acceptance.test.tsx:61-67, 80-100` (TASK-3.11, TASK-9.2): the over sit-and-go rows have
  `review === null`, so no `deal-next` renders. Unchanged.
- `tests/ui/review-panel.acceptance.test.tsx`, `tests/ui/review-pending.acceptance.test.tsx`,
  `tests/ui/review-badge.acceptance.test.tsx` (TASK-9.1, 9.3, 9.10, 9.7): cash tables. Unchanged.
- `tests/table/sit-and-go-finish.acceptance.test.ts`, `e2e/sit-and-go-finish.spec.ts` (TASK-5.7): no review is
  held (seeds with no user decision), so the timed end is unchanged. `expectNoRebuyOrDeal` asserts no
  "Deal next hand", still true.
- `tests/table/sit-and-go-empty-seats.acceptance.test.ts`, `tests/table/short-stack.acceptance.test.ts`,
  `e2e/short-stack.spec.ts` (TASK-5.2, TASK-3.21): domain functions and a cash Deal next hand. Unchanged.
- `tests/ui/sit-and-go-no-dollar.acceptance.test.tsx` (TASK-5.3): a sit-and-go that is never over. Unchanged.
- `e2e/bust-continue.spec.ts` (TASK-9.2, TASK-10.1), `e2e/review*.spec.ts`, `e2e/rapid-pace.spec.ts`,
  `e2e/hand-records.spec.ts`, `e2e/table-*.spec.ts`, `e2e/action-log*.spec.ts`, `e2e/hinted.spec.ts`,
  `e2e/responsive-table.spec.ts`, `e2e/result-lines.spec.ts`, `e2e/branded-table.spec.ts`,
  `e2e/speed-choice.spec.ts`, `e2e/observed-resume.spec.ts`: cash games or sit-and-go runs that never end.
  They click or count "Deal next hand"/"Continue". Unchanged.
- The literal "See results" appears nowhere in `src`, `tests` or `e2e` today, so no existing screen text
  clashes with it, and no spec assertion forbids a literal that is already on a screen.
If the build still finds a locked test that contradicts a SPEC item, the owner is the task named above, and
the unlock goes through `doit.py unlock <owner> <file> --reason …` with a Q-n.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | `TableView` gets a separate optional `onSeeResults?: () => void` prop. The button calls `onSeeResults` when `sitAndGoOver(table)`, else `onDealNext`. | Branch inside `Table`'s `onDealNext`. | Keeps "deal" and "end" apart (as TASK-5.7 D-3 did for the delays), and static renders show which handler applies. | no | n/a |
| D-2 | See results reuses `onLeave(sessionId)` → App `leave` → `endSession` (A-1). No new App screen, hook method or store call. | Call the hook's `leave()` (folds, sets `leaving`, then `onLeft`). | The hand is already done, so there is nothing to fold. Leave table between hands already does exactly this. | no | n/a |
| D-3 | After Close the end stays held until See results is chosen. There is no 1.5 s timed end after Close. | Start the 1.5 s timed end on Close (REQ-008.13 read as "panel closed"). | AC#3 and AC#4 say the report opens only when See results is chosen, and REQ-043.10 says the next step waits for the control after Close. REQ-008.13 covers a sit-and-go that ends with the panel not open. This is existing behaviour: `review` stays non-null after Close, so `holdNextHand` stays true (src/ui/table/Table.tsx:660, 701-705). | no | n/a |

## 5. Design

### Files to create / modify
- `src/ui/table/Table.tsx` — the `deal-next` button shows "See results" on an over sit-and-go and calls the new
  `onSeeResults` prop; `Table` passes `onSeeResults={() => onLeave(sessionId)}`; doc comments.
- `tests/ui/sit-and-go-see-results.acceptance.test.tsx` — new: SPEC-01, SPEC-02, SPEC-03, SPEC-04.
- `e2e/sit-and-go-see-results.spec.ts` — new: SPEC-05, SPEC-06, SPEC-07.
- `e2e/support/hand-records.ts` — optional: a seed helper for a resumable sit-and-go record, only if both e2e
  specs would otherwise duplicate more than ~15 lines (the TASK-5.7 spec has `seededSession` inline).

### Components, interfaces and data
- `TableViewProps` adds `readonly onSeeResults?: () => void;` with the doc "See results on a finished
  sit-and-go with a held review (TASK-5.8): ends the session."
- The `deal-next` button (src/ui/table/Table.tsx:546-550) becomes:
  - shown when `!leaving && review !== null && result !== null` (the `!sitAndGoOver(table)` clause is removed);
  - label: `sitAndGoOver(table) ? 'See results' : userBusted(table) ? 'Continue' : 'Deal next hand'`;
  - `onClick`: `sitAndGoOver(table) ? onSeeResults : onDealNext`;
  - same `className="deal-next"` and `ref={dealNextRef}`, so Close still moves focus to it.
  - Rendered markup on an over sit-and-go: `<button type="button" class="deal-next">See results</button>`.
- `Table` passes `onSeeResults={seeResults}` with `const seeResults = (): void => onLeave(sessionId);`. The
  review stays held, so `holdNextHand` stays true until the Table unmounts and no timed end starts.
- `useTableSession` is unchanged. Its `onLeft` doc and hook doc stay true.

### Rules and algorithms
- Label table for a finished hand with a held review (`review !== null`, `result !== null`, not leaving):
  - sit-and-go, user on 0 (any bots left) → "See results";
  - sit-and-go, user holds every chip → "See results";
  - sit-and-go, user on 1 chip or more and another seat holds chips → "Deal next hand";
  - cash, user on 0 → "Continue" (unchanged); cash otherwise → "Deal next hand" (unchanged).
- No held review: no `deal-next` button (unchanged). An over sit-and-go then ends 1.5 s after the result
  (TASK-5.7).
- Timing with a held review on an over sit-and-go: at t the result shows and the review is held. Nothing is
  dealt and no report opens at any time while the Table is shown. When See results is clicked at any t' > t,
  App shows the ending screen, waits for the table writes, ends the session and opens the report.

### Error handling and configuration
- No new errors. A failed final write: App still ends the session after `tableWritesSettled()` (which never
  rejects). The report then has no position (TASK-5.7 A-5, unchanged). A failed `endSession` logs and shows
  Home (src/ui/App.tsx:280-283, unchanged).
- No configuration.

## 6. Behaviour specification

### SPEC-01: A held review after a sit-and-go bust shows See results only
- Verifies: AC#1, AC#4, DoD#1
- Behaviour: Given `done = sitAndGoFinished([0, 0, 0, 4210, 0, 4790])` (6-player sit-and-go, user seat 5 on 0,
  two bots holding chips) rendered with `TableView` (`renderToString`, with `onDealNext`, `onSeeResults` and
  `onRebuy` set to no-ops), When the review is held and open (`{ entries: [], open: true }`), Then:
  - the HTML contains `<button type="button" class="deal-next">See results</button>` exactly once;
  - it contains no "Deal next hand", no `>Continue<` and no `<dialog`.
  When the review is held but closed (`{ entries: [], open: false }`), Then the same button appears exactly
  once, there is no `<aside` (no panel), and no "Deal next hand", `>Continue<` or `<dialog`.
  When `review` is null, Then there is no `deal-next` and no "See results" (the TASK-5.7 timed end applies).
  When `leaving` is true with a held review, Then there is no "See results".
- Verification: acceptance `tests/ui/sit-and-go-see-results.acceptance.test.tsx::a held review after a sit-and-go bust shows See results and no Deal next hand or Continue, also after Close`

### SPEC-02: Winning every chip with a held review shows See results
- Verifies: AC#6
- Behaviour: Given `sitAndGoFinished([0, 0, 0, 0, 9000, 0])` (the user holds every chip), When rendered with a
  held open review and with a held closed review, Then each HTML contains
  `<button type="button" class="deal-next">See results</button>` exactly once, and no "Deal next hand" or
  `>Continue<`.
- Verification: acceptance `tests/ui/sit-and-go-see-results.acceptance.test.tsx::a held review after winning every chip shows See results`

### SPEC-03: A user with 1 chip or more keeps Deal next hand
- Verifies: AC#5
- Behaviour: Given a held open review, When the table is any of:
  - `sitAndGoFinished([0, 2000, 1500, 1500, 1, 3999])` (user on 1 chip, four bots with chips);
  - `sitAndGoFinished([0, 0, 0, 0, 1, 8999])` (user on 1 chip, heads-up);
  - `sitAndGoFinished([1500, 1500, 1500, 1500, 1500, 1500])` (nobody busted),
  Then the HTML contains `<button type="button" class="deal-next">Deal next hand</button>` exactly once and
  no "See results".
- Verification: acceptance `tests/ui/sit-and-go-see-results.acceptance.test.tsx::a held review with the user on 1 chip or more shows Deal next hand`

### SPEC-04: The e2e seeds open the review and end the sit-and-go as pinned
- Verifies: AC#2, AC#6, DoD#1
- Behaviour: Given the two e2e seed tables (A-3) built with `seatSession({ gameType: 'sit-and-go', players: 6 })`,
  the A-3 stacks, button and `handNumber: 30`, and their pinned words, When each is played with
  `playHand(seed, replayCodeFromWords(words))` (user check/call), Then:
  - `sessionRecord(seed, meta)` parses back to itself (`parseSessionRecord`);
  - `opensReview(completedHand(done))` is true (the user made at least one decision);
  - bust seed: `sitAndGoOver(done)` is true, `sitAndGoFinishingPosition(done)` is 3;
  - win seed: `sitAndGoOver(done)` is true, `sitAndGoFinishingPosition(done)` is 1.
- Verification: acceptance `tests/ui/sit-and-go-see-results.acceptance.test.tsx::the e2e seeds open the review and bust the user 3rd of 6 or win 1st of 6`

### SPEC-05: In the browser, a bust with the review open waits for See results, which opens "3rd of 6"
- Verifies: AC#1, AC#2, AC#3, DoD#7, DoD#8
- Behaviour: Given the A-3 bust seed stored as a resumable session, replay words pinned with `stubReplayWords`,
  and `page.clock` installed and paused, When the user resumes and plays hand 30 to its result with
  `playToResult(page, 30, slice, { play: 'call' })`, Then:
  - the "Hand #30 review" panel (`complementary`) is visible, the "See results" button is visible, and there
    is no "Deal next hand" button, no "Continue" button (exact), no "Rebuy" button and no dialog;
  - axe (`axeWithPausedClock`) reports 0 serious or critical violations;
  - after `page.clock.runFor(5000)`: no "Session report" heading, the table header still shows hand 30, the
    review panel and See results are still shown, the stored hand records are exactly `[30]`, and the stored
    session has `finishingPosition: 3` and no `endedAt` (AC#3: nothing dealt, no report, no end). This fails if
    the hold is removed from the timed end (`sitAndGoEndDelay(table, leaving)` at
    src/ui/table/useTableSession.ts:300, or `review !== null` dropped at src/ui/table/Table.tsx:660), because
    the report would open at 1,500 ms;
  - after clicking See results: the level-1 "Session report" heading is visible and focused, and its Result
    list (`.report-kpi dd`) reads `['3rd of 6']`;
  - after a further `runFor(3000)`, the stored hand records are still exactly `[30]`; the session has a string
    `endedAt` and `finishingPosition: 3`; there is one report with `finishingPosition: 3`;
  - after "Back to Home", no "Resume session" control is shown;
  - every request URL has the app's origin.
  This runs in Chromium and WebKit.
- Verification: acceptance `e2e/sit-and-go-see-results.spec.ts::a sit-and-go bust with the review open waits for See results, which opens the Session Report with 3rd of 6`

### SPEC-06: In the browser, Close keeps See results on the table and it still opens the report
- Verifies: AC#4, AC#3, DoD#7
- Behaviour: Given the SPEC-05 seed played to the result with the review open, When the user clicks
  "Close review", Then:
  - the review panel is gone, "See results" is visible and focused, and there is no "Deal next hand";
  - after `runFor(5000)`: no "Session report" heading, the header still shows hand 30 and See results is still
    visible; the stored hand records are exactly `[30]`;
  - axe reports 0 serious or critical violations;
  - after clicking See results, the "Session report" heading is visible and the Result list reads
    `['3rd of 6']`, and the stored session has a string `endedAt`.
- Verification: acceptance `e2e/sit-and-go-see-results.spec.ts::after Close the See results control stays on the table and opens the Session Report`

### SPEC-07: In the browser, winning the last chips with the review open shows See results and "1st of 6"
- Verifies: AC#6, DoD#7
- Behaviour: Given the A-3 win seed with its pinned words, When the user resumes and plays hand 30 to its result
  with check/call, Then the review panel and "See results" are visible and "Deal next hand" is not. After
  `runFor(5000)` there is still no report. After clicking See results, the "Session report" heading is visible
  and the Result list reads `['1st of 6']`. The stored hand records are exactly `[30]`, and the session has a
  string `endedAt` and `finishingPosition: 1`.
- Verification: acceptance `e2e/sit-and-go-see-results.spec.ts::winning the last bot's chips with the review open shows See results, which opens the Session Report with 1st of 6`

### SPEC-08: Lint, typecheck, tests, coverage and headless boundary
- Verifies: DoD#2, DoD#4, DoD#5
- Behaviour: `npm run lint`, `npm run typecheck` and `npm test` exit 0. The coverage thresholds hold. No file
  under `src/engine`, `src/bots`, `src/advice` or `src/stats` imports UI code (the existing lint boundary).
- Verification: command `npm run lint && npm run typecheck && npm test`

### SPEC-09: Golden spots and all Playwright tests still pass
- Verifies: DoD#3, DoD#1, DoD#7
- Behaviour: Given the finished build, Then the golden suite passes 100% and every Playwright test passes in
  Chromium and WebKit (including the locked TASK-5.2, TASK-5.7 and TASK-9.2 specs).
- Verification: command `npx vitest run tests/golden && npx playwright test`

### SPEC-10: CI green, story doc published, not-applicable DoD items
- Verifies: DoD#6, DoD#9, DoD#10, DoD#11, DoD#12
- Behaviour: Given the finished story, Then:
  - CI is green on `doit/TASK-5.8`;
  - the story doc is listed in Backlog;
  - DoD#6 does not apply: no engine, bots or advice code changes (the diff touches only `src/ui/table/Table.tsx`
    under `src`);
  - DoD#9 does not apply (no strategy content);
  - DoD#12 does not apply: no new screen or dialog (a relabelled existing button and the existing Session
    Report), and the offline service worker (E13-S07) does not exist yet.
- Verification: manual `gh run list --branch doit/TASK-5.8 --limit 1` shows success, `backlog doc list --plain` lists the TASK-5.8 doc, and `git diff --name-only main... -- src` lists only `src/ui/table/Table.tsx`

## 7. Edge cases
- User busts with several bots left: SPEC-01, SPEC-05 (3rd of 6).
- User wins every chip: SPEC-02, SPEC-07.
- User on exactly 1 chip (boundary): SPEC-03, including heads-up.
- Panel closed: SPEC-01 (closed render), SPEC-06 (browser).
- No control chosen for a long time: SPEC-05 and SPEC-06 (`runFor(5000)`, far past the 1.5 s end delay).
- Grades still pending: See results shows (A-2); same condition as the existing control, covered by the shared
  render condition. No separate item.
- No review held (no user decision, or a lone preflop fold): unchanged TASK-5.7 timed end
  (`e2e/sit-and-go-finish.spec.ts`, locked). SPEC-01 checks the button is absent.
- Double click on See results: App's `leave` returns when `tableKey.current === null`
  (src/ui/App.tsx:334). The first click unmounts the Table. N/A for a new item.
- Leave table or Home with the review held: unchanged (A-4).
- Final write fails: unchanged (§5 Error handling). N/A for a new item.
- Concurrency (two tabs): `endSession` rejects a second end (src/storage/hand-store.ts:171-176). Unchanged.

## 8. Security considerations
- No new trust boundary: the button reads only in-memory table state. Stored records are already validated by
  `parseSessionRecord`.
- No new dependencies, network calls, randomness, secrets or logging. Replay words in e2e are pinned only
  through the existing test stub. SPEC-05 checks that every request stays on the app's origin.
- authn/authz and injection: N/A.

## 9. Non-functional
- No hot-path change: one more `sitAndGoOver` call per render of a finished hand (at most 10 seats).
- The report opens as soon as the writes settle after See results (no added delay).
- Tests: the new Vitest file renders a handful of static tables and plays two seeded hands. The e2e plays one
  hand per test on a paused clock. Nothing goes into the slow group, and no layout or size assertion is added
  (so the wider Linux CI fonts do not matter).

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run dev`, then start a Sit-and-go from Game Config (2 players, Rapid) and call every street
  until it ends with a hand in which you acted (or `npx playwright test e2e/sit-and-go-see-results.spec.ts`)
- New tests:
  - `tests/ui/sit-and-go-see-results.acceptance.test.tsx` → SPEC-01, 02, 03, 04
  - `e2e/sit-and-go-see-results.spec.ts` → SPEC-05, 06, 07
- Seeds: build each record with `sessionRecord` from a `seatSession({ gameType: 'sit-and-go', players: 6 })`
  table with the A-3 stacks, button and `handNumber: 30`, as `e2e/sit-and-go-finish.spec.ts:38-54` does. Find
  the words with a scratch script that runs `playHand` on the seed over small word lists until the user acts
  and busts (or wins every chip). Record the words and outcome in a header comment and pin them in SPEC-04.
- Judge end-to-end scenario:
  1. Run `npx playwright test e2e/sit-and-go-see-results.spec.ts e2e/sit-and-go-finish.spec.ts` (Chromium and
     WebKit).
  2. In `npm run dev`, start a 2-player Sit-and-go, Rapid. Call or raise every street until the sit-and-go ends
     in a hand where you acted.
  3. Confirm the review panel opens and the control under the table reads "See results" (no Deal next hand).
     Wait 5 s: no report opens and no hand is dealt.
  4. Click "Close review": See results stays and has focus. Click it: the Session Report shows "1st of 2" or
     "2nd of 2".
  5. Go Home and confirm no Resume is offered.

## 11. Open questions
- None.

## 12. Clarifications log
See `doit/TASK-5.8/qa.md`.
