# Spec: TASK-5.4 — Raise the sit-and-go limits every 10 hands on the published schedule

Status: READY (approved 2026-11-30)
Task: TASK-5.4 · Parent/epic: TASK-5 · Requirements: REQ-008.2, REQ-008.3, REQ-041.2, REQ-052.2 (stake or level) · Dream: limit-holdem-trainer

## 1. Summary
TASK-5.1 shipped the sit-and-go level schedule as data with level 1 only, and every sit-and-go hand is dealt,
recorded and saved at level 1. This story completes the schedule (levels 1–10, from REQ-008.2) and derives each
hand's level from its hand number within the sit-and-go: level = min(⌈hand ÷ 10⌉, 10). The table deals at that
level's limits, hand records and session records store the live level, and the playtest raises the limits in
the same way within each sit-and-go it plays. The level reaches advice through `PlayerView.stakes`/`level`, so
the short-stack note (TASK-7.17) already follows the current big bet. This story verifies that.

## 2. Scope
- In scope:
  - `src/engine/sit-and-go.ts`: `SIT_AND_GO_LEVELS` holds the 10 REQ-008.2 levels. New `HANDS_PER_LEVEL = 10`
    and `sitAndGoLevel(handNumber)`.
  - `src/table/session.ts`: `tableLevel(config, handNumber = 1)` and new `handStakes(config, handNumber)`.
    `dealHand` deals a sit-and-go at `handStakes(config, table.handNumber)` with level
    `tableLevel(config, table.handNumber)` and stores those stakes in `table.stakes`. `nextHand` sets a
    sit-and-go's `table.stakes` to the next hand's level.
  - `src/table/session-record.ts`: `sessionRecord` writes `level: tableLevel(config, table.handNumber)`.
    `restoreSession` sets `stakes` to `handStakes(config, handsPlayed + 1)`.
  - `src/table/hand-record.ts`: `handRecord` writes `level: tableLevel(config, handNumber)` and
    `stake` = that level's small and big bet.
  - `src/table/table-view.ts`: the limits in the Table header and in Home's Resume subtitle follow the current
    level (A-3). This changes no wording.
  - `src/playtest/runner.ts`: each sit-and-go counts its own hands from 1. Hand k of a sit-and-go is dealt at
    `sitAndGoStakes(sitAndGoLevel(k))` with level `sitAndGoLevel(k)`. A fresh sit-and-go, including the restart
    after a violation, starts again at level 1. The playtest `HandRecord` gains an optional `level` (sit-and-go
    hands only), and `replayHand` uses it.
  - `src/playtest/cli.ts`: a `--level <1-10>` replay option, accepted only with `--replay-code` and `--game sng`
    (Q-1). A sit-and-go violation's `Replay:` line prints it.
  - Test edits listed in §10, including the unlock of TASK-1.16's locked `tests/playtest/games.acceptance.test.ts`.
- Not doing:
  - Header "Level n", "n hands to next level" and "Level 10 (final)" text (TASK-5.5). Level on Home's Resume
    entry (TASK-5.6). This story changes only the limits numbers those lines already show (A-3).
  - The Session Report and Home-snapshot header keep `tableStake(config)`. For a sit-and-go that is the starting
    limits 20/40 (A-4). No report change.
  - Banter (E04-S07) does not exist yet (no banter code in `src/`). When it is built, it reads
    `view.stakes.bigBet`, which this story keeps per level.
  - The 1,000,000-hand structure proof (TASK-5.10).
  - Any change to `src/advice/**`, bots, the golden spots or strategy data. The short-stack note already reads
    `view.stakes.bigBet` (`src/advice/recommend.ts:46-51`).
  - Any change to the playtest `Table:` line (`src/playtest/cli.ts:378`). It stays `sit-and-go 20/40 (blinds
    10/20), …` and names the starting limits (Q-2).
  - Changing the stored record formats. Field names and types stay the same: `level` was already
    `number | null` and `stake` was already a `Stake`.
  - Editing comments in locked e2e specs whose seeds now play at higher levels (§3, "Seeds re-checked").
- Scope budget: files=14, lines=750

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | The level number stops at 10: hands 91 and later are level 10 (not 11, 12, …), stored as `level: 10`. | yes | TASK-5.5's AC#3 shows "Level 10 (final)" for hand 91 and later. REQ-008.2 says "from L10 onward the limits stay at L10". | Let the level number grow past 10 while `sitAndGoStakes` clamps the limits. |
| A-2 | The level comes from `TableState.handNumber` and nothing else. `handNumber` goes up only in `nextHand` after a completed hand (`src/table/session.ts:713-731`), and a resume restores it as `handsPlayed + 1` (`src/table/session-record.ts:346`). So a hand abandoned by closing the app is never counted (REQ-004.6). `restoreSession` does not read the stored `level`. | yes | One source of truth. The stored level is derived from the same number, so the two can never disagree. | Restore from the stored `level` and check it against `handsPlayed`. |
| A-3 | The limits in the Table header (`headerText`) and in Home's Resume subtitle (`resumeSummary`) follow the current level: `limitsText(config, handNumber = 1)`. The header uses `table.handNumber` and Resume uses `handsPlayed + 1`. Example: hand 24 reads `Sit-and-go · 6 players · 40/80 · Hand #24`. | yes | Otherwise the header shows 20/40 while 40/80 is being bet. No wording changes. TASK-5.5/5.6 replace these lines later. Every existing assertion is at hand 1 or within level 1 (`tests/table/resume.acceptance.test.ts:105-109`, `e2e/sit-and-go-start.spec.ts:23`). | Leave both at the level-1 limits until TASK-5.5/5.6. |
| A-4 | `tableStake(config)` keeps its meaning: the cash stake, or the level-1 limits of a sit-and-go (the starting limits). Its remaining users are the Session Report header (`src/table/session-report.ts:167`) and the chip validation in `parseSessionRecord` (`session-record.ts:288`). | yes | The report describes the whole session, which spans several levels. Changing it would edit locked report tests (`tests/table/session-report.acceptance.test.ts:108`, `e2e/report-finish.spec.ts:39`). | Show the final level's limits in the report. |
| A-5 | The playtest's `GAMES.sng` stays the level-1 rules (`stakes: sitAndGoStakes(1)`, `level: 1`). Per-hand rules are built from it with the hand's level. | yes | TASK-5.1's locked `tests/playtest/sit-and-go-playtest.acceptance.test.ts:184` pins `GAMES.sng.stakes` to `SIT_AND_GO_LEVELS[0]`. | Remove `stakes`/`level` from `GameRules` for sng. |
| A-6 | AC#6's literal 10,000-hand runs are in the opt-in slow group. Every push runs the same checks on 1,000 hands, and the Judge runs the literal command. | yes | This is the standing rule and the precedent in `tests/playtest/games.acceptance.test.ts:59-75`. On the prototype, a 10,000-hand CLI run took 8.4 s and the in-process run 8.6 s. 1,000 hands take about 1.2 s. | Run 10,000 hands on every push. |
| A-7 | AC#1 and AC#3 run the app's table code (`dealHand`, bots answered by `handleAdviceRequest`, `nextHand`). In AC#1 the user folds every decision, and the run uses a pinned replay-word prefix whose 10-player sit-and-go deals all 100 hands. AC#3 starts from a session record restored after 100 and after 149 completed hands. | yes | A bot-only 10-player sit-and-go lasts 109–212 hands on the prototype (seed 7: 112, 212, 121, …). The pinned seed keeps the test deterministic. Restoring at 100/149 is how TASK-5.7/5.8/5.11 seed late hands. | Drive AC#1 through the playtest runner (not the app's table code). |

## 3. Current system
- Toolchain: TypeScript strict, Vitest with v8 coverage, Playwright (Chromium and WebKit), ESLint and
  Prettier (`package.json`). The playtest runs under Node type stripping (`tools/playtest/resolve-ts.js`).
  Headless directories may not import UI code (`tools/lint/headless-boundary.js`). `test:slow` sets
  `TLH_SLOW_TESTS=1` and lists its files explicitly (`package.json` scripts).
- Engine schedule: `src/engine/sit-and-go.ts:7-9` (level 1 only) and `sitAndGoStakes` (`:15-18`, which clamps
  to the last level and throws `RangeError('Invalid level')`). The engine carries `level` as a label and never
  checks it against the stakes (TASK-5.1 A-4). `PlayerView` copies `stakes` and `level` (`src/engine/player-view.ts:81-84`, `:113`).
- Table: `tableLevel(config)` returns 1 (`src/table/session.ts:141-143`). `tableStake(config)` returns
  `SIT_AND_GO_LEVEL_1` for a sit-and-go (`:146-148`). `seatSession` sets `stakes: stakesFor(tableStake(config))`
  and `handNumber: 1` (`:483-501`). `dealHand` deals `stakes: table.stakes` and `level: tableLevel(table.config)`
  (`:596-613`). `nextHand` adds 1 to `handNumber` (`:713-731`). `TableState.handNumber` is "1-based number of
  the current hand (the next hand before the deal)" (`:449-450`). `table.stakes` sizes the chip stacks on the
  seats (`src/table/table-view.ts:276`, `src/ui/table/Table.tsx:510`, `:519`).
- Records: `handRecord` writes `stake: tableStake(config)` and `level: … ? 1 : null` (`src/table/hand-record.ts:229`,
  `:238-240`). `sessionRecord` writes `level: … ? 1 : null` (`src/table/session-record.ts:163`). The parsers
  only require a whole number ≥ 1 for a sit-and-go `level` (`hand-record.ts:482`, `session-record.ts:250`), so
  levels 2–10 already parse. `restoreSession` sets `stakes: stakesFor(tableStake(record.config))` and
  `handNumber: handsPlayed + 1` (`session-record.ts:341`, `:346`). `src/stats/trends.ts:164` reads
  `record.stake.bigBet` for cash hands only.
- Advice: `shortStackNote(view)` compares `hero.stack < 10 × view.stakes.bigBet` (`src/advice/recommend.ts:46-51`),
  and `recommend` attaches the result as `shortStackNote` (`:37`).
- Playtest: `GAMES.sng` holds fixed level-1 stakes (`src/playtest/runner.ts:66-83`). `playHand` deals at
  `rules.stakes`/`rules.level` and records `stakes: rules.stakes` (`:226-292`). `runPlaytest` restarts a fresh
  sit-and-go (`setup = { game }`) when fewer than 2 seats hold chips or a hand has a violation (`:390-433`).
  `replayHand` uses `GAMES[record.game].level` (`:452-460`). The CLI violation block prints a `Replay:` command
  with `--size --button --game --stacks` (`src/playtest/cli.ts:328-333`). There is no `--level`.
- Existing code to reuse:
  - `src/engine/sit-and-go.ts` `sitAndGoStakes` → limits for a level (do not re-list the schedule anywhere).
  - `src/table/session.ts` `stakesFor` → cash `Stakes` from a `Stake`.
  - `tests/table/short-stack.acceptance.test.ts:72-100` pattern (`appBot` via `handleAdviceRequest`, deal and
    play to the end) → how the new table acceptance test drives bots.
  - `tests/playtest/sit-and-go-playtest.acceptance.test.ts:46-97` (`sngRun`/`sngCli`/`sharedCli` and the
    `RUNS` slow/fast pattern) → the new playtest acceptance test.
  - `e2e/sit-and-go-finish.spec.ts:36-52` / `tests/storage/sit-and-go-leave.acceptance.test.ts:27-36` →
    seeding a sit-and-go at a late hand number through `sessionRecord`/`restoreSession`.
- Prototype check. A throwaway worktree applied the §5 design: full schedule, `dealHand`, the records, restore
  and the runner, without the CLI and header changes. On it, `vitest run` (every non-tooling file, the slow
  group off) failed exactly 2 tests: `tests/engine/sit-and-go.test.ts:88` (`toHaveLength(1)`) and
  `tests/playtest/games.acceptance.test.ts:112` (every sit-and-go hand at 10/20/20/40). With `TLH_SLOW_TESTS=1`,
  `sit-and-go-playtest`, `sit-and-go-empty-seats`, `games` and `million` failed only on that same `games` line.
- Locked and unlocked tests grepped for level-1 assumptions. These need no edit:
  - `SIT_AND_GO_LEVEL_1`/`stakesFor(SIT_AND_GO_LEVEL_1)` users that build hands by hand (`tests/table/rebuy*`,
    `short-stack*`, `next-hand.test.ts`, `tests/ui/bust-*`, `tests/support/table-scenarios.ts`).
  - The level-1 header lines (`resume.acceptance`, `table-size.acceptance`, `game-type.test`).
  - The CLI `Table:` line pins (`games.acceptance:20`, `sit-and-go-playtest.acceptance:32`, `cli.test.ts:403`).
    The line is kept (Q-2).
  - No playtest output hash: no test pins a sha256 of sit-and-go playtest output. `tests/playtest/**` has no
    `createHash`. Determinism is checked by byte-identical re-runs (`sit-and-go-playtest.acceptance:139-151`),
    and that still holds.
- Seeds re-checked at their new levels (a prototype simulation using `dealHand` and the bots' seeded decisions):
  - `e2e/sit-and-go-finish.spec.ts` (TASK-5.7, hand 30 = level 3). Words [1,1,2,3] give final 4,020 / 0 / 4,980,
    so 3rd of 6. Words [3,1,2,3] (9 players) give 13,500 / 0, so 1st of 9. Same results.
  - `e2e/sit-and-go-leave.spec.ts` (TASK-5.11, hand 40 = level 4). Mid-hand words [1,1,2,3] with the user
    folding give 0 / 1,500 / 7,500, so 2nd of 6. Between hands: at most 1,440 chips can be lost in one level-4
    hand, so a 2,500 stack cannot bust. Same results.
  - `e2e/sit-and-go-see-results.spec.ts` (TASK-5.8, hand 30) uses the same seeds as
    `tests/ui/sit-and-go-see-results.acceptance.test.tsx:28-29`, which passed on the prototype.
  - So no replay words need re-pinning. The builder still runs these three e2e specs (§10). If a result changes
    after all, re-pin only the words, keep the asserted results, and use the unlock commands in §10.
  - Their comments mention level-1 blinds ("10 small blind", "20 big blind"). These are left as they are: the
    files are locked and only the comments are stale (scope concern SC-2).

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | `sitAndGoLevel(handNumber) = min(⌈handNumber / 10⌉, SIT_AND_GO_LEVELS.length)` lives in the engine's `sit-and-go.ts`, next to the schedule. | A table-only helper. | The playtest and the table share it. It is pure data logic and imports nothing new. | no | n/a |
| D-2 | `dealHand` derives a sit-and-go's stakes from `handNumber` and does not trust `table.stakes`. It writes the dealt stakes back to `table.stakes`, and `nextHand`/`restoreSession` keep `table.stakes` at the next hand's level between hands. | Keep `table.stakes` as the only input and update it only in `nextHand`/`restoreSession`. | The level can never disagree with the hand number, even for tables that tests build by hand. The seat chip display reads `table.stakes`, which stays correct. | no | n/a |
| D-3 | A hand record's `stake` is `handStakes(config, handNumber)` (small and big bet), and its `level` is `tableLevel(config, handNumber)`. | Read them from `hand.stakes`. | It uses the same derivation as the deal. For cash both give the same values. | no | n/a |
| D-4 | The schedule entries are frozen `Stakes` objects, written out literally in `SIT_AND_GO_LEVELS` (the "data shipped with the app" note). | Compute the blinds from the small bet. | The data is visible, and it is the same frozen-entry style as level 1. | no | n/a |
| D-5 | The playtest CLI gains `--level <1-10>`, accepted only with `--replay-code` and `--game sng`; the sit-and-go `Replay:` line prints it. | No option (later-level hands not reproducible). | A violation's printed replay must reproduce the hand. | yes | user (Q-1) |
| D-6 | The playtest `Table:` line stays `sit-and-go 20/40 (blinds 10/20), …`. | Reword to show that the limits rise. | It names the starting limits, and keeping it avoids two locked-test edits. | yes | user (Q-2) |

## 5. Design

### Files to create / modify
- `src/engine/sit-and-go.ts` — 10 levels, `HANDS_PER_LEVEL`, `sitAndGoLevel`.
- `src/table/session.ts` — `tableLevel(config, handNumber = 1)`, `handStakes`, `dealHand`, `nextHand`.
- `src/table/session-record.ts` — live `level`, restore stakes.
- `src/table/hand-record.ts` — live `level` and `stake`.
- `src/table/table-view.ts` — `limitsText(config, handNumber = 1)`, used by `headerText` and `resumeSummary`.
- `src/playtest/runner.ts` — per-sit-and-go hand count, `HandSetup.level`, `HandRecord.level`, `replayHand`.
- `src/playtest/cli.ts` — the `--level` replay option (Q-1), its help/usage text, the
  `Options:` echo, and `--level` in the `Replay:` line.
- `tests/table/sit-and-go-levels.acceptance.test.ts` — new (SPEC-01..05, SPEC-07, SPEC-09).
- `tests/playtest/sit-and-go-levels.acceptance.test.ts` — new (SPEC-06, SPEC-08). Added to `test:slow`.
- `tests/engine/sit-and-go.test.ts` — edit `:86-97` for the 10-level schedule, plus SPEC-10 unit cases.
- `tests/playtest/games.acceptance.test.ts` — locked (TASK-1.16). Unlock and edit `:112` (§10).
- `tests/playtest/runner.test.ts` — SPEC-11 unit cases (playHand/runPlaytest levels, replayHand level).
- `tests/playtest/cli.test.ts` — SPEC-12 cases (parse, help and `Replay:` line). Unlocked.
- `package.json` — add the new playtest acceptance file to `test:slow`.

### Components, interfaces and data
- `src/engine/sit-and-go.ts`
  - `SIT_AND_GO_LEVELS: readonly Stakes[]` holds 10 frozen entries, in order:
    `{10,20,20,40} {15,30,30,60} {20,40,40,80} {30,60,60,120} {50,100,100,200} {75,150,150,300}
    {100,200,200,400} {150,300,300,600} {200,400,400,800} {300,600,600,1200}`. Each entry is
    `{smallBlind, bigBlind, smallBet, bigBet}`.
  - `export const HANDS_PER_LEVEL = 10;`
  - `export function sitAndGoLevel(handNumber: number): number` returns
    `min(⌈handNumber / HANDS_PER_LEVEL⌉, SIT_AND_GO_LEVELS.length)`. It throws `RangeError('Invalid hand
    number')` unless `handNumber` is a safe integer ≥ 1.
  - `sitAndGoStakes` is unchanged.
- `src/table/session.ts`
  - `tableLevel(config: SessionConfig, handNumber = 1): number | null` returns `null` for cash, else
    `sitAndGoLevel(handNumber)`. The default keeps `tests/engine/sit-and-go.test.ts:99`.
  - `handStakes(config: SessionConfig, handNumber: number): Stakes` returns `stakesFor(config.stake)` for cash,
    else `sitAndGoStakes(sitAndGoLevel(handNumber))`.
  - `dealHand`: `const stakes = handStakes(table.config, table.handNumber)`. Then `createHand({ stakes, …,
    level: tableLevel(table.config, table.handNumber) })`, returning `{ ...table, stakes, hand, replayCode }`.
    Error order and messages are unchanged.
  - `nextHand`: a sit-and-go's result also sets `stakes: handStakes(config, table.handNumber + 1)`. Cash keeps
    `table.stakes` (the same object).
  - `tableStake`, `SIT_AND_GO_LEVEL_1` and `seatSession` are unchanged. Their doc comments are updated to say
    "level-1 (starting) limits".
- `src/table/session-record.ts`: `sessionRecord(...).level = tableLevel(config, table.handNumber)`. In
  `restoreSession`, `stakes = handStakes(record.config, record.handsPlayed + 1)`. Update the field comment at
  `:72` ("1 until TASK-5.4").
- `src/table/hand-record.ts`: `handRecord(...)` writes `level: tableLevel(config, handNumber)`, and `stake` is
  `{ smallBet, bigBet }` of `handStakes(config, handNumber)`.
- `src/table/table-view.ts`: `limitsText(config, handNumber = 1)` uses `handStakes(config, handNumber)` (small
  and big bet). `headerText(config, handNumber)` passes `handNumber`. `resumeSummary(record)` passes
  `record.handsPlayed + 1`. The text format is unchanged.
- `src/playtest/runner.ts`
  - `HandSetup.level?: number`: the sit-and-go level of this hand. The default is 1, and cash ignores it.
    `playHand` builds `rules = { ...GAMES[game], level, stakes: sitAndGoStakes(level) }` for sng, then deals
    and records at those stakes.
  - `HandRecord.level?: number`: present for sng hands only (the dealt level), absent for cash.
  - `runPlaytest` keeps `sngHand`, which is 1 at a fresh sit-and-go (start of the run, after a finish, after a
    violation restart) and +1 after each hand that continues the same sit-and-go. It passes
    `level: sitAndGoLevel(sngHand)` in the setup. Cash runs are unchanged, so cash output stays byte-identical.
  - `replayHand(record)` uses level `record.level ?? GAMES[record.game].level`.
  - `replayWithBots(record, …)` passes `level: record.level`.
  - `cli.ts` (Q-1) parses `--level <1-10>` (replay mode only, sng only, default 1), passes it to the
    replay, echoes it in `Options:`, and appends ` --level <n>` to the `Replay:` line of a sng hand.

### Rules and algorithms
- Level of hand h in a sit-and-go (h counts dealt-and-completed hands + 1 within this sit-and-go):
  - Hands 1–10 are L1, 11–20 L2, 21–30 L3, 31–40 L4, 41–50 L5, 51–60 L6, 61–70 L7, 71–80 L8, 81–90 L9, and 91
    and later L10.
  - Worked: h=10 → ⌈1.0⌉=1. h=11 → ⌈1.1⌉=2. h=24 → 3. h=91 → min(10,10)=10. h=150 → min(15,10)=10.
- Blinds: half the small bet and the small bet, e.g. L2 = 15/30 and a turn bet of 60 (AC#2).
- A short stack posts what it has (the engine's existing all-in blind rule). The posted blind is then less
  than the level's blind, but `HandState.stakes` is still the level's stakes.
- Abandoned hands: closing mid-hand never runs `nextHand`, and the record saved before that hand has
  `handsPlayed = h - 1`. Resume deals hand h again at the same level (A-2).

### Error handling and configuration
- `sitAndGoLevel`: `RangeError('Invalid hand number')` for a non-safe-integer or a number < 1. This is
  unreachable from the app, because `handNumber` ≥ 1 always.
- No new configuration. The schedule is data in `sit-and-go.ts`.

## 6. Behaviour specification

### SPEC-01: A 100-hand sit-and-go raises the limits every 10 hands
- Verifies: AC#1
- Behaviour: Given a 10-player sit-and-go seated by `seatSession({ gameType: 'sit-and-go', players: 10 })`, dealt
  with the pinned replay words, with bots answered by `handleAdviceRequest` and the user folding every decision,
  When hands 1 to 100 are dealt and played with `dealHand`/`nextHand`, Then every hand h in 1–100 has
  `hand.level === ⌈h/10⌉` (capped at 10), and `hand.stakes` is, by block of 10 hands:
  - 1–10: 10/20 · 20/40
  - 11–20: 15/30 · 30/60
  - 21–30: 20/40 · 40/80
  - 31–40: 30/60 · 60/120
  - 41–50: 50/100 · 100/200
  - 51–60: 75/150 · 150/300
  - 61–70: 100/200 · 200/400
  - 71–80: 150/300 · 300/600
  - 81–90: 200/400 · 400/800
  - 91–100: 300/600 · 600/1,200

  (each pair is blinds · small/big bet). Each hand's first two actions are the small blind and the big blind,
  each posted at the level's amount, or the poster's whole stack when it has less. Every `nextStep` before
  hand 100's deal is `'deal'`, so the sit-and-go lasts.
- Verification: acceptance `tests/table/sit-and-go-levels.acceptance.test.ts::a sit-and-go that lasts 100 hands plays each block of 10 hands at the next level's limits`

### SPEC-02: Hand 11 is the first level-2 hand
- Verifies: AC#2
- Behaviour: Given a sit-and-go table whose hand 10 has completed (from SPEC-01's run, or a table restored after
  10 completed hands with every stack at least 200), When hand 11 is dealt, Then its posted blinds are 15 and 30,
  `hand.stakes.bigBet` is 60, and on the turn a legal `bet` (from `legalActions`) has amount 60.
- Verification: acceptance `tests/table/sit-and-go-levels.acceptance.test.ts::hand 11 posts blinds 15 and 30 and bets 60 on the turn`

### SPEC-03: Hands 101 and 150 stay at level 10
- Verifies: AC#3
- Behaviour: Given 6-player sit-and-go session records restored by `restoreSession` after 100 and after 149
  completed hands (stacks 4,000 / 3,000 / 2,000 for seats 4, 5, 6 and 0 elsewhere, button 4), When hands 101 and
  150 are dealt, Then both have `stakes` `{smallBlind: 300, bigBlind: 600, smallBet: 600, bigBet: 1200}`,
  `level` 10, and posted blinds 300 and 600.
- Verification: acceptance `tests/table/sit-and-go-levels.acceptance.test.ts::hands 101 and 150 stay at 600/1,200 with blinds 300 and 600`

### SPEC-04: A level-3 hand record stores level 3 and 40/80
- Verifies: AC#4
- Behaviour: Given a sit-and-go hand 23 (restored after 22 completed hands) played to completion, When
  `handRecord(completedHand(table), { sessionId, handNumber: 23, config, completedAt })` is built and read back
  through `parseHandRecord`, Then it has `level: 3`, `stake: { smallBet: 40, bigBet: 80 }` and `stakes`
  `{20, 40, 40, 80}`. A cash hand record still has `level: null` and its cash stake.
- Verification: acceptance `tests/table/sit-and-go-levels.acceptance.test.ts::a level-3 hand record holds level 3 with limits 40/80`

### SPEC-05: The short-stack note follows the current level's big bet
- Verifies: AC#5
- Behaviour: Given a 6-player sit-and-go restored before hand 21 (level 3) where the user (seat 5) has 790 chips
  and is on the button, so posts no blind, When the hand is dealt, bots act until the user's turn, and
  `handleAdviceRequest({ kind: 'recommend', view: playerView(hand, 5) })` is answered, Then the recommendation's
  `shortStackNote` equals `SHORT_STACK_NOTE`, because 790 < 10 × 80. Given the same table restored before hand 11
  (level 2, big bet 60), Then the recommendation has no `shortStackNote`, because 790 ≥ 600. In both, the view
  has `level` 3 and 2 respectively, with `stakes.bigBet` 80 and 60.
- Verification: acceptance `tests/table/sit-and-go-levels.acceptance.test.ts::790 chips gets the short-stack note at level 3 but not at level 2`

### SPEC-06: The playtest deals every hand at its level with zero violations
- Verifies: AC#6, DoD#6
- Behaviour: Given `npm run playtest -- --game sng --size 9 --hands 10000 --seed 7` (10,000 hands under
  `TLH_SLOW_TESTS=1`, 1,000 hands on every push) and the matching in-process `runPlaytest`, When it runs, Then:
  - the CLI exits 0 with `Invariant violations: 0` and `Hands played: <n>`;
  - every played hand's `record.stakes` and `final.stakes` equal `sitAndGoStakes(sitAndGoLevel(k))`, and
    `final.level`/`record.level` equal `sitAndGoLevel(k)`, where k is the hand's position in its own
    sit-and-go (1 after a finish);
  - each small-blind and big-blind action posts min(level blind, poster's stack);
  - every hand has 0 violations. The engine's existing `bet-size` invariant checks every bet and raise against
    `state.stakes`.
- Verification: acceptance `tests/playtest/sit-and-go-levels.acceptance.test.ts::the 9-player seed 7 sit-and-go playtest deals every hand at its level with zero violations`

### SPEC-07: A stored sit-and-go session record holds the live level
- Verifies: AC#8
- Behaviour: Given a sit-and-go table after 20 completed hands (`handNumber` 21), When `sessionRecord(table, meta)`
  is built and parsed by `parseSessionRecord`, Then `level` is 3, and `restoreSession` of it deals hand 21 at
  40/80 with `hand.level` 3. Also: `handNumber` 1 → `level` 1, `handNumber` 11 → 2, `handNumber` 101 → 10, and a
  cash record → `null`. `src/table/session-record.ts` and `src/table/hand-record.ts` contain no
  `? 1 : null` level literal.
- Verification: acceptance `tests/table/sit-and-go-levels.acceptance.test.ts::the stored session record holds the live level and resumes at it`

### SPEC-08: The playtest pins more than one completed sit-and-go
- Verifies: AC#7
- Behaviour: Given the SPEC-06 run (9 players, seed 7; 1,000 hands every push, 10,000 under `TLH_SLOW_TESTS=1`),
  When the hands are counted, Then more than one sit-and-go completes (hands whose final stacks leave fewer than
  2 seats with chips: 8 at 1,000 hands and 82 at 10,000 on the prototype; the test asserts `> 1`). The hand after
  each completion is dealt with every seat at 1,500, button 1, `level` 1 and blinds 10/20.
- Verification: acceptance `tests/playtest/sit-and-go-levels.acceptance.test.ts::more than one sit-and-go completes and each restarts at level 1 with 1,500 chips`

### SPEC-09: The header and Resume limits follow the current level
- Verifies: AC#1
- Behaviour: Given a sit-and-go table at hand 24 with 6 players, When `tableView` is built, Then `header` is
  `Sit-and-go · 6 players · 40/80 · Hand #24`. Given a paused 6-player sit-and-go record with `handsPlayed` 30,
  Then `resumeSummary` is `Sit-and-go · 6 players · 60/120 · 30 hands · paused`. A cash header is unchanged
  (`Cash · 6 players · $4/$8 · Hand #24`).
- Verification: acceptance `tests/table/sit-and-go-levels.acceptance.test.ts::the header and Resume limits show the current level's limits`

### SPEC-10: The schedule and level function
- Verifies: AC#1, AC#3, DoD#1
- Behaviour: `SIT_AND_GO_LEVELS` has exactly the 10 entries in §5, in order, each frozen, with `smallBlind ×
  2 === bigBlind === smallBet` and `bigBet === 2 × smallBet`. `sitAndGoLevel`:
  - 1 → 1, 10 → 1, 11 → 2, 90 → 9, 91 → 10, 150 → 10, 1e9 → 10;
  - 0, −1, 1.5, NaN and 2^53 throw `RangeError('Invalid hand number')`.

  `sitAndGoStakes(11)` equals `sitAndGoStakes(10)`. `tableLevel(cashConfig, 50)` is `null`.
  `handStakes(cashConfig, 50)` equals `stakesFor(cashConfig.stake)`.
- Verification: unit `tests/engine/sit-and-go.test.ts::the level schedule has the 10 published levels and sitAndGoLevel maps hands to levels`

### SPEC-11: Playtest level plumbing
- Verifies: AC#6, DoD#4
- Behaviour: The playtest deals each sit-and-go hand at its own level and replays it at that level:
  - `playHand(code, 6, 1, 1, {}, { game: 'sng', level: 4 })` deals at `{30, 60, 60, 120}` with `final.level` 4 and
    `record.level` 4.
  - `playHand` with no `level` deals sng at level 1.
  - A cash `playHand` has no `record.level`, and passing `level` to cash is ignored.
  - `replayHand(played.record)` of a level-4 hand gives `level` 4 and the same final stacks.
  - `runPlaytest({ hands: 40, seed: 5, size: 2, game: 'sng' })` restarts `level` at 1 on the hand after a finish.
  - A cash `runPlaytest` output is unchanged (the existing cash tests stay green, unedited).
- Verification: unit `tests/playtest/runner.test.ts::sit-and-go hands are dealt at their level and replay at it`

### SPEC-12: Replay a later-level sit-and-go hand from the CLI
- Verifies: AC#6
- Behaviour: Given `npm run playtest -- --replay-code <code> --size 3 --button 1 --game sng --level 4` (Q-1),
  Then the hand is dealt at blinds 30/60 and limits 60/120, and the `Options:` line ends
  `--game sng --level 4`. Without `--level`, a sit-and-go replay is dealt at level 1, as today. A sit-and-go
  violation's `Replay:` line ends with ` --level <n>` (the hand's dealt level), and a cash `Replay:` line is
  unchanged. Each of these is an error (exit code and stream as the other CLI option errors): `--level` with
  `--game cash` or without `--game sng`; `--level` without `--replay-code`; a value that is not an integer from
  1 to 10. The usage text lists `[--level <1-10>]` in the replay form.
- Verification: unit `tests/playtest/cli.test.ts::--level replays a sit-and-go hand at that level`

### SPEC-13: Existing checks stay green
- Verifies: DoD#2, DoD#3, DoD#4, DoD#5, DoD#8, DoD#10
- Behaviour: Every existing check passes:
  - `npm run lint`, `npm run typecheck` and `npm test` exit 0.
  - The golden-spot suite passes unchanged.
  - Coverage holds ≥ 90% in the headless directories and ≥ 70% overall.
  - `src/engine/sit-and-go.ts` imports only `type Stakes` from `./hand`.
  - No new network requests and no new dependency.
  - CI is green on the branch.
- Verification: command `npm run lint && npm run typecheck && npm test`

### SPEC-14: The sit-and-go e2e flows keep their results at the new levels
- Verifies: DoD#7, DoD#12
- Behaviour: Given the existing seeded sit-and-go e2e specs (`sit-and-go-finish`, `sit-and-go-see-results`,
  `sit-and-go-leave`, `sit-and-go-start`, `sit-and-go-empty-seat`, `sit-and-go-chips`, `home-snapshot-finish`,
  `report-finish`), When run in Chromium and WebKit, Then they pass unedited, with the same finishing positions
  (3rd of 6, 1st of 9, 1st of 6, 2nd of 6, 4th of 6) and zero serious or critical axe violations. No screen is
  added. Header and Resume limits are the only visible change (SPEC-09), and they are covered by unit and
  acceptance tests.
- Verification: command `npx playwright test e2e/sit-and-go-finish.spec.ts e2e/sit-and-go-see-results.spec.ts e2e/sit-and-go-leave.spec.ts e2e/sit-and-go-start.spec.ts e2e/sit-and-go-empty-seat.spec.ts e2e/sit-and-go-chips.spec.ts e2e/home-snapshot-finish.spec.ts e2e/report-finish.spec.ts`

### SPEC-15: Documentation
- Verifies: DoD#9, DoD#11
- Behaviour: The story is documented and adds no strategy content:
  - The story doc is published to Backlog.md. It states the schedule, the hand → level rule, what is stored,
    the playtest behaviour, and the deferred header text (TASK-5.5).
  - No strategy content is added, so DoD#9 is N/A. The schedule is REQ-008.2's, cited in the
    `SIT_AND_GO_LEVELS` doc comment.
- Verification: manual `backlog doc list --plain` shows the TASK-5.4 story doc

## 7. Edge cases
- Boundary hands 10/11, 90/91 and 100/101: SPEC-01, SPEC-02, SPEC-03, SPEC-10.
- Far past the schedule (hand 150, 1e9): SPEC-03, SPEC-10.
- A stack smaller than the level's blind posts all-in: SPEC-01, SPEC-06 (min(blind, stack)).
- Resume after an abandoned hand deals the same hand number at the same level: SPEC-07 (restore at
  `handsPlayed + 1`). The UI flow itself is TASK-5.5 AC#5.
- A fresh sit-and-go in the playtest after a finish or a violation restarts at level 1: SPEC-08, SPEC-11.
- Cash games: no change to stakes, records or output (SPEC-04, SPEC-07, SPEC-09, SPEC-11).
- Invalid hand number: SPEC-10 (unreachable from the app).
- Concurrency, permissions and dependency failure: N/A (pure synchronous functions, no I/O added).

## 8. Security considerations
- Trust boundaries: stored session and hand records already pass through `parseSessionRecord`/`parseHandRecord`.
  The level validation there is unchanged (a whole number ≥ 1). `restoreSession` derives the level from the
  already-validated `handsPlayed` (≤ `MAX_SESSION_COUNT`), so a tampered `level` cannot change the stakes.
- The CLI `--level` input (Q-1) is validated as an integer from 1 to 10.
- No authn/authz, secrets, injection, logging or new dependencies. Randomness is unchanged: the replay code and
  bot streams are untouched.

## 9. Non-functional
- Playtest speed: a 10,000-hand 9-player sit-and-go CLI run took about 8.4 s on the prototype, so it is slow
  group only (A-6). The every-push variant is 1,000 hands (about 1.2 s).
- No measurable cost per hand: one division and an array read per deal.

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run playtest -- --game sng --size 9 --hands 10000 --seed 7` (and in the browser:
  `npm run build && npm run preview -- --port 4173`, then New game → Sit-and-go → Start game)
- New tests (path → SPEC ids):
  - `tests/table/sit-and-go-levels.acceptance.test.ts` → SPEC-01, 02, 03, 04, 05, 07, 09
  - `tests/playtest/sit-and-go-levels.acceptance.test.ts` → SPEC-06, SPEC-08. The 10,000-hand variants run
    behind `process.env.TLH_SLOW_TESTS === '1'` as in `tests/playtest/sit-and-go-playtest.acceptance.test.ts:34-40`.
    Add the file to `test:slow` in `package.json`.
  - `tests/engine/sit-and-go.test.ts` → SPEC-10. Edit `:86-97`: the `toHaveLength(1)` becomes the 10-level
    table check. This file is unlocked.
  - `tests/playtest/runner.test.ts` → SPEC-11 (unlocked)
  - `tests/playtest/cli.test.ts` → SPEC-12 (unlocked)
- Locked test to edit (owner TASK-1.16). Run this before the build:
  `python3 /Users/gregwhite/.claude/skills/doit/scripts/doit.py unlock TASK-1.16 tests/playtest/games.acceptance.test.ts --reason "TASK-5.4 AC#1/AC#6: sit-and-go limits now rise every 10 hands; line 112 expects sitAndGoStakes(sitAndGoLevel(hand within its sit-and-go)) instead of fixed 10/20/20/40, and the stale 'first sit-and-go ends at hand 5,732' comment is corrected; no other assertion changed"`.
  Edit `:112` to compare `record.stakes` with `sitAndGoStakes(sitAndGoLevel(k))`. k is the hand's position in its
  sit-and-go, tracked with the test's existing `fresh` flag (reset to 1 when `fresh`, else +1). Update the
  comment at `:96-99`.
- Locked tests that may need an edit only if the builder's run disagrees with the §3 simulation. Re-pin only
  the words and keep the asserted results:
  - `e2e/sit-and-go-finish.spec.ts` (owner TASK-5.7):
    `doit.py unlock TASK-5.7 e2e/sit-and-go-finish.spec.ts --reason "TASK-5.4: hand 30 now plays at level 3; re-pin replay words, results unchanged"`
  - `e2e/sit-and-go-see-results.spec.ts` (TASK-5.8) and `tests/ui/sit-and-go-see-results.acceptance.test.tsx`
    (TASK-5.8): the same pattern.
  - `e2e/sit-and-go-leave.spec.ts` (TASK-5.11): the same pattern.
- The playtest `Table:` line is unchanged (Q-2), so its pins (`games.acceptance.test.ts:20`,
  `sit-and-go-playtest.acceptance.test.ts:32`, `cli.test.ts:403`) need no edit.
- No sit-and-go playtest output hash exists to re-pin (§3).
- Judge's end-to-end scenario:
  1. Run `npm run playtest -- --game sng --size 9 --hands 10000 --seed 7`. Expect exit 0, `Invariant
     violations: 0` and `Hands played: 10000`. Then run `npm run test:slow -- tests/playtest/sit-and-go-levels.acceptance.test.ts`
     and expect it to pass.
  2. Run `npm run build && npm run preview -- --port 4173`. In a fresh profile choose New game → Sit-and-go → 2
     players, Rapid, and Start game. Fold or call through hands 1–11. Expect hand 1's Action log to post `10`
     and `20`, hand 11's to post `15` and `30`, and the header limits to read `20/40` through hand 10 and
     `30/60` from hand 11. If the sit-and-go ends earlier, start another. In DevTools → IndexedDB, the
     `hands` record for hand 11 has `level: 2` and `stake: {smallBet: 30, bigBet: 60}`, and the session record
     after hand 11 has `level: 2`.
  3. Go Home mid-hand 12 and resume. The Resume subtitle reads `… · 30/60 · 11 hands · paused`, and hand 12 is
     dealt at 15/30.

## 11. Open questions
None. Q-1 and Q-2 were answered (see §12).

## 12. Clarifications log
See `doit/TASK-5.4/qa.md`.
- Q-1 (2026-11-30, auto-accepted recommended): yes, add `--level <1-10>`. It is accepted only with
  `--replay-code` and `--game sng`, and the sit-and-go violation `Replay:` line prints it. See D-5 and SPEC-12.
- Q-2 (2026-11-30, auto-accepted recommended): keep the playtest `Table:` line unchanged. See D-6.
