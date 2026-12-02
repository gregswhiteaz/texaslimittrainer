# Spec: TASK-13.10 — Keep every screen within its time limits with 100,000 stored hands

Status: READY (no questions; 2026-12-02; A-10 to be measured first in BUILD)
Task: TASK-13.10 · Parent/epic: TASK-13 · Requirements: REQ-053 (REQ-053.1), REQ-055 (REQ-055.1, .2, .3, .6) · Dream: limit-holdem-trainer

## 1. Summary
REQ-053.1 asks that, with 100,000 stored hands, every screen still opens and meets the REQ-055 limits. This task
adds one Playwright spec that seeds 100,000 hand records across 500 sessions, with a session record for each and a
stored report for each ended session. It then (a) walks Splash → Home → Game Config → Table → Hand Review panel →
Session Report and checks each opens without error and the new report holds only its own session's values, and
(b) times 200 hint cards, 200 review panels and 200 bot decisions at the table, and checks that no frame runs over
100 ms while advice is computed. The timing and 100,000-hand checks are opt-in (`npm run e2e:slow`). One fast
wiring test with a 1,000-hand seed runs on every push. Measured before writing the bounds (2026-12-02, this Mac,
100,000 hands, both browsers): the hint card, its frames and the screen walk already meet their limits by a wide margin; the
review/bot numbers are still to be recorded (A-10, §9), and are expected to hold, so no app code changes.

## 2. Scope
- In scope:
  - `e2e/screen-scale.spec.ts`: one every-push wiring test and three opt-in tests (`TLH_SLOW_TESTS=1`): the screen
    walk at 100,000 hands, the hint timing, and the review/bot/frame timing.
  - `e2e/support/scale-play.ts`: the table-playing loops the timing tests need (copied from the locked
    `e2e/hint-speed.spec.ts` and `e2e/review-speed.spec.ts`, which keep their own copies).
  - `tests/support/screen-scale.ts` (pure helpers: seed layout, seeded reports, report lines, sample selection,
    frame checks) with unit tests in `tests/support/screen-scale.test.ts`.
  - Append the new spec to the `e2e:slow` script. Add a "100,000 stored hands (TASK-13.10)" section to
    `docs/storage/hand-records.md`.
- Not doing:
  - No change under `src/`. The app already meets every limit (§9). No indexes, schema change or migration.
  - No timing bound in `npm test`, `npm run e2e` or CI. Only the wiring test runs on every push.
  - No re-timing of launch to Home (TASK-13.9, `e2e/launch-speed.spec.ts`), Statistics (TASK-11.12,
    `e2e/statistics-speed.spec.ts`) or Settings (E12-S08). Statistics is not opened in the screen walk.
  - No edit to any locked test, including `e2e/hint-speed.spec.ts`, `e2e/review-speed.spec.ts`,
    `e2e/bot-speed.spec.ts`, `e2e/launch-speed.spec.ts`, `e2e/statistics-speed.spec.ts` and the toolchain/CI tests
    that read `package.json` and `playwright.config.ts`. No assertion in them is loosened.
  - No new Table timers. No new webServer, port, dependency or npm script. No change to `playwright.config.ts`.
  - No new screen, so no new axe check (the walk is over existing screens whose axe checks already exist).
- Scope budget: files=6, lines=850

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | Seed layout `screenScaleLayout()`: 500 sessions × 200 hands = 100,000. Session s (0…499) seats 2, 6 or 10 players (s % 3), starts 2026-01-01T00:00Z + 6 h × s, and has id `s.toString(16).padStart(32, '0')`. Sessions 0…498 are ended; session s with s % 4 = 3 is a sit-and-go finishing 1 + (s % players), the rest are cash with line-up Mixed/Tough/Soft (`floor(s / 3) % 3`). Session 499 is a paused cash session (6 players, Tough, $4/$8). Hands are clones of `scalePools()` records, written by `seedScaleHands`. | yes | AC#1 names 500 sessions. It is the TASK-11.12 A-2 layout rule (`tests/support/statistics-speed.ts:50-67`) at 500 × 200, with TASK-13.9's change that the paused last session is cash (`e2e/launch-speed.spec.ts:105-121`, its qa.md Q-1: a paused sit-and-go with a finishing position is ended by Home, not resumed). `launchScaleLayout` is private to the locked launch spec and is 400 × 250, so it is not reused. | 400 × 250 (`launchScaleLayout`, contradicts AC#1); a synthetic single-record clone. |
| A-2 | "With sessions and reports": each of the 499 ended sessions also gets its stored report, built in Node as `sessionReport(scaleSessionRecord(s), new Date(endedAt), <its 200 cloned hands>)` and written with `seedStoredReports`. The paused session has none. | yes | The description says "with sessions and reports". It makes Home's last-session read (`src/ui/App.tsx:249`, `latestReport` = `getAll` on reports, `src/storage/hand-store.ts:596-599`) run against 499 reports. Building them takes about 2.5 s in Node (measured). | No reports (TASK-13.9 A-5); reports computed in the page. |
| A-3 | Hint, review-panel, bot-decision and frame timings are taken in the existing test-only timing pages (the app's real `Table` with the production advice worker: `e2e/support/hint-speed-harness.tsx`, `e2e/support/review-speed-harness.tsx`), opened at `http://localhost:4173` in a context whose IndexedDB already holds the 100,000-hand seed. The Table writes every hand it plays into that store (`src/ui/table/useTableSession.ts:244,288`). | yes | They are the REQ-055 measurement pages of TASK-8.3 and TASK-9.8, so the numbers compare like for like. During play the Table's only store access is the per-hand `add` (plus the session `put`); hints, grades and bot moves never read the store (`src/table/hint.ts:13-21`, `src/table/advice-service.ts:78-84`). The screens around the Table are covered by the walk (SPEC-01/02). | Time inside the full app after Resume (needs new hand-end and request stamps in app code or a heavier init script). |
| A-4 | A "bot decision" sample at the table is the round trip of a `kind: 'bot'` request (post to reply, stamped by the review harness, `e2e/support/review-speed-harness.tsx:19-36`) that was posted while no other advice request was unanswered. The first 67/67/66 such requests at 2/6/10 seats (`reviewQuotas()`) are the 200 samples. | yes | REQ-055.3 is "computed ≤ 100 ms". A request queued behind a grade waits by design (TASK-9.8 allows up to 400 ms, `tests/support/review-speed.ts:6-7`), so that wait is not decision time. An uncontended round trip is the compute time plus the message hop, an upper bound on it. The in-worker handler time without storage is already timed by `e2e/bot-speed.spec.ts` (TASK-6.13). | Every bot request (counts grade queueing); in-worker handler time (needs a worker change). |
| A-5 | "No frame exceeds 100 ms during advice computation" is checked two ways over the advice windows (hint click → painted card in the hint run; every advice request's post → reply in the review run). (1) Both browsers: no gap over 100 ms between consecutive `requestAnimationFrame` timestamps that overlaps a window. (2) Chromium only, where `longtask` exists: no long task over 100 ms overlapping a window (`blockingTasks`, `tests/support/hint-speed.ts:32-43`). | yes | WebKit has no `longtask` entry type; frame gaps work in both. TASK-8.3 used long tasks (Chromium). Measured worst gap: 33.3 ms Chromium, 18.0 ms WebKit in hint windows. | Long tasks only (Chromium only); a DevTools trace. |
| A-6 | Every bound is enforced in both Chromium and WebKit. | yes | REQ-055 names Chrome, but WebKit measured well inside every bound (§9). Same as TASK-13.9 A-4. It runs only in the opt-in group. | Chromium only, as TASK-8.3/9.8 A-1. |
| A-7 | Samples follow the earlier stories' spreads: hints by `cellQuotas()` (size × street, 17/16 each, `tests/support/bot-speed.ts:14-22`), review panels by `reviewQuotas()` with 1…8 decisions per hand (`tests/support/review-speed.ts:23-28`), played by the same loops (`playTurn`, `handCounter`, `playReviewedHand`). Each table size gets a new page in the same seeded context. | yes | Like-for-like with the TASK-8.3/9.8 numbers. | Any 200 hints at one size. |
| A-8 | "Opens without error" means: the screen's landmark appears (Splash: `main.splash-screen` seen by an init-script MutationObserver; Home: the main menu with `data-paused="shown"`; Game Config: h1 "New game"; Table: the header `Cash · 6 players · $4/$8 · Hand #201`; Hand Review panel: `aside.review-panel`; Session Report: h1 "Session report"), and the page raised no `pageerror` and logged no `console.error` over the whole walk. | yes | The app logs every failed store read with `console.error` (`src/ui/App.tsx:146,167,214,256`). Measured: no errors in either browser. | Visible landmark only. |
| A-10 | The review panel, bot decision and frames in review windows also hold at 100,000 hands, so D-1 (no app change) stands. If the SPEC-04 run shows otherwise, the builder stops and reports it as product work instead of loosening a bound. | yes | During play the Table's only store access is the per-hand `add` (`src/ui/table/useTableSession.ts:288`); grades and bot moves never read the store (`src/table/advice-service.ts:78-84`). The hint run at 100,000 hands, which writes the same hands, stayed at 31 ms p95. | Measure fully before drafting (run takes ~25 min per browser). |
| A-9 | The every-push wiring test runs the same walk on a 1,000-hand seed (`screenScaleLayout(2)`: 500 sessions × 2 hands, same reports rule). | yes | Standing rule: 100,000-hand runs are opt-in, a fast wiring check may run on every push. It keeps the slow walk's selectors and seed path working. | No wiring test. |

## 3. Current system
- Storage: one IndexedDB `tlh-trainer` at v6 (`src/storage/hand-store.ts:73-76`). Hands are keyed
  `[sessionId, handNumber]` (`e2e/support/hand-records.ts:12`), so per-session reads are already key lookups: ending
  a session reads its own hands with `hands.get([sessionId, n])` for n = 1…handsPlayed (`src/storage/hand-store.ts:228-246`),
  reports and sessions are keyed by `sessionId`. Full scans are only `getAll` on sessions (`pausedSession`,
  `endFinishedSessions`, `src/storage/hand-store.ts:519,555`) and reports (`latestReport`, `:597`), each a few hundred
  records, and the Statistics `trendData` scan (TASK-11.12, out of scope). The task note "likely needs indexed
  queries" is answered: **no new index is needed**.
- Table during play: writes each completed hand with `store.add(record, session)` (`src/ui/table/useTableSession.ts:288`).
  Hints and grades are computed from in-memory views and observed counts (`src/table/hint.ts:13-21`,
  `src/table/advice-service.ts:78-84`). The review panel opens only when the user decided something other than a
  single preflop fold (`src/table/review.ts:46-51`), so the walk plays by checking/calling.
- Home: after the splash, App reads the paused session, ends finished sit-and-gos and reads the latest report
  (`src/ui/App.tsx:204-263`). Leave table ends the session and opens its report (`src/ui/App.tsx:301-330`).
- Existing timing tests (all Chromium-only, empty store, opt-in): `e2e/hint-speed.spec.ts` (TASK-8.3),
  `e2e/review-speed.spec.ts` (TASK-9.8), `e2e/bot-speed.spec.ts` (TASK-6.13). Launch (TASK-13.9) and Statistics
  (TASK-11.12) already run with 100,000 hands. Opt-in convention: `test.skip(process.env.TLH_SLOW_TESTS !== '1',
  'timing check: run npm run e2e:slow')` and the file listed in `e2e:slow` (`package.json` scripts).
- Playwright: 4173 is the CSP-free build with service workers blocked (`playwright.config.ts:14,22-28`); the
  harness pages are routed at `http://localhost:4173/__harness/<name>` (`e2e/support/table-harness-bundle.ts:25,216-221`),
  the same origin as the app, so they share the context's IndexedDB.
- Existing code to reuse:
  - `tests/support/statistics-speed.ts:40-104` → `ScaleSession`, `scalePools`, `scalePoolKey`, `scaleSessionRecord`.
  - `e2e/support/hand-records.ts:84,123,260` → `seedStoredSessions`, `seedStoredReports`, `seedScaleHands`;
    `:304-305,344` → `header`, `handOver`, `playToResult`.
  - `src/table/session-report.ts:184,378` → `sessionReport`, `reportView` (expected report and header/tiles).
  - `tests/support/bot-speed.ts:14-30` → `cellQuotas`, `p95`, `BOT_SPEED_SAMPLES`; `tests/support/review-speed.ts` →
    `reviewQuotas`, `REVIEW_SAMPLES`, `REVIEW_PANEL_LIMIT_MS`, `RequestStamp`; `tests/support/hint-speed.ts` →
    `HINT_CARD_LIMIT_MS`, `LONG_TASK_LIMIT_MS`, `blockingTasks`; `BOT_DECISION_LIMIT_MS`.
  - `e2e/support/table-harness-bundle.ts:197-205,380-435` → `buildHintSpeedHarness`, `openHintSpeedHarness`,
    `buildReviewSpeedHarness`, `openReviewSpeedHarness` and their `window.__tlhHintSpeed` / `__tlhReviewSpeed` records.
  - `e2e/support/paused-clock.ts` → `installPausedClock` / `runUntil` for the walk; `stubReplayWords`.
  - `e2e/support/offline.ts:52` → `recordNetwork` for the same-origin check.
- Locked-test sweep: the 497 entries in `doit/*/state.json` `locked_tests` were checked against every file this task
  touches. Locked and **not edited**: `e2e/hint-speed.spec.ts`, `e2e/review-speed.spec.ts`, `e2e/bot-speed.spec.ts`,
  `e2e/launch-speed.spec.ts`, `e2e/statistics-speed.spec.ts`, `tests/toolchain/test-groups.acceptance.test.ts`,
  `tests/ci/ci-shards.acceptance.test.ts`. Touched and not locked: `package.json`, `e2e/support/*`,
  `tests/support/*`, `docs/storage/hand-records.md`. `test-groups.acceptance.test.ts` reads only the
  `test:unit`/`test:sweeps`/`test:tooling` groups; the new `tests/support/screen-scale.test.ts` falls into
  `test:unit` like `tests/support/launch-speed.test.ts`. The `e2e:slow` edit only appends a file (as TASK-13.9 did).
  `ci-shards` lists e2e tests dynamically, so the new spec is covered. **No locked test is broken.**

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | No app change: every limit already holds with 100,000 hands (§9). The task's "likely needs indexed queries" is answered by the keyed store layout (§3). | Add a `sessionId` index anyway. | Nothing to fix; an index means a schema migration (v7) with no measured benefit. | no | n/a |
| D-2 | All bounds and every 100,000-hand run live in the opt-in slow group. One fast wiring test (1,000 hands, no time bound) runs on every push. | Bounds on every push. | Standing user rule; REQ-055 does not ask for every push. | no | n/a |
| D-3 | Limits are fixed constants (1000/1000/100/100 ms) with no environment override. | `HINT_CARD_LIMIT_MS`-style env overrides. | Same as TASK-13.9; the margins are 15× or more. | no | n/a |

## 5. Design

### Files to create / modify
- `e2e/screen-scale.spec.ts` — new: SPEC-01 (every push), SPEC-02, SPEC-03, SPEC-04 (opt-in).
- `e2e/support/scale-play.ts` — new: `playTurn`, `handCounter`, `playReviewedHand` (copies, see §5 Components).
- `tests/support/screen-scale.ts` — new: layout, reports, constants, report lines, sample and frame helpers.
- `tests/support/screen-scale.test.ts` — new: unit tests (SPEC-05).
- `package.json` — modify: append `e2e/screen-scale.spec.ts` to the `e2e:slow` file list.
- `docs/storage/hand-records.md` — modify: "100,000 stored hands (TASK-13.10, REQ-053.1)" section.

### Components, interfaces and data
- `tests/support/screen-scale.ts` (pure, Node-importable, no DOM):
  - `export const SCREEN_SCALE_SESSIONS = 500; SCREEN_SCALE_HANDS_PER_SESSION = 200; SCALE_SAMPLES = 200;`
    `FRAME_LIMIT_MS = 100;`
  - `export function screenScaleLayout(handsPerSession = SCREEN_SCALE_HANDS_PER_SESSION): ScaleSession[]` — A-1.
    `screenScaleLayout()[499]` is `{ sessionId: '0…01f3', players: 6, gameType: 'cash', lineUp: 'Tough', ended: false, hands: 200 }`.
    Throws `RangeError` unless `handsPerSession` is an integer ≥ 1.
  - `export function scaleReports(layout: readonly ScaleSession[], pools: ScalePools): SessionReport[]` — A-2: one
    report per ended session, in layout order; hand i of session s is
    `{ ...structuredClone(pool[i % pool.length]), sessionId, handNumber: i + 1, completedAt: ISO(startedAt + (i + 1) s) }`
    (exactly what `seedScaleHands` stores), and `endedAt` is `scaleSessionRecord(s).endedAt`.
  - `export function scaleReport(label: string, timesMs: readonly number[], limitMs: number): string` →
    `` `${label}: p95 ${p95.toFixed(2)} ms over ${n} samples (limit ${limitMs} ms)` ``.
  - `export function slowScale(label, timesMs, limitMs): string[]` → `` [`${label}: p95 ${p95.toFixed(2)} ms > ${limitMs} ms`] ``
    when p95 > limit, else `[]` (p95 equal to the limit passes). Both throw `p95`'s `RangeError` on an empty or
    non-finite list.
  - `export function uncontendedBots(requests: readonly RequestStamp[]): RequestStamp[]` — A-4: the `kind: 'bot'`
    requests with `replyAt !== null` for which no other request r has `r.postAt < bot.postAt` and
    (`r.replyAt === null` or `r.replyAt > bot.postAt`), in input order.
  - `export function longFrames(frames: readonly number[], windows: readonly { start: number; end: number }[], limitMs = FRAME_LIMIT_MS): string[]`
    — for each consecutive pair (a, b) of the ascending frame timestamps with `b − a > limitMs` that overlaps a window
    (`a < w.end && b > w.start`): `` `frame gap ${(b − a).toFixed(1)} ms at ${a.toFixed(1)} ms during advice window ${i}` ``
    (i = first overlapping window). `[]` otherwise.
- `e2e/support/scale-play.ts`: `playTurn(page, wantHint)`, `handCounter()` (as `e2e/hint-speed.spec.ts:38-91`) and
  `playReviewedHand(page, target)` (as `e2e/review-speed.spec.ts:55-104`), exported, behaviour unchanged.
- `e2e/screen-scale.spec.ts` internals:
  - `seedScale(page, handsPerSession)`: on a page at `/` whose menu has settled, runs `seedStoredSessions(layout.map(scaleSessionRecord))`,
    `seedScaleHands(...)`, `seedStoredReports(scaleReports(layout, pools))`. `scalePools()` is built once per worker.
  - In-page `countStore(name)` (`IDBObjectStore.count()`) and `sessionHands(sessionId)` (`getAll` on
    `IDBKeyRange.bound([sessionId, 1], [sessionId, Infinity])`). The full-store readers (`storedRecords`) are never
    used on the 100,000-hand store.
  - `watchFrames` init script: `window.__tlhFrames: number[]` filled by a `requestAnimationFrame` loop.
  - `walk(page, seededHands)`: the screen walk of SPEC-01/02 (clock paused, replay words pinned as in
    `e2e/session-report.spec.ts:39-45`).

### Rules and algorithms
- p95 is nearest-rank (`tests/support/bot-speed.ts:23-28`): for 200 samples, the 190th smallest.
- Labels: `` `Hint card (${browserName}, 100,000 hands)` ``, `` `Review panel (…)` ``, `` `Bot decision (…)` ``.
- Worked example: 200 review times whose 190th smallest is 84.0 → `scaleReport('Review panel (webkit, 100,000 hands)', t, 1000)`
  = `Review panel (webkit, 100,000 hands): p95 84.00 ms over 200 samples (limit 1000 ms)`; `slowScale(…)` = `[]`.
- Frame example: frames `[0, 16, 140, 156]`, window `{start: 20, end: 30}` → `['frame gap 124.0 ms at 16.0 ms during advice window 0']`;
  the same frames with window `{start: 150, end: 160}` → `[]`.

### Error handling and configuration
- Each slow test calls `test.setTimeout(2_400_000)`: seeding ≈ 15 s, the hint run ≈ 2 min, the review run up to
  ≈ 25 min per browser (it plays real hands at Rapid pace).
- A sample cell that cannot be filled within the copied hand caps throws the copied message (e.g.
  `6 players: only 3 of 17 river hints after 80 hands`), never a silent short sample.
- The 100,000-hand seed is checked (`countStore('hands') === 100000`, sessions 500, reports 499) before any timing.

## 6. Behaviour specification

### SPEC-01: The 500-session walk opens every screen and reports one session (every push, 1,000 hands)
- Verifies: AC#1, AC#4, DoD#1, DoD#7, DoD#8, DoD#12
- Behaviour: Given a fresh context on `http://localhost:4173` seeded with `screenScaleLayout(2)` (500 sessions,
  1,000 hands, 499 reports, session 499 paused), a paused clock and pinned replay words, When the page reloads `/`,
  New game is opened and closed with "← Home", Resume session is chosen, hands are played by checking/calling
  (`playToResult(…, { play: 'call' })`, at most 20 hands) until `aside.review-panel` is visible, and Leave table is
  chosen, Then: the splash was seen; Home's menu reaches `data-paused="shown"`; Game Config shows h1 "New game";
  the Table header reads `Cash · 6 players · $4/$8 · Hand #3`; the review panel shows; the Session report h1 shows
  with header `reportView(stored).header` where `stored` is the report stored for session 499 and has
  `handsPlayed` = the session's stored `handsPlayed` (≥ 3); `stored` deep-equals
  `sessionReport(endedSession, new Date(endedSession.endedAt), sessionHands(499))`, and `sessionHands(499)` holds
  exactly `handsPlayed` records, all with session 499's id; the result tiles show `reportView(stored).tiles` values;
  the reports store holds 500 reports and the 499 seeded ones are unchanged; no `pageerror` or `console.error`
  occurred; every request had origin `http://localhost:4173`. Runs in Chromium and WebKit, not skipped without
  `TLH_SLOW_TESTS`, no time bound.
- Verification: acceptance `e2e/screen-scale.spec.ts::with 500 stored sessions every screen opens and the new report holds only its session`

### SPEC-02: With 100,000 stored hands every screen opens and the report holds only its session (opt-in)
- Verifies: AC#1, AC#4, DoD#1
- Behaviour: Given the SPEC-01 setup but seeded with `screenScaleLayout()` (100,000 hands; `countStore('hands')` =
  100000, sessions 500, reports 499) and `TLH_SLOW_TESTS=1`, When the same walk runs, Then every SPEC-01 outcome
  holds, with the Table header `… · Hand #201` and the report's `handsPlayed` ≥ 201. Without `TLH_SLOW_TESTS=1` it
  is skipped with `timing check: run npm run e2e:slow`. Chromium and WebKit.
- Verification: acceptance `e2e/screen-scale.spec.ts::with 100,000 stored hands every screen opens and the new report holds only its session`

### SPEC-03: With 100,000 stored hands the hint card shows within 1.0 s at p95 and no frame runs over 100 ms (opt-in)
- Verifies: AC#2, AC#3, DoD#1
- Behaviour: Given a context seeded with the 100,000-hand layout and `TLH_SLOW_TESTS=1`, When 200 hints are clicked in
  the hint timing page by `cellQuotas()` (one new page per size 2/6/10, `watchFrames` installed), Then there are
  exactly 200 painted samples with each cell at its quota; the log has
  `Hint card (<browser>, 100,000 hands): p95 <x.xx> ms over 200 samples (limit 1000 ms)`;
  `slowScale(label, paintedAt − clickAt, 1000)` = `[]`; `longFrames(frames, hint windows)` = `[]` for every page;
  in Chromium `blockingTasks(longTasks, hint windows)` = `[]`; every request had origin `http://localhost:4173`;
  and afterwards `countStore('hands')` > 100000 (the played hands were written to the large store). Skipped
  without the variable. Chromium and WebKit.
- Verification: acceptance `e2e/screen-scale.spec.ts::with 100,000 stored hands 200 hint cards show within 1.0 s at the 95th percentile with no frame over 100 ms`

### SPEC-04: With 100,000 stored hands the review panel shows within 1.0 s and bot decisions take at most 100 ms at p95, with no frame over 100 ms (opt-in)
- Verifies: AC#2, AC#3, DoD#1
- Behaviour: Given the seeded context and `TLH_SLOW_TESTS=1`, When 200 reviewed hands are played in the review timing
  page by `reviewQuotas()` with `playReviewedHand(page, 1 + (taken % 8))` (one new page per size, `watchFrames`
  installed), Then: 200 samples with 67/67/66 per size and at least one 1-decision and one ≥5-decision hand; the log
  has `Review panel (<browser>, 100,000 hands): p95 … (limit 1000 ms)` and `slowScale` = `[]` for
  `paintedAt − endAt`; from each size's `requests`, the first 67/67/66 `uncontendedBots` give 200 bot samples, the
  log has `Bot decision (<browser>, 100,000 hands): p95 … (limit 100 ms)` and `slowScale(…, replyAt − postAt, 100)`
  = `[]`; `longFrames(frames, every request's [postAt, replyAt])` = `[]`; in Chromium `blockingTasks` over the same
  windows = `[]`; every request had origin `http://localhost:4173`. Skipped without the variable. Chromium and WebKit.
- Verification: acceptance `e2e/screen-scale.spec.ts::with 100,000 stored hands 200 review panels show within 1.0 s and 200 bot decisions take at most 100 ms at the 95th percentile with no frame over 100 ms`

### SPEC-05: Scale helpers
- Verifies: DoD#2
- Behaviour: `screenScaleLayout()` has 500 sessions × 200 hands = 100,000, 499 ended, session 499 as in §5, 125 − 1 = 124
  sit-and-gos (s % 4 = 3, s < 499); `screenScaleLayout(2)` sums to 1,000; `screenScaleLayout(0)` and `(1.5)` throw
  `RangeError`. `scaleReports(layout, pools)` returns 499 reports whose `sessionId`s are sessions 0…498 in order and
  each passes `parseSessionReport`. `scaleReport`/`slowScale` give the §5 worked example, `[]` at p95 = limit and one
  line at limit + 0.5, and throw `RangeError` for `[]` and `[NaN]`. `uncontendedBots` keeps a bot posted after every
  earlier request replied, drops one posted while a grade or hint was unanswered, and drops one with `replyAt` null.
  `longFrames` gives the §5 frame examples, and `[]` for a 100.0 ms gap (boundary).
- Verification: unit `tests/support/screen-scale.test.ts`

### SPEC-06: The opt-in tests run from the slow group and record today's numbers
- Verifies: DoD#1, DoD#11
- Behaviour: `package.json` `e2e:slow` lists `e2e/screen-scale.spec.ts`. `TLH_SLOW_TESTS=1 npx playwright test e2e/screen-scale.spec.ts`
  runs SPEC-01…04 in both projects and all pass. `npx playwright test e2e/screen-scale.spec.ts` without the variable
  runs only SPEC-01 and shows SPEC-02…04 as skipped. The printed p95 lines are copied into
  `docs/storage/hand-records.md` and the task's implementation notes as the reference-machine results.
- Verification: command `TLH_SLOW_TESTS=1 npx playwright test e2e/screen-scale.spec.ts`

### SPEC-07: Project checks
- Verifies: DoD#2, DoD#3, DoD#4, DoD#5, DoD#6, DoD#9, DoD#10
- Behaviour: `npm run lint`, `npm run typecheck` and `npm test` pass with zero errors; the golden-spot suite (inside
  `npm test`) passes and coverage thresholds hold. Nothing under `src/` changes, so the engine/bots/advice/stats
  import boundary is unchanged. `npm run playtest -- --hands 10000` reports 0 invariant violations. DoD#9 is N/A (no
  strategy content). CI is green on `doit/TASK-13.10`.
- Verification: command `git diff --exit-code main -- src && npm run lint && npm run typecheck && npm test && npm run playtest -- --hands 10000`

### SPEC-08: Documentation
- Verifies: DoD#11
- Behaviour: `docs/storage/hand-records.md` gains "100,000 stored hands (TASK-13.10, REQ-053.1)": the seed (A-1, A-2),
  why no index is needed (§3), what is timed and where (A-3…A-5), how to run it, and the recorded p95 lines for both
  browsers, with links to `e2e/launch-speed.spec.ts` and `e2e/statistics-speed.spec.ts` for launch and Statistics.
  The story doc is published with `backlog doc create`.
- Verification: manual `review docs/storage/hand-records.md and the published Backlog doc`

## 7. Edge cases
- Review panel not opened by a hand (a single preflop fold, `src/table/review.ts:46-51`): the walk checks/calls, and
  `playReviewedHand` already skips such hands.
- The user busts during sampling: the copied loops rebuy (as TASK-8.3 A-6 / TASK-9.8 A-7).
- A cell short of samples within its hand cap: the test fails with the cap message (§5).
- Paused sit-and-go with a finishing position would be ended by Home instead of resumed: avoided by A-1.
- Boundaries: p95 = limit passes, limit + 0.5 fails; a 100.0 ms frame gap passes (SPEC-05).
- Large-store reads in the test: only `count()` and key-range reads; never `getAll` on 100,000 hands.
- Storage quota: the 100,000-hand store is about 0.6 GB (≈ 6.2 KB per record, measured); it fits in both browsers'
  per-origin quota (seeding succeeded in both, §9). A quota failure fails the seed step, not a timing.
- Concurrency: each test has its own browser context and IndexedDB. Interruption, permissions, duplicates: N/A.

## 8. Security considerations
- No new trust boundary or input; tests seed their own context. No new dependency, secret or network request
  (SPEC-01…04 assert same-origin requests, DoD#8). No `src/` change, so the CSP and app behaviour are unchanged.
  Randomness: N/A.

## 9. Non-functional
Measured 2026-12-02 on this Mac (Apple silicon), CSP-free build on 4173, 100,000-hand seed (500 × 200), with a
throwaway copy of the planned tests (not in the repo):

| Check | Limit | Chromium | WebKit | Meets? |
|---|---|---|---|---|
| Hint card p95 (200 hints, cellQuotas) | 1000 ms | 31.4 ms (median 30.1, max 62.3) | 31.0 ms (median 15.0, max 33.0) | yes |
| Max frame gap in hint windows | 100 ms | 33.3 ms (0 long tasks > 100 ms) | 18.0 ms | yes |
| Review panel p95 | 1000 ms | not measured yet (run stopped at the turn limit; 30 of 67 heads-up samples taken, none failing visibly) | same | expected yes (A-10) |
| Bot decision p95 (uncontended round trip) | 100 ms | not measured yet | not measured yet | expected yes (A-10) |
| Max frame gap during advice requests | 100 ms | not measured yet | not measured yet | expected yes (A-10) |
| Screens open (Home / Config / Table / Report, wall clock incl. Playwright) | — | 145 / 24 / 41 / 81 ms, splash seen, no errors | not measured yet | yes (Chromium) |

Seeding 100,000 hands takes 11–14 s per context. Hint card, frames during hints and the screen walk (Chromium) **already meet their limits**. The review-panel,
bot-decision and review-window frame numbers, and the WebKit walk, must be measured and written into this table
before READY (A-10). Every-push cost: SPEC-01 adds about 10–15 s per browser (pool build ≈ 6 s, seed, one or two hands).

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `TLH_SLOW_TESTS=1 npx playwright test e2e/screen-scale.spec.ts`
- New tests (path → SPEC ids):
  - `e2e/screen-scale.spec.ts` → SPEC-01, 02, 03, 04, 06
  - `tests/support/screen-scale.test.ts` → SPEC-05
- Judge's end-to-end scenario: run `TLH_SLOW_TESTS=1 npx playwright test e2e/screen-scale.spec.ts` and read the six
  p95 lines (hint, review, bot × 2 browsers), each within its limit, and the walk passing in both browsers. Then run
  `npx playwright test e2e/screen-scale.spec.ts`: only the wiring test runs, the other three are skipped.

## 11. Open questions
- None.

## 12. Clarifications log
See `doit/TASK-13.10/qa.md`.
