# Spec: TASK-5.1 — Start a sit-and-go where every player has 1,500 chips

Status: READY
Task: TASK-5.1 · Parent/epic: TASK-5 · Requirements: REQ-008.1, REQ-008.2 (level 1 only), REQ-008.6 (record fields only) · Dream: limit-holdem-trainer

## 1. Summary
Most of the sit-and-go start already works. Game Config passes `gameType: 'sit-and-go'` (TASK-2.4), and
`seatSession` seats every player with 1,500 chips at the level-1 limits 20/40 with blinds 10/20
(`src/table/session.ts:130-142`, `:471-490`). The playtest's `--game sng` plays successive sit-and-gos
(`src/playtest/runner.ts:46-65`, `:376-433`). This story closes the remaining gaps. First, the engine gets one
sit-and-go table definition: the starting chips and a level schedule that holds only level 1 for now. The table
and the playtest both read it, which replaces the duplicate `SNG_STAKES`/`SNG_STARTING_CHIPS`. Second,
`HandConfig`, `HandState` and `PlayerView` carry the game type and the level, so E07-S17 can read the game type
and the level's big bet from a view. Third, acceptance tests pin down AC#1–AC#5 as the user sees them.

## 2. Scope
- In scope:
  - New `src/engine/sit-and-go.ts`: `SIT_AND_GO_STARTING_CHIPS`, `SIT_AND_GO_LEVELS` (level 1 only) and
    `sitAndGoStakes(level)`.
  - `src/engine/hand.ts`: `GameType` type; optional `HandConfig.gameType` / `HandConfig.level`, validated;
    required `HandState.gameType` / `HandState.level`, copied by every state transition (they already spread
    `...state`).
  - `src/engine/player-view.ts`: `PlayerView.gameType` / `PlayerView.level`, copied by `playerView`.
  - `src/table/session.ts`: `GameType` re-exported from the engine. `SIT_AND_GO_STARTING_CHIPS` and
    `SIT_AND_GO_LEVEL_1` are derived from the engine module (both names are kept, because 8 test files import
    `SIT_AND_GO_LEVEL_1`). New `tableLevel(config)`. `dealHand` passes the game type and level to
    `createHand`.
  - `src/playtest/runner.ts`: `SNG_STAKES` and `SNG_STARTING_CHIPS` are removed. `GAMES` reads the engine
    module and gains `gameType`/`level`, and `playHand` and `replayHand` pass both to `createHand`.
  - Test edits that follow from the above: `tests/playtest/runner.test.ts` (imports `SNG_*`, `:30-36`,
    `:321-335`). `tests/engine/player-view.acceptance.test.ts` is locked by TASK-1.5. Its exact key list
    (`:58-61`, `:147`) and its full-view literal (`:101-140`) gain `gameType: 'cash'` and `level: null`. Before
    the build the orchestrator unlocks it:
    `python3 /Users/gregwhite/.claude/skills/doit/scripts/doit.py unlock TASK-1.5 tests/engine/player-view.acceptance.test.ts --reason "TASK-5.1 AC#6: PlayerView gains gameType and level; add the two keys and their cash values, no other assertion changed"`.
  - New tests (§10) and adding the new playtest acceptance file to `test:slow` in `package.json`.
- Not doing:
  - Levels 2–10, level advance every 10 hands, header level text (TASK-5.4, TASK-5.5). `SIT_AND_GO_LEVELS` has
    exactly one entry.
  - Empty seats, bust handling, finishing position, the interim `'stopped'` step and `sitAndGoStopped`
    (TASK-5.2, TASK-5.7). Both stay exactly as they are.
  - Any chip/`$` display change (TASK-5.3 owns REQ-008.7, including the Hand Review panel gap noted on that
    task). The playtest's `Largest pot: $…` line and its cross-hand `$` message are left alone (scope concern
    SC-1).
  - Changing `hand-record.ts:239` and `session-record.ts:158`, which still write `level: … ? 1 : null` (they
    are correct today; TASK-5.4 makes them read the live level).
  - Renaming the playtest's own `GameType = 'cash' | 'sng'` (`runner.ts:53`), changing CLI options, help
    text (`cli.ts:60` keeps its literal `1500 (sng)`) or any CLI output line.
  - Bots, advice, golden spots and strategy data: no behaviour change. Nothing reads the new view fields yet.
  - Making the engine derive stakes from the level, or checking that stakes match the level (A-4).
- Scope budget: files=12, lines=520

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | `HandState.gameType`/`level` and `PlayerView.gameType`/`level` are always present (`'cash'`/`null` in cash). This needs the additive edit to TASK-1.5's locked `tests/engine/player-view.acceptance.test.ts`, unlocked as in §2. | yes | AC#6 asks the view to "carry" both. An always-present field is simpler for E07-S17 than an optional one, and views are never persisted (`hand-record.ts:170-211` stores only grades), so no stored format changes. The project's autopilot rule takes locked-test edits that an AC forces. | Present only in a sit-and-go (optional fields), which avoids the locked edit but makes every reader handle `undefined`. |
| A-2 | `HandConfig.gameType` is optional and defaults to `'cash'`. `HandConfig.level` is optional: it must be absent or `null` in cash, and it is required in a sit-and-go (a safe integer ≥ 1). | yes | The engine has 3 `createHand` callers in `src` plus many in tests and golden spots (`golden.ts:181`). A default keeps all of them unchanged. Requiring the level in a sit-and-go stops TASK-5.4 from silently dealing level 1. | Required fields everywhere (large test churn); level defaulting to 1. |
| A-3 | New error messages: `RangeError('Invalid game type')` and `RangeError('Invalid level')`. Both are thrown after the existing `validate(snapshot)`, so every existing error keeps its precedence. | yes | Matches the engine's `'Invalid stakes'` / `'Invalid hand config'` style (`hand.ts:240-248`, `:192`). | Reuse `'Invalid hand config'`. |
| A-4 | The engine does not check that `stakes` match `sitAndGoStakes(level)`. The level is carried as a label, and callers pass both. | yes | It keeps `createHand` free of schedule knowledge, and nothing outside the two callers can build a sit-and-go hand. | Derive stakes from the level when `gameType` is `'sit-and-go'`. |
| A-5 | `sitAndGoStakes(level)` returns the last scheduled level's stakes for any level past the end of `SIT_AND_GO_LEVELS`. | yes | REQ-008.2 says "from L10 onward the limits stay at L10". With the schedule as data, TASK-5.4 then only appends levels. | Throw past the end. |
| A-6 | AC#4 and AC#5 run their literal 10,000-hand commands in the opt-in slow group (`TLH_SLOW_TESTS=1`, `npm run test:slow`). Every push runs the same checks on 1,000 hands, and the Judge runs the literal 10,000-hand commands (SPEC-12). | yes | This follows the precedent in `tests/playtest/games.acceptance.test.ts:57-74`. A 10,000-hand sng CLI run takes about 13 s (measured: 12.9 s), and AC#4+AC#5 need three of them. That is a scale check under the standing rule. A 1,000-hand run takes about 1.2 s. | Run 10,000 hands on every push (+~40 s in the sweeps job). |
| A-7 | "The starting player count" in the record is `config.players`, which is never changed after seating. "No stake or buy-in" means no `stake` key in `config` and no `buyIn` key anywhere in the record, with `rebuys: 0`. | yes | `sessionRecord` stores `config: structuredClone(config)` (`session-record.ts:142`). A sit-and-go config has no `stake` (`session.ts:113-115`, `:345-346`). No buy-in field exists. TASK-5.2's empty seats will not change `config.players`. | A new `startingPlayers` field (a persisted-format change, so not chosen). |
| A-8 | The playtest's every-push "each starts fresh" check uses a heads-up run (`--size 2`, seed 42, 1,000 hands). There, sit-and-gos finish within the run (11 fresh starts measured). The 6-max seed 42 run never finishes its first sit-and-go within 10,000 hands (seats 2 and 3 play all 10,000). | yes | AC#4's 6-max command alone cannot show a restart, but the restart rule is the same code at every size. | Pick another 6-max seed that finishes (it would drift with bot tuning). |

## 3. Current system
- Toolchain: TypeScript 6 strict, Vite 8, Vitest 5 with v8 coverage, Playwright 1.65 (Chromium and WebKit),
  ESLint 10 + Prettier 3 (`package.json`). The playtest runs under Node type stripping
  (`tools/playtest/resolve-ts.js`). Headless dirs (`engine, bots, advice, stats, playtest, table`) may not
  import UI or browser APIs (`tools/lint/headless-boundary.js:7-41`). Coverage needs ≥ 90% lines in those dirs
  and ≥ 70% overall (`vite.config.ts:20-23`).
- Test groups: `test:unit` excludes `*.acceptance|perf|property.test.*`. `test:sweeps` runs them without
  coverage. `test:slow` sets `TLH_SLOW_TESTS=1` and lists files explicitly (`package.json` scripts).
- Engine: `HandConfig` (`src/engine/hand.ts:17-25`), `HandState` (`:81-107`), `createHand` (`:239-305`)
  copies the config into `snapshot` (`:251-256`) and validates it (`:257`, `validate` at `:154-176`). The
  transitions build new states with `{ ...state, … }` (`:622`, `:710`, `:773`, `:811`), so new state fields
  carry through. `PlayerView` (`src/engine/player-view.ts:37-59`) is built field by field in `playerView`
  (`:64-105`): "every field is copied by name so hidden state fields can never reach the view".
- Engine sandbox test: `tests/engine/player-view.acceptance.test.ts:63-72` copies only `cards`,
  `hand-evaluator`, `hand` and `player-view` into a sandbox and typechecks a probe. So `hand.ts` and
  `player-view.ts` must not import the new `sit-and-go.ts`. The dependency goes the other way:
  `sit-and-go.ts` imports `type Stakes` from `./hand`.
- Table: `GameType` (`src/table/session.ts:87`), `SIT_AND_GO_STARTING_CHIPS`/`SIT_AND_GO_LEVEL_1` (`:129-132`),
  `tableStake`/`startingStack` (`:134-142`), `stakesFor` (`:48-55`, blinds = ⌊small bet / 2⌋ / small bet,
  the same rule as REQ-008.2's), `seatSession` (`:471-490`), `dealHand` (`:559-571`, the only `createHand` call
  in table code), `botTurn` (`:721-731`). The user's view is `playerView(table.hand, config.userSeat)`
  (`src/table/action-bar.ts:80`, `src/table/hint.ts:20`).
- Session record: `sessionRecord` (`src/table/session-record.ts:132-162`) stores the config, `rebuys` and
  `level` (1 for a sit-and-go). `parseSessionRecord` (`:216-…`) validates it. The app writes the start record
  once from the seated table (`src/ui/table/useTableSession.ts:189`, `:198-209`).
- Playtest: `SNG_STAKES`/`SNG_STARTING_CHIPS` (`src/playtest/runner.ts:46-47`), `GameRules`/`GAMES`
  (`:54-65`), `playHand` (`:210-275`, `createHand` at `:228`), `runPlaytest` restarts a sit-and-go when fewer
  than 2 seats have chips (`:405-408`), and `replayHand` (`:436-449`). The CLI calls `runPlaytest` with
  `{hands, seed, size, game}` and the default policy (`src/playtest/cli.ts:243-252`). It prints the table
  line from `GAMES[game]` (`:373-378`). Cross-hand chip conservation is checked at every deal
  (`src/engine/invariants.ts:488-525`) and the `chips` invariant after every action (`checkStep`).
- Existing coverage to build on, not duplicate: `tests/table/game-type.acceptance.test.ts:61-73` (6-max table
  at 1,500, blinds 10/20), `e2e/game-type-choice.spec.ts:79-112` (Start game → six `1,500` stacks), and
  `tests/playtest/games.acceptance.test.ts:85-169` (sng restart and skip rules).
- Existing code to reuse (path → what to reuse instead of writing new):
  - `src/table/session.ts` → `seatSession`, `configForPlayers`, `configForGameType`, `dealHand`, `botTurn`,
    `nextStep`, `stepBot` for the table tests.
  - `src/table/session-record.ts` → `sessionRecord`, `parseSessionRecord` for AC#3.
  - `src/playtest/runner.ts` → `runPlaytest`, `composeChecks`, `checkStep` (via `invariants`) for the
    in-process playtest checks. The `onAction` hook receives each decision's view (`runner.ts:105-107`).
  - `tests/support/sandbox.ts` → `REPO_ROOT`, `sandboxEnv` for spawning `npm run playtest`.
  - `tests/support/table-scenarios.ts` → `SCENARIO_CODE` for deals.
  - `e2e/support/paused-clock.ts` → `installPausedClock`, `runUntil`, `axeWithPausedClock`.
    `e2e/support/table-harness-bundle.ts` → `stubReplayWords`. `e2e/support/table-locators.ts` →
    `seatItems`, `header`, `enabledActions`. `e2e/support/hand-records.ts` → `storedSessions`.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | The sit-and-go definition (starting chips + level schedule) lives in the engine, in `src/engine/sit-and-go.ts`. `session.ts` and `runner.ts` both import it. | Keep it in `src/table/session.ts` and have the playtest import table code. | "The engine receives a sit-and-go table definition" (task description). Engine code has the strictest boundary, and the playtest already depends on the engine. It is one source of truth either way. | no | n/a |
| D-2 | The engine type is `GameType = 'cash' \| 'sit-and-go'` in `hand.ts`, and `session.ts` re-exports it, so the table and the engine share one type. The playtest keeps its CLI-facing `'cash' \| 'sng'` and maps it in `GAMES`. | Rename the playtest type. | Keeps the CLI and its locked tests unchanged. | no | n/a |
| D-3 | The new fields are always present on `HandState` and `PlayerView` (A-1), and optional on `HandConfig` (A-2). | Optional everywhere. | See A-1/A-2. | no | n/a |

## 5. Design

### Files to create / modify
- `src/engine/sit-and-go.ts` — new: the sit-and-go table definition (starting chips, level schedule, `sitAndGoStakes`).
- `src/engine/hand.ts` — `GameType`; `HandConfig.gameType?`/`level?`; `HandState.gameType`/`level`; validation in `createHand`.
- `src/engine/player-view.ts` — `PlayerView.gameType`/`level`, copied in `playerView`.
- `src/table/session.ts` — re-export `GameType`; derive the two constants from the engine; `tableLevel`; `dealHand` passes game type and level.
- `src/playtest/runner.ts` — drop `SNG_STAKES`/`SNG_STARTING_CHIPS`; `GameRules.gameType`/`level`; pass them in `playHand` and `replayHand`.
- `tests/playtest/runner.test.ts` — replace the `SNG_*` imports with the engine constants; extend the `GAMES.sng` expectation.
- `tests/engine/player-view.acceptance.test.ts` — (locked, TASK-1.5; unlocked first) add `gameType`/`level` to `VIEW_KEYS` and to the expected view.
- `tests/engine/sit-and-go.test.ts` — new unit tests (SPEC-07, SPEC-08, SPEC-09).
- `tests/table/sit-and-go-start.acceptance.test.ts` — new acceptance tests (SPEC-02, SPEC-03, SPEC-06).
- `tests/playtest/sit-and-go-playtest.acceptance.test.ts` — new acceptance tests (SPEC-04, SPEC-05, SPEC-06, SPEC-10).
- `e2e/sit-and-go-start.spec.ts` — new Playwright test (SPEC-01).
- `package.json` — add `tests/playtest/sit-and-go-playtest.acceptance.test.ts` to the `test:slow` file list.

### Components, interfaces and data
- `src/engine/sit-and-go.ts` (imports only `type Stakes` from `./hand`; erasable TypeScript only, so it runs
  under Node type stripping):
  ```ts
  /** REQ-008.1: every sit-and-go player starts with 1,500 chips. */
  export const SIT_AND_GO_STARTING_CHIPS = 1500;
  /** REQ-008.2 level schedule; level n is index n - 1. Level 1 only until TASK-5.4 appends levels 2..10. */
  export const SIT_AND_GO_LEVELS: readonly Stakes[]; // frozen array of frozen Stakes:
  //   [{ smallBlind: 10, bigBlind: 20, smallBet: 20, bigBet: 40 }]
  /** Stakes of `level`; past the last scheduled level, the last level's stakes (REQ-008.2, A-5).
   *  RangeError('Invalid level') unless level is a safe integer >= 1. Returns the frozen schedule entry. */
  export function sitAndGoStakes(level: number): Stakes;
  ```
- `src/engine/hand.ts`:
  ```ts
  /** REQ-005.1: the game a hand is played in. */
  export type GameType = 'cash' | 'sit-and-go';
  export interface HandConfig {
    // …existing fields…
    /** Default 'cash'. */
    readonly gameType?: GameType;
    /** Sit-and-go: the level, a safe integer >= 1 (required). Cash: absent or null. */
    readonly level?: number | null;
  }
  export interface HandState {
    // …existing fields…
    readonly gameType: GameType;
    /** null in cash; the sit-and-go level the hand is dealt at. */
    readonly level: number | null;
  }
  ```
  `createHand` reads `gameType` and `level` from the config into `snapshot`. After `validate(snapshot)` it
  applies the rules below and then sets both on the dealt state (the literal at `:286`). This is the only
  place a `HandState` is built from scratch. The other builders spread `...state`.
- `src/engine/player-view.ts`: `PlayerView` gains `readonly gameType: GameType` ("the hand's game type") and
  `readonly level: number | null` ("null in cash; the level's big bet is `stakes.bigBet`"). `playerView`
  copies both from the state by name.
- `src/table/session.ts`:
  - `export type { GameType } from '../engine/hand'` replaces the local alias at `:87`. Keep its doc comment.
  - `SIT_AND_GO_STARTING_CHIPS` is the engine constant, re-exported.
    `SIT_AND_GO_LEVEL_1: Stake = Object.freeze({ smallBet: sitAndGoStakes(1).smallBet, bigBet: sitAndGoStakes(1).bigBet })`.
    No numeric literal for either stays in `session.ts`.
  - `export function tableLevel(config: SessionConfig): number | null` returns `1` for a sit-and-go and `null`
    for cash. Doc: "the level the next hand is dealt at; 1 until TASK-5.4".
  - `dealHand` passes `gameType: table.config.gameType, level: tableLevel(table.config)`.
- `src/playtest/runner.ts`:
  - `import type { GameType as HandGameType } from '../engine/hand'` and
    `import { SIT_AND_GO_STARTING_CHIPS, sitAndGoStakes } from '../engine/sit-and-go'`.
  - `GameRules` gains `readonly gameType: HandGameType` and `readonly level: number | null`.
  - `GAMES.cash = { stakes: PLAYTEST_STAKES, startingStack: CASH_BUY_IN, rebuy: true, codeWord: 0, gameType: 'cash', level: null }`.
    `GAMES.sng = { stakes: sitAndGoStakes(1), startingStack: SIT_AND_GO_STARTING_CHIPS, rebuy: false, codeWord: 1, gameType: 'sit-and-go', level: 1 }`.
  - `playHand` and `replayHand` pass `gameType` and `level` from `GAMES[game]` / `GAMES[record.game]`.
  - The `SNG_STAKES` and `SNG_STARTING_CHIPS` exports are deleted. No identifier with those names remains in
    `src/` or `tools/`.

### Rules and algorithms
- `createHand` game rules, applied in this order after `validate(snapshot)`:
  1. `gameType` absent → `'cash'`. Present and not `'cash'`/`'sit-and-go'` → `RangeError('Invalid game type')`.
  2. Cash: `level` must be `undefined` or `null` (stored as `null`), else `RangeError('Invalid level')`.
  3. Sit-and-go: `level` must satisfy `Number.isSafeInteger(level) && level >= 1`, else
     `RangeError('Invalid level')`. `undefined`, `null`, `0`, `1.5`, `'1'` and `2 ** 53` are all invalid.
- Worked examples:
  - `createHand({ stakes: {2,4,4,8}, seats, button, deck })` → `state.gameType === 'cash'`, `state.level === null`.
  - `createHand({ stakes: sitAndGoStakes(1), seats: six × 1500, button: 1, deck, gameType: 'sit-and-go', level: 1 })`
    → `gameType 'sit-and-go'`, `level 1`, and blinds posted `10` (seat 2) and `20` (seat 3).
  - `sitAndGoStakes(1)` → `{ smallBlind: 10, bigBlind: 20, smallBet: 20, bigBet: 40 }`. `sitAndGoStakes(7)` →
    the same object (only one level is scheduled). `sitAndGoStakes(0)` → `RangeError('Invalid level')`.
  - `stakesFor(SIT_AND_GO_LEVEL_1)` deep-equals `sitAndGoStakes(1)`.
- After `applyAction`/`forceFold`, `gameType` and `level` are unchanged on every later state of the hand.

### Error handling and configuration
- New errors: `RangeError('Invalid game type')` and `RangeError('Invalid level')` (A-3), from `createHand` and
  (`'Invalid level'` only) from `sitAndGoStakes`. All existing errors keep their messages and precedence.
- No configuration, settings or stored-data change. The session and hand record formats are unchanged.

## 6. Behaviour specification

### SPEC-01: Start game opens a 6-player sit-and-go at 1,500 chips that posts blinds 10 and 20
- Verifies: AC#1, AC#3, DoD#1, DoD#7, DoD#8
- Behaviour: Given a fresh browser context, `installPausedClock`, `stubReplayWords` with
  `[0x9e3779b9, 1, 2, 3]`, Home → `New game`, and the `Sit-and-go` radio checked with `Players` left at 6, When
  `Start game` is pressed, Then:
  (a) the `.table-header-line` text starts with `Sit-and-go · 6 players · 20/40 · Hand #1`;
  (b) `seatItems` has exactly 6 items: exactly one `li[data-user]`, whose `[data-part="name"]` is `You`, and 5
  others. Before the clock runs, each of the 6 `[data-part="stack"]` reads exactly `1,500`;
  (c) after `runUntil` reaches the user's first decision, the first two Action log entries match
  `/^(\S+ posts|You post) small blind 10$/` and `/^(\S+ posts|You post) big blind 20$/`;
  (d) `storedSessions(page)` holds exactly 1 record. Its `config.gameType` is `'sit-and-go'`,
  `config.players` is `6`, `'stake' in config` is false, `rebuys` is `0`, `level` is `1`, every
  `seats[i].stack` is `1500`, and `JSON.stringify(record)` contains neither `"stake"` nor `"buyIn"`;
  (e) `axeWithPausedClock` reports no serious or critical violation on the Table;
  (f) every request URL's origin is `http://localhost:4173`.
  This holds in both the Chromium and the WebKit projects.
- Verification: acceptance `e2e/sit-and-go-start.spec.ts::Start game opens a 6-player sit-and-go at 1,500 chips that posts blinds 10 and 20`

### SPEC-02: Every table size from 2 to 10 starts at 1,500 chips per seat
- Verifies: AC#2, DoD#1
- Behaviour: Given `n` in 2..10 and the config the Game Config path builds
  (`configForGameType(configForPlayers(DEFAULT_SESSION_CONFIG, n), 'sit-and-go', DEFAULT_SESSION_CONFIG.stake)`),
  When `seatSession(config)` seats it and `dealHand(table, SCENARIO_CODE)` deals hand 1, Then before the deal
  `table.stacks` equals `n` entries `{ seat: 1..n, stack: 1500 }`, and `table.stakes` equals
  `{ smallBlind: 10, bigBlind: 20, smallBet: 20, bigBet: 40 }`. In the dealt hand, every one of the `n`
  `players[i].startingStack` is `1500`, the blind records post `10` and `20` (heads-up: the button posts 10),
  and the sum of `startingStack` is `1500 × n`.
- Verification: acceptance `tests/table/sit-and-go-start.acceptance.test.ts::every table size from 2 to 10 starts every seat at 1,500 chips`

### SPEC-03: The start record holds sit-and-go, the starting player count and no stake or buy-in
- Verifies: AC#3, DoD#1
- Behaviour: Given `n` in {2, 6, 10} and a sit-and-go seated as in SPEC-02, When
  `sessionRecord(table, { sessionId: '0'.repeat(31) + '1', startedAt, updatedAt: startedAt })` is written,
  round-tripped through `JSON.parse(JSON.stringify(…))` and read back with `parseSessionRecord`, Then the result
  has `config.gameType === 'sit-and-go'`, `config.players === n`, no `stake` key in `config`, `rebuys === 0`,
  `level === 1`, `handsPlayed === 0` and `n` seats each with `stack === 1500`, and its JSON text contains neither
  `"stake"` nor `"buyIn"`. For contrast, a default cash table's record has `config.stake` `{ smallBet: 4, bigBet: 8 }`
  and `level === null`.
- Verification: acceptance `tests/table/sit-and-go-start.acceptance.test.ts::the start record holds sit-and-go, the starting player count and no stake or buy-in`

### SPEC-04: The sit-and-go playtest starts each sit-and-go at 1,500 a seat and keeps 9,000 chips at the table
- Verifies: AC#4, DoD#1, DoD#6
- Behaviour: Given `runPlaytest({ hands: H, seed: 42, size: 6, game: 'sng' })` with the default policy (as the
  CLI runs it), When every `PlayedHand` is collected, Then:
  (a) hand 1, and every hand after a hand that left fewer than 2 seats with chips, has `record.seats` equal to
  six `{ seat, stack: 1500 }` and the blind records `10` and `20`;
  (b) every hand's `record.seats` stacks sum to `9000`, and its `final.players` stacks sum to `9000`;
  (c) every hand has `violations === 0`, and `summary.violations === 0`.
  And `npm run playtest -- --game sng --size 6 --hands H --seed 42` exits `0`, and its stdout contains the lines
  `Options: --hands H --seed 42 --size 6 --game sng`, the table line
  `Table: 6 players, sit-and-go 20/40 (blinds 10/20), 1500 chips each, busted seats sit out, a new sit-and-go starts when one player has all the chips`,
  `Hands played: H` and `Invariant violations: 0`. `H = 10000` runs in the slow group (`it.runIf(SLOW)`), and
  `H = 1000` runs on every push (A-6).
- Verification: acceptance `tests/playtest/sit-and-go-playtest.acceptance.test.ts::the sit-and-go playtest starts at 1,500 chips a seat, keeps 9,000 chips at the table and reports no violations`

### SPEC-05: The same sit-and-go playtest options give byte-identical output
- Verifies: AC#5, DoD#1
- Behaviour: Given `npm run playtest -- --game sng --size 6 --hands H --seed 42`, When it is spawned twice, Then
  both runs exit `0` and the two stdout strings are exactly equal (`toBe`), as are the two stderr strings.
  `H = 10000` runs in the slow group, and `H = 1000` on every push (A-6).
- Verification: acceptance `tests/playtest/sit-and-go-playtest.acceptance.test.ts::the same sit-and-go playtest seed and options give byte-identical output`

### SPEC-06: Hands and views carry the game type and level; one source for the sit-and-go numbers
- Verifies: AC#6, DoD#1
- Behaviour: (a) Table: Given `seatSession({ gameType: 'sit-and-go' })` dealt with `SCENARIO_CODE`, When the hand and views
  are read, Then `hand.gameType === 'sit-and-go'`, `hand.level === 1`, `botTurn(table).view` and
  `playerView(hand, userSeat)` each have `gameType 'sit-and-go'`, `level 1` and `stakes.bigBet 40`, and the same
  holds after one `stepBot`. A default cash table gives `'cash'`, `null` and `stakes.bigBet 8`.
  (b) Playtest: Given a 1,000-hand `--game sng` run (seed 42, size 6) with an `onAction` hook composed with
  `checkStep`, When each decision's view is captured, Then every view has `gameType 'sit-and-go'`, a whole
  `level >= 1`, and `stakes` deep-equal to `sitAndGoStakes(view.level)`. Each sit-and-go's first hand has
  `final.level === 1`. A 200-hand cash run's views all have `gameType 'cash'` and `level null`.
  `replayHand(record)` of an sng hand returns a state with `gameType 'sit-and-go'` and `level 1`.
  (c) One source of truth: `GAMES.sng.stakes` is (`toBe`) `SIT_AND_GO_LEVELS[0]`.
  `GAMES.sng.startingStack`, session's `SIT_AND_GO_STARTING_CHIPS` and the engine's are all `1500` and are the
  same binding. `stakesFor(SIT_AND_GO_LEVEL_1)` deep-equals `sitAndGoStakes(1)`. The module namespace of
  `src/playtest/runner.ts` has no `SNG_STAKES` or `SNG_STARTING_CHIPS` export. The source texts of
  `src/table/session.ts` and `src/playtest/runner.ts` match none of `/SNG_STAKES|SNG_STARTING_CHIPS/`,
  `/SIT_AND_GO_STARTING_CHIPS\s*=\s*\d/`, `/smallBlind:\s*10\b/` or `/smallBet:\s*20\b/`.
- Verification: acceptance `tests/table/sit-and-go-start.acceptance.test.ts::a sit-and-go hand and its views carry game type sit-and-go and level 1` and `tests/playtest/sit-and-go-playtest.acceptance.test.ts::playtest hands and views carry the game type and level from the one sit-and-go definition`

### SPEC-07: createHand defaults and validates the game type and level
- Verifies: AC#6
- Behaviour: Given a valid 6-seat config, When `createHand` is called: without `gameType`/`level` → `gameType
  'cash'`, `level null`; with `gameType: 'cash', level: null` → the same; with `gameType: 'sit-and-go', level: 3`
  → `'sit-and-go'`, `3`; with `gameType: 'poker'` → `RangeError('Invalid game type')`; with `gameType: 'cash',
  level: 1` → `RangeError('Invalid level')`; with `gameType: 'sit-and-go'` and `level` each of `undefined`,
  `null`, `0`, `-1`, `1.5`, `'1'`, `2 ** 53` → `RangeError('Invalid level')`. With an invalid deck and
  `gameType: 'poker'` together, the deck error is thrown (existing precedence, A-3). After a call, a raise and
  `forceFold`, the resulting states keep the dealt `gameType` and `level`.
- Verification: unit `tests/engine/sit-and-go.test.ts::createHand defaults to cash and validates game type and level`

### SPEC-08: playerView copies game type and level
- Verifies: AC#6
- Behaviour: Given a sit-and-go hand at level 2 (stakes `{10,20,20,40}` passed explicitly), When `playerView` is
  taken for the acting seat and for a non-acting seat, Then both views have `gameType 'sit-and-go'` and
  `level 2`. A cash hand's view has `'cash'` and `null`. Mutating the returned view's other fields does not
  change the state (existing copy rule).
- Verification: unit `tests/engine/sit-and-go.test.ts::playerView copies game type and level`

### SPEC-09: The sit-and-go level schedule
- Verifies: AC#6
- Behaviour: Given the engine module, Then `SIT_AND_GO_STARTING_CHIPS === 1500`, `SIT_AND_GO_LEVELS` has length 1
  and is frozen with a frozen entry, `sitAndGoStakes(1)` deep-equals `{ smallBlind: 10, bigBlind: 20,
  smallBet: 20, bigBet: 40 }`, `sitAndGoStakes(2)` and `sitAndGoStakes(1000)` return the last entry (`toBe`),
  and `sitAndGoStakes` of each of `0`, `-1`, `1.5`, `NaN`, `2 ** 53` throws `RangeError('Invalid level')`.
  `tableLevel` returns `1` for `seatSession({ gameType: 'sit-and-go' }).config` and `null` for the default
  config.
- Verification: unit `tests/engine/sit-and-go.test.ts::sitAndGoStakes reads the level schedule and stays at the last level`

### SPEC-10: A finished sit-and-go in the playtest is followed by a fresh one
- Verifies: AC#4, DoD#1
- Behaviour: Given `runPlaytest({ hands: 1000, seed: 42, size: 2, game: 'sng' })` (A-8), When the hands are
  collected, Then at least one hand ends with fewer than 2 seats holding chips. Every hand after such a hand
  has `record.seats` `[{ seat: 1, stack: 1500 }, { seat: 2, stack: 1500 }]` and `record.button === 1`. Every
  hand's starting and final stacks sum to `3000`, and `summary.violations === 0`.
- Verification: acceptance `tests/playtest/sit-and-go-playtest.acceptance.test.ts::a finished sit-and-go is followed by a fresh one at 1,500 chips a seat`

### SPEC-11: Lint, typecheck, tests, coverage and headless boundary
- Verifies: DoD#2, DoD#4, DoD#5
- Behaviour: Given the change, When the checks run, Then lint (including the headless-boundary rule and
  prettier), typecheck and the full test suite pass with zero errors. Coverage stays ≥ 90% lines in
  `src/{engine,bots,advice,stats,playtest,table}/**` and ≥ 70% overall. `src/engine/sit-and-go.ts` imports
  nothing outside `src/engine`.
- Verification: command `npm run lint && npm run typecheck && npm test`

### SPEC-12: Golden spots pass, and the 10,000-hand playtests are clean and unchanged
- Verifies: DoD#3, DoD#6, AC#4, AC#5
- Behaviour: Given the change, When the golden-spot suite runs, Then it passes 100%. When the literal AC#4
  command runs twice, Then each run exits 0 with `Invariant violations: 0`, and both outputs are byte-identical.
  Their SHA-256 also equals that of the base commit `4f061b5f` output
  (`7277c217ed9c4c9d917e5af46d6e4fbba97e451fe2146a179c79e30e19374e88`, measured at spec time), which shows the
  new fields changed no play. The 10,000-hand cash playtest also reports `Invariant violations: 0` and exits 0.
- Verification: command `npx vitest run tests/golden && npm run -s playtest -- --game sng --size 6 --hands 10000 --seed 42 | shasum -a 256 && npm run -s playtest -- --game sng --size 6 --hands 10000 --seed 42 | shasum -a 256 && npm run playtest -- --hands 10000 --seed 42 && TLH_SLOW_TESTS=1 npx vitest run tests/playtest/sit-and-go-playtest.acceptance.test.ts`

### SPEC-13: Earlier stories' tests still pass
- Verifies: DoD#1, DoD#2
- Behaviour: Given the change, When the full unit, sweep and browser suites run, Then all pass. This includes
  the unlocked, additively edited `tests/engine/player-view.acceptance.test.ts`, the edited
  `tests/playtest/runner.test.ts`, and the untouched locked `tests/table/game-type.acceptance.test.ts`,
  `tests/playtest/games.acceptance.test.ts` and `e2e/game-type-choice.spec.ts`.
- Verification: command `npm test && npx playwright test`

### SPEC-14: CI green and story documentation published
- Verifies: DoD#10, DoD#11
- Behaviour: Given branch `doit/TASK-5.1` is pushed, When CI runs, Then every job is green. A TASK-5.1 story
  document is published to Backlog.md.
- Verification: manual `gh run list --branch doit/TASK-5.1 --limit 1` shows success, and `backlog doc list --plain` lists the TASK-5.1 doc

### SPEC-15: Not-applicable DoD items
- Verifies: DoD#9, DoD#12
- Behaviour: Given this story adds no strategy content (no chart, range, golden spot or advice text) and adds
  no screen or dialog (the offline service worker, E13-S07 / TASK-13.4, is also not Done), When judged, Then
  these items are N/A.
- Verification: manual Judge confirms the diff touches no `src/advice/**`, `src/bots/**` or `tests/golden/*.json` file and adds no screen or dialog

## 7. Edge cases
- Smallest and largest table (2 and 10 seats): SPEC-02 covers all of 2..10. Heads-up blind order (the button
  posts 10) is covered in SPEC-02 and SPEC-10.
- Invalid game type and level values, including non-integers, `null`, strings and unsafe integers: SPEC-07,
  SPEC-09.
- Level past the end of the schedule: SPEC-09 (A-5).
- A sit-and-go that ends and restarts in the playtest: SPEC-10. A seat at 0 in the app is TASK-5.2's (the
  existing `'stopped'` step is unchanged, Not doing).
- Resume of a paused sit-and-go: the restored `TableState` deals through the same `dealHand`, so the hand
  gets `gameType`/`level` from `config`. No stored format changes (A-1, A-7). Covered by SPEC-13's existing
  resume tests.
- Duplicates, concurrency, permissions, dependency failure: N/A. These are pure functions, and the start-record
  write path is unchanged.

## 8. Security considerations
- Trust boundaries: unchanged. Stored session records are still validated by `parseSessionRecord`. Views
  passed to the advice worker are built by `playerView` from engine state. `createHand` validates the two new
  config fields (SPEC-07).
- Authn/authz, secrets, injection, logging of sensitive data: N/A (local single-user app, no new I/O).
- New dependencies: none.
- Randomness: unchanged. Deals still come from the replay code, and bot draws from the replay code and seat.
  The new fields are not part of any seed (`src/engine/bot-random.ts:20-31` reads only `seat` and `actions`).
- Network: no new requests (SPEC-01 f).

## 9. Non-functional
- Determinism: the playtest output for the same seed and options is byte-identical between runs (SPEC-05) and
  unchanged from the base commit (SPEC-12).
- Test time: every-push additions are about 4 CLI runs of 1,000 hands (~1.2 s each, measured) plus in-process
  runs of 1,000 hands at 6 and 2 seats (~0.9 s and ~1.7 s measured outside coverage). The 10,000-hand cases
  (~13 s each) are in the opt-in slow group only (A-6). No timing assertions.
- Coverage: the new engine module and branches are fully covered by SPEC-07–SPEC-09.

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run playtest -- --game sng --size 6 --hands 10000 --seed 42` (and in the browser: `npm run build && npm run preview -- --port 4173`, then New game → Sit-and-go → Start game)
- New tests (path → SPEC ids):
  - `e2e/sit-and-go-start.spec.ts` → SPEC-01
  - `tests/table/sit-and-go-start.acceptance.test.ts` → SPEC-02, SPEC-03, SPEC-06(a)
  - `tests/playtest/sit-and-go-playtest.acceptance.test.ts` → SPEC-04, SPEC-05, SPEC-06(b,c), SPEC-10 (the
    10,000-hand variants behind `const SLOW = process.env.TLH_SLOW_TESTS === '1'`, as in
    `tests/playtest/games.acceptance.test.ts:16`, `:58-74`. The file is added to `test:slow`.)
  - `tests/engine/sit-and-go.test.ts` → SPEC-07, SPEC-08, SPEC-09
  - Edited: `tests/engine/player-view.acceptance.test.ts` (locked, unlock first), `tests/playtest/runner.test.ts`
- Judge's end-to-end scenario:
  1. `npm run build && npm run preview -- --port 4173`. Open http://localhost:4173 in a fresh profile, choose
     New game → Sit-and-go, keep 6 players, and press Start game. Expect the header `Sit-and-go · 6 players ·
     20/40 · Hand #1`, six seats (You and 5 bots) each at `1,500`, and the first two Action log lines posting
     small blind `10` and big blind `20`. In DevTools → IndexedDB, the session record has
     `config.gameType: "sit-and-go"`, `config.players: 6` and no `stake`.
  2. Repeat step 1 with 2 and with 10 players: every seat starts at `1,500`.
  3. Run SPEC-12's command. Expect two identical SHA-256 lines equal to `7277c217…4e88`, and
     `Invariant violations: 0` in the cash run.
  4. `TLH_SLOW_TESTS=1 npx vitest run tests/playtest/sit-and-go-playtest.acceptance.test.ts` passes,
     including the 10,000-hand cases.

## 11. Open questions
- (none)

## 12. Clarifications log
See `doit/TASK-5.1/qa.md`.
