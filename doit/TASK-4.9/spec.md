# Spec: TASK-4.9 — See my session's playing time and hands-per-hour pace in the header

Status: READY (approved 2026-12-01)
Task: TASK-4.9 · Parent/epic: TASK-4 · Requirements: REQ-072 (.1, .2; .3 is TASK-10.11) · Dream: limit-holdem-trainer

## 1. Summary
The Table header gets a session clock: the session's playing time and, once 10 hands are complete, its
hands-per-hour pace. The time counts only while the Table is shown, so time paused at Home or with the app
closed is left out. It is stored with the session record after every hand, and a resumed session carries on
from the stored value instead of the wall clock. The clock sits on a second, smaller line under the existing
header line. The header bar doesn't get taller, the header line text doesn't change, and the approved visual
baselines stay as they are.

## 2. Scope
- In scope:
  - `src/table/session-clock.ts` (new, headless, pure): clock state and arithmetic, hands completed, pace, text.
  - `src/table/session-record.ts`: an optional `playingMs` field on `SessionRecord`, written when the caller
    gives it, validated by `parseSessionRecord`. No DB version bump.
  - `src/ui/table/useSessionClock.ts` (new): the running clock of the mounted Table (monotonic
    `performance.now()`), stopped while the page is hidden (Q-4) and on unmount.
  - `src/ui/table/SessionClock.tsx` (new): the header clock line, which re-renders itself once a second.
  - `src/ui/table/useTableSession.ts`: owns the clock, starts it from `resume.playingMs`, and writes `playingMs`
    with the start record and every hand write.
  - `src/ui/table/Table.tsx`: an optional `clock` slot in `TableView`'s header, filled by `Table`.
  - `src/ui/App.tsx`: Resume passes the stored `playingMs`.
  - `src/ui/styles.css`: two new rules (`.table-header-info`, `.table-clock`).
  - `tests/ui/table-copy.ts`: the new copy entry (its maintenance rule, `tests/ui/table-copy.ts:3-4`).
  - New tests: headless unit and acceptance tests, a happy-dom acceptance test, and a Playwright spec.
- Not doing:
  - No Session Report time or pace (REQ-072.3 is TASK-10.11, which reads the stored `playingMs`).
  - No clock pause for a Settings overlay (REQ-050.8 is TASK-12.3).
  - No write on Home, Back, reload, error or hide (Q-3). Home stays "pauses to Home, writing nothing"
    (`src/ui/App.tsx:328`).
  - No DB version bump and no migration step (`src/storage/migrations.ts` unchanged; Q-2).
  - No change to `headerText` / `.table-header-line` text or CSS, to hand records, to the engine, bots, advice,
    stats or playtest code, or to the report.
  - No change to the visual baselines (`e2e/table.visual.spec.ts-snapshots/*`): the scene renders `TableView`
    without a clock (§3).
  - No edit to any earlier task's test, locked or not, except the copy list `tests/ui/table-copy.ts` (not
    locked). No unlock is needed (§3).
- Scope budget: files=13, lines=1100

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | "Time at the table" = while the Table screen is mounted (and the page is visible, Q-4). The clock starts when the Table mounts and stops when it unmounts (Home, Back, Leave, error, reload, close). It keeps running on the user's turn, while the review panel or badge is held, and while the Leave, save-failed or bust dialog is open. | yes | REQ-072.1 leaves out only paused time. All of these are time at the table. | Stop while the review is open or a dialog is up |
| A-2 | Pace = hands completed ÷ the current elapsed time, recomputed with each display refresh and rounded to the nearest whole number (`Math.round`). "Hands completed" includes the hand whose result is showing: `handNumber − 1`, plus 1 while the hand is done (`nextStep === 'done'`). An abandoned hand is never counted (REQ-004.6). | yes | Matches REQ-072.2 literally. AC#5 gives 120 and AC#6 gives 100. | Freeze the pace at the last hand's end |
| A-3 | A session stored before this change has no `playingMs`. It resumes at 0:00 (its earlier time is unknown), and its pace is worked out the same way. So right after such a resume the pace can be very high until time builds up. This is a one-time effect of the upgrade. | yes | No extra state or migration. Only sessions paused before the release are affected. | Hide the pace for such sessions; estimate from `updatedAt − startedAt` |
| A-4 | A stored `playingMs` that is present but not a whole number ≥ 0 makes `parseSessionRecord` reject the record (`Invalid session record: playingMs`), like every other field. | yes | Same rule as the other numeric fields (`src/table/session-record.ts:253-257`). | Read an invalid value as 0 |
| A-5 | `playingMs` is whole milliseconds (`Math.floor` of the monotonic total). The start record stores `playingMs: 0`. A retried hand write stores the value taken when the hand finished (with `completedAt`). | yes | Whole numbers fit `isWhole` validation (`src/table/hand-record.ts:165-171`). A retry writes exactly what the first attempt would have (TASK-13.3 A-4). | Seconds; time of the retry |
| A-6 | The display refreshes once a second from a self-contained `SessionClock` component, so the rest of the Table doesn't re-render. After a hand completes, the pace can take up to 1 s to appear or change. | yes | Keeps the Table's render cost the same. | Re-render the whole Table each second |
| A-7 | The clock line is plain text with no live region or role. A `role="status"` would collide with the result locator (`e2e/support/table-locators.ts:9`) and would announce every second. | yes | Screen readers read it on demand. | `role="timer"` |
| A-8 | A test seam: `TableSessionOptions.clockNow?: () => number` (default `() => performance.now()`), as with `newCode` and `handStore`. | yes | Makes happy-dom tests deterministic without relying on which timers Vitest fakes. | Fake `performance` globally |

## 3. Current system
- Header: `TableView` renders `<header class="table-header"><p class="table-header-line">{model.header}</p>
  <div class="table-header-actions">…</div></header>` (`src/ui/table/Table.tsx:472-508`). `model.header` comes
  from `headerText` (`src/table/table-view.ts:84-102`). CSS is `.table-header` (flex, wrap, gap 12px, padding
  4px 16px) and `.table-header-line` (15px, 600) (`src/ui/styles.css:653-675`). The Speed radios and the Home
  and Leave buttons are 44px tall (`src/ui/styles.css:684-720`), so they set the bar's height.
- `Table` (`src/ui/table/Table.tsx:676-850`) calls `useTableSession` and passes everything to `TableView`.
  `TableScreen` wraps `Table` (`src/ui/table/TableScreen.tsx`).
- Session flow: `useTableSession` (`src/ui/table/useTableSession.ts`) writes the start record at mount unless
  resumed (`:226-235`). At each `'done'` step it captures `completedAt: new Date()` into `lastHand` and calls
  `handWrite` (`:256-273`, `:302-318`). A retry rewrites `lastHand` as it was (`:425-434`). `ResumedSession` is
  `{table, sessionId, startedAt, observed?}` (`:79-85`). App's `resume` builds it from the parsed record
  (`src/ui/App.tsx:342-360`).
- Home: `goHome` "pauses to Home, writing nothing (A-1)" (`src/ui/App.tsx:328-332`). Leave → the `ending`
  screen → `endSession`. `ended()` re-puts the stored value with `...value` (`src/storage/hand-store.ts:248-252`),
  so an extra field survives the end of the session.
- Record: `SessionRecord` (`src/table/session-record.ts:56-87`), `sessionRecord(table, meta, counts?)`
  (`:150-181`), `handWrite(table, meta, decisions?, counts?)` (`:194-215`), and `parseSessionRecord`, which
  ignores unknown properties and validates each known one (`:238-298`). `observed` was added in TASK-8.6 the
  same way (optional, written only when given, validated when present) with no version bump.
- Hands: `nextStep` (`src/table/session.ts:577-585`). `handNumber` is the current or next hand. A restored
  table has `handNumber = handsPlayed + 1` and no hand (`src/table/session-record.ts:356-376`).
- Headless boundary: `src/table/**` may not use browser globals (`tools/lint/headless-boundary.js`) and needs
  ≥ 90 % line coverage (`vite.config.ts:20-23`). React hooks lint applies to `src/ui/**` (`eslint.config.js:33`).
- E2E: Chromium and WebKit projects at 1280×720 (`playwright.config.ts:13-16`). The paused page clock fakes
  `Date` and `performance.now()` (`e2e/support/paused-clock.ts:5-8`). Helpers: `seedStoredSessions`,
  `storedSessions`, `playToResult`, `advanceToHand` (`e2e/support/hand-records.ts`), `runUntilMyTurn`,
  `axeWithPausedClock` (`e2e/support/paused-clock.ts`). There is a wide-font stand-in pattern
  (`e2e/sit-and-go-level-header.spec.ts:22-26`).
- Existing tests that pin the header markup, its text, its layout, stored session records or visual baselines.
  **None needs an edit or an unlock**:
  - `tests/ui/table-home.acceptance.test.tsx` (TASK-2.14, locked): exact `TableView` header markup
    `^<p class="table-header-line">…</p><div class="table-header-actions">…</div>$`, and `<Table />` has 7
    buttons. It holds because `TableView` renders the old markup when no `clock` is given (D-2), and the clock
    adds no button.
  - `tests/ui/table-display.acceptance.test.tsx` (TASK-3.3, locked) and `tests/ui/table-speed.acceptance.test.tsx`
    (TASK-3.15, locked) use `TableView` without a clock. `table-speed`'s `<Table />` check only reads the
    radiogroup.
  - `tests/ui/table.acceptance.test.tsx` (`<Table />`, `<TableScreen>`): checks controls and seats only. The
    clock line is text, not a control.
  - `tests/ui/english-copy.acceptance.test.tsx` (TASK-3.19, locked): the `seated` scene renders `<TableScreen>`,
    so `Played 0:00` appears. It passes once `tests/ui/table-copy.ts` (not locked) gets the `clock` entry, the
    `{clock}` placeholder and `'clock'` in `SCENE_COPY.seated`, as its maintenance rule requires.
  - `e2e/sit-and-go-level-header.spec.ts` (TASK-5.5, locked): the longest header line must stay on one row,
    unclipped, sharing a row with the actions, at 1280×720 with default and wide fonts. The clock sits in a
    column under the line (D-2), so the line keeps its width and the bar keeps its height. SPEC-09 checks the
    same layout with the clock present.
  - Layout specs that keep seats clear of `.table-header` or fit 1280×720 all hold because the bar's height is
    unchanged (SPEC-09): `e2e/branded-table.spec.ts` (TASK-3.16, locked), `e2e/seat-chips.spec.ts` (TASK-4.5,
    locked) and `e2e/responsive-table.spec.ts` (TASK-3.6, locked, slow). `e2e/table-speed.spec.ts` (TASK-3.15)
    and `e2e/table-motion.spec.ts` (TASK-4.6) only locate the Speed radios inside `.table-header`.
  - Every e2e spec that reads `.table-header-line` text (`header()` helpers) is unaffected: that element's text
    doesn't change.
  - `e2e/table.visual.spec.ts` (TASK-4.4, locked) and its four baselines in
    `e2e/table.visual.spec.ts-snapshots/`: the scene renders `TableView` from `e2e/support/table-scenes.tsx`
    with no `clock`, and the new CSS only matches new classes. So the baseline is unchanged, and the Visual
    workflow doesn't need to produce new Linux baselines. `e2e/cards.visual.spec.ts` is unaffected.
  - Stored-session equality checks around a pause, reload, error or kill all hold because nothing is written
    then (Q-3): `e2e/history.spec.ts` (TASK-2.14/2.20, locked), `e2e/home-control.spec.ts` (TASK-2.14, locked),
    `e2e/error-recovery.spec.ts` (TASK-11.15/13.1, locked), `e2e/new-game-confirm.spec.ts` (TASK-2.7, locked),
    `e2e/session-records.spec.ts` (TASK-3.10, locked; it also checks `parseSessionRecord(start)).toBe(start)`,
    which holds with `playingMs: 0`) and `e2e/session-kill.spec.ts` (slow).
  - Headless tests that call `sessionRecord`/`handWrite` without `playingMs` get records with no new field,
    unchanged (`tests/storage/*`, `tests/table/*`; e.g. `tests/storage/session-records.acceptance.test.ts`,
    TASK-3.10, locked).
- Existing code to reuse:
  - `src/table/session.ts` → `nextStep`, `seatSession`, `dealHand`, `nextHand`, `TableState`.
  - `src/table/session-record.ts` → `sessionRecord`, `handWrite`, `parseSessionRecord`, `restoreSession`,
    `invalid`/`whole` helpers.
  - `src/table/hand-record.ts` → `isWhole`.
  - `e2e/support/paused-clock.ts` → `installPausedClock`, `runUntilMyTurn`, `axeWithPausedClock`.
    `e2e/support/hand-records.ts` → `seedStoredSessions`, `storedSessions`, `playToResult`, `advanceToHand`,
    `header`. `e2e/support/table-locators.ts` → `box`, `expectSeatsFit`, `seatItems`, `yourActions`.
    `e2e/support/table-harness-bundle.ts` → `stubReplayWords`.
  - `tests/support/table-scenarios.ts` → `userTableAfter`, `SCENARIO_CODE` (finished-hand tables for `handWrite`).
  - The happy-dom `createRoot`/`act`/fake-timer pattern of `tests/ui/banter-cap.acceptance.test.tsx` (copy
    the pattern; don't import from a locked file).

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | The clock arithmetic, pace and text live in a pure module `src/table/session-clock.ts`, with `now` passed in. Only `useSessionClock` reads `performance.now()` and `document`. | One hook doing everything | Headless, fully unit-testable, 90 % coverage area. Same split as banter. | no | n/a |
| D-2 | `TableView` gets an optional `clock?: React.ReactNode`. When it's given, the header renders `<div class="table-header-info"><p class="table-header-line">…</p>{clock}</div>` in place of the bare line. When it's absent, the markup is byte-identical to today's. `Table` always passes `<SessionClock …/>`. The info block is a column (line, then the 13px clock), which is shorter than the 44px controls, so the bar's height and the line's width don't change. | Append to the header line text (breaks every `.table-header-line` text check); a third flex item in the row (overflows the longest sit-and-go header with the wide font) | Keeps the locked header and visual tests green and fits 1280×720. | no | n/a |
| D-3 | Stored format: `SessionRecord.playingMs?: number` (whole ms ≥ 0), written by `sessionRecord` when `meta.playingMs` is given. The app always gives it. Absent means 0 (sessions stored before this change). No DB version bump or migration. | Version bump with a migration writing 0 (irreversible, stops autopilot); store seconds | Same pattern as `observed` (TASK-8.6). Old app builds ignore the field and new builds read old records. | yes | user (Q-2 (a), auto-accepted 2026-12-01) |
| D-4 | `playingMs` is written only with the start record (0) and each hand's write (its value when the hand finished). No write on Home, Back, hide or close. Time spent in an unfinished hand, or since the last hand, is lost when the session is paused, just as the unfinished hand is (REQ-004.2). | Also write on Home and on hide/close (the task note) | Home "writes nothing" (`src/ui/App.tsx:328`), pinned by locked `e2e/home-control.spec.ts` and `e2e/history.spec.ts`. A write racing Leave's `endSession` could drop `endedAt`. | yes | user (Q-3 (a), auto-accepted 2026-12-01) |
| D-5 | The clock stops while `document.visibilityState === 'hidden'` (another tab, minimised window, app hidden) and restarts when visible. | Keep counting while hidden | The user isn't at the table, and hours in a background tab would wreck the pace. | yes | user (Q-4 (a), auto-accepted 2026-12-01) |
| D-6 | Text: `Played <time>` with fewer than 10 hands complete, and `Played <time> · <n> hands/hr` from 10 on. `<time>` is `m:ss` under an hour and `h:mm:ss` from an hour, floored to whole seconds (e.g. `0:00`, `5:00`, `20:00`, `1:02:03`, `10:00:00`). | `5:00 · 120 hands/hr` (no label); `Time 5:00 · Pace 120/hr`; whole minutes `Played 5 min · 120 hands/hour` | Short, English, matches the header's ` · ` separator and the E12 story's "shows 12:00". | yes | user (Q-1 (a), auto-accepted 2026-12-01) |

## 5. Design

### Files to create / modify
- `src/table/session-clock.ts` — new: clock state, `handsCompleted`, `handsPerHour`, `clockText`, `sessionClockText`
- `src/table/session-record.ts` — `playingMs` on `SessionRecord`, `SessionMeta`, `handWrite` meta; validation
- `src/ui/table/useSessionClock.ts` — new: running clock hook (monotonic, visibility, unmount)
- `src/ui/table/SessionClock.tsx` — new: the header clock line, self-refreshing each second
- `src/ui/table/useTableSession.ts` — owns the clock; `resume.playingMs`; `clockNow` option; `playingMs` in writes; returns `elapsedMs`
- `src/ui/table/Table.tsx` — `clock` slot in `TableView`; `Table` passes `<SessionClock>`
- `src/ui/App.tsx` — Resume passes `playingMs: record.playingMs ?? 0`
- `src/ui/styles.css` — `.table-header-info`, `.table-clock`
- `tests/ui/table-copy.ts` — `clock` copy entry, `{clock}` placeholder, `'clock'` in `SCENE_COPY.seated`
- `tests/table/session-clock.test.ts` — new: SPEC-07, SPEC-08
- `tests/table/session-clock.acceptance.test.ts` — new: SPEC-05 (headless)
- `tests/ui/session-clock.acceptance.test.tsx` — new: SPEC-06
- `e2e/session-clock.spec.ts` — new: SPEC-01, SPEC-02, SPEC-03, SPEC-04, SPEC-05 (in-app), SPEC-09

### Components, interfaces and data
`src/table/session-clock.ts` (no React, DOM or browser globals):
```ts
/** Pace is shown once this many hands are complete (REQ-072.2). */
export const PACE_MIN_HANDS = 10;
/** Playing time so far: `baseMs` banked, plus (now − since) while running. since === null: stopped. */
export interface SessionClock { readonly baseMs: number; readonly since: number | null }
/** A stopped clock at `baseMs` (whole ms ≥ 0, else RangeError('Invalid playing time')). */
export function clockAt(baseMs: number): SessionClock;
/** Running from `now`; unchanged if already running. */
export function startClock(clock: SessionClock, now: number): SessionClock;
/** Stopped with the elapsed time banked (floored to whole ms); unchanged if already stopped. */
export function stopClock(clock: SessionClock, now: number): SessionClock;
/** Whole ms: floor(baseMs + max(0, now − since)) while running, else baseMs. */
export function elapsedMs(clock: SessionClock, now: number): number;
/** handNumber − 1, plus 1 while the hand is done (nextStep === 'done' and hand !== null) (A-2). */
export function handsCompleted(table: TableState): number;
/** null if hands < PACE_MIN_HANDS or ms <= 0; else Math.round(hands × 3,600,000 ÷ ms). */
export function handsPerHour(hands: number, ms: number): number | null;
/** "m:ss" under 1 h, "h:mm:ss" from 1 h; floored to whole seconds; ms < 0 reads as 0. */
export function clockText(ms: number): string;
/** "Played 5:00", or "Played 5:00 · 120 hands/hr" once handsPerHour is non-null (D-6). */
export function sessionClockText(ms: number, hands: number): string;
```
`src/table/session-record.ts`:
- `SessionRecord.playingMs?: number`: "Whole ms of playing time when this record was written (REQ-072.1,
  TASK-4.9); absent in records stored before TASK-4.9, read as 0."
- `SessionMeta.playingMs?: number`. `sessionRecord` writes `playingMs` iff given. It throws `Invalid session
  record: playingMs` unless the value is a whole number ≥ 0. It's placed after `nextBotId` and before
  `observed` (key order doesn't matter to readers).
- `handWrite` meta gains `playingMs?: number`, passed to the session record.
- `parseSessionRecord`: if `Object.hasOwn(record, 'playingMs')`, then `whole(record.playingMs, 'playingMs', 0)`.

`src/ui/table/useSessionClock.ts`:
```ts
/** The mounted Table's playing time (D-1, D-5): starts at `initialMs`, runs while mounted and the page is
 *  visible. Returns a stable function reading the current whole-ms total. */
export function useSessionClock(initialMs: number, now?: () => number): () => number;
```
- Holds a `SessionClock` in a ref (`clockAt(initialMs)`). Effect (mount): `startClock` unless
  `document.visibilityState === 'hidden'`. It adds a `visibilitychange` listener (hidden → `stopClock`, visible
  → `startClock`). Cleanup: `stopClock` and remove the listener. StrictMode's double mount banks 0 ms.
- Before the effect (and in SSR) it reads `initialMs`.

`src/ui/table/SessionClock.tsx`:
```tsx
export function SessionClock(props: { readonly elapsedMs: () => number; readonly hands: number }): React.JSX.Element;
// <p className="table-clock">{sessionClockText(ms, hands)}</p>
```
- `ms` is state, initialised from `elapsedMs()` and refreshed every 1000 ms by `setInterval` (cleared on unmount).
  `hands` comes from props, so the pace text changes on the next render after a hand completes (≤ 1 s, A-6).

`src/ui/table/useTableSession.ts`:
- `ResumedSession.playingMs?: number` (default 0). `TableSessionOptions.clockNow?: () => number` (A-8).
- `const elapsedMs = useSessionClock(resume?.playingMs ?? 0, clockNow)`.
- Start record meta: `playingMs: 0`. `HandToWrite` gains `playingMs`, set to `elapsedMs()` next to
  `completedAt` at the `'done'` step. `writeHand` passes it to `handWrite`.
- The return value gains `elapsedMs: () => number`.

`src/ui/table/Table.tsx`: `TableViewProps.clock?: React.ReactNode` (D-2). `Table` passes
`clock={<SessionClock elapsedMs={elapsedMs} hands={handsCompleted(table)} />}`.

`src/ui/App.tsx` `resume`: adds `playingMs: record.playingMs ?? 0` to the `resume` object.

`src/ui/styles.css` (new classes only):
- `.table-header-info { display: flex; flex-direction: column; min-width: 0; }`
- `.table-clock { margin: 0; font-size: 13px; line-height: 1.2; color: #a7aeb8; font-variant-numeric: tabular-nums; }`
  (`#a7aeb8` on `#1a1d22` is the app's existing muted text and passes axe contrast.)

### Rules and algorithms
- Elapsed (A-1, D-5): a new session starts at 0. A resumed one starts at the stored `playingMs`. The clock runs
  from mount while visible. Example: 15 min played, then Home (the stored value is the last hand's, D-4), 1 h
  away, Resume. The clock continues from the stored value, and the hour isn't counted.
- Pace (A-2): `handsPerHour(10, 300_000) = 120`. `handsPerHour(50, 1_800_000) = 100`.
  `handsPerHour(9, 300_000) = null`. `handsPerHour(10, 0) = null`. `handsPerHour(30, 1_200_000) = 90`.
  `handsPerHour(11, 360_000) = 110`.
- Text (D-6): `clockText(0) = "0:00"`, `clockText(299_999) = "4:59"`, `clockText(300_000) = "5:00"`,
  `clockText(3_599_999) = "59:59"`, `clockText(3_600_000) = "1:00:00"`, `clockText(3_723_000) = "1:02:03"`,
  `clockText(36_000_000) = "10:00:00"`. `sessionClockText(300_000, 9) = "Played 5:00"`.
  `sessionClockText(300_000, 10) = "Played 5:00 · 120 hands/hr"`.
- Hands completed: a resumed table at `handNumber` 31 with no hand → 30. During hand 31 → 30. Hand 31 done → 31.

### Error handling and configuration
- `clockAt` with a non-whole or negative value → `RangeError('Invalid playing time')` (programming error only;
  stored values are validated first).
- `sessionRecord` with a bad `meta.playingMs` → `RangeError('Invalid session record: playingMs')`.
  `parseSessionRecord` with a bad stored value → the same message (A-4). Home's existing handling lists the
  record as rejected.
- No settings. The 1 s refresh and `PACE_MIN_HANDS = 10` are constants.

## 6. Behaviour specification

### SPEC-01: A new session's header shows 5:00 after 5 minutes at the table
- Verifies: AC#1, DoD#1, DoD#7
- Behaviour: Given the paused page clock, the stubbed replay words and a new default cash game started from Game
  Config, When the fake clock runs 300,000 ms after the Table mounts (plus up to 999 ms for the display tick),
  Then `.table-clock` reads exactly `Played 5:00`. Before that, at mount, it reads `Played 0:00`. No `hands/hr`
  text is shown (0 hands complete). `.table-header-line` still reads `Cash · 6 players · $4/$8 · Hand #<n>`.
  axe reports no serious or critical violations at the user's turn (`axeWithPausedClock`). Runs in Chromium and
  WebKit.
- Verification: acceptance `e2e/session-clock.spec.ts::a new session's header shows 5:00 of playing time after 5 minutes at the table`

### SPEC-02: A session resumed after 2 hours away shows the 20 minutes it was played
- Verifies: AC#2
- Behaviour: Given a stored paused cash session after hand 30 (`sessionRecord({...seatSession(), handNumber:
  31}, {sessionId, startedAt, updatedAt: <fake now − 2 h>, playingMs: 1_200_000})`) seeded with
  `seedStoredSessions`, When the page reloads and the user clicks Resume session, Then `.table-clock` reads
  exactly `Played 20:00 · 90 hands/hr` and does not contain `2:20:00`. The header line reads `… Hand #31`.
- Verification: acceptance `e2e/session-clock.spec.ts::a session resumed after 2 hours away shows the 20 minutes it was played, not 2:20:00`

### SPEC-03: The stored session holds the playing time at the end of hand 30
- Verifies: AC#3
- Behaviour: Given a seeded paused session after hand 29 with `playingMs: 1_140_000`, resumed under the paused
  clock, with `t0 = Date.now()` in the page read right after the Table shows (no fake time has run), When hand
  30 is played to its result (`playToResult(page, 30, 50 ms slices)`) and the stored session has `handsPlayed
  === 30`, Then that record passes `parseSessionRecord` and its `playingMs === 1_140_000 + (Date.parse(updatedAt)
  − t0)` exactly. Its `updatedAt` is the hand's `completedAt`, and the clock and `Date` both advance with the
  page clock. That value is greater than 1,140,000. `.table-clock` then reads `Played <clockText of a value ≥ that
  playingMs>`.
- Verification: acceptance `e2e/session-clock.spec.ts::the stored session holds the playing time at the end of hand 30`

### SPEC-04: The pace appears once 10 hands are complete
- Verifies: AC#4, AC#5
- Behaviour: Given the paused page clock:
  - (a) a seeded session after hand 9 with `playingMs: 300_000`, resumed: `.table-clock` reads exactly
    `Played 5:00`, with no `hands/hr`. When hand 10 is played to its result, it matches
    `/^Played \d+:\d\d · \d+ hands\/hr$/` (10 hands are now complete).
  - (b) a seeded session after hand 10 with `playingMs: 300_000`, resumed: it reads exactly
    `Played 5:00 · 120 hands/hr`.
- Verification: acceptance `e2e/session-clock.spec.ts::the pace appears once 10 hands are complete, at 120 hands/hr for 10 hands in 5 minutes`

### SPEC-05: Time paused between two 15-minute spells is left out of the time and the pace
- Verifies: AC#6, AC#2
- Behaviour: Given 15 minutes of play, a 1-hour pause and 15 more minutes with 50 hands complete, Then the time is 30:00 and the pace 100 hands/hr:
  - Headless: Given `startClock(clockAt(0), 0)`, When it is stopped at 900,000 (pause), started again at
    4,500,000 (1 h later) and read at 5,400,000, Then `elapsedMs` is 1,800,000 and `sessionClockText(1_800_000,
    50)` is `Played 30:00 · 100 hands/hr`. Through storage: `handWrite` of a done hand 50 with `playingMs:
    900_000` gives a session that round-trips through `parseSessionRecord`. `clockAt(record.playingMs)`
    started at a time 1 h after `updatedAt` and read 900,000 ms later gives 1,800,000 ms and the same text.
  - In-app: Given a seeded session after hand 50 with `playingMs: 900_000` and `updatedAt` 1 h before the fake
    now, resumed, When the fake clock runs 900,000 ms (hand 51 waits at the user's turn, so 50 hands stay
    complete), Then `.table-clock` reads exactly `Played 30:00 · 100 hands/hr`.
- Verification: acceptance `tests/table/session-clock.acceptance.test.ts::50 hands in 15 minutes before and 15 minutes after a 1-hour pause read 100 hands per hour` and acceptance `e2e/session-clock.spec.ts::a 1-hour pause is left out of the time and the pace`

### SPEC-06: The header clock counts only while the table is shown and the page is visible
- Verifies: AC#1, AC#2, AC#6
- Behaviour: Given happy-dom, fake timers, StrictMode, and a probe that renders
  `<SessionClock elapsedMs={useSessionClock(initialMs, now)} hands={h} />` with a controlled `now`:
  - (a) `initialMs = 0`, `h = 0`: it reads `Played 0:00`. After `now` += 300,000 and
    `advanceTimersByTime(1000)` it reads `Played 5:00`.
  - (b) With `document.visibilityState` set to `'hidden'` and `visibilitychange` dispatched, `now` += 600,000
    and timers advanced: still `Played 5:00`. Back to `'visible'`, `now` += 60,000: `Played 6:00`.
  - (c) Unmount, `now` += 7,200,000, mount a new probe with `initialMs` = the value read before unmounting: it
    reads `Played 6:00`.
  - (d) `initialMs = 1_200_000`, `h = 30`: the first render reads `Played 20:00 · 90 hands/hr`. With `h = 9` it
    reads `Played 20:00`.
  Also, `renderToString(<TableScreen config={DEFAULT_SESSION_CONFIG} />)` contains
  `<p class="table-clock">Played 0:00</p>` inside `<div class="table-header-info">`. `renderToString(<TableView
  …/>)` without `clock` contains no `table-clock` or `table-header-info`.
- Verification: acceptance `tests/ui/session-clock.acceptance.test.tsx::the header clock counts only while the table is shown and the page is visible`

### SPEC-07: playingMs is written when given, validated when read, and absent reads as 0
- Verifies: AC#3, AC#2
- Behaviour: Given session records built, written and read with and without `playingMs`, Then:
  - `sessionRecord(t, meta)` without `playingMs` has no `playingMs` key (existing records unchanged). With
    `playingMs: 0` / `1_200_000` the key is present with that value.
  - `handWrite(done, {…, playingMs: 900_000})` puts `playingMs: 900_000` on the session and leaves the hand
    record unchanged (`toEqual` the record without `playingMs`).
  - `parseSessionRecord` accepts an absent `playingMs`, `0` and `Number.MAX_SAFE_INTEGER`. It rejects `-1`,
    `1.5`, `'5'`, `null` and `NaN` with `Invalid session record: playingMs`. `sessionRecord` rejects the same
    values in meta.
  - A record without `playingMs` resumes at 0 (`clockAt(record.playingMs ?? 0)` → `elapsedMs` 0, A-3).
  - `withLeftFinishingPosition` and the end-session spread keep `playingMs`.
- Verification: unit `tests/table/session-clock.test.ts::playingMs is written when given, validated when read and absent reads as 0`

### SPEC-08: Clock arithmetic, hands completed, pace and text
- Verifies: AC#1, AC#4, AC#5, AC#6
- Behaviour: Every worked example in §5 "Rules and algorithms" holds. Also:
  - `startClock` on a running clock and `stopClock` on a stopped clock are no-ops.
  - `elapsedMs` never goes below `baseMs` when `now < since`.
  - `stopClock` floors to whole ms.
  - `clockAt(-1)` and `clockAt(0.5)` throw `RangeError('Invalid playing time')`.
  - `handsCompleted` gives 0 for `seatSession()`, 9 during hand 10, and 10 when hand 10 is done
    (`userTableAfter` scenario at `handNumber` 10).
  - `handsPerHour` rounds half up (`handsPerHour(10, 288_000) = 125`).
- Verification: unit `tests/table/session-clock.test.ts::clock arithmetic, hands completed, pace and text`

### SPEC-09: The clock fits under the longest header line at 1280×720 without growing the header
- Verifies: DoD#7
- Behaviour: Given 1280×720 and a resumed 10-player sit-and-go after hand 80 with `playingMs: 36_000_000`
  (header line `Sit-and-go · 10 players · Level 9 · 400/800 · 10 hands to next level · Hand #81`; clock
  `Played 10:00:00 · 8 hands/hr`), and also a 10-player cash game, When it is checked with the default fonts
  and then with the wide-font stand-in (`* { font-family: Verdana, "DejaVu Sans", sans-serif !important; }`),
  Then for each font:
  - the header line and the clock are each on one row and not clipped (`scrollWidth − clientWidth ≤ 0`);
  - `.table-header-info` and `.table-header-actions` share one row;
  - `.table-header-info`'s height ≤ `.table-header-actions`' height, so the bar is no taller than its controls;
  - no seat intersects `.table-header`;
  - Your actions is inside 0…720;
  - the document has no horizontal scroll.
- Verification: acceptance `e2e/session-clock.spec.ts::the clock fits under the longest header line at 1280 x 720 with default and wide fonts`

### SPEC-10: Quality gates; earlier header, storage and visual tests unchanged
- Verifies: DoD#1, DoD#2, DoD#3, DoD#4, DoD#5, DoD#6, DoD#8, DoD#9, DoD#10, DoD#11, DoD#12
- Behaviour: Given the finished branch, When the gates run, Then:
  - `npm run lint`, `npm run typecheck` and `npm test` exit 0 with coverage thresholds held (`src/table/**`
    ≥ 90 %). The golden-spot suite runs in `npm test` and passes.
  - `src/table/session-clock.ts` and `src/table/session-record.ts` import nothing from `src/ui` and use no
    browser global (lint).
  - No engine, bots, advice, stats or playtest file changes, so the playtest is unchanged by construction
    (DoD#6). The migrations and DB version don't change.
  - The earlier tests listed in §3 pass untouched, including `e2e/table.visual.spec.ts` against its existing
    baselines, `e2e/sit-and-go-level-header.spec.ts`, `e2e/home-control.spec.ts`, `e2e/history.spec.ts` and
    `tests/ui/english-copy.acceptance.test.tsx`.
  - No new network request and no new dependency (SPEC-01 runs on the app's own origin). DoD#9 N/A (no
    strategy content). DoD#12 N/A (no new screen; no service worker yet). CI is green on the branch, and the
    docs stage publishes the story doc.
- Verification: command `npm run lint && npm run typecheck && npm test && npx playwright test e2e/session-clock.spec.ts e2e/sit-and-go-level-header.spec.ts e2e/home-control.spec.ts e2e/history.spec.ts e2e/table.visual.spec.ts e2e/branded-table.spec.ts && git diff --quiet main -- src/engine src/bots src/advice src/stats src/playtest src/storage e2e/table.visual.spec.ts-snapshots tests/ui/english-copy.acceptance.test.tsx tests/ui/table-home.acceptance.test.tsx e2e/sit-and-go-level-header.spec.ts`

## 7. Edge cases
- New session, 0 hands: `Played 0:00`, no pace (SPEC-01, SPEC-06a).
- Exactly 9 vs 10 hands complete: no pace vs pace (SPEC-04, SPEC-08). The hand whose result is showing counts.
- Pace with 0 elapsed (e.g. a resumed record from before this change at the first instant): no pace (SPEC-08).
  Right after such a resume the pace can be very high (A-3).
- Over an hour: `h:mm:ss` (SPEC-08). The widest realistic text fits (SPEC-09).
- Pause at Home, Back, reload or close: the clock stops with the Table. On resume it continues from the last
  hand's stored value. The paused interval and the unfinished hand's time are left out (D-4, SPEC-05).
- Page hidden: the clock stops (D-5, SPEC-06b).
- Leave table mid-hand: the forced-fold hand finishes and its write carries the time. Leave between hands writes
  nothing more (D-4). `endSession` keeps the stored field (SPEC-07).
- Save failure and retry: the retry writes the `playingMs` captured at the hand's end (A-5).
- StrictMode double mount: banks 0 ms (SPEC-06).
- Corrupt stored value: the record is rejected like any invalid record (A-4, SPEC-07).
- Machine sleep without a `visibilitychange`: the result follows the browser's `performance.now()` (N/A. The
  browser may or may not count it. Not detectable without wall-clock heuristics.)
- Concurrency, permissions, user input: N/A (no input; the only storage writes are the existing ones).

## 8. Security considerations
- Trust boundary: stored `playingMs` from IndexedDB is validated by `parseSessionRecord` before use (A-4).
- No new dependency, network request, secret, randomness or log of sensitive data. The text renders as React text.

## 9. Non-functional
- Render cost: only `SessionClock` re-renders each second (one `<p>`). `TableView` re-renders as today.
- Layout: the header bar's height and the header line's width are unchanged at 1280×720 with default and wide
  fonts (SPEC-09, REQ-060.1).
- Test time: the e2e spec uses the paused page clock, so 15 minutes of fake time runs in well under a minute of
  real time. It is a correctness check, not a speed check, so it runs in the normal `npm run e2e`, not in the
  slow group.

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run dev`. Start a cash game and watch the header clock. Play 10 hands to see the pace, go
  Home, wait, resume, and check that the waiting time isn't counted. E2E: `npx playwright test
  e2e/session-clock.spec.ts`.
- New tests:
  - `tests/table/session-clock.test.ts` → SPEC-07, SPEC-08
  - `tests/table/session-clock.acceptance.test.ts` → SPEC-05 (headless)
  - `tests/ui/session-clock.acceptance.test.tsx` → SPEC-06
  - `e2e/session-clock.spec.ts` → SPEC-01, SPEC-02, SPEC-03, SPEC-04, SPEC-05 (in-app), SPEC-09
  - Edit `tests/ui/table-copy.ts` for the copy entry only.
- Builder: probes go only in the scratchpad or holdout, never in the repo.
- Judge scenario:
  1. Run `npm test` and `npx playwright test e2e/session-clock.spec.ts e2e/sit-and-go-level-header.spec.ts
     e2e/table.visual.spec.ts` in both browsers.
  2. In `npm run dev`, start a 6-max cash game at Rapid. The header shows `Played 0:00` ticking. After 10 hands
     `· <n> hands/hr` appears and its value is about hands ÷ hours.
  3. Go Home, wait 2 minutes, then Resume. The clock continues from the last hand's time, not +2 minutes.
  4. Switch to another tab for a minute and come back. The clock didn't advance meanwhile (D-5).
  5. Check the 10-player sit-and-go header at 1280×720: the line and clock fit, and no seat overlaps the header.

## 11. Open questions
None. Q-1 to Q-4 are answered (see §12).

## 12. Clarifications log
See `doit/TASK-4.9/qa.md`.
- Q-1 (2026-12-01, autopilot): (a) `Played 5:00`, then `Played 5:00 · 120 hands/hr` from 10 hands; m:ss / h:mm:ss; whole-number pace (D-6).
- Q-2 (2026-12-01, autopilot): (a) optional `playingMs` on the session record, absent = 0, no DB version bump (D-3).
- Q-3 (2026-12-01, autopilot): (a) saved only with the start record and each completed hand; Home writes nothing (D-4).
- Q-4 (2026-12-01, autopilot): (a) the clock stops while the page is hidden (D-5).
All auto-accepted; listed for the user's review.
