# Spec: TASK-5.11 — Leave a sit-and-go early and get my finishing position

Status: READY
Task: TASK-5.11 · Parent/epic: TASK-5 · Requirements: REQ-008 (REQ-008.10, REQ-008.6) · Dream: limit-holdem-trainer

## 1. Summary
The user can now leave a running sit-and-go with Leave table and still get a result. When the session ends, a
sit-and-go record that has no finishing position yet gets one: 1 + the other seats that hold chips in the
stored record (the stacks after the last completed hand). The position is stored in the session record and in
its report, so the Session Report shows e.g. "4th of 6". Between hands this happens at once. Mid-hand, the
existing confirm-and-fold flow (TASK-10.2) finishes the hand and writes it first, so a bot that busts in that
hand is not counted.

## 2. Scope
- In scope:
  - `withLeftFinishingPosition(session)` (pure, `src/table/session-record.ts`): a sit-and-go record with no
    `finishingPosition` gets `1 + other seats with stack > 0`. Any other record is returned unchanged.
  - `ended()` in `src/storage/hand-store.ts` (behind `endSession` and `endPausedSessions`) applies it before
    building the report, and stores the position in the session record along with `endedAt`.
  - Doc comment of `SessionRecord.finishingPosition` updated.
  - Tests: one unit file, one storage acceptance file (fake IndexedDB), one Playwright spec (Chromium and
    WebKit, axe).
- Not doing:
  - No change to the Leave table button, the Leave dialog or its text, `useTableSession`, `Table.tsx` or
    `App.tsx`. The between-hands and mid-hand leave flows (TASK-10.1, TASK-10.2) already end the session
    and deal nothing more. This story only adds the position at the end.
  - No change to `sitAndGoFinishingPosition`, `sessionRecord`, `handWrite`, `sitAndGoEndDelay`,
    `findPausedSession` or the TASK-5.7/5.8 end paths. A record that already has a position keeps it.
  - No change to `sessionReport`, `reportView`, `finishingPositionText`, `parseSessionRecord`, the report
    screen, the Home snapshot or Statistics. They already read and show `finishingPosition`
    (TASK-10.12, TASK-5.9, TASK-11.9).
  - No new field. The starting player count is `config.players` (TASK-5.7 A-1).
  - A sit-and-go ended with 0 hands played is still deleted with no report (existing rule,
    `src/storage/hand-store.ts:189-192`).
  - Rising levels (TASK-5.4), header player count (TASK-5.5), chip formatting (TASK-5.3).
- Scope budget: files=6, lines=420

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | The position is worked out when the session ends, from the stored session record, not from the live table. The stored record holds the stacks after the last completed hand. | yes | Leave table between hands calls `onLeave` at once with no write (src/ui/table/Table.tsx:739-744). Mid-hand, `onLeft` fires only after the hand's write settles (src/ui/table/useTableSession.ts:294-299). App ends the session only after `tableWritesSettled()` (src/ui/App.tsx:270-276). So the stored record always shows the stacks after the hand the user left in, and the bot that busted in it is on 0. | Write the position from the hook with an extra `putSession` before `onLeft` (more writes, a new race with `endSession`). |
| A-2 | The rule is one formula: position = 1 + the other seats holding chips. It gives the same value as `sitAndGoFinishingPosition` when the sit-and-go is over (user on 0, or the user holds every chip → 1). It is applied only when the record has no position yet. | yes | src/table/session.ts:540-546 uses the same count. Keeping an existing position means the TASK-5.7/5.8 values are never overwritten. | Two formulas, one for "over" and one for "left". |
| A-3 | `endPausedSessions` ("End session and start" from Home, src/ui/App.tsx:403-421) uses the same `ended()`, so a paused sit-and-go ended there also gets its position. | yes | Ending a running sit-and-go from Home is leaving it while holding chips (REQ-008.10). One rule for every end path is the smallest change. No locked test ends a paused sit-and-go and checks the absence of a position. | Pass a flag so only Leave table records a position (changes the `SessionEnder` interface). |
| A-4 | If the write of the hand the user left in fails, the position is counted from the last stored record (the hand before). That hand has no record, so the stored data agree with each other. | yes | Same rule as TASK-5.7 A-5: a failed write is logged and the end goes ahead. | Block the end (no way out of the table). |
| A-5 | AC#2 is checked at two levels: the store acceptance test (deterministic final stacks) and a Playwright test with pinned replay words in which the user confirms Leave table mid-hand and a short-stacked bot busts. | yes | The store test pins the rule. The e2e pins the real flow, as TASK-5.7 and TASK-5.8 did with pinned words. | Store test only. |

## 3. Current system
- Stack: TypeScript strict, React 19, Vite, Vitest (+ coverage v8), Playwright (Chromium, WebKit) with axe,
  ESLint and Prettier (package.json:9-25). `npm test` = `vitest run --coverage`. Acceptance files are
  `*.acceptance.test.ts(x)`. Slow checks are opt-in through `test:slow` / `TLH_SLOW_TESTS=1`.
- Leave flow:
  - `Table` `onLeaveClick`: a hand in progress opens the Leave dialog; otherwise `onLeave(sessionId)` at
    once (src/ui/table/Table.tsx:739-744). Confirm calls the hook's `leave()` (src/ui/table/Table.tsx:745-757).
  - `useTableSession.leave` folds the user (`foldUserToLeave`), bots finish at once, and on `leaving &&
    done` it calls `onLeft` after the hand's write settles (src/ui/table/useTableSession.ts:249, 294-299,
    375-380). No further hand is dealt: `nextHandDelay(table, holdNextHand || leaving)` is null while leaving
    (src/ui/table/useTableSession.ts:310).
  - `App.leave` → `'ending'` → `tableWritesSettled()` → `sharedHandStore().endSession` → `'report'`
    (src/ui/App.tsx:270-286, 333-337).
- Store: `ended(db, sessionId, endedAt)` reads and parses the record, rejects an ended one, deletes a
  0-hand one, reads hands 1..handsPlayed, builds `sessionReport(session, endedAt, records)`, then puts
  `{ ...value, endedAt }` and adds the report in one strict transaction (src/storage/hand-store.ts:151-229).
  `endSession` and `endPausedSessions` both call it (src/storage/hand-store.ts:356-375).
- Record: `SessionRecord.seats[].stack` holds the chips before the next hand. Any sit-and-go seat may be 0
  (src/table/session-record.ts:22-34). `finishingPosition?` exists, validated by `parseSessionRecord` as a
  whole number in 1..config.players, sit-and-go only (src/table/session-record.ts:80-82, 239-244).
  `sessionRecord` writes it only when the sit-and-go is over (src/table/session-record.ts:138-165).
- Report: `sessionReport` copies `finishingPosition` for a sit-and-go (src/table/session-report.ts:180-193).
  `reportView` gives the single tile `{ key: 'finish', label: 'Result', value: '4th of 6' }`
  (src/table/session-report.ts:350-375).
- `sitAndGoFinishingPosition` (src/table/session.ts:537-546): 1 + others with chips, or 1 when the user holds
  every chip, only when `sitAndGoOver`.
- Level: `tableLevel` is always 1 for a sit-and-go until TASK-5.4 (src/table/session.ts:141-143), so limits
  are 20/40 at hand 40.
- Existing code to reuse:
  - `src/table/session-record.ts` → `SessionRecord`, `parseSessionRecord`, `sessionRecord`, `handWrite`.
  - `src/storage/hand-store.ts` → `openHandStore(factory)`, `getSession`, `get`, `endSession` (tests use
    `fake-indexeddb`'s `IDBFactory`, as tests/storage/session-end.acceptance.test.ts:1-40 does).
  - `tests/support/table-scenarios.ts` → `finishedWith(dealt, stacks)` (plays a dealt hand out by folds and
    sets final stacks, line 526).
  - `src/table/session.ts` → `seatSession`, `dealHand`, `foldUserToLeave`, `handInProgress`, `nextHand`.
  - `e2e/sit-and-go-finish.spec.ts:36-77` → the `seededSession(players, stacks, button)` and
    `resumeToResult` pattern; `e2e/support/hand-records.ts` → `seedStoredSessions`, `storedSessions`,
    `storedReports`, `storedRecords`, `playToResult` (`play: 'fold'` default), `handOver`;
    `e2e/support/paused-clock.ts` → `axeWithPausedClock`, `runUntilMyTurn`;
    `e2e/support/table-harness-bundle.ts` → `stubReplayWords`; `e2e/leave-mid-hand.spec.ts:24-32` → the
    Leave dialog locators (`PROMPT = 'Leave now? Your hand will be folded.'`).

### Locked tests that pin behaviour this story touches (grep of every locked test)
I grepped every file in `locked_tests` of `doit/*/state.json` for `endSession`, `endPausedSessions`,
`finishingPosition`, "Leave table", "Session report", and for sit-and-go records that are ended. Every hit is
still true under this spec, so **no locked test needs editing**:
- `tests/storage/session-end.acceptance.test.ts` (TASK-10.1): `{ ...session, endedAt: undefined }` equals the
  stored record. These are cash sessions, so no key is added.
- `tests/storage/end-paused.acceptance.test.ts` (TASK-2.7), `tests/storage/end-recheck.acceptance.test.ts`
  (TASK-2.21, TASK-2.23): cash records only (no `sit-and-go` in either file).
- `e2e/sit-and-go-finish.spec.ts` (TASK-5.7), `e2e/sit-and-go-see-results.spec.ts` (TASK-5.8): the record
  already has `finishingPosition` 3 or 1 when ended. It is kept (A-2).
- `e2e/report-finish.spec.ts`, `tests/table/session-report-finish.acceptance.test.ts`,
  `tests/ui/report-finish.acceptance.test.tsx` (TASK-10.12), `e2e/home-snapshot-finish.spec.ts`,
  `tests/ui/home-snapshot-finish.acceptance.test.tsx` (TASK-5.9): seeded reports or pure functions. No store
  end.
- `tests/ui/report-screen.acceptance.test.tsx:70-82` (TASK-10.1): a sit-and-go report with no position
  renders no `<dl>`. Pure render of a hand-built report; `reportView` is unchanged.
- `e2e/last-config.spec.ts:240-250`: "End session and start" ends a paused cash session B and starts a
  sit-and-go. The ended session is cash.
- `e2e/statistics-*.spec.ts`, `tests/stats/sit-and-go-results*.acceptance.test.*`,
  `tests/storage/sit-and-go-results-3000.acceptance.test.ts` (TASK-11.9): records are seeded directly, never
  ended through the store.
- `e2e/leave-mid-hand.spec.ts` (TASK-10.2): cash. Unchanged flow.
If the build still finds a locked test that contradicts a SPEC item, the owner is the task named above, and
the unlock goes through `doit.py unlock <owner> <file> --reason …` with a Q-n.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | Add the position in the store's `ended()` transaction from the stored record (A-1). The record and the report get it in the same strict transaction as `endedAt`. | Write it from `useTableSession`/`App` before `endSession`. | One write point, no new race, and no UI change. Both leave flows already make the stored record final before the end runs. | no | n/a |
| D-2 | `withLeftFinishingPosition` is a new pure function in `session-record.ts`. `sitAndGoFinishingPosition` and `sessionRecord` are unchanged. | Generalise `sitAndGoFinishingPosition` to take a record. | Keeps TASK-5.7's tested function and its locked tests untouched. The new function is a few lines over `SessionRecord.seats`. | no | n/a |

## 5. Design

### Files to create / modify
- `src/table/session-record.ts` — add `withLeftFinishingPosition`; update the `finishingPosition` doc comment.
- `src/storage/hand-store.ts` — `ended()` applies `withLeftFinishingPosition` and stores the position; doc
  comment.
- `tests/table/sit-and-go-leave.test.ts` — new: SPEC-05.
- `tests/storage/sit-and-go-leave.acceptance.test.ts` — new: SPEC-01, SPEC-02, SPEC-03, SPEC-04.
- `e2e/sit-and-go-leave.spec.ts` — new: SPEC-06, SPEC-07.
- `tests/support/table-scenarios.ts` — optional: a small `sitAndGoAt(players, stacks, button, handNumber)`
  helper if the storage test needs it more than once.

### Components, interfaces and data
- `export function withLeftFinishingPosition(session: SessionRecord): SessionRecord`
  (src/table/session-record.ts)
  - Returns `session` itself (same object) when `session.config.gameType !== 'sit-and-go'` or
    `session.finishingPosition !== undefined`.
  - Otherwise returns `{ ...session, finishingPosition: 1 + n }`, where `n` is the number of seats with
    `kind === 'bot'` and `stack > 0`.
  - Invariant: the result is a whole number in 1..config.players (seats are exactly `config.players`), so
    `parseSessionRecord` accepts it.
- `ended()` (src/storage/hand-store.ts), in `write(value, session, records)`:
  - `const final = withLeftFinishingPosition(session)`.
  - `report = sessionReport(final, endedAt, records…)`.
  - `sessions.put({ ...value, endedAt: report.endedAt, ...(final === session ? {} : { finishingPosition:
    final.finishingPosition }) })`.
  - A cash record and a record with a position are stored exactly as before (only `endedAt` added).
  - The 0-hand delete and the already-ended `ConstraintError` run before this and are unchanged.

### Rules and algorithms
- Position on leaving = 1 + the bot seats holding chips in the stored record. Worked examples (6 players,
  user seat 5, ascending seats 1..6):
  - Between hands after hand 40, stacks `[0, 2500, 2500, 2500, 1500, 0]` → 3 bots → 4 → "4th of 6" (AC#1).
  - Hand 40 mid-hand, dealt in: seats 4, 5, 6. The user folds to leave; seat 4 busts in the hand. Stored
    stacks after hand 40 `[0, 0, 0, 0, 1500, 7500]` → 1 bot → 2 → "2nd of 6" (AC#2).
  - Heads-up (2 players), user and the bot both with chips → 2 → "2nd of 2".
  - 10 players, all holding chips → 10 → "10th of 10".
  - Record already has `finishingPosition: 3` (TASK-5.7 bust) → stays 3.
  - Cash record → unchanged, no key.

### Error handling and configuration
- No new errors. `ended()` keeps its failure behaviour: any exception aborts the one transaction and writes
  nothing (src/storage/hand-store.ts:151-229).
- No configuration.

## 6. Behaviour specification

### SPEC-01: Leaving between hands with 3 bots holding chips ends with 4th of 6
- Verifies: AC#1, DoD#1
- Behaviour: Given a fake-IndexedDB store holding an unended 6-player sit-and-go record before hand 41
  (handsPlayed 40), stacks `[0, 2500, 2500, 2500, 1500, 0]`, user seat 5, no `finishingPosition`, and hand
  records 40 present, When `endSession(id, ended)` runs, Then:
  - the returned report has `finishingPosition: 4`, `players: 6`, `cash: null`;
  - `reportView(report).tiles` equals `[{ key: 'finish', label: 'Result', value: '4th of 6' }]`;
  - `getSession(id)` has `finishingPosition: 4` and `endedAt` equal to `ended.toISOString()`;
  - `pausedSession()` returns `session: null`.
- Verification: acceptance `tests/storage/sit-and-go-leave.acceptance.test.ts::leaving a sit-and-go between hands with the user and 3 bots holding chips records 4th of 6`

### SPEC-02: Leaving mid-hand counts after the hand, without a bot that busts in it
- Verifies: AC#2, DoD#1
- Behaviour: Given a 6-player sit-and-go table at hand 40 (seats 1–3 on 0, seat 4 20, user seat 5 1,500,
  seat 6 7,480, a `seatSession({ gameType: 'sit-and-go' })` with those stacks and `handNumber: 40`) whose
  start record is stored, When the hand is dealt, `handInProgress` is true, `foldUserToLeave` folds the user,
  the hand is played out with `finishedWith(…, { 4: 0, 5: 1500, 6: 7500 })`, its `handWrite` is added to the
  store, and `endSession` runs, Then:
  - the stored session has `handsPlayed: 40` and `finishingPosition: 2`;
  - the report has `finishingPosition: 2`, and its tile value is `'2nd of 6'`;
  - `get(id, 41)` is null.
- Verification: acceptance `tests/storage/sit-and-go-leave.acceptance.test.ts::leaving mid-hand counts the players left after the hand, not a bot that busts in it`

### SPEC-03: The stored record holds position and starting count, and no later hand
- Verifies: AC#3, DoD#1
- Behaviour: Given the SPEC-01 session after `endSession`, When the session record is read from the store
  (`getSession`) and re-parsed (`parseSessionRecord`), Then it has `finishingPosition: 4` and
  `config.players: 6`, the parse equals the read value, and `get(id, 41)` is null (the stored hands are 40
  and below only).
- Verification: acceptance `tests/storage/sit-and-go-leave.acceptance.test.ts::a left sit-and-go record holds finishing position 4 of 6 and no hand after the one it was left in`

### SPEC-04: Existing positions and cash sessions are untouched when ended
- Verifies: AC#3, AC#1
- Behaviour: Given a stored sit-and-go record that already has `finishingPosition: 3` (from
  `handWrite` of `sitAndGoFinished([0, 0, 0, 4210, 0, 4790])`), When `endSession` runs, Then the stored
  session and the report keep `finishingPosition: 3`. Given a cash session after 3 hands, When `endSession`
  runs, Then the stored session equals the stored value before plus `endedAt` only (`'finishingPosition' in
  session` is false) and the report has no `finishingPosition` key.
- Verification: acceptance `tests/storage/sit-and-go-leave.acceptance.test.ts::ending keeps an existing finishing position and adds none to a cash session`

### SPEC-05: withLeftFinishingPosition rule
- Verifies: AC#1, AC#2, AC#3
- Behaviour: For `sessionRecord(...)` values built from `seatSession` tables with set stacks:
  - 6 players `[0, 2500, 2500, 2500, 1500, 0]` → `finishingPosition` 4;
  - 6 players `[0, 0, 0, 0, 1500, 7500]` → 2;
  - 2 players, both with chips → 2;
  - 10 players, all 1,500 → 10;
  - user on 0 with no position (a hand-edited record) `[0, 0, 0, 4210, 0, 4790]` → 3;
  - a record with `finishingPosition: 3` → the same object (`toBe`);
  - a cash record → the same object, with no `finishingPosition` key.
  Every returned record passes `parseSessionRecord` and equals its parse.
- Verification: unit `tests/table/sit-and-go-leave.test.ts::withLeftFinishingPosition counts 1 plus the bots holding chips only when no position is set`

### SPEC-06: In the browser, Leave table between hands opens 4th of 6 and deals nothing more
- Verifies: AC#1, AC#3, DoD#7, DoD#8
- Behaviour: Given a seeded, resumable 6-player sit-and-go record before hand 40 (seats 1–3 on 2,500, seat 4
  on 0, user seat 5 on 1,500, seat 6 on 0, button seat 3), replay words pinned with `stubReplayWords` and
  `page.clock` paused. When the user resumes, plays hand 40 to its result with `playToResult(…, { play:
  'fold' })` (no review panel opens: a lone preflop fold or no decision), and clicks the header's "Leave
  table" while the result is shown, Then:
  - no "Leave now? Your hand will be folded." dialog appears;
  - the level-1 heading "Session report" is visible and `.report-kpi dd` has the text `['4th of 6']`;
  - the report header line and Result list contain no `$`, and the report text has no "prize"
    (case-insensitive);
  - stored hand records are exactly `[40]`, and stay `[40]` after a further `page.clock.runFor(3000)`;
  - the stored session has `finishingPosition: 4`, `config.players: 6` and a string `endedAt`; the one stored
    report has `finishingPosition: 4`;
  - after "Back to Home", no "Resume session" control is shown;
  - axe (`axeWithPausedClock`) reports 0 serious or critical violations on the report;
  - every request URL starts with the app's origin.
  This runs in Chromium and WebKit. (Each bot holds ≥ 2,500 and a level-1 hand costs at most 480, so no bot
  can bust in hand 40 whatever the cards.)
- Verification: acceptance `e2e/sit-and-go-leave.spec.ts::leaving a sit-and-go between hands opens the Session Report with 4th of 6 and deals nothing more`

### SPEC-07: In the browser, Leave table mid-hand finishes the hand and a bot that busts in it is not counted
- Verifies: AC#2, DoD#7
- Behaviour: Given a seeded, resumable 6-player sit-and-go record before hand 40: seats 1–3 on 0, seat 4 on
  20, user seat 5 on 1,500, seat 6 on 7,480, button seat 5. Seat 6 posts the 10 small blind and seat 4 posts
  the 20 big blind all-in, and the user (button) is first to act. Replay words are pinned so that, after the
  user folds, seat 6 calls and wins, and seat 4 busts. The builder finds them in a scratch script and records
  the words and the outcome in the spec's header comment, as `e2e/sit-and-go-finish.spec.ts:17-22` does.
  When the user resumes, runs to their first turn in hand 40 (`runUntilMyTurn`), clicks "Leave table",
  sees the dialog "Leave now? Your hand will be folded." and clicks Confirm, Then:
  - the user's action shows "Folded" and the hand plays to its result;
  - the "Session report" heading opens with `.report-kpi dd` `['2nd of 6']`;
  - stored hand records are exactly `[40]` (no hand 41), still after `runFor(3000)`; the stored hand 40 record
    shows seat 4 ending on 0;
  - the stored session has `finishingPosition: 2` and a string `endedAt`.
  This runs in Chromium and WebKit.
- Verification: acceptance `e2e/sit-and-go-leave.spec.ts::leaving mid-hand finishes the hand and a bot busting in it is not counted`

### SPEC-08: Lint, typecheck, tests, coverage and headless boundary
- Verifies: DoD#2, DoD#4, DoD#5
- Behaviour: `npm run lint`, `npm run typecheck` and `npm test` exit 0. The coverage thresholds hold. No file
  under `src/engine`, `src/bots`, `src/advice` or `src/stats` imports UI code (the existing lint boundary).
- Verification: command `npm run lint && npm run typecheck && npm test`

### SPEC-09: Golden spots and all browser tests still pass
- Verifies: DoD#3, DoD#1, DoD#7
- Behaviour: Given the finished build, the golden suite passes 100% and every Playwright test passes in
  Chromium and WebKit.
- Verification: command `npx vitest run tests/golden && npx playwright test`

### SPEC-10: CI green, story doc published, not-applicable DoD items
- Verifies: DoD#6, DoD#9, DoD#10, DoD#11, DoD#12
- Behaviour: Given the finished story, Then:
  - CI is green on `doit/TASK-5.11`;
  - the story doc is listed in Backlog;
  - DoD#6 does not apply: no engine, bots or advice code changes (the diff touches only
    `src/table/session-record.ts` and `src/storage/hand-store.ts` under `src/`);
  - DoD#9 does not apply (no strategy content);
  - DoD#12 does not apply: no new screen or dialog, and the offline service worker (E13-S07) does not exist
    yet.
- Verification: manual `gh run list --branch doit/TASK-5.11 --limit 1` shows success, `backlog doc list --plain` lists the TASK-5.11 doc, and the Judge confirms `git diff main --stat -- src` lists only `src/table/session-record.ts` and `src/storage/hand-store.ts`

## 7. Edge cases
- Bot busts in the hand the user left in: SPEC-02, SPEC-07.
- Leave between hands: SPEC-01, SPEC-06.
- User all-in when confirming Leave (cannot fold): the hand plays out. If the user busts or wins every chip,
  TASK-5.7 writes the position with the hand and it is kept (SPEC-04). Otherwise the leave rule applies
  (SPEC-05). No new item.
- Leave inside the TASK-5.7 1.5 s end window, or See results (TASK-5.8): the record already has its position;
  kept (SPEC-04).
- Heads-up minimum and 10-player maximum: SPEC-05.
- 0 hands played: existing delete with no report (out of scope, unchanged).
- Write of the left hand fails: A-4, existing logging. No new item.
- "End session and start" on a paused sit-and-go: A-3, same rule through `ended()`.
- Concurrency (two tabs ending the same session): `ended()` still rejects the second with ConstraintError in
  its strict transaction (src/storage/hand-store.ts:171-176).
- Cash sessions: SPEC-04.

## 8. Security considerations
- Trust boundary: stored session records. `ended()` only applies the rule to a record that passed
  `parseSessionRecord`. The result stays in 1..config.players, which `parseSessionRecord` accepts (SPEC-05).
- No new dependencies, network calls, randomness, secrets or logging. Replay words in e2e are pinned only
  through the existing test stub.
- authn/authz and injection: N/A.

## 9. Non-functional
- No hot-path change: one filter over at most 10 seats, once per session end.
- No new test goes into the every-push run with more than a few hands. No playtest is needed (DoD#6 N/A).

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run dev` then start a 6-player Sit-and-go from Game Config, play a few hands, and choose
  Leave table between hands (or `npx playwright test e2e/sit-and-go-leave.spec.ts`)
- New tests:
  - `tests/table/sit-and-go-leave.test.ts` → SPEC-05
  - `tests/storage/sit-and-go-leave.acceptance.test.ts` → SPEC-01, 02, 03, 04
  - `e2e/sit-and-go-leave.spec.ts` → SPEC-06, 07
- Seeds for the e2e: build the record with `sessionRecord` from a `seatSession({ gameType: 'sit-and-go',
  players: 6 })` table with stacks, button and `handNumber: 40` set, as `e2e/sit-and-go-finish.spec.ts:36-53`
  does. For SPEC-07, find the pinned words by trying words in a scratch script on `restoreSession(record)`
  with `dealHand`, the user's fold, and the bots' seeded decisions until seat 6 calls and wins.
- Judge end-to-end scenario:
  1. Run `npx playwright test e2e/sit-and-go-leave.spec.ts` (Chromium and WebKit).
  2. In `npm run dev`, start a 6-player Sit-and-go, Rapid. Play 2–3 hands, then press Leave table between
     hands. Confirm the Session Report shows a Result such as "4th of 6", equal to 1 + the bots still holding chips,
     with no `$`.
  3. Start another Sit-and-go, press Leave table during a hand, Confirm, and check the report opens after the
     hand with the count of players holding chips after it.
  4. Go Home and confirm no Resume is offered.

## 11. Open questions
- None.

## 12. Clarifications log
See `doit/TASK-5.11/qa.md`.
