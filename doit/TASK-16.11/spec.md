# Spec: TASK-16.11 — Replays reproduce every bot bluff

Status: READY (approved 2026-12-15; no ask items — autopilot)
Task: TASK-16.11 · Parent/epic: TASK-16 · Requirements: REQ-110 (REQ-110.8, REQ-110.12) · Dream: bot-bluffing

## 1. Summary
Bots already draw every decision, bluffs included, from the seeded per-decision generator
(`botRandom(botDecisionSeed(code, view))`, `src/playtest/policy.ts:16-30`, `src/table/session.ts:789-798`). This story
adds no product code. It adds the tests that prove the guarantees: a 1,000-hand Mixed 6-max replay reproduces every bot
action and every bluff (REQ-110.8); replay codes captured at v1.1.0 still deal the same hole cards and board
(REQ-110.12); and hand history and statistics stored by v1.1.0 load with no migration and show the same values
(REQ-110.12). The v1.1.0 fixtures are captured once from git tag `v1.1.0` (commit `4254c346`) and never regenerated.

## 2. Scope
- In scope:
  - New acceptance test `tests/playtest/bluff-replay.acceptance.test.ts` (AC#1), in the normal suite.
  - New acceptance test `tests/playtest/v110-deals.acceptance.test.ts` and fixture `tests/fixtures/v1.1.0/deals.json` (AC#2).
  - New acceptance test `tests/storage/v110-stored-data.acceptance.test.ts` and fixture
    `tests/fixtures/v1.1.0/stored-data.json` (AC#3).
  - New test helper `tests/support/v110-compat.ts` (`dealToRiver`, `storedReads`, `seedStores`, `dumpStores`), used by
    the two v1.1.0 tests and, copied into a scratch worktree at `v1.1.0`, by the one-off capture (§5 "Capture").
  - `.prettierignore`: one line `tests/fixtures` (A-3).
  - Docs: one short paragraph each in `docs/storage/migrations.md` (the v1.1.0 stored-data test and when it must be
    re-pinned) and `docs/storage/hand-records.md` (stored replay codes deal the same cards in later versions; the v1.1.0
    deals test).
- Not doing:
  - Any change under `src/**` (bots, engine, playtest runner/CLI, storage, UI). No bot behaviour change, so no
    `--check-styles` playtest run is needed (DoD#5 does not apply) and no review text (DoD#6 does not apply).
  - Editing any existing test, locked or not. In particular `tests/playtest/bot-replay.acceptance.test.ts` (TASK-6.15,
    locked) keeps its opt-in 1,000-hand runs unchanged, although the new test overlaps them.
  - A replay-code entry in the app UI (the app has none; replays run through `replayWithBots` and the playtest CLI
    `--replay-code`, `src/playtest/runner.ts:511-533`, `src/playtest/cli.ts:205-257`).
  - Fixtures from versions before v1.1.0 (no v1.0.0 tag exists; the deal code is unchanged since TASK-3.10, §3).
  - Changes to `package.json` scripts, `test:slow`, `tools/ci/sweep-weights.json`, CI workflows or e2e. No e2e journey.
- Scope budget: files=10, lines=520   (3 tests ≈ 300, support ≈ 130, 2 single-line fixtures = 2, `.prettierignore` 1, docs ≈ 14)

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | The 1,000-hand replay runs in the normal suite, not the slow group. | yes | Measured in a scratch worktree at HEAD: recording plus replaying 1,000 Mixed 6-max hands takes about 5 s without coverage (the CI sweep shards run without coverage) and about 16 s under `--coverage`. Many normal acceptance files take 20–100 s (`tools/ci/sweep-weights.json`). It is a correctness check, not a speed or scale check. | Put it behind `TLH_SLOW_TESTS=1` and run 100 hands in every push, as TASK-6.15 did |
| A-2 | AC#1 uses the TASK-6.15 setup: cash, 6 seats, `lineUp: 'Mixed'`, playtest seed 15, and a user seat on random legal moves from one `Xoshiro128(2026)`, so user actions do not follow from the replay code. | yes | Same seed as the locked TASK-6.15 test (`tests/playtest/bot-replay.acceptance.test.ts:19-20`). Measured: 38 bluffs in 1,000 hands (17 continuation-bet, 14 semi-bluff, 7 river) and 991 hands with a user action. | Another seed; a check/call user |
| A-3 | Both v1.1.0 fixtures are stored as single-line JSON under `tests/fixtures/v1.1.0/`, and `tests/fixtures` is added to `.prettierignore`. | yes | The stored-data fixture is about 216 KB. Prettier would turn it into roughly 7,000 lines, which hides the real diff and breaks the scope budget. `tests/advice/fixtures` has the same exemption. Side effect: `.prettierignore` is on the tooling list (`tools/ci/tooling-changed.js:34`), so CI on this branch also runs the tooling tests once. | Prettier-format the fixtures and raise the line budget |
| A-4 | AC#2 fixture: 40 replay codes. 30 codes are `handReplayCode(2026, k, game)` for k = 1..30, with sng for even k and cash for odd k, size `2 + (k % 9)`, button `1 + (k % size)`, and sng level `1 + (k % 10)`. The other 10 come from `newReplayCode()` at capture time, cash, size `2 + ((4k) % 9)`, button `1 + (k % size)`. Every seat starts with the game's default stack. | yes | Covers every table size 2–10, both games, sng levels 1–10, playtest-style codes and fully random app-style codes. | More codes; also capture a v1.1.0 Mixed playtest's own hands |
| A-5 | "Hand history and statistics" (AC#3) means everything the app reads from storage at launch and on its screens. That is every stored hand, session, report, setting, last config, action-log preference, persistent-storage flag and last-run version, plus the derived views the UI shows: `filteredStatisticsView` for 3 groupings × 5 filters, the latest report's `reportView`/`rateTiles`/`hintTile`/`timeTiles`, and the paused session with its `restoreSession` table. Time zone is pinned to `America/Phoenix` at capture and in the test, so the Day grouping is stable. | yes | These are the calls `src/ui/App.tsx:223,264,290,299,680-686` and `src/ui/report/ReportScreen.tsx:85-88` make. | Render the real screens in happy-dom |
| A-6 | The v1.1.0 stored data is a scripted 2-session history: a 16-hand cash Mixed 6-max session (ended, with its report) and an 8-hand sit-and-go Mixed 6-max session (left paused), plus non-default settings. Played on the worker path with graded decisions (§5 "Capture"). | yes | Covers both game types, an ended and a paused session, a report, trend-summary chunks, settings and meta. About 216 KB. | More hands (≥ 500 would also exercise the 500-hand chart points, at ≈ 4 MB) |
| A-7 | No `tools/ci/sweep-weights.json` entry for the new files (they default to 1 s). | yes | Lean CI rule; a shard imbalance of a few seconds is harmless. | Add measured weights |

## 3. Current system
- Bot randomness: `seatGenerator(code, seat)` = `Xoshiro128(fnv1a32(code/seat))`; `botDecisionSeed(code, view)` is the
  (botDecisionIndex+1)-th draw; `botRandom(seed)` makes the decision generator (`src/engine/bot-random.ts:16-41`).
  Playtest bots: `seededTagPolicy` / `seededStylePolicy` (`src/playtest/policy.ts:16-30`). App bots: `botTurn` derives
  the seed on the main thread (`src/table/session.ts:789-798`), and the worker decides with
  `decideStyle(view, style, botRandom(seed))` (`src/table/advice-service.ts:54,69-72`). Bluffs are chosen inside
  `decideTagTraced`. `decideStyleTraced` returns `{action, value, bluff}` (`src/bots/decide.ts:16-30`,
  `src/bots/bluff.ts:24-29`). Today only TAG has bluff rules.
- Bluff records: `PlaytestSeams.onBet` receives a `BetRecord` with `hand`, `actionNumber` (1-based, blinds excluded),
  `seat`, `style`, `action`, `reason` (`'value'` or a bluff reason) (`src/playtest/runner.ts:141-150`,
  `src/playtest/bet-record.ts:8-50`). `runPlaytest` keeps `seams.onBet` when it adds the line-up `makePolicy`
  (`src/playtest/runner.ts:397-400`), so line-up bots pass their decisions to the sink (`policy.ts:59-66`).
- Replay: `replayWithBots(record, lineUp, userPolicy)` re-deals `record.replayCode` at the record's table and lets the
  bots decide again, with no earlier showdowns (`src/playtest/runner.ts:511-533`). `replayHand(record)` re-applies
  recorded actions (`:483-500`). `playHand(code, size, button, number, seams, setup)` (`:232-326`).
- Deal: `shuffledDeck(code)` (`src/engine/deck.ts:44-55`), last changed in TASK-3.10 (`71bece3d`). `git diff v1.1.0 HEAD`
  is empty for `src/engine`, `src/storage`, `src/stats`, `src/table/hand-record.ts` and `src/table/session-record.ts`,
  so these tests are regression guards: they pass today (prototyped, §9).
- Storage: `openHandStore(factory, name, openTimeoutMs, schema)` (`src/storage/hand-store.ts:438-443`), `APP_SCHEMA`
  version 6 with one step per version (`src/storage/migrations.ts:175-227`). A step runs only when the stored version is
  below `schema.version`. `trendData()` writes trend-summary chunks only for hands that lack one (`hand-store.ts:321,401`).
- Tests: Vitest (`vite.config.ts:24-38`); `npm test` = `vitest run --coverage` with thresholds of 70% overall and 90% for
  `src/{engine,bots,advice,stats,playtest,table}/**`. `fake-indexeddb` `IDBFactory` is used for storage tests
  (`tests/storage/resume.acceptance.test.ts:1,46-62`). `pinTimeZone` is in `tests/support/time-zone.ts:6-16` (present at
  v1.1.0 too). The v1.0.0 lone-fold fixture (`tests/table/lone-fold-session.v1.0.0.json`) holds derived report figures,
  not stored records, so it can't serve AC#3.
- Existing code to reuse:
  - `src/playtest/runner.ts` → `runPlaytest` (with `onBet`), `replayWithBots`, `replayHand`, `playHand`, `handReplayCode`,
    `GAMES`, `PLAYTEST_USER_SEAT`.
  - `src/playtest/policy.ts` → `randomMovePolicy`, `scriptedPolicy`.
  - `src/bots/lineup.ts` → `seatLineUp('Mixed', size, 1)`.
  - `src/engine/player-view.ts` → `playerView(state, seat)`; `src/engine/bot-random.ts` → `botDecisionSeed`.
  - `src/table/advice-service.ts` → `handleAdviceRequest({kind:'bot'|'grade', …})` (the worker path, as in
    `tests/table/lone-fold-stats.acceptance.test.ts:48-73`).
  - `src/engine/cards.ts` → `formatCard`.
  - `tests/support/time-zone.ts` → `pinTimeZone`.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | No `src` change. AC#1 compares the replay's full action list (from `replayWithBots`) with the original, and locates each bluff from the original run's `onBet` records. | Add an `onBet` parameter to `replayWithBots` to compare bluff reasons on replay | Identical actions at the bluff's index are the user-observable guarantee. A `src` change would add coverage and re-pin risk for no new evidence. | no | n/a |
| D-2 | AC#1 also checks the app's worker path: for each bluff, the state before it is rebuilt with `replayHand`, and `handleAdviceRequest({kind:'bot', view: playerView(state, seat), style, seed: botDecisionSeed(code, view)})` must return the same action. | Rely on `tests/bots/tag-seed-parity.acceptance.test.ts` (TAG only, no bluff focus) | The player studies bluffs in the app, so its bots must make the same bluff. Prototyped: all 38 match, about 0.1 s. | no | n/a |
| D-3 | AC#3 seeds a fresh `IDBFactory` from the fixture's own store definitions (name, keyPath, autoIncrement) at the captured version, not through `APP_SCHEMA`. "Without migration" is checked by opening through `openHandStore` with a spy copy of `APP_SCHEMA` that logs every step run. | Seed via `openHandStore` then raw puts | The database then has exactly v1.1.0's layout. Prototyped: the spy logs nothing at version 6, and logs `[5]` when the database is seeded at version 5. | no | n/a |
| D-4 | A shared helper module `tests/support/v110-compat.ts` holds the deal and read/dump code. The capture copies it unchanged into the v1.1.0 worktree. | Inline code in each test; commit a capture tool | One definition means the capture and the check can't drift. No new tooling code. | no | n/a |

## 5. Design

### Files to create / modify
- `tests/playtest/bluff-replay.acceptance.test.ts` — AC#1 (SPEC-01, SPEC-02).
- `tests/playtest/v110-deals.acceptance.test.ts` — AC#2 (SPEC-03, SPEC-04).
- `tests/storage/v110-stored-data.acceptance.test.ts` — AC#3 (SPEC-05..SPEC-08).
- `tests/support/v110-compat.ts` — shared helpers (D-4).
- `tests/fixtures/v1.1.0/deals.json` — captured at `4254c346`, single line.
- `tests/fixtures/v1.1.0/stored-data.json` — captured at `4254c346`, single line.
- `.prettierignore` — add `tests/fixtures` (A-3).
- `docs/storage/migrations.md` — paragraph: the v1.1.0 stored-data test; a schema version bump must re-pin it.
- `docs/storage/hand-records.md` — paragraph under `replayCode`: stored codes deal the same cards in later versions
  (REQ-110.12); bot actions can differ.

### Components, interfaces and data
`tests/support/v110-compat.ts` (no Vitest imports; must compile at both `4254c346` and HEAD, so it uses only APIs present
at both. Checked: `playHand`, `PolicyFactory(code, seat)`, `formatCard`, `openHandStore`, the store readers,
`filteredStatisticsView`, `ALL_TRENDS`, `reportView`, `rateTiles`, `hintTile`, `timeTiles`, `restoreSession` all exist
at `4254c346`):
- `interface DealCase { replayCode: string; game: GameType; size: number; button: number; level?: number }`
- `dealToRiver(c: DealCase): { holeCards: [seat: number, cards: string][]; board: string }`. It calls `playHand(c.replayCode,
  c.size, c.button, 1, { makePolicy: () => checkOrCall }, { game: c.game, level? })`, where every seat checks if it can,
  else calls. Hole cards are `formatCard` strings joined by a space ("Jd 9h"), in seat order. The board is the 5 cards
  joined by spaces.
- `storedReads(store, hands: [sessionId, handNumber][], sessions: string[]): Promise<unknown>`. It returns, after a JSON
  round trip: `count()`; `get` of each listed hand; `getSession` and `getReport` of each session;
  `latestReport()` → `{report, rejected: n, view: reportView, tiles: rateTiles, hint: hintTile, times: timeTiles}`;
  `pausedSession()` → `{session, rejected: n, restored: restoreSession(session)}`; `trendData()` with its Maps as entry
  arrays; and `filteredStatisticsView(trend, filter, grouping)` for groupings `hands`, `session`, `day` × filters `all`
  (`ALL_TRENDS`), `6-max` (tableSize), `cash`, `sit-and-go` (gameType) and `Mixed` (lineUp). It also returns
  `readSettings`, `readPersistentStorage`, `readLastConfig`, `readActionLogCollapsed` and `readLastRunVersion`.
- `dumpStores(factory): Promise<{version, stores: {name, keyPath, autoIncrement, entries: {key, value}[]}[]}>`. It is a
  raw read of every object store, with `getAllKeys` and `getAll` in one readonly transaction.
- `seedStores(factory, dump): Promise<void>`. It opens `DB_NAME` at `dump.version`, creates each store from its
  definition in `onupgradeneeded`, then `put(value)` (in-line keyPath) or `put(value, key)` for every entry. It throws on
  any error.

Fixture formats (single-line JSON):
- `deals.json`: `{"capturedAt":"4254c346","deals":[{replayCode, game, size, button, level?, holeCards, board}, …40]}`.
- `stored-data.json`: `{"capturedAt":"4254c346","timeZone":"America/Phoenix","hands":[[sessionId,handNumber]…24],
  "sessions":[…2],"dump":<dumpStores>,"shown":<storedReads>}`.

### Capture (one-off, by the builder; never re-run)
1. `git worktree add --detach <scratchpad>/v110 v1.1.0`, symlink `node_modules`, and copy `tests/support/v110-compat.ts`
   plus a throwaway capture test into it. Run that one file with `npx vitest run <file>` in the foreground.
2. Deals: build the 40 `DealCase`s of A-4, write `{capturedAt, deals: cases.map(c => ({...c, ...dealToRiver(c)}))}`.
3. Stored data, with `pinTimeZone('America/Phoenix')` and a fresh `IDBFactory` + `openHandStore(factory)`:
   - Session `'a'.repeat(32)`: `seatSession(configForLineUp(resolveSessionConfig(), 6, 'Mixed'))`, 16 hands, hand n
     dealt with `replayCodeFromWords([101, n, 7, 11])`. Bots go through `handleAdviceRequest({kind:'bot'})`. The user
     picks `legal[rng.nextInt(legal.length)]` with `rng = new Xoshiro128(101)` and `hinted = rng.nextInt(4) === 0`, with
     the `userObservedSnapshot`. Decisions are graded through `handleAdviceRequest({kind:'grade'})` → `decisionEntry`.
     Each hand is written with `handWrite(table, {sessionId, startedAt: 2026-12-01T10:00:00Z, completedAt: +n min,
     playingMs: n min}, entries, counts)` → `store.add`. Rebuy before the deal when needed. Then
     `store.endSession(id, 2026-12-01T11:00:00Z)`.
   - Session `'b'.repeat(32)`: the same with `resolveSessionConfig({gameType:'sit-and-go'})`, 8 hands, word 202, start
     2026-12-02T10:00:00Z, left paused.
   - `writeSettings({...current, cardBack: 'green', fourColourDeck: true})`, `writeLastConfig(lastConfigOf(sngConfig,
     'Mixed'))`, `writeActionLogCollapsed(true)`, `writeLastRunVersion('1.1.0')`, `writePersistentStorage(true)`.
   - `shown = storedReads(...)` first (this builds the trend-summary chunks, as the v1.1.0 statistics screen does), then
     `dump = dumpStores(factory)`. Write the fixture.
4. Copy both JSON files into `tests/fixtures/v1.1.0/` and remove the worktree. Record the capture in `build-log.md`.
   (This procedure was prototyped: `dump.version` 6, stores `hands, meta, reports, sessions, settings`, about 216 KB.)

### Rules and algorithms
- SPEC-01: record with `runPlaytest({hands:1000, seed:15, size:6, lineUp:'Mixed', userPolicy: () => randomMovePolicy(rng)},
  onHand, {onBet})`. For each hand, `replayWithBots(record, hand.lineUp, scriptedPolicy(seat-1 actions))`. Bluffs are the
  `BetRecord`s with `reason !== 'value'`. For a bluff b, the original `record.actions[b.actionNumber - 1]` equals
  `b.action`, and so does the replay's action at that index.
- SPEC-02: `state = replayHand({...record, actions: record.actions.slice(0, b.actionNumber - 1)})`; `state.toAct ===
  b.seat`; `view = playerView(state, b.seat)`.
- SPEC-04: the replay record is `{replayCode, stakes: GAMES[game].stakes, seats: every seat at GAMES[game].startingStack,
  button, actions: [], game, size, level?}`. `replayWithBots(record, seatLineUp('Mixed', size, 1), checkOrCall)`.

### Error handling and configuration
- Test timeouts: 120,000 ms per test (the TASK-6.15 value). The 1,000-hand run is shared by SPEC-01 and SPEC-02 (one
  memoised recording).
- No `TLH_SLOW_TESTS`, `performance.now` or `Date.now` in the new tests (no timing checks).

## 6. Behaviour specification

### SPEC-01: replaying 1,000 Mixed 6-max hands reproduces every bot action, bluffs included
- Verifies: AC#1, DoD#1
- Behaviour: Given 1,000 cash Mixed 6-max hands played with playtest seed 15, a user seat on random legal moves
  (A-2), and the bet records from `onBet`, When each hand is replayed with `replayWithBots` using its replay code, its
  line-up and seat 1's recorded actions, Then for every hand the replay has 0 violations, its action list
  `toEqual` the original, and its result `toEqual` the original. For every bluff record, the action at its
  `actionNumber` is the bluff action in both the original and the replay. The check is not vacuous: there is at least 1
  bluff of each reason (`continuation-bet bluff`, `semi-bluff`, `river bluff`), and at least 100 hands have a user
  action and a bot action. Per-style counts are not pinned, so TASK-16.7/16.8/16.9 tuning does not re-pin this test.
- Verification: acceptance `tests/playtest/bluff-replay.acceptance.test.ts::replaying 1,000 seeded Mixed 6-max hands with the user's recorded actions reproduces every bot action, bluffs included`

### SPEC-02: the app's bot worker makes every recorded bluff again
- Verifies: AC#1, DoD#1
- Behaviour: Given every bluff record from SPEC-01's run, When the hand is rebuilt up to just before the bluff and the
  app worker is asked `handleAdviceRequest({id:1, kind:'bot', view: playerView(state, seat), style, seed:
  botDecisionSeed(replayCode, view)})`, Then `state.toAct` is the bluffing seat, the reply is `ok`, and its value
  `toEqual` the recorded bluff action, for all bluffs (≥ 3).
- Verification: acceptance `tests/playtest/bluff-replay.acceptance.test.ts::the app's bot worker makes every recorded bluff again from the replay code and the hand so far`

### SPEC-03: v1.1.0 replay codes deal the same hole cards and board
- Verifies: AC#2, DoD#1, DoD#7
- Behaviour: Given `tests/fixtures/v1.1.0/deals.json`, whose `capturedAt` is `"4254c346"` and which has 40 deals
  covering every size 2–10, both `cash` and `sng`, and at least one sng level above 1, When each is dealt now with
  `dealToRiver`, Then every seat's hole cards and the five-card board `toEqual` the fixture's.
- Verification: acceptance `tests/playtest/v110-deals.acceptance.test.ts::every v1.1.0 replay code deals the same hole cards to every seat and the same five-card board` (fixture `tests/fixtures/v1.1.0/deals.json`, helper `tests/support/v110-compat.ts`)

### SPEC-04: v1.1.0 replay codes replayed against today's bots deal the same cards
- Verifies: AC#2, DoD#1
- Behaviour: Given the same 40 deals, When each is replayed with `replayWithBots` against today's Mixed line-up, with
  the user checking or calling, Then the replay has 0 violations, every seat's hole cards equal the fixture's, and the
  board dealt equals the fixture board's prefix of the same length. At least 30 of the 40 replays reach the river
  (prototype: 40). Bot actions are not compared, because they may differ from v1.1.0 (REQ-110.12).
- Verification: acceptance `tests/playtest/v110-deals.acceptance.test.ts::replaying every v1.1.0 replay code against today's Mixed bots deals the same hole cards and board cards`

### SPEC-05: v1.1.0 stored data opens without a migration
- Verifies: AC#3, DoD#1, DoD#7
- Behaviour: Given a fresh `IDBFactory` seeded with `seedStores` from `tests/fixtures/v1.1.0/stored-data.json`
  (`capturedAt` `"4254c346"`, `dump.version` 6), When the app's store opens it via
  `openHandStore(factory, DB_NAME, OPEN_TIMEOUT_MS, spySchema)` and `ready()` resolves, Then `dump.version === DB_VERSION`,
  the spy has logged no step, and `schemaVersions()` reports `dump.version` for every store. `spySchema` is
  `APP_SCHEMA` with each step wrapped to log its `from` and then run it.
- Verification: acceptance `tests/storage/v110-stored-data.acceptance.test.ts::v1.1.0 stored data opens without running a migration step` (fixture `tests/fixtures/v1.1.0/stored-data.json`)

### SPEC-06: every stored hand, session, report and setting reads back with the v1.1.0 values
- Verifies: AC#3, DoD#1
- Behaviour: Given the opened store, When `storedReads` reads the fixture's 24 hands and 2 sessions (with
  `pinTimeZone('America/Phoenix')`), Then `count` is 24, and every hand, session, report, settings value (`cardBack`
  `green`, `fourColourDeck` true), last config, action-log preference, persistent-storage flag and last-run version
  (`1.1.0`) `toEqual` the fixture's `shown` values.
- Verification: acceptance `tests/storage/v110-stored-data.acceptance.test.ts::every stored hand, session, report and setting reads back with the v1.1.0 values`

### SPEC-07: statistics, the session report and resume show the v1.1.0 values
- Verifies: AC#3, DoD#1
- Behaviour: Given the same read, Then all 15 `filteredStatisticsView` results (3 groupings × 5 filters), the latest
  report's `reportView`, `rateTiles`, `hintTile` and `timeTiles`, the trend data, and the paused session with its
  `restoreSession` table `toEqual` the fixture's `shown` values. For example, the latest report's rate tiles begin
  `Hands played 16`.
- Verification: acceptance `tests/storage/v110-stored-data.acceptance.test.ts::the statistics, session report and resume views show the v1.1.0 values`

### SPEC-08: loading changes no stored record
- Verifies: AC#3, DoD#7
- Behaviour: Given SPEC-06 and SPEC-07's reads have run, When `dumpStores(factory)` is taken, Then its version and every
  store's definition and entries `toEqual` the fixture's `dump`. The app rewrote nothing, so there is no stored data
  format change.
- Verification: acceptance `tests/storage/v110-stored-data.acceptance.test.ts::loading v1.1.0 data leaves every stored record unchanged`

### SPEC-09: lint, typecheck, full suite and coverage
- Verifies: DoD#2, DoD#3
- Behaviour: Given the change, When `npm run lint`, `npm run typecheck` and `npm test` run one at a time, Then all exit
  0 with zero errors, including the golden-spot suite and the coverage thresholds (`vite.config.ts:34-37`). No `src` file
  changes, so coverage is unchanged.
- Verification: command `npm run lint && npm run typecheck && npm test`

### SPEC-10: no slow or timing checks added to the normal suite
- Verifies: DoD#4
- Behaviour: Given the three new test files, When searched, Then none contains `TLH_SLOW_TESTS`, `performance.now` or
  `Date.now`, and `package.json` is unchanged. The largest run is 1,000 hands (A-1). The builder records the bluff-replay
  file's duration under `npm test` in `build-log.md` (prototype: about 16 s with coverage). If it exceeds 60 s, it stops and
  escalates instead of moving the test.
- Verification: command `! grep -l "TLH_SLOW_TESTS\|performance.now\|Date.now" tests/playtest/bluff-replay.acceptance.test.ts tests/playtest/v110-deals.acceptance.test.ts tests/storage/v110-stored-data.acceptance.test.ts && git diff --exit-code 93a4bb7a -- package.json`

### SPEC-11: no product, UI, network or stored-format change
- Verifies: DoD#5, DoD#6, DoD#7
- Behaviour: Given the branch diff against base `93a4bb7a`, When listed, Then no path is under `src/`, `e2e/` or
  `tools/`. So bot behaviour is unchanged (DoD#5 does not apply: no `--check-styles` run), there is no review text
  (DoD#6 does not apply), and there are no network requests and no stored data format change.
- Verification: command `test -z "$(git diff --name-only 93a4bb7a...HEAD -- src e2e tools)"`

### SPEC-12: CI green and story documentation published
- Verifies: DoD#8, DoD#9
- Behaviour: Given the pushed branch `doit/TASK-16.11`, When CI finishes, Then the latest run concludes `success`. The
  two doc paragraphs (§5) are present, and the story document is published to Backlog.md.
- Verification: command `gh run list --branch doit/TASK-16.11 --limit 1 --json conclusion -q '.[0].conclusion'`

## 7. Edge cases
- Bluff after a user action in the same hand: covered by SPEC-01. The random user acts in 991 of the 1,000 hands, so
  bluffs follow recorded user actions.
- Bluff on each street and each bluff type: SPEC-01 requires ≥ 1 of each reason.
- Earlier showdowns: the playtest views carry them but `replayWithBots` and the app do not. SPEC-01/02 would fail if a
  bot read them (REQ-110.9).
- Heads-up and full ring, sng levels, fully random codes: SPEC-03/04 via the A-4 cases.
- A hand that ends before the river on replay: SPEC-04 compares the dealt prefix.
- A future schema bump: SPEC-05 fails by design. The re-pin is documented in `docs/storage/migrations.md`.
- Concurrency, permissions, interruption: N/A (single-threaded tests, no I/O beyond fake IndexedDB).

## 8. Security considerations
N/A. These are test-only additions with no new input surface, network or dependency. The fixtures are synthetic, made
by scripted play, with no personal data. The seeded generators are not security uses (`src/engine/seeded-random.ts:1`),
and the replay codes in fixtures come from `newReplayCode` (CSPRNG) or `handReplayCode`.

## 9. Non-functional
- Speed (measured in a scratch worktree at HEAD): the 1,000-hand record and replay takes about 5 s without coverage and
  about 16 s with coverage. The deals test is under 1 s and the stored-data test under 1 s.
- Fixture size: deals about 8 KB, stored data about 216 KB, single-line.

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npx vitest run tests/playtest/bluff-replay.acceptance.test.ts tests/playtest/v110-deals.acceptance.test.ts tests/storage/v110-stored-data.acceptance.test.ts`
- New tests: `tests/playtest/bluff-replay.acceptance.test.ts` → SPEC-01, SPEC-02; `tests/playtest/v110-deals.acceptance.test.ts`
  → SPEC-03, SPEC-04; `tests/storage/v110-stored-data.acceptance.test.ts` → SPEC-05..SPEC-08 (all locked after the first
  green build, with both fixtures and `tests/support/v110-compat.ts`). Commands: SPEC-09..SPEC-12.
- Locked tests needing re-pin: none. No `src` file changes and no existing test is edited. Checked: locked files on
  nearby paths are `tests/playtest/bot-replay.acceptance.test.ts` (TASK-6.15), `tests/bots/tag-seed-parity.acceptance.test.ts`
  (TASK-6.2), `tests/table/lone-fold-stats.acceptance.test.ts` (TASK-15.2) and `tests/storage/hand-records.acceptance.test.ts`
  (TASK-3.9). None is touched. No `makePolicy` / sink seam changes. The only test reading `.prettierignore`
  (`tests/toolchain/e2e-build-folders.test.ts:40`, not locked) checks that `dist-e2e` is present, and adding a line keeps it.
- Judge end-to-end: run the Run command and check the three files pass. In a scratch worktree at `v1.1.0`, deal 3 of the
  fixture codes with `dealToRiver` and confirm they match `deals.json`. Run `npm test` alone, then `npm run lint` and
  `npm run typecheck`, strictly one at a time.

## 11. Open questions
- None.

## 12. Clarifications log
See `doit/TASK-16.11/qa.md`.
