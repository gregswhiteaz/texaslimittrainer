# Spec: TASK-8.3 — Get the hint card within one second

Status: READY
Task: TASK-8.3 · Parent/epic: TASK-8 · Requirements: REQ-055 (REQ-055.1, REQ-055.6) · Dream: limit-holdem-trainer

## 1. Summary
Adds an opt-in Playwright timing test that clicks Hint 200 times at real table decisions in Chromium (preflop,
flop, turn and river at 2, 6 and 10 players). It reports the p95 time from the click to the ready card being
painted, and fails when that p95 is over 1.0 s. A second opt-in test watches Chromium's long-task observer while
hints for multiway river decisions are computed, and fails on any main-thread task over 100 ms.
This is a **test-only story**. A scratch run on the reference Mac (§3, "Measured today") gives a p95 of about
31.5 ms at every size (max 64 ms), about 30× under the limit, with no long task in any hint window. No `src/`
code changes, and no caching or precomputing is needed.

## 2. Scope
- In scope:
  - A pure helper module (`tests/support/hint-speed.ts`) with the limit and its env override, the report line,
    the p95 verdict and the long-task filter. It reuses `p95` and `cellQuotas` from `tests/support/bot-speed.ts`.
  - A unit test of that module that runs on every push. It proves both failure outputs (p95 over the limit, and
    a long task over 100 ms inside a hint window) with injected numbers, because the real code is far too fast
    to fail.
  - A test-only page (`e2e/support/hint-speed-harness.tsx`) that renders the app's real `Table` at 2, 6 or 10
    players with the production advice worker, plus its builder, opener and in-page recorder in
    `e2e/support/table-harness-bundle.ts`.
  - An opt-in Playwright spec (`e2e/hint-speed.spec.ts`), Chromium only, listed in `npm run e2e:slow`.
  - A README entry in the performance list, and the measured p95 in the story notes.
- Not doing:
  - No change to `src/` (advice, worker, hint state, `Table`, `HintCard`). No caching or precomputing of advice:
    the task note says "if needed" and it isn't (§3). If a real run ever exceeds 1.0 s, the optimisation is a
    new story.
  - No timing check in `npm test`, `npm run e2e` or CI. Both Playwright tests skip unless `TLH_SLOW_TESTS=1`
    (standing rule, 2026-11-21).
  - No WebKit timing (Chromium only; WebKit has no Long Tasks API, as in `e2e/responsive-table.spec.ts:87`).
  - No change to `e2e/responsive-table.spec.ts`. It covers REQ-055.6 for **bot** computation only (its windows
    are bot requests, `e2e/support/advice-harness.tsx:28`). This story adds the hint window.
  - No change to `tests/support/bot-speed.ts` or its locked test. Its helpers are imported as they are.
  - No timing of other REQ-055 items (review panel, launch, statistics).
- Scope budget: files=7, lines=420

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | "Latest Chrome" means Playwright's bundled Chromium (1.65.1 ships Chromium 159.0.8154.6) on the reference Mac (Apple M4 Pro). | yes | Same as TASK-6.13 A-1 and every earlier browser timing story (`e2e/rapid-pace.spec.ts:17`). | `channel: 'chrome'`, which needs a local Chrome install the project doesn't provision. |
| A-2 | The hints are clicked in a test-only page that renders the app's real `Table` (`src/ui/table/Table.tsx:620`) with `config = configForPlayers(DEFAULT_SESSION_CONFIG, size)` (`src/table/session.ts:172`), `autoOpenReview={false}`, and the production advice worker (`src/ui/advice/advice.worker.ts?worker&inline` through `sharedAdviceClient`, as in `e2e/support/pace-harness.tsx:24`). It is served at the app's origin. | yes | It is the same component, hint code path and worker as the app, at the default Rapid speed (`src/table/session.ts:127`, 0 ms bot wait). With the review off, the next hand deals by itself 1.5 s later and nothing needs closing between hands. The size comes from `#root[data-players]`. | Drive the shipped app through Home → New game → players → Start game. That adds a review panel to close after each hand and IndexedDB setup, for the same timed path. |
| A-3 | "Card visible" = the first animation frame after the ready card's `[data-part="hint-action"]` node enters the DOM. Each sample is `paintedAt − clickAt`: `clickAt` is the `event.timeStamp` of the click on `button.hint-toggle` while it reads `Hint` (a capture-phase document listener), and `paintedAt` is the `requestAnimationFrame` timestamp scheduled by a `MutationObserver` when that node appears. Both are in the page's `performance.now()` timebase. | yes | It measures in the page, so Playwright's protocol round trips don't inflate it. The frame after the commit is when the card is painted. | Time from the Playwright side (adds about 10–30 ms of CDP overhead). Stop at the DOM insert (misses the paint). |
| A-4 | 200 samples = the 12 cells of `cellQuotas()` from `tests/support/bot-speed.ts:11` (sizes 2, 6, 10 × preflop, flop, turn, river; 17 each for the first 8 cells, 16 for the last 4). At each of the user's turns the test clicks Hint only while that turn's size/street cell is short of its quota, then acts. It acts with Check, else Call, else the first enabled action, so the hand reaches the river. A size is done when its 4 cells are full. A size that is still short after 80 hands throws `Error('<size> players: only <n> of <q> <street> hints after 80 hands')`. | yes | Same even spread as TASK-6.13, reusing its quotas. Check/call keeps the user in to the river. The scratch run filled every cell well within 25 hands per size. | Random clicks. Hints on every decision (puts too many samples on early streets). |
| A-5 | Deals are not pinned: the page uses the app's real replay-code and seating randomness. | yes | A user's hints come from real random deals, and the timing doesn't depend on which cards fall. Every cell fills whatever the deal (A-4 cap). | Pin `stubReplayWords` (`e2e/support/table-harness-bundle.ts:58`) for identical runs. |
| A-6 | When the bust dialog shows, the test clicks `Rebuy` and carries on. | yes | Check/call loses chips over many hands. The scratch run hit a bust once at 10 seats. | Larger stacks, which would need a config the app doesn't offer. |
| A-7 | p95 is nearest-rank (`p95` in `tests/support/bot-speed.ts:21`, the 190th of 200). The verdict passes at exactly the limit ("at most 1.0 s"). | yes | Same definition as TASK-6.13 A-5, reused rather than copied. | Interpolation. |
| A-8 | The limit is 1000 ms, overridable by `HINT_CARD_LIMIT_MS` (a positive finite number, else a RangeError before any page opens). `HINT_CARD_LIMIT_MS=1` makes the opt-in run fail on purpose. | yes | Same pattern as `BOT_DECISION_LIMIT_MS` (`tests/support/bot-speed.ts:45-54`). | No override. |
| A-9 | "Multiway river decision" = a river hint whose ready card lists at least 2 opponent range lines (`#hint-card ul[aria-label="Opponent ranges"] li`). Postflop the card has one line per live opponent (`src/advice/postflop.ts:171-178`, rendered by `src/ui/table/HintCard.tsx:37-41`). The AC#2 test plays 10 seats, clicks Hint at every river decision, and keeps going until it has 3 multiway river windows (cap 60 hands, else `Error('only <n> multiway river hints after 60 hands')`). | yes | The criterion is read from what the user sees, with no DOM internals. Three windows give more than one chance to catch a long task. | Count unfolded seats in the seat list. One window only. |
| A-10 | A long task counts against AC#2 when its duration is over 100 ms and it overlaps a hint window `[clickAt, paintedAt]` (`start < end && start + duration > clickAt`). Tasks outside hint windows (page start-up, which took ~80 ms in the scratch run) are not counted. | yes | AC#2 is "while a hint is being computed". The overlap rule is the one in `e2e/responsive-table.spec.ts:76-77`. | Count every long task in the page. |
| A-11 | No CI print-only branch: the tests are opt-in and never run in CI, like the other e2e slow specs. | yes | CI runs `npm run e2e` without `TLH_SLOW_TESTS`. | Copy the Vitest perf tests' CI mode. |

## 3. Current system
- Hint flow: the toggle (`src/ui/table/Table.tsx:536-545`) calls `onHint` (`src/ui/table/Table.tsx:683-700`),
  which sets the loading state, then asks the shared advice client for `recommend` (`src/table/hint.ts:30-38`,
  `src/ui/advice/advice-client.ts:89-93`). The worker answers through `handleAdviceRequest`
  (`src/table/advice-service.ts:74-79`) with the user's advice options (`src/advice/recommend.ts:70-75`). On
  reply `hintArrived` stores the card, and `HintCard` renders `[data-part="hint-action"]` with
  `Recommended: …` (`src/ui/table/HintCard.tsx:26-27`). So the computation is already in the worker
  (REQ-055.6), and only the card render runs on the main thread.
- Bot pace: Rapid is the default and has a 0 ms bot wait (`src/table/session.ts:127`,
  `src/table/bot-pace.ts:12-15`). The next hand deals 1.5 s after a hand (`e2e/rapid-pace.spec.ts:13`).
- Table root exposes `data-street` and `data-action-count` (`src/ui/table/Table.tsx:465-470`). The bust dialog
  has a `Rebuy` button (`src/ui/table/BustDialog.tsx:32-34`).
- Timing precedent:
  - TASK-6.13 (just landed): `tests/support/bot-speed.ts` (`cellQuotas`, nearest-rank `p95`, report, verdict,
    env override), its every-push unit test `tests/support/bot-speed.test.ts`, and the opt-in Chromium spec
    `e2e/bot-speed.spec.ts` (skip pattern at lines 22-23).
  - REQ-055.6 long-task check for bots: `e2e/responsive-table.spec.ts:82-124`. It checks
    `PerformanceObserver.supportedEntryTypes` contains `longtask`, filters tasks over 100 ms that overlap a
    window, and proves the observer is live with a 200 ms busy loop run in a page task (lines 105-123). The
    observer setup is `instrumentAdvice` (`e2e/support/table-harness-bundle.ts:238-280`). It does **not**
    cover hint requests: its windows record `kind === 'bot'` only (`e2e/support/advice-harness.tsx:28`).
  - Harness pages are built with Vite as one IIFE (`buildIife`, `e2e/support/table-harness-bundle.ts:103-121`)
    and opened at the app's origin (`openHarnessPage`, lines 158-163) so workers can start. `APP_CSS` (line 16)
    gives the real layout.
- Tests: `npm test` = `vitest run --coverage` over `src/**/*.test.*` and `tests/**/*.test.*`; helper tests sit
  beside their helper in `tests/support/`. Playwright projects are chromium and webkit
  (`playwright.config.ts:13-14`). CI shards every e2e spec automatically
  (`tests/ci/ci-shards.acceptance.test.ts:170-187`), so the new spec is picked up there and skips.
- Locked tests touched: none. Grepped every `locked_tests` entry in `doit/*/state.json` and `tests/`, `e2e/`
  for `e2e:slow`, `hint-speed` and `table-harness-bundle`: no test asserts the `e2e:slow` script contents, and
  the harness bundle is only imported by e2e specs, which this story doesn't edit. `tests/support/bot-speed.ts`
  is imported, not changed, so the locked `tests/support/bot-speed.test.ts` is untouched.
- Measured today (scratch run, 2026-11-30, Apple M4 Pro, Playwright 1.65.1 Chromium, the A-2 page and the A-3
  measurement, 70 hints per size over every street, unpinned deals):

  | Size | p50 | p95 | max (first hint in the page) | long tasks in hint windows |
  |---|---|---|---|---|
  | 10 | 29.7 ms | 31.5 ms | 45.1 ms | none |
  | 6 | 30.1 ms | 31.5 ms | 46.8 ms | none |
  | 2 | 30.1 ms | 31.2 ms | 64.0 ms | none |

  The only long task in each page was ~80 ms at start-up, before any hint. Each size took about 30 s, so the
  whole run took about 1.6 min including the build. **Verdict: test-only; no optimisation needed.**
- Existing code to reuse:
  - `tests/support/bot-speed.ts` → `p95` and `cellQuotas` (import; don't copy or edit).
  - `e2e/support/table-harness-bundle.ts` → `buildIife`, `openHarnessPage`, `APP_CSS`, `HARNESS_ORIGIN`; add the
    new builder, opener and recorder next to `buildPaceHarness`/`instrumentAdvice`.
  - `e2e/support/pace-harness.tsx` → the shape of the new page (real `Table`, production worker via
    `sharedAdviceClient`).
  - `src/table/session.ts` `configForPlayers`, `DEFAULT_SESSION_CONFIG` → the 2/6/10-seat config.
  - `e2e/responsive-table.spec.ts:82-124` → the long-task assertions and the observer liveness check.
  - `e2e/bot-speed.spec.ts:22-23` → the `TLH_SLOW_TESTS` / Chromium skip wording.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | Time the whole click → painted card path in Chromium through the real `Table` and production worker (A-2, A-3). | (b) Time `recommend` alone in Node or in the page, which is cheaper but leaves out the worker round trip and the render the user waits for. | REQ-055.1 is "shown ≤ 1.0 s after clicking Hint", so the round trip and the paint are part of it. | no | n/a |
| D-2 | Test-only story: no caching or precomputing. | Precompute advice at the start of the user's turn (task note). | Measured p95 ≈ 31.5 ms against 1000 ms (§3). The note says "if needed". | no | n/a |
| D-3 | The page records raw timestamps and long tasks. The p95, report, verdict and long-task filter run in the Playwright test from `tests/support/hint-speed.ts`. | Compute in the page. | The verdict logic is then unit-tested in Node on every push, as in TASK-6.13 D-3. | no | n/a |
| D-4 | A new `tests/support/hint-speed.ts` that imports `p95`/`cellQuotas` from `bot-speed.ts`, rather than generalising `bot-speed.ts`. | Rename/generalise the bot helpers. | `bot-speed.ts` is covered by a locked test from TASK-6.13; importing keeps it untouched. | no | n/a |

## 5. Design

### Files to create / modify
- `tests/support/hint-speed.ts` — new. `HINT_CARD_LIMIT_MS`, `hintLimitMs`, `hintReport`, `slowHints`,
  `blockingTasks` (pure; imports `p95` from `./bot-speed`).
- `tests/support/hint-speed.test.ts` — new. Unit tests of the helper (every push, milliseconds).
- `e2e/support/hint-speed-harness.tsx` — new. The test-only page: real `Table`, production worker.
- `e2e/support/table-harness-bundle.ts` — modify. Add `HINT_SPEED_ENTRY`, `buildHintSpeedHarness()`,
  `openHintSpeedHarness(page, bundle, players)`, `instrumentHintSpeed()` and the `HintSpeedRecord` type on
  `window.__tlhHintSpeed`.
- `e2e/hint-speed.spec.ts` — new. The two opt-in Chromium tests.
- `package.json` — modify. Append ` e2e/hint-speed.spec.ts` to the `e2e:slow` script only.
- `README.md` — modify. Add a "Hint card" bullet to the performance list, after "Bot decisions".

### Components, interfaces and data
`tests/support/hint-speed.ts`:
```ts
export const HINT_CARD_LIMIT_MS = 1000;
/** Long tasks longer than this (ms) inside a hint window fail AC#2 (REQ-055.6). */
export const LONG_TASK_LIMIT_MS = 100;
/** HINT_CARD_LIMIT_MS, or env.HINT_CARD_LIMIT_MS when set: must parse to a finite number > 0, else RangeError. */
export function hintLimitMs(env?: Record<string, string | undefined>): number;
/** "Hint card: p95 <x.xx> ms over <n> hints (limit <limit> ms)" */
export function hintReport(timesMs: readonly number[], limitMs: number): string;
/** ["Hint card: p95 <x.xx> ms > <limit> ms"] when p95 > limitMs, else []. */
export function slowHints(timesMs: readonly number[], limitMs: number): string[];
/** Each task with duration > LONG_TASK_LIMIT_MS that overlaps a window (start < w.end && start + duration > w.start),
 *  as "long task <d.d> ms at <start.d> ms during hint <i>" (i = 0-based window index, first overlapping window). */
export function blockingTasks(
  tasks: readonly { start: number; duration: number }[],
  windows: readonly { start: number; end: number }[],
): string[];
```

`e2e/support/table-harness-bundle.ts` additions:
```ts
export interface HintSpeedSample {
  players: number;
  street: string;          // section[aria-label="Table"] data-street at the click
  clickAt: number;         // click event.timeStamp
  paintedAt: number | null; // rAF timestamp after [data-part="hint-action"] appears; null until then
}
export interface HintSpeedRecord {
  hints: HintSpeedSample[];
  longTasks: { start: number; duration: number }[];
}
// window.__tlhHintSpeed: HintSpeedRecord
export function instrumentHintSpeed(): void;      // init script (A-3, A-10)
export function buildHintSpeedHarness(): Promise<string>;
/** addInitScript(instrumentHintSpeed); open at HARNESS_ORIGIN/__harness/hint-speed with #root[data-players];
 *  addStyleTag(APP_CSS); addScriptTag(bundle); wait for the Table region. */
export function openHintSpeedHarness(page: Page, bundle: string, players: number): Promise<void>;
```
`instrumentHintSpeed`:
- Long tasks: `new PerformanceObserver(...).observe({ type: 'longtask', buffered: true })` when supported, as
  in `instrumentAdvice`.
- Clicks: a capture-phase `click` listener on `document`. When the target is inside `button.hint-toggle` whose
  text is exactly `Hint`, it pushes `{ players, street, clickAt: event.timeStamp, paintedAt: null }`.
  `players` is read from `#root[data-players]`.
- Card: a `MutationObserver` on `document` (`subtree`, `childList`). When `[data-part="hint-action"]` goes from
  absent to present, it schedules `requestAnimationFrame((at) => …)` that sets `paintedAt = at` on the last
  sample whose `paintedAt` is null.

`e2e/support/hint-speed-harness.tsx`: reads `players` from `#root[data-players]` (throws if missing), calls
`sharedAdviceClient(() => new AdviceWorker())`, and renders
`<StrictMode><main><h1>Hint speed</h1><Table config={configForPlayers(DEFAULT_SESSION_CONFIG, players)} autoOpenReview={false} /></main></StrictMode>`.

`e2e/hint-speed.spec.ts` — both tests begin with
`test.skip(process.env.TLH_SLOW_TESTS !== '1', 'timing check: run npm run e2e:slow')` and
`test.skip(browserName !== 'chromium', 'timing measured in Chromium (A-1)')` before any build. The bundle is
built once per worker (lazy promise, as in `e2e/responsive-table.spec.ts:22-26`).
- Shared driver `playTurn(page, wantHint)`: waits for an enabled button in `Your actions` or the `Rebuy`
  button. On `Rebuy` it clicks it and returns. Otherwise, if `wantHint(street)`, it clicks `button.hint-toggle`,
  expects `[data-part="hint-action"]` to be visible with text `/^Recommended: \S/`, and waits until the last
  sample's `paintedAt` is set. Then it clicks Check, else Call, else the first enabled action, and waits for
  `data-action-count` to change.
- Test 1 `the hint card shows within 1.0 s at the 95th percentile over 200 hints`: `limit = hintLimitMs(process.env)`;
  timeout 600 s. For each size 2, 6, 10: a fresh page (`context.newPage()`), `openHintSpeedHarness`, then
  `playTurn` with `wantHint` = "this size/street cell is below its `cellQuotas()` quota", until the 4 cells
  are full (A-4 cap). It records every request URL. Afterwards it asserts 200 samples, each cell's count equal
  to its quota, every `paintedAt` non-null, and every request URL's origin `http://localhost:4173`. It prints
  `hintReport(times, limit)`, then one line per size `<size> players: p95 <x.xx> ms over <n> hints`, then
  `const failures = slowHints(times, limit)`; prints them if any; `expect(failures).toEqual([])`.
- Test 2 `no main-thread task over 100 ms while a multiway river hint is computed`: timeout 300 s. 10 seats.
  Asserts `PerformanceObserver.supportedEntryTypes` contains `longtask`. Plays with `wantHint` = `street ===
  'river'`; after each river hint, it counts the card's opponent lines, and marks the window multiway when
  there are ≥ 2. Stops at 3 multiway windows (A-9 cap). Then
  `expect(blockingTasks(longTasks, multiwayWindows)).toEqual([])`, where a window is
  `{ start: clickAt, end: paintedAt }`. Finally the liveness check from `e2e/responsive-table.spec.ts:105-123`:
  a 200 ms busy loop in a `setTimeout(0)` page task is recorded with duration ≥ 150 ms.

### Rules and algorithms
- Sample time = `paintedAt − clickAt` (ms, page clock). Report uses `toFixed(2)`; the limit is printed as given.
- Verdict: fails when `p95(times) > limitMs`; exactly at the limit passes.
- Example: 189 times of 30 ms and 11 of 1200 ms → p95 = 1200 → `['Hint card: p95 1200.00 ms > 1000 ms']`.
  200 times of 30 ms → `[]`.
- Long tasks: `{ start: 500, duration: 101 }` with window `{ start: 450, end: 700 }` →
  `['long task 101.0 ms at 500.0 ms during hint 0']`. Duration exactly 100 → not reported. A 300 ms task at
  start 0–300 with the window at 450–700 → not reported (outside).

### Error handling and configuration
- `TLH_SLOW_TESTS=1` turns the tests on. `HINT_CARD_LIMIT_MS` overrides the limit. A bad value (`abc`, `0`,
  `-5`, `''`) throws `RangeError('HINT_CARD_LIMIT_MS must be a positive number of ms, got "<value>"')`.
- A cell that can't fill: `Error('<size> players: only <n> of <q> <street> hints after 80 hands')` (A-4).
- Too few multiway rivers: `Error('only <n> multiway river hints after 60 hands')` (A-9).
- A hint that shows the error state (`The hint could not be worked out…`) fails the visibility expectation for
  `Recommended:`, so the test fails rather than timing an error.
- `blockingTasks` and `slowHints` throw RangeError (through `p95`) on an empty or non-finite time list.

## 6. Behaviour specification

### SPEC-01: The hint card p95 over 200 hints is within 1.0 s in Chromium
- Verifies: AC#1, DoD#1, DoD#2
- Behaviour: Given `TLH_SLOW_TESTS=1`, the chromium project and no `HINT_CARD_LIMIT_MS`, When
  `e2e/hint-speed.spec.ts` runs its timing test, Then it clicks Hint 200 times (17 or 16 in each of the 12
  size × street cells: 2, 6, 10 players × preflop, flop, turn, river), every click shows a ready
  `Recommended: …` card, it prints a line of the form `Hint card: p95 31.50 ms over 200 hints (limit 1000 ms)`
  plus one line per size, and it passes because the p95 ≤ 1000 ms.
- Verification: acceptance `e2e/hint-speed.spec.ts::the hint card shows within 1.0 s at the 95th percentile over 200 hints`

### SPEC-02: No long task over 100 ms while a multiway river hint is computed
- Verifies: AC#2, DoD#2
- Behaviour: Given `TLH_SLOW_TESTS=1` and the chromium project, When the 10-seat page hints at river decisions
  until 3 cards each list at least 2 opponent range lines, Then `blockingTasks` over those 3 windows returns
  `[]`, and a 200 ms busy loop run afterwards in a page task is recorded as a long task of at least 150 ms
  (the observer is live).
- Verification: acceptance `e2e/hint-speed.spec.ts::no main-thread task over 100 ms while a multiway river hint is computed`

### SPEC-03: A p95 over the limit is printed and fails
- Verifies: AC#1, DoD#2
- Behaviour: Given 189 times of 30 ms and 11 of 1200 ms, When `slowHints(times, 1000)` runs, Then it returns
  exactly `['Hint card: p95 1200.00 ms > 1000 ms']`. Given 190 times of 1000 ms and 10 of 5000 ms (p95 exactly
  1000), or 200 times of 30 ms, Then it returns `[]`. `hintReport(200 × 31.5, 1000)` returns
  `Hint card: p95 31.50 ms over 200 hints (limit 1000 ms)`.
- Verification: acceptance `tests/support/hint-speed.test.ts::slowHints reports a p95 over the limit`

### SPEC-04: A long task over 100 ms inside a hint window is named
- Verifies: AC#2, DoD#2
- Behaviour: Given tasks `[{start: 500, duration: 101}, {start: 520, duration: 100}, {start: 0, duration: 300}]`
  and windows `[{start: 450, end: 700}]`, When `blockingTasks` runs, Then it returns exactly
  `['long task 101.0 ms at 500.0 ms during hint 0']`. With a second window `{start: 900, end: 1000}` and a task
  `{start: 950, duration: 120}` it also returns `'long task 120.0 ms at 950.0 ms during hint 1'`. With no tasks
  it returns `[]`.
- Verification: acceptance `tests/support/hint-speed.test.ts::blockingTasks names long tasks inside hint windows`

### SPEC-05: Limit override validation
- Verifies: AC#1
- Behaviour: Given no `HINT_CARD_LIMIT_MS`, When `hintLimitMs({})` runs, Then it returns 1000. Given `'1'` it
  returns 1. Given `'abc'`, `'0'`, `'-5'` or `''`, it throws
  `RangeError('HINT_CARD_LIMIT_MS must be a positive number of ms, got "<value>"')`.
- Verification: unit `tests/support/hint-speed.test.ts::hintLimitMs`

### SPEC-06: The opt-in run fails visibly when the limit is forced below the real times
- Verifies: AC#1
- Behaviour: Given `TLH_SLOW_TESTS=1 HINT_CARD_LIMIT_MS=1`, When the chromium timing test runs, Then it prints
  `Hint card: p95 <x.xx> ms > 1 ms` and the test fails.
- Verification: manual `TLH_SLOW_TESTS=1 HINT_CARD_LIMIT_MS=1 npx playwright test e2e/hint-speed.spec.ts --project=chromium -g "95th percentile"` (expect exit 1 and the line)

### SPEC-07: The timing tests never run outside the slow group
- Verifies: DoD#3, DoD#11
- Behaviour: Given `TLH_SLOW_TESTS` unset, When `npm run e2e` (or CI's sharded e2e) runs, Then both tests in
  `e2e/hint-speed.spec.ts` are reported as skipped in both projects without building the bundle.
  `package.json` `e2e:slow` lists `e2e/hint-speed.spec.ts`; `test`, `test:slow` and `e2e` are unchanged.
  `npm run lint`, `npm run typecheck` and `npm test` pass, and CI is green on the branch.
- Verification: command `npm run lint && npm run typecheck && npm test && npx playwright test e2e/hint-speed.spec.ts` (the last shows 4 skipped)

### SPEC-08: Measured p95 recorded
- Verifies: DoD#1, DoD#12
- Behaviour: Given the SPEC-01 run on the reference Mac, When the story is documented, Then the printed overall
  p95, the per-size p95, the Chromium version and the machine appear in the story notes and the published story
  doc. The README gains a "Hint card" bullet with the `npm run e2e:slow` command, the 1.0 s p95 target, the
  100 ms long-task rule and the `HINT_CARD_LIMIT_MS` override.
- Verification: manual `TLH_SLOW_TESTS=1 npx playwright test e2e/hint-speed.spec.ts --project=chromium` then compare the printed lines with the story notes

### SPEC-09: Standing DoD items that this test-only story leaves unchanged
- Verifies: DoD#4, DoD#5, DoD#6, DoD#7, DoD#8, DoD#9, DoD#10, DoD#13
- Behaviour: Given no file under `src/` changes, When `npm test` runs, Then the golden-spot suite passes 100%,
  the coverage thresholds hold (≥ 90% engine/bots/advice/statistics, ≥ 70% overall), and the import boundary
  tests still pass. The other items don't apply: no engine/bots/advice change (no 10,000-hand playtest), no
  new or changed screen, no strategy content. The timing test asserts that every request the harness page
  makes is to the app's own origin (DoD#9).
- Verification: command `npm test && git diff --name-only main... -- src | wc -l` (expect 0 src files)

## 7. Edge cases
- A cell that doesn't fill (e.g. many hands end before the river): the A-4 cap throws a named error. Scratch
  data: 70 hints per size covered every street many times.
- Too few multiway rivers at 10 seats: the A-9 cap throws a named error.
- User busts: the test clicks Rebuy (A-6).
- User all-in: no enabled action until the hand ends; the driver simply waits for the next enabled action or
  Rebuy.
- p95 exactly at the limit, and a long task of exactly 100 ms: both pass (SPEC-03, SPEC-04).
- Empty or non-finite times: `p95` throws (reused, `tests/support/bot-speed.ts:22-23`).
- A hint reply that fails: the card shows the error text, the `Recommended:` expectation fails (§5).
- The first hint in a page (worker just warmed by bot decisions) is the slowest (45–64 ms measured); it is
  included, not discarded.
- Concurrency, persistence, permissions: N/A (one page per size, the harness writes hand records to the page's
  own IndexedDB as the app does, and nothing is read back).

## 8. Security considerations
- No new trust boundary or input. The harness runs only in tests, from route-fulfilled content at the app's
  origin, with the inline production worker. No new dependency (Vite, React and Playwright already exist). The
  deals use the app's own CSPRNG (A-5); nothing depends on their fairness here. No secrets, no sensitive data
  in logs. The env override is parsed and validated (SPEC-05). The page makes no requests beyond the app's
  origin (SPEC-09).

## 9. Non-functional
- REQ-055.1: p95 click → painted hint card ≤ 1000 ms over 200 hints in Chromium on the reference Mac (Apple M4
  Pro). Measured today ≈ 31.5 ms (§3).
- REQ-055.6: no main-thread task > 100 ms overlapping a multiway river hint window. Measured today: none.
- The opt-in file should finish in about 3 minutes locally (build, three sizes of about 30 s each plus the
  1.5 s gaps between hands, then the 10-seat river run). The every-push cost is two skipped e2e tests per
  project plus a millisecond unit test.

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `TLH_SLOW_TESTS=1 npx playwright test e2e/hint-speed.spec.ts --project=chromium` (or `npm run e2e:slow`)
- New tests:
  - `e2e/hint-speed.spec.ts` → SPEC-01, SPEC-02, SPEC-06, SPEC-07, SPEC-09 (origin check)
  - `tests/support/hint-speed.test.ts` → SPEC-03, SPEC-04, SPEC-05
- Judge scenario: run the Run command and check that the `Hint card: p95 …` line and three per-size lines print
  with p95 ≤ 1000 ms and both tests pass. Rerun with `HINT_CARD_LIMIT_MS=1` and check that the timing test
  fails with the p95 line. Run `npx playwright test e2e/hint-speed.spec.ts` without the env var and check
  that it shows 4 skipped.

## 11. Open questions
- None.

## 12. Clarifications log
See `doit/TASK-8.3/qa.md`.
