# Spec: TASK-11.10 — See my style stats separately for each table size I played

Status: READY (approved 2026-11-30)
Task: TASK-11.10 · Parent/epic: TASK-11 · Requirements: REQ-049 (049.1, 049.3) · Dream: limit-holdem-trainer

## 1. Summary
With Table size All (the default), the Statistics style section stops showing the TASK-11.8 note "Choose a table
size…". Instead it shows one block for each reference size that has at least one hand in the current filter, in the
order Heads-up, 6-max, Full ring. Each block has the same caption, five tiles and count line as the single-size view
(TASK-11.8), over that size's most recent 1,000 hands, with that size's healthy ranges. The single-size view stays
as it is.

## 2. Scope
- In scope:
  - `src/stats/style-summary.ts`:
    - `StyleSummary` gains the variant `{ kind: 'blocks'; blocks }` for All. The `'choose-size'` variant and
      `STYLE_CHOOSE_SIZE` go.
    - New `STYLE_SIZE_ORDER`, `windowBlock`, `styleBlocks` and `STYLE_NO_HANDS` (Q-2, D-4).
  - `src/stats/trends.ts`: under All, `filteredStatisticsView` builds the per-size blocks.
  - `src/ui/stats/StatisticsScreen.tsx`: `StyleStats` renders one or more blocks through one block component.
  - `src/ui/styles.css`: the `.stats-style-block` rules.
  - `docs/stats/trends.md`: the "Table size All" bullet and the Tests list.
  - Tests:
    - new `tests/support/style-expect.ts`: shared helpers that recompute the expected tiles
    - new `tests/stats/style-by-size.acceptance.test.tsx`
    - edits to `tests/stats/trends.test.ts` (unlocked)
    - an edit to TASK-11.8's locked `e2e/statistics-style.spec.ts` (D-2)
    - new `e2e/statistics-style-sizes.spec.ts`
- Not doing:
  - No change to the single-size view. Its caption, tiles, count line and zero-hand dashes stay as TASK-11.8 built
    them, and so does `{ kind: 'block' }`.
  - No change to the section heading, the tile markup, the healthy-range data, the labels, or the Session Report.
  - No G-2 or Major-card change (TASK-11.11).
  - No change to the stored record or session format, no new IndexedDB read, no `App.tsx` change.
  - No storyboard change. `Stats.dc.html:59-73` already shows one 6-max block under the default filter. That is what
    a 6-max-only history now shows under All.
  - No speed work for 100,000 hands (TASK-11.12), and no speed check in the default suites.
  - No "approximate" marker for 3-5 or 7-9 player sessions (TASK-11.8 A-2 stands).
- Scope budget: files=10, lines=700

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | A hand's block is its session's reference size, from the session's largest `dealtIn` through `referenceSizeOf`. That is exactly what the Table size filter uses. The builder gets it by calling `filterTrendData(data, { ...filter, tableSize: size })` for each size. Game type and Line-up still narrow every block. | yes | One mapping for the filter and the blocks (`src/stats/trends.ts:251-277`; `src/advice/preflop.ts:61-66`). This is what makes AC#3 hold: 4- and 6-player sessions both map to 6-max. It also means the All block for a size always equals the single-size view for that size. | Group per hand by its own `dealtIn`. That would split a session whose seat count changed. |
| A-2 | Each block's window is the last `min(1000, n)` of that size's filtered hands in `orderHands` order. | yes | This is the TASK-11.8 A-1 rule applied per size (`style-summary.ts:57-66`), and it is what AC#2 asks for. | One shared window of 1,000 across all sizes, which AC#2 rules out. |
| A-3 | A hand whose session has no known size, or a size outside 2-10, is in no block. Such hands come only from synthetic test input, because every stored record has `seats`. | yes | `filterTrendData` already counts them only under All (`trends.ts:262-265`). | A fourth "unknown" block. |
| A-4 | `StyleSummary` keeps `{ kind: 'block'; block }` for a single size and adds `{ kind: 'blocks'; blocks: readonly StyleBlock[] }` for All. `'choose-size'` and `STYLE_CHOOSE_SIZE` are removed. | yes | TASK-11.8's locked `tests/stats/style-summary.acceptance.test.tsx:190-203` reads `view.style.kind === 'block'` and builds `{ kind: 'block', block }`, so that variant must stay. | Use one `blocks` variant for both. That breaks the locked test. |
| A-5 | Each block, in both modes, renders inside `<div class="stats-style-block" data-reference="<size>">`. The `h3`, `ul`, `li` and count `p` keep their exact TASK-11.8 markup, and the `h3` gets no `id` or other attribute. | yes | The locked regexes at `tests/stats/style-summary.acceptance.test.tsx:169-188` match `<h3 class="stats-style-basis">`, the exact `li` structure and `<p class="stats-style-count">`. A wrapper does not disturb them. One component serves both modes. | No wrapper, with blocks as sibling runs of h3/ul/p. That is harder to space and to locate in tests. |
| A-6 | Group by does not change the blocks. | yes | TASK-11.8 A-6. | — |

## 3. Current system
- Toolchain: TypeScript strict, React 19 and Vite.
  - Vitest runs `tests/**` with coverage (`npm test`). Coverage must be at least 90% on `src/stats/**` and at least
    70% overall.
  - Playwright runs `e2e/**` in Chromium and WebKit, with axe from `e2e/support/axe`.
  - `npm run lint` runs eslint and `prettier --check` (`package.json:20`).
  - Slow checks live only in `test:slow` and `e2e:slow` (`package.json:17,19`).
- The style code from TASK-11.8, in `src/stats/style-summary.ts`:
  - `STYLE_WINDOW`, `STYLE_TITLE`, `STYLE_GOAL` and `STYLE_CHOOSE_SIZE` (`:17-21`), and `SIZE_NAMES`, which gives
    Heads-up, 6-max and Full ring (`:24-28`).
  - `StyleBlock` (`:30-38`) and `StyleSummary`, which today is `block | choose-size` (`:40-43`).
  - `styleBlock(reference, counts, hands, ranges?)` (`:45-53`).
  - `styleSummary(ordered, tableSize)` (`:57-66`) returns `choose-size` for `'all'`. Otherwise it windows and sums.
  - `styleCountText` (`:68-70`) and `styleBasisText` (`:73-78`): `6-max · last 1,000 hands`, `· last 1 hand`,
    `· no hands`.
- `src/stats/trends.ts`:
  - `filterTrendData` (`:251-277`) maps a session to a reference size by its largest `dealtIn` (`referenceSizeOf`).
    It returns `data` itself when every filter is All.
  - `orderHands` (`:295-303`).
  - `filteredStatisticsView` (`:582-593`) returns `{kind:'choose-size'}` under All. Otherwise it returns
    `styleSummary(orderHands(filtered), size)`.
  - `trendHand` sets `dealtIn: seats.length` and `style` (`:174-196`).
  - `ALL_TRENDS` is at `:210`.
- `src/ui/stats/StatisticsScreen.tsx:163-190`: `StyleStats` renders the h2, then either the note
  `<p class="stats-style-note">` or the h3, ul and count p. It is mounted last, at `:347`.
- `src/ui/styles.css:1903-1974`: the `.stats-style-*` rules. `.stats-chart` is a column flex with `gap: 10px`
  (`:1808-1814`).
- Fixtures:
  - `tests/support/stat-records.ts`:
    - `forcedFoldRecord` (6 seats, `:126-137`) and `statRecords` (REVIEW_FOUR, 6 seats).
    - `cashPool(stake, hands, players, preset?)` (`:144-156`): the user checks or calls, so PFR is 0.
    - `cloneRecords` (`:163-175`) and `shuffled` (`:177-188`).
    - Full-ring and 4-player pools are used already: `cashPool(STAKE, 3, 10)` in
      `tests/stats/trend-filters.acceptance.test.tsx:40`, and `cashPool(stake, 3, 4)` in
      `tests/stats/style-summary.acceptance.test.tsx:310`. e2e already imports `cashPool`
      (`e2e/statistics-filters.spec.ts`).
  - e2e seeding: `seedStoredSessions` and `seedStoredRecords` (`e2e/support/hand-records.ts`).
  - The wide-font stand-in is `FONTS` in `e2e/statistics-style.spec.ts:31-34`.
- Existing code to reuse (path → what to reuse instead of writing new):
  - `src/stats/style-summary.ts` → `styleBlock`, `styleBasisText`, `styleCountText`, `SIZE_NAMES`, and the window
    loop in `styleSummary`, moved into `windowBlock`. Do not write new counting or texts.
  - `src/stats/trends.ts` → `filterTrendData` (per-size membership, A-1) and `orderHands`.
  - `src/ui/stats/StatisticsScreen.tsx:172-185` → the block markup. Move it unchanged into a `StyleBlockView`
    component that both modes use.
  - `tests/stats/style-summary.acceptance.test.tsx:96-145,169-188`: the `FRACTIONS`, `sumCounts`, `expectedTiles`,
    `TILE` and `render` patterns. Copy them into `tests/support/style-expect.ts`. Do not import them from the locked
    test file, because it exports nothing. The new module must not import the test runner, so that e2e can use it.
- I grepped every test and e2e spec for the text and structure this story changes (`choose-size`,
  `STYLE_CHOOSE_SIZE`, `Choose a table size`, `stats-style-note`, `styleSummary`, `stats-style`, `<h3`, `<li`,
  heading level 3, and page-wide `getByText` on Statistics).
- Locked tests that need an edit:
  - `e2e/statistics-style.spec.ts:125-129` (owner TASK-11.8). Under All with the seeded 1,500 6-max hands, it
    asserts the "Choose a table size…" note, 0 tiles and 0 count lines. This story replaces that behaviour, so those
    five lines must change (D-2). The exact replacement is in §5. Nothing else in the file changes.
  - Unlock: already done by the orchestrator (Q-3). The command was:
    - `python3 /Users/gregwhite/.claude/skills/doit/scripts/doit.py unlock TASK-11.8 e2e/statistics-style.spec.ts --reason "TASK-11.10 AC#1: under Table size All the style section shows per-size blocks instead of the choose-a-size note"`
- Locked tests that do not change, and the constraints they put on the design:
  - TASK-11.8 `tests/stats/style-summary.acceptance.test.tsx` uses single sizes only (`sizeView`, `:196-197`). It
    needs:
    - `{kind:'block', block}` (A-4)
    - the exact `h3`, `li` and count-`p` markup (A-5)
    - no `<svg`, `<tr`, `aria-busy`, `stats-message`, `stats-bb100-message`, `stats-goal` or `stats-totals` inside
      the section (`:155-165`)
  - TASK-11.2 and 11.14 (`bbCard` has no `<svg` from the BB/100 title to the end), TASK-11.9 (no
    `<tr><th scope="row">` after the Sit-and-go title), TASK-11.1 and 2.15 (page-wide `.stats-message`), and
    TASK-12.10 (`.stats-chart[aria-busy="true"]`). Under All the blocks now appear, so the same forbidden classes and
    markup apply to them. Nothing new is needed beyond reusing the TASK-11.8 markup.
  - TASK-11.11 `tests/stats/g2-verdict.acceptance.test.tsx` and `e2e/statistics-g2-verdict.spec.ts` render under
    `ALL_TRENDS`, but read only `stats-g2-verdict` and the Major card, so they are unaffected.
  - Every other Statistics e2e scopes its `getByText` to a card (`major`, `bb100`, `card`), so the new captions under
    All cannot collide with it.
- Unlocked tests that need an edit:
  - `tests/stats/trends.test.ts`:
    - `:45`: drop `STYLE_CHOOSE_SIZE` from the import, and add `styleBlocks` and `STYLE_NO_HANDS`.
    - `:851`: `styleSummary(…, 'all')` no longer exists in that form. Replace it with the SPEC-04 `styleBlocks` cases.
    - `:860-863`: the expected style under `ALL_TRENDS` becomes `{ kind: 'blocks', blocks: [summary.block] }`.
    - `:870-877`: `chooseHtml` must now find one `stats-style-block` with `data-reference="6-max"` and no
      `stats-style-note`.
    - `:882` stays as it is.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | Under All, `filteredStatisticsView` returns `styleBlocks(STYLE_SIZE_ORDER.map((size) => [size, orderHands(filterTrendData(data, { ...filter, tableSize: size }))]))`. `styleBlocks` keeps the sizes with at least one hand and builds each block with `windowBlock` (the TASK-11.8 window and sum). | Re-derive session sizes inside `style-summary.ts`. One pass that buckets the hands by size. | It reuses the filter's own mapping (A-1), so the All block for a size equals that size's single-size block by construction. Three linear passes are cheap, and TASK-11.12 owns speed. | no | n/a |
| D-2 | Edit TASK-11.8's locked `e2e/statistics-style.spec.ts:125-129` to assert that one 6-max block shows under All, in place of the choose-a-size note (exact replacement in §5). The file is already unlocked. | Leave it, which fails. Delete the All assertions. | AC#1 replaces the behaviour those lines pin. The edit keeps the All check and makes it stricter. | yes | user (Q-3) |
| D-3 | Under All, the blocks stack vertically in the order Heads-up, 6-max, Full ring. Each keeps the TASK-11.8 look: its caption (`6-max · last 1,000 hands`), five tiles in one row, and its own count line. A 1px `#2a2f37` divider and 16px of space separate the blocks (`.stats-style-block + .stats-style-block`: `margin-top: 6px; padding-top: 16px; border-top: 1px solid #2a2f37`). | Spacing only, with no divider. A size-only caption. Blocks side by side. | Reuses the single-size look. Side by side does not fit at 1280px. | yes | user (Q-1) |
| D-4 | Under All, when no size has a hand in the filter, the section shows its heading and the note `No hands yet for these filters.` (`STYLE_NO_HANDS`, in `<p class="stats-style-note">`), with no block, tile or count line. | Hide the section. One `6-max · no hands` block of dashes. Keep the old choose-a-size note. | A clear empty state that keeps the section in place. | yes | user (Q-2) |

## 5. Design

### Files to create / modify
- `src/stats/style-summary.ts` — `StyleSummary` gains `blocks` and loses `choose-size`. Adds `STYLE_SIZE_ORDER`, `windowBlock`, `styleBlocks` and `STYLE_NO_HANDS`. `styleSummary` takes a `ReferenceSize`.
- `src/stats/trends.ts` — `filteredStatisticsView` builds the All blocks (D-1).
- `src/ui/stats/StatisticsScreen.tsx` — `StyleBlockView` and the `blocks` rendering. The note now shows `STYLE_NO_HANDS`.
- `src/ui/styles.css` — `.stats-style-block` and the spacing between blocks (Q-1, D-3).
- `docs/stats/trends.md` — update the "Table size All" bullet; add the new tests to the Tests list.
- `tests/support/style-expect.ts` — new: `FRACTIONS`, `sumCounts`, `expectedTiles(counts, reference)`, `tilesIn(html)`. No test-runner imports.
- `tests/stats/style-by-size.acceptance.test.tsx` — new: AC#1, AC#2, AC#3.
- `tests/stats/trends.test.ts` — the edits in §3 and the SPEC-04 unit cases.
- `e2e/statistics-style.spec.ts` — locked (TASK-11.8): replace lines 125-129 only (D-2).
- `e2e/statistics-style-sizes.spec.ts` — new: App-wired All flow, axe, request origin, and the layout at 1280×720 with default and wide fonts.

### Components, interfaces and data
`src/stats/style-summary.ts`:
```ts
/** Block order under Table size All (task text). */
export const STYLE_SIZE_ORDER: readonly ReferenceSize[] = ['heads-up', '6-max', 'full-ring'];
/** Under All when no size has a hand in the filter (Q-2, D-4). */
export const STYLE_NO_HANDS = 'No hands yet for these filters.';
export type StyleSummary =
  | { readonly kind: 'block'; readonly block: StyleBlock }              // one table size (unchanged)
  | { readonly kind: 'blocks'; readonly blocks: readonly StyleBlock[] }; // Table size All, in STYLE_SIZE_ORDER
/** The last min(STYLE_WINDOW, n) of `ordered` summed as one block (TASK-11.8 A-1, A-3; the body of today's styleSummary). */
export function windowBlock(ordered: readonly TrendHand[], reference: ReferenceSize): StyleBlock;
/** { kind: 'block', block: windowBlock(ordered, reference) }. */
export function styleSummary(ordered: readonly TrendHand[], reference: ReferenceSize): StyleSummary;
/** One block per entry with at least one hand, in STYLE_SIZE_ORDER whatever the input order. */
export function styleBlocks(
  bySize: readonly (readonly [ReferenceSize, readonly TrendHand[]])[],
): StyleSummary;
```
`TableSizeFilter` is no longer imported by `style-summary.ts`. `STYLE_CHOOSE_SIZE` is deleted, along with its uses in
the screen and `trends.test.ts`. The `.stats-style-note` class and its CSS stay, for the Q-2 note.

`src/stats/trends.ts`, in `filteredStatisticsView`:
```ts
const style: StyleSummary =
  filter.tableSize === 'all'
    ? styleBlocks(STYLE_SIZE_ORDER.map((size) =>
        [size, orderHands(filterTrendData(data, { ...filter, tableSize: size }))] as const))
    : styleSummary(orderHands(filtered), filter.tableSize);
```

`StatisticsScreen` markup:
```html
<section class="panel stats-chart stats-style" aria-labelledby="stats-style-title">
  <h2 id="stats-style-title">Style stats in healthy range (goal: 4 of 5)</h2>
  <!-- kind 'block': one; kind 'blocks': one per entry, in order -->
  <div class="stats-style-block" data-reference="6-max">
    <h3 class="stats-style-basis">6-max · last 1,000 hands</h3>
    <ul class="stats-style-tiles"> …5 × the TASK-11.8 <li class="stats-style-tile" …> unchanged… </ul>
    <p class="stats-style-count">4 of 5 in range (goal: 4)</p>
  </div>
  <!-- kind 'blocks' with no entries (Q-2, D-4) -->
  <p class="stats-style-note">{STYLE_NO_HANDS}</p>
</section>
```
React keys: `block.reference`.

CSS (final values follow Q-1):
- `.stats-style-block`: `display: flex; flex-direction: column; gap: 10px; min-width: 0`.
- `.stats-style-block + .stats-style-block`: `margin-top: 6px; padding-top: 16px; border-top: 1px solid #2a2f37`.
- The tile rules are unchanged.

The locked e2e edit (D-2). This replaces `e2e/statistics-style.spec.ts:125-129` exactly:
```ts
  // TASK-11.10: under All, the only size played (6-max) shows its own block.
  await expect(style.locator('.stats-style-block')).toHaveCount(1);
  await expect(style.locator('.stats-style-basis')).toHaveText('6-max · last 1,000 hands');
  await expect(tiles).toHaveCount(5);
  await expect(count).toHaveText(styleCountText(expected(recent).inRange));
  await expect(style.locator('.stats-style-note')).toHaveCount(0);
```

### Rules and algorithms
1. Single size: unchanged. `{kind:'block', block: windowBlock(orderHands(filterTrendData(data, filter)), size)}`.
2. All: for each size in `STYLE_SIZE_ORDER`:
   - `part = filterTrendData(data, { ...filter, tableSize: size })`.
   - If `part.hands.length > 0`, add the block `windowBlock(orderHands(part), size)`.
   - Every block has `hands ≥ 1`, so the caption is never `· no hands` under All.
3. `windowBlock` is TASK-11.8's window: `ordered.slice(max(0, n - 1000))`. It sums each hand's `style` from
   `EMPTY_STYLE_COUNTS`, then returns `styleBlock(size, counts, window.length)`.
4. Worked example (AC#2):
   - The data:
     - session A: 2,000 6-player forced folds, starting at 00:00
     - session F: 200 10-player cash hands, starting at 01:00
     - session B: 1,000 6-player REVIEW_FOUR hands, starting at 02:00
   - Under All there are two blocks.
   - `6-max`: hands 1,000, made only of B. The caption reads `6-max · last 1,000 hands`.
   - `full-ring`: hands 200, all of F. The caption reads `Full ring · last 200 hands`. Its ranges are
     `HEALTHY_RANGES['full-ring']`.
   - A single shared window would be wrong: the last 1,000 hands overall in this order are 1,000 of B and none of F.
5. AC#3 example:
   - The data: session C with 120 4-player cash hands (PFR 0%) and session D with 180 6-player REVIEW_FOUR hands
     (PFR 100%).
   - Under All there is one block, `6-max`, with hands 300 and PFR `60.0%`.

### Error handling and configuration
- No new errors. `referenceSizeOf` is reached only through `filterTrendData`, which guards 2-10.
- No configuration and no persistence.

## 6. Behaviour specification

### SPEC-01: 6-max and full-ring blocks, no Heads-up block
- Verifies: AC#1, DoD#1
- Behaviour: Given 6-max and full-ring hands and no heads-up hands, under All there are exactly two blocks.
  - Given these stored records, fed through `trendHand(parseHandRecord(r))` in `shuffled` order:
    - a full-ring session `'9'.repeat(32)`, starting first, with 150 clones of `cashPool(stake, 3, 10)`
    - a 6-max session `'2'.repeat(32)`, starting one hour later, with 300 REVIEW_FOUR clones (`statRecords`)
  - When `filteredStatisticsView(data, ALL_TRENDS, 'hands')` is built and rendered by `StatisticsScreen`, Then:
    - `view.style.kind === 'blocks'` and `blocks.map(b => b.reference)` equals `['6-max', 'full-ring']`. The order
      is 6-max first, even though the full-ring session started first.
    - The section has exactly two `<div class="stats-style-block" data-reference="…">`, in that order, and none with
      `data-reference="heads-up"`. No caption starts with `Heads-up`.
    - Block 1:
      - The caption is `6-max · last 300 hands`.
      - The tiles (name, value, range, data-label, label) equal `expectedTiles(sumCounts(6-max records), '6-max')`.
      - The count line is `${k} of 5 in range (goal: 4)`, where k is the number of expected `in range` labels.
    - Block 2:
      - The caption is `Full ring · last 150 hands`.
      - The tiles equal `expectedTiles(sumCounts(full-ring records), 'full-ring')`.
      - Its count line follows the same rule.
    - The two blocks' range lists differ in at least one stat, and each equals the list built from
      `HEALTHY_RANGES[size]`. This proves "its own ranges".
    - There is no `stats-style-note`.
  - Given a heads-up session (100 clones of `cashPool(stake, 3, 2)`) is added, starting last, the blocks are
    `['heads-up', '6-max', 'full-ring']` in that order. The heads-up caption is `Heads-up · last 100 hands` and its
    tiles use `HEALTHY_RANGES['heads-up']`.
- Verification: acceptance `tests/stats/style-by-size.acceptance.test.tsx::AC#1 All shows a block per size played with its own ranges and count, and no block for a size not played`

### SPEC-02: Each block has its own 1,000-hand window
- Verifies: AC#2, DoD#1
- Behaviour: Given the data in §5 rule 4 (2,000 forced folds, then 200 full-ring hands, then 1,000 REVIEW_FOUR
  hands, so 3,000 6-max hands and 200 full-ring hands), When the All view is built and rendered, Then:
  - The 6-max block has `hands === 1000` and the caption `6-max · last 1,000 hands`. Its tiles equal
    `expectedTiles(sumCounts(the 1,000 REVIEW_FOUR records), '6-max')`. Its PFR value differs from the value over
    all 3,000 6-max records.
  - The full-ring block has `hands === 200` and the caption `Full ring · last 200 hands`. Its tiles equal
    `expectedTiles(sumCounts(all 200 full-ring records), 'full-ring')`.
  - Each count line equals `styleCountText` of its own expected in-range count.
  - Each block's tiles also equal the tiles rendered by the single-size view for that size
    (`filteredStatisticsView(data, { tableSize: size, gameType: 'all', lineUp: 'all' }, 'hands')`).
- Verification: acceptance `tests/stats/style-by-size.acceptance.test.tsx::AC#2 the 6-max block uses its most recent 1,000 hands and the full-ring block all 200`

### SPEC-03: 4-player and 6-player sessions share the 6-max block
- Verifies: AC#3, DoD#1
- Behaviour: Given session C (120 clones of `cashPool(stake, 3, 4)`, starting first) and session D (180 REVIEW_FOUR
  clones, 6 players), When the All view is built and rendered, Then:
  - There is exactly one block. Its `reference` is `'6-max'` and its caption is `6-max · last 300 hands`.
  - Its tiles equal `expectedTiles(sumCounts(C ∪ D), '6-max')`.
  - Its PFR value differs from the PFR over C alone and over D alone.
  - It has no Heads-up or Full ring block.
- Verification: acceptance `tests/stats/style-by-size.acceptance.test.tsx::AC#3 4-player and 6-player hands count in the single 6-max block`

### SPEC-04: Summary plumbing and the empty case
- Verifies: AC#1, AC#2, AC#3
- Behaviour: Given trend hands built in the test, `styleBlocks`, `filteredStatisticsView` and the screen follow
  these rules.
  - `styleBlocks` returns its blocks in `STYLE_SIZE_ORDER` order whatever order its input is in, and leaves out
    entries with 0 hands. `styleBlocks([])` is `{kind:'blocks', blocks: []}`.
  - `windowBlock(ordered, size)` equals `styleSummary(ordered, size).block`.
  - For the 7-hand 6-max data at `trends.test.ts:840-850`, `filteredStatisticsView(data, ALL_TRENDS, g).style`
    equals `{kind:'blocks', blocks: [summary.block]}` for every grouping.
  - Under All, Game type and Line-up narrow the blocks. Given a 6-max Tough cash session and a full-ring Mixed cash
    session, `{tableSize:'all', gameType:'cash', lineUp:'Tough'}` gives only the 6-max block.
  - A hand with no `dealtIn` is in no block (A-3).
  - The empty case:
    - `filteredStatisticsView({hands: [], sessionStarts: new Map()}, ALL_TRENDS, 'hands').style` is
      `{kind:'blocks', blocks: []}`.
    - It renders the h2 and `<p class="stats-style-note">${STYLE_NO_HANDS}</p>`, with no `stats-style-block`, no
      tile and no count line (Q-2, D-4).
  - The rendered All markup has one `stats-style-block` with `data-reference="6-max"` and no `stats-style-note`.
    The single-size markup still contains `<h3 class="stats-style-basis">6-max · last 7 hands</h3>`.
- Verification: unit `tests/stats/trends.test.ts::style counts ride on trend hands and the style summary follows the filter`

### SPEC-05: App wiring under All, end to end
- Verifies: AC#1, AC#2, AC#3, DoD#7, DoD#8
- Behaviour: Given the real App and a store seeded through `seedStoredSessions` and `seedStoredRecords`. All
  records are deterministic clones from `tests/support/stat-records.ts`.
  - The sessions:
    - a 4-player cash session of 100 `cashPool(stake, 3, 4)` clones (hour 0)
    - a 6-player session of 200 forced folds (hour 1)
    - a full-ring session of 200 `cashPool(stake, 3, 10)` clones (hour 2)
    - a 6-player session of 1,000 REVIEW_FOUR clones (hour 3)
  - When the user opens Statistics from Home (Table size All), Then:
    - The region `Style stats in healthy range (goal: 4 of 5)` shows exactly two `.stats-style-block`. Their
      `data-reference` values are `6-max` and `full-ring`, and none is `heads-up`.
    - The captions are `6-max · last 1,000 hands` and `Full ring · last 200 hands`.
    - Each block's tile values, ranges and labels, and its count line, equal those the test computes with
      `tests/support/style-expect.ts`. The 6-max block uses the last 1,000 REVIEW_FOUR records, and the full-ring
      block uses all 200 full-ring records.
    - There is no `.stats-style-note`.
  - When the user chooses Table size `6-max`, one block shows with the caption `6-max · last 1,000 hands`.
  - When the user chooses Table size `Heads-up`, one block shows with the caption `Heads-up · no hands`. This is
    the TASK-11.8 view, unchanged.
  - axe reports zero serious or critical violations on the All view.
  - Every request URL starts with `http://localhost:4173`.
  - The test passes in Chromium and WebKit.
- Verification: acceptance `e2e/statistics-style-sizes.spec.ts::Statistics under All shows a style block for each table size played`

### SPEC-06: Layout of several blocks at 1280×720
- Verifies: DoD#7
- Behaviour: Given the SPEC-05 store at viewport 1280×720 under All, for both the default fonts and the wide-font
  stand-in (`* { font-family: Verdana, "DejaVu Sans", sans-serif !important; }`), When the section is scrolled into
  view, Then:
  - `document.documentElement.scrollWidth ≤ 1280`.
  - In each block, the five tiles share one `boundingBox().y`, every tile's `scrollWidth ≤ clientWidth`, and every
    tile lies inside the section's box.
  - The second block's top is at least the first block's bottom, so they do not overlap.
- Verification: acceptance `e2e/statistics-style-sizes.spec.ts::per-size style blocks fit at 1280x720 with default and wide fonts`

### SPEC-07: The TASK-11.8 flow under the new All behaviour
- Verifies: AC#1
- Behaviour: Given TASK-11.8's seeded store of 1,500 6-max hands, When Statistics opens under All, Then:
  - One 6-max block shows, with the caption `6-max · last 1,000 hands`, 5 tiles and the expected count line.
  - The choose-a-size note is gone.
  - The rest of that test is unchanged.
- Verification: acceptance `e2e/statistics-style.spec.ts::Statistics shows style stats over the last 1,000 hands against healthy ranges`

### SPEC-08: Checks, coverage and boundaries
- Verifies: DoD#2, DoD#4, DoD#5, DoD#10
- Behaviour: When the checks run on the branch, they all pass.
  - `npm run lint`, `npm run typecheck` and `npm test` pass with zero errors, and the coverage thresholds hold.
  - `src/stats/style-summary.ts` and `trends.ts` import nothing from `src/ui` or from browser APIs.
  - CI is green on `doit/TASK-11.10`.
  - Of the locked files, only `e2e/statistics-style.spec.ts` changes, and only after its recorded unlock
    (`doit.py test-integrity`).
- Verification: command `npm run lint && npm run typecheck && npm test`

### SPEC-09: Documentation
- Verifies: DoD#11
- Behaviour: In `docs/stats/trends.md`, the "Table size All" bullet of "Style stats (TASK-11.8)" now describes the
  per-size blocks: membership (A-1), order, one window per size (A-2), the empty note (Q-2, D-4) and the layout (Q-1, D-3). The
  new tests are listed. The story doc is published to Backlog.md.
- Verification: manual `docs/stats/trends.md` style section and the TASK-11.10 entry in `backlog doc list --plain`

### SPEC-10: Not-applicable DoD items
- Verifies: DoD#3, DoD#6, DoD#9, DoD#12
- Behaviour: These DoD items do not apply to this story:
  - There is no engine, bots or advice change, so the golden-spot suite (run by `npm test`) and the 10,000-hand
    playtest are unaffected.
  - There is no new strategy content.
  - No service worker exists yet.
- Verification: command `npm test` (golden-spot suite included); `git diff --stat main -- src/engine src/bots src/advice src/stats/healthy-ranges.json` is empty

## 7. Edge cases
- Only one size played → one block (SPEC-04, SPEC-07).
- All three sizes → order Heads-up, 6-max, Full ring (SPEC-01).
- Sessions started in an order other than the reference order → SPEC-01.
- More than 1,000 hands in one size and fewer in another → SPEC-02.
- 3-7 player sessions merge into 6-max → SPEC-03. 8-10 merge into full ring by the same mapping (A-1).
- No hands in any size under All (empty store, or Game type or Line-up matching nothing) → SPEC-04 (Q-2, D-4).
- A hand in a size-unknown session → in no block (SPEC-04, A-3).
- A single size with zero hands → unchanged TASK-11.8 dashes (SPEC-05 Heads-up step).
- Loading or failed read → no section, unchanged (TASK-11.8 A-7).
- Concurrency and interruption: N/A. It is a pure recompute in memory.

## 8. Security considerations
- Trust boundary: unchanged. Stored records pass `parseHandRecord` before `trendHand`.
- No authn, secrets, injection, logging, new dependencies, randomness or new network use. SPEC-05 checks the request
  origin.

## 9. Non-functional
- Cost under All, which is the default view:
  - Three `filterTrendData` passes and `orderHands` sorts whose sizes total at most n.
  - One pass over at most 1,000 hands per block.
  - This was zero before. Speed at 100,000 hands is TASK-11.12, and no speed check is added here.
- Test speed:
  - The Vitest file clones at most 3,200 records from pools of 3 hands, and stays under 3 s with coverage.
  - The new e2e seeds 1,500 records, as the TASK-11.8 e2e does, and needs no slow opt-in.
- Accessibility:
  - Each block's caption is an `h3` under the section's `h2`, and the tiles are a `ul`.
  - The colours are unchanged.
  - axe runs on the All view in SPEC-05.
- Layout: SPEC-06 checks 1280×720 with the wide-font stand-in.

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run dev` → Home → Statistics (Table size All) → see one block per size played; then choose a single Table size
- New tests:
  - `tests/stats/style-by-size.acceptance.test.tsx` → SPEC-01, SPEC-02, SPEC-03
  - `tests/stats/trends.test.ts` (edits and added cases) → SPEC-04
  - `e2e/statistics-style-sizes.spec.ts` → SPEC-05, SPEC-06
  - `e2e/statistics-style.spec.ts` (locked edit) → SPEC-07
- Judge's end-to-end scenario:
  1. Run `npx playwright test e2e/statistics-style-sizes.spec.ts e2e/statistics-style.spec.ts e2e/statistics.spec.ts e2e/statistics-filters.spec.ts e2e/statistics-g2-verdict.spec.ts e2e/back-focus.spec.ts`.
     All pass in Chromium and WebKit.
  2. Run `npm run dev`:
     - Play 20+ hands at 6 players and leave. Play 20+ hands at 9 or 10 players and leave.
     - Open Statistics. Under All, a 6-max block and a Full ring block show, each with its own `healthy …` ranges
       and `<k> of 5 in range (goal: 4)`. There is no Heads-up block.
     - Choose 6-max. The block equals the All view's 6-max block.

## 11. Open questions
- None. Q-1 to Q-3 were answered with the recommended options (D-3, D-4, D-2); see `doit/TASK-11.10/qa.md`.

## 12. Clarifications log
See `doit/TASK-11.10/qa.md`.
