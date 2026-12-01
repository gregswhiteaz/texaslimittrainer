# Trends: Major errors per 100 hands (REQ-048, TASK-11.1)

The Statistics screen (Home → Statistics) shows how many hands are stored, over how many sessions, and a trend
of the user's Major errors per 100 hands. Everything is read from the stored hand records; nothing is re-graded
and the advice engine is not called.

- `src/stats/trends.ts` (headless): `TrendHand`, `trendHand`, `orderHands`, `majorErrorPoints`,
  `statisticsView`, `countText`, `totalsLine`, `moreHandsMessage`, `pointLabel`, `chartLabel` and the screen's
  fixed texts.
- `src/storage/hand-store.ts`: `trendData()` reads every hand and session in one read-only transaction. Each hand
  comes from its stored trend summary (TASK-11.12, below); a hand without one is validated by `parseHandRecord`
  and reduced to a `TrendHand`. Each session is validated by `parseSessionRecord` and reduced to its `startedAt`.
  An invalid stored value is skipped, with no error shown.
- `src/ui/stats/StatisticsScreen.tsx`: renders a `StatisticsView`. The chart is a hand-written SVG (no chart
  library).

## Per-hand aggregate

`TrendHand { sessionId, handNumber, completedAt, unhintedMajors }`. `unhintedMajors` counts the hand's decision
records graded Major that were not hinted. A fold forced by Leave table has no decision record, so it never
counts (REQ-004.8). A cash-game hand also carries `cash { net, bigBet }` (TASK-11.2, below); a sit-and-go hand
has no `cash` key. A hand read through `trendHand` also carries `dealtIn`, its dealt-in seat count
(`record.seats.length`, TASK-11.4). Later stories add fields (line-up) here.

## Ordering and grouping

1. Hands are ordered by session start, then hand number. A session's start is its record's `startedAt`; if the
   record is missing or invalid, the earliest `completedAt` among its hands. Ties go to the smaller
   `sessionId`.
2. Each complete group of 500 ordered hands is one point; a group may span sessions. The trailing
   `N mod 500` hands form no point (1,200 hands → 2 points, 1–500 and 501–1,000).
3. A point's value is `bbPer100(unhinted Majors in the group, 1, 500)`, the Session Report's per-100 rounding
   (one decimal, half away from zero), shown with one decimal.

## Texts

| Stored hands | Shown in place of the chart                                                |
| ------------ | -------------------------------------------------------------------------- |
| 0            | `Play your first hand to see trends.`                                      |
| 1–499        | `Play <500 − n> more hands to see your first trend point.` (`1 more hand`) |
| 500 or more  | the chart, then `Each point is 500 hands. Lower is better.`                |
| read failed  | `Your statistics could not be loaded.` (no totals line; error logged)      |

- Totals line: `<n> hands over <m> sessions`, singular for 1 (`1 hand over 1 session`), with comma thousands
  separators independent of the browser locale (`1,840 hands over 9 sessions`). Sessions are the distinct
  session ids among the stored hands, so a session with no stored hand is not counted.
- Chart heading `Major errors per 100 hands`. The SVG (`role="img"`) is labelled
  `Major errors per 100 hands, one point per 500 hands: <v1>, <v2>, …`; each point's hover title reads
  `Hands 501–1,000: 1.8`.
- While the read is pending the chart card is `aria-busy` and empty, with no totals line.

## Big bets won per 100 hands (TASK-11.2)

A second chart card, `Big bets won per 100 hands`, plots cash-game hands only. Sit-and-go hands never enter it.

- Per hand: `net = netResult(record)` (`src/table/review.ts`), the user's award shares + returned chips − every
  chip the user put in (blinds included), and `bigBet = record.stake.bigBet`. A rebuy is never part of a hand
  record, so it is never a result.
- Group value: `Σ(net_i / bigBet_i) / n × 100`, computed exactly as `bbPer100(Σ net_i × (L / bigBet_i), L, n)`
  with `L` the least common multiple of the group's big bets, so it rounds exactly like the Session Report's
  BB/100 (`bb100Value`). A group of one session's hands equals that session's report BB/100. Example: +12 at
  $4/$8 and −20 at $10/$20 over 2 hands → `L = 40`, `bbPer100(20, 40, 2)` = 25.0. Every real stake mix has
  `L ≤ 120`. If `L` would exceed `Number.MAX_SAFE_INTEGER` (only a tampered store, TASK-11.14), the value is the
  float sum `v = Σ(net_i / bigBet_i) / n × 100` instead, rounded half away from zero to tenths (0, never −0), so
  the chart always gets a finite value. `gcd` is iterative, so no store can overflow the stack.
- Grouping: the hands in the order above, cash hands only, in complete groups of 500 cash hands. A point's
  `firstHand`/`lastHand` are positions among the cash hands. 1,000 cash + 500 sit-and-go hands → 2 points.
- Plot: the same 400×160 plot, with `hi = max(1, values)` and `lo = min(−1, values)` so 0 is always inside it. A
  dashed line (`stroke-dasharray="6 5"`) marks 0, break-even.

| Cash hands            | Shown in the BB/100 card                                                                                                      |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| 0                     | `No cash-game hands yet.`                                                                                                     |
| 1–499                 | `Play <500 − n> more cash hands to see your first trend point.` (`1 more cash hand`)                                          |
| 500 or more           | `Dashed line: break-even (G-3)`, the chart, then `Each point is 500 cash hands. Above the dashed line means you are winning.` |
| loading / read failed | only the heading (the failure message is in the first card)                                                                   |

- The SVG is labelled `Big bets won per 100 hands, one point per 500 cash hands: +2.7, -1.3`; each point's hover
  title reads `Cash hands 501–1,000: +2.7` (values as on the report tile: `+2.7`, `-1.3`, `0.0`).
- Markers: `p.stats-bb100-message`, `circle[data-bb100-point]`, `line.stats-break-even`, `h2#stats-bb100-title`.

## G-2 target line (TASK-11.3)

Once 1,000 hands are stored, the Major-error chart gets a dashed amber target line at half the G-2 baseline
(REQ-048.3, REQ-048.9).

- Baseline: the unhinted Major errors over the user's first 1,000 hands (`G2_BASELINE_HANDS`) in the order above
  (session start, then hand number). Hinted Majors and forced folds count 0, and hands after the 1,000th never
  change it.
- Target: `g2Target(ordered)` = `bbPer100(m, 2, 1000)`, i.e. m ÷ 20 rounded half away from zero to one decimal
  (62 → 3.1, 63 → 3.2, 0 → 0). The line is drawn at this rounded value. `null` below 1,000 hands.
- Threshold: every stored hand counts (any game type, table size or line-up, hinted or not, forced folds
  included). With 999 or fewer stored hands there is no line and no caption.
- Filters: `statisticsView(data, all = data)` puts the target in `view.g2Target`, computed from `all`, while
  the totals and both charts come from `data`. A filter (TASK-11.4, TASK-11.8) must pass the filtered hands as
  `data` and every stored hand as `all`, so the target never moves with a filter.
- Display: only when the chart plots points. The caption `Dashed line: half your first-1,000 rate (G-2)`
  (`p.stats-goal`) sits above the SVG; the line is `line.stats-target` (`stroke-dasharray="6 5"`, x 0–400).
  The y scale is `max(1, values, target)` so the line stays inside the plot. The SVG label gains
  `. Dashed target line at 3.1`. Without a target the chart markup is unchanged.

## G-2 verdict (TASK-11.11)

Once 5,000 hands are stored, the Major-error card ends with a line saying whether goal G-2 was met (REQ-049.4,
REQ-048.9, REQ-040.3).

- Threshold: `G2_VERDICT_HANDS = 5000` stored hands of any kind, counted like the G-2 target (any game type, table
  size or line-up, hinted or not, forced folds included; invalid records are skipped). With 4,999 or fewer there is
  no verdict and nothing is shown, not even a progress note (A-2).
- Windows: hands 1–1,000 (the G-2 baseline) and 4,001–5,000 of every stored hand in `orderHands` order (session
  start, then sessionId, then hand number). Hands after the 5,000th never move the verdict (A-1).
- Counts: `unhintedMajors` per hand, so hinted Majors never count. `baseline = bbPer100(m1, 1, 1000)` and `later =
bbPer100(m2, 1, 1000)` are exact tenths (m ÷ 10). Met iff `2 × m2 ≤ m1`, the exact comparison, not the rounded
  target line (D-2). A 0 baseline is met only with a 0 later rate (A-3).
- Filters and grouping: `statisticsView(data, all)` sets the optional `view.g2Verdict` from `all`, sharing the
  ordered array of the G-2 target, so neither a filter nor Group by changes it (A-4, A-5).
- Texts (Q-1), rates with one decimal:
  - Met: `G-2 goal met: 3.1 Major errors per 100 hands in hands 4,001–5,000, at most half your first-1,000 rate of
6.2.`
  - Not met: `G-2 goal not met: 3.2 Major errors per 100 hands in hands 4,001–5,000, more than half your first-1,000
rate of 6.2.`
- Placement (Q-2): the last line in the Major-error card, `p.stats-g2-verdict[data-met]`, green (`#5fd38d`) when met
  and amber (`#ffb44c`) when not, also when the card shows a message instead of the chart. Not shown while loading
  or after a failed read (A-6).
- Caption convention (AC#6, Q-3, the user's choice "both keep"): both dashed-line captions carry their goal tag,
  `Dashed line: half your first-1,000 rate (G-2)` and `Dashed line: break-even (G-3)`, as in the storyboard.

## Filters: table size and game type (TASK-11.4)

Two labelled selects sit between the header and the first chart card (`.stats-filters`, 44 px targets, shown only
once the data has loaded):

| Select     | Options (value)                                                              | Default |
| ---------- | ---------------------------------------------------------------------------- | ------- |
| Table size | All (`all`), Heads-up (`heads-up`), 6-max (`6-max`), Full ring (`full-ring`) | All     |
| Game type  | All (`all`), Cash (`cash`), Sit-and-go (`sit-and-go`)                        | All     |

- `filterTrendData(data, filter)` in `src/stats/trends.ts` keeps the matching hands in input order, with
  `sessionStarts` unchanged; it returns `data` itself for All / All. Both filters apply together (AND).
- Table size is the session's, not the hand's: the largest `dealtIn` among the session's stored hands, mapped
  through `referenceSizeOf` (REQ-005.4: 2 → Heads-up, 3–7 → 6-max, 8–10 → Full ring). A sit-and-go that started
  6-handed stays 6-max after players bust down to heads-up. Hands without `dealtIn` match only All.
- Game type: Cash iff the hand has `cash`, otherwise Sit-and-go.
- The App keeps the loaded `TrendData` and recomputes `statisticsView(filterTrendData(data, filter), data)` on
  every change. So the totals line, both charts and their messages (including `Play your first hand to see
trends.` and `0 hands over 0 sessions` when nothing matches) come from the matching hands, while the G-2 target
  comes from every stored hand. The BB/100 chart stays cash-only, so Sit-and-go shows `No cash-game hands yet.`
- The selection is not remembered: every opening of Statistics starts at All / All.
- Unknown values (TASK-11.13 A-1): a Table size, Game type or Line-up select value that is not one of its option
  ids (only possible by editing the DOM) counts as All. `filterOption(options, value)` in `src/stats/trends.ts`
  maps it where the value enters, in `StatisticsScreen`'s `onChange`, and keeps the other filters. The select then
  shows All. `filterTrendData` is unchanged.
- The App computes every view through `filteredStatisticsView(data, filter, grouping)`, which is
  `statisticsView(filterTrendData(data, filter), data, grouping)`. Its loaded `stats` state always holds `data`,
  and the loading or failed state has none (TASK-11.13 D-3).

## Grouping: every 500 hands, session or day (TASK-11.5)

A third select, **Group by**, follows Game type in `.stats-filters`. Its options, in REQ-048.1 order, are Every 500
hands (`hands`, the default), Session (`session`) and Day (`day`). The Stats storyboard's old `Every 100 hands`
default was corrected to Every 500 hands. The grouping applies to both trend charts and keeps the filters, and a
filter change keeps the grouping: the App recomputes `statisticsView(filterTrendData(data, filter), data,
grouping)`. Grouping and filters are not remembered: every opening of Statistics starts at Every 500 hands and
All / All.

- Every 500 hands: exactly the behaviour above. Its points carry no `group` key.
- Session: one point per session in the filter that has a stored hand, in session start order (`orderHands`: the
  session record's `startedAt`, else its earliest `completedAt`). Sessions are numbered 1…k within the current
  filter, and the label's date is the start's local day.
- Day: one point per local calendar day on which a hand in the filter was completed, ascending. Each hand counts on
  the local date of its own `completedAt`, so a session that runs past midnight is split across two days. "Local"
  is the time zone of the device viewing Statistics (`localDay`, plain `Date` getters). Records store UTC only.
  The day-grouping Vitest files (`trend-grouping.acceptance.test.tsx`, `trends.test.ts`) call
  `pinTimeZone('Pacific/Kiritimati')` (`tests/support/time-zone.ts`, UTC+14, no DST), so a UTC-date day key
  fails `npm test` even on a UTC machine such as CI. No global `TZ` is set.
- No minimum group size (REQ-048.10): a 12-hand session is a point. With no hands in the filter the Major card
  shows `Play your first hand to see trends.`
- Values use the same formulas: Major is `bbPer100(unhinted Majors, 1, n)` per group, BB/100 is `bb100Value` of the
  group's cash hands. A group without cash hands has no BB/100 point. With no cash hands the card shows
  `No cash-game hands yet.`, otherwise Session and Day plot from the first cash hand: the `Play n more cash hands`
  message is per-500 only (Q-1).
- Points under Session and Day carry `group` (`{kind:'session',number,day}` or `{kind:'day',day}`). `firstHand` and
  `lastHand` are positions in the groups' concatenated hands (cash hands for BB/100).
- The G-2 target is unchanged: computed from all stored hands, shown whenever the Major chart has points.

| Item              | Session                                                                                | Day                                                                                |
| ----------------- | -------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Major point title | `Session 3, 10 Nov 2026: 4.2`                                                          | `10 Nov 2026: 4.2`                                                                 |
| BB/100 title      | `Session 3, 10 Nov 2026: +1.5`                                                         | `10 Nov 2026: -0.8`                                                                |
| Major label       | `Major errors per 100 hands, one point per session: …`                                 | `…, one point per day: …`                                                          |
| BB/100 label      | `Big bets won per 100 hands, one point per session: …`                                 | `…, one point per day: …`                                                          |
| Major note        | `Each point is one session. Lower is better.`                                          | `Each point is one day. Lower is better.`                                          |
| BB/100 note       | `Each point is one session's cash hands. Above the dashed line means you are winning.` | `Each point is one day's cash hands. Above the dashed line means you are winning.` |

Dates read `D Mon YYYY` in fixed English (`dayText`), independent of the browser locale.

## Filter: line-up (TASK-11.7)

A fourth select, **Line-up** (`#stats-line-up`), sits between Game type and Group by in `.stats-filters`. Its
options are All (`all`, the default), Mixed, Tough, Soft and Custom, whose values are the stored `LineUpName`s.

- It is the `lineUp` field of `TrendFilter` (`LineUpFilter`), applied in `filterTrendData`. A missing `lineUp`
  means All, so `ALL_TRENDS` (`lineUp: 'all'`) and an older `{tableSize, gameType}` literal both return `data`
  itself when the other filters are All.
- A hand matches by its own stored `lineUp` (`HandRecord.lineUp`, copied by `trendHand`), not by the session
  record. Every hand of a session carries the same name. Custom is one bucket: any table where a bot's style was
  changed from the preset. A `TrendHand` without `lineUp` (synthetic input only) matches only All.
- It combines with Table size and Game type by AND and works under every grouping. The totals line, both charts
  and their messages come from the matching hands, so a line-up with no hands shows `Play your first hand to see
trends.` and `0 hands over 0 sessions`.
- The G-2 target is still computed from every stored hand.
- The selection is not remembered: every opening of Statistics starts at Line-up All.

## Sit-and-go results (TASK-11.9)

A third card, `Sit-and-go results`, after "Big bets won per 100 hands" (REQ-048.5). It has one row per plotted
Major-error point under the current grouping and filters (`StatisticsView.sitAndGo`, `SitAndGoRow`).

- Finishes: `trendData()` reads `finishes` (sessionId → `finishingPosition`) from every valid stored session record
  that has one, with or without `endedAt`. A paused or running sit-and-go has none and is not counted (A-1). An
  invalid record (e.g. a tampered `finishingPosition: 0`) is skipped by `parseSessionRecord`. `filterTrendData`
  passes `finishes` through.
- A sit-and-go counts in the group holding its last hand among the filtered hands in `orderHands` order (A-2). A
  sit-and-go whose hands are all filtered out, or a finish whose session has no stored hand, is never shown.
- Every 500 hands: only complete groups have rows, so a sit-and-go ending in the trailing remainder is not shown
  yet (A-3). Session: the session's own row. Day: the local day of its last hand.
- Average: `bbPer100(Σ positions, 100, count)`, the exact mean rounded half away from zero to tenths, shown with
  one decimal, e.g. (2+4+2)/3 → `2.7` (A-4). A group with none shows `—` and `0`.
- Texts: column headers `Group`, `Average finish` and `Sit-and-gos`; the group label (`groupLabel`) is
  `Hands 501–1,000`, `Session 2, 12 Nov 2026` or `12 Nov 2026`; the note below the table is
  `Lower is better. 1.0 means you won every sit-and-go.` No players column, since a group can mix table sizes
  (A-5).
- Hide rule: the card (and the `sitAndGo` key) is present iff the Major chart has points and a filtered hand is not
  cash (A-6). So it is absent with no hands, with 1–499 hands per 500, with only cash hands, and under Game type
  Cash.

## Style stats (TASK-11.8)

The last section on the screen, `Style stats in healthy range (goal: 4 of 5)` (REQ-049.1, 049.2), after the BB/100
and Sit-and-go cards (`StatisticsView.style`, `src/stats/style-summary.ts`).

- Counts: `trendHand` adds `style: handStyleCounts(record, record.userSeat)` (TASK-7.12) to each hand when the
  source carries `userSeat`, `seats`, `actions`, `board` and `result`, which every stored `HandRecord` does (D-1,
  A-3). Filter changes stay a pure recompute over the hands in memory; there is no extra read and no format change.
- Window: the most recent `STYLE_WINDOW = 1000` of the filtered hands in `orderHands` order (session start, then
  sessionId, then hand number), or all of them when there are fewer (A-1). `styleSummary` sums their `style` with
  `addStyleCounts`; a hand without `style` (synthetic input only) adds nothing but still takes its place.
- Table size: the block's ranges are those of the chosen reference size. Sessions of 3–5 or 7 players count in
  6-max and 8–9 in full ring, as the Table size filter maps them (A-2). Game type and Line-up narrow the hands;
  Group by does not change the section (A-6).
- Rows: `styleRows(reference, counts)` in `healthy-ranges.ts`, the same code the Session Report's `styleSection`
  uses (D-2): values in tenths (`25.0%`, `—` for a zero denominator), the range (`healthy 20–28%`) and the label
  (`in range`, `too high`, `too low`, `not enough data`) in the report's colours (`RANGE_LABEL_KEYS`). Five tiles
  in one row, a caption above (`6-max · last 1,000 hands`, `· last 1 hand`, `· no hands`) and the count line
  below: `<k> of 5 in range (goal: 4)`, where `—` never counts.
- Table size All (TASK-11.10): one block per reference size with at least one hand in the filter, in the order
  Heads-up, 6-max, Full ring (`STYLE_SIZE_ORDER`); sizes with no hands get no block. A hand's block is its
  session's reference size, found by `filterTrendData(data, { ...filter, tableSize: size })`, so Game type and
  Line-up narrow every block and the All block for a size equals that size's single-size view (A-1). Each block has
  its own window, the most recent 1,000 of that size's hands (`windowBlock`, A-2), its own ranges and its own count
  line. A session of unknown size is in no block (A-3). When no size has a hand, the section shows the heading and
  `No hands yet for these filters.` (`STYLE_NO_HANDS`) with no block (Q-2). Every block, in both modes, is a
  `<div class="stats-style-block" data-reference="…">`; blocks stack vertically with a 1px `#2a2f37` divider and 16px
  of space between them (Q-1).
- Presence: `filteredStatisticsView` always sets `style`; `statisticsView` leaves it out. The section is not drawn
  while loading or after a failed read (A-4, A-7).

## Stored trend summaries (TASK-11.12)

Statistics reads small per-hand summaries instead of the full hand records (about 6 KB each), so it opens quickly
with 100,000 stored hands (REQ-055.5).

- Format (`src/stats/trend-summary.ts`): chunk records in the existing `meta` store (no new store, DB version
  still 5), under the key `['trendSummary', sessionId, chunk]` with `chunk = floor((handNumber - 1) / 500)`
  (`SUMMARY_CHUNK`). A chunk is `{ version: 1, sessionId, chunk, hands }`. `hands` holds up to 500 rows in strictly
  ascending `handNumber`. Each row is the hand's `TrendHand` without `sessionId`: `handNumber`, `completedAt`,
  `unhintedMajors` and, when present, `dealtIn`, `lineUp`, `style` and `cash`.
- Validation: `parseTrendSummary` checks every field (version, hand numbers inside the chunk's range, ISO dates,
  counts, `dealtIn` 2–10, a known line-up, all 8 style counts, `cash.bigBet` ≥ 1) and drops unknown keys. A chunk
  that fails, or has another version, is treated as missing.
- Write with the hand: `add` writes the hand, its summary row and the session update in one strict readwrite
  transaction over `hands`, `meta` and `sessions`. The row is put only after the hand's `add` succeeds, by a `get`
  then `put` of its chunk (`withRows`). If building the row throws, the hand is saved without a summary. A duplicate
  hand aborts the whole transaction, so no summary changes.
- Read and backfill: `trendData()` reads the hand keys, the sessions and the `meta` values (non-summary keys fail
  validation and are ignored). A hand with a valid summary row is never read in full. Only a hand without one is
  read with `get` and summarised through `trendHand(parseHandRecord(…))`; an invalid full record is skipped and
  read again on the next open. Rows whose hand does not exist are ignored, and hands come back in key order, so the
  result equals the old full-record read. The new rows are then saved in a separate strict transaction over
  `meta`, merged with `get` then `put`, without delaying the result. A failed save is ignored and retried on the
  next open. Existing hands (from older builds) are summarised the first time Statistics opens.
- Versioning: any change to `trendHand` must bump `TREND_SUMMARY_VERSION`, so that old chunks are rebuilt from the
  full records.
- Chart scales: `majorScaleMax` and `bb100Scale` (`src/stats/trends.ts`) find the charts' ranges by a loop. Spreading
  about 150,000 Session or Day points into `Math.max`/`Math.min` threw `RangeError: Maximum call stack size exceeded`.

## Speed (TASK-11.12)

Measured on 2026-11-30 on an Apple M4 Pro with Playwright Chromium 159.0.8154.6. The seed was 100,000 hands over 400
sessions (2, 6 and 10 players, cash and sit-and-go, all three line-ups), and each open was timed from the
Statistics click until the totals, both charts, 3 style blocks, the sit-and-go table and the G-2 verdict were all
present.

| Measure                                                    | Before              | After                |
| ---------------------------------------------------------- | ------------------- | -------------------- |
| First open of raw-seeded hands (summaries built and saved) | –                   | 2,686 ms             |
| Open, p95                                                  | 3,586 ms (12 opens) | 233.8 ms (200 opens) |
| Open, median                                               | 3,303 ms            | 227.2 ms             |
| Open, min / max                                            | 3,114 ms / –        | 223.4 ms / 246.9 ms  |

The check is opt-in (`npm run e2e:slow`, Chromium only). It fails when the p95 is over 2,000 ms; set
`STATS_OPEN_LIMIT_MS` to try another limit (for example `1` to see it fail).

## Tests

- `tests/stats/trends.test.ts`, `tests/stats/trends.acceptance.test.ts`: ordering, grouping, counts, texts,
  hinted Majors and a forced fold.
- `tests/stats/trend-view.acceptance.test.tsx`: 3,000 in-memory records over 9 sessions render 6 points
  recomputed by the test.
- `tests/storage/trend-data.test.ts`: the store read skips invalid values and carries each cash hand's net.
- `tests/stats/bb100.acceptance.test.tsx`: BB/100 points recomputed from mixed-stake cash records, sit-and-go
  hands excluded, the break-even line, a session's value equal to its report, and the messages. Records are
  clones of a few really played hands (`cashPool`, `sitAndGoPool`, `cloneRecords` in
  `tests/support/stat-records.ts`).
- `tests/ui/statistics.acceptance.test.tsx`, `tests/ui/home-statistics.acceptance.test.tsx`: screen and Home
  entry markup.
- `e2e/statistics.spec.ts` (every push, Chromium and WebKit): Home → Statistics → Home, the empty state and
  1,840 seeded hands, axe, same-origin requests. `e2e/statistics-bb100.spec.ts`: the BB/100 card for 1,000 cash
  and 500 sit-and-go seeded hands, and the no-cash state. `e2e/statistics-target.spec.ts`: the G-2 caption and
  target line for 1,000 seeded hands.
- `tests/stats/g2-target.acceptance.test.tsx`: the 999/1,000 threshold, the 3.1 target recomputed from the
  records, and the target under game-type, table-size and line-up filters (`statisticsView(filtered, all)`).
- `tests/stats/trend-filters.acceptance.test.tsx`: the filter options and defaults, table size by session size,
  sit-and-go points, totals, play-more and no-hands messages, cash-only BB/100 and the G-2 target under every
  filter. `e2e/statistics-filters.spec.ts`: changing both selects in the browser, axe, same-origin requests.
- Opt-in (`TLH_SLOW_TESTS=1`): `tests/storage/trend-data-3000.acceptance.test.ts` (`npm run test:slow`) reads
  3,000 stored hands through the store; `e2e/statistics-speed.spec.ts` (`npm run e2e:slow`) checks the 6th point
  of 3,000 stored hands shows within 1,000 ms of clicking Statistics. The 100,000-hand check is below.
- `tests/stats/trend-grouping.acceptance.test.tsx`: the Group by options and default, 9 per-session points and 4
  per-day points (one session past midnight) recomputed from the records, grouping under a filter, a 12-hand
  session, the zero-hand message, the storyboard, and per-session BB/100 equal to each cash session's report.
  `e2e/statistics-grouping.spec.ts`: the App flow in a fixed time zone with axe and same-origin requests.
- `tests/stats/trend-lineup.acceptance.test.tsx`: the Line-up options, default and position, Custom totals and
  points recomputed from the records, Mixed with 6-max together, the Soft empty state under every grouping and the
  G-2 target under every line-up. `e2e/statistics-lineup.spec.ts`: the App flow with axe, reset on reopening and
  same-origin requests.
- `tests/stats/trend-order.acceptance.test.tsx` (TASK-11.13): shuffled input (`shuffled` in
  `tests/support/stat-records.ts`) gives the sorted-order view under every grouping, and a session without a
  record orders by its earliest `completedAt`.
- `tests/support/time-zone.ts`: `pinTimeZone`, used by the two day-grouping Vitest files.
- `e2e/statistics-hardening.spec.ts` (TASK-11.13): the App shows the all-hands G-2 target under all 12 Table size
  × Game type filters and after a Group by change, and a DOM-edited unknown filter value counts as All.
- `e2e/statistics-speed.spec.ts` (opt-in): the speed check stops its timer when the 6th point is visible
  (non-empty box, not hidden), checked on DOM mutations and animation frames.
- `tests/stats/sit-and-go-results.acceptance.test.tsx` (TASK-11.9): per-500, per-session and per-day rows, the Cash
  filter, edge rules, labels and rounding. `tests/storage/sit-and-go-results-3000.acceptance.test.ts` (normal
  suite): 3,000 stored hands with 12 ended sit-and-gos recomputed from the raw stored values.
  `e2e/statistics-sit-and-go.spec.ts`: the card in the browser with axe and same-origin requests.
- `tests/stats/style-summary.acceptance.test.tsx` (TASK-11.8): the most recent 1,000 of 1,500 6-max hands, the
  label boundaries, the count line, fewer than 1,000 hands, no flop seen, every game type × line-up at 6-max and
  zero hands, all recomputed from the records. `tests/stats/trends.test.ts`: style counts on trend hands and the
  presence rules. `e2e/statistics-style.spec.ts`: the App flow with axe and same-origin requests (under All, one
  6-max block since TASK-11.10), and the tiles in one row at 1280×720 with default and wide fonts.
- `tests/stats/style-by-size.acceptance.test.tsx` (TASK-11.10): under All, a 6-max and a Full ring block (and a
  Heads-up block once played) in order with their own ranges and count lines, a 1,000-hand window per size, and 4-
  and 6-player sessions in one 6-max block, all recomputed from the records with `tests/support/style-expect.ts`.
  `tests/stats/trends.test.ts`: `styleBlocks` order and omission, Game type and Line-up narrowing under All, and the
  empty note. `e2e/statistics-style-sizes.spec.ts`: the App flow under All with axe and same-origin requests, and
  the blocks at 1280×720 with default and wide fonts.
- `tests/stats/g2-verdict.acceptance.test.tsx` (TASK-11.11): no verdict at 4,999 hands, met at 6.2/3.1, not met at
  6.2/3.2, hinted Majors excluded, the same verdict under every filter and grouping recomputed from the records, and
  the caption convention. `tests/stats/trends.test.ts`: windows, edges, the exact comparison, view plumbing and
  rendering. `e2e/statistics-g2-verdict.spec.ts`: the App flow from 4,999 to 5,000 stored hands, filters, axe,
  same-origin requests, and the layout at 1280×720 with default and wide fonts.
- TASK-11.12: `tests/stats/trend-summary.test.ts` (chunk rules and validation),
  `tests/storage/trend-summary.acceptance.test.ts` (summary written with each hand, a summarised read that skips the
  full records, damaged chunks rebuilt, and 1,500 mixed hands equal to the full-record recompute for all 60 filters
  × 3 groupings), `tests/stats/chart-scale.test.ts` and `tests/ui/statistics-scale.acceptance.test.tsx` (150,000
  points). Opt-in: `tests/storage/trend-summary-100k.acceptance.test.ts` (`npm run test:slow`, the same equality at
  100,000 hands) and the 100,000-hand, 200-open timing test in `e2e/statistics-speed.spec.ts` (`npm run e2e:slow`).
  Its pure helpers are in `tests/support/statistics-speed.ts`, and their failure output is tested on every push
  in `tests/support/statistics-speed.test.ts`.
