# Spec: TASK-3.18 — Play at Realistic bot pace

Status: READY (approved 2026-11-28, autopilot)
Task: TASK-3.18 · Parent/epic: TASK-3 · Requirements: REQ-011.2, REQ-024.4 · Dream: limit-holdem-trainer

## 1. Summary
Sessions can only play at Rapid today: `Speed = 'rapid'` (`src/table/session.ts:92`), and every bot step waits
`botActionDelayMs('rapid') = 0` ms (`src/table/session.ts:522-530`, `src/ui/table/useTableSession.ts:227-248`).
This story adds the `'realistic'` speed. At Realistic, each bot waits a fresh random delay of 0.8–3.0 s before
its action shows. The delay is drawn once per bot action, from a source kept apart from the replay-code and
bot-decision streams. The bot's decision is computed while the delay runs, so a slow worker reply doesn't push
the gap past 3.0 s. Nothing waits when the user is to act or when no bot can act. Choosing Realistic in Game
Config is TASK-2.11, so the every-push tests drive Realistic through a test-only harness. The deterministic
proofs use an injected or fake clock. The real wall-clock run of 200 bot actions is in the opt-in slow group.

## 2. Scope
- In scope:
  - `Speed = 'rapid' | 'realistic'` and `SPEEDS = ['rapid', 'realistic']`, so `assertSessionConfig` accepts
    `'realistic'` (`src/table/session.ts:333`). `DEFAULT_SESSION_CONFIG.speed` stays `'rapid'`.
  - `REALISTIC_MIN_DELAY_MS`, `REALISTIC_MAX_DELAY_MS` and `botActionDelayMs(speed, nextWord?)` in
    `src/table/session.ts`. At Realistic it draws one integer delay per call (D-1, D-2).
  - A new headless `scheduleBotAction` in `src/table/bot-pace.ts`. It starts the decision on the next
    macrotask and applies it once both the decision has arrived and `delayMs` has passed. Cancelling clears
    everything (D-3). `useTableSession`'s bot step uses it.
  - While leaving (TASK-10.2) bots use 0 ms (D-4, approved by Q-3).
  - `SPEED_LABELS` in Game Config gains `realistic: 'Realistic'`. The type requires it, and no UI can pick
    the speed yet.
  - A test-only `e2e/support/realistic-harness.tsx` with two scenes, plus build/open helpers.
  - Vitest unit and acceptance tests. One every-push Playwright file with paused-clock checks, plus an
    opt-in real-time check (`TLH_SLOW_TESTS=1`, `npm run e2e:slow`). One README bullet.
- Not doing:
  - Any speed control in Game Config, in Settings or at the table (TASK-2.11, TASK-12.5, TASK-3.15). The
    Settings `defaultSpeed` (`src/table/settings.ts:4`) stays unwired.
  - Changing Rapid behaviour or timing. Rapid still schedules exactly one `setTimeout(…, 0)` per bot step and
    no other timer, so the locked `e2e/rapid-pace.spec.ts` and `tests/table/pace.test.ts` pass unchanged.
  - Changing the deal step (`setTimeout(…, 0)`), `NEXT_HAND_DELAY_MS` (1500, for every speed) or anything
    between hands.
  - Persisting the drawn delay anywhere: hand records, session records or the replay code.
  - Changing the bot decision, the advice worker or its protocol.
  - Editing any locked test.
  - Animations (TASK-4.6) and speech bubbles (TASK-4.2).
- Scope budget: files=12, lines=850

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | The delay is measured from the moment the bot step is scheduled. That is the effect run straight after the previous action is committed. The decision request starts on the next macrotask, in parallel with the delay. The action is applied at `max(delay, decision latency)`. | yes | AC#1 measures the gap before the action is shown. If the decision only started after the delay, the worker latency (up to ~300 ms, TASK-3.6) would be added on top, and gaps near the cap would exceed 3.0 s. | Decide after the delay (gap = delay + latency); subtract the measured latency from the delay |
| A-2 | A failed decision calls `fail` at once, without waiting for the rest of the delay. | yes | Errors surface as fast as today (TASK-3.6 D-7). Waiting adds nothing. | Fail after the delay |
| A-3 | If the bot-step effect re-runs mid-delay (for example the confirm prompt pauses the table: `paused`, `Table.tsx:428`), the old schedule is cancelled. When it resumes, a fresh delay is drawn. | yes | That is what effect cleanup already does (`useTableSession.ts:244-247`). The bot then waits 0.8–3.0 s after the table resumes, which is still inside the requirement. | Remember the remaining time across pauses |
| A-4 | `'realistic'` is the stored literal. `'Realistic'` is the display label. | yes | Both already appear: `DefaultSpeed = 'rapid' \| 'realistic'` (`src/table/settings.ts:4`), the planned widening comment (`src/table/session.ts:91`), and the REQ-011 wording. | Other spellings |
| A-5 | Every-push paused-clock bounds: metering starts at the previous change. A bot action must **not** show after 799 ms of fake time and **must** show by 3000 ms. The deal and user steps each allow at most 100 ms of fake time (1 ms steps). | yes | This brackets `[800, 3000]` in the real app, independent of machine speed. It tolerates up to 100 ms of fake time from the 0 ms request timer, because 100 + `REALISTIC_MAX_DELAY_MS` (2900) ≤ 3000. | 1 ms fake steps over the whole range (too slow) |
| A-6 | The opt-in real-time run plays the realistic-harness `six-max` scene with `autoOpenReview={false}`. The scripted user clicks Check or Call. The run stops once ≥ 200 bot actions are recorded (about 7 min). Chromium only, as in TASK-3.13 A-4. | yes | Check/Call keeps hands long, so there are many bot actions per hand. Turning auto-open off avoids hold-ups. Timing in Chromium matches the earlier pace stories. | Fold every hand (fewer actions per hand); both engines |
| A-7 | The heads-up all-in scene (AC#4) is a resumed table, not a stored record. Seats: 1 `Ava` (TAG bot, $4) and 2 `You` (user, the default buy-in). Button 2, $4/$8 cash, `speed: 'realistic'`, hand 1, pinned words. The user posts the small blind ($2). Ava's $4 big blind puts her all-in at the deal. The user is the only seat that can act. | yes | The heads-up rule (`src/engine/hand.ts:263-265`) and the blind posting (`:267-279`) make this exact whatever the cards. Once the user calls, `endRound` runs the board out with no betting (`src/engine/hand.ts:621-624`). | A 6-max scene where bots go all-in by their own decisions (depends on the TAG policy) |

## 3. Current system
- Speeds: `Speed = 'rapid'` (`src/table/session.ts:92`, with the comment "TASK-2.11 / TASK-3.18 widen:
  'realistic'" at `:91`). `SPEEDS` is at `:96`. `speed: 'rapid'` in `DEFAULT_SESSION_CONFIG` is at `:124`.
  Validation is `if (!SPEEDS.includes(config.speed)) fail('speed')` (`:333`). `RAPID_BOT_DELAY_MS = 0` and
  `botActionDelayMs(speed)` are at `:521-530`. `NEXT_HAND_DELAY_MS` and `nextHandDelay` are at `:533-541`.
  `nextStep` (`:481-489`) returns `'bot'` only when `hand.toAct` is a non-user seat.
- Bot step in the hook (`src/ui/table/useTableSession.ts:227-248`): `setTimeout(() => { turn = botTurn(table);
  requestBotDecision(…).then(apply, throw-into-render) }, botActionDelayMs(table.config.speed))`. The cleanup
  sets `cancelled` and clears the timer. The deal step is a separate `setTimeout(…, 0)` (`:219-226`). User
  turns schedule nothing. `paused` skips deal and bot steps (`:218`). `leaving` comes from `leave()` (`:353-358`),
  which folds the user. Bots then finish the hand before `onLeft` (`:275-286`).
- Engine: after an action, when at most one open seat remains, `endRound` deals the remaining streets and
  shows the result with `toAct: null` (`src/engine/hand.ts:621-660`, called from `settle` `:740-749`). So "only
  the user can act" never yields a `'bot'` step. A blind of at least the stack makes the poster all-in at the
  deal (`:267-279`).
- Randomness in `src/`: only `crypto.getRandomValues`. That covers the replay codes (`src/engine/deck.ts:14-18`,
  `Uint32Array(4)`), session ids (`useTableSession.ts:78-81`) and Game Config words
  (`GameConfigScreen.tsx:79`). Bot decisions are seeded from the replay code and seat
  (`src/engine/bot-random.ts:15-33`). `Math.random` isn't used anywhere. The e2e helper `stubReplayWords`
  intercepts only `Uint32Array` requests of length 4 (`e2e/support/table-harness-bundle.ts:52-61`).
- Game Config shows the speed with `SPEED_LABELS: Record<Speed, string> = { rapid: 'Rapid' }`
  (`src/ui/config/GameConfigScreen.tsx:41,183`). Widening `Speed` makes this a type error until a label is
  added.
- `Table` accepts `TableSessionOptions` (`config`, `resume`, …) and `autoOpenReview`
  (`src/ui/table/Table.tsx:373-397`). It passes `paused: prompting` (`:428`).
- Tests: Vitest in the node environment (`npm test` = `vitest run --coverage`). Coverage is ≥ 90% lines for
  `src/{engine,bots,advice,stats,playtest,table}` and ≥ 70% overall (`vite.config.ts:20-23`). Playwright runs
  chromium + webkit against `vite preview`. The opt-in group is `npm run e2e:slow` (`package.json`, `e2e:slow`),
  with skips via `process.env.TLH_SLOW_TESTS !== '1'` (`e2e/rapid-pace.spec.ts:15-17`). The README
  performance section has the Rapid pace bullet (`README.md:286-289`).
- Existing code to reuse:
  - `e2e/rapid-pace.spec.ts:43-75` → the `recordPace` and `countWorkerPosts` init scripts and `botGaps`
    (`:81-96`). Copy them into the new spec, because locked spec files can't export.
  - `e2e/support/pace-harness.tsx` → the inline-worker harness pattern (`sharedAdviceClient(() => new
    AdviceWorker())` before mount).
  - `e2e/support/table-harness-bundle.ts` → `buildIife`, `openHarnessPage`, `stubReplayWords`, `HARNESS_HTML`,
    and the `buildPaceHarness`/`openPaceHarness` shape (`:100-136`).
  - `e2e/support/paused-clock.ts` → `axeWithPausedClock` (`:119-126`) for the axe scan at the user's turn.
  - `src/engine/seeded-random.ts` → `Xoshiro128.nextUint32` as the seeded `nextWord` in tests.
  - `src/table/session.ts` → `seatSession`, `resolveSessionConfig`, `dealHand`, `nextStep`, `botTurn`,
    `applyBotDecision`, `applyUserAction`, `nextHand`, `legalActions` (engine) for the headless model. Don't
    reimplement the loop rules.
  - `src/bots/tag.ts` `decideTag` + `botRandom(turn.seed)` → the same decision `stepBot` makes
    (`session.ts:662-669`), used as the model's `decide`.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | The delay is uniform over the whole milliseconds from `REALISTIC_MIN_DELAY_MS = 800` to `REALISTIC_MAX_DELAY_MS = 2900`: `800 + floor(word × 2101 / 2^32)` for one uint32 `word`. | 800–3000 uniform; a bell-shaped/log-normal "think time"; a delay that depends on the decision | 2900 leaves 100 ms for render and timer slack, so a measured gap stays ≤ 3.0 s (AC#1). Uniform gives AC#2's spread easily: P(no gap < 1.2 s in 200) ≈ (1700/2101)^200 < 1e-18. | yes (randomness, user-visible timing) | Q-1 (autopilot, 2026-11-28) |
| D-2 | The source is one `crypto.getRandomValues(new Uint32Array(1))` word per bot action, injectable as `nextWord` for tests. It is never derived from, and never consumes, the replay code or a bot's seeded generator, and it is never persisted. So hands and replays are identical at every speed, and timing carries no information about cards or decisions. | `Math.random`; seeded from replay code + seat + action index | It matches the codebase, which uses only `crypto.getRandomValues` in `src/`. It is drawn before the decision exists, so it can't act as a tell. It doesn't disturb `stubReplayWords` (length-4 only). | yes (randomness) | Q-2 (autopilot, 2026-11-28) |
| D-3 | Scheduling moves to a headless `scheduleBotAction` in `src/table/bot-pace.ts` (A-1). It reads `globalThis.setTimeout`/`clearTimeout` at call time. At `delayMs === 0` it sets exactly one `setTimeout(…, 0)` and nothing else, so Rapid timing is unchanged. | Keep the logic inline in the hook | A fake clock (`vi.useFakeTimers`) can test it in node. The hook can't, because Vitest has no DOM. Reading the timers at call time keeps the locked Rapid self-test working: it patches `window.setTimeout` after load (`e2e/rapid-pace.spec.ts:250-255`). | no | n/a |
| D-4 | While `leaving` is true, the bot step uses 0 ms whatever the speed. | Keep the Realistic delay while leaving | After Leave table at Realistic, the user would otherwise wait for every remaining bot (up to 9 × 2.9 s ≈ 26 s) before Home opens. The Home and Leave buttons are disabled meanwhile (`Table.tsx:267,275`). | yes (user-visible) | Q-3 (autopilot, 2026-11-28) |
| D-5 | The real wall-clock 200-action check runs only with `TLH_SLOW_TESTS=1` (`npm run e2e:slow`). Every push runs the deterministic Vitest fake-clock run (200 bot actions) and the paused-clock Playwright checks. | Run the real-time check on every push | User standing rule (2026-11-21): pure timing checks are opt-in unless a requirement says every push. REQ-011.2 and REQ-024.4 don't. | yes | user standing rule (2026-11-21, via coordinator) |
| D-6 | Realistic is driven in e2e through a new test-only `e2e/support/realistic-harness.tsx`, chosen by `#root[data-scene]`: `six-max` or `heads-up-all-in`. Nothing in `src/` imports it. | Seed a stored session with `speed: 'realistic'` and Resume; wait for TASK-2.11 | No app UI can select Realistic yet. `lastConfig` doesn't carry speed (`src/table/last-config.ts:16`). Harness pages are the established seam (TASK-3.13 D-3). | no | n/a |

## 5. Design

### Files to create / modify
- `src/table/session.ts` — widen `Speed`/`SPEEDS`. Add `REALISTIC_MIN_DELAY_MS`, `REALISTIC_MAX_DELAY_MS`,
  `realisticDelayMs(word)` and the `nextWord` parameter of `botActionDelayMs`.
- `src/table/bot-pace.ts` — new: `scheduleBotAction` (D-3).
- `src/ui/table/useTableSession.ts` — the bot step uses `scheduleBotAction` with
  `delayMs = leaving ? 0 : botActionDelayMs(table.config.speed)` (D-4, Q-3). Update the doc comment.
- `src/ui/config/GameConfigScreen.tsx` — `SPEED_LABELS` gains `realistic: 'Realistic'`.
- `tests/table/realistic-pace.test.ts` — unit: SPEC-01, SPEC-03.
- `tests/table/bot-pace.test.ts` — unit: SPEC-02 (`scheduleBotAction` on fake timers).
- `tests/table/realistic-pace.acceptance.test.ts` — fake-clock 200-action run and headless AC#3/AC#4: SPEC-04,
  SPEC-05, SPEC-06.
- `e2e/realistic-pace.spec.ts` — every push: SPEC-07, SPEC-08. Opt-in: SPEC-09.
- `e2e/support/realistic-harness.tsx` — test-only Realistic table, scenes `six-max` and `heads-up-all-in`
  (D-6, A-7).
- `e2e/support/table-harness-bundle.ts` — `buildRealisticHarness()` and `openRealisticHarness(page, bundle,
  words, scene)`.
- `package.json` — append `e2e/realistic-pace.spec.ts` to `e2e:slow`.
- `README.md` — one "Realistic pace" bullet after the Rapid pace bullet.

### Components, interfaces and data
- `src/table/session.ts`:
  ```ts
  export type Speed = 'rapid' | 'realistic';
  export const SPEEDS: readonly Speed[] = Object.freeze(['rapid', 'realistic']);
  /** REQ-011.2: the shortest Realistic wait before a bot acts. */
  export const REALISTIC_MIN_DELAY_MS = 800;
  /** The longest drawn wait (D-1): 100 ms under REQ-011.2's 3.0 s so the shown gap stays ≤ 3.0 s. */
  export const REALISTIC_MAX_DELAY_MS = 2900;
  /** 800 + floor(word × 2101 / 2^32): uniform whole ms in [800, 2900]. RangeError unless word is a uint32. */
  export function realisticDelayMs(word: number): number;
  /** ms before a bot's action may show at `speed`: 'rapid' → 0 (nextWord not called);
   *  'realistic' → realisticDelayMs(nextWord()), one call per bot action. */
  export function botActionDelayMs(speed: Speed, nextWord: () => number = cryptoWord): number;
  ```
  `cryptoWord` (module-private) is `globalThis.crypto.getRandomValues(new Uint32Array(1))[0]`.
  `session.ts` stays headless: `crypto` is a global in Node 22 and in browsers, as in `src/engine/deck.ts:18`.
- `src/table/bot-pace.ts`:
  ```ts
  export interface BotActionSchedule<T> {
    /** Minimum ms from this call until apply (≥ 0, whole). */
    readonly delayMs: number;
    /** Started on the next macrotask (setTimeout 0); may resolve before or after delayMs. */
    readonly decide: () => Promise<T>;
    /** Called at most once: when decide has resolved AND delayMs has elapsed. */
    readonly apply: (value: T) => void;
    /** Called at most once, as soon as decide rejects or throws; apply is then never called. */
    readonly fail: (error: unknown) => void;
  }
  /** Returns cancel(): clears both timers; afterwards neither apply nor fail is called. */
  export function scheduleBotAction<T>(schedule: BotActionSchedule<T>): () => void;
  ```
  Invariants:
  - `delayMs === 0` → exactly one `setTimeout(start, 0)`, and apply runs in the decide continuation (today's
    Rapid path).
  - `delayMs > 0` → `setTimeout(start, 0)` and `setTimeout(gateOpen, delayMs)`, both set synchronously in the
    call.
  - The timers are read from `globalThis` at call time.
- Hook bot step (sketch):
  ```ts
  if (step === 'bot') {
    const turnTable = table;
    let turn: BotTurn | null = null;
    return scheduleBotAction({
      delayMs: leaving ? 0 : botActionDelayMs(table.config.speed),
      decide: () => { turn = botTurn(turnTable); return requestBotDecision(createAdviceWorker, turn); },
      apply: (action) => setTable((t) => applyBotDecision(t, turn as BotTurn, action)),
      fail: (error) => setTable(() => { throw error; }),
    });
  }
  ```
  The cancel function is the effect cleanup, so a reply after unmount or a new step is dropped, as today.
- `e2e/support/realistic-harness.tsx`: like `pace-harness.tsx`, with the inline real worker. It reads
  `document.getElementById('root').dataset.scene`:
  - `six-max`: `<Table config={{ speed: 'realistic' }} autoOpenReview={false} />`. This is the default 6-max
    table: user seat 5, button 6, $4/$8.
  - `heads-up-all-in` (A-7): `<Table resume={{ table, sessionId: 'e'.repeat(32), startedAt: new
    Date('2026-11-28T12:00:00Z') }} />`. Here `table = { ...seatSession(config), stacks: [{ seat: 1, stack: 4 },
    { seat: 2, stack: buyIn($4/$8) }] }` and `config = resolveSessionConfig({ players: 2, seats: [Ava bot TAG
    seat 1, You user seat 2], userSeat: 2, button: 2, speed: 'realistic' })`.
  - Any other scene throws `Realistic harness needs #root with a known data-scene`.
- `table-harness-bundle.ts`:
  - `buildRealisticHarness(): Promise<string>` (`buildIife(REALISTIC_ENTRY, 'TlhRealisticHarness')`).
  - `openRealisticHarness(page, bundle, words, scene: 'six-max' | 'heads-up-all-in')`. It opens
    `__harness/realistic` with `HARNESS_HTML` and sets the scene on `#root` before adding the script tag. It
    stubs the replay words the same way `openPaceHarness` does.
- `e2e/realistic-pace.spec.ts` init scripts:
  - `recordPace`, copied from `e2e/rapid-pace.spec.ts:43-65`. It also records
    `{ at }` each time the first enabled `[aria-label="Your actions"] button` appears (`barEnabled[]`).
  - `countWorker`: `__workerPosts` (wraps `Worker.prototype.postMessage`) and `__workerReplies` (wraps
    `window.Worker` so each instance's `message` events increment it).

### Rules and algorithms
- **Realistic draw**: `realisticDelayMs(0) = 800`, `realisticDelayMs(0x80000000) = 800 + 1050 = 1850`, and
  `realisticDelayMs(0xFFFFFFFF) = 800 + floor(4294967295 × 2101 / 4294967296) = 800 + 2100 = 2900`.
- **Gap at Realistic** (A-1): the step is scheduled at T0. The decision starts at T0 + ~0 and replies at
  T0 + L. The action shows at T0 + max(d, L) + render. With L < 800 ms (the expected latency), the shown gap
  is d + render, which lies in [800, 2900 + render].
- **Headless 200-action run** (SPEC-04), on `vi.useFakeTimers()`:
  ```
  gen = new Xoshiro128(0x5eed); latencies = [0, 40, 150, 300, 799]   // cycled
  t = seatSession({ speed: 'realistic' }); gaps = []; i = 0
  for hand h = 1.. until gaps.length ≥ 200:
    t = dealHand(h === 1 ? t : nextHand(t), replayCodeFromWords([0x9e3779b9, 1, 2, h]))
    while nextStep(t) !== 'done':
      if 'user': assert vi.getTimerCount() === 0; t = applyUserAction(t, check if legal else call)
      if 'bot':  t0 = Date.now(); L = latencies[i++ % 5]; applied = null
                 scheduleBotAction({ delayMs: botActionDelayMs(t.config.speed, () => gen.nextUint32()),
                   decide: () => new Promise(r => setTimeout(() => r(decideTag(turn.view,
                     { random: botRandom(turn.seed) })), L)), apply: a => applied = a, fail: throw })
                 await vi.advanceTimersByTimeAsync(1) until applied !== null (≤ 4000 steps)
                 gaps.push(Date.now() - t0); t = applyBotDecision(t, turn, applied)
                 if nextStep(t) === 'user': assert vi.getTimerCount() === 0
  ```
- **Paused-clock meter** (SPEC-07, A-5), per bot action:
  1. `before = actionCount`. Step the clock 1 ms at a time (≤ 100) until `__workerPosts` grows.
  2. Poll in real time until `__workerReplies ≥ __workerPosts`.
  3. `runFor(799 − elapsed)`, wait 100 ms of real time, then assert `actionCount === before`.
  4. `runFor(3000 − 799)`, then `expect.poll(actionCount) > before` (real timeout 5 s).

### Error handling and configuration
- `realisticDelayMs` throws `RangeError('Delay word must be an integer from 0 to 4294967295, got <w>')` for a
  non-uint32 word. `botActionDelayMs` is total over `Speed`.
- `scheduleBotAction` never throws synchronously. A throw inside `decide` is routed to `fail`.
- Opt-in skip reasons: `'timing check: run npm run e2e:slow'` and `'timing measured in Chromium (A-6)'`.
- Failure messages name the offending gap: `bot action <n> (seat <s>, hand <h>): <ms> ms`.

## 6. Behaviour specification

### SPEC-01: The Realistic draw covers exactly 800–2900 whole ms, and Rapid draws nothing
- Verifies: AC#1, DoD#1
- Behaviour: Given the draw function, When it is called, Then:
  - `realisticDelayMs(0) === 800`, `realisticDelayMs(0x80000000) === 1850` and
    `realisticDelayMs(0xFFFFFFFF) === 2900`.
  - Each value is an integer.
  - `realisticDelayMs(-1)`, `realisticDelayMs(2 ** 32)` and `realisticDelayMs(1.5)` throw `RangeError`.
  - `botActionDelayMs('realistic', () => 0) === 800`.
  - `botActionDelayMs('rapid', spy) === 0` with `spy` never called.
  - Without `nextWord`, `botActionDelayMs('realistic')` calls `crypto.getRandomValues` once with a
    `Uint32Array` of length 1 and returns a value in [800, 2900].
  - `SPEEDS` equals `['rapid', 'realistic']`. `seatSession({ speed: 'realistic' }).config.speed ===
    'realistic'`, and `assertSessionConfig` still rejects `speed: 'fast'`.
- Verification: unit `tests/table/realistic-pace.test.ts::the realistic draw covers 800 to 2900 whole ms and rapid draws nothing`

### SPEC-02: scheduleBotAction applies at max(delay, decision), and Rapid sets one 0 ms timer
- Verifies: AC#1, AC#3
- Behaviour: Given `vi.useFakeTimers()`, When `scheduleBotAction` runs, Then:
  - delay 1000 and decision latency 200: apply is called at exactly 1000 ms, not at 999.
  - delay 1000 and latency 1300: apply is called at 1300.
  - delay 0: `vi.getTimerCount() === 1` right after the call, and apply is called after the decision with no
    further timer.
  - A rejecting `decide` at latency 50 with delay 2000: `fail` is called at 50, and apply never is.
  - A `decide` that throws synchronously calls `fail`.
  - cancel() before the gate, and cancel() after the decision but before the gate: neither apply nor fail is
    ever called, and `vi.getTimerCount() === 0`.
- Verification: unit `tests/table/bot-pace.test.ts::scheduleBotAction applies at the later of the delay and the decision`

### SPEC-03: Speed never changes the hand
- Verifies: AC#2
- Behaviour: Given the same pinned replay codes, When the headless loop of §5 plays 10 hands at `'rapid'` and
  then at `'realistic'` (delays drawn from `Xoshiro128(1)`), Then the two runs give identical action
  sequences, boards and results. The Realistic run also calls `nextWord` exactly once per bot action. This
  shows the delay draw is separate from the replay-code and bot streams (D-2).
- Verification: unit `tests/table/realistic-pace.test.ts::realistic and rapid play the same hands from the same replay codes`

### SPEC-04: 200 Realistic bot actions on a fake clock: every gap in 0.8–3.0 s, and spread across the range
- Verifies: AC#1, AC#2, DoD#1
- Behaviour: Given the headless run of §5 (6-max default, Realistic, seeded draw `Xoshiro128(0x5eed)`, cycled
  decision latencies `[0, 40, 150, 300, 799]` ms, check-else-call user), When 200 bot-action gaps have been
  measured in fake ms, Then:
  - every gap is ≥ 800 and ≤ 3000;
  - the gaps aren't all equal (`new Set(gaps).size > 1`);
  - `Math.min(...gaps) < 1200` and `Math.max(...gaps) > 2600`;
  - every gap equals `max(drawn delay, latency)`.

  The run is deterministic and takes under 5 s.
- Verification: acceptance `tests/table/realistic-pace.acceptance.test.ts::200 realistic bot actions each wait 0.8 to 3.0 s and spread across the range`

### SPEC-05: Headless: when a bot's action hands the turn to the user, nothing is scheduled
- Verifies: AC#3, DoD#1
- Behaviour: Given the SPEC-04 run, When any bot action leaves `nextStep(t) === 'user'`, Then
  `vi.getTimerCount() === 0` at that moment. At least 20 such moments occur in the run, and the user's
  action is applied with no fake time advanced.
- Verification: acceptance `tests/table/realistic-pace.acceptance.test.ts::after a bot acts into the user's turn no timer is pending`

### SPEC-06: Headless: with every other player all-in, only the user is ever to act
- Verifies: AC#4, DoD#1
- Behaviour: Given the A-7 heads-up table at `'realistic'`, When it is dealt with
  `replayCodeFromWords([0x9e3779b9, 1, 2, 3])`, Then:
  - `nextStep === 'user'` and Ava's player is `allIn: true` with stack 0;
  - after `applyUserAction` with the call ($2), `nextStep === 'done'` and the board has 5 cards;
  - no state in between has `nextStep === 'bot'`.
- Verification: acceptance `tests/table/realistic-pace.acceptance.test.ts::with every other player all-in only the user acts and no bot step occurs`

### SPEC-07: In the app on a paused clock, each Realistic bot action shows after 0.8 s and by 3.0 s, and the user's bar enables at once
- Verifies: AC#1, AC#3, DoD#1, DoD#7, DoD#8
- Behaviour: Given the realistic harness `six-max` scene with words `[0x9e3779b9, 1, 2, 3]`, the paused clock
  (`install({ time: 0 })`, `pauseAt(1000)`) and the init scripts, When the deal is run (≤ 100 fake ms) and the
  first hand is played with the user clicking Check or Call, Then:
  - Every bot action meters per §5: not shown at 799 fake ms and shown by 3000.
  - At least 5 bot actions are metered.
  - At every user turn reached straight after a bot action, at least one Your actions button is enabled
    with no further clock advance. That is checked by `expect.poll` in real time ≤ 2 s, with 0 fake ms. At
    least 1 such turn occurs, since seat 4 always acts before seat 5 preflop.
  - At the first user turn, `axeWithPausedClock` reports zero serious or critical violations.
  - `Hand over` is shown.
  - Every request has origin `http://localhost:4173`.

  Runs on every push, in Chromium and WebKit.
- Verification: acceptance `e2e/realistic-pace.spec.ts::each realistic bot action shows after 0.8 s and by 3.0 s of a paused clock and the user's bar enables at once`

### SPEC-08: In the app, with every other player all-in, the user's bar enables with no bot delay
- Verifies: AC#4, DoD#1
- Behaviour: Given the realistic harness `heads-up-all-in` scene, the paused clock and pinned words, When the
  clock is stepped 1 ms at a time, Then:
  - The Your actions bar has an enabled `Call $2` button within ≤ 100 fake ms of opening (the deal timer is
    0 ms).
  - Ava's seat shows `All-in`.
  - After clicking `Call $2`, `Hand over` is shown within ≤ 100 fake ms, stepped 1 ms at a time.
  - No 800 ms or longer wait occurs anywhere.

  Runs on every push, in both projects.
- Verification: acceptance `e2e/realistic-pace.spec.ts::with every other player all-in the user's bar enables with no bot delay`

### SPEC-09: Real time, 200 Realistic bot actions: gaps in 0.8–3.0 s, spread out, user bar within 100 ms (opt-in)
- Verifies: AC#1, AC#2, AC#3, DoD#1
- Behaviour: Given `TLH_SLOW_TESTS=1`, Chromium, the `six-max` scene with real timers (A-6), When the scripted
  user clicks Check or Call at every turn until ≥ 200 bot actions are recorded, Then:
  - Every bot gap (`botGaps`, as in `e2e/rapid-pace.spec.ts:81-96`) is in [800, 3000] ms.
  - The gaps aren't all equal, the minimum is < 1200 and the maximum is > 2600.
  - For every user turn that follows a bot action, the bar becomes enabled ≤ 100 ms after that action's
    change.
  - `{ samples, min, max, median }` is attached.

  The test timeout is 15 min.
- Verification: acceptance `e2e/realistic-pace.spec.ts::200 realistic bot actions in real time wait 0.8 to 3.0 s and the user's bar enables within 100 ms`

### SPEC-10: Lint, typecheck, tests, coverage and headless boundary
- Verifies: DoD#2, DoD#4, DoD#5
- Behaviour: Given the change, When `npm run lint`, `npm run typecheck` and `npm test` run, Then:
  - Each exits 0 with zero errors.
  - Coverage is ≥ 90% lines for `src/table/**` (including `bot-pace.ts`) and the other headless folders, and
    ≥ 70% overall.
  - `src/table/session.ts` and `src/table/bot-pace.ts` import no UI or browser-only module.
- Verification: command `npm run lint && npm run typecheck && npm test`

### SPEC-11: Playtest stays clean
- Verifies: DoD#6
- Behaviour: Given `session.ts` changes (type widening and pure delay functions), When the 10,000-hand playtest
  runs for cash and sit-and-go, Then each reports `Invariant violations: 0` and exits 0.
- Verification: command `npm run playtest -- --hands 10000 --seed 42 && npm run playtest -- --hands 10000 --seed 42 --game sng`

### SPEC-12: CI green and story documentation published
- Verifies: DoD#10, DoD#11
- Behaviour: Given branch `doit/TASK-3.18` is pushed, When CI runs, Then every job is green, with SPEC-09
  skipped there. A TASK-3.18 story document is published to Backlog.md. It states the 800–2900 ms draw, the
  separate random source, the 0 ms leaving rule (Q-3) and `npm run e2e:slow`.
- Verification: manual CI run on branch `doit/TASK-3.18` and `backlog doc list --plain`

### SPEC-13: Not-applicable DoD items
- Verifies: DoD#3, DoD#9, DoD#12
- Behaviour: Given the story adds no strategy content, and the golden-spot suite (E07-S14) and the offline
  service worker (E13-S07) are not Done, When judged, Then these items are N/A. No screen or dialog is added.
- Verification: manual Judge confirms the diff adds no strategy text and that E07-S14 and E13-S07 are not Done

## 7. Edge cases
- First bot action of a hand: the delay applies, measured from the deal change (SPEC-04, SPEC-07).
- A bot acts straight before the user: no timer is pending once the action shows (SPEC-05, SPEC-07, SPEC-09).
- Only the user can act because everyone else is all-in: no bot step exists (SPEC-06, SPEC-08). After the
  user's last action the board runs out at once (SPEC-08).
- The decision reply is slower than the drawn delay: it shows at the reply (SPEC-02). A reply over 3.0 s is a
  worker fault and out of scope. TASK-3.6 bounds the latency.
- The decision fails mid-delay: it surfaces at once (A-2, SPEC-02).
- Pause/prompt or unmount mid-delay: cancelled, and a fresh delay is drawn on resume (A-3, SPEC-02 cancel).
- Leave mid-hand at Realistic: bots act with 0 ms so the hand ends quickly before Home opens (D-4, Q-3).
- Uint32 boundaries 0 and 0xFFFFFFFF, and invalid words (SPEC-01).
- StrictMode double effects: the first schedule is cancelled by cleanup. A wasted draw is harmless.
- A Rapid session is unchanged: there is one 0 ms timer, and the locked Rapid tests run untouched (SPEC-02,
  plus the `e2e/rapid-pace.spec.ts` suite).
- Invalid input / permissions / concurrency beyond one bot step at a time: N/A, no new input.

## 8. Security considerations
- Randomness: the delay comes from the CSPRNG (D-2, Q-2). It is drawn before the decision exists and
  is independent of cards, seat and action, so it leaks no hidden information (REQ-025). It is not derived
  from the replay code or the bot seeds and does not consume them, so replays stay exact (SPEC-03).
- There is no new trust boundary, input, dependency or network origin. SPEC-07 checks every request's origin
  (DoD#8).
- Test harnesses are never imported by `src/` (D-6), so nothing test-only reaches `dist/`.

## 9. Non-functional
- REQ-011.2: every Realistic bot gap is in 0.8–3.0 s. Deterministic proof on every push: SPEC-04 (200
  actions, fake clock) and SPEC-07 (the app, paused clock). Wall-clock proof is opt-in: SPEC-09, in Chromium.
- REQ-024.4: the user's bar is enabled with no added wait. 0 fake ms on every push (SPEC-05, SPEC-07,
  SPEC-08), and ≤ 100 ms real time opt-in (SPEC-09).
- Every-push cost: under 5 s of Vitest time and under 30 s of e2e time per project.

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run e2e -- e2e/realistic-pace.spec.ts && npm run e2e:slow`
- New tests:
  - `tests/table/realistic-pace.test.ts` → SPEC-01, SPEC-03
  - `tests/table/bot-pace.test.ts` → SPEC-02
  - `tests/table/realistic-pace.acceptance.test.ts` → SPEC-04, SPEC-05, SPEC-06
  - `e2e/realistic-pace.spec.ts` → SPEC-07 and SPEC-08 (every push), SPEC-09 (opt-in)
- Judge's end-to-end scenario:
  1. `npm test`: SPEC-01 to SPEC-06 pass.
  2. `npm run e2e -- e2e/realistic-pace.spec.ts e2e/rapid-pace.spec.ts`: SPEC-07 and SPEC-08 pass in both
     projects, the Rapid every-push tests still pass, and SPEC-09 is skipped with the `e2e:slow` reason.
  3. `npm run e2e:slow`: SPEC-09 passes in Chromium. Its annotation shows min < 1200 and max > 2600.
  4. Mutation checks. Revert each after confirming:
     - Set `REALISTIC_MIN_DELAY_MS = 0`: SPEC-01, SPEC-04 and SPEC-07 fail.
     - Make the hook wait the delay on the user's turn too: SPEC-05 and SPEC-07 fail.
     - Start `decide` only after the gate: SPEC-02 fails.

## 11. Open questions
None. Q-1 (uniform 800–2900 ms, D-1), Q-2 (separate CSPRNG word per bot action, D-2) and Q-3 (0 ms while
leaving, D-4) were resolved with the recommended options on 2026-11-28 (autopilot).

## 12. Clarifications log
See `doit/TASK-3.18/qa.md`.
