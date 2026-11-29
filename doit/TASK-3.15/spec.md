# Spec: TASK-3.15 — Change speed during a session from the table

Status: READY (approved 2026-11-29, autopilot)
Task: TASK-3.15 · Parent/epic: TASK-3 · Requirements: REQ-011.3 · Dream: limit-holdem-trainer

## 1. Summary
A session's speed is set once on Game Config (TASK-2.11) and lives in `table.config.speed`
(`src/table/session.ts:104`). The bot step reads it when it schedules each bot action
(`src/ui/table/useTableSession.ts:239`). This story adds a Speed control to the Table screen. It shows the
current speed, and a change rewrites `table.config.speed`, so the next bot action to show uses the new pace.
The session record already copies `table.config` (`src/table/session-record.ts:144`), so the save after the
hand stores the new speed with no change to the stored format.

## 2. Scope
- In scope:
  - `withSpeed(table, speed)` in `src/table/session.ts`: the table with `config.speed` replaced.
  - `useTableSession` returns `setSpeed(speed)`, which applies `withSpeed` to the table.
  - `TableView` gains an optional `onSpeedChange` prop. When it is given, the header shows the Speed control
    (form and wording: D-3, Q-1) checked at `table.config.speed`. `Table` always passes it.
  - `SPEED_LABELS` moves to a shared `src/ui/speed-labels.ts`, used by Game Config and the Table.
  - Edits to two locked TASK-3.1 tests that assert the Table has no form fields (§5, D-4).
- Not doing:
  - Changing the Settings default speed, or what Game Config pre-selects (REQ-012.3 stays as TASK-2.11 built it).
  - An immediate session write when the speed changes. The speed is stored by the next hand write (A-2).
  - Speed-aware animations (REQ-069) and keyboard/target-size work for the control beyond native radios and
    44 px labels (TASK-3.17).
  - Any change to the hand record or to statistics. Hand records store no speed (`src/table/hand-record.ts:231-245`).
- Scope budget: files=12, lines=480

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | A change while a bot's wait is pending cancels that wait and starts it again at the new speed (fresh delay, decision requested again). The pending action is the "next bot action". | yes | It falls out of the existing effect: a new `table` reruns it and the cleanup cancels the schedule (`useTableSession.ts:233-251`). Switching to Rapid then cuts a 3 s wait at once, which is what the user wants. The bot's decision is the same, because it is seeded from the replay code and seat (TASK-6.18). | Let the pending wait finish at the old speed (needs a second, ref-held copy of the speed). |
| A-2 | The new speed is stored by the next hand write. A change during a hand is saved when that hand ends (AC#3). A change between hands is saved when the following hand ends. | yes | AC#3 asks only for the save after the hand. An extra `putSession` per click would add a second write path that has to be ordered against the hand writes. | Write the session record at once on every change. |
| A-3 | A change while a hand's result shows restarts the 1.5 s auto-deal wait. | yes | The same effect rerun restarts the timer (`useTableSession.ts:290-306`). The user is interacting at that moment, so it costs at most 1.5 s. | Keep a per-hand deadline so the deal time does not move. |
| A-4 | The control is disabled while leaving (after Leave now is confirmed), like Home and Leave table (`Table.tsx:332-341`). | yes | Bots run at 0 ms while leaving (TASK-3.18 D-4), so speed has no effect then. | Leave it enabled. |
| A-5 | `SessionRecord.config.speed` now means the speed the session is playing at, not the starting speed. Only the doc comment changes (`session-record.ts:60`). | yes | AC#3 requires the stored session to hold the new speed. Resuming then restores it through the existing `restoreSession` path (`session-record.ts:317-325`). The stored format does not change. | A separate `currentSpeed` field (a format change). |

## 3. Current system
- Speed type and list: `Speed`, `SPEEDS` (`src/table/session.ts:92-96`). Config field: `speed`
  (`session.ts:104`). Delay per bot action: `botActionDelayMs` (`session.ts:596-605`): 0 ms at Rapid, a fresh
  800–2999 ms at Realistic.
- Bot step: `useTableSession`'s effect, keyed on `table` and other values (`useTableSession.ts:219-326`). Each
  run schedules the bot action through `scheduleBotAction` (`src/table/bot-pace.ts`) with
  `botActionDelayMs(table.config.speed)` and returns its cancel as the cleanup. Leaving forces 0 ms.
- Saving: at `done` the effect calls `handWrite(table, …)` (`useTableSession.ts:252-275`).
  `handWrite` → `sessionRecord(nextHand(table))` → `config: structuredClone(table.config)`
  (`session-record.ts:139-144, 172-188`). `nextHand` keeps `config`.
- Table header: `TableView` renders `<header class="table-header">` with the header line and
  `.table-header-actions` (Home when `onHome` is given, then Leave table) (`src/ui/table/Table.tsx:328-346`).
  The header wraps (`src/ui/styles.css:635-656`). Buttons are at least 44 px tall (`styles.css:658-661`).
- Game Config's speed radios: `<div role="radiogroup" aria-labelledby="config-speed" class="config-choice">`
  with `<label><input type="radio" name="speed" value=…>Rapid|Realistic</label>`
  (`src/ui/config/GameConfigScreen.tsx:135-150`). The labels come from `SPEED_LABELS`
  (`GameConfigScreen.tsx:42`). Storyboard wording: "Speed", "Rapid", "Realistic"
  (`dreams/limit-holdem-trainer/storyboards/Config.dc.html:52-55`). The Table storyboard has no speed
  control (`storyboards/Table.dc.html` header: Settings, Leave table).
- Tests: vitest with SSR markup (`renderToString`), and Playwright in Chromium and WebKit. Every-push pace
  checks use a paused clock (`e2e/speed-choice.spec.ts:166-243`: `stepUntil`, `meterRealisticBotAction`,
  `meterRapidBotAction`, `installPausedTable`, `countWorker`). Real-time pace runs stay opt-in
  (`TLH_SLOW_TESTS=1`, `package.json` `e2e:slow`).
- Locked tests the control touches:
  - `tests/ui/table.acceptance.test.tsx:31-34` (TASK-3.1): `<Table />` markup has exactly 1 `<button>` and no
    `input|select|textarea|a|button` besides Leave table. The new radios break it.
  - `e2e/table.spec.ts:156-160` `expectNoBuyInControl` (TASK-3.1): `input, select, textarea, a` count is 0.
    The new radios break it.
  - Unaffected: `tests/ui/table-home.acceptance.test.tsx` (TASK-2.14) renders `TableView` without
    `onSpeedChange`, so its exact header regex still holds (D-2). It counts only buttons in `<Table />` and
    checks `${HOME}${LEAVE}` adjacency in `TableScreen`, and both still hold with the control placed before
    Home. `tests/ui/table-display.acceptance.test.tsx` (TASK-3.3) uses `TableView` without the prop.
    `BUTTON_NAME` in `e2e/table.spec.ts:18-19` counts only buttons, and the radios are not buttons.
- Existing code to reuse:
  - `src/ui/config/GameConfigScreen.tsx:42` → `SPEED_LABELS` (moved to `src/ui/speed-labels.ts`).
  - `src/ui/config/GameConfigScreen.tsx:135-150` → the radiogroup markup pattern.
  - `e2e/speed-choice.spec.ts` → `installPausedTable`, `countWorker`, `stepUntil`, `meterRealisticBotAction`,
    `meterRapidBotAction`, `checkOrCall`, `toActSeat` (copied, following the existing "copied from" convention).
  - `e2e/support/hand-records.ts:164-174` → `storedSessions`, `header`, `handOver`.
  - `e2e/support/paused-clock.ts:10,34,119` → `runUntil`, `runUntilMyTurn`, `axeWithPausedClock`.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | The live speed lives only in `table.config.speed`. `setSpeed` is `setTable((t) => withSpeed(t, s))`, and `withSpeed` returns `t` itself when the speed is unchanged. | A separate state/ref copy merged in at write time | One source of truth. The existing bot step and `handWrite` pick it up with no other change. | no | n/a |
| D-2 | `TableView` renders the control only when `onSpeedChange` is given, as it does Home with `onHome` (TASK-2.14 A-6). `Table` always passes it. | Always render it | Keeps the presentational `TableView` tests (TASK-2.14, TASK-3.3) valid. Every real Table screen shows the control. | no | n/a |
| D-3 | The Table's speed control is a "Speed" radio group with "Rapid" and "Realistic" (the Game Config wording and form), placed at the start of `.table-header-actions`, before Home and Leave table. Its labels are at least 44 px tall. | A native `<select>` labelled "Speed" (two taps to change); one toggle button "Speed: Rapid" (other option not visible, adds a button to the locked button counts) | Same wording and form as Game Config (`GameConfigScreen.tsx:135-150`) and the storyboard (`Config.dc.html:52-55`). Both options are visible and one tap changes the speed. It adds no button, so the button counts hold. | yes | Approved by Q-1 (autopilot, recommended option, 2026-11-29) |
| D-4 | Edit the two TASK-3.1 locked assertions so that the only form fields allowed are the two Speed radios. Everything else they assert is kept (§5 "Locked-test edits"). Before the build, the orchestrator runs `doit.py unlock TASK-3.1 tests/ui/table.acceptance.test.tsx --reason "TASK-3.15 D-3/D-4: set aside the Speed radiogroup like Leave table; 1-button count kept"` and `doit.py unlock TASK-3.1 e2e/table.spec.ts --reason "TASK-3.15 D-3/D-4: expectNoBuyInControl allows exactly the 2 Speed radios; select/textarea/a stay 0, BUTTON_NAME unchanged"`, and notes both unlocks on TASK-3.1 | Leave them alone (impossible: they forbid any form field) | Their intent (TASK-3.1: no buy-in control) is kept. Precedent: TASK-1.40 D-1, TASK-1.47 D-2 | yes | Approved by Q-2 (autopilot, recommended option, 2026-11-29; unlocks recorded under TASK-3.1) |

## 5. Design

### Files to create / modify
- `src/table/session.ts` — add `withSpeed`.
- `src/table/session-record.ts` — doc comment on `config` (A-5).
- `src/ui/table/useTableSession.ts` — return `setSpeed`. Update the doc comment.
- `src/ui/table/Table.tsx` — `TableViewProps.onSpeedChange`, the header control, `Table` wiring.
- `src/ui/speed-labels.ts` — new: `SPEED_LABELS`.
- `src/ui/config/GameConfigScreen.tsx` — import `SPEED_LABELS` from the new module.
- `src/ui/styles.css` — `.table-speed` styles (labels at least 44 px tall).
- `tests/table/table-speed.test.ts` — new unit tests (SPEC-01, SPEC-02).
- `tests/ui/table-speed.acceptance.test.tsx` — new markup tests (SPEC-03).
- `e2e/table-speed.spec.ts` — new Playwright tests (SPEC-04, SPEC-05, SPEC-06).
- `tests/ui/table.acceptance.test.tsx` — locked edit (D-4).
- `e2e/table.spec.ts` — locked edit (D-4).

### Locked-test edits (D-4, approved by Q-2)
The orchestrator runs both unlocks (D-4) before the builder starts. The builder changes only these lines:
- `tests/ui/table.acceptance.test.tsx:31-34`: before the "no other control" regex, strip the Speed radiogroup
  (`<div role="radiogroup" aria-labelledby="table-speed"…</div>`) the same way Leave table is stripped. The
  1-button count and every other assertion stay as they are.
- `e2e/table.spec.ts:156-160` (`expectNoBuyInControl`): `select, textarea, a` count stays 0. `input` must
  match exactly the 2 radios inside the radiogroup named "Speed". `BUTTON_NAME` is unchanged.

### Components, interfaces and data
- `export function withSpeed(table: TableState, speed: Speed): TableState` returns `table` itself when
  `table.config.speed === speed`. Otherwise it returns `{ ...table, config: { ...table.config, speed } }`.
  Every other field is kept by reference. It never throws (the type limits `speed` to `SPEEDS`).
- `useTableSession(...)` adds to its result `setSpeed: (speed: Speed) => void`, a stable `useCallback` doing
  `setTable((t) => withSpeed(t, speed))`. It works at any step, including mid-hand and between hands. While
  leaving it is a no-op (`leavingRef.current`).
- `TableViewProps` adds
  `readonly onSpeedChange?: (speed: Speed) => void; /** The Speed control is rendered only when given (D-2). */`.
- Header markup (D-3, approved by Q-1). This goes inside `.table-header-actions`, before Home:
  ```html
  <div role="radiogroup" aria-labelledby="table-speed" class="table-speed">
    <span id="table-speed">Speed</span>
    <label><input type="radio" name="table-speed" value="rapid" checked/>Rapid</label>
    <label><input type="radio" name="table-speed" value="realistic"/>Realistic</label>
  </div>
  ```
  `checked` is set from `table.config.speed`. `onChange` calls `onSpeedChange(value)`. The inputs are
  `disabled` while `leaving` (A-4). The options come from `SPEEDS` in order, with labels from `SPEED_LABELS`.

### Rules and algorithms
- Takes effect from the next bot action:
  - Rapid → Realistic on the user's turn: the user acts, and the next bot step draws
    `botActionDelayMs('realistic')` (800–2999 ms).
  - Realistic → Rapid while a bot's 0.8–3.0 s wait is pending: the effect reruns, the old schedule is
    cancelled, and a 0 ms schedule starts (A-1). That action shows within the fake-step cap of the click.
    Later bot actions follow each other within 300 ms.
- Storing: the hand write after the change carries `config.speed` as the new value (A-2). Resuming that
  session restores the speed, and the control shows it.

### Error handling and configuration
- No new errors. A failed hand write is handled as today (`useTableSession.ts:271-273`).

## 6. Behaviour specification

### SPEC-01: withSpeed replaces only the speed
- Verifies: AC#1, AC#2, DoD#1, DoD#5
- Behaviour: Given `t = seatSession()` (speed `'rapid'`), When `withSpeed(t, 'realistic')`, Then the result's
  `config` equals `{ ...t.config, speed: 'realistic' }`, and every other `TableState` field is the same
  reference as in `t`. `withSpeed(t, 'rapid')` returns `t` itself (`toBe`). Given a dealt mid-hand table
  (`FLOP_BET` from `tests/support/table-scenarios.ts`), `withSpeed(FLOP_BET, 'realistic').hand` is
  `FLOP_BET.hand`, and `nextStep` is unchanged. `botActionDelayMs(withSpeed(t,'realistic').config.speed, () => 0)`
  is 800.
- Verification: unit `tests/table/table-speed.test.ts::withSpeed replaces only the speed and keeps the hand`

### SPEC-02: The save after the hand holds the changed speed
- Verifies: AC#3, DoD#1
- Behaviour: Given a done hand at Rapid (`SHOWDOWN`, whose config speed is `'rapid'`), When
  `handWrite(withSpeed(SHOWDOWN, 'realistic'), meta)` runs with a valid 32-hex session id and dates, Then
  `session.config.speed === 'realistic'`, and
  `restoreSession(session).config.speed === 'realistic'` (round trip through `parseSessionRecord`). The same
  holds for `'realistic'` → `'rapid'` on a Realistic table.
- Verification: unit `tests/table/table-speed.test.ts::the session written after the hand holds the changed speed`

### SPEC-03: TableView shows the Speed control at the current speed only when onSpeedChange is given
- Verifies: AC#1, AC#2, DoD#1
- Behaviour: Given `renderToString(<TableView table={FLOP_BET} onAct onLeave onSpeedChange />)`, Then the
  header holds exactly one `role="radiogroup"` named by a visible "Speed" label. It has two
  `type="radio"` inputs with values `['rapid','realistic']` and labels `Rapid`, `Realistic`, and only
  `rapid` is `checked`. With `withSpeed(FLOP_BET,'realistic')` only `realistic` is checked. With `leaving`
  both inputs are `disabled`. Without `onSpeedChange` the markup has no `radiogroup` and no `<input`.
  `renderToString(<Table />)` contains the control.
- Verification: acceptance `tests/ui/table-speed.acceptance.test.tsx::the table header shows the speed control at the current speed`

### SPEC-04: Switching Rapid → Realistic mid-hand makes the next bot actions wait 0.8–3.0 s
- Verifies: AC#1, DoD#1, DoD#7, DoD#8
- Behaviour: Given the app on a paused clock (`installPausedTable`, pinned words `[0x9e3779b9,1,2,3]`), a
  session started from Game Config at Rapid, and hand 1 at the user's turn (seat 5), Then the Table's Speed
  radio "Rapid" is checked. When the user checks "Realistic", Then "Realistic" is checked, and axe reports no
  serious or critical violations (`axeWithPausedClock`). When the user checks or calls, Then each of the next
  3 bot actions passes `meterRealisticBotAction`: it does not show at 799 fake ms (with its reply in), and it
  shows by 3000. The user's turns in between are played by check/call, and hand ends are crossed. Every
  request goes to the app's own origin.
- Verification: acceptance `e2e/table-speed.spec.ts::switching to realistic on the table makes the next bot actions wait 0.8 to 3.0 s`

### SPEC-05: Switching Realistic → Rapid shows the pending and later bot actions at once
- Verifies: AC#2, DoD#1, DoD#7
- Behaviour: Given a session started at Realistic on a paused clock and hand 1 at the user's turn, When the user
  checks or calls, and then, before any fake time passes, checks "Rapid", Then the pending bot action shows
  within 100 fake ms of the click (A-1). Each of the next 5 bot actions then passes `meterRapidBotAction`
  (shown before 100 fake ms, and never after its request has been posted).
- Verification: acceptance `e2e/table-speed.spec.ts::switching to rapid on the table shows the next bot actions within 300 ms`

### SPEC-06: The stored session holds the new speed after the hand
- Verifies: AC#3, DoD#1
- Behaviour: Given SPEC-04's flow (switched to Realistic during hand 1), When hand 1 completes, Then the stored
  session for that session id (`storedSessions`) has `handsPlayed: 1` and `config.speed: 'realistic'`. Its
  start record had `'rapid'`.
- Verification: acceptance `e2e/table-speed.spec.ts::the session saved after the hand holds the speed chosen on the table`

### SPEC-07: Locked TASK-3.1 checks still forbid any buy-in control
- Verifies: DoD#1, DoD#2
- Behaviour: `tests/ui/table.acceptance.test.tsx`: the 1-button count stays. The "no other control" check
  first removes the Speed radiogroup (`<div role="radiogroup" aria-labelledby="table-speed"…</div>`) as it
  already removes Leave table, then asserts no `input|select|textarea|a|button`. `e2e/table.spec.ts`
  `expectNoBuyInControl`: `select, textarea, a` count 0, and `input` matches exactly the 2 Speed radios
  (`radiogroup` named "Speed" holds 2 `radio`). Every button still matches `BUTTON_NAME`.
- Verification: acceptance `tests/ui/table.acceptance.test.tsx::seated table shows names and buy-in stacks and no buy-in control`

### SPEC-08: Lint, typecheck, tests, coverage and headless boundary
- Verifies: DoD#2, DoD#4, DoD#5
- Behaviour: All pass with zero errors. Coverage thresholds hold. `withSpeed` stays in `src/table` and imports
  nothing from `src/ui`.
- Verification: command `npm run lint && npm run typecheck && npm test`

### SPEC-09: Playtest stays clean
- Verifies: DoD#6
- Behaviour: No engine, bot or advice code changes. The 10,000-hand playtest still reports zero violations.
- Verification: command `npm run playtest -- --hands 10000 --seed 42`

### SPEC-10: CI green and story documentation published
- Verifies: DoD#10, DoD#11
- Behaviour: CI is green on `doit/TASK-3.15`. A Backlog doc for the story exists.
- Verification: manual CI run on branch `doit/TASK-3.15` and `backlog doc list --plain`

### SPEC-11: Not-applicable DoD items
- Verifies: DoD#3, DoD#9, DoD#12
- Behaviour: No strategy text (DoD#9). No golden-spot change (DoD#3 still passes in `npm test`). No new screen
  or dialog (DoD#12).
- Verification: manual Judge confirms the diff adds no strategy content and no screen or dialog

## 7. Edge cases
- Same speed picked again: `withSpeed` returns the same table, so nothing reruns (SPEC-01).
- Change while a bot wait is pending: SPEC-05 (A-1).
- Change between hands: covered by A-2 and A-3. Same code path as SPEC-02.
- Change while leaving: disabled (SPEC-03, A-4).
- Change while the Leave-now dialog is open: the effect is paused (`paused`), and the new speed applies after
  Cancel. No extra handling is needed.
- Resumed session: speed comes from the stored config (SPEC-02 round trip).
- Invalid speed: impossible through the typed radios. Stored records are validated as today
  (`session.ts:385`).

## 8. Security considerations
No new trust boundary, input, dependency, secret, randomness or network use (SPEC-04 checks the request
origins). The Realistic delay keeps its CSPRNG draw (`session.ts:590-593`).

## 9. Non-functional
- REQ-011.1/.2 pace after a switch is measured on a paused clock in every push (SPEC-04, SPEC-05). No new
  real-time test is added. The existing opt-in runs cover the real-time pace.
- The control's labels are at least 44 px tall (style rule). TASK-3.17 measures them.

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run e2e -- e2e/table-speed.spec.ts e2e/table.spec.ts e2e/speed-choice.spec.ts`
- New tests:
  - `tests/table/table-speed.test.ts` → SPEC-01, SPEC-02
  - `tests/ui/table-speed.acceptance.test.tsx` → SPEC-03
  - `e2e/table-speed.spec.ts` → SPEC-04, SPEC-05, SPEC-06
- Judge's end-to-end scenario:
  1. `npm test`: SPEC-01 to SPEC-03 and SPEC-07 pass.
  2. `npm run e2e -- e2e/table-speed.spec.ts e2e/table.spec.ts e2e/speed-choice.spec.ts e2e/home-control.spec.ts`
     passes in Chromium and WebKit.
  3. `npm run dev`: start a game at Rapid. On your turn pick Realistic in the table header and act. Bots now
     pause about 1–3 s each. Pick Rapid while a bot is waiting, and its action shows at once.
  4. Mutation checks. Revert each after confirming:
     - Make `setSpeed` a no-op: SPEC-04, SPEC-05 and SPEC-06 fail.
     - Have `sessionRecord` write `initialTable.config` instead of the table's config: SPEC-02 and SPEC-06 fail.

## 11. Open questions
None. Q-1 → D-3 and Q-2 → D-4 (both autopilot, recommended option, 2026-11-29).

## 12. Clarifications log
See `doit/TASK-3.15/qa.md`.
