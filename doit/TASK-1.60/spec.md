# Spec: TASK-1.60 — Fix the flaky session-clock pause check on WebKit (red main CI)

Status: READY (approved 2026-12-02)
Task: TASK-1.60 · Parent/epic: TASK-1 · Requirements: n/a (guards TASK-4.9 REQ-072.1 / REQ-072.2) · Dream: limit-holdem-trainer

## 1. Summary
Main CI run 46930793036 failed at `e2e/session-clock.spec.ts:183` on WebKit: `clock never read Played 30:00 ·
100 hands/hr after 1000 ms fake / 96 ms real`. The CI page snapshot shows the clock still reading
`Played 15:00 · 200 hands/hr`, so the clock never re-rendered during 900 s + 1 s of fake time. The cause is a
**test-harness race, not a product bug**. `runUntilMyTurn` returns as soon as the action buttons are enabled
in the DOM. React runs that commit's passive effects one task later, and one of them is `SessionClock`'s 1 s
`setInterval`. When the page is slow, the test's `page.clock.runFor(~900 000)` starts before the interval
exists. The clock then never ticks inside the 1 s window, and the check fails.
This task makes `runUntilMyTurn` flush the page's queued React work (three `MessageChannel` hops, no fake time)
before it returns. It also makes `runUntil` flush and check once more at its bound before it throws, so a render
queued by the last slice is seen. No locked test file and no assertion changes.

## 2. Scope
- In scope:
  - `e2e/support/paused-clock.ts` (not locked):
    - a new `flush(page)`;
    - `runUntilMyTurn` flushes after its condition holds;
    - `runUntil` flushes and re-checks once at its bound before throwing;
    - a new forced-lag init script `delayMessageChannels(ms)`;
    - an opt-in `TLH_E2E_MC_LAG` env knob in `installPausedClock`, so the locked spec can be run under lag
      unchanged (AC#1).
  - A new harness self-test file `e2e/paused-clock-turn.spec.ts`. It is red before the fix and green after it,
    in Chromium and WebKit.
- Not doing:
  - No change under `src/`. The product clock is correct (§3, evidence).
  - No edit to any locked test file (`e2e/session-clock.spec.ts` is locked by TASK-4.9). No assertion is removed
    or loosened. `expectClockWithinTick`'s 999 ms bound stays (it is right: §3 "Tick bound").
  - No change to `settle`, `slicesUntil`, `slices`, `runFor1000`, `delayWorkerReplies`, `countWorkerRequests` or
    `axeWithPausedClock`. `runUntil` still advances fake time only in 50 ms slices and keeps its bounds,
    defaults and error text.
  - `runUntil` does not settle (wait for worker requests) before every check. That would put a 2 s real-time
    settle cap into every slice of ~70 spec files that use `runUntil` and would collide with its 10 s real
    bound (A-2).
  - No new Table timers, no `retries`, no raised timeouts, no `playwright.config.ts` / CI workflow change.
    `TLH_E2E_MC_LAG` is never set in `npm run e2e` or in CI.
  - The 30× repeat-each proof is a judge/manual check (§10). It is not added to `npm run e2e` or CI.
- Scope budget: files=2, lines=200

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | `flush(page)` = one `page.evaluate` of three chained `MessageChannel` hops. It reuses `flushAndCount` (`e2e/support/paused-clock.ts:42-52`) and ignores the count | yes | A commit's passive effects are a separate scheduler task posted at commit time (`node_modules/react-dom/cjs/react-dom-client.production.js:12931-12937`). The scheduler is MessageChannel-driven (`node_modules/scheduler/cjs/scheduler.production.js:197-205`), so FIFO hops queued after it run after it. Measured: fixes the reproduction 10/10 in each browser (§3) | Full `settle` (also waits up to 2 s for worker replies: slower, and changes when replies land for held-worker tests) |
| A-2 | Only `runUntilMyTurn`'s success path and `runUntil`'s bound path flush. The per-slice loop is unchanged | yes | Smallest blast radius that fixes the failing line. A per-slice flush adds one round trip to every slice of every `runUntil` caller (up to 12 000 slices under a 10 s real bound) | Flush before every `runUntil` check |
| A-3 | Forced lag is "a slow page task queue": `delayMessageChannels(20)` delivers every `MessageChannel` message 20 real ms late, in order, through a blob-worker timer (the `delayWorkerReplies` pattern, `e2e/support/paused-clock.ts:156-187`). It is installed before the worker-request counter, so its timer worker is not counted | yes | It reproduced the CI symptom every time (5/5 in WebKit, 1/1 in Chromium). Delayed worker replies alone (`delayWorkerReplies(20)`) did not reproduce it (5/5 green) | CPU-load stress (not deterministic) |
| A-4 | `TLH_E2E_MC_LAG=<ms>` (unset by default) makes `installPausedClock` add `delayMessageChannels(ms)` first | yes | AC#1 asks for `e2e/session-clock.spec.ts` itself under forced lag, and that file is locked. An env knob reaches it unchanged. It mirrors the existing `TLH_SLOW_TESTS` env opt-in (`package.json:19`) | Copy the scenario only into the new spec (does not run the locked file under lag) |
| A-5 | SPEC-01 runs the fake clock 10 s, not the locked 15 min | yes | Under 20 ms lag each fired tick costs a delayed clock yield: 900 ticks measured ~18 s real per run, near the 30 s default test timeout. The race needs only that the long `runFor` start before the turn's effects run | Keep 15 min with `test.setTimeout` raised |

## 3. Current system
- Toolchain:
  - Playwright 1.65.1, Chromium and WebKit projects, `retries: 0`. Locked specs run on the CSP-free build at
    :4173 (`playwright.config.ts:1-30`).
  - Vitest for unit tests (`package.json:13`).
  - `npm run lint` = sync-copies + eslint + prettier (`package.json:20`); `npm run typecheck` = `tsc`
    (`package.json:21`).
- **The locked test** — `e2e/session-clock.spec.ts` (TASK-4.9):
  - `:183-191`: resume 50 hands / 15:00 played after a 1 h pause.
  - `t0 = performance.now()`, then `runUntilMyTurn`.
  - `runUntilElapsed` (`:82-87`) runs one `page.clock.runFor(900 000 − elapsed)`.
  - `expectClockWithinTick` (`:89-95`) is `runUntil` with `maxFakeMs: 999`.
- **Product clock (correct)**:
  - `useSessionClock` (`src/ui/table/useSessionClock.ts:9-35`) reads the time on every render from `performance.now()`,
    which `page.clock` fakes.
  - `SessionClock` (`src/ui/table/SessionClock.tsx:17-23`) re-renders through a 1 s `setInterval`, set in a
    `useEffect` keyed on `ticking`.
  - `ticking` is false while a bot acts (`src/ui/table/Table.tsx:739-741`, `:977`). So the interval is cleared on the bot
    step and set again by the passive effect of the commit that makes it the user's turn.
  - The pause is excluded because a resumed session starts from the stored `playingMs`
    (`src/ui/table/useTableSession.ts:235`). The away time is never added.
- **Harness** — `e2e/support/paused-clock.ts`:
  - `runUntil` (`:94-115`): `check → runFor(50) → check …`, and throws when `fake >= maxFakeMs` after a failed
    check.
  - `runUntilMyTurn` (`:140-149`) returns as soon as an enabled action button is in the DOM.
- **Playwright clock** (`node_modules/playwright-core/lib/coreBundle.js:12933`, `postTask`):
  - It yields one `MessageChannel` task only between fired timers. A `runFor` with no due timers jumps straight
    to its end, without running any queued page task.
  - The clock creates its channel lazily from the page's `MessageChannel`.
- **Tick bound (the 999 ms is right)**:
  - The interval is set at the user's turn (fake `t0+150` in a normal run), so a tick always falls within
    1 000 ms of any instant. `runUntil`'s last check is after the 20th slice (fake +1 000).
  - The only gap: a tick in the last slice makes React render in a later real-time task, after `runFor`
    returns. The final check can then read the DOM first. The bound re-check closes that gap without adding
    fake time.
- **Evidence** (diagnostic spec in the scratchpad (`diag60/pause.diag.ts`), the locked scenario copied, with
  `setInterval` / `clearInterval` spied in the page):
  - CI artifact `playwright-report-webkit-2` error context: the clock reads `Played 15:00 · 200 hands/hr` at
    failure, so it was never re-rendered after the start.
  - Plain, WebKit 5/5 green:
    - interval set at `t0`, cleared at `t0+50` (bot step), set again at `t0+150` (user's turn), before
      `runUntilMyTurn` returned;
    - the clock read `Played 30:00 · 100 hands/hr` at the first check.
  - `delayWorkerReplies(20)`, WebKit 5/5 green. The interval was set before the long `runFor`.
  - `delayMessageChannels(20)`, no fix, WebKit 5/5 red and Chromium 1/1 red:
    - when `runUntilMyTurn` returned, the log held only `set@t0, clear@t0+50`;
    - the user's-turn interval was set at **E+250…E+500** (E = t0+900 000), after the long `runFor`;
    - every check read **`Played 15:00 · 200 hands/hr`**. This is exactly the CI snapshot.
  - Same lag, with a 3-hop flush after `runUntilMyTurn`, 10/10 green in each of WebKit and Chromium. The
    interval was set at the user's turn, before `runFor`. With full `settle` instead of the flush: also green
    (5/5 WebKit), but ~25 s per run, because settle's 2 s cap is hit.
- Existing code to reuse (path → what to reuse instead of writing new):
  - `e2e/support/paused-clock.ts:42-52` `flushAndCount` → the page function for `flush`.
  - `e2e/support/paused-clock.ts:156-187` `delayWorkerReplies` → the pattern for `delayMessageChannels` (blob-worker
    real timer, held map, ordered release).
  - `e2e/support/hand-records.ts:84` `seedStoredSessions`, `src/table/session.ts` `seatSession`,
    `src/table/session-record.ts` `sessionRecord` → seeding the resumed session in the new spec. Copy the small
    `seededSession` / `seedAndResume` helpers from `e2e/session-clock.spec.ts:47-80`; they are not exported.
  - `e2e/support/table-harness-bundle.ts` `stubReplayWords`, `e2e/support/table-locators.ts` `header`.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | Classify as a test-harness race (AC#2 first branch). Fix it in `e2e/support/paused-clock.ts` only | A product change (e.g. the clock re-rendering on a different trigger), rejected: the product shows the right time on every render, and the race is between the test's fake-time advance and a queued page task. Unlocking `e2e/session-clock.spec.ts` to add a flush there, rejected: it needs a locked edit | Evidence in §3 | yes | user (Q-1, Q-2; auto-accepted, autopilot 2026-12-02) |
| D-2 | `runUntilMyTurn` flushes before returning (affects every locked caller) | Flush only from a new helper (the locked test cannot call it without an edit) | It is the only way to reach the locked test unchanged | yes | user (Q-1; auto-accepted, autopilot 2026-12-02) |
| D-3 | `runUntil` flushes and checks once more at its bound, then throws exactly as before | Leave the final-slice render race open | It only changes runs that would otherwise fail. Passing runs never reach the bound | yes | user (Q-2; auto-accepted, autopilot 2026-12-02) |
| D-4 | `TLH_E2E_MC_LAG` env knob in `installPausedClock` | No knob; prove AC#1 only through the new spec | AC#1 names the locked spec file | no | n/a (A-4) |

## 5. Design

### Files to create / modify
- `e2e/support/paused-clock.ts` — `flush`, `delayMessageChannels`, `runUntilMyTurn` flush, `runUntil` bound re-check,
  `TLH_E2E_MC_LAG` knob in `installPausedClock`.
- `e2e/paused-clock-turn.spec.ts` — new harness self-tests (SPEC-01…SPEC-04).

### Components, interfaces and data
- `export async function flush(page: Page): Promise<void>` runs `page.evaluate(flushAndCount)` once and discards
  the count. It does not advance the fake clock and does not wait for worker replies.
- `export function delayMessageChannels(ms: number): void` is an init script (`page.addInitScript(delayMessageChannels, ms)`).
  - It replaces `window.MessageChannel` with a subclass whose `port1.postMessage` / `port2.postMessage` hold
    each message.
  - Each held message is delivered through the real `postMessage` `ms` real milliseconds later, in posting
    order. The delay comes from a blob Worker's `setTimeout`, which the page clock does not touch.
  - `Number(ms)` is interpolated as in `delayWorkerReplies`.
- `installPausedClock(page)`: if `process.env.TLH_E2E_MC_LAG` is set to a positive integer, it first calls
  `page.addInitScript(delayMessageChannels, Number(...))`. After that it does what it does today: the counter
  init script, `clock.install`, `pauseAt`. Unset, empty or non-numeric: today's behaviour exactly.
- `runUntilMyTurn(page, bounds)`: same signature and error. After `runUntil` returns, `await flush(page)`.
- `runUntil(page, check, opts)`: same signature, defaults and returned value.
  - When a check fails and `fake >= maxFakeMs || real >= maxRealMs`, it calls `await flush(page)` and runs
    `check()` once more.
  - If that check is truthy, it returns that value. Otherwise it throws the same
    `` `${label} after ${fake} ms fake / ${real} ms real` `` (`real` measured before the flush).
  - It never runs a slice past `maxFakeMs`.

### Rules and algorithms
- Worked example (the CI failure):
  - The last bot's action commits at fake `t0+150`: buttons enabled, and the passive effect queued as a
    MessageChannel task.
  - `runUntilMyTurn` sees the buttons. After the fix, `flush` runs three hops, so the queued passive effect
    runs first and `setInterval(…, 1000)` is set at `t0+150`.
  - `runFor(899 850)` fires 899 ticks; React renders the clock.
  - `expectClockWithinTick` reads `Played 30:00 · 100 hands/hr` within the next tick (E+150).
  - Before the fix, under lag, the interval was set at E+250 or later, and no tick fell in [E, E+1000].

### Error handling and configuration
- `flush` inherits `page.evaluate` errors (a closed page throws, as today).
- `TLH_E2E_MC_LAG`: default unset (no lag). Never set in `package.json` scripts or CI.

## 6. Behaviour specification

### SPEC-01: the resumed clock check passes under a slow page task queue
- Verifies: AC#1, AC#2
- Behaviour: Given `delayMessageChannels(20)` installed before `installPausedClock` (Chromium and WebKit), and a
  resumed session seeded with 50 hands and 900 000 ms played, last written 1 h before now (the locked scenario's
  seed). When the test reads `t0`, runs `runUntilMyTurn`, then `page.clock.runFor(10 000 − (now − t0))`, then
  `runUntil(clock text === 'Played 15:10 · 198 hands/hr', { maxFakeMs: 999 })` (198 = round(50 × 3 600 000 ÷
  910 000)). Then `runUntil` returns, and the clock has text `Played 15:10 · 198 hands/hr`. Before the fix the same
  test fails with `… after 1000 ms fake / … ms real` and the clock still reads `Played 15:00 · 200 hands/hr`, in
  both browsers. The builder records the red run in the build log. (10 s instead of the locked 15 min: under the
  20 ms lag every fired tick costs one delayed clock yield, so 900 ticks take ~18 s real; the race is the same.)
- Verification: acceptance `e2e/paused-clock-turn.spec.ts::a resumed clock reads 15:10 within one tick under a slow page task queue`

### SPEC-02: runUntilMyTurn returns only after the turn's queued page work has run
- Verifies: AC#2
- Behaviour: Given `delayMessageChannels(20)`, a new cash game under the paused clock, and `setInterval` calls
  with a 1000 ms delay recorded in the page (spy init script added after `installPausedClock`). When
  `runUntilMyTurn` returns, then (with no fake time advanced) the last recorded 1000 ms interval call is a `set`,
  not a `clear`. That is, the clock's interval for the user's turn already exists. Before the fix the last entry is
  a `clear`.
- Verification: acceptance `e2e/paused-clock-turn.spec.ts::runUntilMyTurn returns after the user's turn effects have run`

### SPEC-03: runUntil sees a render queued by its last slice
- Verifies: AC#2
- Behaviour: Given `delayMessageChannels(20)`, Home under the paused clock, and a fake `setTimeout(…, 1000)` whose
  callback queues a microtask that posts one MessageChannel message. That message sets `document.body.dataset.ticked
  = '1'`. When `runUntil(page, dataset.ticked === '1', { maxFakeMs: 999 })` runs, Then it returns `true`. The page's
  `performance.now()` has advanced by exactly 1 000 ms. Before the fix it throws `… after 1000 ms fake / … ms real`.
- Verification: acceptance `e2e/paused-clock-turn.spec.ts::runUntil sees a change queued by its last slice`

### SPEC-04: runUntil still fails at its bound when the condition never holds
- Verifies: AC#2
- Behaviour: Given Home under the paused clock. When `runUntil(page, async () => null, { maxFakeMs: 100, label:
  'never' })` runs. Then it rejects with a message matching `/^never after 100 ms fake \/ \d+ ms real$/`. The page's
  `performance.now()` has advanced by exactly 100 ms. No extra slice is run, so the bound is not loosened.
- Verification: acceptance `e2e/paused-clock-turn.spec.ts::runUntil still throws at its bound without extra fake time`

### SPEC-05: the locked session-clock spec passes under forced lag, unchanged
- Verifies: AC#1, AC#2
- Behaviour: Given `e2e/session-clock.spec.ts` byte-identical to its locked snapshot. When it runs with
  `TLH_E2E_MC_LAG=20` in Chromium and WebKit, Then the 1-hour pause test passes. On the pre-fix harness it fails
  with `clock never read Played 30:00 · 100 hands/hr after 1000 ms fake / … ms real`. The builder records both runs
  in the build log.
- Verification: manual `TLH_E2E_MC_LAG=20 npx playwright test e2e/session-clock.spec.ts -g "1-hour pause" --repeat-each=5 --workers 1 --timeout 90000` (both projects; ~23 s per run under the lag)

### SPEC-06: 30 runs in a row per browser, and the full suite stays green
- Verifies: AC#3
- Behaviour: Given the fix. When `e2e/session-clock.spec.ts` runs 30 times in a row with `--workers 1` in each
  browser, Then 30/30 pass in each. When the full `npm run e2e` runs (both projects), Then it exits 0 with 0 failed
  tests. `doit.py test-integrity TASK-1.60` reports no locked file changed.
- Verification: manual `npx playwright test e2e/session-clock.spec.ts --repeat-each=30 --workers 1 --project=chromium`, then the same with `--project=webkit`, then `npm run e2e`

## 7. Edge cases
- Bound reached by real time (`real >= maxRealMs`) rather than fake time: same flush-and-recheck path (SPEC-03 covers
  the path; the trigger differs only in the condition).
- Condition never holds: still throws at the same fake time with the same message (SPEC-04).
- A held or silent worker at the user's turn: `flush` does not wait for workers, so it cannot hang or slow those tests.
- A page closed during `flush`: `page.evaluate` throws as any other harness call does today.
- `TLH_E2E_MC_LAG` unset, empty or non-numeric: no lag script is added (today's behaviour).
- Duplicates / permissions / concurrency beyond the above: N/A, test harness only.

## 8. Security considerations
- N/A for product security: test-harness code only, nothing shipped.
- `delayMessageChannels` uses a blob Worker, as `delayWorkerReplies` already does. Locked specs run on the CSP-free build
  (`playwright.config.ts:21-30`).
- `TLH_E2E_MC_LAG` is parsed with `Number` and must be a positive integer, so no string reaches page code.
- No new dependencies.

## 9. Non-functional
- `runUntilMyTurn` costs one more `page.evaluate` per call (three in-page MessageChannel hops, typically < 5 ms real).
- `runUntil` changes cost only on the failure path.
- The new spec file runs in under 15 s per browser (SPEC-01 fires only 10 lagged ticks). That is measured from the
  Playwright list reporter, and keeps the full `npm run e2e` wall time within 5 % of the last green main run.

## 10. Test plan
- Test command: `npm run e2e` (plus `npm test` for the unchanged unit suite)
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npx playwright test e2e/session-clock.spec.ts e2e/paused-clock-turn.spec.ts`
- New tests:
  - `e2e/paused-clock-turn.spec.ts` → SPEC-01, SPEC-02, SPEC-03, SPEC-04.
  - Red before the fix: SPEC-01, SPEC-02 and SPEC-03 must fail on the current harness. SPEC-04 passes before and after.
- Judge end to end (one suite at a time, no background loops):
  - `TLH_E2E_MC_LAG=20 npx playwright test e2e/session-clock.spec.ts -g "1-hour pause" --repeat-each=5 --workers 1 --timeout 90000`
    (both projects; SPEC-05).
  - `npx playwright test e2e/session-clock.spec.ts --repeat-each=30 --workers 1 --project=chromium`, then
    `--project=webkit` (SPEC-06).
  - `npm run e2e`.
  - `python3 ~/.claude/skills/doit/scripts/doit.py test-integrity TASK-1.60`.

## 11. Open questions
None open. Resolved below (see `doit/TASK-1.60/qa.md`).

Locked-test registry sweep (`locked_tests` in `doit/*/state.json`):
- 68 locked spec files use `runUntil`, `runUntilMyTurn` or `slicesUntil`. None is edited.
- `e2e/session-clock.spec.ts` (TASK-4.9) is reached only through the helpers.

- Q-1 (Auto-accepted (Q-1, autopilot 2026-12-02): recommended option, gated on a green full `npm run e2e` in both browsers) — `runUntilMyTurn` will flush queued page work (3 MessageChannel hops, no fake time,
  no worker wait) before it returns. This changes timing in these 38 locked spec files, all left byte-identical.
  The file, then its owning task(s):
  - `a11y-sweep` (TASK-13.11)
  - `action-bar-limits` (TASK-3.7)
  - `action-bar` (TASK-3.2)
  - `action-log-toggle` (TASK-4.3)
  - `auto-open-review` (TASK-12.6)
  - `error-recovery` (TASK-11.15, TASK-13.1)
  - `game-type-choice` (TASK-2.4)
  - `grade-failure` (TASK-9.10)
  - `hint` (TASK-8.1)
  - `hinted` (TASK-8.2)
  - `history` (TASK-2.14, TASK-2.20)
  - `home-control` (TASK-2.14)
  - `home` (TASK-2.1)
  - `leave-mid-hand` (TASK-10.2, TASK-10.13)
  - `observed-resume` (TASK-8.6)
  - `opponent-stats` (TASK-3.14)
  - `pause-history` (TASK-2.20)
  - `paused-clock-helper` (TASK-1.59)
  - `play-money` (TASK-2.15, TASK-10.2, TASK-11.1, TASK-12.1, TASK-12.3)
  - `players-choice` (TASK-1.57, TASK-2.2)
  - `random-seat` (TASK-2.13)
  - `rebuy` (TASK-3.11, TASK-10.1)
  - `report-hints` (TASK-10.7, TASK-10.16)
  - `report-time` (TASK-10.11)
  - `reset-data` (TASK-12.4)
  - `resume` (TASK-2.6)
  - `seat-chips` (TASK-4.5)
  - `session-clock` (TASK-4.9)
  - `settings-overlay` (TASK-12.3, TASK-1.59)
  - `sit-and-go-leave` (TASK-5.11)
  - `sit-and-go-level-header` (TASK-5.5)
  - `speed-choice` (TASK-2.11)
  - `storage-warning` (TASK-12.9)
  - `table-controls` (TASK-3.17)
  - `table-display` (TASK-3.3, TASK-10.2)
  - `table-speed` (TASK-3.15)
  - `table` (TASK-3.1)
  - `worker-delay` (TASK-1.52)

  After the fix, the effects of the turn's commit (e.g. the clock interval) exist before the test advances
  fake time, which is what these tests already assume. Recommended: accept, gated on a green full
  `npm run e2e` in both browsers. Alternative: unlock `e2e/session-clock.spec.ts` only and add the flush at
  `:187` there (needs a locked-test edit).
- Q-2 (Auto-accepted (Q-2, autopilot 2026-12-02): recommended option) — `runUntil` will flush and check once more at its bound before throwing. Behaviour
  changes only for runs that would otherwise fail. It reaches every locked file that calls `runUntil` directly,
  or through `runUntilMyTurn`, `slicesUntil` (unbounded) or `nextTurnPaused` (`e2e/support/table-locators.ts:44-51`).
  That is all 68 swept files, including `next-hand` (TASK-3.4), `review` (TASK-9.1), `update` (TASK-13.8),
  `session-end-failed` / `session-end-retry` (TASK-13.15) and `offline` / `privacy` (TASK-13.4 / TASK-13.5).
  No bound, default or message changes, and no extra fake time is run (SPEC-04). Recommended: accept. Alternative:
  leave the final-slice render race open (only the turn flush, Q-1), which leaves one known flake source in
  `expectClockWithinTick` and every `maxFakeMs`-bounded check.

## 12. Clarifications log
See `doit/TASK-1.60/qa.md`.
