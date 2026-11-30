# Spec: TASK-11.11 — See whether I met the G-2 goal after 5,000 hands

Status: READY (approved 2026-11-30)
Task: TASK-11.11 · Parent/epic: TASK-11 · Requirements: REQ-040 (040.3), REQ-049 (049.4), REQ-048.9 · Dream: limit-holdem-trainer

## 1. Summary
Once 5,000 hands of any kind are stored, the Statistics screen states `G-2 goal met` or `G-2 goal not met` with two
rates: the unhinted Major errors per 100 hands over the first 1,000 stored hands (the G-2 baseline) and over stored
hands 4,001–5,000. Both windows are taken from every stored hand in chronological order, whatever filter is set, and
hinted decisions never count. With 4,999 or fewer stored hands there is no verdict. The story also makes the Major and
BB/100 chart captions follow one "(G-n)" convention (AC#6).

## 2. Scope
- In scope:
  - `src/stats/trends.ts`:
    - `G2_VERDICT_HANDS`, the `G2Verdict` type, `g2Verdict(ordered)` and `g2VerdictText(verdict)`.
    - `StatisticsView` gains an optional `g2Verdict`, set by `statisticsView` from `all` (so `filteredStatisticsView`
      carries it too).
    - `BB100_GOAL` becomes `Dashed line: break-even (G-3)`, so both captions keep the "(G-n)" tag (AC#6, Q-3).
  - `src/ui/stats/StatisticsScreen.tsx`: the verdict paragraph in the Major-error card. `src/ui/styles.css`: its style.
  - `dreams/limit-holdem-trainer/storyboards/Stats.dc.html`: the verdict line, so the storyboard matches the screen.
  - `docs/stats/trends.md`: a "G-2 verdict (TASK-11.11)" section, the caption change, and the Tests list.
  - Tests:
    - new `tests/stats/g2-verdict.acceptance.test.tsx`
    - unit cases in `tests/stats/trends.test.ts`, plus the edit at `:246` (see §3)
    - new `e2e/statistics-g2-verdict.spec.ts`
- Not doing:
  - No progress note before 5,000 hands (for example "G-2 verdict after 5,000 hands: 3,210 so far"). The task says
    "Before that, no verdict is shown"; anything else is a new feature (see scope concerns).
  - No change to the G-2 target line, its threshold, its rounding or its caption text (Q-3 keeps "(G-2)").
  - No verdict for G-3 or G-4.
  - No change to the stored hand or session record format, no migration, no new IndexedDB read. The verdict uses the
    `TrendHand.unhintedMajors` that `trendData` already builds (`src/stats/trends.ts:161-166`).
  - No change to `src/ui/App.tsx`. It builds every view through `filteredStatisticsView` (`App.tsx:252,541,547`).
  - No speed work for 100,000 hands. That is TASK-11.12.
  - No edit to any locked test (see §3; Q-3 keeps both tags).
- Scope budget: files=8, lines=650

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | "Hands 4,001–5,000" and "the first 1,000" are positions 1–1,000 and 4,001–5,000 of every stored hand in `orderHands` order (session start, then sessionId, then hand number). Once more than 5,000 hands are stored, the windows stay the same, so the verdict does not move with later play. | yes | G-2 names fixed hand numbers (`requirements.md:8`). This is the order the G-2 target already uses (`trends.ts:281-289,446-451,516-519`). A new session never starts before a stored one. | A rolling window over the latest 1,000 hands. |
| A-2 | "Stored hands of any kind" counts every valid hand that `trendData` returns: any game type, table size, line-up, with or without hinted decisions, forced folds included. | yes | Same rule as the G-2 target threshold (TASK-11.3 A-2, `trends.ts:516-519`). Invalid records are already skipped (TASK-11.1 A-3). | Count raw IndexedDB rows. |
| A-3 | When the baseline is 0.0, the goal is met only when the later rate is also 0.0 (0 ≤ 0/2). | yes | It follows the rule "at most half" literally, with no special case. | Show no verdict when the baseline is 0. |
| A-4 | `StatisticsView.g2Verdict` is optional: present iff at least `G2_VERDICT_HANDS` hands are in `all`. `statisticsView` sets it, so both it and `filteredStatisticsView` carry it. | yes | Every existing test stores fewer than 5,000 hands, so no `toEqual` on a view changes (§3). The `StatisticsView` literals in `tests/stats/trends.test.ts` stay valid. | `g2Verdict: G2Verdict \| null` as a required field, which needs edits to every view literal in tests. |
| A-5 | The verdict ignores the Group by select as well as the filters. | yes | The task says "whatever filter is set", and grouping only shapes chart points. | — |
| A-6 | No verdict while the view is loading (`view` undefined) or after a failed read (`view` null). | yes | There is no data to judge. Both states already show only the card titles and their own message (`StatisticsScreen.tsx:286-316`). | — |
| A-7 | The storyboard gains the verdict line in the Major-error card, in the met style. | yes | TASK-11.8 kept the storyboard in step with the screen the same way. | Leave the storyboard as it is. |

## 3. Current system
- Toolchain: TypeScript strict, React 19, Vite. Vitest runs `tests/**` with coverage (`npm test`,
  `package.json:13`). Playwright runs `e2e/**` in Chromium and WebKit, with axe from `e2e/support/axe`. Coverage must
  be ≥ 90% on `src/stats/**` and ≥ 70% overall. Speed checks go only in `test:slow` / `e2e:slow`
  (`package.json:17,19`).
- Trends, in `src/stats/trends.ts`:
  - `TrendHand.unhintedMajors` (`:28`) is filled by `trendHand`, which counts decisions with grade `major` and
    `hinted === false` (`:161-166`). So REQ-040.3 is already applied per hand.
  - `G2_BASELINE_HANDS = 1000` (`:20`). `g2Target(ordered)` (`:446-451`) sums `unhintedMajors` over the first 1,000 of
    `ordered` and returns `bbPer100(majors, 2, 1000)`.
  - `statisticsView(data, all = data, grouping)` (`:481-535`) computes the target from `all`, reusing `order()` when
    `all === data`, else `orderHands(all)` (`:516-519`).
  - `filteredStatisticsView(data, filter, grouping)` (`:539-550`) passes the unfiltered `data` as `all`. So anything
    computed from `all` is filter-independent.
  - `orderHands` (`:281-289`), `countText` (`:561-563`), `G2_CAPTION` (`:152`), `BB100_GOAL` (`:149`).
  - `bbPer100(result, bigBet, hands)` (`src/table/session-report.ts:150-154`) rounds half away from zero to tenths in
    integer arithmetic. Over exactly 1,000 hands, `bbPer100(m, 1, 1000)` is `m / 10` with no rounding at all.
- Screen: `src/ui/stats/StatisticsScreen.tsx`.
  - The Major-error card (`:286-304`) is `section.panel.stats-chart[aria-labelledby=stats-major-title]`. It holds the
    h2, then a `p.stats-message` (failed, no hands, more hands) or `MajorErrorTrend`, which renders
    `p.stats-goal` (caption) + `svg` + `p.stats-note` (`:87-109`).
  - The BB/100 card (`:305-316`) renders `p.stats-goal` with `BB100_GOAL` + `svg` + `p.stats-note` (`:126-158`).
  - CSS: `.stats-goal` is amber (`src/ui/styles.css:1836-1838`). The label colours green `#5fd38d` and amber
    `#ffb44c` are at `styles.css:278-290` and `:1940-1947`.
- Storyboard: `dreams/limit-holdem-trainer/storyboards/Stats.dc.html:80-81` has the captions
  `Dashed line: half your first-1,000 rate (G-2)` and `Dashed line: break-even (G-3)`. TASK-11.2 dropped "(G-3)" from
  the screen (TASK-11.2 D-4, Q-2). TASK-11.3 kept "(G-2)" and its review noted the mismatch (doc-136), which became AC#6.
- Fixtures:
  - `tests/support/stat-records.ts`:
    - `statRecords(sessions, gradeFor)` clones the REVIEW_FOUR record (4 user decisions) with exact grades and hinted
      flags per (session, hand, decision) (`:81-104`).
    - `withGrades` (`:51-63`), `cashPool(stake, hands, players, preset?)` (`:145-157`), `sitAndGoPool` (`:159-161`),
      `cloneRecords` (`:164-177`), `cloneSitAndGo` (`:192-…`), `shuffled` (`:179-190`).
    - The module has no test-runner imports, so e2e can use it.
  - e2e seeding: `seedStoredSessions` and `seedStoredRecords` (`e2e/support/hand-records.ts:45,84`). Each call is one
    IndexedDB transaction. The flow in `e2e/statistics-target.spec.ts:12-50` (seed, reload, open Statistics, axe,
    request origins) is the pattern to copy.
  - The wide-font stand-in (`* { font-family: Verdana, "DejaVu Sans", sans-serif !important; }`) is in
    `e2e/review-labels.spec.ts:11-15`.
- Existing code to reuse (path → what to reuse instead of writing new):
  - `src/stats/trends.ts` → `orderHands`, `G2_BASELINE_HANDS`, the `all`-ordering already done for `g2Target` (share
    one ordered array), `countText`.
  - `src/table/session-report.ts` → `bbPer100` for both rates, as `majorErrorPoints` does (`trends.ts:300-304`).
  - `src/ui/styles.css` → the existing green/amber label colours.
  - `tests/support/stat-records.ts` fixtures and the e2e seeding helpers.
- Locked tests that pin Statistics-screen text, structure or view shape. I grepped every `locked_tests` entry of
  `doit/TASK-*/state.json` that touches statistics (owners TASK-11.1, 11.2, 11.3, 11.4, 11.5, 11.7, 11.8, 11.9, 11.13,
  11.14, 11.15, 12.10, 2.15, 10.2, 12.1, 10.3). **None needs to change (Q-3: both keep).** These are the
  constraints the design must meet:
  - No locked test stores 5,000 or more hands. The largest stores 3,000 (`tests/stats/trend-view.acceptance.test.tsx:11`,
    `trend-grouping…:159`, `trend-order…:17`, `tests/storage/trend-data-3000…:19`, `e2e/statistics-speed.spec.ts:17`).
    So the verdict never renders in a locked test, and no locked `toEqual` on a view sees `g2Verdict`.
  - The verdict must not use the classes `stats-goal`, `stats-message`, `stats-bb100-message`, `stats-note` or
    `stats-totals`. TASK-11.3 `tests/stats/g2-target.acceptance.test.tsx:76` counts `<p class="stats-goal">` in the
    Major card. TASK-11.1 `e2e/statistics.spec.ts:41,56` and TASK-2.15 `e2e/play-money.spec.ts:109` count
    `.stats-message`. TASK-11.8 `tests/stats/style-summary.acceptance.test.tsx:161` forbids these classes in its own
    section only.
  - The verdict text must not contain `G2_CAPTION`: `g2-target.acceptance.test.tsx:135,168,244` and
    `tests/stats/trend-filters.acceptance.test.tsx:290` count or forbid the caption string page-wide.
  - Captions in locked e2e tests (Playwright `getByText` matches a case-insensitive substring by default):
    - `Dashed line: half your first-1,000 rate (G-2)` in `e2e/statistics-target.spec.ts:41` [TASK-11.3],
      `e2e/statistics-grouping.spec.ts:83` [TASK-11.5], `e2e/statistics-lineup.spec.ts:79` [TASK-11.7] and
      `e2e/statistics-hardening.spec.ts:104` [TASK-11.13]. Dropping "(G-2)" breaks all four.
    - `Dashed line: break-even` in `e2e/statistics-bb100.spec.ts:72` [TASK-11.2]. Adding " (G-3)" still matches.
    - `tests/stats/trend-lineup.acceptance.test.tsx:312` [TASK-11.7] uses the `G2_CAPTION` constant, so it follows
      any change.
    - `tests/stats/bb100.acceptance.test.tsx` [TASK-11.2] checks only the `stats-break-even` class, not the caption.
- Unlocked tests that need an edit:
  - `tests/stats/trends.test.ts:246`: `expect(BB100_GOAL).toBe('Dashed line: break-even')` becomes
    `expect(BB100_GOAL).toBe('Dashed line: break-even (G-3)')` (Q-3).
- Unlock commands: none. No locked file changes (Q-3 chose "both keep"; "both drop" would have needed 4 locked e2e unlocks).

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | The verdict is computed in `statisticsView` from `all`, sharing the one ordered array the G-2 target already builds. It is a top-level optional `StatisticsView.g2Verdict` (A-4). | Compute it in `filteredStatisticsView` only. Compute it in the App. | Same home and same filter independence as `g2Target` (TASK-11.3 D-1). One sort of `all`, not two. | no | n/a |
| D-2 | "Met" compares the exact counts: met iff `2 × laterMajors ≤ baselineMajors`. Both windows are exactly 1,000 hands, so this equals comparing the exact rates, and each shown rate (`bbPer100(m, 1, 1000)` = m/10) is exact too. | Compare the rounded target `g2Target` with the later rate. | Task note from TASK-11.3: compare the exact rate, not the rounded target. AC#2/AC#3 (6.2 vs 3.1 met, 3.2 not met) and AC#4 (6.2 vs 3.0 met) hold. | no | n/a |
| D-3 | Verdict text, one line. Met: `G-2 goal met: <later> Major errors per 100 hands in hands 4,001–5,000, at most half your first-1,000 rate of <baseline>.` Not met: `G-2 goal not met: <later> Major errors per 100 hands in hands 4,001–5,000, more than half your first-1,000 rate of <baseline>.` Rates with `toFixed(1)`, en dash U+2013. | Two lines (verdict, then both rates); short `G-2 goal met (3.1 vs 6.2)`. | Names both rates and the rule in plain words; reuses the caption's "first-1,000 rate". | yes | user (Q-1) |
| D-4 | The verdict is the last line inside the Major-error card, `p.stats-g2-verdict[data-met]`, green `#5fd38d` when met and amber `#ffb44c` when not, shown whenever `view.g2Verdict` is present, even when the card shows a message instead of a chart. | Own "G-2 goal" panel above the charts; under the totals line. | The verdict is about Major errors; no locked test sees it (§3). | yes | user (Q-2) |
| D-5 | Both captions keep the goal tag: Major `Dashed line: half your first-1,000 rate (G-2)` (unchanged), BB/100 `Dashed line: break-even (G-3)` (storyboard text). | Both drop the tag (needs 4 locked e2e unlocks). | Matches the storyboard; no locked test changes; "(G-2)" links the line to the verdict. | yes | user (Q-3) |

## 5. Design

### Files to create / modify
- `src/stats/trends.ts` — `G2_VERDICT_HANDS`, `G2Verdict`, `g2Verdict`, `g2VerdictText`, `StatisticsView.g2Verdict`, `statisticsView`, `BB100_GOAL` (Q-3).
- `src/ui/stats/StatisticsScreen.tsx` — the verdict paragraph (Q-2).
- `src/ui/styles.css` — `.stats-g2-verdict` rules.
- `dreams/limit-holdem-trainer/storyboards/Stats.dc.html` — the verdict line (A-7).
- `docs/stats/trends.md` — "G-2 verdict (TASK-11.11)" section, the caption convention, and the Tests list.
- `tests/stats/g2-verdict.acceptance.test.tsx` — new: AC#1–AC#6 at the module and `renderToString` level.
- `tests/stats/trends.test.ts` — unit cases (SPEC-07) and the `:246` edit.
- `e2e/statistics-g2-verdict.spec.ts` — new: App flow 4,999 → 5,000 hands, filter independence, AC#6 captions, axe, request origins, layout at 1280×720.

### Components, interfaces and data
`src/stats/trends.ts` (added):
```ts
/** Stored hands needed before the G-2 verdict is shown (REQ-049.4). */
export const G2_VERDICT_HANDS = 5000;

export interface G2Verdict {
  /** Unhinted Major errors per 100 hands over ordered hands 1–1,000: bbPer100(m, 1, 1000), exact tenths. */
  readonly baseline: number;
  /** The same over ordered hands 4,001–5,000. */
  readonly later: number;
  /** 2 × later Majors ≤ baseline Majors (D-2). */
  readonly met: boolean;
}

/** `ordered` = every stored hand in orderHands order. null when it has fewer than G2_VERDICT_HANDS hands. */
export function g2Verdict(ordered: readonly TrendHand[]): G2Verdict | null;

/** The verdict line (Q-1). */
export function g2VerdictText(verdict: G2Verdict): string;
```
- `StatisticsView` gains `/** Present iff `all` has ≥ G2_VERDICT_HANDS hands (TASK-11.11 A-4). */ readonly g2Verdict?: G2Verdict`.
- In `statisticsView`, the ordered `all` is built once when `all.hands.length ≥ G2_BASELINE_HANDS` and used for both
  `g2Target` and `g2Verdict`. The view spreads `...(verdict && { g2Verdict: verdict })`, both on the early return and on
  the `sitAndGo` return (`trends.ts:528,534`).

`StatisticsScreen` (D-4): inside the Major-error section, after the chart or message,
whenever `view?.g2Verdict` is present:
```html
<p class="stats-g2-verdict" data-met="true">G-2 goal met: 3.1 Major errors per 100 hands in hands 4,001–5,000, at most half your first-1,000 rate of 6.2.</p>
```
CSS: `.stats-g2-verdict { margin: 0; font-size: 14px; font-weight: 600; overflow-wrap: anywhere; }`,
`[data-met='true'] { color: #5fd38d; }`, `[data-met='false'] { color: #ffb44c; }` (the report label colours).

### Rules and algorithms
1. Threshold: `all.hands.length ≥ 5000` (A-2). Below it, `g2Verdict` is absent and nothing renders (AC#1).
2. Order: `orderHands(all)` (A-1). Filters and grouping are not applied (A-5).
3. `baselineMajors = Σ unhintedMajors` over positions 1–1,000; `laterMajors = Σ unhintedMajors` over positions
   4,001–5,000. Hinted decisions are already out of `unhintedMajors` (`trends.ts:161-166`).
4. `baseline = bbPer100(baselineMajors, 1, 1000)`, `later = bbPer100(laterMajors, 1, 1000)`, `met = 2 × laterMajors ≤
   baselineMajors` (D-2).
5. Display: each rate with `toFixed(1)`.
6. Worked examples:
   - 62 and 31 → baseline 6.2, later 3.1, met (62 ≤ 62). AC#2.
   - 62 and 32 → 6.2, 3.2, not met (64 > 62). AC#3.
   - 62 unhinted in the first 1,000; 30 unhinted and 40 hinted in 4,001–5,000 → later 3.0, met (60 ≤ 62). AC#4.
     Counting the hinted ones would give 7.0, not met.
   - 0 and 0 → 0.0, 0.0, met (A-3). 0 and 1 → not met.
   - 5,200 hands with 200 Majors in hands 5,001–5,200 → same verdict as at 5,000 (A-1).

### Error handling and configuration
- No new errors. `g2Verdict` returns null below 5,000 hands and never throws.
- Invalid stored records are skipped by `trendData` before this code (TASK-11.1 A-3).
- No configuration and no persistence. `G2_VERDICT_HANDS` and `G2_BASELINE_HANDS` are constants.

## 6. Behaviour specification

### SPEC-01: No verdict below 5,000 stored hands
- Verifies: AC#1, DoD#1
- Behaviour: Given 4,999 stored hands of mixed kinds (the SPEC-05 data set without its last hand: cash and
  sit-and-go, 6-max and heads-up, some hands with hinted decisions), When `filteredStatisticsView` is built under
  All/All/All and under Cash + Heads-up and rendered by `StatisticsScreen`, Then:
  - `view.g2Verdict` is undefined in both views, and `g2Verdict(orderHands(data))` is null.
  - The HTML contains neither `stats-g2-verdict`, `G-2 goal met` nor `G-2 goal not met`.
  - Adding the 5,000th hand (the last hand of the last-started session) makes `view.g2Verdict` present in both views.
- Verification: acceptance `tests/stats/g2-verdict.acceptance.test.tsx::AC#1 4,999 stored hands of any kind show no G-2 verdict`

### SPEC-02: Met at exactly half
- Verifies: AC#2, DoD#1
- Behaviour: Given 5,000 hands from `statRecords` in five sessions of 1,000, started an hour apart in an order that
  differs from sessionId order (`'7'`, `'2'`, `'9'`, `'4'`, `'5'` × 32), fed to `trendHand` in `shuffled` order, where:
  - the first-started session has 62 unhinted Major decisions (plus 20 hinted Majors);
  - the three middle sessions have 100 unhinted Majors each;
  - the last-started session has 31 unhinted Majors;
  When the view is built under All/All/All and rendered, Then:
  - `view.g2Verdict` equals `{ baseline: 6.2, later: 3.1, met: true }`.
  - The page shows exactly one verdict paragraph with the Q-1 met text, containing `G-2 goal met`, `6.2` and `3.1`.
  - It does not contain `G-2 goal not met`.
  - Feeding the same records sorted by sessionId gives the same verdict (ordering proof).
- Verification: acceptance `tests/stats/g2-verdict.acceptance.test.tsx::AC#2 rates 6.2 and 3.1 show G-2 goal met`

### SPEC-03: Not met just above half
- Verifies: AC#3, DoD#1
- Behaviour: Given the SPEC-02 layout with 32 unhinted Majors in the last-started session, When the view is built and
  rendered, Then:
  - `view.g2Verdict` equals `{ baseline: 6.2, later: 3.2, met: false }`.
  - The page shows the Q-1 not-met text, containing `G-2 goal not met`, `6.2` and `3.2`, and `data-met="false"`.
- Verification: acceptance `tests/stats/g2-verdict.acceptance.test.tsx::AC#3 rates 6.2 and 3.2 show G-2 goal not met`

### SPEC-04: Hinted Majors are excluded
- Verifies: AC#4, DoD#1
- Behaviour: Given the SPEC-02 layout where the first-started session has 62 unhinted Majors and the last-started
  session has 30 unhinted and 40 hinted Major decisions, When the verdict is computed, Then:
  - `g2Verdict(orderHands(data))` equals `{ baseline: 6.2, later: 3.0, met: true }`.
  - The rendered text contains `G-2 goal met` and `3.0`.
  - A control where the same 40 decisions are unhinted gives `later: 7.0, met: false`.
- Verification: acceptance `tests/stats/g2-verdict.acceptance.test.tsx::AC#4 30 unhinted and 40 hinted Majors give 3.0 and the goal is met`

### SPEC-05: The verdict ignores every filter
- Verifies: AC#5, DoD#1
- Behaviour: Given 5,000 stored hands cloned from real pools, fed in `shuffled` order, in these sessions (start order
  differs from id order):

  | Id | Game | Players | Line-up | Hands | Pool |
  |---|---|---|---|---|---|
  | `'7'.repeat(32)` | cash | 6 | Mixed | 1,000 | `cashPool(stake, 3, 6, 'Mixed')` |
  | `'2'.repeat(32)` | sit-and-go | 6 | — | 1,000 | `sitAndGoPool(3, 6)` via `cloneSitAndGo` |
  | `'9'.repeat(32)` | cash | 2 | Mixed | 1,000 | `cashPool(stake, 3, 2, 'Mixed')` |
  | `'4'.repeat(32)` | sit-and-go | 6 | — | 1,000 | `sitAndGoPool(3, 6)` via `cloneSitAndGo` |
  | `'5'.repeat(32)` | cash | 6 | Tough | 1,000 | `cashPool(stake, 3, 6, 'Tough')` |

  - Grades are set with `withGrades`: unhinted Majors in some hands of every session, and exactly 900 records carry at
    least one hinted decision (asserted in the test), some of them hinted Majors.
  - When `filteredStatisticsView` is built with `{tableSize:'heads-up', gameType:'cash', lineUp:'all'}`, Then:
    - `view.hands` is 1,000 (fewer than 5,000) and `view.g2Verdict` is present.
    - `view.g2Verdict` equals the verdict under All/All/All.
    - Both equal an independent recompute: sort the records by session start then hand number, count decisions with
      grade `major` and `hinted === false` in records 1–1,000 and 4,001–5,000, then apply §5 rule 4.
    - The rendered verdict paragraph is byte-identical to the one under All/All/All.
  - The same equality holds for every filter in Table size {All, Heads-up, 6-max, Full ring} × Game type {All, Cash,
    Sit-and-go} × Line-up {All, Mixed, Tough, Soft, Custom}, including the ones with 0 matching hands, and for every
    grouping under Cash + Heads-up.
- Verification: acceptance `tests/stats/g2-verdict.acceptance.test.tsx::AC#5 Cash and Heads-up show the same G-2 verdict as All`

### SPEC-06: One "(G-n)" convention on both captions
- Verifies: AC#6, DoD#1
- Behaviour: Given a view whose Major chart has points with a G-2 target and whose BB/100 chart has points, When it is
  rendered, Then both captions are shown and follow the Q-3 choice:
  - Both keep (D-5): the Major card has `<p class="stats-goal">Dashed line: half your first-1,000 rate (G-2)</p>`
    and the BB/100 card has `<p class="stats-goal">Dashed line: break-even (G-3)</p>`.
  - The test also asserts the rule itself: the Major `stats-goal` caption ends with `(G-2)` and the BB/100 one ends
    with `(G-3)`.
  - `docs/stats/trends.md` records the user's choice with its Q-3 reference.
- Verification: acceptance `tests/stats/g2-verdict.acceptance.test.tsx::AC#6 the Major and BB/100 captions use the same (G-n) convention`

### SPEC-07: Verdict function, view plumbing and rendering rules
- Verifies: AC#1, AC#2, AC#4
- Behaviour: Given synthetic `TrendHand`s (no records; at most 5,200 small objects), the function and view follow these
  rules:
  - `g2Verdict` of 4,999 hands is null; of 5,000 hands it is not null.
  - 0 and 0 Majors → `{0, 0, met: true}`; 0 and 1 → not met (A-3).
  - 62/31 met, 62/32 not met, 63/31 met (62 ≤ 63), 61/31 not met.
  - Hands 5,001–5,200 with 200 Majors do not change the verdict (A-1).
  - A Major in hand 1,001 or hand 4,000 does not count; one in hand 1,000 or 4,001 does (window edges).
  - `statisticsView(data)` with 5,000 hands carries `g2Verdict`; with 4,999 it has no `g2Verdict` key.
  - `statisticsView(few, data)` (500 filtered, 5,000 all) carries the verdict of `data`; `statisticsView(data, few)`
    has none.
  - The verdict is present on both return paths (with and without `sitAndGo`).
  - `g2VerdictText` gives the exact Q-1 texts for the met and not-met examples.
  - Rendering: a view with `g2Verdict` and a `no-hands`, `more-hands` or `points` Major chart shows the verdict
    paragraph once inside the Major section; a view without it, and the loading (`undefined`) and failed (`null`)
    states, show none (A-6).
  - `BB100_GOAL` equals the Q-3 text (the edited `:246` line).
- Verification: unit `tests/stats/trends.test.ts::g2 verdict after 5,000 stored hands`

### SPEC-08: App flow from 4,999 to 5,000 hands
- Verifies: AC#1, AC#2, AC#5, AC#6, DoD#7, DoD#8
- Behaviour: Given the real App, with the SPEC-02 sessions seeded through `seedStoredSessions`, and records through
  `seedStoredRecords` in chunks of 1,000 (4,999 records: the last-started session holds 999 hands):
  - When the user opens Statistics from Home, Then the Major-error region contains no `.stats-g2-verdict`, and no
    `G-2 goal` text is on the page.
  - When the 5,000th record (hand 1,000 of the last-started session) is seeded and the page is reloaded and Statistics
    reopened, Then the Major-error region shows the Q-1 met text with `6.2` and `3.1`.
  - When the user chooses Table size `Heads-up` (0 matching hands; the Major card shows
    `Play your first hand to see trends.`), Then the same verdict text is still visible.
  - When the user chooses Game type `Cash` with Table size `6-max`, the same verdict text is visible.
  - The BB/100 and Major captions follow Q-3 (with Table size All).
  - axe reports zero serious or critical violations on the view with the verdict.
  - Every request URL starts with `http://localhost:4173`.
  - The test passes in Chromium and WebKit.
- Verification: acceptance `e2e/statistics-g2-verdict.spec.ts::Statistics shows the G-2 verdict from 5,000 stored hands whatever the filter`

### SPEC-09: Layout at 1280×720 with default and wide fonts
- Verifies: DoD#7
- Behaviour: Given the SPEC-08 store with 5,000 hands at viewport 1280×720, for the default fonts and the wide-font
  stand-in (copied from `e2e/review-labels.spec.ts:11-15`), When the verdict is scrolled into view, Then:
  - `document.documentElement.scrollWidth ≤ 1280` (REQ-060.1).
  - The verdict's box lies inside the Major-error section's box.
  - The verdict's `scrollWidth ≤ clientWidth`.
- Verification: acceptance `e2e/statistics-g2-verdict.spec.ts::the G-2 verdict fits at 1280x720 with default and wide fonts`

### SPEC-10: Checks, coverage and boundaries
- Verifies: DoD#2, DoD#4, DoD#5, DoD#10
- Behaviour: When the checks run on the branch, they all pass.
  - `npm run lint`, `npm run typecheck` and `npm test` pass with zero errors, and the coverage thresholds hold.
  - `src/stats/trends.ts` imports nothing from `src/ui` or browser APIs (the existing lint boundary).
  - CI is green on `doit/TASK-11.11`.
  - No locked test file changes (`doit.py test-integrity`).
- Verification: command `npm run lint && npm run typecheck && npm test`

### SPEC-11: Documentation
- Verifies: DoD#11, AC#6
- Behaviour: `docs/stats/trends.md` gains a "G-2 verdict (TASK-11.11)" section covering the threshold (A-2), the
  windows and order (A-1), the exact comparison (D-2), filter and grouping independence, the texts (Q-1), the
  placement (Q-2), and the caption convention with the user's choice (Q-3). The BB/100 section's caption text is
  updated, and the Tests list names the new files. The story doc is published to Backlog.md.
- Verification: manual `docs/stats/trends.md` G-2 verdict section and the TASK-11.11 entry in `backlog doc list --plain`

### SPEC-12: Not-applicable DoD items
- Verifies: DoD#3, DoD#6, DoD#9, DoD#12
- Behaviour: These DoD items do not apply to this story:
  - There is no engine, bots or advice change, so the golden-spot suite (run by `npm test`) and the 10,000-hand
    playtest are unaffected.
  - There is no strategy content.
  - No service worker exists yet (no `serviceWorker` in `src/`).
- Verification: command `npm test` (golden-spot suite included); `git diff --stat main -- src/engine src/bots src/advice` is empty

## 7. Edge cases
- 4,999 vs 5,000 stored hands → SPEC-01, SPEC-07, SPEC-08.
- More than 5,000 hands → SPEC-07 (A-1).
- Exactly half (met) and just above (not met) → SPEC-02, SPEC-03, SPEC-07.
- Hinted Majors in either window → SPEC-04, SPEC-02 (hinted in the baseline session).
- Window edges (hands 1,000/1,001 and 4,000/4,001) → SPEC-07.
- Baseline 0 → SPEC-07 (A-3).
- A filter with 0 matching hands, or a Major chart without points → SPEC-05, SPEC-07, SPEC-08.
- Input not in chronological order → SPEC-02, SPEC-05 (`shuffled`, start order ≠ id order).
- Loading or failed read → SPEC-07 (A-6).
- Concurrency and interruption: N/A. It is a pure recompute over data in memory.

## 8. Security considerations
- Trust boundary: stored IndexedDB records are validated by `parseHandRecord` before `trendHand` reads them; invalid
  records are skipped. The counts are integers from validated grades.
- No authn, secrets, injection, logging, new dependencies, randomness or new network use. SPEC-08 checks request
  origins.

## 9. Non-functional
- Cost per view: two passes of 1,000 hands over the ordered `all` that `g2Target` already sorts. No extra sort.
  Speed at 100,000 hands is TASK-11.12; no speed check is added here.
- Test speed:
  - The Vitest acceptance file builds five data sets of about 5,000 cloned records (REVIEW_FOUR clones and 3-hand
    pools), about the size of the existing 3,000-hand acceptance tests. SPEC-07 uses synthetic `TrendHand`s only. No
    loop of 10,000 or more.
  - The e2e seeds 5,000 records in chunks of 1,000 in one test, plus a layout test. It is a behaviour check, not a
    speed check, so it stays in the normal `e2e` run.
- Accessibility: the verdict is plain text in the labelled Major-error region. Its colours are the report label colours
  that already pass axe. axe runs in SPEC-08.
- Layout: SPEC-09 at 1280×720 with wide fonts.

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run dev` → Home → Statistics (with 5,000+ stored hands) → read the verdict, then change Table size, Game type, Line-up and Group by
- New tests:
  - `tests/stats/g2-verdict.acceptance.test.tsx` → SPEC-01..SPEC-06
  - `tests/stats/trends.test.ts` (added cases and the `:246` edit) → SPEC-07
  - `e2e/statistics-g2-verdict.spec.ts` → SPEC-08, SPEC-09
- Judge's end-to-end scenario:
  1. Run `npx playwright test e2e/statistics-g2-verdict.spec.ts e2e/statistics-target.spec.ts e2e/statistics-bb100.spec.ts e2e/statistics-grouping.spec.ts e2e/statistics-lineup.spec.ts e2e/statistics-hardening.spec.ts e2e/statistics.spec.ts e2e/play-money.spec.ts`. All pass in Chromium and WebKit.
  2. Seed 4,999 hands as in SPEC-08 in `npm run dev`, open Statistics: no verdict. Add one hand, reopen: the met text
     with 6.2 and 3.1. Switch every filter: the text does not change. Both captions follow Q-3.

## 11. Open questions
- None. Q-1 to Q-3 were answered with the recommended options (D-3, D-4, D-5); see `doit/TASK-11.11/qa.md`.

## 12. Clarifications log
See `doit/TASK-11.11/qa.md`.
