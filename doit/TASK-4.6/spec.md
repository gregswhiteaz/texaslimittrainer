# Spec: TASK-4.6 — Watch deals and chip moves animate without slowing my play

Status: READY (approved 2026-11-29, autopilot)
Task: TASK-4.6 · Parent/epic: TASK-4 · Requirements: REQ-069 (.1–.4), REQ-011.1, REQ-024, REQ-057.1, REQ-058.1, REQ-059 · Dream: limit-holdem-trainer

## 1. Summary
Three table changes get a short animation: cards being dealt (hole cards and board), bet chips flying to the
pot when a street ends, and the pot flying to each winner's seat when the hand ends. One speed-to-duration map
sets the length (Rapid ≤ 250 ms, Realistic ≤ 600 ms), and the session's current speed is read each time an
animation starts. Animations are decoration only. Engine state is drawn in its final form at once and the
animation plays over it, so nothing waits for an animation. The action bar, bot pacing and auto-deal timing
don't change. With the OS reduce-motion setting on, no animation starts.

## 2. Scope
- In scope:
  - `src/table/motion.ts` (headless): `MOTION_MS`, `MotionFrame`, `motionFrame()`, `motionPlan()`.
  - `src/ui/table/useTableMotion.ts`: a hook that turns each plan into Web Animations on the committed DOM, plus
    the reduce-motion handling.
  - `Table.tsx`: a ref on `.table-ring` and one hook call in `TableView`. `styles.css`: the in-flight chip
    ("ghost") styles.
  - Test scenario `MOTION_HISTORY`, a stepping harness scene `motion`, a unit test and an e2e acceptance spec.
- Not doing:
  - No animation when a player bets (chips appearing in front of a seat), and none for stack, pot-line text,
    action text, the "To act" badge, the result band, the dealer button, the review panel or the hint card.
  - No sound, no per-seat stagger (D-1), no Settings toggle for animation (only the OS setting).
  - No change to the engine, `useTableSession`, `scheduleBotAction`, `NEXT_HAND_DELAY_MS`, the action bar, or
    any markup that static (server) renders produce. The ref adds no attribute.
  - No change to any locked test and no visual baseline change (§3 survey).
  - No `setTimeout`, `requestAnimationFrame` or CSS transition in the motion code (A-2).
- Scope budget: files=9, lines=760   (motion.ts ~70, useTableMotion.ts ~160, Table.tsx ~8, styles.css ~25,
  table-scenarios ~20, table-scenes ~45, harness-bundle ~2, motion.test ~130, table-motion.spec ~300)

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | "Lasts" = the Web Animation's active duration, `effect.getComputedTiming().activeDuration`, read when it starts. Every-push tests read it through an init script that wraps `Element.prototype.animate` and logs `{ id, activeDuration, delay, at: document.timeline.currentTime, barEnabled }`. No wall-clock duration test is added. | yes | User rule: every-push timing goes through WAAPI or a paused clock. The active duration is the duration the browser plays. A measured wall-clock finish adds frame jitter (probe: 200 ms animation, `finished` at 214–233 ms) and would only belong in the slow group. | Slow-group wall-clock check of `finished` time minus start (TLH_SLOW_TESTS=1) |
| A-2 | The motion code uses no timers and no rAF. Ghosts are removed on the animation's `finish` or `cancel` event. | yes | Probed outside the repo (Chromium and WebKit): under `page.clock.install` + `pauseAt`, `performance.now()` is frozen while `document.timeline` and WAAPI run in real time, and `matchMedia('(prefers-reduced-motion: reduce)')` follows `reducedMotion` emulation. Timers or rAF would freeze under the paused clock used by `rapid-pace`, `realistic-pace`, `table-speed` and `speed-choice`. A wrapped `setTimeout` would also skew `rapid-pace.spec.ts`'s "catches a 400 ms wait". | Timers for cleanup (break paused-clock specs) |
| A-3 | Mount draws no animation (`motionPlan(null, …)` is empty). | yes | Static harness scenes and the locked `e2e/table.visual.spec.ts` stay deterministic. A resumed session still animates its first deal, which happens after mount. | Animate on mount |
| A-4 | Elements carrying text (won pill) or card faces move with `translate` / `scale` only, never `opacity`. Only text-free ghosts fade. | yes | Axe runs at the user's turn in many locked live specs (`axeWithPausedClock`), possibly while an animation runs. Partial opacity on text could raise color-contrast violations. `translate`/`scale` are individual properties, so they compose with the CSS `transform` already on the bet and won markers (`styles.css:941-982`). | Fade-ins |
| A-5 | Ghosts are imperatively appended to `.table-ring` as `<div class="motion-chips" aria-hidden="true" data-motion="chips-to-pot">` with `<span class="motion-chip">` children (inline fill and edge from `CHIP_ART`). They never use the `chip`, `chip-stack` or `seat-chips` classes or any `data-part`/`data-seat`. | yes | Locked checks count `.chip` (`e2e/table.visual.spec.ts:21`, `e2e/table-art.spec.ts:116-131`), `.table-felt .chip`, `[data-part="bet"]` and `li[data-seat]`. Static renders (vitest `renderToString`) never contain a ghost, so the locked felt regexes (`tests/ui/felt-result.test.tsx:12`, `tests/ui/table-display.acceptance.test.tsx:71`) are untouched. | Clone the marker (copies locked-test classes) |
| A-6 | Reduce motion is read from `matchMedia('(prefers-reduced-motion: reduce)').matches` each time a plan runs. A `change` listener finishes every running table animation and removes ghosts when it turns on. Where `matchMedia` or `Element.prototype.animate` is missing, nothing animates. | yes | This is the task note ("read … with matchMedia and react to changes"). The guards keep it safe in jsdom-like environments. | CSS-only media query |

## 3. Current system
- State is redrawn from engine state each render, and nothing is held for display:
  - `TableView` computes `model = tableView(table)`, `bar = userActionBar(table)`, `result` and `won`
    (`src/ui/table/Table.tsx:368-372`). It renders `.table-ring` > `.table-felt` (board group, pot line or pots
    list, result) and `ul[aria-label="Seats"]` (`:428-492`).
  - Bet markers come from `SeatMarkers` (`:142-186`) and `SeatChips` (`src/ui/table/TableArt.tsx:31-50`):
    `.seat-chips[data-part="bet"|"won"]` with `ChipStack` `[data-part="chips"]` of `.chip[data-chip=<colour>]`.
  - Board cards are `PlayingCard` keyed by card in `.table-board` (`Table.tsx:432-438`). Hole cards are 2
    `PlayingCard` in the user seat's `.table-cards` (`:226-231`), and one `CardBack size="small"` per bot that
    holds cards (`:262`). Every card is an outer `<svg data-card>` (`src/ui/cards/PlayingCard.tsx:60,112`).
- Pace: `useTableSession` schedules bot steps with `scheduleBotAction` (`src/table/bot-pace.ts:21-60`). Rapid
  uses a 0 ms delay, Realistic 0.8–3 s (`src/table/session.ts:598-606`). The next hand comes after
  `NEXT_HAND_DELAY_MS = 1500` (`:608`). A user step schedules nothing. The bar is enabled in the same render as
  the state that makes it the user's turn (`userActionBar`).
- Speed: `table.config.speed: 'rapid' | 'realistic'` (`src/table/session.ts:92-96`). `withSpeed` (`:619-621`)
  is applied by the table radios through `setSpeed` (`useTableSession.ts`, TASK-3.15). Default `'rapid'` (`:124`).
- CSS: the only animation is the splash bar, already muted under reduce motion (`src/ui/styles.css:376-398`).
  There are no transitions anywhere in `styles.css`.
- Headless boundary: `src/table/**` may not import `src/ui` (lint, `tools/lint/headless-boundary.js:6-40`).
  Vitest runs in `node` (`vite.config.ts:12`), so UI tests use server rendering and never run effects.
  `src/{…,table}/**` needs ≥ 90% line coverage and the rest ≥ 70% (`vite.config.ts:20-23`).
- E2E clocks: `installPausedClock`, `runUntil`, `runUntilMyTurn`, `axeWithPausedClock`
  (`e2e/support/paused-clock.ts`). Live helpers `checkOrCall`, `enabledActions`, `handOver`
  (`e2e/support/table-locators.ts`). `stubReplayWords`, `openTableScene` (`e2e/support/table-harness-bundle.ts`).
  Playwright runs Chromium and WebKit at 1280 × 720 (`playwright.config.ts`).
- Scenario probe (outside the repo) for `userTableAfter({}, …)` (default 6 seats, user seat 5, button 6, Rapid):
  - `'3:fold 4:fold'`: preflop, blinds 1:$2 and 2:$4 out, user to act, bar enabled.
  - `'… 5:raise 6:call 1:fold 2:fold'`: flop dealt (3 cards), pot $22, no bets out, user (5) first to act, bar
    enabled.
  - `'… 5:bet 6:fold'`: hand over, user wins $22, bar gone.
- **Locked tests that animations could break.** Each was surveyed under this design (animations never gate
  state; nothing new in static markup; ghosts use no locked selector; no timers). No edit is needed:

  | File:line | Owner | Risk looked at | Result |
  |---|---|---|---|
  | `e2e/table.visual.spec.ts:18-24` | TASK-4.4 (baselines TASK-4.5) | screenshot flake | static scene, no mount animation (A-3), `animations: 'disabled'` as well; baselines unchanged |
  | `e2e/table-art.spec.ts:44-60,116-131` | TASK-4.4 | live felt pixel sample, `.chip` colours | hand-1 deal moves only cards inside `.table-seats` (hidden in the sample); no ghosts preflop; `clipPixels` uses `animations: 'disabled'` |
  | `e2e/rapid-pace.spec.ts` (all 5 tests) | TASK-3.13 | ≤ 100 fake ms per bot action; the 400 ms-wait test wraps `setTimeout`; slow: 300 ms gaps, 200 hands < 60 min | no timers and no gating (A-2); MutationObserver reads only `data-action-count`/header/"To act" |
  | `e2e/realistic-pace.spec.ts` | TASK-3.18 | 0.8–3 s windows, bar ≤ 100 ms after the bot action | same as above |
  | `e2e/table-speed.spec.ts`, `e2e/speed-choice.spec.ts` | TASK-3.15, TASK-2.11 | fake-time caps, radio flow | same as above |
  | `e2e/seat-chips.spec.ts` (live tests :140-190) | TASK-4.5 | bet marker boxes at decisions | bet markers are never animated; won pills only animate in live hands, and this spec checks them in static scenes |
  | `e2e/branded-table.spec.ts`, `e2e/table-display.spec.ts:57-63`, `e2e/random-seat.spec.ts:76-84` | TASK-3.16, TASK-3.3, TASK-2.13 | live seat / board-group boxes | a child's `translate` doesn't change an `li` or group box |
  | `e2e/table.spec.ts`, `e2e/next-hand.spec.ts`, `e2e/review.spec.ts` | TASK-3.1, TASK-3.4, TASK-9.1 | `svg[data-card]` counts | cards are animated in place, never cloned |
  | Live specs calling `axeWithPausedClock` at the user's turn | many | contrast mid-flight | A-4 |
  | `tests/ui/*.acceptance.test.tsx` (server-rendered `TableView`) | TASK-3.3 et al. | markup regexes | no markup change; `useLayoutEffect` already used under `TableView` (`ActionLog.tsx:24`) |
- Existing code to reuse:
  - `src/table/table-view.ts` → `TableViewModel` (`seats[].streetAmount`, `holdsCards`, `holeCards`, `board`,
    `street`) for `motionFrame`.
  - `src/table/hand-result.ts` → `HandResultView.winners`.
  - `src/ui/theme.ts` → `CHIP_ART` for ghost chip colours.
  - `tests/support/table-scenarios.ts` → `userTableAfter`, `STORYBOARD_HISTORY`, `AVA_TURN_FOLD_OUT_HISTORY`,
    `KINGS_SHOWDOWN`.
  - `e2e/support/paused-clock.ts`, `e2e/support/table-locators.ts`, `e2e/support/axe.ts`
    (`expectNoSeriousAxeViolations`).
  - `e2e/rapid-pace.spec.ts` (locked) → `toNextHand` / Deal-next-hand pattern (copy it, don't import it).

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | Feel: `MOTION_MS = { rapid: 200, realistic: 500 }`, easing `ease-out`, all cards of one deal move together (no stagger). Each card flies from the felt centre to its place with `scale` 0.5 → 1. Each bet's ghost chips fly from the bet marker to the pot line and fade out over the last 20%. Each won pill flies from the pot line to its seat. | Shorter (150/400), staggered dealing, fade-only motion | Leaves 50/100 ms headroom under the limits; one duration per speed keeps the single map the task asks for | yes | Approved by Q-1 (autopilot, 2026-11-29) |
| D-2 | Hand end with bets still out: chips-to-pot runs first, then pot-to-winner starts with `delay = MOTION_MS[speed]` and `fill: 'backwards'` (the pill waits at the pot). Each animation's active duration is within the limit, and the pair spans 2 × duration (400 / 1000 ms). Hand end with no bets out: pot-to-winner starts at once. | Both at once (chips converge while the pot leaves); skip chips-to-pot at hand end | Reads as two separate moves, which is how a dealer pushes a pot | yes | Approved by Q-2 (autopilot, 2026-11-29) |
| D-3 | Animations never gate anything. State renders final at once, and the bar's enabled state, bot timers and the next-hand timer are untouched. The delay an animation causes the bar is therefore 0 ms. | Await `finished` before enabling the bar | REQ-069.4 and G-5, and no locked pace test changes | no | n/a |
| D-4 | Every-push timing is the WAAPI active duration (A-1). DoD#1/#2 are proven by the locked slow tests in `e2e/rapid-pace.spec.ts`, run with animations on. | New wall-clock test | User rule (slow tests opt-in) | no | n/a |

## 5. Design

### Files to create / modify
- `src/table/motion.ts` — new: `MOTION_MS`, `MotionKind`, `MotionFrame`, `motionFrame`, `MotionPlan`, `motionPlan`
- `src/ui/table/useTableMotion.ts` — new: `useTableMotion(ring, frame, speed)`
- `src/ui/table/Table.tsx` — modify: `ref` on `.table-ring`; call `useTableMotion` in `TableView`
- `src/ui/styles.css` — modify: `.motion-chips`, `.motion-chip`; reduce-motion media rule hides `.motion-chips`
- `tests/support/table-scenarios.ts` — modify: `MOTION_HISTORY`
- `e2e/support/table-scenes.tsx` — modify: scene `motion` (stepper with speed radios)
- `e2e/support/table-harness-bundle.ts` — modify: `'motion'` in `TableScene`
- `tests/table/motion.test.ts` — new unit: SPEC-08
- `e2e/table-motion.spec.ts` — new acceptance: SPEC-01..07, SPEC-09

### Components, interfaces and data
- `src/table/motion.ts` (headless; imports types from `session`, `table-view`, `hand-result`, `engine/hand`):
  ```ts
  export type MotionKind = 'deal' | 'chips-to-pot' | 'pot-to-winner';
  /** The one speed-to-duration map (D-1): every table animation's active duration in ms. */
  export const MOTION_MS: Readonly<Record<Speed, number>> = { rapid: 200, realistic: 500 };
  export interface MotionFrame {
    readonly handNumber: number;
    readonly dealt: boolean;                 // table.hand !== null
    readonly street: Street | null;
    readonly boardCount: number;
    readonly bets: readonly SeatNumber[];    // seats with streetAmount > 0, ascending
    readonly winners: readonly SeatNumber[]; // result winners, ascending; [] with no result
  }
  export function motionFrame(table: TableState, model: TableViewModel, result: HandResultView | null): MotionFrame;
  export interface MotionPlan {
    readonly holeCards: boolean;                  // a new hand was dealt
    readonly boardFrom: number | null;            // first new board index, or null
    readonly chipsToPot: readonly SeatNumber[];   // previous frame's bet seats
    readonly potToWinner: readonly SeatNumber[];
  }
  export const NO_MOTION: MotionPlan;
  export function motionPlan(prev: MotionFrame | null, next: MotionFrame): MotionPlan;
  ```
- `src/ui/table/useTableMotion.ts`:
  ```ts
  export function useTableMotion(ring: React.RefObject<HTMLDivElement | null>, frame: MotionFrame, speed: Speed): void;
  ```
  - One `useLayoutEffect` with no dependency list (it runs after every commit):
    - `plan = motionPlan(prev.current, frame)`. Unless reduced (A-6) or the plan is empty, it starts the
      animations below, then stores `frame` and the current bet snapshot: per bet seat, the rect of
      `li[data-seat="N"] > [data-part="bet"] [data-part="chips"]` relative to the ring, and its `data-chip`
      colours.
    - It measures only when the plan or the snapshot needs it.
  - A `useEffect` subscribes to the media query `change` event (A-6). Unmount cancels all running animations and
    removes ghosts.
  - Every `animate()` call passes `{ id: <MotionKind>, duration: MOTION_MS[speed], easing: 'ease-out' }`, and
    `speed` is read at call time, so a speed change applies to the next animation (AC#4).
- `Table.tsx` `TableView`: `const ring = useRef<HTMLDivElement>(null)`,
  `useTableMotion(ring, motionFrame(table, model, result), table.config.speed)`, `<div ref={ring} className="table-ring" …>`.
- CSS: `.motion-chips { position: absolute; z-index: 3; display: flex; pointer-events: none; }`. `.motion-chip`
  copies `.chip`'s box (12 px, 2 px dashed border, round, −7 px overlap).
  `@media (prefers-reduced-motion: reduce) { .motion-chips { display: none; } }`.
- `MOTION_HISTORY` (`tests/support/table-scenarios.ts`) has 7 states. Moves are cumulative from
  `userTableAfter({}, …)`, which rejects an empty move list:
  - [0] state [1] with `hand: null` (between hands);
  - [1] `'3:fold'` (seat 4 to act);
  - [2] `'3:fold 4:fold'` (user to act preflop);
  - [3] `'… 5:raise 6:call 1:fold'` (BB to act; bets out on 1 $2, 2 $4, 5 $8, 6 $8);
  - [4] `'… 2:fold'` (flop dealt, pot $22, user first to act);
  - [5] `'… 5:bet'` (user's $4 out, seat 6 to act);
  - [6] `'… 6:fold'` (user wins $22).
- Scene `motion` (`e2e/support/table-scenes.tsx`):
  - It renders `TableView` with `withSpeed(MOTION_HISTORY[i], speed)` and `onSpeedChange={setSpeed}`, so the
    header radios show. `speed` starts at `'rapid'` and `i` at 0.
  - `window.__tlhStep()` advances `i` by one inside `flushSync`, so each call commits, and runs layout effects,
    before it returns.

### Rules and algorithms
- `motionPlan(prev, next)`:
  - `prev === null` → `NO_MOTION` (A-3).
  - `newHand = next.dealt && (!prev.dealt || prev.handNumber !== next.handNumber)`.
  - `sameHand = prev.dealt && next.dealt && prev.handNumber === next.handNumber`.
  - `holeCards = newHand`.
  - `boardFrom = sameHand && next.boardCount > prev.boardCount ? prev.boardCount : null`. For a new hand it is
    null, since its board is empty.
  - `handEnded = sameHand && prev.winners.length === 0 && next.winners.length > 0`.
  - `chipsToPot = sameHand && prev.bets.length > 0 && (next.street !== prev.street || handEnded) ? prev.bets : []`.
  - `potToWinner = handEnded ? next.winners : []`.
  - Worked examples:
    - `MOTION_HISTORY` 0→1 gives `holeCards`.
    - 3→4 gives `boardFrom 0`, `chipsToPot [1, 2, 5, 6]`.
    - 5→6 gives `chipsToPot [5]`, `potToWinner [5]`.
    - 1→2, 2→3 and 4→5 give `NO_MOTION`.
    - `STORYBOARD_HISTORY` gives, at the first flop state, `boardFrom 0` and chips from the seats that had bets.
    - `AVA_TURN_FOLD_OUT_HISTORY` gives `chipsToPot [1]` and `potToWinner [1]` at its last state.
    - `KINGS_SHOWDOWN` → `nextHand` + deal gives `holeCards`.
- DOM work per plan (ring-relative rects; Δ = origin centre − element centre):
  - `holeCards`: every `ul[aria-label="Seats"] svg[data-card]` animates
    `[{ translate: 'Δx Δy', scale: 0.5 }, { translate: '0 0', scale: 1 }]`, from the `.table-felt` centre.
  - `boardFrom`: every `.table-board > svg[data-card]` at index ≥ `boardFrom`, with the same keyframes.
  - `chipsToPot`: for each seat with a stored snapshot, a ghost at the stored rect goes to the centre of
    `.table-felt > .table-pot, .table-felt > .table-pots`. Keyframes:
    `[{ translate: '0 0', opacity: 1 }, { translate: 'Δ', opacity: 1, offset: 0.8 }, { translate: 'Δ', opacity: 0 }]`.
    The ghost is removed on finish or cancel.
  - `potToWinner`: each `li[data-seat="N"] > [data-part="won"]` animates from the pot centre to its place:
    `[{ translate: 'Δx Δy' }, { translate: '0 0' }]`. When `chipsToPot` is non-empty, add
    `delay: MOTION_MS[speed], fill: 'backwards'` (D-2).
  - A missing element (e.g. no stored snapshot for a seat) is skipped silently.
- Invariant: no animation's active duration exceeds `MOTION_MS[speed]`, and `MOTION_MS` stays at or under
  `{ rapid: 250, realistic: 600 }`.

### Error handling and configuration
- No new errors are raised. Without `matchMedia` or `Element.prototype.animate`, nothing animates (A-6).
  `animation.finished` rejections from cancels are caught, so there's no unhandled rejection.
- Configuration is only `MOTION_MS`. There is no user setting.

## 6. Behaviour specification

E2E helpers: `recordMotion` is an init script that wraps `Element.prototype.animate` and pushes into
`window.__motion` `{ id, activeDuration, delay, at: document.timeline.currentTime, barEnabled }`. Here
`barEnabled` means `[aria-label="Your actions"] button:not(:disabled)` exists when the call is made. "Step" means
`page.evaluate(() => window.__tlhStep())`. Each SPEC-01..07 test runs in both Playwright projects (Chromium,
WebKit).

### SPEC-01: Each of the three events runs an animation
- Verifies: AC#1, DoD#3, DoD#9
- Behaviour: Given reduce motion is off, Then each event starts its animation:
  - Scene: Given scene `motion` at Rapid with reduce motion off, When it steps 0→1, Then `__motion` gains 7
    `deal` entries (2 user cards + 5 bot backs = the `svg[data-card]` count in Seats). When it steps 1→2→3,
    nothing is added. When it steps 3→4, Then it gains 3 `deal` entries (flop) and 4 `chips-to-pot` entries, and
    4 `.motion-chips` ghosts are in the DOM right after the step. Step 4→5 adds nothing. When it steps 5→6, Then
    it gains 1 `chips-to-pot` and 1 `pot-to-winner` (the latter with `delay` = `MOTION_MS.rapid`, D-2).
  - After each animated step, `document.getAnimations()` holds at least that many running animations. Within
    2 s real time, no `.motion-chips` remain.
  - Live: Given the app (`/` → New game → Start game, paused clock, `stubReplayWords(WORDS)`, Rapid), When the
    user plays `checkOrCall` for up to 5 hands, Then `__motion` holds at least one entry each of `deal`,
    `chips-to-pot` and `pot-to-winner`. Every request's origin is `http://localhost:4173`.
- Verification: acceptance `e2e/table-motion.spec.ts::dealing, chips to the pot and the pot to the winner each animate`; acceptance `e2e/table-motion.spec.ts::a live Rapid session animates all three events and then plays the next deal at the Realistic duration`

### SPEC-02: Rapid animations last at most 250 ms
- Verifies: AC#2
- Behaviour: Given the SPEC-01 scene and live runs at Rapid, Then every `__motion` entry has
  `activeDuration ≤ 250`, equal to `MOTION_MS.rapid`. `deal` and `chips-to-pot` have `delay 0`.
- Verification: acceptance `e2e/table-motion.spec.ts::dealing, chips to the pot and the pot to the winner each animate`

### SPEC-03: Realistic animations last at most 600 ms
- Verifies: AC#3
- Behaviour: Given scene `motion`, When the header radio "Realistic" is checked and the scene steps 0→6, Then
  each of the three kinds is logged, and every entry has `activeDuration ≤ 600`, equal to
  `MOTION_MS.realistic`.
- Verification: acceptance `e2e/table-motion.spec.ts::at Realistic each animation lasts at most 600 ms`

### SPEC-04: A mid-session speed change applies to the next deal
- Verifies: AC#4
- Behaviour: Given the speed changes during a session, Then the next animation uses the new duration:
  - Scene: Given scene `motion` at Rapid, When it steps 0→3 and "Realistic" is checked, and it steps 3→4, Then
    the step-1 `deal` entries have 200, and the step-4 `deal` and `chips-to-pot` entries have 500, at most 600.
  - Live (continuing the SPEC-01 live test): When the table radio "Realistic" is checked during a hand, the hand
    finishes (`checkOrCall`, Deal next hand if shown) and the next hand is dealt, Then that deal's first `deal`
    entry has `activeDuration` 500, at most 600.
- Verification: acceptance `e2e/table-motion.spec.ts::changing to Realistic mid-session gives the next deal the Realistic duration`; acceptance `e2e/table-motion.spec.ts::a live Rapid session animates all three events and then plays the next deal at the Realistic duration`

### SPEC-05: Reduce motion shows every change in its final state
- Verifies: AC#5
- Behaviour: Given reduce motion is on, Then no motion runs and each change shows its final state at once:
  - Given `page.emulateMedia({ reducedMotion: 'reduce' })` and scene `motion` at Rapid, When it steps 0→6, Then
    right after each step `__motion` is still empty and `document.getAnimations()` is `[]`. That covers CSS
    transitions and animations too. There is no `.motion-chips`, and every `svg[data-card]` and
    `[data-part="won"]` has computed `translate` `none`. The DOM shows step 6's final state: board has 3 cards,
    user's won pill "$22".
  - Reacting to change: Given reduce motion off, When it steps 0→3, the emulation switches to `reduce`, and it
    steps 3→4, Then no entry is added for step 4, and `getAnimations()` is `[]`.
- Verification: acceptance `e2e/table-motion.spec.ts::with reduce motion on no animation or transition runs`

### SPEC-06: The bar is enabled as the flop is dealt
- Verifies: AC#6
- Behaviour: Given scene `motion` at Rapid (then, in a second pass, Realistic), When it steps 3→4 (the flop is
  dealt with the user first to act), Then every step-4 `deal` entry has `barEnabled: true`. So the bar is
  enabled within 0 ms of the flop deal's start, which is ≤ 250 ms at Rapid and ≤ 600 ms at Realistic. The bar's
  Check button is enabled right after the step returns.
- Verification: acceptance `e2e/table-motion.spec.ts::the action bar is enabled when the flop deal starts at both speeds`

### SPEC-07: A running animation never holds the bar back
- Verifies: AC#7
- Behaviour: Given scene `motion` at Realistic, When one `evaluate` steps 0→1 (deal, 500 ms) and at once 1→2
  (the user's turn), Then, before returning, that evaluate reads:
  - at least one `deal` animation with `playState === 'running'`;
  - an enabled Fold button.
  The delay the running animation caused is therefore 0 ms, at most its measured `activeDuration`. Axe
  (`expectNoSeriousAxeViolations`) then reports zero serious or critical violations while the deal may still be
  running, and again after the 3→4 step.
- Verification: acceptance `e2e/table-motion.spec.ts::the bar is enabled while an earlier animation is still running`

### SPEC-08: Motion plan and duration map
- Verifies: AC#1, AC#2, AC#3, DoD#3, DoD#6, DoD#7
- Behaviour: Given the pure plan and map, Then:
  - `motionPlan` gives the §5 worked examples for every consecutive pair of `MOTION_HISTORY`, the first flop
    state of `STORYBOARD_HISTORY`, the last pair of `AVA_TURN_FOLD_OUT_HISTORY`, and `KINGS_SHOWDOWN` → next
    dealt hand.
  - `motionPlan(null, f)` is `NO_MOTION` for any `f`. Equal frames give `NO_MOTION`.
  - `MOTION_MS.rapid` is in (0, 250] and `MOTION_MS.realistic` in (0, 600]. Both are integers and cover every
    `SPEEDS` value.
  - `src/table/motion.ts` has ≥ 90% line coverage and imports nothing from `src/ui` (lint boundary).
- Verification: unit `tests/table/motion.test.ts::motionPlan finds deals, chips to the pot and the pot to the winner`; unit `tests/table/motion.test.ts::MOTION_MS stays within each speed's limit`

### SPEC-09: Pace, throughput and project checks with animations on
- Verifies: DoD#1, DoD#2, DoD#4, DoD#5, DoD#8, DoD#10, DoD#11, DoD#12, DoD#13, DoD#14
- Behaviour: Given the finished change, Then pace and throughput still hold and the project checks pass:
  - Pace: the locked slow tests in `e2e/rapid-pace.spec.ts` pass with animations on, unchanged:
    - "each bot action at 6-max shows within 300 ms of the previous action" (DoD#1);
    - "200 rapid hands with a folding user finish in under 60 minutes" (DoD#2).
    The every-push paused-clock tests in `rapid-pace`, `realistic-pace`, `table-speed` and `speed-choice` pass
    unchanged.
  - Project checks:
    - `npm run lint`, `npm run typecheck`, `npm test` (golden suite and coverage included) and `npm run e2e`
      pass, with every locked test in §3 unchanged and no baseline regenerated.
    - Requests stay same-origin (SPEC-01 live).
  - N/A: DoD#8 (no engine/bot/advice change), DoD#11 (no strategy content), DoD#14 (no new screen; no service
    worker yet).
  - Wrap-up: CI is green on `doit/TASK-4.6`, and a Backlog story doc records D-1..D-4 and the reduce-motion
    behaviour.
- Verification: command `npm run lint && npm run typecheck && npm test && npm run e2e && TLH_SLOW_TESTS=1 npx playwright test e2e/rapid-pace.spec.ts --project=chromium`

## 7. Edge cases
- Mount / resume / static scenes: no animation (A-3). The resumed table's first deal animates (SPEC-08 rule).
- Speed changed while an animation runs: that animation keeps its duration, and the next one uses the new speed
  (SPEC-04).
- Reduce motion turned on while animations run: they are finished at once and ghosts removed (A-6). Turned on
  between changes: SPEC-05.
- Changes faster than the animation (Rapid bots, Leave table folding out at once, all-in runouts dealing several
  board cards in one change): animations overlap. Each new card or ghost gets its own animation, and ghosts are
  removed on finish or cancel. The 5 board cards of a one-change runout all animate (`boardFrom 0`).
- Uncalled bet returned at fold-out: its ghost flies to the pot, then the pot to that winner (D-2;
  `MOTION_HISTORY` 5→6).
- Side pots, split pots, 10 seats, sit-and-go units: selectors don't depend on seat count, pot count or unit.
  `potToWinner` lists every winner.
- Unmount mid-animation (Leave, Home): animations are cancelled and ghosts removed.
- Hand ends with the review held / Deal next hand: no special case. The next deal is a new hand.
- Engine or network failure: N/A (render-only).

## 8. Security considerations
- No untrusted input. Positions come from the app's own DOM, and the ghost markup is built with
  `createElement` (no `innerHTML`).
- No new dependency, no storage, no randomness, no request beyond the app's own files (SPEC-01 live).

## 9. Non-functional
- Action bar delay caused by animations: 0 ms (SPEC-06/07). The limit is ≤ the animation's own duration.
- Bot pace: Rapid ≤ 100 fake ms per bot action (every push, `rapid-pace.spec.ts`), and ≤ 300 ms real (slow
  group). Throughput: 200 Rapid hands < 60 min (slow group).
- Per-commit cost: one plan comparison. DOM reads only when a plan is non-empty or bets are out (≤ 10 rects).
- Coverage: `src/table/motion.ts` ≥ 90%. Overall ≥ 70% (the DOM hook is unreached in node vitest, about 160
  lines).

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run build && npm run preview -- --port 4173`, then open http://localhost:4173 → New game → Start game
- New tests:
  - `tests/table/motion.test.ts` → SPEC-08
  - `e2e/table-motion.spec.ts` → SPEC-01..07 (Chromium and WebKit, every push)
  - Existing slow check (locked, unchanged): `e2e/rapid-pace.spec.ts` → SPEC-09
- Judge end-to-end:
  1. Run the Run command and play a few hands at Rapid. Check that:
     - cards fly in from the felt centre;
     - bet chips fly to the pot when a street ends;
     - the won chips fly from the pot to the winner;
     - nothing waits: the bar is usable at once.
  2. Switch the table Speed to Realistic and check that the next deal is visibly slower (still under about
     0.6 s).
  3. Turn on the OS "Reduce motion" setting (or DevTools → Rendering → prefers-reduced-motion: reduce) and check
     that changes appear with no motion.
  4. Run `npx playwright test e2e/table-motion.spec.ts`, and `TLH_SLOW_TESTS=1 npx playwright test e2e/rapid-pace.spec.ts --project=chromium`.

## 11. Open questions
None. Q-1 (D-1 feel: 200/500 ms ease-out, cards together from felt centre, chips to pot with fade, pill pot-to-seat) and Q-2 (D-2: chips-to-pot then pot-to-winner in sequence, 400/1000 ms pair) were auto-accepted with the recommended answers on 2026-11-29 and are listed for the user's review.

## 12. Clarifications log
See `doit/TASK-4.6/qa.md`.
