# Spec: TASK-11.9 — See my average sit-and-go finishing position per trend group

Status: READY (approved 2026-11-28, autopilot)
Task: TASK-11.9 · Parent/epic: TASK-11 · Requirements: REQ-048 (REQ-048.5, REQ-048.2) · Dream: limit-holdem-trainer

## 1. Summary
The Statistics screen gains a third card, "Sit-and-go results". It has one row per plotted trend group (the same
groups as the Major-error chart under the current grouping and filters). Each row shows the average finishing
position of the ended sit-and-gos whose last hand falls in that group, with one decimal, and how many there are.
Finishing positions come from the `finishingPosition` field on stored session records (TASK-10.12). The card is
absent when the filtered hands hold no sit-and-go hand, so the game-type filter Cash hides it.

## 2. Scope
- In scope:
  - `TrendData` carries `finishes: sessionId → finishingPosition`, read by `trendData()` from valid session records.
  - `statisticsView` computes the rows. `StatisticsScreen` renders them as a table.
  - Docs for the rule in `docs/stats/trends.md`.
  - Test fixtures for sit-and-go session records.
- Not doing:
  - No change to the stored hand, session or report formats, or to how or when `finishingPosition` is written
    (that is E05).
  - No chart or plot of finishing positions, and no starting-player-count column (A-5).
  - No change to the Major or BB/100 charts, their texts, the filters, the totals line or G-2.
  - No 100,000-hand performance work (TASK-11.12). The computation stays linear in hands.
  - No edit to any locked test. `tests/storage/trend-data.test.ts` (unit, not locked) gets one expectation updated
    for the new key.
- Scope budget: files=10, lines=650

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | An "ended sit-and-go" is a valid stored session record that has `finishingPosition`, with or without `endedAt`. A sit-and-go without one (paused or in progress) is not counted. | yes | `finishingPosition` is "absent until the sit-and-go ends for the user" and is valid with or without `endedAt` (`docs/storage/sessions.md:44,117-118`). | Also require `endedAt`. |
| A-2 | A sit-and-go's "last hand" is its last hand among the hands in the current filter, in `orderHands` order (= its highest stored hand number). If none of its hands pass the filter, it is not shown. A finish whose session has no stored hand is never shown. | yes | Sessions are contiguous in `orderHands` (`src/stats/trends.ts:241-249`), so "last hand of a run" is well defined. This matches how filters already drop hands. | Use `handsPlayed` from the session record. |
| A-3 | Under per-500 grouping only complete 500-hand groups exist (REQ-048.11). A sit-and-go whose last hand is in the trailing remainder is not shown yet. With 1–499 hands in the filter the card is absent. | yes | The rows mirror the plotted groups. | A partial "Hands 1,001–1,234" row. |
| A-4 | The average is `bbPer100(sum, 100, count)`: the exact mean rounded half away from zero to tenths, shown with `toFixed(1)`. Example: (2+4+2)/3 → `2.7`. | yes | Reuses the existing exact rounding (`src/table/session-report.ts:150-154`) with no float drift. | `Math.round(mean*10)/10`. |
| A-5 | Rows show the group label, the average and the count only. There is no "of N players" column, because a group can mix table sizes. | yes | AC#2's "3rd of 6" is the fixture, and the expected output is "3.0 and 1". | An extra average-players column. |
| A-6 | The card appears iff the filtered hands include at least one sit-and-go hand (a `TrendHand` without `cash`) and the Major chart is `points`. Under the Cash filter there are none, so it is absent (AC#3). Under All with only cash play it is absent too. | yes | One rule covers Cash, All and Sit-and-go. It also keeps `filteredStatisticsView ≡ statisticsView(filterTrendData(…))` (`tests/stats/trends.test.ts:777`). | Key the card on `filter.gameType` only. |

## 3. Current system
- Toolchain:
  - TypeScript strict + React 19 + Vite.
  - Vitest tests live in `tests/**`. Playwright runs Chromium + WebKit (`playwright.config.ts:13-16`) in `e2e/**`,
    with axe from `e2e/support/axe`.
  - Coverage is ≥ 90% on `src/stats/**` and ≥ 70% overall.
  - Opt-in slow tests are listed in `package.json` `test:slow` (TLH_SLOW_TESTS=1).
- `src/stats/trends.ts`:
  - `TrendData { hands, sessionStarts }` (`:67-71`).
  - `StatisticsView` (`:105-113`).
  - `orderHands` (`:241-249`), `majorErrorPoints` (`:252-266`) and `groupHands` (`:338-369`).
  - `statisticsView` (`:415-453`) and `filteredStatisticsView` (`:458-464`).
  - `groupText` is private (`:489-492`) and `countText` is exported (`:475`).
  - `filterTrendData` returns `sessionStarts` unchanged (`:198-226`).
- `src/storage/hand-store.ts:226-250`:
  - `trendData()` parses every session through `parseSessionRecord` and keeps `startedAt`.
  - `parseSessionRecord` accepts `finishingPosition` only on sit-and-go records, whole in `1..config.players`
    (`src/table/session-record.ts:232-237`).
- `src/ui/stats/StatisticsScreen.tsx:242-273`: two `section.panel.stats-chart` cards. The BB/100 card is last.
- `src/ui/App.tsx:206-216,499,505`: every view comes from `filteredStatisticsView`, so App needs no change.
- Existing code to reuse:
  - `src/table/session-report.ts:150` `bbPer100` → exact tenths rounding (A-4).
  - `src/stats/trends.ts` `orderHands`, `groupHands`, `GROUP_SIZE`, `groupText`, `countText` → the groups and
    labels.
  - `tests/support/stat-records.ts`:
    - `cloneRecords`, `sitAndGoPool`, `cashPool`, `shuffled` → fixtures.
    - `storedSession` builds a *cash* config (`:63-76`), so sit-and-go session records need a new helper.
  - `tests/support/time-zone.ts` `pinTimeZone` and `e2e/support/hand-records.ts` `seedStoredSessions` /
    `seedStoredRecords` → seeding.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | `TrendData.finishes?: ReadonlyMap<string, number>`. It is optional, and absent means none. `trendData()` always sets it. | Required field | Dozens of existing tests build `TrendData` literals without it. | no | n/a |
| D-2 | `StatisticsView.sitAndGo?: readonly SitAndGoRow[]`. The key is present only when the card shows (A-6), so the empty view still deep-equals `tests/stats/trends.test.ts:140`. | `null` when hidden | `toEqual` ignores an absent key but not `null`. | no | n/a |
| D-3 | A third card after "Big bets won per 100 hands", heading `Sit-and-go results`. A table with column headers `Group`, `Average finish` and `Sit-and-gos`, one row per plotted group: the group label (`Hands 501–1,000` / `Session 2, 12 Nov 2026` / `12 Nov 2026`, same as the point labels), the average with one decimal (`2.7`), and the whole count (`3`). A group with no ended sit-and-go shows `—` and `0`. Note below the table: `Lower is better. 1.0 means you won every sit-and-go.` | (b) list only groups with at least one ended sit-and-go; (c) values in the Major-chart point titles | User-visible text; a table mirrors the plotted groups and stays readable for screen readers | yes | Q-1 (autopilot, recommended) |

## 5. Design

### Files to create / modify
- `src/stats/trends.ts` — `finishes`, `SitAndGoRow`, rows in `statisticsView`, `SNG_TITLE` and column texts,
  exported `groupLabel`.
- `src/storage/hand-store.ts` — `trendData()` fills `finishes`.
- `src/ui/stats/StatisticsScreen.tsx` — the third card.
- `src/ui/styles.css` — table styling inside `.stats-chart` (small).
- `docs/stats/trends.md` — "Sit-and-go results (TASK-11.9)" section.
- `tests/support/stat-records.ts` — `cloneSitAndGo(pool, session, finishingPosition?, players = 6)` returns
  `{ records, session }`. The session record is built with `sessionRecord(seatSession({ gameType: 'sit-and-go',
  players }), …)`, plus `handsPlayed`, `endedAt` when ended, and `finishingPosition` when given.
- `tests/stats/sit-and-go-results.acceptance.test.tsx` — new (SPEC-01..05).
- `tests/storage/sit-and-go-results-3000.acceptance.test.ts` — new (SPEC-06). Runs in the normal suite, not
  `test:slow`.
- `tests/storage/trend-data.test.ts` — update `:41` to `finishes: new Map()`, and add the finishes case (SPEC-07).
- `e2e/statistics-sit-and-go.spec.ts` — new (SPEC-08).

### Components, interfaces and data
```ts
export interface TrendData {
  readonly hands: readonly TrendHand[];
  readonly sessionStarts: ReadonlyMap<string, string>;
  /** sessionId → finishingPosition for every valid stored session record that has one (TASK-11.9 A-1). */
  readonly finishes?: ReadonlyMap<string, number>;
}
export interface SitAndGoRow {
  /** Same as the matching Major point's firstHand/lastHand/group. */
  readonly firstHand: number;
  readonly lastHand: number;
  readonly group?: TrendGroup;
  /** Ended sit-and-gos whose last filtered hand is in this group. */
  readonly count: number;
  /** bbPer100(Σ positions, 100, count); null when count is 0. */
  readonly average: number | null;
}
// StatisticsView gains: readonly sitAndGo?: readonly SitAndGoRow[];
export function groupLabel(p: { firstHand: number; lastHand: number; group?: TrendGroup }): string;
//  'Hands 501–1,000' | 'Session 2, 12 Nov 2026' | '12 Nov 2026'
```
- `filterTrendData` passes `finishes` through unchanged, as it does `sessionStarts`.
- Invariant: when present, `sitAndGo.length === chart.points.length`, row i has the same
  `firstHand`/`lastHand`/`group` as point i, and Σ count ≤ `finishes.size`.

### Rules and algorithms
1. `ordered = orderHands(data)`. Hand `ordered[i]` is a *last hand* iff `ordered[i+1]?.sessionId !==
   ordered[i].sessionId`.
2. Groups: under `hands`, the complete 500-slices (same as `majorErrorPoints`). Under `session`/`day`,
   `groupHands(ordered, …)` (the same objects, so the "last hand" test works with a `Set<TrendHand>` or an index).
3. Per group: positions = `finishes.get(h.sessionId)` for each last hand `h` in the group, where defined.
   `count = positions.length` and `average = count ? bbPer100(Σ, 100, count) : null`.
4. Show (A-6): `sitAndGo` is set iff `chart.kind === 'points'` and `data.hands.some(h => h.cash === undefined)`.
- Worked example (AC#1):
  - 1,200 hands. Sit-and-gos A, B and C have their last hands at positions 620, 840 and 1,000, and finished 2, 4
    and 2.
  - D's last hand is at 1,150 (remainder), and it finished 1.
  - Rows: `Hands 1–500` gives count 0 and average null. `Hands 501–1,000` gives count 3 and average
    `bbPer100(8,100,3)` = 2.7. D is not shown (A-3).

### Error handling and configuration
- An invalid session record is skipped as today. Its finish is absent, and `trendData()` never throws for it.
- There is no configuration.

## 6. Behaviour specification

### SPEC-01: Per-500 group averages its ended sit-and-gos
- Verifies: AC#1, DoD#1
- Behaviour: Given 1,200 stored hands:
  - 500 cash hands first.
  - Then sit-and-go sessions (`cloneSitAndGo(sitAndGoPool(3))`) with finishes 2, 4 and 2, whose last hands are at
    positions 620, 840 and 1,000.
  - Then a sit-and-go finishing 1, whose last hand is at 1,150.

  The input is `shuffled` and the pin is `pinTimeZone('Pacific/Kiritimati')`. When `statisticsView(data)` is
  computed and rendered, Then:
  - `view.sitAndGo` equals
    `[{firstHand:1,lastHand:500,count:0,average:null},{firstHand:501,lastHand:1000,count:3,average:2.7}]`.
  - The markup's Sit-and-go card has a row `Hands 501–1,000 | 2.7 | 3` and a row `Hands 1–500 | — | 0` (texts per
    D-3).
- Verification: acceptance `tests/stats/sit-and-go-results.acceptance.test.tsx::AC#1 per-500 group shows 2.7 over 3 sit-and-gos`

### SPEC-02: Per-session group shows 3.0 and 1
- Verifies: AC#2, DoD#1
- Behaviour: Given a 6-player sit-and-go session (40 hands) that finished 3rd of 6, after a 30-hand cash session,
  When the grouping is `session`, Then:
  - `view.sitAndGo` is `[{…Session 1, count 0, average null}, {…Session 2, count 1, average 3}]`, aligned with
    `view.chart.points`.
  - The rendered row reads `Session 2, <day> | 3.0 | 1`.
- Verification: acceptance `tests/stats/sit-and-go-results.acceptance.test.tsx::AC#2 per-session group shows 3.0 over 1 sit-and-go`

### SPEC-03: Cash filter shows no sit-and-go results
- Verifies: AC#3, DoD#1
- Behaviour: Given SPEC-01's data, When `filteredStatisticsView(data, {tableSize:'all', gameType:'cash'}, g)` is
  computed for each grouping `g`, Then:
  - `'sitAndGo' in view` is false.
  - The markup contains no Sit-and-go card heading and none of the texts `Average finish` or `Sit-and-gos`.
  - With `gameType:'sit-and-go'` the card is present.
- Verification: acceptance `tests/stats/sit-and-go-results.acceptance.test.tsx::AC#3 Cash filter shows no sit-and-go results`

### SPEC-04: Day grouping and edge rules
- Verifies: AC#4, DoD#1
- Behaviour: Given hand-built `TrendData`, When views are computed, Then:
  - (a) Day grouping places a sit-and-go spanning local midnight in the day of its last hand.
  - (b) A paused sit-and-go (no finish) counts 0.
  - (c) A finish whose session has no hands is never counted.
  - (d) Under Table size `heads-up`, a 6-max sit-and-go's finish is not counted.
  - (e) 1–499 hands under `hands` grouping, and 0 hands under any grouping, give no `sitAndGo` key.
  - (f) Only cash hands give no `sitAndGo` key.
  - (g) The row invariant in §5 holds.
- Verification: acceptance `tests/stats/sit-and-go-results.acceptance.test.tsx::sit-and-go rows follow the day grouping, filters and edge rules`

### SPEC-05: Labels and rounding helpers
- Verifies: AC#1, AC#2
- Behaviour: Given the helpers, Then:
  - `groupLabel` gives `Hands 501–1,000`, `Session 2, 12 Nov 2026` and `12 Nov 2026`.
  - Averages: positions [1,2] → 1.5, [1,1,2] → 1.3, [2,2,3] → 2.3, and [1,2,2,2,2,2,2,2] → 1.9 (1.875 rounds
    half away from zero).
- Verification: acceptance `tests/stats/sit-and-go-results.acceptance.test.tsx::group labels and average rounding`

### SPEC-06: 3,000 hands with 12 ended sit-and-gos recompute from stored session records
- Verifies: AC#4, DoD#1
- Behaviour: Given a fake-indexeddb store (`openHandStore(new IDBFactory(), name)`) seeded with 3,000 hands:
  - Cash sessions and 13 sit-and-go sessions.
  - 12 of the sit-and-gos are ended, with `finishingPosition` values covering 1..6, at 2-, 6- and 9-player sizes.
  - 1 sit-and-go is paused with no finish.
  - At least one sit-and-go's last hand is in the trailing remainder, and at least one spans local midnight.

  When `store.trendData()` is read and each of the groupings `hands`, `session` and `day` is viewed under the
  filters All and Sit-and-go, Then:
  - Every row's `count` and `average` equals the value recomputed in the test. The recompute reads the sessions
    store's raw values (`getAll`, finishes keyed by sessionId) and the hands' last-hand positions from the stored
    records, independently of `trends.ts` grouping code.
  - Σ count over the `session` rows is 12.
  - The test runs in the normal suite (not `test:slow`) and takes < 5 s locally.
- Verification: acceptance `tests/storage/sit-and-go-results-3000.acceptance.test.ts::AC#4 3,000 hands with 12 ended sit-and-gos match the stored session records`

### SPEC-07: trendData reads finishes and skips invalid records
- Verifies: AC#4
- Behaviour: Given a store holding:
  - a valid ended sit-and-go record with `finishingPosition: 4`.
  - a sit-and-go record without one.
  - a cash record.
  - a tampered sit-and-go record (`finishingPosition: 0`).

  When `trendData()` runs, Then `finishes` is exactly `Map{[sng id, 4]}`, and the empty store gives
  `{hands: [], sessionStarts: new Map(), finishes: new Map()}`.
- Verification: unit `tests/storage/trend-data.test.ts::trendData reads each sit-and-go finishing position`

### SPEC-08: Screen flow in the browser
- Verifies: AC#1, AC#2, AC#3, DoD#7, DoD#8
- Behaviour: Given seeded sessions and records (`seedStoredSessions`/`seedStoredRecords`, reload,
  `timezoneId: 'America/New_York'`):
  - 500 cash hands.
  - Then 3 six-player sit-and-gos ending 2nd, 4th and 2nd, whose last hands fall in hands 501–1,000.

  When Statistics opens from Home, Then:
  - The region named by the card heading shows a row `Hands 501–1,000` with `2.7` and `3`, and a row `Hands 1–500`
    with `—` and `0`.
  - Under Group by `Session`, a sit-and-go row shows `2.0` or `4.0` and `1`.
  - Under Game type `Cash`, the region does not exist.
  - axe reports no serious or critical violations at each step.
  - Every request's origin is the app's own origin.
- Verification: acceptance `e2e/statistics-sit-and-go.spec.ts::Statistics shows sit-and-go results per trend group`

### SPEC-09: Checks, coverage, boundaries, CI
- Verifies: DoD#2, DoD#3, DoD#4, DoD#5, DoD#10
- Behaviour: Given the finished change, When the checks run, Then:
  - `npm run lint`, `npm run typecheck` and `npm test` pass. That includes the golden-spot suite and the headless
    import boundary on `src/stats/**`.
  - Coverage holds: ≥ 90% `src/stats/**`, ≥ 70% overall.
  - CI is green on `doit/TASK-11.9`.
- Verification: command `npm run lint && npm run typecheck && npm test`

### SPEC-10: Documentation
- Verifies: DoD#11
- Behaviour: `docs/stats/trends.md` has a "Sit-and-go results (TASK-11.9)" section covering:
  - the A-1..A-6 rules.
  - the rounding.
  - the texts.
  - the hide rule.

  The story doc is published to Backlog.
- Verification: manual `docs/stats/trends.md` section and the TASK-11.9 entry in `backlog doc list --plain`

### SPEC-11: Not-applicable DoD items
- Verifies: DoD#6, DoD#9, DoD#12
- Behaviour: These DoD items do not apply:
  - There is no engine, bots or advice change, so no playtest is needed.
  - There is no strategy content.
  - No service worker exists yet (none is registered in `src/`), so offline does not apply.
- Verification: manual review of the diff (no `src/engine|bots|advice` change)

## 7. Edge cases
- Empty: 0 hands, or 1–499 under per-500 → no card (SPEC-04e).
- Only cash → no card (SPEC-04f). Cash filter → no card (SPEC-03).
- Sit-and-go in the per-500 remainder → not shown yet (A-3, SPEC-01).
- Paused sit-and-go → count 0 (SPEC-04b). Finish without hands → ignored (SPEC-04c).
- Filter drops a sit-and-go's hands → not counted (SPEC-04d).
- Tampered `finishingPosition` → the record is skipped by `parseSessionRecord` (SPEC-07).
- Midnight span under Day → day of last hand (SPEC-04a).
- Concurrency, permissions: N/A (a single read-only transaction, as today).

## 8. Security considerations
- The trust boundary is IndexedDB values, which are already validated by `parseSessionRecord` (whole number,
  1..players, sit-and-go only).
- The texts are rendered as React text (no HTML injection).
- No new dependency, network call or randomness.

## 9. Non-functional
- Computation stays O(hands) on top of the existing sort.
- The new Vitest files add < 5 s to `npm test`. SPEC-06 is a correctness check that runs in seconds, so it stays in
  the normal suite.

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run dev` → Home → Statistics with stored sit-and-go sessions → read the Sit-and-go card →
  Group by Session / Day → Game type Cash (card gone)
- New tests:
  - `tests/stats/sit-and-go-results.acceptance.test.tsx` → SPEC-01..05
  - `tests/storage/sit-and-go-results-3000.acceptance.test.ts` → SPEC-06
  - `tests/storage/trend-data.test.ts` → SPEC-07
  - `e2e/statistics-sit-and-go.spec.ts` → SPEC-08 (`npm run e2e -- e2e/statistics-sit-and-go.spec.ts`)
- Judge scenario: SPEC-08's flow in the browser.

## 11. Open questions
- None. Q-1 is resolved in D-3.

## 12. Clarifications log
See `doit/TASK-11.9/qa.md`.
