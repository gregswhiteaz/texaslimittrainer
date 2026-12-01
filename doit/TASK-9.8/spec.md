# Spec: TASK-9.8 — Get the review panel within one second of the hand ending

Status: READY
Task: TASK-9.8 · Parent/epic: TASK-9 · Requirements: REQ-055 (REQ-055.2) · Dream: limit-holdem-trainer

## 1. Summary
Adds an opt-in Playwright timing test that plays 200 reviewed hands in Chromium (67 at 2 players, 67 at 6 and
66 at 10), each with 1 to 8 user decisions. It reports the p95 time from the hand ending to the Hand Review
panel being painted, and fails when that p95 is over 1.0 s. A second opt-in test plays a 10-seat table, where
grade requests share the advice worker with bot moves. It fails if any review panel takes over 1.0 s or if any
bot move waits more than 400 ms behind queued grade requests.
This is a **test-only story**. A scratch run on the reference Mac (§3, "Measured today") gives a panel p95 of
about 14–29 ms at each size (max 31 ms), more than 30× under the limit. The longest wait of a bot move behind
grades was 14.7 ms, against 400 ms. No `src/` change and no second worker are needed.

## 2. Scope
- In scope:
  - A pure helper module (`tests/support/review-speed.ts`) with the two limits, the panel limit's env override,
    the per-size sample quotas, the report line, the p95 verdict, the per-hand verdict and the grade-queue delay
    rule. It imports `p95` and `BOT_SPEED_SIZES` from `tests/support/bot-speed.ts`.
  - A unit test of that module that runs on every push. It proves every failure output (p95 over the limit, a
    hand over the limit, a bot move delayed over 400 ms) with injected numbers, because the real code is far too
    fast to fail.
  - A test-only page (`e2e/support/review-speed-harness.tsx`) that renders the app's real `Table` at 2, 6 or 10
    players with the production advice worker, the review opening by itself (the app default), and a recorder
    on the worker's requests. Its builder, opener and init script go in `e2e/support/table-harness-bundle.ts`.
  - An opt-in Playwright spec (`e2e/review-speed.spec.ts`), Chromium only, listed in `npm run e2e:slow`.
  - A README entry in the performance list, and the measured numbers in the story notes.
- Not doing:
  - No change to `src/` (grading, `useTableSession`, `Table`, `ReviewPanel`, the advice client or worker). No
    second worker for grades and no request priority: the doc-117 follow-up asked to measure first, and the
    measured wait is 14.7 ms (§3). If a real run ever exceeds a limit, the fix is a new story.
  - No timing check in `npm test`, `npm run e2e` or CI. Both Playwright tests skip unless `TLH_SLOW_TESTS=1`
    (standing rule, 2026-11-21).
  - No WebKit timing (Chromium only, as in TASK-8.3 A-1).
  - No edit to `tests/support/bot-speed.ts`, `tests/support/hint-speed.ts`, their locked tests, or
    `e2e/hint-speed.spec.ts` / `e2e/bot-speed.spec.ts`. Existing exports of `table-harness-bundle.ts` are not
    changed; the new ones are added.
  - No timing of the badge path (auto-open off) or of reopening the panel from the badge. REQ-055.2 is the panel
    shown after the hand ends.
  - No long-task check (neither AC asks for one).
- Scope budget: files=7, lines=520

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | "Latest Chrome" means Playwright's bundled Chromium (1.65.1 ships Chromium 159.0.8154.6) on the reference Mac (Apple M4 Pro). | yes | Same as TASK-8.3 A-1 and TASK-6.13 A-1. | `channel: 'chrome'`, which needs a local Chrome install the project doesn't provision. |
| A-2 | The hands are played in a test-only page that renders the app's real `Table` (`src/ui/table/Table.tsx:620`) with `config = configForPlayers(DEFAULT_SESSION_CONFIG, size)` (`src/table/session.ts`), the review opening by itself (`autoOpenReview` left at its default `true`, `src/ui/table/Table.tsx:625`), and the production advice worker (`advice.worker.ts?worker&inline` through `sharedAdviceClient`, as in `e2e/support/hint-speed-harness.tsx:16`). The worker is wrapped to record each request (`id`, `kind`, post time, reply time), as `e2e/support/advice-harness.tsx:16-40` does. It is served at the app's origin. | yes | Same component, grading path and worker as the app, at the default Rapid speed. The held review stops the next deal until "Deal next hand" is clicked (`src/ui/table/Table.tsx:672`), so each hand is one clean sample. | Drive the shipped app through Home → New game, which adds IndexedDB set-up for the same timed path. |
| A-3 | "Hand ends" = the moment the app reports the hand complete: the page's `onHandComplete` callback on `Table` (`src/ui/table/Table.tsx:642-647`, called from the effect that sees the finished hand, `src/ui/table/useTableSession.ts:262-283`), stamped with `performance.now()`. "Panel visible" = the first animation frame after `aside.review-panel` enters the DOM (`MutationObserver` → `requestAnimationFrame` timestamp), as TASK-8.3 A-3 did for the hint card. Sample = `paintedAt − endAt`, both on the page's clock. | yes | This is the instant the result is committed and the grades are gathered; the panel waits on those grades (`src/table/decision-grades.ts:43-53`). Measuring in the page keeps Playwright's protocol round trips out. | Start at the first frame that shows the hand result (adds under one frame). |
| A-4 | "200 scripted hands with 1 to 8 user decisions" = 200 hands whose review panel lists between 1 and 8 entries (`aside.review-panel li[data-entry]`, `src/ui/table/ReviewPanel.tsx:73`), split 67 / 67 / 66 over 2, 6 and 10 players. The script: for the k-th sample at a size (0-based), the target is `t = 1 + (k mod 8)`. At the user's d-th decision of the hand: if `d < t`, Raise or Bet, else Call, else Check; if `d ≥ t`, Fold, unless it is the first decision preflop (a lone preflop fold opens no review, `src/table/review.ts:41-45`) or Fold is not offered, in which case Check, else Call. A hand whose panel lists more than 8 entries is not sampled (the panel is still closed). | yes | Raising draws re-raises and more streets, so the spread covers short and long hands. The scratch run saw 1 to 7 entries at each size. | Pin replay words to fixed hands for an exact count each. |
| A-5 | The run must show the spread: across the 200 samples at least one hand has exactly 1 entry and at least one has 5 or more. A size still short of its quota after 150 hands throws `Error('<size> players: only <n> of <q> reviewed hands after 150 hands')`. | yes | Proves the 1-to-8 range is really exercised without demanding rare 8-decision hands. Scratch: 75 samples took about 26 s, with 1-entry and 5+-entry hands at every size. | Require every count 1–8 (8 is rare and would make the run flaky). |
| A-6 | Deals are not pinned: the page uses the app's real replay-code and seating randomness. | yes | Same as TASK-8.3 A-5; the timing doesn't depend on which cards fall. | Pin `stubReplayWords`. |
| A-7 | After each sample the test clicks the `button.deal-next` button (it reads "Deal next hand", or "Continue" when the user is busted) and waits for the panel to close. When the bust dialog then shows, it clicks `Rebuy`. | yes | Raising loses chips; the held review shows Continue instead of the dialog (`src/ui/table/Table.tsx:549-561`, `:591`). | Larger stacks, which the app doesn't offer. |
| A-8 | p95 is nearest-rank (`p95`, `tests/support/bot-speed.ts:21-26`, the 190th of 200). The verdict passes at exactly the limit ("at most 1.0 s"). | yes | Same definition as TASK-6.13 and TASK-8.3, reused rather than copied. | Interpolation. |
| A-9 | The panel limit is 1000 ms, overridable by `REVIEW_PANEL_LIMIT_MS` (a positive finite number, else a RangeError before any page opens). `REVIEW_PANEL_LIMIT_MS=1` makes the opt-in run fail on purpose. It applies to both tests. The 400 ms grade-queue limit has no override; its failure output is proved by the unit test. | yes | Same pattern as `HINT_CARD_LIMIT_MS` (`tests/support/hint-speed.ts:10-18`). | An override for the queue limit too. |
| A-10 | "A bot move delayed by queued grade requests" is measured per bot request b as `max(0, max over grade requests g with g.id < b.id and g.replyAt > b.postAt of (g.replyAt − b.postAt))`: the time b waited for grades sent before it that had not yet answered. The worker answers in order, so b cannot start before those grades finish. Times are the main thread's post and reply-receipt stamps. | yes | It isolates the grade part of the wait from the bot's own compute time. Reply receipt is a little after the worker finishes, so the figure errs high (strict). | Compare bot round trips with and without grading (needs a second, grade-free run). |
| A-11 | AC#2 is checked on one 10-seat page over 30 reviewed hands (same script as A-4): every panel time ≤ the panel limit (each hand, not p95), every bot delay ≤ 400 ms, and at least 5 bot requests were posted while a grade was still unanswered (so the contention really happened). Cap 60 hands, else `Error('only <n> reviewed hands after 60 hands')`. | yes | "When a hand ends, the panel appears within one second" reads as every hand. Scratch at 10 seats: 33 of 294 bot requests waited behind a grade over 25 hands. | Fold it into the AC#1 run's 10-seat page. |
| A-12 | No CI print-only branch: the tests are opt-in and never run in CI, like the other e2e slow specs. | yes | CI runs `npm run e2e` without `TLH_SLOW_TESTS`. | Copy the Vitest perf tests' CI mode. |

## 3. Current system
- Grading and the panel: each user decision is graded in the shared advice worker as soon as it is made
  (`requestNewGrades`, `src/table/decision-grades.ts:20-38`, sent from the table effect,
  `src/ui/table/useTableSession.ts:229-232`; request `grade` in `src/ui/advice/advice-client.ts:104-114`).
  When the hand is done the effect calls `onHandComplete` and waits for every grade
  (`gradedDecisions`, `src/table/decision-grades.ts:43-53`; `src/ui/table/useTableSession.ts:262-283`).
  `Table` holds a review with `entries: null` (`src/ui/table/Table.tsx:642-647`), fills it in `onHandGraded`
  (`:648-655`), and renders `ReviewPanel` only once entries are set (`:423`, `:575-581`). The panel is
  `aside.review-panel` with one `li[data-entry]` per decision (`src/ui/table/ReviewPanel.tsx:26`, `:73`).
- The shared worker answers requests one at a time in order (`src/ui/advice/advice-client.ts:120-127` posts
  every request to the one worker; `sharedAdviceClient`, `:156-159`). So a bot request posted after a grade
  waits for it. doc-117 (TASK-9.3) estimated "up to ~400 ms in a 9-opponent spot" and handed the measurement
  to this story.
- The held review holds the next deal (`holdNextHand: holdNextHand || review !== null`,
  `src/ui/table/Table.tsx:672`); `button.deal-next` reads "Deal next hand", "Continue" (busted) or
  "See results" (`:549-561`). A lone preflop fold opens no review (`src/table/review.ts:41-53`). The bust dialog
  has `button.bust-rebuy` (`src/ui/table/BustDialog.tsx:32`).
- Timing precedent (TASK-8.3, just landed): `tests/support/hint-speed.ts` (limit, env override, report,
  verdict), its every-push unit test, `e2e/hint-speed.spec.ts` (skip lines, `playTurn`, origin check), and
  `instrumentHintSpeed` / `openHintSpeedHarness` in `e2e/support/table-harness-bundle.ts:304-361`. Window
  globals are declared at `e2e/support/table-harness-bundle.ts:62-68`. The request-recording worker wrapper is
  in `e2e/support/advice-harness.tsx:16-40`.
- Tests: `npm test` = `vitest run --coverage` over `src/**/*.test.*` and `tests/**/*.test.*`. Playwright
  projects are chromium and webkit (`playwright.config.ts`), with the built app served on port 4173. CI shards
  every e2e spec automatically (`tests/ci/ci-shards.acceptance.test.ts`), so the new spec is picked up there and
  skips.
- Locked tests touched: none. I read every `locked_tests` entry in `doit/*/state.json` (419 files) and grepped
  them for `e2e:slow`, `review-speed`, `table-harness-bundle`, `hint-speed`, `bot-speed`, `autoOpenReview`,
  `onHandComplete`, `useTableSession` and `sharedAdviceClient`. About 90 locked e2e specs import
  `table-harness-bundle.ts`; this story only adds exports there and changes none. `e2e:slow` appears only in
  skip messages; no test asserts the script's contents (`tests/toolchain/test-groups.acceptance.test.ts` and
  `tests/ci/speed-limits.acceptance.test.ts` don't read it). `bot-speed.ts` is imported, not changed.
- Measured today (scratch run, 2026-11-30, Apple M4 Pro, Playwright 1.65.1 Chromium, the A-2 page, the A-3
  measurement and a script close to A-4, 25 reviewed hands per size, unpinned deals; scratch files deleted):

  | Size | panel p50 | panel p95 | panel max | entries seen | bot requests | waited behind a grade | longest wait | grade round trip p95 / max |
  |---|---|---|---|---|---|---|---|---|
  | 10 | 12.0 ms | 28.2 ms | 30.0 ms | 1–5 | 294 | 33 | 13.5 ms | 22.0 / 41.3 ms |
  | 6 | 12.1 ms | 13.7 ms | 14.2 ms | 1–6 | 179 | 27 | 14.7 ms | 22.5 / 40.9 ms |
  | 2 | 12.5 ms | 28.5 ms | 30.7 ms | 1–7 | 103 | 28 | 5.0 ms | 17.0 / 49.5 ms |

  No main-thread task over 100 ms in any page. The whole run (75 hands) took 26 s after the build.
  **Verdict: test-only; no optimisation needed.** The doc-117 estimate of ~400 ms was not reproduced: the
  worst wait was 14.7 ms.
- Existing code to reuse:
  - `tests/support/bot-speed.ts` → `p95`, `BOT_SPEED_SIZES` (import; don't copy or edit).
  - `tests/support/hint-speed.ts` → the shape of the limit/report/verdict helpers (copy the pattern; don't edit).
  - `e2e/support/table-harness-bundle.ts` → `buildIife`, `openHarnessPage`, `APP_CSS`, `HARNESS_ORIGIN`; add
    the new builder, opener and init script next to `buildHintSpeedHarness` / `instrumentHintSpeed`.
  - `e2e/support/hint-speed-harness.tsx` → page shape; `e2e/support/advice-harness.tsx:16-40` → worker wrapper.
  - `e2e/hint-speed.spec.ts` → skip wording, lazy bundle, origin check, per-size print.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | Time the whole hand-end → painted panel path in Chromium through the real `Table`, real grading and the production worker (A-2, A-3). | Time `gradedDecisions` alone in Node. | REQ-055.2 is "shown ≤ 1.0 s after the hand ends", so the worker round trip and the paint are part of it. | no | n/a |
| D-2 | Test-only story: no second worker and no request priority for bots. | A dedicated grade worker (doc-117 follow-up). | Measured wait 14.7 ms against 400 ms; panel p95 ≤ 29 ms against 1000 ms (§3). | no | n/a |
| D-3 | The page records raw timestamps and requests. The p95, reports, verdicts and the queue-delay rule run in the Playwright test from `tests/support/review-speed.ts`. | Compute in the page. | The verdict logic is then unit-tested in Node on every push, as in TASK-8.3 D-3. | no | n/a |
| D-4 | A new `tests/support/review-speed.ts` that imports from `bot-speed.ts`, rather than generalising `hint-speed.ts`. | One shared "speed verdict" module. | `hint-speed.ts` and `bot-speed.ts` are covered by locked tests; importing keeps them untouched. | no | n/a |

## 5. Design

### Files to create / modify
- `tests/support/review-speed.ts` — new. Limits, `reviewLimitMs`, `reviewQuotas`, `reviewReport`,
  `slowReviews`, `lateReviews`, `gradeQueueDelays`, `delayedBots` (pure; imports from `./bot-speed`).
- `tests/support/review-speed.test.ts` — new. Unit tests of the helper (every push, milliseconds).
- `e2e/support/review-speed-harness.tsx` — new. The test-only page: real `Table`, production worker wrapped to
  record requests, `onHandComplete` stamping the hand end.
- `e2e/support/table-harness-bundle.ts` — modify (additive). `REVIEW_SPEED_ENTRY`, `ReviewSpeedHand`,
  `AdviceRequestStamp`, `ReviewSpeedRecord`, `window.__tlhReviewSpeed`, `instrumentReviewSpeed()`,
  `buildReviewSpeedHarness()`, `openReviewSpeedHarness(page, bundle, players)`.
- `e2e/review-speed.spec.ts` — new. The two opt-in Chromium tests.
- `package.json` — modify. Append ` e2e/review-speed.spec.ts` to the `e2e:slow` script only.
- `README.md` — modify. Add a "Review panel" bullet to the performance list, after "Hint card".

### Components, interfaces and data
`tests/support/review-speed.ts`:
```ts
export const REVIEW_PANEL_LIMIT_MS = 1000;
/** A bot move may wait at most this long (ms) behind queued grade requests (AC#2). */
export const GRADE_QUEUE_LIMIT_MS = 400;
export const REVIEW_SAMPLES = 200;
/** REVIEW_PANEL_LIMIT_MS, or env.REVIEW_PANEL_LIMIT_MS when set: must parse to a finite number > 0, else RangeError. */
export function reviewLimitMs(env?: Record<string, string | undefined>): number;
/** [{size: 2, quota: 67}, {size: 6, quota: 67}, {size: 10, quota: 66}] (BOT_SPEED_SIZES, sum REVIEW_SAMPLES). */
export function reviewQuotas(): { size: number; quota: number }[];
/** "Review panel: p95 <x.xx> ms over <n> hands (limit <limit> ms)" */
export function reviewReport(timesMs: readonly number[], limitMs: number): string;
/** ["Review panel: p95 <x.xx> ms > <limit> ms"] when p95 > limitMs, else []. */
export function slowReviews(timesMs: readonly number[], limitMs: number): string[];
/** One line per time > limitMs: "review panel <x.xx> ms > <limit> ms after hand <i>" (i = 0-based index). */
export function lateReviews(timesMs: readonly number[], limitMs: number): string[];
export interface RequestStamp { id: number; kind: string; postAt: number; replyAt: number | null }
/** For each request with kind 'bot', in input order: the A-10 wait behind earlier unanswered grades (ms, ≥ 0).
 *  A grade with replyAt null counts as never answered: RangeError('grade <id> has no reply'). */
export function gradeQueueDelays(requests: readonly RequestStamp[]): { id: number; delayMs: number }[];
/** One line per bot delay > GRADE_QUEUE_LIMIT_MS: "bot request <id> waited <x.x> ms behind grades (limit 400 ms)". */
export function delayedBots(requests: readonly RequestStamp[]): string[];
```

`e2e/support/table-harness-bundle.ts` additions:
```ts
export interface ReviewSpeedHand {
  players: number;
  endAt: number;            // performance.now() in onHandComplete
  paintedAt: number | null; // rAF timestamp after aside.review-panel appears; null until then (or never)
}
export interface ReviewSpeedRecord {
  hands: ReviewSpeedHand[];
  requests: { id: number; kind: string; postAt: number; replyAt: number | null }[];
}
// window.__tlhReviewSpeed: ReviewSpeedRecord
export function instrumentReviewSpeed(): void;   // init script: creates the record; MutationObserver on
  // document (subtree, childList); when aside.review-panel goes from absent to present it schedules
  // requestAnimationFrame((at) => …) setting paintedAt on the last hand whose paintedAt is null.
export function buildReviewSpeedHarness(): Promise<string>;
/** addInitScript(instrumentReviewSpeed); open HARNESS_ORIGIN/__harness/review-speed with #root[data-players];
 *  addStyleTag(APP_CSS); addScriptTag(bundle); wait for the Table region. */
export function openReviewSpeedHarness(page: Page, bundle: string, players: number): Promise<void>;
```

`e2e/support/review-speed-harness.tsx`: reads `players` from `#root[data-players]` (throws if missing), calls
`sharedAdviceClient(create)` where `create` builds `new AdviceWorker()` (production, `?worker&inline`) and wraps
`postMessage` to push `{ id, kind, postAt: performance.now(), replyAt: null }` and a `message` listener that
sets `replyAt` on the matching unanswered request. Renders
`<StrictMode><main><h1>Review speed</h1><Table config={configForPlayers(DEFAULT_SESSION_CONFIG, players)} onHandComplete={() => record.hands.push({ players, endAt: performance.now(), paintedAt: null })} /></main></StrictMode>`.

`e2e/review-speed.spec.ts` — both tests begin with
`test.skip(process.env.TLH_SLOW_TESTS !== '1', 'timing check: run npm run e2e:slow')` and
`test.skip(browserName !== 'chromium', 'timing measured in Chromium (A-1)')` before any build. The bundle is
built once per worker (lazy promise).
- Shared driver `playReviewedHand(page, target)`: loops: wait for the first of an enabled button in
  `Your actions`, `aside.review-panel`, or `button.bust-rebuy`. On Rebuy: click, continue. On an enabled
  action: count the decision (d += 1) and act by the A-4 rule; wait for `data-action-count` to change. On the
  panel: wait until the last hand's `paintedAt` is set, read the entry count, read that hand, click
  `button.deal-next`, wait for the panel to be gone, and return `{ hand, entries }`.
- Test 1 `the review panel shows within 1.0 s of the hand ending at the 95th percentile over 200 hands`:
  `limit = reviewLimitMs(process.env)`; timeout 600 s. For each `reviewQuotas()` size: a fresh page, then
  `playReviewedHand` with target `1 + (k mod 8)` until the quota of hands with 1–8 entries is reached (A-4/A-5
  cap). It records every request URL. Afterwards it asserts 200 samples, each size's count equal to its quota,
  every entries count in 1..8, at least one with 1 and one with ≥ 5, and every request URL's origin
  `http://localhost:4173`. It prints `reviewReport(times, limit)`, one line per size
  `<size> players: p95 <x.xx> ms over <n> hands`, and the entry-count spread
  `decisions per hand: 1×<n1> 2×<n2> … 8×<n8>`; then `const failures = slowReviews(times, limit)`, prints them
  if any, and `expect(failures).toEqual([])`.
- Test 2 `at 10 seats every review panel shows within 1.0 s and no bot move waits over 400 ms behind grades`:
  timeout 300 s. One 10-seat page, 30 reviewed hands (A-11 cap). Prints
  `Grade queue: longest bot wait <x.x> ms over <n> bot requests (<m> waited behind a grade; limit 400 ms)`.
  Asserts `m ≥ 5`, `lateReviews(times, limit)` equals `[]` and `delayedBots(requests)` equals `[]`.

### Rules and algorithms
- Sample time = `paintedAt − endAt` (ms, page clock). Reports use `toFixed(2)`; the limit is printed as given.
- p95 verdict: fails when `p95(times) > limitMs`; exactly at the limit passes. Example: 189 × 20 ms and
  11 × 1500 ms → `['Review panel: p95 1500.00 ms > 1000 ms']`; 200 × 20 ms → `[]`.
- Per-hand verdict: `lateReviews([20, 1000, 1000.5], 1000)` → `['review panel 1000.50 ms > 1000 ms after hand 2']`.
- Queue delay (A-10), worked example with requests
  `g1 {id 1, grade, post 0, reply 30}`, `b2 {id 2, bot, post 10, reply 45}`, `b3 {id 3, bot, post 50, reply 60}`,
  `g4 {id 4, grade, post 100, reply 600}`, `b5 {id 5, bot, post 110, reply 620}` → delays
  `[{id 2, 20}, {id 3, 0}, {id 5, 490}]` (b2 waits for g1 to answer at 30; g1 had answered before b3 was posted);
  `delayedBots` → `['bot request 5 waited 490.0 ms behind grades (limit 400 ms)']`. A delay of exactly 400
  passes. Requests of kind `recommend` or `ready` are ignored on both sides.

### Error handling and configuration
- `TLH_SLOW_TESTS=1` turns the tests on. `REVIEW_PANEL_LIMIT_MS` overrides the panel limit. A bad value
  (`abc`, `0`, `-5`, `''`) throws `RangeError('REVIEW_PANEL_LIMIT_MS must be a positive number of ms, got "<value>"')`.
- A size that can't fill: `Error('<size> players: only <n> of <q> reviewed hands after 150 hands')` (A-5).
- Test 2 short of hands: `Error('only <n> reviewed hands after 60 hands')` (A-11).
- A failed grade means no panel (TASK-9.3 A-3); the driver's wait then times out and the test fails, rather
  than timing an error.
- `slowReviews` / `reviewReport` throw RangeError (through `p95`) on an empty or non-finite list;
  `gradeQueueDelays` throws `RangeError('grade <id> has no reply')` for an unanswered grade that precedes a bot
  request.

## 6. Behaviour specification

### SPEC-01: The review panel p95 over 200 hands is within 1.0 s in Chromium
- Verifies: AC#1, DoD#1, DoD#2
- Behaviour: Given `TLH_SLOW_TESTS=1`, the chromium project and no `REVIEW_PANEL_LIMIT_MS`, When
  `e2e/review-speed.spec.ts` runs its timing test, Then it plays 200 reviewed hands (67 at 2 players, 67 at 6,
  66 at 10), each panel lists 1 to 8 entries with at least one 1-entry hand and one of 5 or more, it prints a
  line of the form `Review panel: p95 28.50 ms over 200 hands (limit 1000 ms)` plus one line per size and the
  decision spread, every request stays on the app's origin, and it passes because the p95 ≤ 1000 ms.
- Verification: acceptance `e2e/review-speed.spec.ts::the review panel shows within 1.0 s of the hand ending at the 95th percentile over 200 hands`

### SPEC-02: At 10 seats every panel is within 1.0 s and no bot move waits over 400 ms behind grades
- Verifies: AC#2, DoD#2
- Behaviour: Given `TLH_SLOW_TESTS=1` and the chromium project, When the 10-seat page plays 30 reviewed hands,
  Then at least 5 bot requests were posted while a grade was unanswered, every panel time is ≤ 1000 ms
  (`lateReviews` returns `[]`), every bot request's A-10 wait is ≤ 400 ms (`delayedBots` returns `[]`), and the
  `Grade queue: longest bot wait …` line is printed.
- Verification: acceptance `e2e/review-speed.spec.ts::at 10 seats every review panel shows within 1.0 s and no bot move waits over 400 ms behind grades`

### SPEC-03: A p95 over the limit, and a single late panel, are printed and fail
- Verifies: AC#1, AC#2, DoD#2
- Behaviour: Given 189 times of 20 ms and 11 of 1500 ms, When `slowReviews(times, 1000)` runs, Then it returns
  exactly `['Review panel: p95 1500.00 ms > 1000 ms']`. Given 190 × 1000 ms and 10 × 5000 ms (p95 exactly 1000)
  or 200 × 20 ms, Then it returns `[]`. `reviewReport(200 × 28.5, 1000)` returns
  `Review panel: p95 28.50 ms over 200 hands (limit 1000 ms)`. `lateReviews([20, 1000, 1000.5], 1000)` returns
  exactly `['review panel 1000.50 ms > 1000 ms after hand 2']`.
- Verification: acceptance `tests/support/review-speed.test.ts::slowReviews and lateReviews report a panel over the limit`

### SPEC-04: A bot move held over 400 ms behind grades is named
- Verifies: AC#2, DoD#2
- Behaviour: Given the requests g1 `{1, grade, 0, 30}`, b2 `{2, bot, 10, 45}`, b3 `{3, bot, 50, 60}`,
  r4 `{4, recommend, 55, 70}`, g5 `{5, grade, 100, 600}`, b6 `{6, bot, 110, 620}`, b7 `{7, bot, 200, 610}` and
  g8 `{8, grade, 700, 1100}`, b9 `{9, bot, 700, 1110}`, When `gradeQueueDelays` runs, Then it returns
  `[{id 2, 20}, {id 3, 0}, {id 6, 490}, {id 7, 400}, {id 9, 400}]`, and `delayedBots` returns exactly
  `['bot request 6 waited 490.0 ms behind grades (limit 400 ms)']` (400 passes). With no grade requests every
  delay is 0 and `delayedBots` returns `[]`. A grade with `replyAt: null` before a bot request throws
  `RangeError('grade <id> has no reply')`.
- Verification: acceptance `tests/support/review-speed.test.ts::delayedBots names bot moves held behind grades`

### SPEC-05: Limit override and quotas
- Verifies: AC#1
- Behaviour: Given no `REVIEW_PANEL_LIMIT_MS`, When `reviewLimitMs({})` runs, Then it returns 1000. Given `'1'`
  it returns 1. Given `'abc'`, `'0'`, `'-5'` or `''`, it throws
  `RangeError('REVIEW_PANEL_LIMIT_MS must be a positive number of ms, got "<value>"')`. `reviewQuotas()` returns
  `[{size: 2, quota: 67}, {size: 6, quota: 67}, {size: 10, quota: 66}]`.
- Verification: unit `tests/support/review-speed.test.ts::reviewLimitMs and reviewQuotas`

### SPEC-06: The opt-in run fails visibly when the limit is forced below the real times
- Verifies: AC#1
- Behaviour: Given `TLH_SLOW_TESTS=1 REVIEW_PANEL_LIMIT_MS=1`, When the chromium timing test runs, Then it prints
  `Review panel: p95 <x.xx> ms > 1 ms` and the test fails.
- Verification: manual `TLH_SLOW_TESTS=1 REVIEW_PANEL_LIMIT_MS=1 npx playwright test e2e/review-speed.spec.ts --project=chromium -g "95th percentile"` (expect exit 1 and the line)

### SPEC-07: The timing tests never run outside the slow group
- Verifies: DoD#3, DoD#11
- Behaviour: Given `TLH_SLOW_TESTS` unset, When `npm run e2e` (or CI's sharded e2e) runs, Then both tests in
  `e2e/review-speed.spec.ts` are reported as skipped in both projects without building the bundle.
  `package.json` `e2e:slow` lists `e2e/review-speed.spec.ts`; `test`, `test:slow` and `e2e` are unchanged.
  `npm run lint`, `npm run typecheck` and `npm test` pass, and CI is green on the branch.
- Verification: command `npm run lint && npm run typecheck && npm test && npx playwright test e2e/review-speed.spec.ts` (the last shows 4 skipped)

### SPEC-08: Measured numbers recorded
- Verifies: DoD#1, DoD#12
- Behaviour: Given the SPEC-01 and SPEC-02 run on the reference Mac, When the story is documented, Then the
  printed overall p95, the per-size p95, the decision spread, the longest bot wait, the Chromium version and the
  machine appear in the story notes and the published story doc. The README gains a "Review panel" bullet with
  the `npm run e2e:slow` command, the 1.0 s p95 target, the 400 ms bot-wait rule and the `REVIEW_PANEL_LIMIT_MS`
  override.
- Verification: manual `TLH_SLOW_TESTS=1 npx playwright test e2e/review-speed.spec.ts --project=chromium` then compare the printed lines with the story notes

### SPEC-09: Standing DoD items that this test-only story leaves unchanged
- Verifies: DoD#4, DoD#5, DoD#6, DoD#7, DoD#8, DoD#9, DoD#10, DoD#13
- Behaviour: Given no file under `src/` changes, When `npm test` runs, Then the golden-spot suite passes 100%,
  the coverage thresholds hold (≥ 90% engine/bots/advice/statistics, ≥ 70% overall), and the import boundary
  tests still pass. The other items don't apply: no engine/bots/advice change (no 10,000-hand playtest), no new
  or changed screen, no strategy content, no new dialog. The timing test asserts that every request the
  harness page makes is to the app's own origin (DoD#9).
- Verification: command `npm test && git diff --name-only main... -- src | wc -l` (expect 0 src files)

## 7. Edge cases
- A lone preflop fold opens no review: the A-4 rule never folds at the first preflop decision; a hand where the
  user gets no decision (everyone folds) opens no panel and deals on by itself, and the driver waits for the
  next action.
- Hands with more than 8 entries: not sampled, still closed (A-4). Too few samples: the A-5 / A-11 caps throw
  named errors.
- User busts: Continue, then Rebuy (A-7). User all-in: no enabled action until the hand ends; the driver waits
  for the panel.
- p95 exactly at the limit, a panel exactly at the limit, a bot wait of exactly 400 ms: all pass (SPEC-03,
  SPEC-04).
- A hand-end record with no panel (`paintedAt` null) is never sampled: the driver reads the last hand only
  after the panel appeared.
- Hint (`recommend`) requests also share the worker but are not grades; the script never clicks Hint, and they
  are ignored by the delay rule.
- A failed grade: no panel, the driver's wait times out (§5).
- Concurrency, persistence, permissions: N/A (one page per size; the page writes hand records to its own
  IndexedDB as the app does, and nothing is read back).

## 8. Security considerations
- No new trust boundary or input. The harness runs only in tests, from route-fulfilled content at the app's
  origin, with the inline production worker. No new dependency. Deals use the app's own CSPRNG (A-6); nothing
  depends on their fairness here. No secrets, no sensitive data in logs. The env override is parsed and
  validated (SPEC-05). The page makes no requests beyond the app's origin (SPEC-01, SPEC-09).

## 9. Non-functional
- REQ-055.2: p95 hand end → painted review panel ≤ 1000 ms over 200 hands in Chromium on the reference Mac
  (Apple M4 Pro). Measured today ≤ 28.5 ms per size (§3).
- AC#2: at 10 seats, every panel ≤ 1000 ms and every bot request's wait behind grades ≤ 400 ms. Measured today:
  panel max 30.0 ms, longest wait 13.5 ms at 10 seats (14.7 ms at 6).
- The opt-in file should finish in about 2 minutes locally (build, about 70 s for 200 hands, then about 15 s
  for the 10-seat run). The every-push cost is two skipped e2e tests per project plus a millisecond unit test.

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `TLH_SLOW_TESTS=1 npx playwright test e2e/review-speed.spec.ts --project=chromium` (or `npm run e2e:slow`)
- New tests:
  - `e2e/review-speed.spec.ts` → SPEC-01, SPEC-02, SPEC-06, SPEC-07, SPEC-09 (origin check)
  - `tests/support/review-speed.test.ts` → SPEC-03, SPEC-04, SPEC-05
- Judge scenario: run the Run command and check that the `Review panel: p95 …` line, three per-size lines, the
  decision spread and the `Grade queue: …` line print, with p95 ≤ 1000 ms and both tests passing. Rerun with
  `REVIEW_PANEL_LIMIT_MS=1` and check that both tests fail with the p95 line / late-panel lines. Run
  `npx playwright test e2e/review-speed.spec.ts` without the env var and check that it shows 4 skipped.

## 11. Open questions
- None.

## 12. Clarifications log
See `doit/TASK-9.8/qa.md`.
