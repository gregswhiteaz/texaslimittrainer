# Spec: TASK-5.10 — Prove the sit-and-go structure over the 1,000,000-hand invariant run

Status: READY (approved 2026-11-30)
Task: TASK-5.10 · Parent/epic: TASK-5 · Requirements: REQ-056.1, REQ-056.2, REQ-008.1, REQ-008.3, REQ-008.4 · Dream: limit-holdem-trainer

## 1. Summary
The on-demand line-up million run (`million-lineups.yml`, TASK-6.9) plays 1,000,000 cash hands only. This story
adds a `--games` mode to `npm run playtest:million`: the same 1,000,000 hands split half cash, half sit-and-go,
each over the Mixed, Tough and Soft line-ups at table sizes 2 to 10 (54 shards). Each sit-and-go shard also
checks the sit-and-go structure hand by hand (1,500 starting chips, the level for each hand number, no busted seat
dealt in again, one player holding every chip at the end) and reports it. The line-up workflow switches to
`--games`, so the total stays at 1,000,000 hands and the job gets about 16% shorter, not longer.

## 2. Scope
- In scope:
  - `--games` flag on `playtest:million`: plan, shard arguments, report parsing, combined report.
  - A sit-and-go structure check run on every `npm run playtest -- --game sng` run (run mode), printed as one
    `Sit-and-gos:` line; a structure problem fails the run (exit 1).
  - `million-lineups.yml` runs `npm run playtest:million -- --games` (one-line change + job name).
  - README paragraph for `--games`.
- Not doing:
  - No change to `million.yml`, the default `playtest:million` run, `--lineups` or `--strength` output (all stay
    byte-identical).
  - No new workflow, no `schedule:` trigger, no live workflow dispatch, no `timeout-minutes` change.
  - No new invariant id: the five REQ-056.1 invariants and the `Violations by invariant:` line are unchanged.
  - No engine, bot, advice or UI change. No change to how the runner plays a sit-and-go (TASK-5.1/5.2/5.4).
  - No sit-and-go check in replay mode (`--replay-code`).
  - The app's user-bust flow (REQ-008.5) is not simulated: headless sit-and-gos play on after seat 1 busts (A-4).
- Scope budget: files=10, lines=700

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | Hand split: cash gets ceil(T/2), sit-and-go floor(T/2); within each game type the hands spread over its 27 shards with leftovers one each to the earliest shards (same rule as `planLineUpShards`, `src/playtest/shards.ts:96-116`). For 1,000,000: each game 500,000; in-game shards 1–14 get 18,519, 15–27 get 18,518. Minimum `--hands` 54. | yes | Equal halves keep the hand total at 1,000,000 and the runtime flat (§9). | Split by measured cost; 1,000,000 of each |
| A-2 | Shard order game-major, then preset, then size: cash Mixed 2..10 (shards 1–9), cash Tough (10–18), cash Soft (19–27), sit-and-go Mixed (28–36), Tough (37–45), Soft (46–54). Cash seeds equal the `--lineups` seeds, `1_000_000 + 100 × (p + 1) + size`; sit-and-go seeds are `1_000_000 + 100 × (p + 4) + size` (p = 0 Mixed, 1 Tough, 2 Soft), so sit-and-go Mixed size 2 is 1000402 and Soft size 10 is 1000610. | yes | Cash shards are then prefixes of the TASK-6.9 shards (same seed, fewer hands); sit-and-go seeds never collide. | Size-major order; new cash seeds |
| A-3 | Flag name `--games`, mutually exclusive with `--lineups` and `--strength`. Output wording as in §5. | yes | Dev-tool interface, same style as TASK-6.9's `--lineups` (D-1 there). | `--lineups --sng` combination |
| A-4 | A headless sit-and-go ends only when one seat holds every chip, also after seat 1 (the "user", a TAG bot) busts. REQ-008.5's early end for the user is UI behaviour (TASK-5.x screens), out of scope. | yes | That is how `runPlaytest` already plays sit-and-gos (`src/playtest/runner.ts:380-384,453-456`); AC#2 asks for "ended when one player held all the chips". | Stop the sit-and-go when seat 1 busts |
| A-5 | `problems` counts hands with at least one structure problem; only the first problem's message is printed. | yes | Mirrors `Invariant violations:` + `First violation:` (`src/playtest/cli.ts:293-306,345-351`). | Count every problem |
| A-6 | No live dispatch of `million-lineups.yml` in this task; the judge proves AC#1–AC#3 with local runs and the workflow-file test (same as TASK-6.9 Q-2/D-2). GitHub dispatches only workflows on the default branch. | yes | Spends no Actions minutes. | Dispatch after merge |
| A-7 | `tools/ci/sweep-weights.json` is not edited; the new acceptance file uses the default weight (`tools/ci/sweep-shards.ts:5`). | yes | Weights are refreshed by their own tooling story. | Add a measured weight |

## 3. Current system
- Million run: `tools/playtest/million.ts:1-37` spawns one `npm run playtest` child per shard; all logic is in
  `src/playtest/shards.ts`. `planLineUpShards` (`:98-116`), `shardArgs` (`:142-152`, order
  `--hands --seed --size [--lineup]`), `checkReport` (`:177-203`, requires exactly one
  `Options: <shardArgs>` line, `Hands played: <hands>`, and `(code === 0) === (violations === 0)`),
  `readShard` (`:205-227`), `combineShards` (`:230-247`), `formatMillionReport` (`:324-364`),
  `lineUpHands` (`:366-371`), `parseMillionArgs` (`:401-460`), `millionMain` (`:464-488`), `MILLION_USAGE` (`:75-79`).
- Playtest CLI: `--game sng` works with `--lineup` (`src/playtest/cli.ts:179-200`); run-mode echo is
  `Options: --hands H --seed S --size Z --game sng --lineup X` (`:459-462`) — so a sit-and-go shard's
  `shardArgs` must put `--game sng` before `--lineup`. Summary lines and the violation block (with
  `Replay: … --game sng … --lineup X --level n` and the hand's action history via `formatHand`) are in
  `formatReport`/`violationBlock`/`formatHand` (`:283-397`). Exit code: `:513`.
- Runner: `runPlaytest` (`src/playtest/runner.ts:386-464`) starts a new sit-and-go at every seat on 1,500 when the
  previous hand had a violation, was abandoned, or left fewer than 2 seats with chips; deals hand h of a
  sit-and-go at `sitAndGoLevel(h)` (`:405-421`); busted sit-and-go seats sit out (`:447-450`).
  `HandRecord` has `size`, `seats` (dealt-in seats with starting stacks), `stakes`, `level` (sng only)
  (`:150-163`). The cross-hand chip check (`src/engine/invariants.ts:486-503`) already flags a busted sit-and-go
  seat that is dealt chips, under `chips`; the new check restates it as a structure rule with its own message.
- Sit-and-go data: `SIT_AND_GO_STARTING_CHIPS = 1500`, `SIT_AND_GO_LEVELS`, `sitAndGoLevel`, `sitAndGoStakes`
  (`src/engine/sit-and-go.ts:1-45`).
- Workflow: `.github/workflows/million-lineups.yml:1-22` — `workflow_dispatch` only, one job `million-lineups`,
  `timeout-minutes: 30`, run `npm run playtest:million -- --lineups`. `million.yml` runs the default 1,000,000
  cash hands. No workflow has a `schedule:` — the "nightly" run does not exist; both are on-demand.
- Tests run with Vitest: `npm test` (`package.json:13`); acceptance files `*.acceptance.test.ts` run in the CI
  sweep shards; slow checks are opt-in (`test:slow`).
- Existing code to reuse:
  - `src/playtest/shards.ts` `planLineUpShards` split rule, `lineUpHands`, `checkReport`, `runShards` → reuse, do
    not copy the split loop (factor a shared helper if needed).
  - `src/playtest/style-check.ts:54-90` `StyleCheck` → pattern for a per-hand checker fed from `main`'s `onHand`.
  - `src/engine/sit-and-go.ts` `sitAndGoLevel`, `sitAndGoStakes`, `SIT_AND_GO_STARTING_CHIPS` → expected values.
  - `tests/playtest/million-lineups.acceptance.test.ts:24-62` `npmRun`, `inProcessRunner`, `shardSection` → copy
    into the new acceptance file (locked files cannot be imported-from-refactored).

### Tests that pin what this story touches
| Test | Locked by | Effect |
|---|---|---|
| `tests/ci/million-lineups-workflow.acceptance.test.ts` (run line `npm run playtest:million -- --lineups`, job key `million-lineups:`, timeout 30) | TASK-6.9 | **Edit one expected string** to `npm run playtest:million -- --games` (approved by Q-1; already unlocked). Job key, timeout, triggers unchanged. |
| `tests/playtest/million-lineups.acceptance.test.ts` (27-shard `--lineups` plan and report) | TASK-6.9 | Unchanged; `--lineups` output stays byte-identical. |
| `tests/playtest/million.acceptance.test.ts` (default plan; `:233-243` a cash shard fed sng output must be a mismatch) | TASK-1.17 | Unchanged; still holds (Options line differs). |
| `tests/ci/million-workflow.acceptance.test.ts` | TASK-1.17 | Unchanged (`million.yml` untouched). |
| `tests/playtest/million-strength.acceptance.test.ts`, `tests/ci/tag-strength-workflow.acceptance.test.ts` | TASK-6.12 | Unchanged. |
| `tests/ci/style-bands-workflow.acceptance.test.ts:48-51` (million-lineups.yml has no `--check-styles`) | TASK-6.11 | Unchanged, still holds. |
| `tests/ci/ci-jobs.acceptance.test.ts` (reads `million.yml`) | TASK-1.50, TASK-1.25 | Unchanged. |
| `tests/playtest/sit-and-go-playtest.acceptance.test.ts`, `sit-and-go-levels…`, `sit-and-go-empty-seats…` | TASK-5.1, 5.4, 5.2 | Use `toContain` on sng output; unaffected by the extra line. |
| `tests/playtest/shards.test.ts:334,414-416` (usage line 1 `[--lineups \| --strength]`) | unlocked (unit) | Update to `[--lineups \| --strength \| --games]`; add `--games` cases. |
| `tests/playtest/cli.test.ts:764-771` (sng run ends with `Invariant violations: 0\n`) | unlocked (unit) | Update: sng output now ends with the `Sit-and-gos:` line. |

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | Add `--games` (500,000 cash + 500,000 sit-and-go over 3 line-ups × 9 sizes, 54 shards) and switch `million-lineups.yml` to it, editing one expected string in TASK-6.9's locked workflow test. | (b) New `million-games.yml`, leave `million-lineups.yml` (no locked edit; +~11.5 min per dispatch if both are run). (c) Make `--lineups` itself include sit-and-go (rewrites TASK-6.9's locked plan/report test). (d) Put sit-and-go into `million.yml` (job 1.4 → ~7 min per dispatch). | Only (a) keeps Actions minutes flat or lower (§9) and keeps one line-up job. Cost: the line-up job proves 500,000 cash line-up hands instead of 1,000,000; `million.yml` still proves 1,000,000 cash hands and `--lineups` stays runnable. | yes | user (Q-1, auto-accepted 2026-11-30) |
| D-2 | The structure check lives in a new `SitAndGoCheck` fed by the CLI's `onHand`, independent of the runner's own bookkeeping, and is reported as a `Sit-and-gos:` line (not a new invariant id). | New invariant id via `checkDeal` | A new id would change hand flow (deal violations abandon the hand) and the REQ-056.1 list; the extra line leaves every cash output unchanged. | no | n/a |
| D-3 | A sit-and-go shard passes only with 0 invariant violations and 0 structure problems; its report must contain exactly one `Sit-and-gos:` line. | Report but do not fail | AC#2 says the sit-and-gos "are checked"; an unchecked report proves nothing. | no | n/a |

## 5. Design

### Files to create / modify
- `src/playtest/sng-check.ts` — new: `SitAndGoCheck`, `SitAndGoTally`, `formatSitAndGoLines`.
- `src/playtest/cli.ts` — run mode with `game === 'sng'`: feed `SitAndGoCheck` from `onHand`, print its lines, exit 1 on a problem.
- `src/playtest/shards.ts` — `--games` parsing, `planGameShards`, `Shard.game`, `shardArgs`, sit-and-go report parsing, combined report lines, usage.
- `.github/workflows/million-lineups.yml` — run line `npm run playtest:million -- --games`; job name.
- `tests/ci/million-lineups-workflow.acceptance.test.ts` — LOCKED (TASK-6.9, unlocked for this task per Q-1): expected run line only.
- `tests/playtest/million-games.acceptance.test.ts` — new acceptance tests (SPEC-01, 03, 05).
- `tests/playtest/sng-check.test.ts` — new unit tests (SPEC-02, 04).
- `tests/playtest/shards.test.ts` — usage line update; `--games` parse/plan cases (SPEC-06).
- `tests/playtest/cli.test.ts` — update the sng ending at `:764-771` (SPEC-04).
- `README.md` — `--games` paragraph after "Million-hand playtest".

### Components, interfaces and data
`src/playtest/sng-check.ts`:
```ts
export interface SitAndGoProblem { readonly handNumber: number; readonly replayCode: ReplayCode; readonly message: string }
export interface SitAndGoTally {
  readonly started: number;   // sit-and-gos dealt at least one hand
  readonly finished: number;  // ended with one seat holding size × 1500 chips
  readonly problems: number;  // hands with ≥ 1 structure problem (A-5)
  readonly first: SitAndGoProblem | null;
}
export class SitAndGoCheck { add(hand: PlayedHand): void; tally(): SitAndGoTally }
/** "Sit-and-gos: …\n" plus "First sit-and-go problem: …\n" when problems > 0. */
export function formatSitAndGoLines(tally: SitAndGoTally): string
```
`SitAndGoCheck` keeps only O(size) state (previous hand's final stacks, busted seats, hand-in-sit-and-go
counter), so memory stays O(1) in hands. Hands whose `record.game !== 'sng'` are ignored.

`src/playtest/shards.ts`:
- `Shard` gains `readonly game?: 'sng'` (absent = cash). `shardArgs` emits
  `--hands H --seed S --size Z [--game sng] [--lineup X]`.
- `MillionArgs` run variant gains `games?: true` (present only when given, so existing `toEqual` checks hold).
- `export function planGameShards(totalHands: number): Shard[]` — A-1/A-2; throws
  `RangeError('Total hands must be a whole number from 54 to 1000000000')` outside 54..1e9 or non-integer.
- `ShardResult` gains `sitAndGos?: { started; finished; problems }` for sit-and-go shards only.
- `export const GAME_SHARDS = 54`.

### Rules and algorithms
Structure check, per sit-and-go hand (`SitAndGoCheck.add`), with `prev` the previous hand added:
1. `fresh` = no `prev`, or `prev.violations > 0`, or `prev.final.result === null`, or fewer than 2 of
   `prev.final.players` have stack > 0. If fresh: `started += 1`, `h = 1`, busted = ∅; else `h += 1`.
2. If fresh: every seat 1..`record.size` must be in `record.seats` with stack 1500. Messages:
   `seat {s} is not dealt into the first hand of the sit-and-go` /
   `seat {s} starts the sit-and-go with {n} chips, not 1500`.
3. If not fresh: a dealt seat in busted → `seat {s} busted earlier in the sit-and-go but is dealt into hand {h}`;
   a seat with stack n > 0 at the end of `prev` that is not dealt →
   `seat {s} has {n} chips but is not dealt into hand {h} of the sit-and-go`.
4. Level: `want = sitAndGoLevel(h)`. `record.level !== want` →
   `hand {h} of the sit-and-go is at level {got}, not level {want}` (`{got}` = `none` when absent); else
   `record.stakes` must equal `sitAndGoStakes(want)` field by field →
   `hand {h} of the sit-and-go plays {smallBet}/{bigBet} (blinds {smallBlind}/{bigBlind}), not level {want}'s {SB}/{BB} (blinds {sb}/{bb})`.
5. After a clean hand (`violations === 0`, `result !== null`): seats of `final.players` with stack 0 join busted.
   If exactly one seat has chips: if its stack is `1500 × record.size`, `finished += 1`; else
   `the sit-and-go ended with seat {s} holding {n} of {1500 × size} chips`.
6. If the hand produced any message: `problems += 1`; `first ??= { hand.number, record.replayCode, firstMessage }`.

Worked example: size 2, hand 11 of a sit-and-go must be level 2, stakes 30/60 (blinds 15/30). A hand 11 recorded at
level 1 gives `hand 11 of the sit-and-go is at level 1, not level 2`.

CLI (`--game sng`, run mode only): after `Invariant violations: N` (and before any violation block) print
`Sit-and-gos: {started} started, {finished} ended with one player holding all the chips, {problems} structure problems`
and, when problems > 0, `First sit-and-go problem: hand {k}, replay code {code}: {message}`. Exit code
`violations > 0 || !stylesPassed || problems > 0 ? 1 : 0`. Cash output is unchanged.

`--games` plan for 1,000,000: shards 1–27 cash and 28–54 sit-and-go; in each half, in-game shards 1–14 get 18,519
hands and 15–27 get 18,518. For 540: 10 per shard. For 55: shard 1 gets 2, all others 1.
Shard header example: `Shard 28 of 54: npm run playtest -- --hands 18519 --seed 1000402 --size 2 --game sng --lineup mixed`.

`checkReport` for a sit-and-go shard additionally requires exactly one line matching
`^Sit-and-gos: ([0-9]+) started, ([0-9]+) ended with one player holding all the chips, ([0-9]+) structure problems$`
and `(code === 0) === (violations === 0 && problems === 0)`; otherwise `report does not match the shard plan`.
`passed` = `violations === 0 && problems === 0`. Cash shards are checked exactly as today.

`--games` report: plan line
`Plan: {T} hands, {cash} cash and {sng} sit-and-go, over line-ups mixed, tough and soft at table sizes 2 to 10 in 54 shards, one seed per shard`.
Combined report, in order: `Combined report`, `Shards passed: p of 54`, `Hands played: n`,
`Hands by game type: cash {c}, sit-and-go {s}`, then `Hands for cash line-up {preset}: size 2 {n}, …, size 10 {n}`
for mixed/tough/soft, then the same with `sit-and-go line-up`, then
`Sit-and-gos: {Σstarted} started, {Σfinished} ended with one player holding all the chips, {Σproblems} structure problems`,
`Invariant violations: v`, `Violations by invariant: …`, `Result: PASS|FAIL`. Per-cell counts use `handsPlayed`
(0 for a shard whose report did not match), as `lineUpHands` does.

### Error handling and configuration
- `parseMillionArgs`: `Error: --games given more than once.`; `Error: --games cannot be combined with --lineups.`;
  `Error: --games cannot be combined with --strength.`; `--hands` outside 54..1e9 with `--games` →
  `Error: --hands must be a whole number from 54 to 1000000000 with --games.`; `--help` with `--games` → existing
  `Error: --help cannot be combined with other options.` All exit 2 with the usage.
- `MILLION_USAGE` line 1 becomes `Usage: npm run playtest:million -- [--hands <9-1000000000>] [--lineups | --strength | --games]`;
  a new last line: `--games: cash and sit-and-go hands, half each (cash gets the odd hand), over line-ups mixed, tough and soft at table sizes 2 to 10, one shard per game type, line-up and size (54 or more hands); each sit-and-go shard checks 1500 starting chips, the level for each hand number, no refilled seat and one player holding all the chips at the end`.
- Workflow job name: `1,000,000 cash and sit-and-go hands over line-ups mixed, tough and soft at table sizes 2 to 10`.

## 6. Behaviour specification

### SPEC-01: The `--games` run plays cash and sit-and-go hands for every line-up and size and prints the counts
- Verifies: AC#1, DoD#1
- Behaviour: Given `planGameShards(1_000_000)`, Then it has 54 shards indexed 1–54 in A-2 order, with game cash for
  1–27 and sng for 28–54, presets mixed/tough/soft × sizes 2–10 in each half, hands `[18519 ×14, 18518 ×13]` per
  half summing to 1,000,000, and the A-2 seeds. When `npm run playtest:million -- --games --hands 540` runs, Then it
  exits 0, prints exactly the 54 `Shard i of 54: npm run playtest -- …` headers (sng ones with `--game sng` before
  `--lineup`), every shard section contains `Invariant violations: 0`, every sng section contains the line
  `Table: {size} players, sit-and-go 20/40 (blinds 10/20), 1500 chips each, …` and a `Sit-and-gos: … 0 structure problems`
  line, and the combined report is, line for line: `Combined report`, `Shards passed: 54 of 54`,
  `Hands played: 540`, `Hands by game type: cash 270, sit-and-go 270`, six `Hands for {cash|sit-and-go} line-up {preset}: size 2 10, …, size 10 10`
  lines, a line matching `^Sit-and-gos: [0-9]+ started, [0-9]+ ended with one player holding all the chips, 0 structure problems$`,
  `Invariant violations: 0`, `Violations by invariant: chips 0, legal-action 0, bet-cap 0, pot-eligibility 0, cards 0`,
  `Result: PASS`. The workflow `million-lineups.yml` runs exactly `npm run playtest:million -- --games` on
  `workflow_dispatch` only, `timeout-minutes: 30`.
- Verification: acceptance `tests/playtest/million-games.acceptance.test.ts::an on-demand run plays cash and sit-and-go hands with Mixed, Tough and Soft at every table size 2 to 10 and reports zero violations`

### SPEC-02: The structure check accepts real sit-and-gos and flags each broken rule
- Verifies: AC#2, DoD#1
- Behaviour: Given the hands of `runPlaytest({ hands: 300, seed: 1000402, size: 2, game: 'sng', lineUp: 'Mixed' })`
  fed to `SitAndGoCheck`, Then `problems` is 0, `finished` ≥ 3 and `started − finished` is 1 if the last hand left
  two seats with chips, else 0. When a copy of the hands is altered, Then exactly one problem is counted with the §5
  message for: (a) seat 2 of the first hand at 1400 chips → `seat 2 starts the sit-and-go with 1400 chips, not 1500`;
  (b) hand 11 of a sit-and-go recorded at level 1 → `hand 11 of the sit-and-go is at level 1, not level 2`;
  (c) hand 11 at level 2 with level-1 stakes → the stakes message naming 20/40 and 30/60; (d) in a size-3 sit-and-go,
  a busted seat added to a later hand's `record.seats` → `seat {s} busted earlier in the sit-and-go but is dealt into hand {h}`;
  (e) the last seat's final stack lowered by 10 at a finish → `the sit-and-go ended with seat {s} holding {n} of {total} chips`
  and `finished` not incremented. A hand with `violations > 0` makes the next hand start a new sit-and-go
  (`started` + 1, no problem). `first` holds the run hand number and replay code of the first problem hand.
- Verification: unit `tests/playtest/sng-check.test.ts::SitAndGoCheck accepts real sit-and-gos and flags each broken structure rule`

### SPEC-03: Sit-and-go shards report the structure check and a structure problem fails the run
- Verifies: AC#2, DoD#1
- Behaviour: Given the sit-and-go shard arguments `--hands 300 --seed 1000402 --size 2 --game sng --lineup mixed`,
  When `main` runs them in-process, Then it returns 0 and the output contains one line matching
  `^Sit-and-gos: ([0-9]+) started, ([0-9]+) ended with one player holding all the chips, 0 structure problems$` with
  the second number ≥ 3, placed right after `Invariant violations: 0`. Given `millionMain(['--games', '--hands', '540'])`
  with an in-process runner that rewrites shard 30's `Sit-and-gos:` line to `… 2 structure problems` and returns
  exit code 1, Then the code is 1, the output contains `Shards passed: 53 of 54`, the combined `Sit-and-gos:` line
  ends `, 2 structure problems`, and `Result: FAIL`. A sit-and-go shard whose report lacks the `Sit-and-gos:` line, or
  exits 0 with problems > 0, reads as `report does not match the shard plan`.
- Verification: acceptance `tests/playtest/million-games.acceptance.test.ts::sit-and-go shards check 1,500 chips, the level for each hand, no refilled seat and one winner, and a structure problem fails the run`

### SPEC-04: The playtest CLI prints the sit-and-go check and fails on a problem
- Verifies: AC#2
- Behaviour: Given `npm run playtest -- --hands 30 --seed 42 --game sng --lineup mixed`, Then the output ends with
  `Invariant violations: 0\nSit-and-gos: {S} started, {F} ended with one player holding all the chips, 0 structure problems\n`
  and the exit code is 0. `formatSitAndGoLines` with problems 1 adds
  `First sit-and-go problem: hand {k}, replay code {code}: {message}`. A cash run prints no `Sit-and-gos:` line and its
  output is unchanged. Replay mode prints no `Sit-and-gos:` line.
- Verification: unit `tests/playtest/cli.test.ts::Bots replaced: is printed only for --lineup cash runs`

### SPEC-05: An invariant violation in a sit-and-go hand fails the run with its replay code and actions
- Verifies: AC#3, DoD#1
- Behaviour: Given `millionMain(['--games', '--hands', '540'], io, runner, 4)` where shard 32 (sit-and-go Mixed,
  size 6) runs with an `onAction` seam that returns `[{ invariant: 'chips', message: 'forced' }]`, When it finishes,
  Then the code is 1, stderr is empty, the output contains `Shards passed: 53 of 54`,
  `Hands for sit-and-go line-up mixed: size 2 10, size 3 10, size 4 10, size 5 10, size 6 10, size 7 10, size 8 10, size 9 10, size 10 10`
  and `Result: FAIL`, and shard 32's section contains `First violation: hand 1, player action 1 (`, a line equal to
  `Replay: npm run playtest -- --replay-code {32 hex} --size 6 --button 1 --game sng --lineup mixed --level 1`, a
  `Hand 1: replay code {same code}, button seat 1` line and a `Preflop: ` action line.
- Verification: acceptance `tests/playtest/million-games.acceptance.test.ts::a violation injected into a sit-and-go hand fails the run and prints its replay code and action history`

### SPEC-06: `--games` argument handling and plan edges
- Verifies: AC#1
- Behaviour: `parseMillionArgs(['--games'])` → `{ kind: 'run', hands: 1000000, lineUps: false, strength: false, games: true }`;
  `['--games', '--hands', '54']` → hands 54; `'53'`, `'0'`, `'1000000001'`, `'1e3'` → the 54-minimum error; the four
  §5 errors for repeat/combination/help. `parseMillionArgs(['--lineups'])` is unchanged (no `games` key).
  `planGameShards(55)` gives shard 1 two hands and the other 53 one each; `planGameShards(1_000_000_000)` sums to
  1e9; `planGameShards(53)` throws. `shardArgs` of shard 28 is
  `['--hands','18519','--seed','1000402','--size','2','--game','sng','--lineup','mixed']` for the 1,000,000 plan.
  `MILLION_USAGE` line 1 is the §5 text.
- Verification: unit `tests/playtest/shards.test.ts::--games parsing and the game shard plan`

### SPEC-07: Existing runs are unchanged and 10,000-hand playtests stay clean
- Verifies: DoD#6
- Behaviour: `npm run -s playtest -- --hands 10000 --seed 42 --size 6 | shasum -a 256` still equals
  `33af65b0576f8e33c343f2dd7898cb7f0725042e985724d5d682797a6629b680` (measured at `89c93572`).
  `npm run -s playtest -- --hands 10000 --seed 42 --size 6 --game sng --lineup mixed` reports
  `Invariant violations: 0` and `0 structure problems`. The locked `--lineups`, default and `--strength` million tests
  pass unchanged.
- Verification: command `npm run -s playtest -- --hands 10000 --seed 42 --size 6 | shasum -a 256 && npm run -s playtest -- --hands 10000 --seed 42 --size 6 --game sng --lineup mixed | tail -2`

### SPEC-08: Full 1,000,000-hand `--games` run (judge, local)
- Verifies: AC#1, AC#2
- Behaviour: `npm run playtest:million -- --games` exits 0; combined report shows `Shards passed: 54 of 54`,
  `Hands played: 1000000`, `Hands by game type: cash 500000, sit-and-go 500000`, every cell 18519 or 18518,
  `Sit-and-gos: … 0 structure problems` with finished in the thousands, `Invariant violations: 0`, `Result: PASS`.
  Estimated ~3–5 minutes on a 14-core machine. Never run on push.
- Verification: manual `npm run playtest:million -- --games | tail -14`

### SPEC-09: Quality gates
- Verifies: DoD#2, DoD#3, DoD#4, DoD#5, DoD#10, DoD#11
- Behaviour: `npm run lint`, `npm run typecheck` and `npm test` pass with zero errors; the golden-spot suite and
  coverage thresholds hold; `src/playtest/*` imports no UI or browser-only module; CI is green on the branch through the
  normal push workflow (the million workflows are never dispatched); the story doc is published by the docs stage.
- Verification: command `npm run lint && npm run typecheck && npm test`

### SPEC-10: Not-applicable DoD items
- Verifies: DoD#7, DoD#8, DoD#9, DoD#12
- Behaviour: No screen, dialog, network request or strategy content is added: DoD#7, #9 and #12 do not apply; no new
  `fetch`/`XMLHttpRequest`/`WebSocket` in `src/playtest`.
- Verification: manual `grep -rn "fetch(\|XMLHttpRequest\|WebSocket" src/playtest` finds nothing

## 7. Edge cases
- Run ends mid-sit-and-go: counted as started, not finished, no problem (SPEC-02).
- Violation or abandoned hand: the runner restarts the table; the check starts a new sit-and-go (SPEC-02, SPEC-05).
- Level past 10 (hand ≥ 91): `sitAndGoLevel` caps at 10; rule 4 uses it (SPEC-02 uses hand 11; cap covered by
  `sitAndGoLevel` tests from TASK-5.4).
- Size 2 sit-and-go: finish after one bust (SPEC-02, SPEC-03 use size 2).
- Minimum hands 54 / odd totals (SPEC-06). Shard crash/kill/garbled report: existing `checkReport` paths, plus the
  missing `Sit-and-gos:` line (SPEC-03).
- Concurrency: shards are independent processes; results stay in shard order (existing `runShards`).

## 8. Security considerations
No new trust boundary: inputs are CLI flags parsed by `parseMillionArgs` (strict whole-number and flag checks) and
child stdout parsed with anchored regexes. No secrets, no network, no new dependencies. Workflow keeps
`permissions: contents: read` and pinned actions. Randomness is the existing seeded deal (reproducibility, not
fairness).

## 9. Non-functional
Measured runtime and minutes (2026-11-30):
- `million-lineups.yml` (1,000,000 cash line-up hands), run 45298637739 on 2026-11-24: playtest step 13 m 24 s
  (804 s), job 13 m 41 s of a 30-minute timeout. `million.yml` (default 1,000,000 cash), run 44916974826: step 66 s,
  job 1 m 18 s. Both `workflow_dispatch` only — no schedule, so minutes are spent only when someone dispatches. The
  repository is public (standard hosted-runner minutes are not billed for public repositories).
- Local cost per hand (2,000 hands for each game × preset × size, 6 in parallel, 0 violations everywhere): cash line-up
  sum 156.3 s, sit-and-go line-up sum 106.2 s → a sit-and-go hand costs ~0.68 of a cash line-up hand. Slowest cell:
  cash Soft size 10 (18.4 s / 2,000 hands); sit-and-go Soft size 10 is ~2.8× faster than cash Soft size 10.
- Estimate for `--games` on CI: 804 s × (0.5 + 0.5 × 0.68) ≈ 675 s ≈ 11.3 min step, ~11.6 min job: about 2 minutes
  (~16%) less per dispatch than today and far from the 30-minute timeout. No plan or limit change.
- Every-push tests: the new acceptance file spawns one 540-hand `--games` run (54 short children) and runs two
  in-process 540-hand runs; target ≤ 30 s on CI. Unit tests use ≤ 300 hands each.

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run playtest:million -- --games`
- New tests:
  - `tests/playtest/million-games.acceptance.test.ts` → SPEC-01, SPEC-03, SPEC-05 (acceptance, locked after green).
  - `tests/playtest/sng-check.test.ts` → SPEC-02.
  - `tests/playtest/shards.test.ts` → SPEC-06; `tests/playtest/cli.test.ts` → SPEC-04.
  - `tests/ci/million-lineups-workflow.acceptance.test.ts` (locked edit approved by Q-1) → SPEC-01 workflow part.
- Judge end-to-end: run `npm run playtest:million -- --games --hands 540` and read the combined report; run the full
  `npm run playtest:million -- --games` (SPEC-08); re-run one sit-and-go shard header command on its own and compare its
  section; run SPEC-07's commands.

## 11. Open questions
- None. Q-1 answered (option a, auto-accepted) and folded into D-1.

## 12. Clarifications log
See `doit/TASK-5.10/qa.md`.
