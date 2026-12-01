# Spec: TASK-11.8 — See my style stats over my last 1,000 hands against healthy ranges

Status: READY (approved 2026-11-30)
Task: TASK-11.8 · Parent/epic: TASK-11 · Requirements: REQ-049 (049.1, 049.2) · Dream: limit-holdem-trainer

## 1. Summary
The Statistics screen gains the section "Style stats in healthy range (goal: 4 of 5)". When the table size filter is
a single reference size, the section shows one block. The block has five tiles (VPIP, PFR, Aggression, WTSD, W$SD).
Each tile shows the stat over the most recent 1,000 hands in the current filter (all of them when there are fewer),
the authored healthy range for that size, and the label. The block ends with `<k> of 5 in range (goal: 4)`. Values,
ranges and labels reuse the Session Report's style code (TASK-10.3). The per-hand counts come from the TASK-7.12
functions, carried on each trend hand. The App wiring stays as it is.

## 2. Scope
- In scope:
  - `src/stats/healthy-ranges.ts`: move the row building out of `styleSection` into an exported `styleRows`, and add
    `inRangeCount`. `styleSection` keeps its exact output.
  - `src/stats/style-summary.ts` (new): the `StyleSummary` type, `styleBlock`, `styleSummary`, and the section texts.
  - `src/stats/trends.ts`:
    - `TrendHand` gains an optional `style: StyleCounts`, and `trendHand` fills it from the hand record.
    - `StatisticsView` gains an optional `style: StyleSummary`, set by `filteredStatisticsView`.
  - `src/ui/stats/StatisticsScreen.tsx`: the style section. `src/ui/styles.css`: its tile styles.
  - `dreams/limit-holdem-trainer/storyboards/Stats.dc.html`: the tiles gain the range line and the count line, so the
    storyboard matches the screen.
  - `docs/stats/trends.md`: a "Style stats (TASK-11.8)" section.
  - Tests:
    - new `tests/stats/style-summary.acceptance.test.tsx`
    - unit cases in `tests/stats/trends.test.ts`, plus an edit at `:777` (see §3)
    - new `e2e/statistics-style.spec.ts`
- Not doing:
  - No per-reference-size blocks under table size All. That is TASK-11.10 (E11-S10). For what All shows in this
    story, see Q-1.
  - No G-2 "met / not met" statement (REQ-049.4). That is TASK-11.11.
  - No change to the stored hand or session record format, no migration, no new IndexedDB read. The counts are
    derived from the records that `trendData` already reads (`src/storage/hand-store.ts:241-251`).
  - No change to `src/ui/App.tsx`. It already builds every view through `filteredStatisticsView`
    (`App.tsx:252,541,547`).
  - No change to the healthy-range data file, the label rules or the Session Report's look and text.
  - No speed work for 100,000 hands. That is TASK-11.12.
  - No edit to any locked test (see §3).
- Scope budget: files=11, lines=900

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | "Most recent 1,000 hands" means the last `min(1000, n)` hands of the filtered hands in `orderHands` order: session start, then sessionId, then hand number. | yes | This is the order every trend and the G-2 "first 1,000" already use (`src/stats/trends.ts:263-272,429-434`). A hand's session never overlaps another in play. | Sort by `completedAt`. |
| A-2 | Hands from 3-, 4-, 5- and 7-player sessions count in the 6-max block with the 6-max ranges. Hands from 8- and 9-player sessions count in the full-ring block. There is no "approximate" marker on Statistics. | yes | The table size filter already maps sessions through `referenceSizeOf` (`trends.ts:231-235`; `src/advice/preflop.ts:60-66`). The block is per reference size, not per session size. | Add "(approximate)" when any hand comes from such a session. |
| A-3 | `TrendHand.style` is present iff the source carries `userSeat`, `seats`, `actions`, `board` and `result`, which every `HandRecord` does (`src/table/hand-record.ts:92-106`). A hand in the window without `style` (synthetic test input only) adds zero counts but still takes a place in the window. | yes | Same pattern as `dealtIn` and `lineUp` (`trends.ts:160-161`). The unlocked `tests/stats/trends.test.ts:104-115` pins `trendHand` of a minimal source with `toEqual`, so that source must not gain a key. | Make `style` required. That needs every synthetic source in tests to carry the hand fields. |
| A-4 | `StatisticsView.style` is optional. `filteredStatisticsView` always sets it, and `statisticsView` leaves it out. The screen draws the section iff `view.style` is present. | yes | The App's only path is `filteredStatisticsView` (`App.tsx:252,541,547`). Locked tests call `statisticsView` directly and compare chart fields only. `StatisticsView` literals in `tests/stats/trends.test.ts:249,287,698` stay valid. | Add a table-size parameter to `statisticsView`. |
| A-5 | Values, ranges and labels follow the Session Report exactly: tenths rounded half up (`statTenths`), shown as `25.0%`; range `20–28%`; labels `in range`, `too high`, `too low`; and `not enough data` beside a `—`. | yes | The task says "healthy ranges and labels as in the report (E10-S04)". The report code is `src/stats/healthy-ranges.ts:96-111,146-169`. AC#2's "equals low" is exact only on the rounded value. | Whole percents as in the storyboard (`31%`). That would let a label disagree with the shown value. |
| A-6 | The section ignores the Group by select. Only the three filters change it. | yes | REQ-049 speaks of "the current filter". Grouping is about chart points. | — |
| A-7 | The section is not drawn while the view is loading (`view` undefined) or after a failed read (`view` null). | yes | Both states already show only the chart cards with their own message or busy state (`StatisticsScreen.tsx:259-269`). | Show the section with `aria-busy`. |

## 3. Current system
- Toolchain: TypeScript strict, React 19, Vite. Vitest runs `tests/**` with coverage (`npm test`). Playwright runs
  `e2e/**` in Chromium and WebKit, with axe from `e2e/support/axe`. Coverage must be ≥ 90% on `src/stats/**` and
  ≥ 70% overall. Speed checks go only in `test:slow` / `e2e:slow` (`package.json` scripts).
- Style stats (TASK-7.12), in `src/stats/style-stats.ts`:
  - `handStyleCounts(hand, seat)` gives one hand's counts (`:46-73`). `addStyleCounts` (`:75-86`),
    `EMPTY_STYLE_COUNTS` (`:35-44`) and `NO_STAT = '—'` (`:120`).
  - `StatHand` needs `seats[].seat`, `actions`, `board` and `result` (`:5-13`). `HandRecord` satisfies it
    (`hand-record.ts:74`).
  - The Session Report sums `handStyleCounts(hand, hand.userSeat)` over the session's records
    (`src/table/session-report.ts:195-197`). This story does the same per stored hand.
- Healthy ranges (TASK-10.3), in `src/stats/healthy-ranges.ts`:
  - `HEALTHY_RANGES` is validated at import (`:94`), with whole-percent inclusive limits.
  - `statTenths` (`:96-100`) and `rangeLabel` (`:104-111`, `'not enough data'` for null).
  - `STYLE_STAT_KEYS` and `STYLE_STAT_NAMES` (`:6-21`) give VPIP, PFR, Aggression, WTSD, W$SD.
  - `styleSection(players, counts, ranges)` (`:146-169`) builds `StyleRow`s: `value` `25.0%`/`—`, `range` `20–28%`,
    `label`. Its title is report-specific.
  - 6-max ranges: VPIP 20–28, PFR 14–22, Aggression 50–66, WTSD 30–42, W$SD 47–57
    (`src/stats/healthy-ranges.json:32-58`).
  - The report renders the rows in `src/ui/report/ReportScreen.tsx:15-40`: a `LABEL_KEYS` map to `data-label`
    values `in-range`/`too-high`/`too-low`/`no-data`, with colours at `src/ui/styles.css:278-290`.
- Trends, in `src/stats/trends.ts`:
  - `TrendHand` (`:20-32`) and `TrendSource` (`:41-67`). `trendHand` (`:149-166`) adds optional keys only when the
    source has them.
  - `filterTrendData` (`:220-246`) applies the table size, game type and line-up. It returns `data` itself for
    All/All/All.
  - `orderHands` (`:264-272`) gives the order. `statisticsView` (`:464-518`) and `filteredStatisticsView`
    (`:522-528`).
  - `TABLE_SIZE_OPTIONS` labels: `Heads-up`, `6-max`, `Full ring` (`:183-188`). `countText` (`:539-541`).
- Screen: `src/ui/stats/StatisticsScreen.tsx`. Its sections, in order: Major-error card (`:257-275`), BB/100 card
  (`:276-288`), and the Sit-and-go card when present (`:289-313`). Each is a
  `<section className="panel stats-chart" aria-labelledby=…>`.
- Storyboard: `dreams/limit-holdem-trainer/storyboards/Stats.dc.html:56-67`. The section is last, with the heading
  "Style stats in healthy range (goal: 4 of 5)" and a 5-column tile grid (name, value, label). It has no range
  line and no count line.
- Fixtures:
  - `tests/support/stat-records.ts`:
    - `statRecords` clones `REVIEW_FOUR`, a 6-seat hand in which the user raises, bets the flop, checks the turn
      and calls the river (`tests/support/table-scenarios.ts:649-652`).
    - `forcedFoldRecord` is a real 6-seat hand in which the user calls preflop, then leaves and folds (`:126-137`).
    - `cashPool(stake, hands, players, preset?)` (`:144-156`), `sitAndGoPool` (`:158-161`) and `cloneRecords`
      (`:163-175`).
    - `shuffled` is a fixed shuffle (`:177-188`).
    - The module has no test-runner imports, so e2e can use it.
  - e2e seeding: `seedStoredSessions` and `seedStoredRecords` (`e2e/support/hand-records.ts:45,84`), as in
    `e2e/statistics-lineup.spec.ts:46-50`.
  - The wide-font stand-in (`FONTS` with Verdana/DejaVu Sans) is in `e2e/review-labels.spec.ts:11-15`.
- Existing code to reuse (path → what to reuse instead of writing new):
  - `src/stats/style-stats.ts` → `handStyleCounts`, `addStyleCounts`, `EMPTY_STYLE_COUNTS`, `NO_STAT`. Do not
    write new counting.
  - `src/stats/healthy-ranges.ts` → `HEALTHY_RANGES`, `statTenths`, `rangeLabel`, `STYLE_STAT_KEYS`/`NAMES`,
    `StyleRow`, and the row code moved into `styleRows`.
  - `src/stats/trends.ts` → `filterTrendData`, `orderHands`, `countText`, `TABLE_SIZE_OPTIONS` labels.
  - `src/ui/report/ReportScreen.tsx` `LABEL_KEYS` → copy the same `data-label` mapping. It is not exported; export
    it from `healthy-ranges.ts` as `RANGE_LABEL_KEYS` and use it in both places.
  - `tests/support/stat-records.ts` fixtures, and the e2e seeding helpers.
- Locked tests that pin Statistics-screen text, sections or view shape. I grepped them across every `locked_tests`
  entry of `doit/TASK-11.1..11.7, 11.9, 11.13..11.15, 10.3/state.json`. **None needs to change.** These are the
  constraints the design must meet:
  - TASK-11.2 (`tests/stats/bb100.acceptance.test.tsx:69-70,265`) and TASK-11.14
    (`tests/stats/bb100-tampered.acceptance.test.tsx:53-54`):
    - `bbCard` is the markup from the BB/100 title to the end of the screen.
    - `expect(bbCard(html)).not.toContain('<svg')`.
    - So the style section must contain no `<svg>` and no `circle[data-bb100-point]`.
  - TASK-11.9 (`tests/stats/sit-and-go-results.acceptance.test.tsx:92-97`): `rows` reads every
    `<tr><th scope="row">…` from the Sit-and-go title to the end. So the style section must not use table rows.
  - TASK-11.1 (`e2e/statistics.spec.ts:41,56`) and TASK-2.15 (`e2e/play-money.spec.ts:109`) use a page-wide
    `.stats-message` with a count of 0 or 1. So the section must not use the classes `stats-message`,
    `stats-bb100-message`, `stats-goal` or `stats-totals`.
  - TASK-11.1 `tests/ui/statistics.acceptance.test.tsx:30,32` takes the first `<p class="stats-message|stats-totals">`.
    TASK-11.3, 11.4 and 11.7 tests use the same regexes and `majorCard` slices (from 0 to the BB/100 title). Both
    hold wherever the section is placed, as long as it does not reuse those classes.
  - TASK-12.10 `e2e/back-focus.spec.ts:18` waits for `.stats-chart[aria-busy="true"]` to have count 0. The section
    never sets `aria-busy` (A-7).
  - TASK-10.3 `tests/stats/healthy-ranges.acceptance.test.ts` and `tests/ui/report-style.acceptance.test.tsx` pin
    `styleSection` and the report markup. The `styleRows` refactor keeps them byte-identical.
  - TASK-11.9 `tests/storage/sit-and-go-results-3000.acceptance.test.ts:151-169` and
    `tests/stats/sit-and-go-results.acceptance.test.tsx:179-265` call `filteredStatisticsView` and read only
    `.sitAndGo` and `.chart`.
- Unlocked tests that need an edit:
  - `tests/stats/trends.test.ts:777`: `expect(view).toEqual(statisticsView(filterTrendData(data, filter), data,
    grouping))`. With `style` added, compare `view` without `style` (`const { style, ...rest } = view`). Also
    assert that `style` is present.
  - `tests/stats/trends.test.ts:104-115` (minimal `trendHand` `toEqual`) stays as it is (A-3).
- Unlock commands: none needed. No locked file changes.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | Each `TrendHand` carries its own `StyleCounts` (`handStyleCounts(record, record.userSeat)`), computed once at read time in `trendHand`. The block sums them over the window with `addStyleCounts`. | Keep the full records in memory and count on each filter change. Add a second IndexedDB read. | Filter changes stay a pure recompute over data in memory, like the charts. No storage or format change. 8 numbers per hand. | no | n/a |
| D-2 | The row code moves into `styleRows(reference, counts, ranges)` in `healthy-ranges.ts`. `styleSection` and the new block both call it. | Call `styleSection` with a stand-in player count (2/6/10) and drop its title. | One code path for values, ranges and labels. That is the task note "Reuse the E10-S04 range data and label function". | no | n/a |
| D-3 | Under table size All (until TASK-11.10), the section shows its heading and the note "Choose a table size to see your style stats against its healthy ranges." (`STYLE_CHOOSE_SIZE`), with no tiles and no count line. | Hide the section under All. Show the one block when every filtered hand has one reference size. | It keeps to this story's scope; TASK-11.10 replaces the note with per-size blocks. | yes | user (Q-1) |
| D-4 | Five tiles in one row (storyboard grid). Each shows the name (VPIP, PFR, Aggression, WTSD, W$SD), the value as in the report (`25.0%`), `healthy 20–28%`, and the label in the report's colours, with `not enough data` beside `—`. The count line goes below the tiles. The caption above the tiles is an h3: `6-max · last 1,000 hands` (`· last 400 hands`, `· last 1 hand`, `· no hands`), using the size names Heads-up / 6-max / Full ring. | Storyboard whole percents and long names with no range line. The report's one-line rows. Size name only, or no caption. | It matches the storyboard and the report's format; AC#1 needs the range shown. | yes | user (Q-2, Q-3) |
| D-5 | The section sits last on the screen, after the BB/100 card and the Sit-and-go card. | Between the BB/100 and Sit-and-go cards. First, above the charts. | This is the storyboard's order, and the locked tests pass with it (§3). | yes | user (Q-4) |

## 5. Design

### Files to create / modify
- `src/stats/healthy-ranges.ts` — `styleRows`, `inRangeCount`, `RANGE_LABEL_KEYS`; `styleSection` uses `styleRows`.
- `src/stats/style-summary.ts` — new: `StyleBlock`, `StyleSummary`, `styleBlock`, `styleSummary`, `STYLE_TITLE`, `styleCountText`, `styleBasisText`, `STYLE_CHOOSE_SIZE`.
- `src/stats/trends.ts` — `TrendHand.style`, the optional hand fields on `TrendSourceBase`, `trendHand`, `StatisticsView.style`, `filteredStatisticsView`.
- `src/ui/stats/StatisticsScreen.tsx` — the `StyleStats` section.
- `src/ui/report/ReportScreen.tsx` — use the exported `RANGE_LABEL_KEYS` instead of the local copy (no markup change).
- `src/ui/styles.css` — `.stats-style*` rules.
- `dreams/limit-holdem-trainer/storyboards/Stats.dc.html` — the range line on each tile and the count line.
- `docs/stats/trends.md` — "Style stats (TASK-11.8)" section and Tests list.
- `tests/stats/style-summary.acceptance.test.tsx` — new: AC#1–AC#7 at the module and `renderToString` level.
- `tests/stats/trends.test.ts` — unit cases (SPEC-08), and the `:777` edit.
- `e2e/statistics-style.spec.ts` — new: App-wired flow, axe, network origin, and layout at 1280×720 with default and wide fonts.

### Components, interfaces and data
`src/stats/healthy-ranges.ts` (added; `styleSection` keeps its signature and output):
```ts
/** The five rows in STYLE_STAT_KEYS order for `reference`'s ranges. */
export function styleRows(reference: ReferenceSize, counts: StyleCounts,
  ranges: HealthyRanges = HEALTHY_RANGES): readonly StyleRow[];
/** Rows labelled 'in range' (0–5). */
export function inRangeCount(rows: readonly StyleRow[]): number;
export const RANGE_LABEL_KEYS: Readonly<Record<RangeLabel, string>>; // as ReportScreen's LABEL_KEYS
```

`src/stats/style-summary.ts` (new; imports `TrendHand` as a type only, so there is no runtime import cycle):
```ts
export const STYLE_WINDOW = 1000;
export const STYLE_TITLE = 'Style stats in healthy range (goal: 4 of 5)';
export const STYLE_GOAL = 4;
export interface StyleBlock {
  readonly reference: ReferenceSize;
  /** Hands in the window: min(STYLE_WINDOW, filtered hands). */
  readonly hands: number;
  readonly rows: readonly StyleRow[];        // styleRows(reference, Σ counts)
  readonly inRange: number;                  // inRangeCount(rows)
}
export type StyleSummary =
  | { readonly kind: 'block'; readonly block: StyleBlock }
  | { readonly kind: 'choose-size' };        // table size All (Q-1)
export function styleBlock(reference: ReferenceSize, counts: StyleCounts, hands: number,
  ranges?: HealthyRanges): StyleBlock;
/** `ordered` = the filtered hands in orderHands order. Sums `style` over the last min(1000, n). */
export function styleSummary(ordered: readonly TrendHand[], tableSize: TableSizeFilter): StyleSummary;
export function styleCountText(k: number): string;   // `${k} of 5 in range (goal: 4)`
export function styleBasisText(block: StyleBlock): string;   // Q-3
export const STYLE_CHOOSE_SIZE: string;                       // Q-1
```

`src/stats/trends.ts`:
- `TrendSourceBase` gains the optional `userSeat?: SeatNumber`, `actions?: readonly ActionRecord[]`,
  `board?: readonly Card[]` and `result?: HandResult`. `seats?` narrows to `readonly { readonly seat: SeatNumber }[]`.
  `CashTrendSource` keeps its required fields, so the `@ts-expect-error` checks at `tests/stats/trends.test.ts:669-684`
  still fail as intended.
- `TrendHand` gains `/** The user's REQ-045 counts in this hand (TASK-11.8 A-3). */ readonly style?: StyleCounts`.
- `trendHand` adds `style: handStyleCounts(record, record.userSeat)` when `userSeat`, `seats`, `actions`, `board` and
  `result` are all present.
- `StatisticsView` gains `/** Present iff built by filteredStatisticsView (TASK-11.8 A-4). */ readonly style?: StyleSummary`.
- `filteredStatisticsView(data, filter, grouping)` returns `{ ...statisticsView(filtered, data, grouping), style }`.
  Under All, `style` is `{kind:'choose-size'}` and nothing is sorted. Otherwise it is
  `styleSummary(orderHands(filtered), filter.tableSize)`.

`StatisticsScreen`: when `view?.style` is present, it renders this after the existing sections (Q-4):
```html
<section class="panel stats-chart stats-style" aria-labelledby="stats-style-title">
  <h2 id="stats-style-title">Style stats in healthy range (goal: 4 of 5)</h2>
  <!-- kind 'block' -->
  <h3 class="stats-style-basis">6-max · last 1,000 hands</h3>               <!-- Q-3 -->
  <ul class="stats-style-tiles">
    <li class="stats-style-tile" data-stat="vpip">
      <span class="stats-style-name">VPIP</span>
      <span class="stats-style-value">25.0%</span>
      <span class="stats-style-range">healthy 20–28%</span>
      <strong class="stats-style-label" data-label="in-range">in range</strong>
    </li> … 5 tiles in STYLE_STAT_KEYS order
  </ul>
  <p class="stats-style-count">4 of 5 in range (goal: 4)</p>
  <!-- kind 'choose-size' -->
  <p class="stats-style-note">Choose a table size to see your style stats against its healthy ranges.</p>  <!-- Q-1 -->
</section>
```
CSS:
- `.stats-style-tiles`: `display: grid`, `grid-template-columns: repeat(5, minmax(0, 1fr))`, `gap: 12px`, no list
  style.
- Below 760 px wide: `repeat(auto-fill, minmax(140px, 1fr))`.
- Each tile: column flex, `gap: 4px`, `border: 1px solid #2a2f37`, `border-radius: 8px`, `padding: 10px`,
  `min-width: 0`, `overflow-wrap: anywhere`.
- Font sizes are capped in px: name 13, value 20 bold, range 13 `#a7aeb8`, label 12 semibold.
- Label colours follow `styles.css:278-290`, under the `.stats-style-label[data-label=…]` selectors.

### Rules and algorithms
1. Filter: `filterTrendData(data, filter)`, unchanged (table size by session reference size, game type, line-up).
2. Order: `orderHands(filtered)`. Window: `ordered.slice(Math.max(0, n - 1000))` (A-1).
3. Counts: `Σ addStyleCounts` of each window hand's `style` (or zero counts when it has none, A-3), starting from
   `EMPTY_STYLE_COUNTS`.
4. Rows: `styleRows(tableSize, counts)`. Per stat:
   - `tenths = statTenths(numerator, denominator)`.
   - The value is `—` when `tenths` is null, else `(tenths/10).toFixed(1)%`.
   - The label is `in range` when `low*10 ≤ tenths ≤ high*10`, `too high` above, `too low` below, and
     `not enough data` when `tenths` is null.
5. `inRange` counts the `in range` labels. `—` never counts (AC#5, AC#7). Count text:
   `${inRange} of 5 in range (goal: 4)`.
6. Worked example, 6-max:
   - Counts: `handsDealt 1000, voluntary 250, preflopRaised 180, postflopAggressive 60, postflopCalls 40,
     sawFlop 400, showdowns 140, showdownsWon 42`.
   - Values: VPIP 25.0% (in range), PFR 18.0% (in range), Aggression 60.0% (in range), WTSD 35.0% (in range),
     W$SD 30.0% (too low).
   - Count text: `4 of 5 in range (goal: 4)`.
7. Boundary example, 6-max VPIP 20–28 over 1,000 hands:
   - voluntary 200 → 20.0% `in range`; 280 → 28.0% `in range`.
   - 281 → 28.1% `too high`; 199 → 19.9% `too low`.

### Error handling and configuration
- No new errors. `styleRows` accepts only a `ReferenceSize`. `styleSummary` returns `choose-size` for `'all'`.
- Records that are invalid are already skipped by `trendData` (TASK-11.1 A-3).
- No configuration and no persistence. The window size is the constant `STYLE_WINDOW = 1000`.

## 6. Behaviour specification

### SPEC-01: Most recent 1,000 of 1,500 6-max hands, with ranges and labels
- Verifies: AC#1, DoD#1
- Behaviour: Given 1,500 stored 6-max hands, as follows.
  - Given these stored 6-player cash records, fed to `trendHand(parseHandRecord(r))` in `shuffled` order:
    - Session `'7'.repeat(32)` starts first and holds 500 clones of a `forcedFoldRecord`. The user calls preflop,
      then folds.
    - Session `'2'.repeat(32)` starts one hour later and holds 1,000 `statRecords` (`REVIEW_FOUR`) clones.
  - When `filteredStatisticsView(data, {tableSize:'6-max', gameType:'all', lineUp:'all'}, 'hands')` is rendered by
    `StatisticsScreen`, Then:
    - `view.style.kind === 'block'`, `block.reference === '6-max'` and `block.hands === 1000`.
    - The section heading reads `Style stats in healthy range (goal: 4 of 5)`.
    - The five tiles, in order, have the names `VPIP`, `PFR`, `Aggression`, `WTSD`, `W$SD`.
    - Each tile's value and label equal those recomputed independently from the 1,000 session-2 records. The test
      sums `handStyleCounts(r, r.userSeat)` over them without `trendHand` or `filterTrendData`, then takes
      `statTenths` and `rangeLabel` with `HEALTHY_RANGES['6-max']`.
    - The ranges read `healthy 20–28%`, `healthy 14–22%`, `healthy 50–66%`, `healthy 30–42%` and
      `healthy 47–57%`.
    - The PFR value differs from the value recomputed over all 1,500 records. This proves the window.
- Verification: acceptance `tests/stats/style-summary.acceptance.test.tsx::AC#1 shows the five stats over the most recent 1,000 6-max hands with ranges and labels`

### SPEC-02: Label boundaries
- Verifies: AC#2, DoD#1
- Behaviour: Given a 6-max block over 1,000 hands, the VPIP label follows the inclusive limits.
  - Given `styleBlock('6-max', counts, 1000)` where `counts` has `handsDealt 1000` and the other stats fixed,
    When VPIP's `voluntary` is 200, 280, 281 and 199, Then:
    - The VPIP row's value is `20.0%`, `28.0%`, `28.1%`, `19.9%`.
    - Its label is `in range`, `in range`, `too high`, `too low`.
    - The rendered tile shows the same value and label, with `data-label` `in-range`, `in-range`, `too-high`,
      `too-low`.
  - The same holds with the low and high limits read from `HEALTHY_RANGES['6-max'].vpip`, not hard-coded.
- Verification: acceptance `tests/stats/style-summary.acceptance.test.tsx::AC#2 VPIP at low, at high, above and below the 6-max range`

### SPEC-03: Count line
- Verifies: AC#3, DoD#1
- Behaviour: Given the §5 rule 6 counts at 6-max, When the block is built and rendered, Then:
  - `block.inRange === 4`.
  - The section contains `<p class="stats-style-count">4 of 5 in range (goal: 4)</p>`.
  - `styleCountText(k)` reads `<k> of 5 in range (goal: 4)` for k = 0…5.
- Verification: acceptance `tests/stats/style-summary.acceptance.test.tsx::AC#3 four stats in range read 4 of 5 in range (goal: 4)`

### SPEC-04: Fewer than 1,000 hands uses them all
- Verifies: AC#4, DoD#1
- Behaviour: Given 400 stored 6-player hands: 150 `forcedFoldRecord` clones (earlier session) and 250
  `REVIEW_FOUR` clones, When the 6-max view is built, Then:
  - `block.hands === 400`.
  - Every value equals the value recomputed over all 400 records.
  - The PFR value differs from the value over the 250 later records alone.
- Verification: acceptance `tests/stats/style-summary.acceptance.test.tsx::AC#4 400 hands are all used`

### SPEC-05: No flop seen gives no WTSD or W$SD
- Verifies: AC#5, DoD#1
- Behaviour: Given 6-player hands in which the user never saw the flop (300 `forcedFoldRecord` clones), When the
  6-max section is shown, Then:
  - The WTSD and W$SD tiles show the value `—` and the label `not enough data` (`data-label="no-data"`).
  - Neither counts as in range. `block.inRange ≤ 3`.
  - The count line reads `${block.inRange} of 5 in range (goal: 4)`, which matches `/^[0-3] of 5 in range \(goal: 4\)$/`.
- Verification: acceptance `tests/stats/style-summary.acceptance.test.tsx::AC#5 no flop seen shows — for WTSD and W$SD and counts at most 3`

### SPEC-06: Every game type × line-up at 6-max equals the recompute
- Verifies: AC#6, DoD#1
- Behaviour: Given a seeded mixed data set, every 6-max filter combination equals the recompute.
  - Given these seeded sessions. Their start order is the table's order, which differs from id order. All are
    `cloneRecords` of real pools, fed in `shuffled` order:

    | Id | Game | Line-up | Players | Hands | Pool |
    |---|---|---|---|---|---|
    | `'7'.repeat(32)` | cash | Mixed | 6 | 600 | `cashPool(stake, 3, 6, 'Mixed')` |
    | `'2'.repeat(32)` | sit-and-go | Tough | 6 | 500 | `sitAndGoPool(3, 6)` with `lineUp: 'Tough'` |
    | `'9'.repeat(32)` | cash | Tough | 6 | 700 | `cashPool(stake, 3, 6, 'Tough')` |
    | `'4'.repeat(32)` | cash | Mixed | 2 | 300 | `cashPool(stake, 3, 2, 'Mixed')` |
    | `'5'.repeat(32)` | cash | Custom | 4 | 200 | `cashPool(stake, 3, 4)` with `lineUp: 'Custom'` |

  - When the filter is `{tableSize:'6-max', gameType, lineUp}` for every `gameType` in All/Cash/Sit-and-go and every
    `lineUp` in All/Mixed/Tough/Soft/Custom (15 views), Then for each view:
    - `block.hands` and every row's value, range and label equal the independent recompute. The recompute keeps the
      records whose session's largest `seats.length` maps to 6-max, whose `gameType` matches and whose `lineUp`
      matches. It sorts them by session start, then hand number, takes the last 1,000, sums
      `handStyleCounts(r, r.userSeat)` and applies `statTenths`/`rangeLabel`.
    - `block.inRange` and the rendered count line equal the recompute.
    - The heads-up session never contributes.
    - At least one view (Cash/All: 1,500 matching hands) has `block.hands === 1000`.
    - Soft views have 0 hands (see SPEC-07).
- Verification: acceptance `tests/stats/style-summary.acceptance.test.tsx::AC#6 every game type and line-up at 6-max equals values recomputed from the most recent 1,000 matching records`

### SPEC-07: Zero hands in the filter
- Verifies: AC#7, DoD#1
- Behaviour: Given stored hands of which none matches `{tableSize:'6-max', gameType:'all', lineUp:'Soft'}`, and also
  given no stored hands with `{tableSize:'full-ring', …}`, When the section is shown, Then:
  - All five tiles show `—` with the label `not enough data`.
  - `block.hands === 0` and the count line reads `0 of 5 in range (goal: 4)`.
  - The caption follows Q-3.
- Verification: acceptance `tests/stats/style-summary.acceptance.test.tsx::AC#7 zero hands show five dashes and 0 of 5 in range (goal: 4)`

### SPEC-08: Data plumbing and the All filter
- Verifies: AC#1, AC#6, AC#7
- Behaviour: Given trend hands built from records, the style counts and summary follow these rules.
  - `trendHand(record).style` equals `handStyleCounts(record, record.userSeat)` for a cash record, a sit-and-go
    record and a `forcedFoldRecord`.
  - `trendHand` of the minimal source at `tests/stats/trends.test.ts:104-115` still has no `style` key.
  - `styleRows(reference, counts)` equals `styleSection(players, counts).rows` for players 2, 6 and 10.
  - `styleSummary(ordered, 'all')` returns `{kind:'choose-size'}`.
  - `filteredStatisticsView(data, ALL_TRENDS, g).style` is `{kind:'choose-size'}` for every grouping. Its other
    fields equal `statisticsView(filterTrendData(…), data, g)` (the edited `:777` test).
  - `statisticsView(data)` has no `style` key.
  - A window hand without `style` adds nothing but is counted in `block.hands`.
  - The grouping does not change `style`.
  - Rendering a view without `style` draws no `stats-style-title` section.
  - Under `choose-size`, the section shows only the heading and the Q-1 note: no tiles and no count line.
- Verification: unit `tests/stats/trends.test.ts::style counts ride on trend hands and the style summary follows the filter`

### SPEC-09: App wiring end to end
- Verifies: AC#1, AC#3, AC#7, DoD#7, DoD#8
- Behaviour: Given the real App and a seeded store, the style section follows the filter.
  - Given the SPEC-01 store seeded through `seedStoredSessions`/`seedStoredRecords` (1,500 records), When the user
    opens Statistics from Home:
    - The style region (`getByRole('region', { name: 'Style stats in healthy range (goal: 4 of 5)' })`) is visible.
    - With table size All, it shows the Q-1 note and no tiles.
  - When the user chooses Table size `6-max`:
    - The five tiles' texts equal the values, ranges and labels computed in the test from the last 1,000 seeded
      records (as in SPEC-01).
    - The count line equals `styleCountText(k)` for the computed k.
  - When the user chooses `Full ring`, all five values are `—` and the count line reads `0 of 5 in range (goal: 4)`.
  - axe reports zero serious or critical violations on the 6-max view.
  - Every request URL starts with `http://localhost:4173`.
  - The test passes in Chromium and WebKit.
- Verification: acceptance `e2e/statistics-style.spec.ts::Statistics shows style stats over the last 1,000 hands against healthy ranges`

### SPEC-10: Layout at 1280×720 with default and wide fonts
- Verifies: DoD#7
- Behaviour: Given the SPEC-09 store at viewport 1280×720 with table size 6-max, for both the default fonts and the
  wide-font stand-in (`* { font-family: Verdana, "DejaVu Sans", sans-serif !important; }`, copied from
  `e2e/review-labels.spec.ts:11-15`), When the style section is scrolled into view, Then:
  - `document.documentElement.scrollWidth ≤ 1280` (REQ-060.1).
  - The five tiles sit in one row (equal `boundingBox().y`).
  - Every tile's `scrollWidth ≤ clientWidth`.
  - Every tile lies inside the section's box.
- Verification: acceptance `e2e/statistics-style.spec.ts::style tiles fit at 1280x720 with default and wide fonts`

### SPEC-11: Checks, coverage and boundaries
- Verifies: DoD#2, DoD#4, DoD#5, DoD#10
- Behaviour: When the checks run on the branch, they all pass.
  - `npm run lint`, `npm run typecheck` and `npm test` pass with zero errors, and the coverage thresholds hold.
  - `src/stats/style-summary.ts`, `healthy-ranges.ts` and `trends.ts` import nothing from `src/ui` or from browser
    APIs (the existing lint boundary).
  - CI is green on `doit/TASK-11.8`.
  - No locked test file changes (`doit.py test-integrity`).
- Verification: command `npm run lint && npm run typecheck && npm test`

### SPEC-12: Documentation
- Verifies: DoD#11
- Behaviour: `docs/stats/trends.md` gains a "Style stats (TASK-11.8)" section. It covers:
  - the window rule (A-1)
  - the counts on `TrendHand` (D-1)
  - reuse of `styleRows` (D-2)
  - the All behaviour (Q-1) and its hand-off to TASK-11.10
  - the new tests

  The story doc is published to Backlog.md.
- Verification: manual `docs/stats/trends.md` style section and the TASK-11.8 entry in `backlog doc list --plain`

### SPEC-13: Not-applicable DoD items
- Verifies: DoD#3, DoD#6, DoD#9, DoD#12
- Behaviour: These DoD items do not apply to this story:
  - There is no engine, bots or advice change, so the golden-spot suite (run by `npm test`) and the 10,000-hand
    playtest are unaffected.
  - There is no new strategy content: the ranges and their justifications are TASK-10.3's and are unchanged.
  - No service worker exists yet (no `serviceWorker` in `src/`).
- Verification: command `npm test` (golden-spot suite included); `git diff --stat main -- src/engine src/bots src/advice src/stats/healthy-ranges.json` is empty

## 7. Edge cases
- Zero hands in the filter → SPEC-07. Fewer than 1,000 → SPEC-04. Exactly 1,000 or more → SPEC-01 and SPEC-06.
- Zero denominators (no flop, no showdown, no postflop action) → SPEC-05 and SPEC-07.
- Label boundaries → SPEC-02.
- Sessions of 3–5 or 7 players under 6-max → SPEC-06 (the 4-player Custom session, A-2).
- A heads-up session excluded by 6-max → SPEC-06.
- Table size All → SPEC-08 and SPEC-09 (Q-1).
- Shuffled input → SPEC-01 and SPEC-06.
- Hands without `style` (synthetic only) → SPEC-08.
- Loading or failed read → no section (A-7). This is covered by the existing loading/failed tests, which see no
  `style`, and by SPEC-08's "no `style` → no section".
- Concurrency and interruption: N/A. It is a pure recompute over data in memory.

## 8. Security considerations
- Trust boundary: stored IndexedDB records are validated by `parseHandRecord` before `trendHand` reads them. Invalid
  records are skipped. The counts are integers from validated actions.
- No authn, secrets, injection, logging, new dependencies, randomness or new network use. SPEC-09 checks the request
  origin.

## 9. Non-functional
- Cost per view:
  - One extra `orderHands` sort of the filtered hands when a single size is chosen. None under All.
  - One pass over at most 1,000 hands.
  - Reading adds one `handStyleCounts` per stored hand, linear in the actions.
  - Speed at 100,000 hands is TASK-11.12. No speed check is added here.
- Test speed: the Vitest file uses pools of 3 hands and clones of at most 2,300 records. There are no loops over
  10,000 or more, and it stays under 2 s even with coverage. The e2e seeds 1,500 records, like
  `e2e/statistics-lineup.spec.ts`, and needs no slow opt-in.
- Accessibility:
  - The section is a labelled region with an `h2`, the caption is an `h3`, and the tiles are a `ul`.
  - The label colours reuse the report's colours, which pass axe there.
  - axe runs in SPEC-09.
- Layout: font sizes are capped in px, and the grid tracks are `minmax(0, 1fr)`. SPEC-10 checks this at 1280×720
  with wide fonts.

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run dev` → Home → Statistics → see the style section under All, then choose Table size 6-max, then Game type and Line-up
- New tests:
  - `tests/stats/style-summary.acceptance.test.tsx` → SPEC-01..SPEC-07
  - `tests/stats/trends.test.ts` (added cases and the `:777` edit) → SPEC-08
  - `e2e/statistics-style.spec.ts` → SPEC-09, SPEC-10
- Judge's end-to-end scenario:
  1. Run `npx playwright test e2e/statistics-style.spec.ts e2e/statistics.spec.ts e2e/statistics-bb100.spec.ts e2e/statistics-sit-and-go.spec.ts e2e/statistics-lineup.spec.ts e2e/back-focus.spec.ts e2e/play-money.spec.ts`.
     All pass in Chromium and WebKit.
  2. `npm run dev`:
     - Play 20+ hands at 6 players and leave.
     - Open Statistics. Under All, the section follows Q-1.
     - Choose 6-max: five tiles with values, `healthy …` ranges and labels, and `<k> of 5 in range (goal: 4)`.
       The values match the Session Report's style section for the same hands when they are the only hands.
     - Choose Full ring: five `—` and `0 of 5 in range (goal: 4)`.

## 11. Open questions
- None. Q-1 to Q-4 were answered with the recommended options (D-3, D-4, D-5); see `doit/TASK-11.8/qa.md`.

## 12. Clarifications log
See `doit/TASK-11.8/qa.md`.
