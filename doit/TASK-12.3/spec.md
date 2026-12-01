# Spec: TASK-12.3 — Open Settings over the table without pausing the session

Status: READY (approved 2026-12-01)
Task: TASK-12.3 · Parent/epic: TASK-12 · Requirements: REQ-050 (050.5, 050.7, 050.8), REQ-057 (057.1, 057.2, 057.4), REQ-012.3 · Dream: limit-holdem-trainer

## 1. Summary
The Table header gets a Settings control. It opens the Settings content (Play, Display, Your data, version) in a
modal `<dialog>` above the table. The session is not paused and not ended: nothing is stored, no history entry is
pushed, and the Table stays mounted behind the overlay. While the overlay is open, play is frozen. Bots don't act,
the next-hand wait and the sit-and-go end wait are suspended with their remaining time kept, and the session clock
stops. Closing resumes from the same point. Changes apply on the next render, because App already passes
`showOpponentStyles` to the Table on every render. Focus moves into the overlay, Tab wraps inside it, and on close
focus returns to the Settings control.

## 2. Scope
- In scope:
  - `SettingsScreen.tsx`: extract the sections and the version line into an exported `SettingsContent`. The
    rendered HTML of `SettingsScreen` stays byte-identical.
  - New `SettingsDialog.tsx`: the modal overlay, with a heading, a close control, the save-failed alert,
    `SettingsContent` and a Tab wrap.
  - `Table.tsx` / `TableScreen.tsx`: the header Settings control (only when the new `settingsOverlay` prop is
    given), the open state, the freeze, focus return and the clock-ticking rule.
  - `useTableSession.ts`: a new `frozen` option. `useSessionClock.ts`: a new `paused` argument.
  - New pure `src/table/frozen-wait.ts`: carries the remaining next-hand / sit-and-go-end wait across a freeze.
  - `App.tsx`: passes `settingsOverlay` (settings, save-failed flag, change handler, open handler) to the Table.
  - Styles, the play-money screen-list registration (with locked edits D-6), the copy list entry, docs and tests.
- Not doing:
  - Any change to the Settings screen opened from Home: same markup, same tests.
  - Any new setting or control. TASK-12.4/12.6/12.7/12.9 add theirs to `SettingsContent`, and the overlay shows
    them automatically.
  - Freezing the clock or the next-hand wait for the Leave-now dialog (TASK-10.2) or any other dialog. Their
    behaviour is unchanged.
  - Banter bubble expiry timers (`useBanter.ts:122`). They keep running behind the overlay (A-4).
  - A history entry for the overlay. Browser Back while it is open behaves as Back on the Table today (pause to
    Home, TASK-2.14).
  - Wiring `autoOpenReview` from Settings to the Table (TASK-12.6).
  - Any storage change. No DB version bump, no migration and no new stored field.
  - Changes to engine, bots, advice, stats or playtest code.
- Scope budget: files=20, lines=1250

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | On open, focus goes to the overlay's close button (the first control). Escape closes the overlay like the close button. A click on the backdrop does nothing. | yes | Same pattern as LeaveDialog/EndSessionDialog (focused first button, Escape = cancel; `LeaveDialog.tsx:18-21`). Ignoring the backdrop avoids accidental closes. | Focus the dialog heading; close on backdrop click. |
| A-2 | Inside the overlay, the section headings (Play, Display, Your data) are `h3` under the dialog's `h2 Settings`. The Settings screen keeps `h2` under its `h1`. | yes | Keeps a correct heading order on the Table page (h1 TLH Trainer → h2 Settings → h3). The screen's markup is pinned by locked tests. | `h2` everywhere (axe heading-order is only "moderate"). |
| A-3 | The freeze also suspends the sit-and-go end wait (`sitAndGoEndDelay`, 1.5 s before the results open), with the same remaining-time rule as the next-hand wait. | yes | It is the same done-step timer as auto-deal (`useTableSession.ts:358-367`). Letting it fire would navigate away from under an open overlay. | Freeze only the next-hand wait. |
| A-4 | Bot speech bubbles keep their own expiry timers while the overlay is open, so a bubble can disappear behind it. | yes | Bubbles are transient decoration, not table state. AC#2 lists the state that must be identical. Changing `useBanter` adds risk to locked banter tests. | Freeze bubble timers too. |
| A-5 | If a settings save fails while the overlay is open, the same `role="alert"` line as on the Settings screen shows inside the overlay, under its header. App clears the flag each time the overlay opens, as it does for Home's Settings entry (`App.tsx:520-524`). | yes | Same behaviour as TASK-12.11 on the screen. | No message in the overlay. |
| A-6 | The overlay is a scrollable box at most `100vh − 32px` tall and `min(560px, 100vw − 32px)` wide. At 1280×720 with the wide-font stand-in the current content is 693 px against 686 px available (measured), so it may scroll by a few px. Later stories add more content. | yes | A fixed-height overlay that never scrolls would break as soon as TASK-12.4/12.6/12.7 add controls. Measured with the real `styles.css` in Chromium and WebKit. | Tighter section padding inside the overlay so today's content fits without scrolling. |
| A-7 | The header Settings control renders only when the Table is given `settingsOverlay` (App always gives it). The harnesses and existing `TableView`/`TableScreen` renders don't give it, so they render exactly as today. | yes | Same rule as `onHome` (TASK-2.14 A-6, `Table.tsx:95-96`). Keeps `table-home`, `english-copy`, `table.spec` `BUTTON_NAME` and harness tests unchanged. | Always render it. |

## 3. Current system
- **App → Table.** `App` renders `TableScreen` with `showOpponentStyles={(settings ?? DEFAULT_SETTINGS).showOpponentStyles}`
  on every render (`src/ui/App.tsx:547-556`). A setting changed in the overlay therefore reaches the Table on
  App's next render. `changeSettings` (`App.tsx:493-508`) shows the change at once, saves it through
  `createSettingsSaver`, and reverts with `settingsSaveFailed=true` on failure. Home's Settings entry clears the
  flag (`App.tsx:520-524`). `TableScreen` passes its props on to `Table` (`src/ui/table/TableScreen.tsx:6-40`).
- **Header.** `TableView` renders `.table-header` with `.table-header-info` (line + clock) and
  `.table-header-actions`: the Speed radiogroup, then `Home` (only when `onHome` is given), then `Leave table`
  (`src/ui/table/Table.tsx:478-521`). Buttons share `.table-home, .table-leave` styles (`src/ui/styles.css:726-743`).
  `docs/ui/navigation.md:64` already says "a later Settings control will go between them" (Home and Leave table).
  **Codebase answer: the order is Speed · Home · Settings · Leave table.**
- **Existing freeze.** `Table` holds `prompting` for the Leave-now dialog and passes `paused: prompting` to
  `useTableSession` (`Table.tsx:727-749`). In the play-loop effect, `paused` stops scheduling the `'deal'` and
  `'bot'` steps (`useTableSession.ts:297`). The effect cleanup cancels a scheduled bot action and drops its reply
  (`scheduleBotAction` cancel, `src/table/bot-pace.ts:56-60`). On unpause the bot step is scheduled again with a
  fresh `botActionDelayMs(speed)` (`useTableSession.ts:310-322`), and the decision is the same because bot seeds
  are deterministic (TASK-10.2 A-2). **This already gives AC#6.** `paused` does not touch the done-step timers:
  the sit-and-go end wait (`:358-367`) and the next-hand wait `nextHandDelay(table, holdNextHand || leaving)`
  (`:368-384`, 1500 ms, `src/table/session.ts:659-667`). Turning `holdNextHand` off starts a fresh 1.5 s
  (A-3 of TASK-3.4). **AC#7 needs the remaining time instead** (D-3).
- **Auto-deal only runs without a held review.** `holdNextHand: holdNextHand || review !== null`
  (`Table.tsx:746`). The panel is held only after a reviewed hand with auto-open on. A lone preflop fold opens no
  review (`afterHandReview` → `'none'`, `src/table/review.ts:50-58`), so in the app that hand auto-deals after
  1.5 s. AC#7's "Hand Review panel closed" is that case.
- **Session clock.** `useSessionClock(initialMs, now)` runs while mounted and visible and stops on
  `visibilitychange` hidden (`src/ui/table/useSessionClock.ts:9-30`), using the pure `startClock`/`stopClock`
  (`src/table/session-clock.ts:21-29`). `SessionClock` sets a 1 s `setInterval` only while `ticking`
  (`src/ui/table/SessionClock.tsx:17-22`). Table passes `ticking={prompting || nextStep(table) !== 'bot'}`
  (`Table.tsx:866`). The stored `playingMs` is `elapsedMs()` when a hand finishes (`useTableSession.ts:336`), so a
  stopped clock is excluded from the stored time automatically.
- **Session status.** There is no stored "paused/active" field. A session is unended while `endedAt` is
  absent/null (`src/table/session-record.ts:79-80, 380`). Pausing is only App navigation to Home (`goHome`,
  `App.tsx:331-335`), and ending is `endSession` + a report (`src/storage/hand-store.ts:186-260`). **AC#3 codebase
  answer:** "active" means `endedAt` absent or null, no report stored for the session id, and the App still on the
  Table (no screen change, no history change).
- **Dialog pattern.** `LeaveDialog` calls `showModal()` in a layout effect, focuses its first button, uses
  `onClose` as cancel, and the button calls `dialog.close()`. The Table returns focus to the opener itself
  because WebKit does not focus a clicked button (`src/ui/table/LeaveDialog.tsx:13-41`, `Table.tsx:820-832`).
  Dialog styles: `src/ui/styles.css:1800-1880`.
- **Settings screen markup** is pinned by `tests/ui/settings.acceptance.test.tsx` (h1, `← Home`,
  `<section class="settings-section" aria-labelledby="settings-play"><h2 id="settings-play">Play</h2>` …), by
  `default-speed`, `opponent-styles`, `settings-events` and `settings-save-failed` unit tests, and by
  `e2e/settings.spec.ts` (controls in `main`, Tab order).
- **Play-money screen list.** Any `src/ui/**/*.tsx` containing `<dialog` is detected
  (`e2e/support/play-money.ts:55`). It must be listed in `e2e/support/screen-list.ts:7-19` and visited by
  `e2e/play-money.spec.ts::every listed screen and dialog shows only play money`. The exact dialog list is pinned
  in `tests/ui/screen-list.acceptance.test.ts:21-24`.
- **Header width (measured).** With the real `styles.css` at 1280 px, the longest header (10-player sit-and-go
  line + clock + Speed + Home + Leave table) leaves the content box 1214 px wide. A text button "Settings" makes
  info + gap + actions = 660 + 12 + 540 = 1212 px with the wide-font stand-in (Chromium and WebKit): **2 px to
  spare**. A 44 px icon button gives 1168 px (46 px spare). The locked one-row checks are
  `e2e/session-clock.spec.ts::the clock fits under the longest header line at 1280 x 720 with default and wide fonts`
  (TASK-4.9) and
  `e2e/sit-and-go-level-header.spec.ts::the longest level header fits 1280 x 720 on one row with default and wide fonts`
  (TASK-5.5). → Q-1.
- **Tests run:** `npm test` (vitest, node env; DOM tests opt in with `// @vitest-environment happy-dom`, e.g.
  `tests/ui/session-clock.acceptance.test.tsx:1`). `npx playwright test` builds and previews on :4173 and runs
  Chromium and WebKit (`playwright.config.ts`). Paused-clock helpers are in `e2e/support/paused-clock.ts`
  (`installPausedClock`, `runUntil`, `runUntilMyTurn`, `axeWithPausedClock`). Store helpers are in
  `e2e/support/hand-records.ts` (`seedStoredSessions`, `storedSessions`, `storedReports`, `readStore`,
  `playToResult`). WebKit Tab handling: `e2e/support/keyboard.ts` `buttonTabKey`.
- Existing code to reuse:
  - `src/ui/settings/SettingsScreen.tsx` `withDefaultSpeed`, `withOpponentStyles` and the section markup →
    `SettingsContent`.
  - `src/ui/table/LeaveDialog.tsx` → the structure of `SettingsDialog` (layout-effect `showModal`, focus first
    button, `onClose`).
  - `src/table/session-clock.ts` `startClock`/`stopClock` → the clock's paused state.
  - `Table.tsx:271` visually-hidden label pattern (`<span className="visually-hidden">`) → the icon button's name.
  - e2e: `seededSession`/`seedAndResume` pattern from `e2e/session-clock.spec.ts:48-81`, `readStore`,
    `storedSessions`, `storedReports`, `buttonTabKey`, `axeWithPausedClock`, `stubReplayWords`,
    `e2e/support/table-locators.ts` (`header`, `tableSection`, `toActSeats`, `actionCount`, `handOver`, `box`).

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | Header control: a 44×44 gear-icon button (inline SVG, `aria-hidden`) whose accessible name is "Settings" via a visually-hidden `<span>`, class `table-settings`, between Home and Leave table, styled like Home/Leave table. | Text button "Settings" (2 px spare at 1280 wide font); text with narrower padding on all header buttons. | Keeps the locked one-row header checks safe (46 px spare). | yes | user (Q-1) |
| D-2 | Overlay heading `Settings` (h2) and a `Close` button at its top right; Escape also closes; backdrop click does nothing. | "Done"; "Back to table"; "×" icon named "Close". | Plain, matches existing dialog wording. | yes | user (Q-2) |
| D-3 | New `useTableSession` option `frozen` (TASK-12.3). It does everything `paused` does, and also: the done-step wait (next-hand or sit-and-go end) is suspended with its remaining time kept and resumed with that remainder, and the session clock stops. `paused` (Leave-now dialog) is unchanged. | Widen `paused` to cover all of it (changes TASK-10.2/4.9 behaviour during the Leave-now dialog). | Smallest change that leaves every existing freeze behaviour and its tests as they are. | no | n/a |
| D-4 | The remaining-time arithmetic lives in a pure module, `src/table/frozen-wait.ts`. The hook keeps `running` / `held` refs and calls it. | Inline refs and arithmetic in the effect. | Unit-testable without mounting the hook. `src/table/**` coverage ≥ 90 %. | no | n/a |
| D-5 | The open state lives in `Table` (like `prompting`). `App` supplies settings data through a single `settingsOverlay` prop. `TableView` renders the control (`onSettings`) and the dialog (`settingsDialog`, non-null while open). The dialog is conditionally rendered, never a hidden closed `<dialog>`. | Open state in App, passing `frozen` down. | Same place as the existing freeze. A conditional dialog keeps closed-state markup and the button/input counts unchanged (TASK-10.2 D-4). | no | n/a |
| D-6 | Locked tests the build must edit (no others are expected; see §7): (1) `tests/ui/screen-list.acceptance.test.ts` (owner TASK-2.15): `dialogs` becomes `['BustDialog', 'EndSessionDialog', 'LeaveDialog', 'SaveFailedDialog', 'SettingsDialog']`. (2) `e2e/play-money.spec.ts` (owner TASK-2.15): right after the first `await checkPlayMoney(page, 'table');` (resumed hand 13, before `armWriteFault`), open the header Settings control, expect `getByRole('dialog', { name: 'Settings' })` visible, `await checkPlayMoney(page, 'settings-dialog')`, close it with its close control and expect it hidden. | — | Required by the screen-list rule (`play-money.ts:55`), as in TASK-10.2 D-5 and TASK-12.1. | no | user (qa.md, locked-test edits) |

## 5. Design

### Files to create / modify
- `src/ui/settings/SettingsScreen.tsx` — extract and export `SettingsContent`; `SettingsScreen` renders it with output unchanged.
- `src/ui/settings/SettingsDialog.tsx` — new: `SettingsDialog`, `SettingsOverlayOptions`.
- `src/ui/table/Table.tsx` — Settings control, open state, `frozen`, focus return, exported `clockTicking`.
- `src/ui/table/TableScreen.tsx` — pass `settingsOverlay` through.
- `src/ui/table/useTableSession.ts` — `frozen` option (D-3) using `frozen-wait`.
- `src/ui/table/useSessionClock.ts` — `paused` argument.
- `src/table/frozen-wait.ts` — new pure helpers (D-4).
- `src/ui/App.tsx` — `settingsOverlay` for the Table.
- `src/ui/styles.css` — `.table-settings` (shares `.table-home, .table-leave` rules), `.settings-dialog*`, `h3` section headings.
- `e2e/support/screen-list.ts` — add `{ id: 'settings-dialog', kind: 'dialog', component: 'SettingsDialog' }` after `leave-dialog`.
- `tests/ui/screen-list.acceptance.test.ts` — locked edit D-6 (1).
- `e2e/play-money.spec.ts` — locked edit D-6 (2).
- `tests/ui/table-copy.ts` — add `settings: ['Settings']` (not in any `SCENE_COPY` scene; A-7).
- `tests/table/frozen-wait.test.ts` — new (SPEC-12).
- `tests/ui/settings-overlay.acceptance.test.tsx` — new (SPEC-01, SPEC-14).
- `tests/ui/session-clock-freeze.acceptance.test.tsx` — new, happy-dom (SPEC-11).
- `e2e/settings-overlay.spec.ts` — new (SPEC-02 … SPEC-10, SPEC-13).
- `docs/ui/navigation.md` — screen table row for Settings (opened also from the Table header as an overlay), the Home-control line 64 (Settings now sits between Home and Leave table), and a new "Settings over the table (TASK-12.3)" section covering the freeze, no pause/end, focus and Back. Replace the interim sentence at lines 47-49.
- `docs/ui/play-money.md` — add the `settings-dialog` row to the screen list table (after `leave-dialog`, line 41).

### Components, interfaces and data
```ts
// src/ui/settings/SettingsScreen.tsx
export interface SettingsContentProps {
  readonly settings?: Settings;            // undefined while loading: controls disabled
  readonly onSettingsChange?: (settings: Settings) => void;
  readonly version?: string;               // default APP_VERSION
  /** Section heading level: 2 on the screen (default), 3 in the overlay (A-2). */
  readonly headingLevel?: 2 | 3;
}
/** The Play, Display and Your data sections and the version line, in that order. */
export function SettingsContent(props: SettingsContentProps): React.JSX.Element; // a fragment
// SettingsScreen = <main><header>…</header>{saveFailed alert}<SettingsContent …/></main>: same HTML as today.

// src/ui/settings/SettingsDialog.tsx
export interface SettingsOverlayOptions {
  readonly settings: Settings | undefined;
  readonly saveFailed: boolean;
  readonly onSettingsChange: (settings: Settings) => void;
  /** Called each time the overlay opens (App clears saveFailed, A-5). */
  readonly onOpen: () => void;
}
export interface SettingsDialogProps {
  readonly settings: Settings | undefined;
  readonly saveFailed: boolean;
  readonly onSettingsChange: (settings: Settings) => void;
  /** Any close: the close control or Escape. */
  readonly onClose: () => void;
  readonly version?: string;
}
export function SettingsDialog(props: SettingsDialogProps): React.JSX.Element;
```
Markup (D-2):
`<dialog class="settings-dialog" aria-labelledby="settings-dialog-heading">` →
`<div class="settings-dialog-header"><h2 id="settings-dialog-heading">Settings</h2><button type="button" class="settings-dialog-close">Close</button></div>`,
then, when `saveFailed`, `<p role="alert" class="settings-error">Your change could not be saved, so the setting is unchanged.</p>`,
then `<SettingsContent headingLevel={3} …/>`. There is no `← Home`.
Behaviour: a layout effect calls `showModal()` if not open and focuses the close button. The close button calls
`dialog.close()`. `onClose` → `props.onClose`. `onKeyDown` implements the Tab wrap (Rules).

```ts
// src/ui/table/Table.tsx
export type TableProps = TableSessionOptions & { …existing…; readonly settingsOverlay?: SettingsOverlayOptions };
// TableViewProps additions:
readonly onSettings?: () => void;                       // control rendered only when given (A-7)
readonly settingsRef?: React.Ref<HTMLButtonElement>;
readonly settingsDialog?: SettingsDialogProps | null;   // non-null while open
/** The header clock refreshes only when this is true (AC#10). */
export function clockTicking(step: NextStep, prompting: boolean, settingsOpen: boolean): boolean;
//   = !settingsOpen && (prompting || step !== 'bot')

// src/ui/table/useTableSession.ts — TableSessionOptions addition
/** TASK-12.3: while true, everything `paused` does, plus the done-step wait (next hand or sit-and-go end) is
 *  suspended keeping its remaining time, and the session clock stops. */
readonly frozen?: boolean;

// src/ui/table/useSessionClock.ts
export function useSessionClock(initialMs: number, now?: () => number, paused?: boolean): () => number;

// src/table/frozen-wait.ts (pure)
export interface RunningWait { readonly handNumber: number; readonly startedAt: number; readonly delayMs: number }
export interface HeldWait { readonly handNumber: number; readonly leftMs: number }
/** The wait held at `now`: leftMs = max(0, delayMs − (now − startedAt)), whole ms (Math.ceil). */
export function holdWait(running: RunningWait, now: number): HeldWait;
/** The delay to schedule for `handNumber`: held.leftMs if held is for that hand, else fullDelayMs. */
export function resumeDelay(held: HeldWait | null, handNumber: number, fullDelayMs: number): number;
```

Header control (D-1): in `.table-header-actions` after `Home` and before
`Leave table`, `<button type="button" class="table-settings" disabled={leaving} …><svg aria-hidden="true" …gear…/><span class="visually-hidden">Settings</span></button>`,
at least 44×44 CSS px, using the same colours as Home and Leave table. The gear is inline SVG drawn in code, with no
asset or network request.

### Rules and algorithms
- **Open.** The click calls `settingsOverlay.onOpen()`, then sets `settingsOpen = true`. Table passes
  `frozen: settingsOpen` to `useTableSession` and `ticking={clockTicking(nextStep(table), prompting, settingsOpen)}`.
- **Close** (close control or Escape): `settingsOpen = false`, then focus the header Settings control in the same
  handler. The dialog is closed, so the page is no longer inert (pattern: `Table.tsx:826-830`).
- **Freeze in the play-loop effect** (with `halt = paused || frozen` replacing `paused` at
  `useTableSession.ts:297`). On a `'done'` step, after the existing write/report code and the `handSave` check,
  let H = `table.handNumber`:
  - If `frozen`: when `running` is a wait for H, set `held = holdWait(running, now())` and `running = null`.
    Schedule nothing. (Running twice under StrictMode: the second run finds `running` null and keeps `held`.)
  - Else compute `full = sitAndGoEndDelay(...) ?? nextHandDelay(...)` exactly as today. If null: `running = null`,
    no timer. Otherwise `delay = resumeDelay(held, H, full)`, `held = null`,
    `running = { handNumber: H, startedAt: now(), delayMs: delay }`, and set the timer for `delay`. The timer
    body is unchanged.
  - Any other effect re-run while not frozen (e.g. `holdNextHand` toggles) finds `held` null, so it keeps today's
    "fresh delay" behaviour.
  - `now` = the `clockNow` option, else `performance.now()`.
  - Worked example: hand ends at t=0 (delay 1500). Open at t=500 → held 1000. Close at t=10 500 → timer 1000 →
    deal at t=11 500. If it is opened again at t=10 800 → held 700. Close at t=20 800 → deal at t=21 500.
- **Clock.** `useSessionClock` runs iff mounted, `document.visibilityState !== 'hidden'` and `!paused`. A
  `paused` change stops (`stopClock`) or starts (`startClock`) it. A `visibilitychange` while paused leaves it
  stopped. `useTableSession` passes `frozen` as `paused`.
- **Tab wrap** (dialog `onKeyDown`, `event.key === 'Tab'`, any Alt): tabbables = `button:not(:disabled), input:not(:disabled)`
  in the dialog, in DOM order. Without Shift, if `document.activeElement` is the last tabbable: `preventDefault()`
  and focus the first. With Shift, if it is the first: `preventDefault()` and focus the last. While settings load
  only the close button is enabled, so Tab keeps focus on it. Otherwise the browser moves focus. A radio group is
  one stop: its checked radio.
- **Settings changes** go through App's `changeSettings` unchanged. App re-renders the Table with the new
  `showOpponentStyles` at once, so labels disappear behind the open overlay and stay hidden after closing, on the same
  hand. `defaultSpeed` only feeds Game Config (`gameConfigDefaults`). The session's `table.config.speed` is never
  touched (AC#9).

### Error handling and configuration
- A save failure is logged as today, the control reverts, and the overlay shows the alert (A-5).
- The Settings control is `disabled` while `leaving` (like Home, TASK-10.2 A-4). The overlay can't be open while
  leaving, because Leave table and the dialogs are inert behind it.
- No new configuration, storage or dependency.

## 6. Behaviour specification

### SPEC-01: The header Settings control
- Verifies: AC#1, DoD#8
- Behaviour: Given a `TableView` rendered with `onSettings`, Then `.table-header-actions` holds, in order, the
  Speed radiogroup, `Home`, the Settings control (class `table-settings`, accessible name exactly `Settings`) and
  `Leave table`. The control is `disabled` while `leaving`. Given `TableView` without `onSettings`, or
  `TableScreen`/`Table` without `settingsOverlay`, Then the markup is exactly today's (no `table-settings`, same
  button count). Given `SettingsDialog` with settings loaded, Then it renders the heading `Settings`, the close
  control, Play (Default speed Rapid/Realistic), Display (`Show opponent styles at the table`), Your data and the
  version line, with section headings `h3`, and no `← Home`. `SettingsScreen`'s HTML equals the pre-change HTML
  (the existing locked Settings unit tests pass unchanged).
- Verification: acceptance `tests/ui/settings-overlay.acceptance.test.tsx::the table header offers Settings between Home and Leave table only when the overlay is wired, and the overlay shows the Settings content`

### SPEC-02: Settings opens as an overlay above the table
- Verifies: AC#1, DoD#8
- Behaviour: Given a new default game (paused clock, stubbed replay words) played with check/call until the
  user is to act on the turn street (`section[aria-label=Table][data-street=turn]`, enabled Your actions),
  When the user clicks the header Settings control, Then `getByRole('dialog', { name: 'Settings' })` is visible,
  contains the Default speed group and the `Show opponent styles at the table` checkbox, has no `← Home`
  button, and the Table region, board and seats are still in the DOM and visible behind it.
- Verification: acceptance `e2e/settings-overlay.spec.ts::settings opens over the table on my turn and closing shows the same hand with me still to act`

### SPEC-03: Closing returns to exactly the same table
- Verifies: AC#2
- Behaviour: Given SPEC-02's open overlay, with the header line, street, board cards, every seat's stack, the pot
  line, the to-act seat and `data-action-count` recorded before opening, When 5 000 ms of fake time pass and
  the user closes the overlay, Then all of those are equal to the recorded values, the user's Your actions
  buttons are enabled, and the user's seat shows no new action (count unchanged, so nothing was taken for the
  user).
- Verification: acceptance `e2e/settings-overlay.spec.ts::settings opens over the table on my turn and closing shows the same hand with me still to act`

### SPEC-04: The session stays active
- Verifies: AC#3
- Behaviour: Given the overlay open over a session with at least one completed hand, When the stores are read
  (`storedSessions`, `storedReports`), Then the session record exists with `endedAt` absent or null, no report
  has its `sessionId`, `history.length` equals its value before opening, and the Table region is still shown. After
  closing, the next hand plays on in the same session id.
- Verification: acceptance `e2e/settings-overlay.spec.ts::the session stays active with no report while settings is open`

### SPEC-05: Hiding styles in the overlay applies mid-hand
- Verifies: AC#4
- Behaviour: Given a fresh install (styles shown) and the user to act mid-hand with every bot seat showing
  `[data-part="style"]`, When the user opens the overlay, unchecks `Show opponent styles at the table` and
  closes it, Then the header shows the same `Hand #n` as before opening and no seat has `[data-part="style"]`. The
  stored settings record has `showOpponentStyles: false`.
- Verification: acceptance `e2e/settings-overlay.spec.ts::turning styles off in the overlay hides them on the same hand`

### SPEC-06: Focus is trapped in the overlay and returns to the control
- Verifies: AC#5, DoD#8
- Behaviour: Given the overlay opened with the header Settings control (settings loaded), Then the close control is
  focused. When the user presses `buttonTabKey(page)` 8 times, Then after every press `document.activeElement`
  is inside the dialog. The visited set includes the close control, the checked Default speed radio and the styles
  checkbox, and wraps from the checkbox to the close control. The same holds for 8 presses of Shift plus that key.
  When the user presses Escape, Then the dialog is gone and the header Settings control is focused. When it is
  reopened and closed with the close control (Enter on it), Then the Settings control is focused again.
  Chromium and WebKit.
- Verification: acceptance `e2e/settings-overlay.spec.ts::tab stays inside the settings overlay and closing returns focus to the settings control`

### SPEC-07: Bots don't act while the overlay is open
- Verifies: AC#6
- Behaviour: Given a Realistic-speed game (Game Config Speed Realistic) under the paused clock, and Ben's seat
  just became the to-act seat (no time run since), When the user opens the overlay and 10 000 ms of fake time
  run in 50 ms slices, Then `data-action-count` is unchanged and Ben's seat is still to act. When the user closes
  the overlay at fake time C, Then Ben's action (count + 1) appears no earlier than C + 800 ms and by C + 3 000 ms
  (50 ms slices; the Realistic bounds of `e2e/realistic-pace.spec.ts`).
- Verification: acceptance `e2e/settings-overlay.spec.ts::no bot acts while settings is open and the next bot acts at realistic pace after closing`

### SPEC-08: The auto-deal wait resumes with its remaining time
- Verifies: AC#7
- Behaviour: Given a game where the user folds preflop as their only action (no Hand Review opens), When
  `Hand over` appears at fake time R, 500 ms more run, the user opens the overlay, 10 000 ms run, and the user
  closes it at time C, Then during the open period the header keeps `Hand #n` and `Hand over` stays shown. At
  C + 950 ms the header still reads `Hand #n`, and by C + 1 050 ms it reads `Hand #n+1` (50 ms slices).
- Verification: acceptance `e2e/settings-overlay.spec.ts::the next hand is dealt 1.0 s after closing when settings opened 0.5 s into the auto-deal wait`

### SPEC-09: The session clock stops while the overlay is open
- Verifies: AC#8
- Behaviour: Given a stored paused Rapid cash session with `playingMs` 720 000, resumed and run to the user's turn
  so the clock reads `Played 12:00` (ms since resume < 1 000), When the user opens the overlay, 60 000 ms of fake
  time run, and the user closes it, Then the clock reads `Played 12:00` while open and right after closing. When the
  hand is then played to its result at fake time E (elapsed since resume T ms in total), Then the stored session's
  `playingMs` is within 100 ms of 720 000 + T − 60 000.
- Verification: acceptance `e2e/settings-overlay.spec.ts::the clock and stored playing time leave out the 60 s settings was open`

### SPEC-10: Default speed changed in the overlay leaves the session's speed alone
- Verifies: AC#9
- Behaviour: Given a fresh install, a default game at Rapid at the user's turn, When the user opens the overlay,
  chooses Default speed `Realistic` and closes it, Then the header Speed `Rapid` radio is still checked. After
  the current hand completes, the stored session's `config.speed` is `rapid` and the stored settings'
  `defaultSpeed` is `realistic`. When the user goes Home with the header Home control and opens New game, Then
  Game Config's Speed shows `Realistic` checked.
- Verification: acceptance `e2e/settings-overlay.spec.ts::a default speed chosen in the overlay keeps the session at rapid and applies to the next new game`

### SPEC-11: The clock's refresh timer and time stop while frozen and resume after
- Verifies: AC#10, AC#8
- Behaviour: (happy-dom, fake timers, fake `now`)
  (a) Given `SessionClock` mounted with `ticking={false}`, Then no interval timer is live. When `now` advances
  5 000 ms and 5 000 ms of timers run, Then the text is unchanged. When it is re-rendered with `ticking={true}`,
  Then one 1 000 ms interval is live, and after 1 000 ms the text shows the advanced time.
  (b) Given `useSessionClock(600_000, now, paused)` mounted with `paused=false`, When 60 000 ms pass, Then it
  reads 660 000. When re-rendered with `paused=true` and `now` advances 60 000, plus a hidden→visible
  `visibilitychange` while paused, Then it still reads 660 000. When re-rendered with `paused=false` and `now`
  advances 1 000, Then it reads 661 000.
  (c) `clockTicking`: false whenever `settingsOpen` is true (for every step and prompting value). Otherwise
  `prompting || step !== 'bot'` (all combinations).
- Verification: acceptance `tests/ui/session-clock-freeze.acceptance.test.tsx::the clock refresh stops while ticking is off or settings is open and resumes after`

### SPEC-12: Remaining-wait arithmetic
- Verifies: AC#7
- Behaviour: `holdWait({handNumber: 4, startedAt: 1000, delayMs: 1500}, 1500)` → `{handNumber: 4, leftMs: 1000}`.
  At now 2600 → leftMs 0 (never negative). At now 1499.4 → leftMs 1001 (ceil). `resumeDelay({4, 1000}, 4, 1500)`
  → 1000. `resumeDelay({4, 1000}, 5, 1500)` → 1500. `resumeDelay(null, 4, 1500)` → 1500. Re-hold of a resumed
  wait: `holdWait({4, startedAt: 10_500, delayMs: 1000}, 10_800)` → leftMs 700.
- Verification: unit `tests/table/frozen-wait.test.ts::holds and resumes the remaining wait`

### SPEC-13: Overlay accessibility, size and requests
- Verifies: AC#1, AC#5, DoD#1, DoD#8, DoD#9
- Behaviour: Given the overlay open at the user's turn at 1280×720, Then `axeWithPausedClock` reports zero
  serious or critical violations, in Chromium and WebKit. The header Settings control and the overlay's close
  control, radios and checkbox are each ≥ 44×44 CSS px. With the default font and with the wide-font stand-in
  (`* { font-family: Verdana, "DejaVu Sans", sans-serif !important; }`), the dialog's box lies inside 0…1280 ×
  0…720 and the document has no horizontal scroll. Every request during the test goes to `http://localhost:4173`.
- Verification: acceptance `e2e/settings-overlay.spec.ts::the settings overlay passes axe, has 44 px targets, fits 1280 x 720 and makes no outside requests`

### SPEC-14: Save failure message in the overlay
- Verifies: AC#4
- Behaviour: Given `SettingsDialog` with `saveFailed={true}`, Then exactly one
  `<p role="alert" class="settings-error">Your change could not be saved, so the setting is unchanged.</p>`
  follows the dialog header. With `saveFailed={false}` there is none. Given `settings={undefined}`, Then the radios
  and checkbox are `disabled` and the close control is not.
- Verification: unit `tests/ui/settings-overlay.acceptance.test.tsx::the overlay shows the save-failed alert and disables controls while settings load`

### SPEC-15: The overlay is in the screen list and the play-money walk
- Verifies: DoD#8, DoD#9
- Behaviour: `SCREEN_LIST` has `settings-dialog` (component `SettingsDialog`). The screen-list test finds dialogs
  `['BustDialog', 'EndSessionDialog', 'LeaveDialog', 'SaveFailedDialog', 'SettingsDialog']` with nothing unlisted.
  The play-money walk visits `settings-dialog` (D-6) and still visits every entry.
- Verification: acceptance `e2e/play-money.spec.ts::every listed screen and dialog shows only play money`

### SPEC-16: Quality gates; earlier tests unchanged
- Verifies: DoD#2, DoD#3, DoD#4, DoD#5, DoD#6, DoD#7, DoD#10, DoD#11, DoD#12, DoD#13
- Behaviour: Given the finished branch, When the gates run, Then `npm run lint`, `npm run typecheck` and
  `npm test` exit 0 with the coverage thresholds held (the golden-spot suite runs inside `npm test`). Every AC has
  the automated test named above. `src/table/frozen-wait.ts` imports nothing from `src/ui` and uses no browser
  global. No file under `src/engine`, `src/bots`, `src/advice`, `src/stats`, `src/playtest` or `src/storage`
  changes, so the playtest is unchanged by construction (DoD#7) and there is no DB version change. Every test in
  the §7 "must stay green unchanged" list passes untouched. DoD#10 is N/A (no strategy content). DoD#13 is N/A
  (no service worker exists yet; TASK-13.4 is To Do). CI is green on the branch. `docs/ui/navigation.md` and
  `docs/ui/play-money.md` are updated, and the docs stage publishes the story doc (DoD#12).
- Verification: command `npm run lint && npm run typecheck && npm test && npx playwright test e2e/settings-overlay.spec.ts e2e/play-money.spec.ts e2e/session-clock.spec.ts e2e/sit-and-go-level-header.spec.ts e2e/table-controls.spec.ts e2e/table.spec.ts e2e/leave-mid-hand.spec.ts e2e/next-hand.spec.ts e2e/home-control.spec.ts e2e/history.spec.ts e2e/settings.spec.ts e2e/opponent-styles.spec.ts e2e/default-speed.spec.ts e2e/table.visual.spec.ts e2e/branded-table.spec.ts e2e/speed-choice.spec.ts e2e/table-speed.spec.ts && git diff --quiet main -- src/engine src/bots src/advice src/stats src/playtest src/storage e2e/table.visual.spec.ts-snapshots tests/ui/table-home.acceptance.test.tsx tests/ui/settings.acceptance.test.tsx tests/ui/session-clock.acceptance.test.tsx tests/ui/english-copy.acceptance.test.tsx e2e/session-clock.spec.ts e2e/sit-and-go-level-header.spec.ts e2e/realistic-pace.spec.ts`

## 7. Edge cases
- Overlay opened on the user's turn: there is no timer to freeze, and nothing acts for the user (SPEC-03).
- Opened while a bot step is scheduled or its worker reply is in flight: cancelled and dropped. After closing,
  a fresh pacing delay runs and the decision is the same (SPEC-07).
- Opened during the result's 1.5 s wait: the remainder is kept (SPEC-08, SPEC-12). Opened and closed several
  times: the remainders accumulate correctly (SPEC-12 re-hold). Opened while a review is held: nothing is timed,
  and Deal next hand waits as before.
- Sit-and-go end wait: suspended the same way (A-3). This is covered by the shared helper (SPEC-12). No separate
  e2e test (it needs a finished sit-and-go; the code path is identical).
- Page hidden while the overlay is open: the clock stays stopped and resumes only after closing while visible
  (SPEC-11b).
- Settings still loading (launch read pending): the overlay opens with disabled controls and an enabled close
  control (SPEC-14).
- Save failure while open: alert in the overlay (SPEC-14, A-5). It is cleared on the next open (App `onOpen`).
- A hand write still pending when the overlay opens, then failing: the existing save-failed dialog opens on top
  (top layer order). Both are modal and the Retry/Leave flow is unchanged. No new behaviour, so no SPEC.
- Browser Back while open: App's popstate pauses to Home as today (Table unmounts with the dialog). Not changed.
- Leave table / Home / Speed / Hint behind the overlay: inert (native modal). No SPEC beyond SPEC-06's focus trap.
- **Existing tests — must stay green unchanged** (owner): `tests/ui/table-home.acceptance.test.tsx` (TASK-2.14),
  `tests/ui/table.acceptance.test.tsx` (TASK-3.1), `tests/ui/table-display.acceptance.test.tsx` (TASK-3.3),
  `tests/ui/table-speed.acceptance.test.tsx` (TASK-3.15), `tests/ui/leave-dialog.acceptance.test.tsx`
  (TASK-10.2), `tests/ui/session-clock.acceptance.test.tsx` (TASK-4.9), `tests/ui/english-copy.acceptance.test.tsx`
  (TASK-3.19), `tests/ui/settings.acceptance.test.tsx` (TASK-12.1), `tests/ui/settings-events.acceptance.test.tsx`
  and `tests/ui/default-speed.acceptance.test.tsx` (TASK-12.5), `tests/ui/opponent-styles.acceptance.test.tsx`
  (TASK-12.2), `tests/ui/settings-save-failed.acceptance.test.tsx` (TASK-12.11); e2e: `session-clock.spec.ts`
  (TASK-4.9, header one-row at 1280 wide font), `sit-and-go-level-header.spec.ts` (TASK-5.5, same),
  `table-controls.spec.ts` (TASK-3.17, Tab reach/44 px), `table.spec.ts` (TASK-3.1, `BUTTON_NAME` on the harness),
  `realistic-pace.spec.ts` (TASK-3.18), `speed-choice.spec.ts` (TASK-2.11), `table-speed.spec.ts` (TASK-3.15),
  `next-hand.spec.ts` (TASK-3.4, 1.5 s deal), `leave-mid-hand.spec.ts` (TASK-10.2/10.13), `home-control.spec.ts`
  and `history.spec.ts` (TASK-2.14/2.20), `settings.spec.ts` (TASK-12.1 et al.), `opponent-styles.spec.ts`
  (TASK-12.2), `default-speed.spec.ts` (TASK-12.5), `settings-save-failed.spec.ts` (TASK-12.11),
  `settings-save-held.spec.ts` (TASK-12.12), `table.visual.spec.ts` + snapshots and `branded-table.spec.ts`
  (harness-rendered; no Settings control per A-7).
- **Locked tests to edit:** only the two in D-6 (TASK-2.15).

## 8. Security considerations
- Trust boundaries: none new. The overlay edits the same settings record through the existing validated
  `writeSettings` (`parseSettings`).
- No authn/authz, secrets, injection surface, logging of sensitive data, new dependency or randomness. The bot
  delay draw is unchanged (`botActionDelayMs`).

## 9. Non-functional
- No new timer or interval while the overlay is closed. The realistic-pace timing tests stay unchanged and green
  (SPEC-16). While it is open, the overlay removes timers rather than adding them.
- Header stays on one row at 1280×720 with default and wide fonts (existing locked checks; see Q-1 for the margin).
- Targets ≥ 44×44 CSS px (REQ-057.4), axe clean (REQ-057.1), native controls reachable by Tab (REQ-057.2).
- No speed/scale test is added. All new e2e tests use the paused clock and run in the default group.

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run dev`. Start a game, press the header Settings control mid-hand, toggle styles, close. E2E:
  `npx playwright test e2e/settings-overlay.spec.ts e2e/play-money.spec.ts`
- New tests:
  - `tests/ui/settings-overlay.acceptance.test.tsx` → SPEC-01, SPEC-14
  - `tests/ui/session-clock-freeze.acceptance.test.tsx` → SPEC-11
  - `tests/table/frozen-wait.test.ts` → SPEC-12
  - `e2e/settings-overlay.spec.ts` → SPEC-02 … SPEC-10, SPEC-13
  - Locked edits D-6 → SPEC-15
- Builder: put probes only in the scratchpad, never in the repo.
- Judge scenario:
  1. Run the SPEC-16 command (both browsers).
  2. In `npm run dev`, start a Realistic game. When a bot is "To act", open Settings from the header. Wait
     10 s: nothing moves and the clock is frozen. Close: the bot acts within about 1–3 s, and focus is on the
     Settings control.
  3. Fold preflop. When "Hand over" shows, open Settings at once, wait, then close. The next hand comes about 1 s
     later, not instantly.
  4. Mid-hand, open Settings, uncheck "Show opponent styles", close. The labels are gone on the same hand number.
     Change Default speed to Realistic. The header still shows the session's speed, and New game (via Home)
     preselects Realistic.
  5. With the overlay open, Tab and Shift+Tab cycle inside it, and Escape closes it.

## 11. Open questions
- None. Q-1 and Q-2 resolved in `qa.md` (D-1, D-2).

## 12. Clarifications log
See `doit/TASK-12.3/qa.md`.
