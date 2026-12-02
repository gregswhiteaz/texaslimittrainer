# Spec: TASK-1.59 — Fix the early deal after closing Settings during the auto-deal wait (red main CI)

Status: DRAFT
Task: TASK-1.59 · Parent/epic: TASK-1 · Requirements: n/a (guards TASK-12.3 SPEC-08 / REQ-050.7) · Dream: limit-holdem-trainer

## 1. Summary
Main CI run 46776932585 failed at `e2e/settings-overlay.spec.ts:337` (Chromium): 950 ms after Settings closed,
the header already read `Hand #2`. The cause is a **test-harness race, not a product bug**. The product
correctly deals 1 500 ms of unfrozen time after the hand ends. But `slicesUntil` can first notice `Hand over`
one 50 ms slice after the done-step wait really started. That happens when the last bot's advice-worker reply
lands in real time between a check and the next `page.clock.runFor(50)`. The test then opens Settings
550 ms into the wait instead of 500 ms, so 950 ms remains, and the deal lands exactly on slice 19.
This task makes `slicesUntil` wait until no advice-worker request is in flight (and React has committed)
before each check. A real-time reply can then no longer land between a check and the next slice. The locked
test and its assertions are not changed.

## 2. Scope
- In scope:
  - `e2e/support/paused-clock.ts` (not locked): a page-side in-flight worker-request counter, installed by
    `installPausedClock`, and a `settle` step that `slicesUntil` runs before every check (both its bounded and
    unbounded forms).
  - New harness self-test `e2e/paused-clock-helper.spec.ts`. It forces the race (a delayed worker reply plus a
    slow check), is red before the fix and green after, in Chromium and WebKit.
- Not doing:
  - No change under `src/`. The product timer is correct (§3, evidence).
  - No edit to any locked test file, and no assertion removed or loosened (see the §11 sweep).
  - No change to `runUntil`, `runUntilMyTurn`, `slices`, `runFor1000`, `delayWorkerReplies` or
    `axeWithPausedClock` behaviour. The same latent race may exist for other `runUntil` users, but it is out of
    scope until it fails.
  - No new Table timers, no `retries`, no raised timeouts, no `playwright.config.ts` / CI workflow change.
  - The 30× repeat-each proof is a judge/manual check (§10). It is not added to `npm run e2e` or CI.
- Scope budget: files=2, lines=180

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | `settle` gives up silently after 2 000 ms of real time with requests still in flight and lets the check run (the old behaviour) | yes | A hung or deliberately held worker must never turn a harness wait into a hang or a new failure; the cap is well inside `runUntil`'s 10 s real bound | Throw on cap (would turn slow-CI noise into failures) |
| A-2 | "React has committed" = three chained `MessageChannel` hops in the page after the in-flight count reads 0, re-polled until a poll ends at 0 | yes | A worker reply's `setTable` is a default-lane update: React renders and commits it in one scheduler task (MessageChannel). It then posts passive effects (where `useTableSession` reads `now()`) as a second task. Both are queued before our hops. Measured: 15/15 green in each browser with the prototype | rAF-based wait (rAF is faked by `page.clock`) |
| A-3 | `settle` runs only inside `slicesUntil` (both branches), not in `runUntil` / `runUntilMyTurn` / `slices` | yes | Smallest blast radius that fixes the failing line: only 3 spec files call `slicesUntil` | Settle in `runUntil` too (touches ~49 spec files' timing) |
| A-4 | The counter counts `postMessage` calls minus `message` events per Worker, clamped at 0, and drops a worker's count on `terminate()`. A Worker wrapper added *after* `installPausedClock` (e.g. `delayWorkerReplies`) is seen as delivered when the original reply arrives | yes | The advice worker answers every request with exactly one message (`src/ui/advice/worker-host.ts:18`). The client terminates on failure without replies (`src/ui/advice/advice-client.ts:128-135`) | Count only the advice worker by URL (more code, no gain) |
| A-5 | The harness self-test simulates a slow CI runner with `delayWorkerReplies(20)` installed **before** `installPausedClock`, plus a check that waits 100 ms of real time after reading the DOM | yes | Reproduced the CI failure deterministically (15/15 red in each browser, §3) | CPU-load stress (not deterministic: 30/30 green locally) |

## 3. Current system
- Toolchain: Playwright 1.65.1, Chromium + WebKit, `retries: 0`, preview build on :4173 (`playwright.config.ts:1-23`);
  Vitest for unit (`package.json:13-17`); `npm run lint` = sync-copies + eslint + prettier (`package.json:20`).
- **Product wait (correct)** — `src/ui/table/useTableSession.ts`:
  - `now()` is `performance.now()` unless `clockNow` is given (`:368`). `page.clock` fakes `performance.now`, so
    no real time leaks through the time source.
  - When the hand is done, the effect records `runningWait = { startedAt: now(), delayMs }` (`:385`) and sets
    `setTimeout(…, delay)` (`:386-398`).
  - When `frozen` (Settings open), the cleanup clears that timer and `holdWait` keeps
    `leftMs = ceil(delayMs − (now − startedAt))` (`:369-375`, `src/table/frozen-wait.ts:18-23`).
  - On close, `resumeDelay` schedules exactly `leftMs` (`:383`, `src/table/frozen-wait.ts:26-32`).
  - The deal also waits for the hand write (`:390-396`), which can only make it later, never earlier.
  - `nextHandDelay` is 1 500 ms (`src/table/session.ts:659-667`).
  - So the total unfrozen wait is always 1 500 ms from the moment the done-step effect ran.
- **Harness** — `e2e/support/paused-clock.ts`:
  - `installPausedClock` (`:5-8`): `clock.install` + `pauseAt`.
  - `slicesUntil` (`:55-66`) runs `check → runFor(50) → check …`. The check is a Node-side DOM query, and real
    time passes between it and the next `runFor`.
- **Playwright clock** (`node_modules/playwright-core/lib/coreBundle.js`, `_runTo` / `_callFirstTimer`): fires
  each due timer with `now = timer.callAt`, then yields one `MessageChannel` task. The advice worker (real
  thread) is not under the fake clock.
  - At Rapid the bot's decision request is sent from a `setTimeout(0)` (`src/table/bot-pace.ts:30-47`), and the
    bot acts when the worker replies (`:38-42`).
  - The hand-ending bot action, its React commit and the `startedAt: now()` effect can therefore run at fake
    time T: after the check of slice k has already read "no Hand over", but before slice k+1. The test then
    sees `Hand over` at T+50 and believes the wait started there.
- **Evidence** (diagnostic spec run from the scratchpad against the preview build; it spies on `setTimeout`
  calls ≥ 500 ms and records `performance.now()`):
  - The locked test at `--repeat-each=30 --project=chromium` gave 30/30 green locally (the race needs a slow
    runner).
  - Plain diagnostic, 60 runs (Chromium): every time, the wait started at the fake time the test saw
    `Hand over` (`seen − start = 0`), the resume delay was 1000 and the header read `Hand #1` at C+950.
  - Forced lag (`delayWorkerReplies(20)` + 100 ms real delay after each check), 15 runs each in Chromium and
    WebKit: every time `seen − start = 50`, the resume delay was **950**, and the header read **`Hand #2` at
    C+950**. This is exactly the CI failure, in both browsers (it matches the earlier WebKit flake).
  - Same forced lag, with a prototype `settle` before each check, 15 runs each in Chromium and WebKit: every
    time `seen − start = 0`, the resume delay was 1000 and the header read `Hand #1` at C+950.
  - With a 150 ms worker delay plus the prototype: 10/10 gave `seen − start = 0`.
  - Ruled out:
    - an unfaked time source (the product uses only `performance.now`/`setTimeout`, both faked);
    - remaining time taken from a stale timestamp (`holdWait` uses `now()` at freeze time);
    - the overlay opening before the wait is set up. That would make `leftMs` larger (a later deal), never
      smaller.
- Existing code to reuse:
  - `e2e/support/paused-clock.ts` → `installPausedClock`, `slicesUntil`, `delayWorkerReplies`, `runUntilMyTurn`,
    `slices`. The counter follows the `delayWorkerReplies` pattern of a `Worker` subclass in an init script
    (`:85-120`).
  - `e2e/support/table-locators.ts` → `handOver`, `header`, `clickAction`.
  - `e2e/support/table-harness-bundle.ts` → `stubReplayWords` (pinned deal, as in `e2e/settings-overlay.spec.ts:155`).
  - Helper self-test convention: `e2e/keyboard-helper.spec.ts`, `e2e/axe-helper.spec.ts`, `e2e/worker-delay.spec.ts`.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | Classify as a test-harness timing issue (AC#2 second branch); fix in `e2e/support/paused-clock.ts` only | Product change, e.g. anchoring the wait elsewhere (rejected: the product already deals at exactly 1 500 ms of unfrozen time). Unlocking `e2e/settings-overlay.spec.ts` to add a settle step there (Q-1 alternative) | Evidence in §3; no locked file changes | yes | user (Q-1, Q-2, Q-3; auto-accepted 2026-12-01) |
| D-2 | `slicesUntil` settles before each check: poll the in-flight count, then run 3 `MessageChannel` hops, until a poll ends at 0 or 2 000 ms real | Settling after `runFor` only. This is equivalent, because the check comes first, but misses a reply to a request made in the gap | Removes the window in which a real-time reply can land between check and slice | no | n/a |
| D-3 | `installPausedClock` adds the counter init script before `clock.install` | A separate opt-in helper (the locked test cannot call it without being edited) | Only way to reach the locked test unchanged | yes | user (Q-4; auto-accepted 2026-12-01) |

## 5. Design

### Files to create / modify
- `e2e/support/paused-clock.ts` — add `countWorkerRequests` (page init script), `settle(page)`, call
  `settle` inside `slicesUntil`, install the counter in `installPausedClock`; doc comments updated.
- `e2e/paused-clock-helper.spec.ts` — new harness self-test (SPEC-02, SPEC-03, SPEC-04).

### Components, interfaces and data
- `export function countWorkerRequests(): void`. Runs in the page (via `page.addInitScript`). It replaces
  `window.Worker` with a subclass that:
  - keeps a per-instance in-flight count: +1 per `postMessage`, −1 (min 0) per `message` event from a listener
    registered in the constructor;
  - drops the instance's count on `terminate()`;
  - exposes `window.__workerRequestsInFlight(): number`, the sum over live workers.
- `export async function settle(page: Page, maxRealMs = 2000): Promise<void>`. Loops one `page.evaluate`:
  three chained `MessageChannel` hops, then returns `__workerRequestsInFlight?.() ?? 0`. It returns when that
  value is 0, or once `maxRealMs` of Node real time has passed (A-1). It never throws for in-flight requests
  and never advances the fake clock.
- `slicesUntil(page, done, max?)`: same signature and return contract. `await settle(page)` runs before every
  `done()` call. Without `max`, it keeps `runUntil`'s bounds and error messages by wrapping `done`.
- `installPausedClock(page)`: `await page.addInitScript(countWorkerRequests)` before the existing two lines.
  Same signature.

### Rules and algorithms
- Invariant after the fix: when `slicesUntil` returns true at fake time S, every advice-worker reply caused by
  timers fired up to S has already been applied, and its React commit and passive effects have run at fake
  time ≤ S. In particular, the done-step wait `startedAt` equals S (not S−50).
- Worked example (the locked test):
  - Hand over seen at S, so `startedAt` = S. Settings opens at S+500, so `leftMs = 1000`.
  - Closed at C. At C+950 (19 slices) the header reads `Hand #1`. At C+1000 the timer fires, and the second
    `slicesUntil(…, 2)` returns true.
  - Before the fix, on a lagging runner, `startedAt` = S−50 gives `leftMs = 950`, so the header read `Hand #2`
    at C+950.

### Error handling and configuration
- No new errors. A `settle` cap is silent (A-1). Pages without the counter (specs using their own
  `installPausedClock` copies, e.g. `e2e/rapid-pace.spec.ts:153`) make `settle` a single evaluate returning 0.

## 6. Behaviour specification

### SPEC-01: The locked auto-deal resume test holds in both browsers
- Verifies: AC#1
- Behaviour: Given Settings is opened 500 ms after `Hand over` is seen (0.5 s into the 1.5 s auto-deal wait)
  and closed after 10 000 ms, When 950 ms of fake time pass after closing, Then the header still reads
  `Hand #1`, and within two more 50 ms slices it reads `Hand #2`, in Chromium and in WebKit. The file is
  unchanged (`doit.py test-integrity TASK-12.3` / git diff empty).
- Verification: acceptance `e2e/settings-overlay.spec.ts::the next hand is dealt 1.0 s after closing when settings opened 0.5 s into the auto-deal wait`

### SPEC-02: A worker reply that lands between a check and the next slice is seen at the fake time it lands
- Verifies: AC#2, AC#1
- Behaviour: Given `delayWorkerReplies(20)` is installed before `installPausedClock`, the deal is pinned
  (`stubReplayWords`, words `9e3779b9 1 2 3`) and a Rapid game is at the user's first turn. When the user folds
  and `slicesUntil` runs with a check that reads `Hand over` and then waits 100 ms of real time before
  returning, and then 29 more slices (1 450 ms) run. Then the header still reads `Hand #1`, and `slicesUntil(header ends "Hand #2", 2)` returns true. Before
    the fix this test fails in both browsers: the header reads `Hand #2` after the 29 slices. The builder
    records this red run in `build-log.md` before changing `paused-clock.ts`.
- Verification: acceptance `e2e/paused-clock-helper.spec.ts::slicesUntil sees a late worker reply at the fake time it lands`

### SPEC-03: Settle never hangs on a worker that does not reply
- Verifies: AC#2
- Behaviour: Given a page under `installPausedClock` where a blob Worker that never replies has been posted one
  message, When `slicesUntil(page, async () => true)` runs, Then it returns true within 2 000 ms + 1 000 ms of
  real time, and `performance.now()` in the page is unchanged (no fake time ran).
- Verification: acceptance `e2e/paused-clock-helper.spec.ts::slicesUntil gives up waiting for a silent worker after 2 s real`

### SPEC-04: Terminated workers stop counting
- Verifies: AC#2
- Behaviour: Given the same silent blob Worker with one message posted, When it is terminated, Then
  `window.__workerRequestsInFlight()` returns 0 and `slicesUntil(page, async () => true)` returns within
  500 ms real.
- Verification: acceptance `e2e/paused-clock-helper.spec.ts::a terminated worker no longer holds slicesUntil`

### SPEC-05: Every e2e spec stays green with the changed harness
- Verifies: AC#2
- Behaviour: Given the fix (settle in `slicesUntil`, Q-1–Q-3; the counter installed by `installPausedClock`,
  Q-4), When the full `npm run e2e` runs (Chromium and WebKit projects), Then it exits 0 with 0 failed tests in
  both browsers. This explicitly includes `e2e/save-failed.spec.ts` (TASK-13.3, whose fault-injection Worker
  overrides sit on top of the counter), `e2e/settings-overlay.spec.ts`, `e2e/next-hand.spec.ts` and
  `e2e/review.spec.ts`. None of the locked files listed in §11 changes (`git diff main --` on them is empty).
- Verification: command `npm run e2e && npx playwright test e2e/save-failed.spec.ts e2e/settings-overlay.spec.ts e2e/next-hand.spec.ts e2e/review.spec.ts e2e/paused-clock-helper.spec.ts --project=chromium --project=webkit`

### SPEC-06: 30 repeats per browser
- Verifies: AC#3
- Behaviour: Given the fix, When `e2e/settings-overlay.spec.ts` runs with `--repeat-each=30` in Chromium and
  then in WebKit (one run at a time), Then every run passes (30 × 9 tests per browser, 0 failed).
- Verification: manual `npx playwright test e2e/settings-overlay.spec.ts --repeat-each=30 --project=chromium && npx playwright test e2e/settings-overlay.spec.ts --repeat-each=30 --project=webkit`

## 7. Edge cases
- Worker that never replies / held reply → SPEC-03 (cap, A-1).
- Worker terminated with requests pending (advice client failure path) → SPEC-04.
- No counter installed (local `installPausedClock` copies in `e2e/rapid-pace.spec.ts`,
  `e2e/realistic-pace.spec.ts`, `e2e/hand-records.spec.ts`) → `settle` returns at once (§5); these files do not
  call `slicesUntil` today.
- Wrapper ordering with `delayWorkerReplies` → A-4/A-5. `e2e/hint.spec.ts` installs its own clock and never
  calls `installPausedClock`, so nothing changes there.
- Reply that triggers a new request during the flush (e.g. a grade request from the done effect) → the poll
  repeats until a poll ends at 0 (§5).
- Concurrency across tests: page-scoped state only; N/A otherwise.

## 8. Security considerations
Test-only code under `e2e/`. It is not shipped in the build (`vite` builds from `src/`). No new dependencies,
no network calls, no secrets, no randomness. N/A otherwise.

## 9. Non-functional
- Idle cost: one `page.evaluate` per `slicesUntil` check when nothing is in flight (a few ms). Target: the
  wall time of `npx playwright test e2e/next-hand.spec.ts e2e/review.spec.ts e2e/settings-overlay.spec.ts`
  grows by ≤ 20 % versus `main` (judge compares the two runs).
- No change to CI job layout or to opt-in slow groups.

## 10. Test plan
- Test command: `npm test && npm run e2e`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npx playwright test e2e/paused-clock-helper.spec.ts e2e/settings-overlay.spec.ts e2e/next-hand.spec.ts e2e/review.spec.ts`
- New tests: `e2e/paused-clock-helper.spec.ts` → SPEC-02, SPEC-03, SPEC-04.
- Order for the builder: write `e2e/paused-clock-helper.spec.ts` first, run SPEC-02 on the unchanged harness
  and record the red result (expected: `Hand #2` after 29 slices, both browsers). Then change
  `paused-clock.ts`.
- Judge end-to-end scenario: run SPEC-05 (full `npm run e2e`, both browsers, incl. `e2e/save-failed.spec.ts`), then SPEC-06 (30× per browser, one suite at a time). Re-run SPEC-02 with the fix
  reverted (`git stash` of `paused-clock.ts` only) to confirm it goes red. Check
  `git diff main -- e2e/settings-overlay.spec.ts e2e/next-hand.spec.ts e2e/review.spec.ts` is empty.

## 11. Open questions
None. All four were auto-accepted with the recommended option (`doit/TASK-1.59/qa.md`, 2026-12-01).

### Locked-test registry sweep (resolved)
The sweep covered `locked_tests` in `doit/*/state.json`. The fix edits no locked file, and
`e2e/support/paused-clock.ts` is not locked. The run-time behaviour of the locked specs below changes. Each
change was approved, and SPEC-05 gates them all on a green full `npm run e2e` in both browsers.
- Q-1 (approved): `e2e/settings-overlay.spec.ts` (TASK-12.3). The `slicesUntil` calls at `:308`, `:323` and
  `:339` settle before each check. The file stays byte-identical and every assertion is kept.
- Q-2 (approved): `e2e/next-hand.spec.ts` (TASK-3.4). `slicesUntil` at `:70`, `:72` and `:118` settles, so the
  auto-deal timing becomes exact. The file is unchanged.
- Q-3 (approved): `e2e/review.spec.ts` (TASK-9.1). `slicesUntil` at `:127`, `:207` and `:211` settles. The
  file is unchanged.
- Q-4 (approved): the passive counter is installed through `installPausedClock` in the locked specs below.
  Timing changes only where `slicesUntil` is called.
  - `e2e/action-bar.spec.ts` (TASK-3.2)
  - `e2e/action-log.spec.ts` (TASK-4.1)
  - `e2e/action-log-toggle.spec.ts` (TASK-4.3)
  - `e2e/auto-open-review.spec.ts` (TASK-12.6)
  - `e2e/bot-banter-replay.spec.ts` (TASK-12.8)
  - `e2e/banter.spec.ts` (TASK-4.2)
  - `e2e/branded-table.spec.ts` (TASK-3.16)
  - `e2e/deck-colours.spec.ts` (TASK-12.7)
  - `e2e/next-hand.spec.ts` (TASK-3.4)
  - `e2e/report-time.spec.ts` (TASK-10.11)
  - `e2e/review.spec.ts` (TASK-9.1)
  - `e2e/save-failed.spec.ts` (TASK-13.3, fault-injection Worker overrides; named explicitly in SPEC-05)
  - `e2e/seat-chips.spec.ts` (TASK-4.5)
  - `e2e/session-clock.spec.ts` (TASK-4.9)
  - `e2e/settings-overlay.spec.ts` (TASK-12.3)
  - `e2e/sit-and-go-chips.spec.ts` (TASK-5.3)
  - `e2e/sit-and-go-level-header.spec.ts` (TASK-5.5)
  - `e2e/sit-and-go-start.spec.ts` (TASK-5.1)
  - `e2e/storage-warning.spec.ts` (TASK-12.9)
  - `e2e/table-art.spec.ts` (TASK-4.4)
  - `e2e/table-controls.spec.ts` (TASK-3.17)
  - `e2e/table-display.spec.ts` (TASK-10.2, TASK-3.3)
  - `e2e/table-motion.spec.ts` (TASK-4.6)
  - `e2e/table.spec.ts` (TASK-3.1)

## 12. Clarifications log
See `doit/TASK-1.59/qa.md`.
