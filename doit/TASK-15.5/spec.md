# Spec: TASK-15.5 — Pause the check panel while the Settings overlay is open

Status: READY (approved 2026-12-12, autopilot; no ask items)
Task: TASK-15.5 · Parent/epic: TASK-15 · Requirements: REQ-103 (103.12, 103.4), REQ-105 (105.1), REQ-102 (102.8) · Dream: tlh-fixes-and-prefs

## 1. Summary
While the Settings overlay is open over the table, the check panel's 1.0 s timer stops with the rest of play. When
the overlay closes, the panel stays up for the time it still had left (1.0 s minus the time already shown) and then
goes. The auto-deal wait already pauses for Settings (TASK-12.3), so the next hand is still dealt 1.5 s after the
result, counting only time outside the overlay, and never while the panel is visible. The change is local to the
panel's timer hook, `useCheckPanel`, which reuses the remaining-time arithmetic that TASK-12.3 built for the deal wait.

## 2. Scope
- In scope:
  - `src/ui/table/useCheckPanel.ts`: optional `paused` and `now` arguments. While paused, no hide timer runs and
    the remaining time is kept. On resume, a timer is set for exactly the remainder.
  - `src/ui/table/Table.tsx`: passes `settingsOpen` (the same flag that sets `frozen`) and `options.clockNow` to
    `useCheckPanel`.
  - One new component test (fake timers) and one new e2e journey.
  - `docs/ui/review.md`: one paragraph in the "Check panel" section.
- Not doing:
  - Any change to the auto-deal, the bot pause or the session clock (`useTableSession.ts`, `frozen-wait.ts`,
    `useSessionClock.ts`). They already pause for Settings (TASK-12.3). AC#2 only needs to be verified.
  - Holding the deal on the panel (`holdNextHand`). TASK-15.1 D-3 still applies (see Rules).
  - Pausing the panel for anything other than the Settings overlay. That includes the hidden-tab
    (`visibilitychange`) case and the rebuy/leave prompts (`paused: prompting`). REQ-103.12 names only Settings.
  - The live-region text (TASK-15.4). It follows `visible` and so stays "Correct fold" while paused, with no
    change.
  - Edits to any locked test file, including `tests/ui/check-panel.acceptance.test.tsx`, `e2e/check-panel.spec.ts`
    and `e2e/settings-overlay.spec.ts`.
  - Any wall-clock timing test (REQ-105.1). All new timing checks use fake clocks.
- Scope budget: files=5, lines=420

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | If the fold's grade lands while the overlay is already open (the user opens Settings within one worker round trip of folding), the panel becomes visible at once, its timer starts paused with the full 1000 ms, and it runs for 1000 ms after the overlay closes. | yes | "Paused with the rest of play" means none of the 1.0 s passes inside the overlay. In normal play this cannot happen, because the grade lands a few ms after the fold. | Do not show a panel that would arrive under the overlay. |
| A-2 | The panel pauses only for the Settings overlay (`settingsOpen`). It does not pause for a hidden tab or the rebuy/leave prompts. | yes | REQ-103.12 names only Settings. A hidden tab already throttles timers, and the deal is far later anyway (Rules). | Pause on the same conditions as `useSessionClock` (Settings or hidden tab). |
| A-3 | The ±0.1 s of AC#1 and the "1.5 s" of AC#2 are checked under Playwright's paused page clock, advanced in 50 ms slices (`slices`, `slicesUntil`). Bounds: panel hidden 600 ± 100 ms after Close; the deal at 1500 ± 100 ms of outside-overlay time after the result. | yes | This matches the precedent in `e2e/settings-overlay.spec.ts:317-347` and `e2e/check-panel.spec.ts`. It is deterministic, so not a slow/timing check (DoD#6). | A real-time `e2e:slow` check. |
| A-4 | The axe check runs once with the overlay open over the visible panel, through `checkState(page, 'table:check-panel-settings', 'paused')` (`e2e/support/a11y-sweep.ts:26`). The locked `e2e/a11y-sweep.spec.ts` is not edited. | yes | It is the one new screen state this story creates. The same precedent as TASK-15.1 A-6. | No axe check (the story arguably changes no screen). |

## 3. Current system
- **Stack.** React 19 + TypeScript + Vite. Vitest (happy-dom) for components, Playwright (Chromium + WebKit) for
  e2e. `npm test` = `vitest run --coverage` (`package.json` scripts). Slow checks live under `npm run test:slow` and
  `npm run e2e:slow`.
- **The panel timer today.** `useCheckPanel()` runs a plain `setTimeout(…, CHECK_PANEL_MS)`. `show()` restarts it,
  and unmounting clears it (`src/ui/table/useCheckPanel.ts:6-23`). `CHECK_PANEL_MS = 1000` is defined in
  `src/table/check-panel.ts`. Table wiring: `const check = useCheckPanel()` (`src/ui/table/Table.tsx:834`),
  `checkPanel={check.visible}` (`Table.tsx:1025`), and the live region reads `check.visible` (`Table.tsx:1028-1030`).
- **The existing Settings pause (codebase answer to "find the pause mechanism").** `Table` holds
  `const [settingsOpen, setSettingsOpen] = useState(false)` (`Table.tsx:845`) and passes it as
  `frozen: settingsOpen` to `useTableSession` (`Table.tsx:867`). While `frozen`, `useTableSession` schedules no deal
  or bot step (`src/ui/table/useTableSession.ts:334`) and stops the session clock (`useSessionClock(…, frozen)`,
  `useTableSession.ts:243`, `src/ui/table/useSessionClock.ts:9-35`). It also holds the done-step wait with its
  remaining time: `heldWait = holdWait(running, now())` on freeze, and `resumeDelay(heldWait, handNumber, full)` on
  thaw (`useTableSession.ts:395-411`). The pure helpers are `holdWait` / `resumeDelay` in
  `src/table/frozen-wait.ts:18-32`. The time source is `clockNow ?? performance.now()` (`useTableSession.ts:268-270,
  395`). The header clock's ticking also reads `settingsOpen` (`clockTicking`, `Table.tsx:748-749`).
- **AC#2 is already met by the deal code.** The deal wait starts at the result (`nextHandDelay`, 1500 ms) and is
  held and resumed across the overlay with its remainder (above). The TASK-12.3 journey
  `e2e/settings-overlay.spec.ts:317` ("dealt 1.0 s after closing when settings opened 0.5 s into the auto-deal
  wait") already verifies this without a panel.
- **Locked test constraints.** `tests/ui/check-panel.acceptance.test.tsx:22-70` calls `useCheckPanel()` with no
  arguments under `vi.useFakeTimers()`. It expects `show` to be stable, exactly 0 timers while hidden and 1 while
  visible, and none after unmount. The new arguments must be optional and keep this behaviour when not paused.
- **Existing code to reuse:**
  - `src/table/frozen-wait.ts` `holdWait` → the remaining time on pause: `max(0, ceil(delayMs − (now − startedAt)))`.
    Do not write a second formula.
  - `Table.tsx` `settingsOpen` → the pause flag (the same one that drives `frozen`).
  - `TableProps` `clockNow` (in `...options`, consumed by `useTableSession`) → the panel's time source, so the
    panel and the deal wait read one clock.
  - The component-test pattern from `tests/ui/session-clock-freeze.acceptance.test.tsx:14-65` (fake `now`,
    `vi.useFakeTimers`, `createRoot` + `act`).
  - `e2e/check-panel.spec.ts` → `WORDS = [664, 1, 2, 3]`, the `recordPanel` MutationObserver init script, and
    `expectPanelAtOnce`. These are copied into the new spec, because the locked file exports nothing.
  - `e2e/settings-overlay.spec.ts:52-100` → the `settingsControl`, `overlay`, `closeControl` and `openOverlay`
    locators (copied).
  - `e2e/support/paused-clock.ts` `installPausedClock`, `settle`, `slices`, `slicesUntil`, `runUntilMyTurn`.
    `e2e/support/table-harness-bundle.ts` `stubReplayWords`. `e2e/support/a11y-sweep.ts` `checkState`.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | `useCheckPanel(paused = false, now = () => performance.now())`. The flag is `settingsOpen`, and `now` is `options.clockNow` (undefined → default). | Pass `frozen` from `useTableSession`; a global pause context | It is the exact flag TASK-12.3 uses for `frozen`. The default arguments keep the locked TASK-15.1 test valid. | no | n/a |
| D-2 | Remaining time comes from `holdWait({ handNumber: 0, startedAt, delayMs }, now()).leftMs`. The hand number is unused by the panel (always 0). | Own arithmetic | One formula for "time left after a freeze" (whole ms, never negative). | no | n/a |
| D-3 | No hold on the deal. The panel can never be visible at the deal, because both timers stop and start at the same commit (`settingsOpen`). See Rules. | Add `check.visible` to `holdNextHand` | A hold restarts the 1.5 s on release (`useTableSession.ts:66`) and would break AC#2's "1.5 s after the result". | no | n/a |

## 5. Design

### Files to create / modify
- `src/ui/table/useCheckPanel.ts` — optional `paused` / `now` arguments; pause and resume the hide timer.
- `src/ui/table/Table.tsx` — `useCheckPanel(settingsOpen, options.clockNow)`; `settingsOpen` must be declared before
  this call (move the `useCheckPanel` line below `Table.tsx:845`, or move the state above it).
- `tests/ui/check-panel-pause.acceptance.test.tsx` — new: SPEC-02, SPEC-03.
- `e2e/check-panel-settings.spec.ts` — new: the one journey, SPEC-01.
- `docs/ui/review.md` — "Check panel" section: a paragraph on the Settings pause.

### Components, interfaces and data
```ts
/** The check panel's visibility: show() makes it visible at once and (re)starts a CHECK_PANEL_MS timer that hides
 *  it. While `paused` (TASK-15.5: Settings is open) no timer runs and the time left is kept; when `paused` turns
 *  off, the panel hides after exactly that time left. No timer runs while hidden or after unmount. `now` is the
 *  monotonic time source (default performance.now()). */
export function useCheckPanel(
  paused?: boolean,
  now?: () => number,
): { readonly visible: boolean; readonly show: () => void };
```
Internal state (refs, not rendered): `running: { startedAt, delayMs } | null` (a timer is set), `leftMs: number |
null` (visible and paused). `visible` is the only React state. `show` stays stable (`useCallback`, empty deps).
It reads `paused` and `now` through refs.

### Rules and algorithms
- `show()`: clear any timer. Set `visible = true` and `leftMs = CHECK_PANEL_MS`. If not paused, start a timer for
  `leftMs` (record `running = { startedAt: now(), delayMs: leftMs }`). Otherwise leave it held (A-1).
- `paused` false → true while a timer runs: `leftMs = holdWait(running, now()).leftMs`. Clear the timer and set
  `running = null`.
- `paused` true → false while `leftMs !== null`: start a timer for `leftMs`, as above.
- Timer fires: `visible = false`, and `running` and `leftMs` become null.
- `paused` changes while hidden: nothing happens, and no timer is set.
- Unmount: clear any timer.
- Worked example (AC#1): show at t = 0. Pause at 400 → left 600. Resume at 3400 → timer 600 → hidden at 4000.
  Two pauses: show at 0, pause at 300 (left 700), resume at 1300, pause at 1600 (left 400), resume at 5000 → hidden
  at 5400.
- Deal never overlaps the panel (AC#2), counting outside-overlay time only, where both clocks stop and start at the
  same commit. The panel is shown at s = fold f + one worker round trip (< 100 ms) and hides at s + 1000. The
  result r is at or after f, and the deal is at r + 1500 ≥ f + 1500 > s + 1000. Under A-1 (grade lands inside
  the overlay), the panel's 1000 ms starts at Close. The result cannot come inside the overlay, because bots are
  frozen. So either r came before the open, with less than one round trip between f and the open, which leaves
  > 1400 ms of deal wait at Close; or r comes after Close, which leaves ≥ 1500 ms. In both cases 1000 < remaining
  deal wait.

### Error handling and configuration
- No errors are possible: the hook does no I/O. `now()` is trusted to be monotonic.
- There is no configuration and no new setting.

## 6. Behaviour specification

### SPEC-01: Settings opened 0.4 s into the panel pauses it; it goes 0.6 s after Close, and the deal counts only outside time
- Verifies: AC#1, AC#2, DoD#1, DoD#4, DoD#5
- Behaviour: Given a fresh profile, `installPausedClock`, every replay code stubbed to `[664, 1, 2, 3]`, the
  `recordPanel` init script, New game with defaults (Cash, 6 players, Rapid), and `runUntilMyTurn` on hand #1 (the
  user holds `2d 7s`). When Fold is clicked, the panel is visible after `settle` with 0 ms of fake time advanced
  (recorded `shownAt = S`). Then `slices(page, 8)` (400 ms) runs. The Settings control is clicked (overlay visible;
  `openAt = performance.now()`). `checkState(page, 'table:check-panel-settings', 'paused')` passes. Then 3000 ms of
  fake time runs in 60 slices, checked after every 20 slices: the panel is visible, the header still ends
  `Hand #1`, and `hiddenAt` is empty. Then Close is clicked (overlay hidden; `closeAt = performance.now()`). Then,
  with `slicesUntil` running until hand #2's header: the panel's first `hiddenAt − closeAt` is in [500, 700]; the
  recorded result time R and the first header ending `Hand #2` at time D satisfy `(D − R) − overlap([R, D],
  [openAt, closeAt])` in [1400, 1600]; every recorded header change ending `Hand #2` has `panel: false`; and the
  first `hiddenAt` < D. Every request URL starts with `http://localhost:4173` (REQ-102.8). It runs in Chromium and
  WebKit (the default Playwright projects).
- Verification: acceptance `e2e/check-panel-settings.spec.ts::settings opened 0.4 s into the check panel pauses it, and it goes 0.6 s after closing with the deal still 1.5 s of play after the result`

### SPEC-02: The hook keeps the time left while paused and hides after exactly that time on resume
- Verifies: AC#1, DoD#1
- Behaviour: Given `vi.useFakeTimers()`, a fake `now` starting at 0 (advanced together with the timers), and a
  probe rendering `useCheckPanel(paused, now)` in `StrictMode`. When `show()` is called with `paused = false`, then
  400 ms pass, then the probe is re-rendered with `paused = true`, Then `visible` is true and
  `vi.getTimerCount()` is 0. After 3000 ms more, `visible` is still true and the timer count is still 0. When
  re-rendered with `paused = false`, the timer count is 1. After 599 ms, `visible` is true; after 1 ms more,
  `visible` is false and the timer count is 0. Two pauses (show at 0, pause at 300, resume at 1300, pause at 1600,
  resume at 5000): visible at 5399, hidden at 5400. `show` is the same function across every re-render.
- Verification: acceptance `tests/ui/check-panel-pause.acceptance.test.tsx::the check panel keeps its time left while settings is open and hides after exactly that time once it closes`

### SPEC-03: Edge cases: show while paused, pause while hidden, show after a pause, unmount while paused
- Verifies: AC#1, DoD#1
- Behaviour: Given the probe from SPEC-02:
  (a) with `paused = true`, `show()` → `visible` true, timer count 0. After 5000 ms, still visible. Unpause → hidden
  exactly 1000 ms later (visible at 999) (A-1).
  (b) while hidden, toggling `paused` true → false → true → false leaves timer count 0 and `visible` false.
  (c) show, 300 ms, pause, resume, then `show()` again → hidden exactly 1000 ms after the second `show()` (a new
  show restarts the full time).
  (d) show, pause, unmount → timer count 0. Show, unmount without pausing → timer count 0.
  (e) a call with no arguments (`useCheckPanel()`) behaves as `paused = false` (hidden exactly 1000 ms after show).
- Verification: acceptance `tests/ui/check-panel-pause.acceptance.test.tsx::the check panel starts paused when shown under settings, ignores pauses while hidden and restarts on a new show`

### SPEC-04: Quality gates and coverage hold
- Verifies: DoD#2, DoD#3
- Behaviour: Given the change, When the gates run, Then each exits 0 with zero errors, and the coverage thresholds
  in `vite.config.ts` (70 % lines overall, 90 % for the core folders) still pass.
- Verification: command `npm run lint && npm run typecheck && npm test`

### SPEC-05: Timing checks stay off the wall clock and out of every push
- Verifies: DoD#6
- Behaviour: Given the two new test files, Then neither is listed in `test:slow` / `e2e:slow`, both use only fake
  clocks (`vi.useFakeTimers` with an injected `now`; `installPausedClock`), and neither asserts on real elapsed
  time. The e2e journey runs as part of `npm run e2e`.
- Verification: command `npm run e2e -- e2e/check-panel-settings.spec.ts`

### SPEC-06: CI is green on the story branch
- Verifies: DoD#7
- Behaviour: Given the pushed branch `doit/TASK-15.5`, When CI runs, Then the latest run's conclusion is
  `success`.
- Verification: command `gh run list --branch doit/TASK-15.5 --limit 1 --json conclusion`

### SPEC-07: Story documentation
- Verifies: DoD#8
- Behaviour: Given the build, Then `docs/ui/review.md` "Check panel" has a paragraph stating that the panel's
  1.0 s pauses while Settings is open and resumes with the time left, and the deal is unchanged (it is held by
  TASK-12.3's frozen wait). The story doc is published to Backlog.md.
- Verification: manual `docs/ui/review.md` "Check panel" section and `backlog doc list --plain` shows the TASK-15.5 story doc

## 7. Edge cases
- Pause at 0 ms shown, or at ≥ 1000 ms (panel already gone): covered by SPEC-02/03 (b). `holdWait` floors at 0, so a
  resume with 0 ms left hides on the next macrotask.
- Grade lands while the overlay is open: SPEC-03 (a), A-1.
- Repeated open/close: SPEC-02 (two pauses).
- A new `show()` after a pause: SPEC-03 (c). In play it can't happen within one hand (index 0 only), but the hook
  must be correct for it.
- Unmount while paused (Home or Leave from Settings is not possible, but the Table can unmount on navigation):
  SPEC-03 (d).
- Hidden tab: N/A by A-2. The panel is not paused there.
- Concurrency, permissions, invalid input, dependency failure: N/A (no I/O, no input).

## 8. Security considerations
No trust boundary, input, storage, network, secret or dependency change. DoD#5 is checked by SPEC-01 (every
request is same-origin). Randomness: N/A.

## 9. Non-functional
- The panel's remaining time after Close is 600 ± 100 ms in the AC#1 scenario (SPEC-01, fake clock).
- The deal is 1500 ± 100 ms of outside-overlay time after the result (SPEC-01).
- No added CI cost beyond one e2e test in two browsers (about 3.5 s of fake time each).

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run e2e -- e2e/check-panel-settings.spec.ts` (by hand: `npm run dev`, New game, Start game,
  fold 7-2 offsuit at your first turn, open Settings at once, wait a few seconds, close it: the panel stays briefly
  and then goes, and the next hand comes about 1.5 s after the result)
- New tests: `tests/ui/check-panel-pause.acceptance.test.tsx` → SPEC-02, SPEC-03; `e2e/check-panel-settings.spec.ts`
  → SPEC-01, SPEC-05.
- Run `npm test`, then `npm run e2e`, one after the other in the foreground.
- Planned re-pins (only if they fail; none expected):
  - `tests/ui/check-panel.acceptance.test.tsx::the check panel shows at once and hides 1000 ms after the last show`.
    The no-argument call must behave as today; a failure means the defaults are wrong. Fix the code, do not re-pin.
  - `e2e/check-panel.spec.ts`, `e2e/check-panel-modes.spec.ts`, `e2e/check-panel-a11y.spec.ts`. They never open
    Settings, so the behaviour is unchanged.
  - `e2e/settings-overlay.spec.ts::the next hand is dealt 1.0 s after closing when settings opened 0.5 s into the
    auto-deal wait`. If hand #1 there is a Correct lone fold, the panel now pauses too. The deal timing is
    unaffected (D-3).
- Judge's end-to-end scenario: run `npm run e2e -- e2e/check-panel-settings.spec.ts e2e/check-panel.spec.ts
  e2e/settings-overlay.spec.ts` (Chromium and WebKit) and confirm all pass. Then do the by-hand Run command once.

## 11. Open questions
(none)

## 12. Clarifications log
See `doit/TASK-15.5/qa.md`.
