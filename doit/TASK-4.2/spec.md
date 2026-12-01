# Spec: TASK-4.2 — See a bot's in-style speech bubble after a table event

Status: READY (approved 2026-12-01, autopilot)
Task: TASK-4.2 · Parent/epic: TASK-4 · Requirements: REQ-071 (.1, .2, .3, .7; .4/.6 are TASK-4.8, .5 is TASK-12.8) · Dream: limit-holdem-trainer

## 1. Summary
Bots sometimes show a short speech bubble next to their seat after one of four table events: the bot wins a pot
of 10 big bets or more, the bot loses at showdown, the bot's bet or raise is raised, or the bot has just sat down
as a replacement. Each style (TAG, Calling station, Maniac, Rock) has its own authored lines in a JSON file per
style. Whether a bot speaks, and which line it says, is drawn from a banter generator seeded only from the hand's
replay code and the seat. This generator is separate from the bots' decision generator, so bot actions, hand
records, replays and the playtest don't change. A bubble stays up for 3 s at Realistic and 1.5 s at Rapid. It sits
above (or, for top seats, below) its seat, clear of the action bar and the user's cards. The 10-hand frequency
limit and the no-leak content check are TASK-4.8. The Settings toggle is TASK-12.8.

## 2. Scope
- In scope:
  - `src/table/banter.ts`: pure event detection (public facts only), the seeded chooser, the line-file validator,
    durations, and `tableBanter` / `newlySeated` for a `TableState`.
  - Four line files `src/table/banter/{tag,calling-station,maniac,rock}.json` (text per Q-1).
  - `src/ui/table/useBanter.ts`: a hook that turns the table's bubbles into timed, visible bubbles.
  - `TableView` gets an optional `bubbles` prop and renders a bubble layer inside `.table-ring`. `Table` feeds it
    from `useBanter`. CSS for the bubbles.
  - Harness scenes `banter-2` … `banter-10` (bubbles at every bot seat during the user's turn).
  - The new copy in the TASK-3.19 English copy list (`tests/ui/table-copy.ts`, additive only).
  - Tests: unit, headless acceptance (1,000-hand Mixed run and the AC scenarios), a happy-dom timing acceptance
    test, and one Playwright spec.
- Not doing:
  - No per-bot frequency limit ("at most once per 10 hands", REQ-071.4) and no line content check for card or
    hand names (REQ-071.6). Both are TASK-4.8. The AC#3/AC#8 precondition "has not spoken in the last 10 hands" is
    true trivially here.
  - No Settings toggle, and `Settings.botBanter` is not read (TASK-12.8). Banter is always on in this task.
  - No change to `src/engine`, `src/bots`, `src/advice`, `src/stats`, `src/playtest`, `src/storage`,
    `src/table/session.ts`, `src/table/hand-record.ts` or `src/table/session-record.ts`. Banter isn't stored in
    hand records, session records or the playtest output, and isn't restored on resume.
  - No banter from or about the user. The user never speaks. A user rebuy, the session start and a sit-and-go
    (where no bot is replaced) produce no sit-down event.
  - No live region, sound or animation for bubbles.
  - No change to `TableView`'s markup when it gets no bubbles. That covers every existing scene and SSR test.
  - No layout work below 1280 px wide.
- Scope budget: files=16, lines=1300

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | "The bot is raised": a `raise` record by another seat where the latest `bet` or `raise` record earlier on the same street was this bot's. Blinds don't count, so an opening raise preflop doesn't "raise" the big blind. Only bots get the event (the user can be the raiser). | yes | This is the plain poker meaning ("my bet got raised"). It also keeps AC#2's hand (Cal raises the blinds, then only bets and calls) free of any trigger, as AC#2 requires. | Count raises over the big blind; count every live seat facing a raise |
| A-2 | "Won a pot of 10 big bets or more": the bot's total award across all pots (`result.awards`, which excludes the returned uncalled bet) is ≥ 10 × `hand.stakes.bigBet`. A split counts only the bot's share. In a sit-and-go the big bet is that level's. | yes | AC#2/AC#3 fix $72 → no and $80 → yes at $4/$8 for an uncontested pot, which equals the award. | Pot size including the returned bet; the whole pot before a split |
| A-3 | "Lost at showdown": the hand ended by showdown, the bot was dealt in and not folded at the end, and its total award is 0. A mucked hand counts. A bot that wins any side pot hasn't lost. | yes | All of these facts are public. | Count a lost main pot even when a side pot was won |
| A-4 | Speaking chance: for each trigger event a bot gets, in hand order, one word w is drawn from its banter generator. It speaks iff w < 2^30 (exactly 1 in 4). Then a second word picks the line with `uniformIndex` among that style's lines for that event. After it speaks once in a hand, its later events that hand are skipped (at most one bubble per bot per hand). | yes | A probe of 1,000 seeded Mixed hands saw 325 bot-raised, 128 won-big, 697 lost-at-showdown and 9 sit-down events across 5 bots. At 1 in 4 that's about one bubble every 3–4 hands at the table, and about one every 17 hands per bot. That's "occasionally" before TASK-4.8's cap. | 1 in 2; 1 in 8; a different chance per event |
| A-5 | Banter generator: `new Xoshiro128(fnv1a32(\`${code}/banter/${seat}\`))`, one per seat per hand. It is separate from `seatGenerator(code, seat)` = `fnv1a32(\`${code}/${seat}\`)` (`src/engine/bot-random.ts:16-18`), so drawing banter never moves a bot's decision stream. | yes | This follows the standing rule (randomness only from replay code and seat) and the task note (own seeded generator). | A CSPRNG word per event (not reproducible) |
| A-6 | Sit-down detection happens in the UI. When the table first renders a newly dealt hand (a new `replayCode`), the bot seats whose `botIds[seat]` differs from the last rendered table's are "newly seated". A resumed session, or the first hand of a session, has no previous table, so there's no sit-down event. | yes | `nextHand` swaps the bot and its id in place (`src/table/session.ts:696-707`), and `dealAfterDone` runs `nextHand` + `dealHand` in one update (`src/ui/table/useTableSession.ts:103-107`). Keeping it out of `TableState` leaves the persisted session record unchanged. | A `seatedThisHand` field on `TableState` (changes the stored record and its migration) |
| A-7 | The bubble shows when its event shows: at the render where the raise record appears, at the result for won/lost, and at the deal for sit-down. Its duration is fixed when it appears, from `table.config.speed` (3,000 ms Realistic, 1,500 ms Rapid). It outlives the hand if needed. It's removed early only when a newer bubble of the same seat replaces it, or when the seat's bot is replaced (its `botId` changes). | yes | AC#6 fixes the durations. A Realistic win bubble (3 s) runs past the 1.5 s next-hand delay. | Clear every bubble at the next deal |
| A-8 | Placement: each bubble is a `<p class="banter-bubble">` in a `div.banter-layer` inside `.table-ring`, anchored at the seat's slot (`SeatView.slot`, the same % coordinates as the seat). `data-place="above"` when `slot.top ≥ 25`: the bubble's bottom edge is 44 px above the slot centre (clear of the 58 px seat box and its 11 px "To act" badge and won pill). Otherwise `data-place="below"`: its top edge is 56 px below the slot centre (clear of a top seat's bet chips). It is centred horizontally. The bubble may briefly overlap a neighbouring bot seat at 9–10 seats. | yes | A separate layer leaves the seat `li` markup and text untouched. Many tests read seat text (e.g. `e2e/table-display.spec.ts:171`, `e2e/random-seat.spec.ts:79`). Top seats sit at 8–20% (`src/table/table-view.ts:186-205`), where "above" would reach the header. | Bubble inside the seat `li`; beside the seat |
| A-9 | Bubble look: max-width 160 px, padding 6px 10px, background `#f2f3f5`, text `#14171c` 13px/16px, radius 10px, centred text, `white-space: normal`, `overflow-wrap: anywhere`, a small CSS tail toward the seat, `pointer-events: none`, `z-index: 4` (above the motion chips' 3). No role and no live region. The text is plain and readable by a screen reader in reading order, but isn't announced. | yes | High contrast (AA), and it never blocks a click or hover (Playwright hit tests and seat stats). An `aria-live` region would talk over every hand at Rapid, as TASK-4.1 A-5 found. `role="status"` would break `getByRole('status')` locators (`e2e/support/table-locators.ts:8`). | `role="status"`; `aria-hidden` |
| A-10 | A line file holds, per style, lines grouped by event: `{"format":"tlh-banter","version":1,"style":"<style>","lines":{"sat-down":[…],"raised":[…],"won":[…],"lost":[…]}}`. Validation needs at least 10 lines in total, every event group non-empty, each line trimmed with 1–48 characters, no `$`, no digit, and no duplicate within the style. | yes | Grouping by event stops a line like "Lucky me!" showing after a loss. The length cap keeps a bubble to 2 lines at 160 px with the wide font. `$` and digits would break the sit-and-go "no $" checks. | One flat list of 10+ lines per style |
| A-11 | The 1,000-hand AC#1 check is headless: `seatSession(configForLineUp(DEFAULT_SESSION_CONFIG, 6, 'Mixed'))`, hand i dealt with `replayCodeFromWords([0xba7e, 4, 2, i])`, bots via `botTurn` + `decideStyle(view, style, botRandom(seed))` (as the worker decides), the user by `checkOrCall`, rebuying when busted. The probe ran it in 2.8 s, so it sits in `npm test` with a 60 s timeout. If the pinned words give no bubble for one of the four kinds, the builder uses the first value ≥ 0xba7e for word 0 that does and records it in build-log.md. | yes | Standing rule: correctness checks that run in seconds stay in the normal suite. The probe saw 9 sit-downs in this run. | Opt-in slow group |
| A-12 | AC#8 names the new bot "Gus". The engine names replacements from `REPLACEMENT_NAMES` (`src/bots/lineup.ts:19-37`), so Cal's replacement at seat 3 is "Jay". The test asserts on the replacement bot (seat 3, new `botId`, name `Jay`) and not on the name "Gus". | yes | "Gus" is a starting-line-up name (`src/bots/lineup.ts:14`), so it's only illustrative in the story. | Rename the seat by hand in the test |
| A-13 | `tests/ui/table-copy.ts` gets one additive entry, `'banter-line'`, listing every approved line literally. It is added to no `SCENE_COPY` scene, because no default scene shows a bubble. | yes | The list's maintenance rule (`tests/ui/table-copy.ts:3-4`) says Table copy is listed literally and never imported from app code. | A `{banterLine}` placeholder |

## 3. Current system
- Engine facts used (all public): `HandState.actions` (`ActionRecord`, `src/engine/hand.ts:59-66`),
  `players[].folded`, `stakes.bigBet`, and `result` (`HandResult` `endedBy` and `awards`, where amounts exclude
  `returned`; `src/engine/hand.ts:68-84, 112`). Probe: AC#2's and AC#3's move strings (§5) end with
  `awards = [{ amount: 72 | 80, winners: [{ seat: 3, amount: 72 | 80 }] }]` and `endedBy: 'fold'`.
- Randomness: `fnv1a32` and `Xoshiro128` (`src/engine/seeded-random.ts:4-11, 50-80`). Bot decision stream:
  `seatGenerator(code, seat)` (`src/engine/bot-random.ts:16-18`). `uniformIndex(n, nextWord)`
  (`src/table/session.ts:282-294`).
- Session: `TableState.seats/botIds/replayCode/config.speed` (`src/table/session.ts:446-468`). Replacement in
  `nextHand` (`:685-736`): a cash bot on $0 gets the next replacement name, a fresh id and the same style. A
  sit-and-go leaves the seat empty. `botTurn` gives the style and seed of the bot to act (`:789-798`).
- Live flow: `useTableSession` deals with `dealAfterDone` (`src/ui/table/useTableSession.ts:103-107`). The
  review panel holds the next deal while it's held (`src/ui/table/Table.tsx`, `holdNextHand: … || review !==
  null`). `NEXT_HAND_DELAY_MS` = 1,500 (`src/table/session.ts:659`).
- Table render: `TableView` (`src/ui/table/Table.tsx:363-653`) renders `.table-ring` → `.table-felt` +
  `ul.table-seats`. Bot seats are absolutely placed at `seat.slot` (% of the ring, `Table.tsx:218-219`).
  `.table-ring` is `position: relative` with padding 56/96/76 and a 372 px felt, so it is 832 × 504
  (`src/ui/styles.css:730-753`). The seat box is min 132 × 58 px, max 190 px wide (`:790-811`). The "To act" badge
  sits 11 px above (`:916-927`), and the motion chips use z-index 3 (`:1022-1029`).
- Slots: `slotPosition` / `betSide` (`src/table/table-view.ts:186-215`). Top seats are at 8–20 % `top`.
- Style data JSON loads with `import x from './x.json' with { type: 'json' }` and is validated at module load
  (`src/bots/tag.ts:15-18`).
- Tests: `npm test` = Vitest with coverage over `tests/**` (`src/table/**` needs ≥ 90 % lines,
  `vite.config.ts:18-24`). happy-dom tests use `// @vitest-environment happy-dom` + `createRoot` + `act`
  (`tests/ui/settings-events.acceptance.test.tsx:1-40`). `npm run e2e` runs Playwright in Chromium and WebKit at
  1280 × 720 (`playwright.config.ts:3-15`). The wide-font stand-in is
  `* { font-family: Verdana, "DejaVu Sans", sans-serif !important; }` (`e2e/crowded-result.spec.ts:22-26`).
- Existing tests (locked or not) that pin markup, text or layout this task could touch. **None needs an edit.**
  Each must stay green:
  - `tests/ui/english-copy.acceptance.test.tsx` (TASK-3.19, locked): renders `TableView` without `bubbles` and
    SSR `<TableScreen>` (no hand dealt), so no bubble appears. The additive `'banter-line'` entry is in no
    `SCENE_COPY` list.
  - `e2e/table.visual.spec.ts` + `e2e/table.visual.spec.ts-snapshots/*` (TASK-4.4, locked): the `preflop-raise`
    harness scene renders `TableView` without `bubbles`, so it is pixel-identical. Don't touch the snapshots.
  - `e2e/table-art.spec.ts`, `tests/ui/table-art.acceptance.test.tsx` (TASK-4.4, locked): scenes and SSR
    without bubbles.
  - `e2e/money-format.spec.ts`, `tests/ui/money-format.acceptance.test.tsx` (TASK-3.19, locked): "no `$`" in a
    sit-and-go. Lines contain no `$` (A-10).
  - SSR tests of the live `<Table>` / `<TableScreen>` / `<App>`: `tests/ui/table.acceptance.test.tsx`,
    `tests/ui/table-home.acceptance.test.tsx`, `tests/ui/table-speed.acceptance.test.tsx`,
    `tests/ui/action-log-toggle.acceptance.test.tsx`, `tests/unit/app.test.tsx`. Before a deal there are no
    bubbles, so no markup changes, because the layer is only rendered when a bubble shows.
  - Live-app Playwright specs (bubbles can appear while they play; about 70 files, e.g. `e2e/table.spec.ts`,
    `e2e/branded-table.spec.ts`, `e2e/table-display.spec.ts`, `e2e/hint.spec.ts`, `e2e/play-money.spec.ts`,
    `e2e/seat-chips.spec.ts`, `e2e/random-seat.spec.ts`, `e2e/table-controls.spec.ts`). They stay green because a
    bubble:
    - has `pointer-events: none` and no tab stop (TASK-3.17 tab order, `e2e/table-controls.spec.ts:87-128`);
    - is a `p` with no `data-seat`, no role and no `aria-label` (`li[data-seat]` / `getByRole('status')` /
      `complementary` locators);
    - stays inside the ring, so no page scroll;
    - passes axe contrast;
    - uses only lines that avoid every text these specs match: `$`, digits, "Folded", "Rebuys", "To act",
      the hint words `/\b(limit|remaining|left|cost|free hints?)\b/i` (`e2e/hint.spec.ts:7`,
      `tests/ui/hint-toggle.acceptance.test.tsx:37`), and the play-money offer phrases
      (`e2e/support/play-money.ts:7-32`).
  - The playtest, replay and determinism suites (`tests/playtest/**`, `tests/bots/**`, `tests/engine/**`,
    `tests/advice/determinism.acceptance.test.ts`): nothing they import changes (SPEC-13 diff check).
- Existing code to reuse:
  - `src/engine/seeded-random.ts` → `fnv1a32`, `Xoshiro128`.
  - `src/table/session.ts` → `uniformIndex`, `BotStyle`, `BOT_STYLES`, `TableState`, `nextHand`, `dealHand`,
    `botTurn`, `applyBotDecision`, `configForLineUp`, `withSpeed`, `applyUserAction`.
  - `src/bots/decide.ts` → `decideStyle`; `src/engine/bot-random.ts` → `botRandom` (tests only).
  - `src/table/table-view.ts` → `tableView` (`SeatView.slot`, `isUser`, `empty`).
  - `tests/support/table-scenarios.ts` → `userTableAfter`, `KINGS_SHOWDOWN`, `withFinalStacks`, `FLOP_BET`,
    `userTurnAt`, `SCENARIO_CODE`. `tests/support/session-play.ts` → `checkOrCall`.
  - `e2e/support/table-harness-bundle.ts` → `buildTableScenes`, `openTableScene`, `stubReplayWords`.
    `e2e/support/table-locators.ts` → `box`, `yourActions`, `tableSection`. `e2e/support/paused-clock.ts` →
    `installPausedClock`, `runUntil`, `axeWithPausedClock`. `e2e/support/axe.ts` →
    `expectNoSeriousAxeViolations`.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | Banter lives in `src/table` (pure) + `src/ui/table` (timing, render). The engine and bots are untouched: events come from the hand's public record, and the table chooses lines. | Engine emits event objects | Task note: "the engine emits events, the table chooses lines". The record already carries every public fact, so the engine needs no change and the replays stay byte-identical. | no | task text |
| D-2 | The bubble lines are as listed in §5 "Lines" (12 per style, 3 per event). | (b) edit specific lines; (c) one ungrouped list per style; (d) user-written lines | User-visible text; grouping by event keeps each line fitting its event. | yes | Q-1 (a), auto-accepted 2026-12-01 |
| D-3 | `chooseBanter` is pure and prefix-stable. Events are appended in hand order (sit-down, then raises in action order, then won/lost at the result), and each seat's draws are made in that order. So the bubbles of an earlier state are a prefix of a later state's. The UI can recompute on every render. | Stateful generator in React state | Stateless and testable. It survives StrictMode double renders. | no | n/a |

## 5. Design

### Files to create / modify
- `src/table/banter.ts` — new: types, `banterEvents`, `banterWords`, `chooseBanter`, `newlySeated`, `tableBanter`, `parseBanterLines`, `BANTER_LINES`, `banterDurationMs`
- `src/table/banter/tag.json` — new: TAG lines
- `src/table/banter/calling-station.json` — new: Calling station lines
- `src/table/banter/maniac.json` — new: Maniac lines
- `src/table/banter/rock.json` — new: Rock lines
- `src/ui/table/useBanter.ts` — new: timed visible bubbles for a table
- `src/ui/table/Table.tsx` — `bubbles` prop on `TableView` + bubble layer; `Table` calls `useBanter`
- `src/ui/styles.css` — `.banter-layer`, `.banter-bubble` rules
- `e2e/support/table-scenes.tsx` — scenes `banter-2` … `banter-10` with a `bubbles` prop
- `e2e/support/table-harness-bundle.ts` — add the 9 scene names to `TableScene`
- `tests/ui/table-copy.ts` — additive `'banter-line'` entry (A-13)
- `tests/table/banter.test.ts` — new: unit (SPEC-09, SPEC-10, SPEC-14)
- `tests/table/banter.acceptance.test.ts` — new: SPEC-01, 02, 03, 04, 05, 08
- `tests/ui/banter.acceptance.test.tsx` — new: SPEC-06, SPEC-11 (and the UI half of SPEC-08)
- `e2e/banter.spec.ts` — new: SPEC-07, SPEC-12

### Components, interfaces and data
`src/table/banter.ts` (imports only `../engine/*`, `./session`, and the four JSON files; no React, no DOM, no
`Math.random`, no `crypto`):
```ts
export type BanterEventKind = 'sat-down' | 'raised' | 'won' | 'lost';
export const BANTER_EVENT_KINDS: readonly BanterEventKind[]; // ['sat-down','raised','won','lost']
export type BanterEvent =
  | { readonly kind: 'sat-down' | 'won' | 'lost'; readonly seat: SeatNumber }
  | { readonly kind: 'raised'; readonly seat: SeatNumber; /** index in actions of the raise */ readonly action: number };
/** Public facts only. HandState satisfies it structurally. */
export interface PublicHand {
  readonly stakes: { readonly bigBet: number };
  readonly actions: readonly ActionRecord[];
  readonly players: readonly { readonly seat: SeatNumber; readonly folded: boolean }[];
  readonly result: { readonly endedBy: 'fold' | 'showdown'; readonly awards: readonly PotAward[] } | null;
}
export type BanterLines = Readonly<Record<BotStyle, Readonly<Record<BanterEventKind, readonly string[]>>>>;
export const BANTER_LINES: BanterLines;               // the four files, each through parseBanterLines
export const BANTER_SPEAK_LIMIT = 2 ** 30;           // speak iff word < this (A-4)
export const BANTER_DURATION_MS: Readonly<Record<Speed, number>>; // { rapid: 1500, realistic: 3000 }
export type BanterWords = (seat: SeatNumber) => () => number; // a fresh word source per seat
export interface BanterBubble { readonly seat: SeatNumber; readonly event: BanterEvent; readonly text: string }

/** Events in hand order: sat-down (ascending seat), raised (action order), then won/lost (ascending seat). Only `bots`. */
export function banterEvents(hand: PublicHand, bots: readonly SeatNumber[], seated: readonly SeatNumber[]): BanterEvent[];
/** seat => () => new Xoshiro128(fnv1a32(`${code}/banter/${seat}`)).nextUint32(); one generator per call of the seat function. */
export function banterWords(code: ReplayCode): BanterWords;
export function chooseBanter(events: readonly BanterEvent[], styleOf: (seat: SeatNumber) => BotStyle,
  words: BanterWords, lines?: BanterLines): BanterBubble[];
/** Bot seats of `after` whose botIds differ from `before`'s, ascending. */
export function newlySeated(before: TableState, after: TableState): SeatNumber[];
/** [] when hand or replayCode is null; else chooseBanter(banterEvents(hand, dealt-in bot seats, seated ∩ dealt-in),
 *  seat style, words(replayCode)). words defaults to banterWords. Never mutates `table`. */
export function tableBanter(table: TableState, seated: readonly SeatNumber[],
  words?: (code: ReplayCode) => BanterWords): BanterBubble[];
/** Validates one file; throws RangeError(`${fileName}: …`) naming the style (§ Error handling). */
export function parseBanterLines(raw: unknown, fileName: string): { readonly style: BotStyle; readonly lines: Readonly<Record<BanterEventKind, readonly string[]>> };
```
`src/ui/table/useBanter.ts`:
```ts
export interface SeatBubble { readonly key: string; readonly seat: SeatNumber; readonly text: string }
/** The bubbles to show now for `table` (A-6, A-7). words: test seam, default banterWords. */
export function useBanter(table: TableState, words?: (code: ReplayCode) => BanterWords): readonly SeatBubble[];
```
- Key: `${replayCode}/${seat}/${event.kind}/${event.action ?? ''}`. A key is shown once only. Re-renders and
  StrictMode double effects never restart its timer.
- Sit-down: remembers the last rendered table. When a render shows a new `replayCode` with a hand, `seated =
  newlySeated(last, current)`, kept for that `replayCode`. With no last table, `seated = []`.
- When a new key appears: it is shown (replacing any shown bubble of the same seat), and one timer of
  `BANTER_DURATION_MS[table.config.speed]` removes it. A shown bubble whose seat's `botIds` value changed is dropped.
  Every timer is cleared on unmount. No synchronous `setState` in an effect body (react-hooks lint,
  `eslint.config.js:32`). State changes happen during render (as `Table.tsx`'s badge-hand pattern) or in timer
  callbacks.
- `TableViewProps.bubbles?: readonly SeatBubble[]` (default `[]`). When at least one bubble matches a bot seat
  view with a non-null `slot` that isn't `empty`, render after `ul.table-seats`, inside `.table-ring`:
  ```html
  <div class="banter-layer">
    <p class="banter-bubble" data-banter-seat="3" data-place="above|below" style="left:22%;top:80%">{text}</p>
  </div>
  ```
  in `bubbles` order. Otherwise render nothing (markup identical to today). `Table` passes
  `bubbles={useBanter(table)}`.
- CSS: `.banter-layer { position:absolute; inset:0; pointer-events:none; z-index:4 }`. `.banter-bubble` has the
  A-9 look, `position:absolute; margin:0; box-sizing:border-box; width:max-content`, and
  `[data-place='above'] { transform: translate(-50%, calc(-100% - 44px)) }` /
  `[data-place='below'] { transform: translate(-50%, 56px) }`, plus a 6 px tail (`::after`) pointing at the seat.

### Rules and algorithms
- Events (A-1 … A-3), only for `bots` (dealt-in bot seats):
  - `sat-down`: every seat in `seated`.
  - `raised`: for each record i with `type === 'raise'`, let p = the last record before i on the same street
    with type `bet` or `raise`. If p exists, `p.seat !== actions[i].seat` and p.seat is in `bots`, then emit
    `{ kind: 'raised', seat: p.seat, action: i }`.
  - Once `result !== null`, for each bot b (ascending): award(b) = Σ winners' `amount` for b over all
    `awards`. If award(b) ≥ 10 × `stakes.bigBet`, emit `won`. Else if `endedBy === 'showdown'`, b is not folded
    and award(b) = 0, emit `lost`.
- Choosing (A-4): group events by seat, keeping order. For each seat, `next = words(seat)`. For each event: `w =
  next()`, a RangeError unless w is an integer in 0..2^32−1. If `w < BANTER_SPEAK_LIMIT`: `i =
  uniformIndex(group.length, next)` where group = `lines[styleOf(seat)][event.kind]`, push `{ seat, event, text:
  group[i] }` and stop for that seat. Output order: by event order of the input.
- Worked examples ($4/$8, default seats 1 Ava, 2 Ben, 3 Cal, 4 Dee, 5 You, 6 Eli, all TAG, button 6,
  `userTableAfter({}, moves)`):
  - `CAL_72` moves: `'3:raise 4:call 5:call 6:call 1:call 2:call 1:check 2:check 3:bet 4:call 5:call 6:call 1:call
    2:call 1:check 2:check 3:bet 4:fold 5:fold 6:fold 1:fold 2:fold'`. Cal is awarded $72 (9 BB). `banterEvents` =
    [], so there's no bubble even with words that always speak.
  - `CAL_80` moves: `'3:raise 4:call 5:call 6:call 1:call 2:call 1:check 2:check 3:bet 4:call 5:call 6:call 1:fold
    2:fold 3:bet 4:call 5:fold 6:fold 3:bet 4:fold'`. Cal is awarded $80. Events are `[{won, seat 3}]`. With words
    `[0, k]` → one bubble, seat 3, text `BANTER_LINES.TAG.won[k mod 3]` (uniformIndex(3, …) of word k < 3 → k).
  - Storyboard `FLOP_BET` then the user raises: Ben (seat 2) bet the flop, so Ben gets `raised` at that record's
    index. Preflop "You raise to $8" raised only the blinds, so there's no event.
- Lines (D-2, approved by Q-1). All are original, ≤ 48 characters, with no `$`, digits, card or hand names, or
  statements of holdings or plans:
  - TAG — sat-down: "Evening, everyone." · "Good luck, all." · "Ready when you are." | raised: "Interesting." ·
    "Noted." · "Alright then." | won: "That one went my way." · "Patience paid off." · "Steady does it." | lost:
    "Well played." · "Fair result. Next one." · "Can't take them all."
  - Calling station — sat-down: "Hi all! Love this game." · "Room for one more?" · "Just here for the fun!" |
    raised: "Ooh, exciting!" · "Now it's a party!" · "Well, isn't this fun." | won: "Glad I stuck around!" · "See?
    Worth a look!" · "Lucky me!" | lost: "Had to see it." · "Oh well, it was fun." · "Curiosity strikes again."
  - Maniac — sat-down: "Let's make some noise!" · "Who's ready for action?" · "Let's liven this table up!" |
    raised: "Oh, it's on now!" · "Bring it!" · "Now we're talking!" | won: "Boom! Stack them up!" · "Fortune
    favours the bold!" · "Who wants more?" | lost: "Worth it!" · "Easy come, easy go!" · "Shake it off. Again!"
  - Rock — sat-down: "Evening." · "Hello." · "Quiet table, I hope." | raised: "Hmm." · "I see." · "Careful now." |
    won: "Finally." · "Worth the wait." · "Slow and steady." | lost: "So it goes." · "Back to waiting." · "Hm.
    Next."
- Placement (A-8): `data-place = slot.top >= 25 ? 'above' : 'below'`.

### Error handling and configuration
- `parseBanterLines` throws `RangeError` with the first problem, always starting `${fileName}: `:
  - `expected format "tlh-banter" version 1`
  - `unknown style "<x>"`
  - `<Style> has no "<event>" lines` (a missing or empty group)
  - `<Style> line "<text>" must be 1-48 trimmed characters with no $ or digits`
  - `<Style> repeats line "<text>"`
  - `<Style> has <n> lines; at least 10 are needed`
  - e.g. `rock.json: Rock has 9 lines; at least 10 are needed`.
- A bad line file fails at module load (as the style files do), which `npm test` and the build catch.
- `chooseBanter` throws `RangeError('Banter word out of range: <w>')` on a bad word (only an injected source
  can cause one).
- No settings, no storage.

## 6. Behaviour specification

### SPEC-01: 1,000 seeded Mixed hands: every bubble follows one of the four events; sit-down bubbles come from the new bot
- Verifies: AC#1, AC#5
- Behaviour: Given the A-11 run (6-max Mixed, banter words from each hand's code), When each hand finishes, Then
  `tableBanter(finished, seated)` (seated = `newlySeated(previous finished table, dealt table)`) lists the hand's
  bubbles, and for each bubble the test's own oracle confirms its event from the hand's public record:
  - won: the seat's award ≥ $80;
  - lost: ended by showdown, not folded, award $0;
  - raised: `actions[event.action]` is a raise by another seat, and the previous bet/raise on that street was this
    seat's;
  - sat-down: the seat is in `seated`, so its `botId` is new this hand.

  Each of the four kinds has ≥ 1 bubble. Every sit-down bubble's seat is a newly seated seat. Each text is in
  `BANTER_LINES[style][kind]` for that seat's style, and all four styles speak at least once. No bot has two
  bubbles in one hand. For every intermediate state of each hand, `tableBanter` is a prefix of the final list
  (D-3).
- Verification: acceptance `tests/table/banter.acceptance.test.ts::a 1,000-hand seeded Mixed session shows bubbles only after the four events and sit-down bubbles only from the new bot`

### SPEC-02: A 9-big-bet uncontested pot gives no bubble
- Verifies: AC#2
- Behaviour: Given `CAL_72` (§5), with words that always speak (every word 0), When the hand ends, Then Cal's
  award is 72, `banterEvents` is `[]` and `tableBanter` is `[]`.
- Verification: acceptance `tests/table/banter.acceptance.test.ts::a bot that wins an uncontested 72 dollar pot at 4/8 shows no bubble`

### SPEC-03: A 10-big-bet uncontested pot gives the winner a bubble
- Verifies: AC#3
- Behaviour: Given `CAL_80` (§5), with words seeded to speak (0, then 1), When the hand ends, Then `tableBanter` is
  exactly `[{ seat: 3, event: { kind: 'won', seat: 3 }, text: BANTER_LINES.TAG.won[1] }]`. With words that never
  speak (every word 2^30), it is `[]`.
- Verification: acceptance `tests/table/banter.acceptance.test.ts::a bot that wins an uncontested 80 dollar pot at 4/8 shows a bubble when seeded to speak`

### SPEC-04: Line files: every style has at least 10 lines; a short file fails naming the style
- Verifies: AC#4, DoD#1
- Behaviour: Given the four files, When loaded, Then `BANTER_LINES` has keys TAG, Calling station, Maniac and Rock,
  each with ≥ 10 lines in total and every event group non-empty. The 48 lines are distinct across styles. Given
  `rock.json` with lines removed until 9 remain, `parseBanterLines` throws `rock.json: Rock has 9 lines; at least
  10 are needed`. The same file with an empty `won` group throws a message containing `Rock`. The same holds for
  each of the other three styles' file names.
- Verification: acceptance `tests/table/banter.acceptance.test.ts::each style has at least 10 lines and a file with fewer fails naming its style`

### SPEC-05: Each style speaks its own lines
- Verifies: AC#5
- Behaviour: Given `CAL_80` with seat 3's style set to each of the four styles in turn, and words `[0, k]` for k =
  0..2, When the bubble is chosen, Then its text is `BANTER_LINES[style].won[k]`, and no other style's lines
  contain it. Given the AC#8 table with the new bot's style set to each style, Then the sit-down text is in that
  style's `sat-down` group.
- Verification: acceptance `tests/table/banter.acceptance.test.ts::a bot of each style speaks one of its own style's lines`

### SPEC-06: A bubble shows for 3 s at Realistic and 1.5 s at Rapid
- Verifies: AC#6
- Behaviour: Given happy-dom with fake timers and a probe component that renders `<TableView table={t}
  bubbles={useBanter(t, alwaysSpeak)} …/>`, When `t` moves from `FLOP_BET` to the state after the user raises
  Ben's flop bet, Then `p.banter-bubble[data-banter-seat="2"]` appears. At `withSpeed(…, 'realistic')` it is
  still present after `advanceTimersByTime(2900)` and gone after 200 ms more. At `'rapid'` it is present after
  1,400 ms and gone after 200 ms more. Re-rendering with the same state while it shows doesn't extend it. A
  second render of the same state after it expired doesn't bring it back.
- Verification: acceptance `tests/ui/banter.acceptance.test.tsx::a bubble stays 3 seconds at Realistic and 1.5 seconds at Rapid`

### SPEC-07: At 2–10 seats a bubble at every bot seat stays clear of the action bar and the user's cards
- Verifies: AC#7, DoD#8
- Behaviour: Given scenes `banter-2` … `banter-10` (`userTurnAt(n)`: the user's turn, the action bar shown, with a
  bubble at every bot seat whose text is the longest approved line), at 1280 × 720 in Chromium and WebKit, with
  the default font and with the wide-font stand-in, When the boxes are measured, Then for every bubble:
  - its box doesn't intersect `getByRole('group', { name: 'Your actions' })`, `.action-row` or
    `getByRole('group', { name: 'Your cards' })`;
  - it lies inside the `.table-ring` box (±1 px);
  - the page has no horizontal or vertical scroll.

  The count of `.banter-bubble` equals n − 1. Axe finds no serious or critical violation (default font).
- Verification: acceptance `e2e/banter.spec.ts::bubbles at every bot seat stay clear of the action bar and the user's cards at 2 to 10 seats`

### SPEC-08: A replacement bot speaks on sitting down, and nobody else does
- Verifies: AC#8, AC#1
- Behaviour: Given `KINGS_SHOWDOWN` with final stacks `[160, 222, 0, 160, 160, 165]` (Cal on $0), When `nextHand`
  then `dealHand(…, SCENARIO_CODE)` run, Then seat 3 holds the replacement "Jay" (A-12) with a new `botId`, and
  `newlySeated(before, after)` = `[3]`. With words that always speak, `tableBanter(after, [3])` is exactly one
  bubble: seat 3, kind `sat-down`, text in `BANTER_LINES.TAG['sat-down']`. In the probe component (happy-dom),
  rendering `before` then `after` shows exactly one `.banter-bubble`, with `data-banter-seat="3"`. Rendering
  `after` alone, the first render (resume, A-6), shows none.
- Verification: acceptance `tests/table/banter.acceptance.test.ts::a replacement bot that sits down speaks and no other bot does`

### SPEC-09: Event rules
- Verifies: AC#1, AC#2
- Behaviour: Given hands built with `play`/`userTableAfter`, When `banterEvents` runs, Then:
  - (a) a bet then a raise by another seat → `raised` for the bettor at the raise's index. A re-raise → `raised`
    for the first raiser. A raise over only the blinds → none. A user's bet that's raised → none (not a bot).
  - (b) a showdown loser that mucked → `lost`, a folded seat → nothing, a seat that won only a side pot → not
    `lost`.
  - (c) a split pot counts only each bot's share.
  - (d) a sit-and-go hand uses that level's big bet (10 × 40 = 400 at level 3).
  - (e) events are in the documented order.
  - (f) before the result, there's no won/lost.
  - (g) passing a `HandState` with hole cards changed gives the same events (only public fields are read).
- Verification: unit `tests/table/banter.test.ts::events follow the raise, big-win and showdown-loss rules from public facts`

### SPEC-10: Seeded choice, prefix stability and separation from bot decisions
- Verifies: AC#1, AC#3, AC#5
- Behaviour: Given injected or code-seeded words, When `chooseBanter` / `tableBanter` run, Then:
  - (a) `banterWords(code)(seat)` yields exactly `new Xoshiro128(fnv1a32(\`${code}/banter/${seat}\`))`'s
    `nextUint32` sequence. Two calls give independent fresh sources, and the first word differs from
    `seatGenerator(code, seat).nextUint32()` for the test's codes.
  - (b) Word 2^30 − 1 speaks and 2^30 doesn't.
  - (c) After a seat speaks, its later events that hand draw nothing and give no bubble.
  - (d) The same events and words give the same bubbles, and adding events at the end keeps the earlier bubbles
    (prefix).
  - (e) Words −1, 2^32 or 1.5 → RangeError.
  - (f) `tableBanter` leaves a deep-frozen table untouched. `botTurn(table).seed` and the hand are the same before
    and after calling it.
- Verification: unit `tests/table/banter.test.ts::choice is seeded per seat from the replay code, at most once per hand, prefix-stable and apart from bot seeds`

### SPEC-11: The table renders bubbles in a separate layer, and nothing when there are none
- Verifies: AC#5, AC#7, DoD#8
- Behaviour: Given `TableView` rendered with `renderToString`, Then:
  - Given `renderToString(<TableView table={FLOP_BET} …/>)` with no `bubbles`, and with `bubbles={[]}`, Then both
    are identical and contain no `banter`.
  - Given `bubbles` for seats 2 and 3 (texts from Q-1), Then there is one `div.banter-layer` inside `.table-ring`
    after `ul.table-seats`, with two `p.banter-bubble`. Each has `data-banter-seat`, `data-place`, `style` left/top
    equal to the seat's `slot`, and its text. There's no `role`, `aria-live`, `tabindex` or `data-seat`.
  - A bubble for the user's seat or an empty sit-and-go seat isn't rendered.
  - Each rendered bubble string matches `TABLE_COPY['banter-line']` via `copyPattern`, and every approved line is
    in that entry.
  - In the 2- and 6-seat tables, a top seat (top < 25) gets `data-place="below"` and the others `"above"`.
- Verification: acceptance `tests/ui/banter.acceptance.test.tsx::the table draws bubbles in their own layer at the seat and nothing without bubbles`

### SPEC-12: Live browser flow: a bubble appears in play, shows its style's line, then goes; axe clean, no network
- Verifies: AC#5, AC#6, DoD#8, DoD#9
- Behaviour: In Chromium and WebKit at 1280 × 720, with a paused clock and `stubReplayWords([0x9e3779b9, 1, 2,
  3])`, New game → Start game (default 6-max TAG, Rapid). The user checks or calls, closing the review and
  dealing the next hand when needed, until a `.banter-bubble` is visible (at most 30 hands). Then:
  - its text is in `BANTER_LINES[<that seat's style label>]` (any event group);
  - axe finds no serious or critical violation (`axeWithPausedClock`);
  - after `page.clock.runFor(1400)` the same bubble (same seat and text) is still visible, and after 200 ms more
    it is gone;
  - every request goes to the app's own origin.
- Verification: acceptance `e2e/banter.spec.ts::a live game shows a style line in a bubble that goes after 1.5 seconds at Rapid`

### SPEC-13: Quality gates; engine, bots, replays and stored records unchanged
- Verifies: DoD#2, DoD#3, DoD#4, DoD#5, DoD#6, DoD#7, DoD#11, DoD#12, DoD#13
- Behaviour: Given the finished branch, When the gates run, Then:
  - `npm run lint`, `npm run typecheck` and `npm test` exit 0, with coverage thresholds held (`src/table/**`
    ≥ 90 %).
  - The golden-spot suite runs in `npm test` and passes.
  - `src/table/banter.ts` imports nothing from `src/ui`, and no engine/bots/advice/stats/playtest/storage file or
    session/record module changes. So DoD#6 holds, the DoD#7 playtest output is unchanged by construction
    (nothing it runs changes), replays are byte-identical, and the locked TASK-3.19 copy test and the TASK-4.4
    visual baseline are untouched.
  - CI is green on the branch.
  - The story doc is published by the docs stage.
  - DoD#13 doesn't apply yet (no service worker; the bubble needs no network).
- Verification: command `npm run lint && npm run typecheck && npm test && git diff --quiet main -- src/engine src/bots src/advice src/stats src/playtest src/storage src/table/session.ts src/table/hand-record.ts src/table/session-record.ts tests/ui/english-copy.acceptance.test.tsx e2e/table.visual.spec.ts e2e/table.visual.spec.ts-snapshots`

### SPEC-14: Line content is original, in style and never insults the user
- Verifies: DoD#1, DoD#10
- Behaviour: Every line in the files equals the Q-1-approved list (§5 "Lines"). A unit test checks the mechanical
  rules: each line is 1–48 trimmed characters, with no `$`, no digit, none of `/\b(limit|remaining|left|cost|free
  hints?|folded|rebuys)\b/i`, no play-money offer phrase (`realMoneyOffers` returns []), and no second-person
  insult words (`/\b(idiot|stupid|fish|donk\w*|loser|clown|noob|sucker)\b/i`). The judge reads each line for
  style and tone.
- Verification: unit `tests/table/banter.test.ts::every line is short, plain and free of money, number and insult words`

## 7. Edge cases
- No hand / between hands: `tableBanter` → [] (SPEC-10). Bubbles from the last hand run out their time (A-7).
- Several events for one bot in a hand: at most one bubble (SPEC-10c).
- Bot replaced while its bubble shows: the bubble is dropped (A-7). The new bot's sit-down bubble may follow
  (SPEC-08).
- Several bots replaced at once: each is newly seated and may speak (SPEC-01 rule).
- Resume or first hand: no sit-down event (SPEC-08, A-6).
- Sit-and-go: no replacement, and the big bet is the level's (SPEC-09d). Empty seats get no bubble (SPEC-11).
- Split and side pots: SPEC-09b/c.
- Uncalled bet returned: excluded from the award (SPEC-02/03).
- Speed change while a bubble shows: its duration was fixed when it appeared (A-7). The next bubble uses the new
  speed.
- Leaving mid-hand: bots finish at once and may still speak. Harmless; unmount clears the timers.
- 9–10 seats: the bubble may overlap a neighbour seat, but never the action bar or the user's cards (SPEC-07).
- StrictMode double render/effects: keys shown once; timers not doubled (SPEC-06).
- Concurrency, permissions, storage, invalid user input: N/A (no input, no storage).

## 8. Security considerations
- No new trust boundary. The line files are bundled build-time data, validated at load. Text renders as React
  text, never as HTML.
- Hidden information: events read only public fields (actions, folded flags, awards, stakes), never hole cards or
  the deck (SPEC-09g). Line choice depends only on the replay-code/seat generator and public events. The full
  no-leak guarantee (REQ-071.6) is TASK-4.8.
- Randomness: the seeded Xoshiro128 is fine here. It is flavour, not fairness or security. It never touches the
  shuffle or the bot decision stream (A-5, SPEC-10a/f). There's no `Math.random` or `crypto`.
- No new dependency, no network, no storage.

## 9. Non-functional
- Cost: `tableBanter` is O(actions) per render (≤ about 60 records). SPEC-01 does 1,000 hands with a
  prefix check at every state and runs in a few seconds (2.8 s probe for play alone; timeout 60 s).
- Timing: visible 3,000 ms Realistic and 1,500 ms Rapid, within ±100 ms (SPEC-06 fake timers, SPEC-12
  browser clock).
- Layout at 1280 × 720 (default and wide fonts): inside the ring, clear of the action bar and the user's cards,
  with no page scroll (SPEC-07).

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run dev`. Start a Mixed cash game at Rapid and play: bubbles appear beside bots after big
  wins, showdown losses, raised bets, and when a busted bot's replacement sits down. Switch to Realistic: bubbles
  stay 3 s. E2E: `npx playwright test e2e/banter.spec.ts e2e/table.visual.spec.ts e2e/branded-table.spec.ts
  e2e/table-controls.spec.ts e2e/seat-chips.spec.ts e2e/play-money.spec.ts e2e/money-format.spec.ts
  e2e/hint.spec.ts`.
- New tests:
  - `tests/table/banter.test.ts` → SPEC-09, SPEC-10, SPEC-14
  - `tests/table/banter.acceptance.test.ts` → SPEC-01, SPEC-02, SPEC-03, SPEC-04, SPEC-05, SPEC-08
  - `tests/ui/banter.acceptance.test.tsx` → SPEC-06, SPEC-11 (+ the UI half of SPEC-08)
  - `e2e/banter.spec.ts` → SPEC-07, SPEC-12
  - `CAL_72` / `CAL_80` are built inside the banter tests from `userTableAfter`. Don't add them to the shared
    scenarios.
- Builder: probes go only in the scratchpad or holdout, never in the repo.
- Judge scenario:
  1. Run the new specs plus the listed existing specs in both browsers.
  2. In `npm run dev`, play 30+ hands of a 6-max Mixed game at Rapid and 10 at Realistic, and a 10-player
     game. Check that bubbles appear only after the four events, match the bot's style, never cover the action
     buttons or your cards, never block clicking a seat, and vanish on time.
  3. Read all 48 lines for tone: in style, original, never insulting the user.

## 11. Open questions
None. Q-1 is answered (see §12).

## 12. Clarifications log
See `doit/TASK-4.2/qa.md`.
- Q-1 (2026-12-01, autopilot): (a) the 48 lines in §5 "Lines" are approved (D-2). The user reviews them after completion; any edit is a copy-only follow-up.
