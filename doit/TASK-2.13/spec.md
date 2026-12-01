# Spec: TASK-2.13 — Sit at a random seat with a random starting button

Status: READY (approved 2026-11-29, autopilot)
Task: TASK-2.13 · Parent/epic: TASK-2 (Launch and set up a session) · Requirements: REQ-010 (010.1, 010.2, 010.3) · Dream: limit-holdem-trainer

## 1. Summary
Each new session starts with the user at a seat drawn uniformly from all seats and the starting dealer button
drawn uniformly and independently from all seats. The line-up composed on Game Config is rotated, so every
bot keeps its place clockwise from the user (E06-S06). The draw is a pure function over 32-bit words. The app
feeds it `crypto.getRandomValues` once per Start game and tests feed it the seeded `Xoshiro128`. Game Config's
`You · Seat 5` row becomes `You · Seat chosen at random each session` (storyboard). The draw is built so that
the words `0, 0` reproduce today's seating. That keeps the existing e2e suites valid through one shared-helper
change and a few one-line pins.

## 2. Scope
- In scope:
  - `src/table/session.ts`: pure `uniformIndex`, `drawSeating` and `configWithSeating`.
  - `src/ui/App.tsx`: `startTable` draws the seating from a 2-word CSPRNG source and opens the Table with the
    rotated config. This one place covers both Start paths (direct, and after "End session and start").
  - `src/ui/config/GameConfigScreen.tsx`: the You row text.
  - `e2e/support/table-harness-bundle.ts` (unlocked shared helper): `stubReplayWords` also answers 2-word
    requests with `0, 0`, and a new exported `stubSeatingWords(words)` init script.
  - New tests, plus the locked-test amendments listed in Q-3.
- Not doing:
  - Changing the Game Config bot rows (their `Seat N` labels, order, names or styles). See Q-1.
  - Changing `configForPlayers`, `configForLineUp`, `resolveSessionConfig`, `seatSession`,
    `DEFAULT_SESSION_CONFIG`, `USER_SEAT` or `DEFAULT_BUTTON`. Unit tests and harnesses that seat a table
    directly keep today's seat 5 / seat-after-user button.
  - Redrawing on resume, rebuy, next hand or bust replacement. A resumed session keeps its stored seating, and
    the button keeps moving one seat per hand as today.
  - Any change to the playtest runner (`PLAYTEST_USER_SEAT = 1`, `src/playtest/runner.ts:51`) or to engine,
    bots or advice code.
  - Showing seat numbers on the Table. Changing the last-configuration record (it stores styles in clockwise
    order, which a rotation leaves unchanged, `src/table/last-config.ts:23-24`).
  - A setting to choose the seat.
- Scope budget: files=16, lines=560

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | AC#1/AC#2 tabulation: for each n in 2, 6, 10, one `Xoshiro128(SEED)` stream across all 1,000 `drawSeating` calls on `configForLineUp(DEFAULT_SESSION_CONFIG, n, 'Mixed')`. SEED is one literal constant in the test. The builder may pick any literal whose draws meet the ±3 pp fit criterion and must record it in a comment. Exact uniformity is proven separately by SPEC-05's exhaustive mapping check, which does not depend on a seed. | yes | With n = 2 and 1,000 draws, ±3 pp is only about 1.9 standard deviations, so roughly 1 seed in 4 misses somewhere across the six tabulations. The fit criterion is a sanity check. The mapping proof is the real guarantee. | A new seed per start; a wider bound (contradicts AC) |
| A-2 | The draw happens in `App.startTable`, not inside `GameConfigScreen`. `onStart` still hands over the composed (unrotated) config, so the locked Game Config render tests that read the `onStart` payload stay valid. `lastConfigOf` gets the unrotated config, which gives the same record either way. | yes | One call site covers both Start paths (`src/ui/App.tsx:327-334`, `:345`, `:360`, `:377`). | Draw in GameConfigScreen's Start handler |
| A-3 | AC#3's "seats 3 and 4 post the blinds" is checked on the first stored hand record (`actions[0]` = seat 3 `small-blind`, `actions[1]` = seat 4 `big-blind`). The user's position label reading `Big blind` is checked on the table. Rapid bots may already have acted when the user first sees the table, so the street amounts on screen are not a reliable check. | yes | The record is the ground truth for who posted. | Assert the `This street $n` markers only |

## 3. Current system
- `SessionConfig` already carries `userSeat` and `button` (`src/table/session.ts:105-107`).
  `assertSessionConfig` already accepts any user seat that matches the one user seat and any seated button
  (`src/table/session.ts:303-331`). Session records store and restore the whole config
  (`src/table/session-record.ts:57`, `:223`). Hand records store `button` and `userSeat` per hand
  (`src/table/hand-record.ts:90-91`). **The persisted format does not change.** Records written before this
  story (user 5, button 6, or other sizes from `configForPlayers`) parse unchanged.
- Today's seating: `configForPlayers` puts the user at `min(USER_SEAT, players)` with the button on the seat
  after the user (`src/table/session.ts:161-174`). `configForLineUp` places bot k k seats clockwise from the
  user (`src/bots/lineup.ts:58-85`). Game Config builds `seated` from these (`GameConfigScreen.tsx:116`) and
  renders the You row as `Seat {seated.userSeat}` (`GameConfigScreen.tsx:285-288`).
- The Table already draws the user at the bottom centre whatever the seat number: `seatSlot` and
  `slotPosition` are relative to `config.userSeat` (`src/table/table-view.ts:137-153`, `:222-224`), and
  `e2e/table-display.spec.ts:152-176` checks this for seats 5 and 1. It never shows seat numbers, only
  `data-seat` attributes. The dealer marker is `[data-part="dealer"]` (`src/ui/table/Table.tsx:108-113`).
- Position names: `positionName` (`src/table/table-view.ts:108-135`). With 6 seats and the button on 2, seat 3
  is `Small blind` and seat 4 is `Big blind`.
- Lineup name: `resolveLineUpName` compares styles relative to the user (`src/bots/lineup.ts:120-125`), so a
  rotation keeps `lineUp`.
- Randomness in the app: replay codes use 4-word `Uint32Array` requests (`src/engine/deck.ts:14-21`).
  Randomise line-up (`GameConfigScreen.tsx:80`) and the realistic delay (`src/table/session.ts:540-542`) use
  1-word requests. Nothing uses 2-word requests today.
- E2E stubs: 43 of the 50 specs that press Start game call `stubReplayWords`
  (`e2e/support/table-harness-bundle.ts:53-62`). It pins only 4-word requests and passes every other request
  to the real CSPRNG. `e2e/review.spec.ts:30-44` pins 4-word requests itself, and `e2e/randomise-lineup.spec.ts:21-32`
  pins 1-word requests. `e2e/next-hand.spec.ts:26-33` and others count 4-word requests only.
- Tests that read seat numbers after Start game without `stubReplayWords`: `e2e/lineup-choice.spec.ts:122-135`,
  `e2e/seat-style.spec.ts:83-127`, `:197-205`, `e2e/randomise-lineup.spec.ts:98-110`, `:167-171`,
  `e2e/review.spec.ts:126-129`, `:190-194`, `:234`. `e2e/last-config.spec.ts`, `e2e/opponent-styles.spec.ts`
  (sorted names+styles) and `e2e/splash.spec.ts` don't depend on seat numbers.
- Unit render tests are `renderToString` with no clicks (e.g. `tests/ui/home.acceptance.test.tsx:66-79`), so no
  vitest test reaches `startTable`.
- Seeded generator: `Xoshiro128.nextUint32` (`src/engine/seeded-random.ts:68-80`). `nextIntUnbiased` (`:90-103`)
  rejects word 0 for most n, so it would break the "0, 0 = today's seating" property and is **not** used.
- Storyboard: `dreams/limit-holdem-trainer/storyboards/Config.dc.html:75-78`. The You row is the label `You`
  followed by `Seat chosen at random each session`.
- Test runners: vitest `npm test` (coverage). Playwright `npm run e2e` against `npm run build && npm run preview`
  on port 4173, in Chromium and WebKit (`playwright.config.ts`). Axe via `expectNoSeriousAxeViolations` /
  `axeWithPausedClock`.
- Existing code to reuse:
  - `src/table/session.ts` → `configForLineUp`, `configForGameType`, `assertSessionConfig`, `DEFAULT_SESSION_CONFIG`, `TABLE_SIZES`.
  - `src/engine/seeded-random.ts` → `Xoshiro128` as the seeded word source in tests.
  - `e2e/support/hand-records.ts` → `storedRecords`, `storedSessions`, `playToResult`, `header`.
  - `e2e/support/paused-clock.ts` → `axeWithPausedClock`, `runUntil`/`runUntilMyTurn`.
  - `e2e/table-display.spec.ts:152-176` → the bottom-centre geometry check (copy it into the new spec; the locked file stays as it is).

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | Distribution: `a = uniformIndex(n)` then `b = uniformIndex(n)`, `userSeat = ((base - 1 + a) mod n) + 1` with `base = config.userSeat` (today's seat), `button = ((userSeat + b) mod n) + 1`. `uniformIndex` rejects words `>= floor(2^32 / n) * n` and returns `w mod n`, so it is exactly uniform. Both seats are uniform over 1..n and independent, because the button offset is a separate uniform draw. Words `0, 0` give today's seating. | `w % n` without rejection (bias up to n/2^32); `nextIntUnbiased` (rejects 0); drawing the absolute seat (breaks the zero-word pin) | Fair, exact, and lets existing tests pin today's seating with zeros. | yes | Approved by Q-2 (autopilot, recommended, 2026-11-29) |
| D-2 | Browser source: `crypto.getRandomValues(new Uint32Array(2))` once per Start game (another 2-word request only after a rejection, odds below 1 in 2^29). The words are never stored. Only the resulting seats are stored, in the SessionConfig. | Two 1-word requests (would collide with the Randomise line-up stub); deriving the seats from the replay code (4-word counters and pins would shift) | A 2-word shape is unused today, so no existing request counter or pin changes. | yes | Approved by Q-2 (autopilot, recommended, 2026-11-29) |
| D-3 | Seating is applied by rotation: every seat moves `d = (userSeat - config.userSeat) mod n` places, and names, kinds and styles travel with it. Bots keep their clockwise order from the user, so the Table looks the same around the user and only the seat numbers and button change. | Re-run `seatLineUp` at the new seat and remap edits (same result, more code) | Simplest. `lineUp` stays valid (relative comparison). | no | n/a |
| D-4 | You row on Game Config: `<span className="seat-label">You</span><span>Seat chosen at random each session</span>`. | — | Storyboard text (`Config.dc.html:77`). AC#4 requires it. | no | n/a (storyboard) |
| D-5 | Game Config bot rows are unchanged (`Seat N` = the line-up's composition seat with the user notionally at `min(5, n)`). | Relabel by clockwise order; drop the seat label | The table never shows seat numbers, so the mismatch is not visible there. Smallest change. Listed for the user's review. | yes | Approved by Q-1 (autopilot, recommended, 2026-11-29) |
| D-6 | Test pinning: `stubReplayWords` also writes `0, 0` into every 2-word `Uint32Array` request. New `stubSeatingWords(words: readonly number[])` writes `words` into every 2-word request and passes everything else through. The four locked specs that read seat numbers without `stubReplayWords` gain one `addInitScript(stubSeatingWords, [0, 0])` line each. | Production test hook (window flag or localStorage); a build-mode switch; editing all ~45 specs | Keeps production free of test hooks. One unlocked helper change covers 43 specs. The orchestrator unlocks each Q-3 file under its owner task before the build (see §10). | yes | Approved by Q-3 (autopilot, recommended, 2026-11-29) |

## 5. Design

### Files to create / modify
- `src/table/session.ts` — add `Seating`, `uniformIndex`, `drawSeating`, `configWithSeating`.
- `src/ui/App.tsx` — `seatingWords()` CSPRNG source; `startTable` opens the rotated config.
- `src/ui/config/GameConfigScreen.tsx` — the You row text.
- `e2e/support/table-harness-bundle.ts` — 2-word zero pin inside `stubReplayWords`; export `stubSeatingWords`.
- `tests/table/random-seat.test.ts` — new (unit: mapping, rejection, rotation, errors).
- `tests/table/random-seat.acceptance.test.ts` — new (AC#1, AC#2 tabulation; AC#3 seated model).
- `tests/ui/game-config-random-seat.acceptance.test.tsx` — new (You row text at 2, 6, 10 players).
- `e2e/random-seat.spec.ts` — new (AC#3, AC#4 in the browser; axe; network).
- Locked-test amendments (Q-3). The orchestrator runs `doit.py unlock <owner> <file>` for each file below before the build; the builder does not run unlocks:
  - `tests/ui/home.acceptance.test.tsx` (TASK-2.1): line 78 `['You', 'Seat 5']` → `['You', 'Seat chosen at random each session']`.
  - `tests/ui/game-config-lineup.acceptance.test.tsx` (TASK-2.5): lines 56 and 86, the same change.
  - `tests/ui/game-config-players.acceptance.test.tsx` (TASK-2.2): line 118 `['You', \`Seat ${userSeat}\`]` → `['You', 'Seat chosen at random each session']` (`userSeat` stays for the bot rows).
  - `e2e/players-choice.spec.ts` (TASK-2.2 and TASK-1.57, locked under both): line 120 regex → `/^You\s*Seat chosen at random each session$/`.
  - `e2e/lineup-choice.spec.ts` (TASK-2.5), `e2e/seat-style.spec.ts` (TASK-2.8), `e2e/randomise-lineup.spec.ts` (TASK-2.9), `e2e/review.spec.ts` (TASK-9.1): import `stubSeatingWords` and add `await page.addInitScript(stubSeatingWords, [0, 0]);` before the first `page.goto`. No expected value changes.

### Components, interfaces and data
- `export interface Seating { readonly userSeat: SeatNumber; readonly button: SeatNumber }`
- `export function uniformIndex(n: number, nextWord: () => number): number`
  - `n` must be an integer in 1..2^32, otherwise `RangeError('Index range must be a whole number from 1 to 2^32')`.
  - `limit = Math.floor(2^32 / n) * n`. It loops: `w = nextWord()`. If `w` is not an integer in 0..4294967295 it
    throws `RangeError(\`Random word out of range: ${String(w)}\`)` (same text as `randomBotStyles`). If `w < limit`
    it returns `w % n`. Otherwise it draws again.
- `export function drawSeating(config: SessionConfig, nextWord: () => number): Seating`
  - `n = config.players`. It draws `a` first and then `b` (each through `uniformIndex(n, nextWord)`), and
    applies D-1. It calls nothing else.
- `export function configWithSeating(config: SessionConfig, seating: Seating): SessionConfig`
  - `RangeError('Seats must be numbered 1 to the table size in ascending order')` unless `config.seats[i].seat
    === i + 1` for every i. `RangeError('Seat must be a whole number from 1 to the table size')` unless both
    `seating` fields are integers in 1..n.
  - `d = (seating.userSeat - config.userSeat + n) % n`. Each seat `s` becomes `((s - 1 + d) % n) + 1` with
    its name, kind and style. Seats are sorted ascending. `userSeat` and `button` come from `seating`.
    `gameType`, `stake`, `players`, `lineUp` and `speed` are kept. Result passes `assertSessionConfig`.
    `configWithSeating(c, { userSeat: c.userSeat, button: c.button })` deep-equals `c`.
- `src/ui/App.tsx`:
  - `function seatingWords(): () => number`: returns a source that, when its buffer is empty, refills it with
    `Array.from(globalThis.crypto.getRandomValues(new Uint32Array(2)))`, then yields the buffer's words in
    order.
  - `startTable(config, preset)`: `const seated = configWithSeating(config, drawSeating(config, seatingWords()));`
    then `lastConfigOf(config, preset)` and the write stay as they are, and `openTable({ name: 'table', config: seated })`.
- `GameConfigScreen` You row: `<li><span className="seat-label">You</span><span>Seat chosen at random each session</span></li>`.
- `e2e/support/table-harness-bundle.ts`:
  - `stubReplayWords(words)`: in addition to today's 4-word behaviour, a 2-element `Uint32Array` gets `[0, 0]`.
  - `export function stubSeatingWords(words: readonly number[]): void`: init script. A 2-element `Uint32Array`
    gets `words` (it must have length 2). All other calls go to the function it wraps. Added after
    `stubReplayWords`, it overrides that zero pin.

### Rules and algorithms
- Limits: n = 2, 4, 8 → limit 2^32 (nothing rejected). n = 6 → 4294967292 (words 4294967292..4294967295
  rejected; 4294967291 → 5). n = 10 → 4294967290. n = 3 → 4294967295.
- Worked examples (configs from `configForLineUp(DEFAULT_SESSION_CONFIG, n, 'Mixed')`):
  - n = 6, base user 5: words `0, 0` → user 5, button 6 (today's seating, config unchanged).
  - n = 6: words `5, 3` → user `((4 + 5) mod 6) + 1 = 4`, button `((4 + 3) mod 6) + 1 = 2`. d = 5: Ava 6 → 5,
    Ben 1 → 6, Cal 2 → 1, Dee 3 → 2, Eli 4 → 3, You 5 → 4. Blinds: seat 3 small, seat 4 (user) big. `lineUp` stays `Mixed`.
  - n = 2, base user 2: words `1, 0` → user 1, button 2. Heads-up: the button (seat 2, bot) posts the small blind.
  - n = 10, base user 5: words `9, 9` → user 4, button 4 (the user is on the button).
  - n = 6: words `4294967295, 4294967292, 11, 0` → a = 11 mod 6 = 5 after two rejections, b = 0 → user 4,
    button 5. Four words consumed.

### Error handling and configuration
- `crypto.getRandomValues` always yields valid words, and Game Config configs are dense, so the UI path does
  not throw. Bad injected words or configs throw the RangeErrors above. There is no new setting and no new
  storage field.

## 6. Behaviour specification

### SPEC-01: 1,000 seeded starts give each seat the user 1/n of the time within 3 pp
- Verifies: AC#1, DoD#1
- Behaviour: Given, for each n in 2, 6, 10, `c = configForLineUp(DEFAULT_SESSION_CONFIG, n, 'Mixed')` and one
  `rng = new Xoshiro128(SEED)` (A-1), When `drawSeating(c, () => rng.nextUint32())` runs 1,000 times and
  `userSeat` is tabulated, Then the counts cover exactly seats 1..n, sum to 1,000, and each count / 1000 is
  within 0.03 of 1/n. The applied config `configWithSeating(c, s)` has its one user seat at `s.userSeat` every
  time.
- Verification: acceptance `tests/table/random-seat.acceptance.test.ts::1000 seeded session starts seat the user at every seat 1/n of the time within 3 points`

### SPEC-02: 1,000 seeded starts give each seat the button 1/n of the time within 3 pp
- Verifies: AC#2, DoD#1
- Behaviour: Given the same setup as SPEC-01, When `button` is tabulated over the 1,000 draws, Then the counts
  cover exactly seats 1..n, sum to 1,000, and each count / 1000 is within 0.03 of 1/n.
- Verification: acceptance `tests/table/random-seat.acceptance.test.ts::1000 seeded session starts put the button on every seat 1/n of the time within 3 points`

### SPEC-03: A 6-player start with the user at seat 4 and button 2 deals the first hand with blinds on 3 and 4
- Verifies: AC#3, DoD#1
- Behaviour: Given `c = configForLineUp(DEFAULT_SESSION_CONFIG, 6, 'Mixed')` and words `5, 3`, When
  `seated = configWithSeating(c, drawSeating(c, source))` is passed to `seatSession` and the first hand is
  dealt, Then `seated.userSeat` is 4 and `seated.button` is 2. The seats in order are `1 Cal, 2 Dee, 3 Eli,
  4 You, 5 Ava, 6 Ben` with their Mixed styles, and `lineUp` is `Mixed`. The hand's button is 2, its first
  two actions are seat 3 `small-blind` 2 and seat 4 `big-blind` 4, and `tableView` gives the user the
  `Big blind` position, `slot` null (bottom centre), and `isButton` true only on seat 2.
- Verification: acceptance `tests/table/random-seat.acceptance.test.ts::a 6-player start drawn at seat 4 with the button on 2 posts blinds from seats 3 and 4`

### SPEC-04: In the browser, the drawn seat and button reach the table, the records and the SessionConfig
- Verifies: AC#3, AC#4, DoD#1, DoD#7, DoD#8
- Behaviour: Given init scripts `stubReplayWords(WORDS)` then `stubSeatingWords([5, 3])`, a request recorder
  that counts 2-element `Uint32Array` requests, and the paused clock, When the user opens New game at the
  default 6 players and chooses Start game, Then:
  - `li[data-user]` has `data-seat="4"`, its horizontal centre is within 2 px of `.table-felt`'s, and every bot
    seat's bottom edge is above the user's.
  - exactly one `[data-part="dealer"]` exists, inside `li[data-seat="2"]`.
  - the user's position reads `Big blind`.
  - the stored session record's `config.userSeat` is 4 and `config.button` is 2.
  - after the first hand ends (the user folds at each turn), the first stored hand record has `button` 2,
    `userSeat` 4, and `actions[0]`/`actions[1]` of seat 3 `small-blind` and seat 4 `big-blind`.
  - exactly one 2-word request was made.

  Axe reports no serious or critical violations on the Table. Every request goes to the app's own origin.
- Verification: acceptance `e2e/random-seat.spec.ts::a session drawn at seat 4 with the button on 2 seats the user at the bottom centre with blinds from seats 3 and 4`

### SPEC-05: Seating is drawn once per new session, never on resume, and stored in SessionConfig
- Verifies: AC#4, DoD#1, DoD#7
- Behaviour: Given `stubSeatingWords([5, 3])` and the 2-word request counter, When the user starts a game, goes
  ← Home (pausing), then chooses Resume, Then the request count is still 1 and `li[data-user]` still has
  `data-seat="4"`. When the user then goes Home → New game → Start game → "End session and start", Then the
  count is 2 and the new session's stored record has `config.userSeat` 4 and `config.button` 2 (the stub
  repeats).
- Verification: acceptance `e2e/random-seat.spec.ts::seating is drawn for each new session and kept on resume`

### SPEC-06: Game Config's You row shows the random-seat text
- Verifies: AC#4, DoD#1
- Behaviour: Given Game Config rendered with `renderToString` for `configForLineUp(DEFAULT_SESSION_CONFIG, n,
  'Mixed')` at n = 2, 6 and 10, When the Opponents rows are read, Then the last row's spans are exactly `You`
  and `Seat chosen at random each session`. No row contains `Seat 5` next to `You`. The bot rows are unchanged
  (n − 1 rows `Seat N`, name, style). In the browser (SPEC-04's spec, before Start game) the You row reads
  `You` + `Seat chosen at random each session`, and axe on Game Config reports no serious or critical violations.
- Verification: acceptance `tests/ui/game-config-random-seat.acceptance.test.tsx::the you row says the seat is chosen at random each session`

### SPEC-07: uniformIndex is exactly uniform and drawSeating/configWithSeating follow the rules
- Verifies: AC#1, AC#2, AC#3, DoD#1
- Behaviour: Given a recording word source:
  - Exactness: for n in 2..10, words `0 .. 12·n − 1` each fed once give every result 0..n−1 exactly 12 times.
    `limit − 1` returns `(limit − 1) % n`, and `limit` is rejected (the next word is used), with limit as in §5.
    At n = 2, 4, 8, `4294967295` is accepted.
  - Bad words `-1`, `1.5`, `4294967296`, `NaN` throw `RangeError('Random word out of range: <w>')`. n = 0
    throws the range-size RangeError.
  - `drawSeating` reproduces every worked example in §5 (including the 4-word rejection case) and calls the
    source exactly twice when nothing is rejected.
  - `configWithSeating` reproduces the n = 6 rotation, keeps `lineUp` for Mixed, Tough and Soft at n = 2..10 for
    every user seat, returns a config that passes `assertSessionConfig`, and returns a deep-equal config for
    `{ userSeat: c.userSeat, button: c.button }`. A non-dense seat list or seats 0 / n + 1 throw the §5 RangeErrors.
  - For every n in 2..10, words `0, 0` give `userSeat = min(5, n)` and the button on the seat after it, which
    equals `configForPlayers`.
- Verification: unit `tests/table/random-seat.test.ts::uniformIndex rejects only the top remainder and seating rotates the line-up around the drawn seat`

### SPEC-08: Earlier stories' suites pass with only the Q-3 amendments; playtest and resume unaffected
- Verifies: DoD#1, DoD#6, DoD#7
- Behaviour: Given the Q-3 amendments (You-row text in four files, one `stubSeatingWords` line in four
  specs) and the `stubReplayWords` zero pin, When the full unit and e2e suites run in Chromium and WebKit, Then
  they pass. No other locked expected value changes. Session-record tests that restore older records
  (user 5, button 6) pass unchanged. `src/playtest`, `src/engine`, `src/bots` and `src/advice` are not modified.
- Verification: integration `npm test && npm run e2e`

### SPEC-09: Lint, typecheck, tests, coverage and the headless boundary
- Verifies: DoD#2, DoD#4, DoD#5
- Behaviour: Given the change, When the checks run, Then lint, typecheck and tests pass with zero errors and the
  coverage thresholds hold. `uniformIndex`, `drawSeating` and `configWithSeating` use no `crypto`,
  `Math.random` or DOM. Only `src/ui/App.tsx` calls `crypto` for the seating.
- Verification: command `npm run lint && npm run typecheck && npm test`

### SPEC-10: CI green and story documentation published
- Verifies: DoD#10, DoD#11
- Behaviour: Given the branch is pushed, When CI runs, Then every job is green. A story doc is published with
  `backlog doc create`. It covers the per-session draw (D-1/D-2), the rotation (D-3), the You row text, the
  no-redraw-on-resume rule, and the e2e pinning helpers (D-6).
- Verification: manual CI run on branch `doit/TASK-2.13` and `backlog doc list --plain`

### SPEC-11: Not-applicable DoD items
- Verifies: DoD#3, DoD#6, DoD#9, DoD#12
- Behaviour: No golden-spot suite and no service worker exist yet. The story adds no strategy content. Engine,
  bots and advice code are unchanged, so the 10,000-hand playtest is unaffected.
- Verification: manual Judge confirms no golden-spot suite, no service worker and no strategy content, and that `git diff --stat main -- src/engine src/bots src/advice src/playtest` is empty

## 7. Edge cases
- Heads-up (n = 2): one rejection-free word each. The user may be the button (small blind) or the big blind (SPEC-07).
- 10 players: the user can sit on the button (SPEC-07 worked example).
- Rejected words: redraw, possibly another 2-word request in the browser (SPEC-07).
- Resume, rebuy, next hand: no redraw (SPEC-05). Older stored records without a drawn seat parse unchanged
  (SPEC-08, §3).
- "End session and start" path: draws through the same `startTable` (SPEC-05).
- Invalid injected words or non-dense configs: RangeError (SPEC-07). These cannot occur from Game Config.
- Concurrency, permissions, network failure: N/A (one synchronous draw on a click; no I/O).

## 8. Security considerations
- Randomness: the seats come from `crypto.getRandomValues` (CSPRNG) with exact rejection sampling (D-1). They
  can't be predicted or influenced by user input. Seeded sources appear only in tests.
- The drawn words are not stored. The seats are stored in the existing SessionConfig fields, already validated
  on restore by `assertSessionConfig`.
- No new dependencies, inputs or network requests (SPEC-04 checks the origin).

## 9. Non-functional
- One extra 2-word CSPRNG request per Start game, which costs nothing measurable.
- The 1,000-start tabulations (3 × 1,000 draws) are fast correctness checks and stay in the normal suite
  (standing rule). No speed or scale checks are added.
- Accessibility: plain text row, axe zero serious/critical on Game Config and Table (SPEC-04, SPEC-06).

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run build && npm run preview`, then open `http://localhost:4173` → New game → Start game (or `npm run dev`)
- New tests:
  - `tests/table/random-seat.acceptance.test.ts` → SPEC-01, SPEC-02, SPEC-03
  - `tests/table/random-seat.test.ts` → SPEC-07
  - `tests/ui/game-config-random-seat.acceptance.test.tsx` → SPEC-06
  - `e2e/random-seat.spec.ts` → SPEC-04, SPEC-05 (and SPEC-06's browser check)
- Locked-test unlocks: before the build, the orchestrator (not the builder) runs from the project root:
  - `python3 SKILL_DIR/scripts/doit.py unlock TASK-2.1 tests/ui/home.acceptance.test.tsx --reason "TASK-2.13 AC#4 (Q-3): You row text"`
  - `python3 SKILL_DIR/scripts/doit.py unlock TASK-2.5 tests/ui/game-config-lineup.acceptance.test.tsx --reason "TASK-2.13 AC#4 (Q-3): You row text"`
  - `python3 SKILL_DIR/scripts/doit.py unlock TASK-2.2 tests/ui/game-config-players.acceptance.test.tsx --reason "TASK-2.13 AC#4 (Q-3): You row text"`
  - `python3 SKILL_DIR/scripts/doit.py unlock TASK-2.2 e2e/players-choice.spec.ts --reason "TASK-2.13 AC#4 (Q-3): You row text"`
  - `python3 SKILL_DIR/scripts/doit.py unlock TASK-1.57 e2e/players-choice.spec.ts --reason "TASK-2.13 AC#4 (Q-3): You row text"`
  - `python3 SKILL_DIR/scripts/doit.py unlock TASK-2.5 e2e/lineup-choice.spec.ts --reason "TASK-2.13 AC#1-2 (Q-3): pin seating words 0,0"`
  - `python3 SKILL_DIR/scripts/doit.py unlock TASK-2.8 e2e/seat-style.spec.ts --reason "TASK-2.13 AC#1-2 (Q-3): pin seating words 0,0"`
  - `python3 SKILL_DIR/scripts/doit.py unlock TASK-2.9 e2e/randomise-lineup.spec.ts --reason "TASK-2.13 AC#1-2 (Q-3): pin seating words 0,0"`
  - `python3 SKILL_DIR/scripts/doit.py unlock TASK-9.1 e2e/review.spec.ts --reason "TASK-2.13 AC#1-2 (Q-3): pin seating words 0,0"`
  The orchestrator also notes each unlock on the owner task.
- Builder order: first the `e2e/support/table-harness-bundle.ts` helper change, then the source change, then
  the Q-3 amendments (edit exactly as listed in §5). Any other locked-test failure is escalated, not edited.
- Judge end-to-end scenario: fresh browser → New game. The You row reads "Seat chosen at random each session".
  Start game several times (Home → New game → Start → End session and start). The user is always at the
  bottom centre, the dealer button and the blinds land on varying seats, and the bots keep their clockwise
  order from the user (Ava first on the left). Pause and Resume: the seating is unchanged.

## 11. Open questions
None. Q-1, Q-2 and Q-3 were answered with the recommended option (autopilot, 2026-11-29). See `doit/TASK-2.13/qa.md`.

## 12. Clarifications log
See `doit/TASK-2.13/qa.md`.
