# Spec: TASK-5.7 — Finish a sit-and-go by busting or winning all the chips and see my finishing position

Status: READY
Task: TASK-5.7 · Parent/epic: TASK-5 · Requirements: REQ-008 (REQ-008.5, REQ-008.6, REQ-008.13) · Dream: limit-holdem-trainer

## 1. Summary
A sit-and-go now really finishes. When a hand ends with the user on 0, or with the user holding every chip,
the session record stores the user's finishing position. Then, 1.5 s after the result is shown, the session
ends through the existing Leave table path and the Session Report opens with e.g. "3rd of 6". Ending sets
`endedAt`, so Home never offers a finished sit-and-go for Resume. This builds on TASK-5.2's interim `'over'`
step. The step stays as the "nothing more is dealt" state, and this story adds the finishing position, the
timed end and the report.

## 2. Scope
- In scope:
  - `sitAndGoFinishingPosition(table)`: the user's finishing position once a sit-and-go is over, else null.
  - `sessionRecord` (and therefore `handWrite`) writes `finishingPosition` when the table's sit-and-go is over.
  - `sitAndGoEndDelay(table, hold)`: 1,500 ms after a done hand that ended the sit-and-go, unless held.
  - `useTableSession`: when that delay is not null, it waits 1.5 s and for the final hand's write, then calls
    `onLeft` once. App's existing `leave` → `'ending'` → `endSession` → report path does the rest.
  - `findPausedSession` skips a stored record that has `finishingPosition`. Such a sit-and-go is finished even
    if it was never ended (A-3).
  - Tests: domain acceptance, unit, and one Playwright spec (Chromium and WebKit, axe).
- Not doing:
  - The Hand Review panel open at the end (See results control): TASK-5.8. While the panel is open, nothing
    ends by itself. Leave table still ends the session, and the report shows the position (A-4).
  - Leave table in a running sit-and-go and the position it gives: TASK-5.11.
  - The Home snapshot's finishing position: TASK-5.9. No `$` formatting changes on the table: TASK-5.3. Header
    player count after busts: TASK-5.5. Rising levels: TASK-5.4.
  - No change to `reportView`, `finishingPositionText`, `parseSessionRecord`, `sessionReport` or the report
    screen. TASK-10.12 already reads and shows `finishingPosition`.
  - No removal or rename of the `'over'` step or `sitAndGoOver` (D-1).
  - No change to `nextHandDelay` (it stays null when the sit-and-go is over), cash games or the bust dialog.
- Scope budget: files=8, lines=560

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | The "starting player count" is `config.players`, already stored in every session record and copied to the report's `players`. No new field. | yes | A sit-and-go never adds or removes seats. TASK-5.2 A-1 keeps empty seats in `config.seats`. `sessionReport` uses `config.players` (src/table/session-report.ts:186). | Add `startingPlayers` to the record (format change). |
| A-2 | The finishing position is written by `sessionRecord` whenever its table is an over sit-and-go. In practice that is the final `handWrite`. | yes | A single write point. The record and the hand are already written together (src/table/session-record.ts:171-193). | Write it in `endSession` (the store would have to work out stacks). |
| A-3 | `findPausedSession` skips an unended record that has `finishingPosition`. This covers a tab closed, or Home pressed, inside the 1.5 s window. Such a session gets no report and stays unended. | yes | AC#8 forbids Resume of a finished sit-and-go. The window is short. A pure filter is the smallest change. | End it on the next Home read (writes from a read path). |
| A-4 | With the review panel open (`holdNextHand`), the end timer does not run. Leave table is the interim way out until TASK-5.8, and the report it opens shows the finishing position. | yes | AC#1 and AC#7 are scoped to "panel not open". TASK-5.8 owns the panel case. | Pull See results forward. |
| A-5 | If the final hand's write fails, the session still ends after the delay, as Leave table does (`notify` either way, src/ui/table/useTableSession.ts:262-270). The report then has no position. | yes | Matches the existing leave semantics. The error is already logged. | Stay on the table with no way forward but Leave table. |
| A-6 | AC#6's "no screen shows a prize or money amount for the result" is checked on the Session Report: no `$` and no "prize" anywhere in it. The table's chip formatting is TASK-5.3. | yes | The result is shown only on the report. Home's sit-and-go line already has no stake (src/table/home-snapshot.ts:74-75). | Also assert the table (blocked on TASK-5.3). |
| A-7 | The 1.5 s counts from the render where the hand is done (the same start point as `nextHandDelay`'s next deal, src/ui/table/useTableSession.ts:271-288). The report opens once the delay has passed and the final write has settled, whichever is later. | yes | Same rule as the next deal (REQ-024.3). | Count from the write completing. |

## 3. Current system
- Stack: TypeScript strict, React 19, Vite, Vitest (+ coverage v8), Playwright (Chromium, WebKit) with axe,
  ESLint and Prettier (package.json:9-30). `npm test` = `vitest run --coverage`. Acceptance files are
  `*.acceptance.test.ts(x)`. Slow checks are opt-in through `test:slow` / `TLH_SLOW_TESTS=1`.
- `src/table/session.ts`
  - `NextStep` includes `'over'` (src/table/session.ts:462-464).
  - `sitAndGoOver(table)`: a sit-and-go between hands (or with a finished hand) where the user has 0 or fewer
    than 2 seats have chips. It is false mid-hand (src/table/session.ts:525-534).
  - `nextStep` returns `'done'` for a finished hand and `'over'` when `hand === null` and over
    (src/table/session.ts:558-566). `dealHand` throws `RangeError('The sit-and-go is over')`
    (src/table/session.ts:586).
  - `NEXT_HAND_DELAY_MS = 1500` and `nextHandDelay` (null when over) (src/table/session.ts:639-647).
  - `nextHand` carries every seat's final stack. An empty seat keeps 0 (src/table/session.ts:659-708).
  - `userBusted` is cash-only, so a sit-and-go user on 0 never gets Rebuy or the bust dialog
    (src/table/session.ts:505-512, src/ui/table/Table.tsx:576-577).
- `src/table/session-record.ts`
  - `SessionRecord.finishingPosition?` already exists, documented "absent until the sit-and-go ends for the
    user (E05)" (src/table/session-record.ts:80-82).
  - `parseSessionRecord` accepts it as a whole number in 1..config.players, sit-and-go only
    (src/table/session-record.ts:239-244).
  - `sessionRecord` never writes it today (src/table/session-record.ts:130-165). `handWrite` writes
    `sessionRecord(nextHand(table))` (src/table/session-record.ts:171-193).
  - `isEnded` and `findPausedSession` (src/table/session-record.ts:342-370).
- `src/table/session-report.ts`
  - `sessionReport` copies `finishingPosition` for a sit-and-go and sets `players: config.players`
    (src/table/session-report.ts:180-193).
  - `reportView` gives a sit-and-go the single tile `{ key: 'finish', label: 'Result', value: '3rd of 6' }` and
    a header with no `$` (src/table/session-report.ts:350-375). `finishingPositionText`/`ordinal` give
    "1st/2nd/3rd/…" (src/table/session-report.ts:338-347).
- `src/storage/hand-store.ts`: `endSession` puts `endedAt` and adds the report in one strict transaction
  (src/storage/hand-store.ts:151-229).
- `src/ui/App.tsx`: `leave(sessionId)` → `'ending'` screen → `tableWritesSettled()` → `endSession` →
  `'report'` screen (src/ui/App.tsx:266-286, 331-337). Home reads `pausedSession()` → `findPausedSession`
  (src/ui/App.tsx:185-205, src/storage/hand-store.ts:345-348).
- `src/ui/table/Table.tsx`
  - It passes `holdNextHand: holdNextHand || review !== null` and `onLeft: () => onLeave(sessionId)` to the
    hook (src/ui/table/Table.tsx:651-658).
  - The review panel opens only when `opensReview(hand)`: the user made a decision other than a lone
    preflop fold (src/table/review.ts:41-53). The app always auto-opens (TableScreen passes no
    `autoOpenReview`, src/ui/table/TableScreen.tsx:30-38).
  - No "Deal next hand" while `sitAndGoOver` (src/ui/table/Table.tsx:543).
- `src/ui/table/useTableSession.ts`: the effect writes each done hand (`handWrite` → `store.add`). On
  `leaving && done` it calls `onLeft` once after the write (via the `left` ref). Otherwise it schedules
  `nextHandDelay` (src/ui/table/useTableSession.ts:213-300).
- Engine: a hand where nobody is left to bet against is dealt out at once (src/engine/hand.ts:231-239, 281).
  A stack no larger than its blind posts all-in (src/engine/hand.ts:305). These two rules let e2e seeds end a
  hand with no user decision, so no review panel opens.
- Existing code to reuse:
  - `src/table/session.ts` → `sitAndGoOver`, `NEXT_HAND_DELAY_MS`, `nextStep`.
  - `src/table/session-report.ts` → `sessionReport`, `reportView`, `finishingPositionText` (no new text).
  - `src/ui/table/useTableSession.ts` → the `left` ref, `leftCallback` and `write.current` pattern of the
    leaving branch, for the timed end.
  - `src/ui/App.tsx` → `leave` / `'ending'` / `endSession` (no change).
  - `tests/support/table-scenarios.ts` → `sitAndGoFinished(stacks)`, `withFinalStacks(stacks, table)`.
  - `e2e/support/hand-records.ts` → `seedStoredSessions`, `storedSessions`, `storedReports`, `storedRecords`,
    `playToResult`, `handOver`, `header`. `e2e/support/table-harness-bundle.ts` → `stubReplayWords`.
    `e2e/support/paused-clock.ts` → `axeWithPausedClock`. Pattern: `e2e/bust-continue.spec.ts:40-70`
    (seed record → reload → Resume → pinned words → `page.clock`).

### Locked tests that pin behaviour this story touches (grep of every locked test)
I grepped every file in `locked_tests` of `doit/*/state.json` for `'over'`, `sitAndGoOver`, "The sit-and-go
is over", `finishingPosition`, `findPausedSession`/`pausedSession`, `sitAndGoFinished`, and for sit-and-go
tables driven through `handWrite`/`sessionRecord`/`<Table>`/the app. Every hit is still true under this spec,
so **no locked test needs editing**:
- `tests/table/sit-and-go-empty-seats.acceptance.test.ts` (TASK-5.2), lines 141-158.
  - The bot-bust record is still found by `findPausedSession` (no position).
  - The user-bust record still parses: `toEqual(userBust)` holds with the new field, because the parse
    returns its input.
  - `findPausedSession([userBust]).rejected` is still `[]`. Skipped records are not rejected.
  - `nextStep(restoreSession(userBust))` is still `'over'` (D-1).
- `tests/table/short-stack.acceptance.test.ts:188-218` (TASK-3.21) and
  `tests/table/rebuy.acceptance.test.ts:96-101` (TASK-3.11, TASK-9.2): these pin `sitAndGoOver`, `'over'`,
  `nextHandDelay(...) === null` and the throw. All stay true, because `nextHandDelay` is unchanged and the
  end uses the new `sitAndGoEndDelay`.
- `tests/table/session.acceptance.test.ts:43` (TASK-3.1, TASK-6.22): the `'over'` member of the type stays.
- `tests/ui/sit-and-go-empty-seat.acceptance.test.tsx:83-94` (TASK-5.2): static `TableView` renders with no
  hook or timers. Still "no Deal next hand once over".
- `tests/ui/bust-continue.acceptance.test.tsx:80-95` (TASK-9.2): a bot-only bust, not over.
- `tests/table/session-report-finish.acceptance.test.ts`, `tests/ui/report-finish.acceptance.test.tsx`,
  `e2e/report-finish.spec.ts` (TASK-10.12): they build records from `seatSession(...)` (not over) and set
  `finishingPosition` by spread. Not affected.
- `tests/stats/sit-and-go-results*.acceptance.test.*`, `e2e/statistics-sit-and-go.spec.ts` (TASK-11.9),
  `tests/support/stat-records.ts`: they set `finishingPosition` with or without `endedAt`. They never read
  Resume. Not affected.
- `e2e/hinted.spec.ts`, `e2e/review-badge.spec.ts`, `e2e/review-hinted.spec.ts`: `'over'` there is a local
  string for "result shown". Not affected.
- Sit-and-go e2e runs that play a few level-1 hands from 1,500 chips (`e2e/sit-and-go-start.spec.ts`,
  `e2e/sit-and-go-empty-seat.spec.ts`, `e2e/game-type-choice.spec.ts`, `e2e/action-log.spec.ts`,
  `e2e/statistics-*.spec.ts`): none reaches a user bust or a win. Not affected.
If the build still finds a locked test that contradicts a SPEC item, the owner is the task named above, and
the unlock goes through `doit.py unlock <owner> <file> --reason …` with a Q-n.
Unlocked tests that may need a mechanical update, such as an exact `toEqual` of a written over-sit-and-go
record: the builder fixes them and lists them in changes.md.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | Keep `NextStep` `'over'` and `sitAndGoOver` as the "finished, deal nothing" state. "Replacing the interim step" means adding the finishing position, the timed end and the report on top of it. | Remove `'over'` and end the session synchronously from `nextStep`. | Five locked tests pin `'over'`, `sitAndGoOver`, `nextHandDelay === null` and the throw. They all stay true. A restored or held finished table still needs a no-deal state. | no | n/a |
| D-2 | The end reuses `onLeft` → `Table.onLeave(sessionId)` → `App.leave` → `endSession`. There is no new App screen or store method. | A new `onFinished` prop and a separate App flow. | One end path, already proven to set `endedAt` and open the report (TASK-10.1). | no | n/a |
| D-3 | `sitAndGoEndDelay` is a new pure function. `nextHandDelay` is unchanged. | Return 1,500 from `nextHandDelay` when over. | `nextHandDelay(over) === null` is locked (short-stack, rebuy). A separate function keeps "deal" and "end" apart. | no | n/a |

## 5. Design

### Files to create / modify
- `src/table/session.ts` — add `sitAndGoFinishingPosition` and `sitAndGoEndDelay`; update the `'over'` doc
  comment.
- `src/table/session-record.ts` — `sessionRecord` writes `finishingPosition`; `findPausedSession` skips
  records that have it; doc comments.
- `src/ui/table/useTableSession.ts` — the timed end (calls `onLeft` once); doc comments for `onLeft` and the
  hook.
- `tests/table/sit-and-go-finish.acceptance.test.ts` — new: SPEC-01 to SPEC-06.
- `tests/table/sit-and-go-finish.test.ts` — new: SPEC-07, SPEC-08.
- `e2e/sit-and-go-finish.spec.ts` — new: SPEC-09, SPEC-10.
- `tests/support/table-scenarios.ts` — optional: a small `sitAndGoAt(players, finalStacks)` helper for 2- and
  9-player finished hands, if `sitAndGoFinished` (6 seats only) is not enough.
- `e2e/support/hand-records.ts` — optional: a seed helper for a resumable sit-and-go record, if inline code
  in the spec gets long.

### Components, interfaces and data
- `export function sitAndGoFinishingPosition(table: TableState): number | null` (src/table/session.ts)
  - Returns null unless `sitAndGoOver(table)`. It is therefore null for cash, mid-hand and a running
    sit-and-go.
  - `stacks` = `table.hand === null ? table.stacks : table.hand.players` (the same source as `sitAndGoOver`).
  - User stack 0 → `1 + stacks.filter(s => s.seat !== config.userSeat && s.stack > 0).length`.
  - Otherwise (the user holds every chip) → `1`.
  - Invariant: the result is a whole number in 1..config.players, so `parseSessionRecord` accepts it.
- `export function sitAndGoEndDelay(table: TableState, hold = false): number | null` (src/table/session.ts)
  - Returns `NEXT_HAND_DELAY_MS` (1500) when `nextStep(table) === 'done' && sitAndGoOver(table) && !hold`,
    else null.
  - For every table, at most one of `nextHandDelay(table, hold)` and `sitAndGoEndDelay(table, hold)` is not
    null.
- `sessionRecord(table, meta, counts?)` adds `finishingPosition: p` when
  `p = sitAndGoFinishingPosition(table)` is not null, and omits the key otherwise. No other field changes.
  `handWrite` gets it through `sessionRecord(nextHand(table))`, whose stacks are the final stacks.
- `findPausedSession(values)`: a record is a candidate only if `!isEnded(record) &&
  record.finishingPosition === undefined`. `rejected` is unchanged (only parse failures).
- `useTableSession`, effect, after the `leaving && step === 'done'` branch:
  `const end = sitAndGoEndDelay(table, holdNextHand || leaving)`. When it is not null, `setTimeout(end)` →
  `write.current.then(notify, notify)`. `notify` sets `left.current = true` and calls `leftCallback.current?.()`
  once (the same guard as leaving). The cleanup cancels the timer and the notify. `onLeft`'s doc becomes
  "Called once: after leave() once the hand is done and its write has settled, or 1.5 s after a hand that
  ended the sit-and-go and once its write has settled".

### Rules and algorithms
- Finishing position = 1 + the other seats holding chips after the hand. A bot that busts in the same hand is
  not counted. If the user holds all chips, the position is 1. Worked examples (ascending seats, user seat 5
  unless noted):
  - 6 players, final `[0, 0, 0, 4210, 0, 4790]`: user 0, others with chips 2 → 3 → "3rd of 6" (AC#1).
  - 4 players dealt in, user and one bot reach 0: 2 bots left → 3 (AC#2).
  - 2 players (user seat 2), user reaches 0 → 1 + 1 = 2 → "2nd of 2" (AC#3).
  - 9 players, the user wins the last bot's chips: user 13,500 and all others 0 → 1 → "1st of 9" (AC#4).
  - Running sit-and-go `[0, 1979, 1500, 1500, 1500, 2521]` (only a bot on 0) → null. No field is written.
- Timing: the result is shown (hand done) at t. With no hold, the end fires at t + 1500 ms, or when the final
  write settles if that is later. App then ends the session and shows the report. Before t + 1500 ms there is
  no report, and the table and its result stay on screen.

### Error handling and configuration
- No new errors. `dealHand` on an over table still throws `RangeError('The sit-and-go is over')`.
- A failed final write: the end still fires (A-5). App's `endSession` failure path (log, then Home) is
  unchanged.
- No configuration. The delay is `NEXT_HAND_DELAY_MS`.

## 6. Behaviour specification

### SPEC-01: User busts with 2 bots left → position 3, written with the hand
- Verifies: AC#1, AC#6, DoD#1
- Behaviour: Given a 6-player sit-and-go (`sitAndGoFinished([0, 0, 0, 4210, 0, 4790])`, user seat 5), When
  `handWrite(done, META)` runs, Then:
  - `sitAndGoFinishingPosition(done)` is 3;
  - `session.finishingPosition` is 3 and `session.config.players` is 6;
  - `parseSessionRecord(session)` equals `session`;
  - `sessionReport(session, ENDED)` has `finishingPosition: 3`, `players: 6`, `cash: null`;
  - `reportView(report).tiles` equals `[{ key: 'finish', label: 'Result', value: '3rd of 6' }]`;
  - `nextStep(nextHand(done))` is `'over'` and `dealAfterDone(done, CODE)` returns `done` itself (no further
    hand).
- Verification: acceptance `tests/table/sit-and-go-finish.acceptance.test.ts::a user bust with 2 bots holding chips stores finishing position 3 and reports 3rd of 6`

### SPEC-02: A bot busting in the same hand is not counted
- Verifies: AC#2
- Behaviour: Given a 6-player sit-and-go hand where 4 players were dealt in (seats 1 and 2 already empty),
  When that hand ends with the user (seat 5) and bot seat 3 both on 0 and seats 4 and 6 holding chips (final
  `[0, 0, 0, 4400, 0, 4600]` with seat 3 dealt in), Then `sitAndGoFinishingPosition` is 3. The written
  session's `finishingPosition` is 3.
- Verification: acceptance `tests/table/sit-and-go-finish.acceptance.test.ts::a bot busting in the same hand as the user is not counted`

### SPEC-03: Heads-up bust → 2nd of 2
- Verifies: AC#3
- Behaviour: Given a 2-player sit-and-go (`seatSession({ gameType: 'sit-and-go', players: 2 })`) whose
  finished hand leaves the user on 0 and the bot on 3,000, When `handWrite` runs, Then `finishingPosition` is
  2 and the report's tile value is `'2nd of 2'`.
- Verification: acceptance `tests/table/sit-and-go-finish.acceptance.test.ts::a heads-up bust finishes 2nd of 2`

### SPEC-04: User wins all the chips at 9 players → 1st of 9
- Verifies: AC#4
- Behaviour: Given a 9-player sit-and-go whose finished hand leaves the user with 13,500 and every other seat
  on 0, When `handWrite` runs, Then:
  - `sitAndGoOver` is true and `finishingPosition` is 1;
  - the report's tile value is `'1st of 9'`;
  - `nextStep(nextHand(done))` is `'over'`, `dealHand` throws `RangeError('The sit-and-go is over')`, and
    `nextHandDelay(done)` is null.
- Verification: acceptance `tests/table/sit-and-go-finish.acceptance.test.ts::winning every chip at 9 players finishes 1st of 9 and deals nothing more`

### SPEC-05: No rebuy, and the end comes 1.5 s after the result unless held
- Verifies: AC#5, AC#7
- Behaviour: Given the SPEC-01 finished hand, Then:
  - `userBusted` is false, `nextStep(nextHand(done))` is not `'rebuy'`, and `rebuy(nextHand(done))` throws
    `RangeError('No rebuy: the user has chips')` (the existing cash-only guard);
  - `sitAndGoEndDelay(done)` is 1500 and `sitAndGoEndDelay(done, true)` is null;
  - `nextHandDelay(done)` is null.
  Given a running sit-and-go done hand (`[0, 1979, 1500, 1500, 1500, 2521]`) or the cash `KINGS_SHOWDOWN`,
  `sitAndGoEndDelay` is null.
- Verification: acceptance `tests/table/sit-and-go-finish.acceptance.test.ts::a finished sit-and-go offers no rebuy and ends 1500 ms after the result unless held`

### SPEC-06: A finished sit-and-go is never offered for Resume
- Verifies: AC#8, AC#6
- Behaviour: Given the SPEC-01 written session `s` (unended, `finishingPosition` 3), When
  `findPausedSession([s])` runs, Then `session` is null and `rejected` is `[]`. Given `{ ...s, endedAt }`,
  `session` is still null. Given the bot-bust record from `sitAndGoFinished([0, 1979, 1500, 1500, 1500,
  2521])` (no position), it is found. Given both, the bot-bust record is returned even when the finished one
  has a later `updatedAt`.
- Verification: acceptance `tests/table/sit-and-go-finish.acceptance.test.ts::a finished sit-and-go record is never the paused session`

### SPEC-07: Finishing position is null whenever the sit-and-go is not over
- Verifies: AC#1, AC#4
- Behaviour: `sitAndGoFinishingPosition` is null for:
  - `seatSession({ gameType: 'sit-and-go' })`;
  - `SIT_AND_GO_DEALT` (mid-hand);
  - a running sit-and-go done hand with a bot on 0;
  - cash `withFinalStacks([160, 222, 160, 160, 0, 165])`.
  For those tables `sessionRecord(...)` (and `handWrite` where done) has no `finishingPosition` key
  (`'finishingPosition' in record` is false). For an over table with `hand === null` (`nextHand(done)` of
  SPEC-01), the value equals the one from the done hand.
- Verification: unit `tests/table/sit-and-go-finish.test.ts::finishing position is null unless the sit-and-go is over`

### SPEC-08: At most one of next-deal and end delay applies
- Verifies: AC#7
- Behaviour: For each of these tables, with `hold` set to false and to true, `nextHandDelay(t, hold)` and
  `sitAndGoEndDelay(t, hold)` are never both non-null:
  - the SPEC-01 to SPEC-04 done hands;
  - a running sit-and-go done hand;
  - `KINGS_SHOWDOWN`;
  - a cash user bust `withFinalStacks([160, 222, 160, 160, 0, 165])`;
  - `SIT_AND_GO_DEALT`.
  `sitAndGoEndDelay` is null for every table whose `nextStep` is not `'done'`.
- Verification: unit `tests/table/sit-and-go-finish.test.ts::the end delay and the next-hand delay never both apply`

### SPEC-09: In the browser, a bust ends the sit-and-go and opens "3rd of 6" after 1.5 s
- Verifies: AC#1, AC#5, AC#6, AC#7, AC#8, DoD#7, DoD#8
- Behaviour: Given a seeded, resumable 6-player sit-and-go record. Seats 1–3 are on 0. Seat 4 has 4,000,
  seat 6 has 4,980 and the user (seat 5) has 20. The button is on 6, so the user posts the 20 big blind
  all-in and makes no decision, and no review panel opens. Replay words are pinned with `stubReplayWords` so
  the user loses the hand. `page.clock` is installed and paused.
  When the user resumes and the hand reaches its result ("Hand over" shown), Then:
  - after `page.clock.runFor(1400)`, there is no "Session report" heading and the table is still shown;
  - after a further `runFor(200)`, the level-1 heading "Session report" is visible. Its Result list shows
    "3rd of 6", and its text contains no `$` and no "prize" (case-insensitive);
  - no Rebuy, "Out of chips" dialog or "Deal next hand" control appeared at any point;
  - IndexedDB holds exactly one new hand record (none for a later hand). The session has
    `finishingPosition: 3`, `config.players: 6` and a string `endedAt`, and there is one report with
    `finishingPosition: 3`;
  - after Home is chosen, no "Resume session" control is shown;
  - axe (`axeWithPausedClock`) reports 0 serious or critical violations on the report;
  - every request URL starts with the app's origin.
  This runs in Chromium and WebKit.
- Verification: acceptance `e2e/sit-and-go-finish.spec.ts::a sit-and-go bust opens the Session Report with 3rd of 6 after 1.5 s and is not resumable`

### SPEC-10: In the browser, winning the last chips at 9 players opens "1st of 9"
- Verifies: AC#4, AC#8, DoD#7
- Behaviour: Given a seeded, resumable 9-player sit-and-go record. Only the user (13,490) and one bot hold chips.
  The bot has 10 chips and is on the button, so heads-up it posts the 10 small blind all-in, the hand is dealt
  out at once, and the user makes no decision. Replay words are pinned so the user wins. When the user
  resumes, the hand reaches its result and the clock runs 1500 ms, Then:
  - the "Session report" heading shows "1st of 9";
  - no further hand is dealt: once the report is shown, the stored hand records are exactly the one final hand
    (the seed has none), and the count stays 1 after another `runFor(3000)`;
  - the stored session has `endedAt` and `finishingPosition: 1`;
  - Home shows no "Resume session".
- Verification: acceptance `e2e/sit-and-go-finish.spec.ts::winning the last bot's chips at 9 players opens the Session Report with 1st of 9`

### SPEC-11: Lint, typecheck, tests, coverage and headless boundary
- Verifies: DoD#2, DoD#4, DoD#5
- Behaviour: `npm run lint`, `npm run typecheck` and `npm test` exit 0. The coverage thresholds hold. No file
  under `src/engine`, `src/bots`, `src/advice` or `src/stats` imports UI code (the existing lint boundary).
- Verification: command `npm run lint && npm run typecheck && npm test`

### SPEC-12: Golden spots, the sit-and-go playtest and all earlier tests still pass
- Verifies: DoD#3, DoD#6, DoD#1
- Behaviour: Given the finished build, Then:
  - The golden suite passes 100%.
  - The 10,000-hand sit-and-go playtest reports 0 invariant violations. It runs as a CLI command, not in
    `npm test` (standing slow-tests rule).
  - All Playwright tests pass in Chromium and WebKit.
- Verification: command `npx vitest run tests/golden && npm run playtest -- --game sng --size 6 --hands 10000 --seed 42 && npx playwright test`

### SPEC-13: CI green, story doc published, not-applicable DoD items
- Verifies: DoD#9, DoD#10, DoD#11, DoD#12
- Behaviour: Given the finished story, Then:
  - CI is green on `doit/TASK-5.7`;
  - the story doc is listed in Backlog;
  - DoD#9 does not apply (no strategy content);
  - DoD#12 does not apply: no new screen or dialog (the existing Session Report), and the offline service
    worker (E13-S07) does not exist yet.
- Verification: manual `gh run list --branch doit/TASK-5.7 --limit 1` shows success, `backlog doc list --plain` lists the TASK-5.7 doc, and the Judge confirms the diff touches no `src/advice/**`, `src/bots/**` or `tests/golden/*.json`

## 7. Edge cases
- Bot busts in the same hand as the user: SPEC-02.
- Heads-up minimum (2 players): SPEC-03. Maximum: 9 players (SPEC-04, SPEC-10). 10-player sit-and-go uses the
  same formula (SPEC-07 covers the null path; no separate item needed).
- User wins all chips: SPEC-04, SPEC-10.
- Only a bot on 0 (running sit-and-go): SPEC-05, SPEC-06, SPEC-07. No position, keeps dealing.
- Review panel open at the end: out of scope (TASK-5.8). The timer is held (SPEC-05 `hold`, A-4).
- Interruption (tab closed, or Home pressed, inside the 1.5 s): not resumable (SPEC-06, A-3).
- Leave table pressed inside the 1.5 s: the existing between-hands Leave table ends at once. The Table
  unmounts and the cleanup cancels the timer. `left` guards double calls. Not a new behaviour, so no item.
- Final write fails: A-5. The existing failure logging applies. N/A for a new item.
- Restored over record (only reachable by a hand-edited store): `nextStep` is `'over'` and nothing is dealt
  (locked TASK-5.2 test).
- Concurrency (two tabs): `endSession` already rejects a second end with ConstraintError
  (src/storage/hand-store.ts:171-176). Unchanged.

## 8. Security considerations
- Trust boundary: stored session records. `finishingPosition` is already validated by `parseSessionRecord`
  (1..players, sit-and-go only). The new `findPausedSession` filter reads only parsed records.
- No new dependencies, network calls, randomness, secrets or logging. Replay words in e2e are pinned only
  through the existing test stub.
- authn/authz and injection: N/A.

## 9. Non-functional
- No hot-path change: `sitAndGoFinishingPosition` is one filter over at most 10 seats, once per written hand.
- The report opens at 1,500 ms after the result (plus the IndexedDB end transaction). It is never earlier,
  checked by SPEC-09 with a paused clock.
- No new test goes into the every-push run with more than a handful of hands. The 10,000-hand playtest is a
  CLI command (SPEC-12).
- Coverage: the unit job runs about 10× slower. The new unit tests are pure functions with no loops over
  hands.

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run dev` then start a Sit-and-go from Game Config and play until you bust or win (or
  `npx playwright test e2e/sit-and-go-finish.spec.ts`)
- New tests:
  - `tests/table/sit-and-go-finish.acceptance.test.ts` → SPEC-01, 02, 03, 04, 05, 06
  - `tests/table/sit-and-go-finish.test.ts` → SPEC-07, 08
  - `e2e/sit-and-go-finish.spec.ts` → SPEC-09, 10
- Seeds for the e2e: build the record with `sessionRecord` from a `seatSession({ gameType: 'sit-and-go',
  players })` table with stacks, button and `handNumber` set (as `e2e/bust-continue.spec.ts:40-50` does). Find
  the pinned words by trying words in a scratch script with `dealHand` on `restoreSession(record)` until the
  wanted result comes out. Record the words and the outcome in a comment, as TASK-9.2 A-5 did.
- Judge end-to-end scenario:
  1. Run `npx playwright test e2e/sit-and-go-finish.spec.ts` (Chromium and WebKit).
  2. In `npm run dev`, start a 2-player Sit-and-go, Rapid. Play aggressively (raise or call every street)
     until it ends.
  3. Confirm about 1.5 s after the final result (when the review panel did not open) that the Session Report
     shows "1st of 2" or "2nd of 2" with no `$`.
  4. Go Home and confirm no Resume is offered. If the review panel opened on the final hand, close it, use
     Leave table, and confirm the report shows the position (A-4).

## 11. Open questions
- None.

## 12. Clarifications log
See `doit/TASK-5.7/qa.md`.
