# Spec: TASK-3.14 — See an opponent's observed VPIP, PFR and aggression on hover or tap

Status: READY (approved 2026-11-29, autopilot)
Task: TASK-3.14 · Parent/epic: TASK-3 (Play hands at the table) · Requirements: REQ-031 (031.1–031.4), REQ-045.3, REQ-045.6 · Dream: limit-holdem-trainer

## 1. Summary
Hovering over a bot's seat (mouse) or tapping it (touch) opens a small stats panel inside the seat. The panel
shows that bot's VPIP, PFR and aggression observed this session and "over N hands". The values come from the
session's existing per-bot-id observed counts (TASK-8.1 `countObserved`, built with the E07-S08 shared
style-stat functions from each completed hand). Below 10 hands every value shows "—". A replacement bot has a
new bot id, so it starts at 0 hands. The panel closes when the mouse leaves the seat, or after a tap anywhere
outside the seat.

## 2. Scope
- In scope:
  - `src/table/opponent-stats.ts` (new): pure `opponentStats(table, counts, seat)` that builds the panel's view.
  - `src/ui/table/useTableSession.ts`: also return the observed counts as render state (D-2).
  - `src/ui/table/Table.tsx`: `TableView` gets an optional `observed` prop and the open-panel state. Bot seats
    get pointer handlers and render the panel. `Table` passes the hook's counts through.
  - `src/ui/styles.css`: panel styling.
  - `src/table/session-record.ts`: persist and restore the two postflop counts, so aggression survives a resume.
    Approved by Q-1 (option a).
  - Test-only: `e2e/support/table-scenes.tsx` and `e2e/support/table-harness-bundle.ts` get stats scenes.
    New tests are added, and one locked e2e helper is amended (Approved by Q-1; the orchestrator runs the
    TASK-8.6 unlock before build, §10).
- Not doing:
  - Keyboard access and focusable seat targets. TASK-3.17 AC#1/AC#5 owns "every bot seat's stats target" as a
    native, Tab-reachable 44 × 44 px button. This story adds no `<button>`, `tabindex` or ARIA state to seats,
    so locked tests that count table buttons stay valid (`tests/ui/table.acceptance.test.tsx:31`,
    `e2e/table.spec.ts:18-19,156-160`).
  - WTSD / W$SD in the panel. Stats for the user's own seat. Stats across sessions. Healthy-range labels.
  - Any change to `src/engine`, `src/bots`, `src/advice`, `src/stats` or `src/playtest`.
  - Changing `countObserved`, `userObservedSnapshot`, the hint or the grade snapshot.
  - Rebuilding counts from IndexedDB hand records at runtime (the in-memory counts are derived from the same
    `CompletedHand` the record is written from; §3).
- Scope budget: files=12, lines=700

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | "Observed hands" = finished hands this session that the bot (by bot id) was dealt into, i.e. `StyleCounts.handsDealt`. A hand in progress is not counted until it finishes. | yes | That is how `countObserved` counts (`src/table/session.ts:672-680`) and what "over N hands" means in REQ-031.1. | Count the hand in progress |
| A-2 | With 10 or more hands, a value whose own denominator is 0 still shows "—". For example, a bot with no postflop bet, raise or call shows "Aggression —" (REQ-045.6). | yes | `formatStat` already maps null to `NO_STAT` (`src/stats/style-stats.ts:118-124`). | Show 0% |
| A-3 | A mouse click (or tap) on a seat whose panel is open from hovering pins it, so it behaves like a tap-opened panel. A tap or click on a seat whose panel is already pinned closes it. Only one panel is open at a time. Hovering another seat moves the panel there. | yes | One state machine for mouse and touch, and no flicker on desktop clicks. | Clicks do nothing with a mouse |
| A-4 | Hover handling (open on enter, close on leave) only reacts to `pointerType !== 'touch'`. Touch browsers fire `pointerleave` right after `pointerup`, which would close a tapped panel at once. | yes | The standard Pointer Events behaviour. | `mouseenter`/`mouseleave` |
| A-5 | The panel is available whether or not "Show opponent styles at the table" is on (REQ-050.3 hides style labels only). | yes | REQ-031 has no setting. | Hide the panel with the labels |
| A-6 | The panel is a child of the seat `<li>`, absolutely positioned just below the seat's content with a z-index above the felt and other seats. The pointer over the panel still counts as inside the seat. | yes | Keeps hover-leave semantics trivial and needs no portal. | Portal / popover API |
| A-7 | "over 1 hand" (singular) for exactly one hand; "over N hands" otherwise, including "over 0 hands". | yes | Same rule as Home's Resume line (`src/table/table-view.ts:72-76`: `'1 hand'`). | Always "hands" |

## 3. Current system
- Observed counts already exist, keyed by per-session bot id: `ObservedCounts = Record<botId, StyleCounts>`
  (`src/table/session.ts:665-668`). `countObserved` adds each finished hand for every dealt-in bot by the id it
  had in that hand, using `handStyleCounts` (`src/table/session.ts:672-680`). The current bot of a seat is
  `table.botIds[seat]` (`src/table/session.ts:445`). A replacement gets `nextBotId` at `nextHand`
  (`src/table/session.ts:627-641`), so **AC#4's "keyed by bot id, not seat" is already true of the data**. The
  TASK-6.8 note about the name being identity predates bot ids (TASK-8.1).
- `useTableSession` holds the counts in a ref that "never change[s] what is rendered" and updates it when a hand
  is done (`src/ui/table/useTableSession.ts:183-184`, `:254-256`). It exposes only an `observedCounts()`
  getter (`:324`).
- Shared stat functions: `styleStats` (aggression = bets+raises ÷ (bets+raises+calls), postflop only;
  `src/stats/style-stats.ts:108-116`), `formatStat` / `NO_STAT` (`:118-124`, whole-number `33%`, "—"), and
  `STYLE_STAT_NAMES` labels `VPIP`, `PFR`, `Aggression` (`src/stats/healthy-ranges.ts:15-21`).
- Hand records carry `seats[].botId`, `actions`, `board` and `result` (`src/table/hand-record.ts:32-37`,
  `:74-106`). These are copied from the same `CompletedHand` that `countObserved` reads, so
  `styleCounts(records filtered by botId)` equals the in-memory counts. `e2e/observed-resume.spec.ts:110-126`
  already recomputes counts from records this way.
- Resume: the session record stores only `hands`, `vpipHands` and `pfrHands` per bot
  (`src/table/session-record.ts:36-45`, `:107-122`). `restoreObserved` sets the postflop counts to 0
  (`:288-301`, TASK-8.6 A-5). So after a resume, aggression would cover only post-resume actions while "over N
  hands" includes pre-pause hands. Resolved by D-4 (Approved by Q-1).
- Seat rendering: `Seat` in `src/ui/table/Table.tsx:118-163`. Bot seats are `<li data-seat>` with
  `[data-part="name"]`, `[data-part="style"]` and `[data-part="stack"]`. `TableView` is presentational
  (`:238-371`) and currently has no hooks. `Table` wires the hook (`:389-529`).
- Tests: Vitest in the `node` environment, with UI tests rendered via `renderToString`
  (`tests/ui/opponent-styles.acceptance.test.tsx`). Interaction is covered by Playwright in Chromium and WebKit
  (`playwright.config.ts:13-16`). Scripted scenes go through `e2e/support/table-scenes.tsx` +
  `openTableScene` (`e2e/support/table-harness-bundle.ts:275-299`). The live table goes through
  `openRecordsHarness` + `playToResult` (`e2e/hint-observed.spec.ts`). axe goes through
  `expectNoSeriousAxeViolations` (`e2e/support/axe.ts`).
- Headless helpers: `playSession` / `playHand` (`tests/support/session-play.ts`), `withFinalStacks` /
  `KINGS_SHOWDOWN` (`tests/support/table-scenarios.ts:239-252`), and `handWrite(...).record`
  (`src/table/session-record.ts`).
- Existing code to reuse:
  - `src/table/session.ts` → `ObservedCounts`, `countObserved`, `table.botIds` (no new counting code).
  - `src/stats/style-stats.ts` → `styleStats`, `formatStat`, `NO_STAT`, `styleCounts` (tests' recompute).
  - `src/stats/healthy-ranges.ts` → `STYLE_STAT_NAMES` for the three labels.
  - `tests/support/session-play.ts` → `playSession` for the 20-hand scripted session.
  - `tests/support/table-scenarios.ts` → `withFinalStacks`, `KINGS_SHOWDOWN` for the replacement scene.
  - `e2e/support/axe.ts`, `e2e/support/table-harness-bundle.ts` → scenes, harness, axe.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | Panel values come from the session's in-memory `ObservedCounts` via `table.botIds[seat]`. Nothing is read from IndexedDB. | Query the hand store per hover | Same numbers (§3), synchronous, no I/O failure path. | no | n/a |
| D-2 | `useTableSession` also returns `observed: ObservedCounts` as React state. It is set to the new counts whenever the ref is updated, so an open panel shows the just-finished hand while "Hand over" is on screen. react-hooks lint stays clean with no disable comments (e.g. set from a callback/microtask, not synchronously in the effect body). `observedCounts()` stays as is. | Read the ref during render (stale by one hand; lint `refs` rule) | Correct live values. | no | n/a |
| D-3 | Pointer-only interaction in this story; keyboard targets are left to TASK-3.17. | Add a native button per seat now (breaks 2 locked button-count tests; duplicates TASK-3.17) | TASK-3.17 explicitly owns seat stats targets. | no | n/a |
| D-4 | Persist `postflopAggressive` and `postflopCalls` in each session-record `observed` entry. Both are always written, read as 0 when absent (older records still load), and validated as whole numbers ≥ 0. | (b) Keep format and accept post-resume-only aggression; (c) rebuild counts from stored hand records on resume | Aggression and "over N hands" then cover the same hands after a resume; backward compatible; one locked e2e helper amended under TASK-8.6. | yes | Approved by Q-1 (option a, autopilot 2026-11-29) |
| D-5 | Panel text: four lines `VPIP 25%` / `PFR 15%` / `Aggression 40%` / `over 20 hands` (labels from `STYLE_STAT_NAMES`, `NO_STAT` "—" when there isn't enough data, "over 1 hand" singular per A-7). Accessible name `"<Name>'s stats"` (e.g. "Ben's stats"); no visible title. | (b) Add a title line "Ben this session"; (c) one line "VPIP 25% · PFR 15% · Agg 40% · over 20 hands" | Reuses the existing stat labels and formatter; compact enough for a seat. | yes | Approved by Q-2 (autopilot 2026-11-29; listed for the user's review) |

## 5. Design

### Files to create / modify
- `src/table/opponent-stats.ts` — new: `MIN_OBSERVED_HANDS`, `OpponentStatsView`, `opponentStats`.
- `src/table/session-record.ts` — `SessionRecordObserved` gets optional `postflopAggressive` and
  `postflopCalls`. These are written by `observedEntries`, validated by `observedField` and read by
  `restoreObserved` (D-4).
- `src/ui/table/useTableSession.ts` — return `observed` state (D-2).
- `src/ui/table/Table.tsx` — `TableViewProps.observed?`, open-panel state, `Seat` pointer handlers and panel
  markup, `Table` passes `observed`.
- `src/ui/styles.css` — `.seat-stats` panel styles.
- `e2e/support/table-scenes.tsx` — stats scenes, built lazily, with an `observed` per scene.
- `e2e/support/table-harness-bundle.ts` — add the new scene names to `TableScene`.
- `e2e/observed-resume.spec.ts` — locked (TASK-8.6). Its expected-entries helper (`:124-125`) adds the two new
  fields (D-4 amendment only; unlocked under TASK-8.6 by the orchestrator before build).
- `tests/table/observed-record.test.ts` — unit expectations (`:44-45`) gain the two fields (D-4).
- `tests/table/opponent-stats.acceptance.test.ts` — new (SPEC-01..04).
- `tests/table/opponent-stats.test.ts` — new (SPEC-07, SPEC-08).
- `e2e/opponent-stats.spec.ts` — new (SPEC-01..06, SPEC-09).

### Components, interfaces and data
```ts
// src/table/opponent-stats.ts
export const MIN_OBSERVED_HANDS = 10;
export interface OpponentStatsView {
  readonly seat: SeatNumber;
  readonly name: string;          // the seat's current bot name
  readonly hands: number;         // counts[botIds[seat]]?.handsDealt ?? 0
  readonly vpip: string;          // e.g. "VPIP 25%" | "VPIP —"
  readonly pfr: string;           // e.g. "PFR 15%"  | "PFR —"
  readonly aggression: string;    // e.g. "Aggression 40%" | "Aggression —"
  readonly handsText: string;     // "over 20 hands" | "over 1 hand" | "over 0 hands"
}
/** null for the user's seat or a seat not at the table. Never throws. */
export function opponentStats(
  table: TableState, counts: ObservedCounts, seat: SeatNumber,
): OpponentStatsView | null;
```
- `TableViewProps.observed?: ObservedCounts` (default `{}`). `TableView` holds
  `open: { seat: SeatNumber; via: 'hover' | 'tap' } | null` (initially null, so server-rendered markup is unchanged).
- Panel markup (inside the bot seat `<li>`, only while open):
  `<div class="seat-stats" role="group" aria-label="<Name>'s stats" data-part="stats">` containing
  `<span data-part="stats-vpip">`, `<span data-part="stats-pfr">`, `<span data-part="stats-aggression">` and
  `<span data-part="stats-hands">`, each on its own line, with the exact strings of D-5 (e.g. `VPIP 25%`, `PFR 15%`, `Aggression 40%`,
  `over 20 hands`).
- `useTableSession` return type gains `observed: ObservedCounts`.

### Rules and algorithms
- `opponentStats`: `id = table.botIds[seat]`. `c = id === undefined ? EMPTY_STYLE_COUNTS : counts[id] ?? EMPTY_STYLE_COUNTS`.
  If `c.handsDealt < MIN_OBSERVED_HANDS`, every value is `NO_STAT`. Otherwise `s = styleStats(c)` and the values
  are `formatStat(s.vpip)`, `formatStat(s.pfr)` and `formatStat(s.aggression)`. The labels come from `STYLE_STAT_NAMES`.
  - Example: `{handsDealt:10, voluntary:3, preflopRaised:2, postflopAggressive:2, postflopCalls:2}` →
    `VPIP 30%`, `PFR 20%`, `Aggression 50%`, `over 10 hands`. The same counts with `handsDealt:9` → `VPIP —`,
    `PFR —`, `Aggression —`, `over 9 hands`.
- Interaction (bot seats only; the user's seat has no handlers):
  - `pointerenter` with `pointerType !== 'touch'` → `open = {seat, via:'hover'}` (it replaces any open panel).
  - `pointerleave` with `pointerType !== 'touch'` → if `open?.seat === seat && open.via === 'hover'`, close.
  - `click` on the seat (any part, including the panel): if `open?.seat === seat && via === 'tap'`, close.
    Otherwise `open = {seat, via:'tap'}` (A-3).
  - While `via === 'tap'`, a document-level `pointerdown` whose target is outside that seat's `<li>` closes the
    panel. The listener is added and removed in an effect keyed on `open`.
- Content is recomputed on every render from `observed` and the current `table`. A panel left open across a
  hand end or a bot replacement shows the updated counts or the new bot.

### Error handling and configuration
- No new errors. `opponentStats` never throws. A missing id or missing counts mean 0 hands.
- D-4: `observedField` validates the new fields when present, as whole numbers ≥ 0, with
  `RangeError('Invalid session record: observed[i].postflopAggressive')` (or `.postflopCalls`). If absent, they
  restore as 0 (older records parse unchanged).

## 6. Behaviour specification

### SPEC-01: Values equal those recomputed from the session's hand records (20 hands)
- Verifies: AC#1, DoD#1
- Behaviour: Given a headless default session played for 20 hands with `playSession(seatSession(), 20, n =>
  replayCodeFromWords([n, 86, 86, 86]))`, with counts accumulated by `countObserved` and records built by
  `handWrite(...).record`, When `opponentStats(nextHand(last), counts, seat)` is taken for every bot seat, Then
  each view's `vpip`, `pfr` and `aggression` equal `STYLE_STAT_NAMES` + `formatStat` of
  `styleStats(Σ handStyleCounts(record, seatOf(botId)))` over the records containing that bot id. Each view's
  `handsText` is `over 20 hands`. The test asserts that no bot busts in that run. If one does, the builder picks another literal code family and records it in a comment.
- Verification: acceptance `tests/table/opponent-stats.acceptance.test.ts::a 20-hand session shows values recomputed from its hand records over 20 hands`

### SPEC-02: Below 10 hands every value is "—" with the hand count
- Verifies: AC#2, DoD#1
- Behaviour: Given counts with 9 hands for a seat's bot id (`voluntary:3, preflopRaised:2,
  postflopAggressive:2, postflopCalls:2`), When its view is built, Then the three values are `VPIP —`, `PFR —`
  and `Aggression —` and `handsText` is `over 9 hands`. Given 0 hands → `over 0 hands`, 1 → `over 1 hand`.
- Verification: acceptance `tests/table/opponent-stats.acceptance.test.ts::nine observed hands show dashes over 9 hands`

### SPEC-03: Exactly 10 hands shows percentages
- Verifies: AC#3, DoD#1
- Behaviour: Given the SPEC-02 counts with `handsDealt: 10`, When the view is built, Then it is `VPIP 30%`,
  `PFR 20%`, `Aggression 50%`, `over 10 hands`.
- Verification: acceptance `tests/table/opponent-stats.acceptance.test.ts::ten observed hands show percentages`

### SPEC-04: A replacement bot starts from zero
- Verifies: AC#4, DoD#1
- Behaviour: Given `withFinalStacks([160, 222, 0, 160, 96, 165])` (seat 3's bot on $0) and counts giving seat 3's
  bot id 25 hands, When `nextHand` runs and the next hand is dealt, Then seat 3 has a new bot id and the name
  `Jay`, its stack is 160, and `opponentStats` for seat 3 gives `over 0 hands` and three "—" values. The old id's
  counts in `counts` are unchanged (still 25).
- Verification: acceptance `tests/table/opponent-stats.acceptance.test.ts::a replacement bot shows dashes over 0 hands`

### SPEC-05: Hover opens the panel in the browser and leaving closes it
- Verifies: AC#1, AC#3, AC#4, AC#5, DoD#1, DoD#7
- Behaviour: Given scene `stats-20`, the SPEC-01 table and counts rendered by `TableView` with `observed`, When
  the mouse hovers over a bot seat, Then its `[data-part="stats"]` group shows the SPEC-01 texts for that seat
  (computed in the Node test the same way) including `over 20 hands`, and axe reports no serious or critical
  violation. When the mouse moves to the board, Then the panel is gone. In scene `stats-10`, hovering the
  10-hand seat shows `VPIP 30%`, `PFR 20%`, `Aggression 50%`, `over 10 hands`. In scene `stats-replaced`
  (SPEC-04), hovering seat 3 shows name `Jay`, stack `$160`, three "—" and `over 0 hands`. Runs in Chromium and
  WebKit.
- Verification: acceptance `e2e/opponent-stats.spec.ts::hovering a seat shows its observed stats and leaving closes them`

### SPEC-06: Tap opens the panel and a tap elsewhere closes it
- Verifies: AC#2, AC#6, DoD#1, DoD#7
- Behaviour: Given scene `stats-9` in a touch context (`hasTouch: true`), When the user taps the 9-hand bot's
  seat, Then the panel shows `VPIP —`, `PFR —`, `Aggression —`, `over 9 hands` and stays open (no
  `pointerleave` close). When the user taps the board, Then the panel closes. Tapping a seat and then a different
  bot seat leaves only the second seat's panel open. Runs in Chromium and WebKit.
- Verification: acceptance `e2e/opponent-stats.spec.ts::tapping a seat shows its stats and tapping elsewhere closes them`

### SPEC-07: Interaction rules and closed-by-default markup
- Verifies: AC#5, AC#6, DoD#1
- Behaviour: Given `TableView` rendered with `renderToString`, Then no `[data-part="stats"]` and no added
  `<button>`, `tabindex` or `aria-expanded` appear on any seat (the panel is closed by default). The user's seat
  never gets a panel: `opponentStats(table, counts, table.config.userSeat)` is `null`, as is an unseated seat
  number.
- Verification: unit `tests/table/opponent-stats.test.ts::panel is closed by default and the user's seat has no stats`

### SPEC-08: Aggression survives a resume (D-4)
- Verifies: AC#1, DoD#1
- Behaviour: Given counts after 45 headless hands written with `handWrite` and restored with `restoreObserved`,
  Then for every bot id the restored `postflopAggressive` and `postflopCalls` equal the originals, and
  `opponentStats` on the restored table equals the pre-pause view. A record whose entries lack the two fields
  restores them as 0. `postflopAggressive: -1` or `2.5` is rejected with
  `RangeError('Invalid session record: observed[0].postflopAggressive')`.
- Verification: unit `tests/table/opponent-stats.test.ts::postflop counts are persisted and restored with the session`

### SPEC-09: The live table shows the panel with counts that include the finished hand
- Verifies: AC#1, DoD#1, DoD#7, DoD#8
- Behaviour: Given the records harness with pinned words `9e3779b9 1 2 3` under a paused clock, When hand 1 has
  played to its result and the user hovers over a bot seat, Then the panel shows `over 1 hand` and three "—"
  values. No request goes to an origin other than the app's own.
- Verification: integration `e2e/opponent-stats.spec.ts::the live table counts the finished hand`

### SPEC-10: Earlier suites, lint, typecheck, tests, coverage and the headless boundary
- Verifies: DoD#2, DoD#3, DoD#4, DoD#5
- Behaviour: Given the change, When the checks run, Then lint, typecheck and the full test suite (including
  `tests/golden/*`) pass with zero errors and the coverage thresholds hold. `src/table/opponent-stats.ts`
  imports nothing from `src/ui`, React or the DOM.
- Verification: command `npm run lint && npm run typecheck && npm test && npm run e2e`

### SPEC-11: CI green and story documentation published
- Verifies: DoD#10, DoD#11
- Behaviour: Given the branch is pushed, When CI runs, Then every job is green. A story doc published with
  `backlog doc create` covers the panel, the 10-hand threshold, bot-id keying, the D-2 state, Q-1's record
  fields (D-4) and the TASK-3.17 keyboard hand-off.
- Verification: manual CI run on branch `doit/TASK-3.14` and `backlog doc list --plain`

### SPEC-12: Not-applicable DoD items
- Verifies: DoD#6, DoD#9, DoD#12
- Behaviour: Engine, bots and advice code are unchanged, so the 10,000-hand playtest is unaffected. The story adds
  no strategy content. No service worker exists yet (`grep -r serviceWorker src` is empty).
- Verification: manual Judge confirms that `git diff --stat main -- src/engine src/bots src/advice src/stats src/playtest` is empty and that no service worker exists

## 7. Edge cases
- 0 / 1 / 9 / 10 hands: SPEC-02, SPEC-03. Zero postflop actions with ≥ 10 hands: "Aggression —" (A-2, covered
  by SPEC-01's formatStat equality).
- Replacement mid-session and a panel left open across it: SPEC-04, SPEC-05 (render-derived content, §5).
- Panel open when a hand ends: updated counts (D-2, SPEC-09).
- Touch `pointerleave` after `pointerup`: ignored (A-4, SPEC-06).
- Hovering the user's seat: no panel (SPEC-07).
- Resume: SPEC-08 (D-4). Older records without the fields: SPEC-08.
- Modal dialogs open (bust, leave): the page behind is inert, so no hover or tap reaches seats. N/A.
- Concurrency, permissions, network failure: N/A (pure render state, no I/O).

## 8. Security considerations
- Trust boundary: stored session records (IndexedDB) are re-validated by `parseSessionRecord`. The new fields
  are whole-number checked (SPEC-08). No other untrusted input.
- No authn/authz, secrets, logging, new dependencies or randomness. Bot names render as React text (no
  injection).

## 9. Non-functional
- `opponentStats` is O(1) per seat. No measurable cost, so no perf test (and none in the default suite, per the
  slow-tests rule).
- Accessibility: axe clean with the panel open (SPEC-05). The panel is a labelled group of plain text. Keyboard
  reach is deferred to TASK-3.17 (D-3).

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run build && npm run preview`, then open `http://localhost:4173` → New game → Start game,
  play 10+ hands and hover (or tap) a bot seat
- New tests:
  - `tests/table/opponent-stats.acceptance.test.ts` → SPEC-01, SPEC-02, SPEC-03, SPEC-04
  - `tests/table/opponent-stats.test.ts` → SPEC-07, SPEC-08
  - `e2e/opponent-stats.spec.ts` → SPEC-05, SPEC-06, SPEC-09
- Locked-test unlock (Approved by Q-1): before the build, the orchestrator (not the builder) runs, from the
  project root,
  `python3 /Users/gregwhite/.claude/skills/doit/scripts/doit.py unlock TASK-8.6 e2e/observed-resume.spec.ts --reason "TASK-3.14 Q-1 (option a, autopilot 2026-11-29): session-record observed entries now carry postflopAggressive and postflopCalls; only the expected-entries helper at :124-125 gains the two fields"`
  and notes it on TASK-8.6. Only the expected-entries helper at `:124-125` changes.
- Judge end-to-end: start a default game, play 10 hands at Rapid, hover a bot (values appear and vanish on
  leave), then in WebKit/touch emulation tap a bot and tap the felt.

## 11. Open questions
None. Q-1 (option a) and Q-2 (recommended) were answered in `doit/TASK-3.14/qa.md` and folded into D-4 and D-5.

## 12. Clarifications log
See `doit/TASK-3.14/qa.md`.
