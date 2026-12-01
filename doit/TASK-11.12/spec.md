# Spec: TASK-11.12 — Open Statistics within 2 seconds with 100,000 stored hands

Status: READY (approved 2026-11-30)
Task: TASK-11.12 · Parent/epic: TASK-11 · Requirements: REQ-053, REQ-055 (REQ-055.5) · Dream: limit-holdem-trainer

## 1. Summary
With 100,000 stored hands the Statistics screen takes about 3.3 s to open today (measured below). Nearly all of
that time is IndexedDB reading 100,000 full hand records of about 6 KB each. This story keeps a small per-hand
trend summary, grouped into a few records per session. It writes the summary with each hand and builds any
missing summaries the first time Statistics is opened. Statistics then reads the summaries instead of the full
records. The story also replaces the `Math.max(...points)` / `Math.min(...points)` chart scales with loops, so
a chart with about 100,000 points no longer throws a RangeError.

## 2. Scope
- In scope:
  - Trend summary records in the existing `meta` store, written in the same transaction as each hand
    (`HandStore.add`). Built and saved on the Statistics read for any stored hand that has none.
  - `trendData()` reads the summaries plus the hand keys. It reads a full hand record only for a hand with no
    valid summary. It returns exactly the same `TrendData` as today.
  - Loop-based chart scales for the Major and BB/100 charts (AC#4).
  - The opt-in 100,000-hand timing check (Chromium, 200 opens, p95 ≤ 2.0 s). Its pure helpers are tested on
    every push. A fast correctness check runs in the normal suite, and an opt-in 100,000-hand correctness check
    runs in `test:slow`.
  - Docs: `docs/stats/trends.md` (summary format and read path) and a README bullet for the timing check.
- Not doing:
  - No new object store and no `DB_VERSION` bump. The locked `e2e/home-control.spec.ts:113-119` (TASK-2.14)
    and `tests/storage/persistent-storage.test.ts:199-203` pin the store list and version 5.
  - No change to `src/stats/trends.ts` view computation, `orderHands`, `filterTrendData` or `style-summary.ts`.
    The TASK-11.8/11.10 notes (style counts per load, the second `orderHands` sort, three filter passes under
    All) cost 22–42 ms in total at 100,000 hands (§9), so they are not optimised.
  - No speed work for other screens (E13-S11), and no change to `ended()` (Session report).
  - No CI workflow or scheduled job for the timing check. It stays in the opt-in slow group (standing user
    rule; see scope concerns).
  - No in-memory cache across opens.
  - No Web Worker.
  - No change to chart drawing beyond the scale (100,000 SVG dots are still drawn).
- Scope budget: files=15, lines=1000

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | The timing check makes one warm-up open first, which builds the summaries for the raw-seeded hands. It does not count that open among the 200 samples, but prints its time as `Statistics first open (summaries built): <x> ms`. | yes | The seeding helper writes raw hand records without summaries, as an upgraded install would have. The 200 samples measure the steady state that every later open has. | Seed the summaries too, which ties the test to the storage format. Count the warm-up, which makes p95 = sample 190 and still passes. |
| A-2 | Seed layout: 400 sessions × 250 hands = 100,000. Session s seats 2, 6 or 10 players (s % 3). Session s is a sit-and-go when s % 4 = 3, with finishing position 1 + (s % players), and cash otherwise, with line-up Mixed/Tough/Soft. Sessions start 6 h apart and the last one is paused. Hands are clones of small pools of really played records (30 cash per size; 3 sit-and-go per size, because a heads-up sit-and-go ends quickly). | yes | All three style blocks, both charts, the sit-and-go table and the G-2 verdict all render, so every part of the screen counts in the time. This is the layout measured in §9. | One table size, which leaves out the three style blocks. |
| A-3 | An open is "rendered" at the first frame or DOM mutation where all of these are present: `.stats-totals`, a `circle[data-point]`, a `circle[data-bb100-point]`, 3 `.stats-style-block`, `.stats-table` and `.stats-g2-verdict`. The timer starts just before the Statistics button's `click()`, in the page clock (the TASK-11.1 / TASK-11.13 observer pattern). | yes | AC#1 says "all charts, the style section and totals". | Wait for `networkidle`, which is not related to rendering. |
| A-4 | Summaries are grouped into chunks of 500 hands: key `['trendSummary', sessionId, chunk]` with `chunk = floor((handNumber − 1) / 500)`. | yes | One record per session read 100,000 rows in 77 ms. One record per hand took about 1,280 ms (§9). Chunks keep each write after a hand small, even in a very long session. | One record per session (writes grow with the session). One per hand (too slow). |
| A-5 | A hand whose full record fails `parseHandRecord` gets no summary. It is read again on each open and skipped (TASK-11.1 A-3). | yes | Invalid stored records do not occur in normal use, and a "skipped" marker would add format. | Store a skip marker. |
| A-6 | If the backfill write fails (quota, blocked, error), the read still returns the data it computed, and the write is retried on the next open. The failure is not logged. | yes | The write is a cache fill. Statistics must not fail because of it. | Log with `console.error`, which would add noise to e2e console checks. |
| A-7 | The pure chart-scale helpers live in `src/stats/trends.ts`, which is covered at 90% and is UI-free. | yes | The scale is a statistics rule, and the helpers can be unit-tested there. | Keep them inside `StatisticsScreen.tsx`. |

## 3. Current system
- Read path: `App.tsx:240-262` calls `sharedHandStore().trendData()` on every open, then
  `filteredStatisticsView(data, ALL_TRENDS, DEFAULT_GROUPING)`. Filter and grouping changes recompute from the
  `data` already loaded (`App.tsx:536-548`).
- `trendData` (`src/storage/hand-store.ts:241-267`) runs `getAll()` over `hands` and `sessions` in one
  readonly transaction, then `parseHandRecord` and `trendHand` on every value. Invalid values are skipped
  (TASK-11.1 A-3). It returns hands in `[sessionId, handNumber]` key order.
- `add` (`hand-store.ts:329-339`) writes one strict readwrite transaction over `hands` (and `sessions` when a
  session is given). It rejects with `ConstraintError` on a duplicate key, and then nothing changes
  (`src/table/hand-record.ts:119-122`).
- `meta` store (`hand-store.ts:51-58,113`): out-of-line keys, holding today only string keys
  (`persistentStorage`, last config, action-log preference). Array keys sort after all strings, so
  `IDBKeyRange.bound(['trendSummary'], ['trendSummary', []])` selects only summary chunks.
- `trendHand` (`src/stats/trends.ts:175-197`) is the one per-hand reduction. A summary row is
  `trendHand(record)` without `sessionId`.
- Scale spreads: `src/ui/stats/StatisticsScreen.tsx:82` (`yMax`), `:123-124` (`hi`, `lo`). I measured that
  rendering 150,000 day points with the current code throws `RangeError: Maximum call stack size exceeded`.
  `Math.max(...)` over 100,000 values does not throw in Node 22, but over 150,000 it does.
- Opt-in timing pattern: `tests/support/review-speed.ts:4-43` holds the limit constant, an env override that
  throws RangeError, a report line and slow-line helpers. `tests/support/review-speed.test.ts:13-30` is the
  every-push failure-output test. `p95` is in `tests/support/bot-speed.ts:22-27`. The Chromium-only skip is at
  `e2e/review-speed.spec.ts:112-114`. The existing 3,000-hand check is in `e2e/statistics-speed.spec.ts:8-62`,
  already listed in `e2e:slow` (`package.json`).
- Seeding: `seedStoredRecords` / `seedStoredSessions` (`e2e/support/hand-records.ts:45-120`, add/put in one
  transaction). Real record pools come from `cashPool`, `sitAndGoPool`, `cloneRecords`, `cloneSitAndGo` and
  `shuffled` (`tests/support/stat-records.ts:145-214`). Seeding 100,000 hands by sending all records over CDP
  would move about 620 MB, so the pool is sent once and cloned in the page.
- Tests: `npm test` (Vitest, node environment, `vite.config.ts:11-13`, coverage thresholds `:20-22`).
  `npm run test:slow` is an explicit file list, and `npm run e2e:slow` uses `TLH_SLOW_TESTS=1`.
- Existing code to reuse:
  - `src/stats/trends.ts::trendHand` → the summary row. Never re-derive the counts.
  - `src/table/hand-record.ts::parseHandRecord` → validation for the backfill.
  - `hand-store.ts::requested` / `completed` → IDB promise helpers.
  - `tests/support/bot-speed.ts::p95` → percentile.
  - `tests/support/review-speed.ts` → the shape of the new `tests/support/statistics-speed.ts`.
  - `tests/support/stat-records.ts` pools and clones → seed data in Node, the e2e pool and the 100k Vitest test.
  - `e2e/statistics-speed.spec.ts:24-56` → the observer and click timing. Copy it into a helper inside the same
    file.
  - `tests/storage/trend-data.test.ts:24-37` (`putRaw`) → seeding raw values in Vitest. Copy it; do not import
    from a test file.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | Persist trend summaries as chunk records in the existing `meta` store (A-4 keys). Write them in the `add` transaction, and backfill on read. No DB version change and no migration step. | (a) A new `trendSummaries` object store (DB v6): needs an upgrade step and edits to the locked store-list tests, plus 9 hard-coded `open('tlh-trainer', 5)` e2e/test helpers. (b) One summary record per hand: 1.2–1.3 s just to read at 100k. (c) No persisted change, with an in-memory cache: the first open is still about 3.3 s and AC#3 fails. (d) Cursor over the full records: 1.77 s just to iterate. | Measured: a per-session-chunk read takes 77 ms at 100k, compared with 2,981 ms for today's `getAll`. Pre-existing hands need no migration, because they are summarised on first read. | yes | user (Q-1, autopilot-accepted recommended option; flagged for review as a new persisted record type) |
| D-2 | A chunk carries `version: 1` (`TREND_SUMMARY_VERSION`). A chunk with any other version, or one that fails validation, is treated as missing and rebuilt from the full records. Any later change to `trendHand` must bump the version. | No version: stale summaries after a `trendHand` change. | Covers the task note "covered by E13's schema versioning" without a DB upgrade. | yes | user (Q-1) |
| D-3 | The summary is put only in the hand `add` request's `onsuccess`, in the same transaction. The row is built inside `try/catch`, and an exception skips the summary rather than aborting the hand write. | Write the summary first. | A duplicate add (ConstraintError) aborts the whole transaction, so no summary changes. Hand saving (REQ-053) never depends on summary code. | no | n/a |
| D-4 | The timing test lives in the existing `e2e/statistics-speed.spec.ts`, which is already in `e2e:slow`, and its pure helpers in the new `tests/support/statistics-speed.ts`. | A new spec file. | Same feature. No `e2e:slow` edit needed. | no | n/a |

## 5. Design

### Files to create / modify
- `src/stats/trend-summary.ts` — new: summary format, row build, validation, merge (pure, no browser APIs).
- `src/storage/hand-store.ts` — modify: `add` writes the summary row; `trendData` reads summaries, backfills and
  saves.
- `src/stats/trends.ts` — modify: add `majorScaleMax`, `bb100Scale`.
- `src/ui/stats/StatisticsScreen.tsx` — modify: use them at lines 82 and 123-124.
- `tests/stats/trend-summary.test.ts` — new: unit tests for the pure module.
- `tests/storage/trend-summary.acceptance.test.ts` — new: store behaviour (write, backfill, no full read,
  equality for every filter and grouping at about 1,500 hands).
- `tests/storage/trend-summary-100k.acceptance.test.ts` — new: opt-in 100,000-hand equality (`test:slow`).
- `tests/stats/chart-scale.test.ts` — new: scale helpers at 150,000 points.
- `tests/ui/statistics-scale.acceptance.test.tsx` — new: 150,000-point charts render.
- `tests/support/statistics-speed.ts` — new: limit, env override, report and slow lines, seed layout.
- `tests/support/statistics-speed.test.ts` — new: every-push failure-output test.
- `e2e/statistics-speed.spec.ts` — modify (unlocked): add the 100,000-hand / 200-open test; the 3,000-hand test is
  unchanged.
- `package.json` — modify: append `tests/storage/trend-summary-100k.acceptance.test.ts` to `test:slow`.
- `docs/stats/trends.md` — modify: "Stored trend summaries" and "Speed" sections.
- `README.md` — modify: one "Statistics open" timing-check bullet.

### Components, interfaces and data
`src/stats/trend-summary.ts`:
```ts
export const TREND_SUMMARY_VERSION = 1;
export const SUMMARY_CHUNK = 500;
export const SUMMARY_KEY_PREFIX = 'trendSummary';
/** A TrendHand without sessionId. */
export type TrendSummaryRow = Omit<TrendHand, 'sessionId'>;
export interface TrendSummaryChunk {
  readonly version: 1;
  readonly sessionId: string;
  readonly chunk: number;          // integer >= 0
  readonly hands: readonly TrendSummaryRow[];  // strictly ascending handNumber, each in the chunk's range
}
export function chunkOf(handNumber: number): number;            // floor((handNumber - 1) / 500)
export function summaryKey(sessionId: string, chunk: number): [string, string, number];
export function summaryRow(hand: TrendHand): TrendSummaryRow;   // drops sessionId only
export function rowHand(sessionId: string, row: TrendSummaryRow): TrendHand;  // equal to the original TrendHand
/** Throws RangeError('invalid trend summary: <field>') on anything but a valid version-1 chunk. */
export function parseTrendSummary(value: unknown): TrendSummaryChunk;
/** `chunk` (or an empty one when null) with `rows` added; a row for an existing handNumber replaces it; result sorted. */
export function withRows(chunk: TrendSummaryChunk | null, sessionId: string, n: number, rows: readonly TrendSummaryRow[]): TrendSummaryChunk;
```
Row validation: `handNumber` is a safe integer ≥ 1 in `[500·chunk + 1, 500·chunk + 500]`. `completedAt` is a
string where `Date.parse` is finite. `unhintedMajors` is an integer ≥ 0. Optional `dealtIn` is an integer 2–10.
Optional `lineUp` is one of Mixed/Tough/Soft/Custom. Optional `style` has exactly the 8 `StyleCounts` keys, each
an integer ≥ 0. Optional `cash` has an integer `net` and an integer `bigBet` ≥ 1. The validated row is rebuilt
with only these keys, so unknown keys are dropped.

`src/stats/trends.ts`:
```ts
/** max(1, every majorPer100, target ?? 0) by a loop. */
export function majorScaleMax(points: readonly TrendPoint[], target: number | null): number;
/** { hi: max(1, every bb100), lo: min(-1, every bb100) } by a loop. */
export function bb100Scale(points: readonly Bb100Point[]): { readonly hi: number; readonly lo: number };
```

### Rules and algorithms
`add(record, session?)`: the transaction scope becomes `[HANDS_STORE, META_STORE]` (plus `SESSIONS_STORE`
when a session is given), still strict. In the hand add request's `onsuccess`, inside `try`:
`row = summaryRow(trendHand(record))`, then `get(summaryKey(id, chunkOf(n)))`. In that request's `onsuccess`:
- `existing = parseTrendSummary(result)`, or null if the result is absent or invalid.
- `put(withRows(existing, id, chunk, [row]), key)`.

Any exception is caught, and the hand write goes on without a summary. The returned promise is unchanged:
`completed(transaction, handRequest)`.

`trendData()`:
1. One readonly transaction over `[HANDS, SESSIONS, META]` runs `hands.getAllKeys()`, `sessions.getAll()`
   and `meta.getAll(IDBKeyRange.bound(['trendSummary'], ['trendSummary', []]))`.
2. Rows: for each chunk value, parse it. An invalid chunk, or one whose version ≠ 1, contributes nothing. Map
   `sessionId|handNumber` to its row.
3. `missing` = the hand keys with no row. For each session that has a missing key, in the same readonly
   transaction, run `hands.getAll(IDBKeyRange.bound([sid, -Infinity], [sid, Infinity]))`. Keep only the
   missing hands, and summarise each through `trendHand(parseHandRecord(v))`. A hand that fails is skipped
   (A-5).
4. `hands` = for each hand key in key order: its row via `rowHand`, else its new summary, else nothing.
   Summary rows whose hand key does not exist are ignored. Sessions are parsed exactly as today
   (`hand-store.ts:255-265`).
5. If step 3 produced any summary, a strict readwrite transaction over `META` writes it, after the data is
   computed and without delaying the return. For each affected chunk key it runs `get`, then
   `put(withRows(parsed-or-null, …, newRows))`, so concurrent `add`s are merged and never lost. Failure is
   ignored (A-6).
6. Return `{ hands, sessionStarts, finishes }`. For any store content this is deep-equal to what today's
   `trendData` returns (same order, same values).

Worked example. Session S has hands 1–3, and hand 2 was written by an older build with no summary. On the
first read, the chunk `['trendSummary', S, 0]` has rows 1 and 3. The keys are (S,1), (S,2), (S,3), so `missing`
is (S,2). The full records of S are read, and only hand 2 is summarised. The result is the three hands in key
order. The write then puts the chunk with rows 1, 2 and 3. On the next read nothing is missing, and no full
record is read.

Scale: `majorScaleMax([{majorPer100: 0.4}], null)` = 1. `majorScaleMax([3.2, 7.5], 2)` = 7.5.
`bb100Scale([-3.5, 0.5])` = `{hi: 1, lo: -3.5}`. With an empty list: 1 for the Major scale and
`{hi: 1, lo: -1}` for BB/100 (charts only render with ≥ 1 point). The output must equal the old spread
expressions on any input they accept.

### Error handling and configuration
- `parseTrendSummary`: throws `RangeError('invalid trend summary: <field>')`. Callers treat the chunk as
  missing, and never surface the error.
- `trendData` rejects as today if its readonly transaction fails, and `App` then shows `LOAD_FAILED_MESSAGE`.
  A backfill write failure does not reject (A-6).
- Timing limit: `STATS_OPEN_LIMIT_MS = 2000`, overridable with env `STATS_OPEN_LIMIT_MS`. The override must
  parse to a finite number > 0, else `RangeError('STATS_OPEN_LIMIT_MS must be a positive number of ms, got
  "<raw>"')`. Samples: `STATS_OPEN_SAMPLES = 200`.

## 6. Behaviour specification

### SPEC-01: With 100,000 stored hands, Statistics opens within 2.0 s at p95 over 200 opens
- Verifies: AC#1, AC#3, DoD#1, DoD#2
- Behaviour: Given `TLH_SLOW_TESTS=1`, the chromium project and no `STATS_OPEN_LIMIT_MS`, plus the A-2 seed
  (100,000 hands, 400 sessions, cloned in the page from pools built in Node by `statsScaleLayout()`), When the
  test opens Statistics once (warm-up, A-1) and then 200 more times from Home, timing each open as in A-3,
  Then:
  - the first open shows `100,000 hands over 400 sessions`, 3 style blocks, a sit-and-go table and the G-2
    verdict;
  - it prints `Statistics first open (summaries built): <x> ms` and
    `Statistics open: p95 <x.xx> ms over 200 opens (limit 2000 ms)`;
  - every request stays on the app's origin;
  - it passes because `slowStatsOpens(times, 2000)` returns `[]`.
- DoD#1 note: DoD#1 asks for "a non-flaky benchmark job in CI". The user's standing rule (2026-11-21, recorded in `qa.md`) takes precedence over it: this timing test runs only in the opt-in slow group (`TLH_SLOW_TESTS=1`, `npm run e2e:slow`), never on every CI push, and no CI workflow is added (as in TASK-8.3 and TASK-9.8). The every-push test of its failure output is SPEC-02.
- Verification: acceptance `e2e/statistics-speed.spec.ts::100,000 stored hands open Statistics within 2.0 s at the 95th percentile over 200 opens`

### SPEC-02: A p95 over the limit is printed and fails
- Verifies: AC#1, DoD#1, DoD#2
- Behaviour: Given the failure-output helpers, When they run on these inputs, Then:
  - Given 189 times of 300 ms and 11 of 2500 ms, When `slowStatsOpens(times, 2000)` runs, Then it returns
    exactly `['Statistics open: p95 2500.00 ms > 2000 ms']`.
  - Given 190 × 2000 ms and 10 × 9000 ms (p95 exactly 2000), or 200 × 300 ms, it returns `[]`.
  - `statsOpenReport(200 × 412.5, 2000)` returns `Statistics open: p95 412.50 ms over 200 opens (limit 2000 ms)`.
  - An empty list throws RangeError (through `p95`).
- Verification: acceptance `tests/support/statistics-speed.test.ts::slowStatsOpens reports a p95 over the limit`

### SPEC-03: Limit override and seed layout
- Verifies: AC#1
- Behaviour: Given the limit and layout helpers, When they run, Then:
  - `statsOpenLimitMs({})` returns 2000, and `statsOpenLimitMs({STATS_OPEN_LIMIT_MS: '1'})` returns 1. `'abc'`,
    `'0'`, `'-5'` and `''` throw the §5 RangeError.
  - `statsScaleLayout()` returns 400 sessions totalling 100,000 hands:
    - 134/133/133 sessions at 2/6/10 players;
    - 100 sit-and-go sessions, each with a finishing position from 1 to its player count;
    - exactly one paused session (the last).
- Verification: unit `tests/support/statistics-speed.test.ts::statsOpenLimitMs and statsScaleLayout`

### SPEC-04: Plotted values equal values recomputed from the full records, for every filter and grouping
- Verifies: AC#2, AC#3, DoD#2
- Behaviour: Given a mixed store, When every filter and grouping is computed from the store read, Then it equals the full-record recompute:
  - Given about 1,500 hands in 6 sessions (2, 6 and 10 players; cash and sit-and-go; all three line-ups;
    shuffled). Two sessions are written through `store.add` (with summaries) and four are put raw (no summary,
    as an older build would leave them).
  - When `view = filteredStatisticsView(await store.trendData(), f, g)` is computed for each of the 60 filters
    (4 table sizes × 3 game types × 5 line-ups) and 3 groupings, Then each is deep-equal to
    `filteredStatisticsView(recomputed, f, g)`. `recomputed` is built from every stored hand value through
    `trendHand(parseHandRecord(v))` in key order, with the same sessions.
  - A second `trendData()` call gives the same result.
- Verification: acceptance `tests/storage/trend-summary.acceptance.test.ts::the store read equals the full-record recompute for every filter and grouping`

### SPEC-05: The same equality at 100,000 hands (opt-in)
- Verifies: AC#2, DoD#2
- Behaviour: Given `TLH_SLOW_TESTS=1` and the A-2 layout seeded raw into fake-indexeddb, When the 180
  filter × grouping views are computed from `store.trendData()` (first read, then a second read after the
  backfill), Then every one is deep-equal to the recompute from the full records. The All / Every 500 hands
  view has 200 Major points, 3 style blocks and a G-2 verdict.
- Verification: acceptance `tests/storage/trend-summary-100k.acceptance.test.ts::AC#2 100,000 stored hands plot the values recomputed from the full records`

### SPEC-06: A saved hand carries its summary; once summarised, the read uses no full record
- Verifies: AC#3, DoD#2
- Behaviour: Given hands saved or seeded as below, When the store writes and reads them, Then:
  - Given an empty store, When `store.add(record, session)` resolves for hand 501, Then `meta` holds the key
    `['trendSummary', sid, 1]` with `{version: 1, sessionId: sid, chunk: 1, hands: [summaryRow(trendHand(record))]}`.
  - Adding the same key again rejects with `ConstraintError` and leaves that chunk unchanged.
  - Given hands that all have summaries, When each stored full hand record is then overwritten raw with
    `{sessionId, handNumber, junk: true}` (invalid), Then `trendData()` still returns every hand, equal to its
    original `trendHand`. This proves that no full record was read.
  - Given a raw-seeded hand without a summary, When `trendData()` resolves and its backfill write has
    completed, Then its chunk exists in `meta`.
- Verification: acceptance `tests/storage/trend-summary.acceptance.test.ts::a saved hand carries its summary and a summarised read skips the full records`

### SPEC-07: Invalid, outdated or orphan summaries never change the plotted values
- Verifies: AC#2, AC#3
- Behaviour: Given damaged summary chunks, When `trendData()` runs, Then the plotted values do not change:
  - Given stored hands with valid summaries, When one chunk is replaced raw by `{version: 2, …}`, another by
    `'garbage'`, and a third gets an extra row for a hand number that has no hand record, Then `trendData()`
    deep-equals the full-record recompute.
  - After the backfill write the two bad chunks are valid version-1 chunks again.
  - Existing `meta` keys (`persistentStorage`, last config, action log) are unchanged.
- Verification: acceptance `tests/storage/trend-summary.acceptance.test.ts::invalid or outdated summaries are rebuilt from the full records`

### SPEC-08: Summary module rules
- Verifies: AC#3, DoD#5
- Behaviour: Given the pure summary helpers, When they run on these inputs, Then:
  - `chunkOf(1)` = 0, `chunkOf(500)` = 0, `chunkOf(501)` = 1.
  - `rowHand(sid, summaryRow(h))` deep-equals `h` for a cash, a sit-and-go and a forced-fold `trendHand`.
  - `parseTrendSummary` accepts a valid chunk, drops unknown row keys, and throws RangeError for each of:
    version 2, a non-array `hands`, a `handNumber` outside the chunk's range, descending hand numbers,
    `completedAt: 'x'`, negative `unhintedMajors`, `dealtIn: 11`, an unknown `lineUp`, a `style` missing a key,
    and `cash.bigBet: 0`.
  - `withRows` replaces a row for the same `handNumber` and keeps rows sorted.
- Verification: unit `tests/stats/trend-summary.test.ts::trend summary rows, chunks and validation`

### SPEC-09: Chart scales without spreading, at 150,000 points
- Verifies: AC#4, DoD#2, DoD#5
- Behaviour: Given 150,000 points, When the scale helpers run, Then:
  - Given 150,000 Major points with `majorPer100 = (i % 50) / 2` and target 30, When `majorScaleMax` runs,
    Then it returns 30. Without a target it returns 24.5.
  - Given 150,000 BB/100 points `(i % 50) / 2 − 12`, `bb100Scale` returns `{hi: 12.5, lo: -12}`.
  - For the §5 worked examples, and for 1,000 random small lists from a seeded generator, the results equal the
    old spread expressions.
  - Neither helper throws.
- Verification: unit `tests/stats/chart-scale.test.ts::scales are computed without spreading points`

### SPEC-10: 150,000 day points render both charts with no RangeError
- Verifies: AC#4, DoD#2, DoD#8
- Behaviour: Given a `StatisticsView` with 150,000 day-grouped Major points and 150,000 BB/100 points (the
  SPEC-09 values), When `StatisticsScreen` is rendered with `renderToString`, grouping `day`, Then:
  - it does not throw;
  - the markup has 150,000 `data-point` and 150,000 `data-bb100-point` circles;
  - both charts' `aria-label`s start with their titles;
  - the first Major dot's `cy` is `150 - (0 / 24.5) * 140` rounded to tenths (150).

  The current code throws `RangeError: Maximum call stack size exceeded` here.
- Verification: acceptance `tests/ui/statistics-scale.acceptance.test.tsx::150,000 day points draw both charts without a RangeError`

### SPEC-11: Timing and scale checks run only in the slow groups; checks pass
- Verifies: DoD#3, DoD#11
- Behaviour: Given the default environment, When the normal suites run, Then:
  - Given `TLH_SLOW_TESTS` unset, When `npm test` and `npm run e2e` run, Then the 100k Vitest file and both
    tests in `e2e/statistics-speed.spec.ts` are skipped.
  - `test:slow` lists `tests/storage/trend-summary-100k.acceptance.test.ts`. `e2e:slow` is unchanged (it
    already lists `e2e/statistics-speed.spec.ts`).
  - `npm run lint`, `npm run typecheck` and `npm test` pass, and CI is green on the branch.
- Verification: command `npm run lint && npm run typecheck && npm test && npx playwright test e2e/statistics-speed.spec.ts`

### SPEC-12: Existing Statistics flows unchanged in Chromium and WebKit, with axe clean
- Verifies: DoD#4, DoD#5, DoD#6, DoD#7, DoD#8, DoD#9, DoD#10, DoD#13
- Behaviour: Given the unchanged suites, When they run, Then:
  - Given the unchanged Statistics e2e suite (`e2e/statistics*.spec.ts`, `e2e/home-control.spec.ts`), When it
    runs in both projects, Then every test passes, including their axe checks (zero serious/critical).
    `home-control` still sees exactly the stores `hands, meta, reports, sessions, settings`.
  - The golden-spot suite passes 100%.
  - Coverage holds (≥ 90% statistics including `src/stats/trend-summary.ts`, ≥ 70% overall).
  - The import-boundary tests pass, because `src/stats/trend-summary.ts` imports no UI or browser-only code.
  - The SPEC-01 run asserts same-origin requests (DoD#9).
  - Not applicable: DoD#7 (no engine/bots/advice change), DoD#10 (no strategy content) and DoD#13 (no new
    screen or dialog; Statistics already works offline).
- Verification: command `npm test && npx playwright test e2e/statistics e2e/home-control.spec.ts`

### SPEC-13: Measured numbers and docs recorded
- Verifies: DoD#1, DoD#12
- Behaviour: Given the SPEC-01 run on the reference Mac, When the story is documented, Then:
  - the first-open time, the p95, the median, the Chromium version and the machine appear in the task notes
    and the published story doc;
  - `docs/stats/trends.md` describes the summary chunk format (key, version, fields, chunk size), the
    write-with-hand rule, the read/backfill path and the rule to bump `TREND_SUMMARY_VERSION` when `trendHand`
    changes;
  - the README gains a "Statistics open" bullet with `npm run e2e:slow`, the 2.0 s p95 target and the
    `STATS_OPEN_LIMIT_MS` override.
- Verification: manual `TLH_SLOW_TESTS=1 npx playwright test e2e/statistics-speed.spec.ts --project=chromium -g "100,000"` then compare the printed lines with the notes and docs

## 7. Edge cases
- Empty store: no keys and no chunks, so `{hands: [], sessionStarts, finishes}` as today
  (`tests/storage/trend-data.test.ts:42-46`, unchanged).
- Pre-existing hands (upgrade): backfilled on first open (SPEC-04, SPEC-06). That open costs about the old time
  plus the write (A-1 prints it).
- Invalid full record: skipped and re-read each open (A-5; `tests/storage/trend-data.test.ts:39-73` stays green).
- Invalid, outdated or orphan summary: SPEC-07.
- Duplicate add: the transaction aborts and no summary changes (SPEC-06).
- Concurrency: another tab adding hands during the backfill. The backfill merges via get-then-put in its own
  readwrite transaction (§5 step 5), and any lost row is rebuilt on the next read. Two tabs backfilling at once
  write the same rows.
- Backfill write failure: A-6.
- A chunk boundary (hands 500/501): SPEC-06 (hand 501 goes to chunk 1) and SPEC-08.
- Very many points (about 100,000 sessions or days): SPEC-09 and SPEC-10.
- A summary row exception in `add`: caught (D-3). It cannot occur with a valid `HandRecord`, so no SPEC.

## 8. Security considerations
- Trust boundary: summary chunks read from IndexedDB are untrusted. `parseTrendSummary` validates every field
  and drops unknown keys (SPEC-07, SPEC-08), and an invalid chunk falls back to validated full records.
- Authn/authz, secrets, injection: N/A (local-only data, nothing sent).
- Sensitive data in logs: nothing new is logged (A-6).
- New dependencies: none.
- Randomness: none in app code. The SPEC-09 test uses a fixed-seed generator.

## 9. Non-functional
Measured 2026-11-30 on this machine (Apple M4 Pro, Playwright Chromium), A-2 layout, 100,000 hands, 400
sessions:

| Measure | Today |
|---|---|
| Open Statistics, click → all parts rendered (12 opens) | p95 3,586 ms · median 3,303 ms · min 3,114 ms |
| `hands.getAll()` (full records, about 6.2 KB each, about 620 MB of JSON) | 2,981 ms |
| Cursor over the full records (no work per record) | 1,771 ms |
| `hands.getAllKeys()` | 81 ms |
| `parseHandRecord` × 100k / `trendHand` × 100k (Node) | 373 ms / 86 ms |
| `filteredStatisticsView` All: per 500 / session / day; 6-max cash (Node) | 22–30 / 26 / 42 / 8 ms |

| Candidate summary layout | `getAll` at 100k rows |
|---|---|
| One record per hand (TrendHand object, about 320 B) | 1,260–1,290 ms |
| One record per hand (flat array or Float64Array) | 1,208–1,238 ms |
| One record per session (row objects) | 76–77 ms |
| One record per session (row arrays) | 19–21 ms |

Conclusion: the target needs at least a 1.8× speed-up, and almost all of the cost is reading full records.
Per-hand summary records alone would come in at about 1.5 s (thin margin on a slower Apple-silicon Mac).
Per-session chunks are expected to give about 81 ms keys, about 80 ms chunks, about 50 ms decode and view, plus
render, so an estimated 0.3–0.5 s p95, about 4× under the target. Targets:
- p95 ≤ 2,000 ms over 200 opens (SPEC-01, reference machine, opt-in).
- `add` adds one `get` and one `put` of at most 500 rows (about 160 KB) per hand. This has no target here,
  and the existing rapid/realistic-pace opt-in checks (TASK-8.x) cover hand throughput.

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run dev`, then play hands, then Home → Statistics. For scale:
  `TLH_SLOW_TESTS=1 npx playwright test e2e/statistics-speed.spec.ts --project=chromium` and
  `npm run test:slow -- tests/storage/trend-summary-100k.acceptance.test.ts`
- New tests (path → SPEC ids):
  - `e2e/statistics-speed.spec.ts` (new test) → SPEC-01
  - `tests/support/statistics-speed.test.ts` → SPEC-02, SPEC-03
  - `tests/storage/trend-summary.acceptance.test.ts` → SPEC-04, SPEC-06, SPEC-07
  - `tests/storage/trend-summary-100k.acceptance.test.ts` → SPEC-05
  - `tests/stats/trend-summary.test.ts` → SPEC-08
  - `tests/stats/chart-scale.test.ts` → SPEC-09
  - `tests/ui/statistics-scale.acceptance.test.tsx` → SPEC-10
- Existing tests: none need editing. Checked and expected to pass unchanged:
  - `tests/storage/trend-data.test.ts`, `tests/storage/trend-data-3000.acceptance.test.ts` and
    `tests/storage/hand-store.test.ts` (unlocked);
  - locked `e2e/home-control.spec.ts` (TASK-2.14; store list unchanged);
  - locked `tests/storage/sit-and-go-results-3000.acceptance.test.ts` (TASK-11.9; raw-seeded, backfilled);
  - locked `e2e/end-session-hardening.spec.ts` (TASK-2.21/2.23; holds the `ended()` scope, which is unchanged);
  - `tests/storage/persistent-storage.test.ts` (meta count 0 with no Statistics read);
  - every `e2e/statistics*.spec.ts` (seeded with `add`, never replaced).

  So no unlock commands are needed.
- End-to-end scenario for the Judge:
  1. Run `npm run dev`, play 3 hands, open Statistics and note the totals.
  2. In DevTools → IndexedDB → `tlh-trainer/meta`, see `["trendSummary", <sessionId>, 0]` with 3 rows.
  3. Reload and open Statistics: same totals and charts.
  4. Run the SPEC-01 command and read the printed p95.

## 11. Open questions
None. Q-1 is resolved in `qa.md`: v1 summary chunks in the existing `meta` store, keyed
`['trendSummary', sessionId, chunk]` (D-1, D-2).

## 12. Clarifications log
See `doit/TASK-11.12/qa.md`.
