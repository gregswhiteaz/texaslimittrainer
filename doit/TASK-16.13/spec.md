# Spec: TASK-16.13 — Bot decisions and playtests stay fast with bluff rules

Status: READY (locked by autopilot 2026-12-15; no user approval)
Task: TASK-16.13 · Parent/epic: TASK-16 · Requirements: REQ-117 (.1, .3, .4) · Dream: bot-bluffing

## 1. Summary
This story adds two opt-in slow timing checks. Neither changes `src/`.
(1) A Node bot-speed check times real bot decisions for every style. It covers the existing REQ-055.3 mix (200
decision points from preflop to river at 2, 6 and 10 seats) plus flop and river spots with exactly 2 live opponents.
For TAG and the Maniac, it uses only spots where the bluff rules compute the fold chance. Each style's p95 must be
at most `BOT_DECISION_LIMIT_MS` (100 ms).
(2) A runtime comparison checks out tag `v1.1.0` into a temporary git worktree. It runs the 100,000-hand Mixed
6-max seed-42 playtest there and on the current build, one after the other, and prints both runtimes and their
ratio. It fails above 1.20 and always removes the worktree.
Both checks run only under `npm run test:slow`. Spec-time measurements: decisions are about 1 ms at p95, about 100×
below the limit. The runtime ratio is 1.079, about 12 points below 1.20.

## 2. Scope
- In scope:
  - `tests/support/bluff-speed.ts` (new): a Node sampler for bot decision points (the general REQ-055.3 mix and the
    2-opponent flop/river bluff spots), wall-clock timing through `handleAdviceRequest`, and report and judge
    helpers.
  - `tests/bots/bluff-speed.acceptance.test.ts` (new, slow-gated): AC#1, plus the AC#3 script checks.
  - `tests/support/playtest-runtime.ts` (new): `withWorktree`, `timePlaytest`, and pure ratio, report and limit
    helpers.
  - `tests/support/playtest-cpu-report.ts` (new): a preload module (`--import`) that prints the child's CPU time on
    exit.
  - `tests/playtest/runtime-vs-v110.acceptance.test.ts` (new, slow-gated): AC#2, plus the worktree cleanup check.
  - Unit tests for the pure helpers: `tests/support/bluff-speed.test.ts` and `tests/support/playtest-runtime.test.ts`.
  - `package.json` `test:slow`: list the bot-speed file, and append a second vitest run for the comparison (D-2).
  - `README.md` Performance section: the "Bot decisions" and "Playtest" bullets.
- Not doing:
  - Any change to `src/` (bots, bluff rules, ranges, advice, playtest CLI), style JSON, or the REQ-111 bands.
  - Any change to e2e (`e2e/bot-speed.spec.ts` and its harness stay as they are), to CI workflows, or to
    `tools/ci/sweep-weights.json`.
  - REQ-117.2 (hint speed): not in this story's ACs.
  - `npm ci` / `npm install` in the worktree. The playtest needs no packages (D-3).
  - Retrying or loosening the ratio check. There is no automatic re-run on a failing ratio.
- Scope budget: files=9, lines=600   (support code ≈ 250; acceptance tests ≈ 180; unit tests ≈ 130; package.json 1;
  README ≈ 20)

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | Decision times are wall-clock (`performance.now()`) around `handleAdviceRequest`, run in Node (vitest). | yes | Same measure as the original REQ-055.3 check (`e2e/support/bot-speed-harness.ts:70-72`). At spec time, CPU-time p95 for TAG fold-chance spots showed V8 background-thread spikes (2.53 ms CPU vs 1.10 ms wall). The margin is about 100×. | CPU time (`cpuNowMs`); Chromium via Playwright (excluded: no e2e) |
| A-2 | The runtime ratio is judged on child-process CPU time (user + system), reported by a preload module. Wall time is printed too. | yes | README convention: "Local limits … are measured in process CPU time, so a busy machine does not fail them but slower code still does" (`README.md:389-390`). At spec time the two measures matched (1.079 both). | Judge on wall time |
| A-3 | The comparison runs both builds back to back in one test: v1.1.0 first, then the current build. Each runs once, with no alternation or repeats. | yes | Repeating (ABBA) doubles about 6.5 min. Running alone after the main slow list (D-2) and judging on CPU time removes most noise. Measured ratio 1.079 leaves about 12 points of margin. | ABBA (about 13 min); run both concurrently (rejected: heavy runs at the same time) |
| A-4 | The ratio limit can be overridden with `PLAYTEST_RUNTIME_RATIO_LIMIT`, which must parse to a finite number > 0, like `decisionLimitMs`. The default is 1.20. A ratio of exactly 1.20 passes. | yes | Lets a reviewer see the failure path (for example `=1.0`). Mirrors `BOT_DECISION_LIMIT_MS` (`tests/support/bot-speed.ts:50-58`). | No override; unit test only |
| A-5 | Bluff spots come from one Mixed 6-max playtest: `lineUp: 'Mixed'`, seed 42, 20,000 hands, seat → style from `seatLineUp('Mixed', 6, 1)`. Each style gets 20 flop and 20 river spots, picked evenly. | yes | Mixed is where all four styles meet the 2-opponent spots. All-same-style tables gave TAG/Rock too few spots (all-TAG 1,000 hands: 4 flop fold-chance spots, 0 river). Measured counts are below. | 3-handed tables; more hands |

## 3. Current system
- Original REQ-055.3 check: `e2e/bot-speed.spec.ts` (Playwright, Chromium, `npm run e2e:slow`, `package.json:20`).
  - Pure helpers: `tests/support/bot-speed.ts` (`BOT_SPEED_STYLES`, `cellQuotas`, `p95`, `styleReport`,
    `slowStyles`, `decisionLimitMs`, `BOT_DECISION_LIMIT_MS = 100` at `:9`).
  - Sampler: `e2e/support/bot-speed-harness.ts:26-50`. It runs `runPlaytest` with all-`style` tables at 2/6/10
    seats, 200 hands each, seed 42, and buffers bot views via `onAction`. Seeds come from `botDecisionSeed`.
  - Timing: `:64-80` times `handleAdviceRequest({kind:'bot', view, style, seed})` with `performance.now()`.
  - The harness assigns `window.__tlhBotSpeed` at module level, so Node cannot import it. The Node sampler ports
    `decisionPoints` (about 25 lines) and leaves the e2e harness unchanged.
- That check has no 2-opponent bluff spots, and `npm run test:slow` does not run it. Node coverage of REQ-117.1 is
  therefore missing.
- Where the fold chance is computed (`src/bots/bluff.ts`):
  - `riverBluffTrace` `:149-182` and `continuationBetTrace` `:195-227` call `foldChance(view)` (`:74-80`, range
    work for every live opponent). They do so only after the street, value-check, hand-class and live-opponent
    gates and after `drawDeviation` passes (`:163-171`, `:210-214`).
  - The resulting trace carries `foldChance` whenever the rule fires (`:176-181`, `:221-226`). For the Maniac the
    rule fires whenever the fold chance was computed (`needsFoldChance` false, `:51-56`).
  - `semiBluffTrace` never computes it (`:236-272`).
  - So "the trace from `decideStyleTraced` carries `foldChance`" (`src/bots/decide.ts:17-28`) proves the fold
    chance was computed. It is a sufficient test, not a necessary one (TAG computes it and then declines in more
    spots).
- Rock and Calling station never compute the fold chance. Their `river-bluff` and `continuation-bet` probabilities
  are 0 (`src/bots/styles/rock.json:14-21`, `calling-station.json:32-42`), and `drawDeviation(0, …)` is always
  false (`src/bots/style.ts:531-533`). The Calling station never calls `bluffTrace` at all
  (`src/bots/decide.ts:26-27`). Resolved by D-5 (Q-1, auto-accepted (recommended), not a user decision).
- "Live opponents" means `players` other than the bot that have not folded (`src/bots/bluff.ts:162`).
- Playtest CLI: same flags at v1.1.0 and HEAD (`git show v1.1.0:src/playtest/cli.ts` lines 67-79 vs
  `src/playtest/cli.ts:73-90`). `--lineup mixed` exists in both.
  - Entry: `node --import ./tools/playtest/resolve-ts.js tools/playtest/main.ts` (`package.json` `playtest`).
    Node type stripping only; `src/` imports no npm packages on the playtest path. v1.1.0 ran at spec time from a
    bare worktree with no `node_modules`.
  - `package.json`/lockfile dependencies are identical between v1.1.0 and HEAD (`git diff v1.1.0 HEAD --
    package.json`: only `test:slow`).
- Tag `v1.1.0` exists (`4254c346`, 2026-12-12). No existing worktree helper in tests.
- Slow-test conventions:
  - Gate with `describe.runIf(process.env.TLH_SLOW_TESTS === '1')` (`tests/playtest/throughput.acceptance.test.ts:7`).
  - Spawn nested runs with `sandboxEnv()` and `REPO_ROOT` (`tests/support/sandbox.ts:17, 61-67`).
  - Several existing tests check that `test:slow` starts with `TLH_SLOW_TESTS=1 ` and contains a file
    (`split(' ')`), e.g. `tests/playtest/rock-bluff-profile.acceptance.test.ts:237-238`. Appending
    `&& TLH_SLOW_TESTS=1 vitest run <file>` keeps them true.
- CI: no workflow sets `TLH_SLOW_TESTS` or runs `test:slow` (`.github/workflows/*.yml`).
  - CI runs `test:sweeps`, which includes `*.acceptance.test.*`. The new acceptance files therefore run there with
    their slow `describe` skipped.
  - New files missing from `tools/ci/sweep-weights.json` get the default weight (`tools/ci/sweep-shards.ts:5`). No
    weight change.
- **Spec-time measurements** (HEAD `19893a1c`, Apple-silicon Mac, Node 22.18.0, 14 cores, one run at a time):
  - 100,000-hand Mixed 6-max seed 42, `node --import ./tools/playtest/resolve-ts.js tools/playtest/main.ts --hands
    100000 --size 6 --lineup mixed --seed 42`:

    | Build | Real | User + sys |
    |---|---|---|
    | v1.1.0 (worktree, no node_modules) | 181.8 s | 184.8 s |
    | HEAD | 196.1 s | 199.4 s |

    Both printed `Hands played: 100000` and `Invariant violations: 0` and exited 0. Ratio: wall 1.079, CPU 1.079.
    Margin to 1.20 is about 12 points, so no ask item is needed for the ratio.
  - Mixed 6-max seed 42, 20,000 hands, flop/river spots with exactly 2 live opponents:
    - Collection: about 38 s. Classifying and timing every spot: about 11 s.
    - Spots per style/street (fold chance computed in brackets): TAG flop 2,172 (91), TAG river 1,310 (32);
      Maniac flop 1,205 (704), river 942 (279); Rock flop 348, river 271; Calling station flop 2,890, river 1,532.
    - Wall p95 per group: 0.51–1.02 ms. Worst single decision: 1.72 ms. Every group is about 100× under 100 ms.
  - Scratch worktree removed after measuring (`git worktree list` shows only the main checkout). No background
    processes left.
- Existing code to reuse:
  - `tests/support/bot-speed.ts` → `BOT_SPEED_STYLES`, `BOT_SPEED_SIZES`, `cellQuotas`, `p95`, `styleReport`,
    `slowStyles`, `decisionLimitMs`, `BOT_DECISION_LIMIT_MS` (unchanged).
  - `e2e/support/bot-speed-harness.ts:26-80` → the sampling and timing algorithm, ported (not imported).
  - `src/playtest/runner.ts:411` `runPlaytest` with the `onAction` seam (`:139, 300`); `src/engine/bot-random.ts`
    `botDecisionSeed`, `botRandom`; `src/bots/decide.ts` `decideStyleTraced`; `src/bots/lineup.ts:60`
    `seatLineUp`; `src/table/advice-service.ts:56` `handleAdviceRequest`.
  - `tests/support/sandbox.ts` → `REPO_ROOT`, `sandboxEnv`.
  - `tests/playtest/throughput.acceptance.test.ts` → the spawn, exit, `Hands played` and `Invariant violations`
    assertion pattern.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | REQ-117.1 is checked in Node by a new vitest file in the `test:slow` list. The Playwright REQ-055.3 check stays as is. | Extend `e2e/bot-speed.spec.ts` (e2e, and not in `test:slow`) | AC#3 asks for `npm run test:slow`; lean-CI rule: no e2e work | no | n/a |
| D-2 | `test:slow` becomes `TLH_SLOW_TESTS=1 vitest run <existing list> tests/bots/bluff-speed.acceptance.test.ts && TLH_SLOW_TESTS=1 vitest run tests/playtest/runtime-vs-v110.acceptance.test.ts`. The comparison runs alone, after the parallel slow list. | (a) put it in the same parallel list (the two 100k runs would share cores with about 13 other workers: P/E-core and thermal noise skews the ratio); (b) a separate npm script outside `test:slow` (AC#3 says "under npm run test:slow") | A quiet machine for the ratio, using stock vitest only. Downside: if the main list fails, the comparison does not run (`&&`). It can still be run on its own with `TLH_SLOW_TESTS=1 npx vitest run tests/playtest/runtime-vs-v110.acceptance.test.ts`. | yes | assumption (autopilot may accept), not a user decision |
| D-3 | The baseline worktree gets no install: `git worktree add --detach <mkdtemp> v1.1.0` and run Node directly in it. | `npm ci` in the worktree (minutes, disk, registry); symlink `node_modules` | The playtest uses only Node built-ins and type stripping. Measured: v1.1.0 ran from a bare worktree. No network at all. | no | n/a |
| D-4 | Children run as `process.execPath --import <REPO>/tests/support/playtest-cpu-report.ts --import ./tools/playtest/resolve-ts.js tools/playtest/main.ts <args>` with `cwd` set to the worktree or `REPO_ROOT`. No `npm run` wrapper. | `npm run playtest` (adds an npm process; CPU not attributable) | Same Node binary for both builds; CPU time is exactly the playtest process | no | n/a |
| D-5 | Q-1 option (a): TAG and Maniac are timed only on 2-opponent flop/river spots where the fold chance is proven computed (trace carries `foldChance`). Rock and Calling station are timed on the same 2-opponent flop/river spots without that requirement, because they never compute a fold chance (`rock.json:14-21`, `calling-station.json:32-42`, `decide.ts:26-27`); the story doc states this reason. Reading of AC#1: every style is timed at p95 ≤ 100 ms; fold-chance spots are used wherever a style can compute one. No requirement or AC text changes. | (b) force the fold-chance path for Rock/Calling station with a test-only style override (times a bot that does not exist); (c) time bluff spots only for TAG and Maniac | Times only real bots, and covers every style | yes | Q-1: auto-accepted (recommended), not a user decision |

## 5. Design

### Files to create / modify
- `tests/support/bluff-speed.ts` — new: Node sampler, bluff-spot predicate, even spacing, timing, bluff-spot report
  and judge.
- `tests/support/bluff-speed.test.ts` — new unit tests for the pure helpers (SPEC-03).
- `tests/bots/bluff-speed.acceptance.test.ts` — new: SPEC-01, SPEC-02 (slow-gated), SPEC-07 (fast).
- `tests/support/playtest-runtime.ts` — new: constants, `runtimeRatioLimit`, `runtimeRatio`, `runtimeReport`,
  `runtimeFailure`, `parseCpuMs`, `withWorktree`, `timePlaytest`.
- `tests/support/playtest-cpu-report.ts` — new: preload that writes the CPU line on exit.
- `tests/support/playtest-runtime.test.ts` — new unit tests (SPEC-05).
- `tests/playtest/runtime-vs-v110.acceptance.test.ts` — new: SPEC-04, SPEC-06 (slow-gated), SPEC-07 (fast).
- `package.json` — `test:slow` per D-2.
- `README.md` — Performance section: the "Bot decisions" bullet (Node slow check with bluff spots, `npm run
  test:slow`) and the "Playtest" bullet (v1.1.0 ratio check, measured figures, the stale "4.8 s" figure replaced).

### Components, interfaces and data
```ts
// tests/support/bluff-speed.ts
export const BLUFF_SPOT_HANDS = 20_000;          // Mixed 6-max, seed 42
export const BLUFF_SPOT_QUOTA = 20;              // per style per street
export const BLUFF_SPOT_STREETS = ['flop', 'river'] as const;
/** Styles whose bluff spots must have the fold chance computed (Q-1). */
export const FOLD_CHANCE_STYLES: readonly StyleName[] = ['TAG', 'Maniac'];
export interface DecisionPoint { view: PlayerView; seed: number }
/** street is flop or river and exactly 2 players other than view.seat have not folded. */
export function isBluffSpot(view: PlayerView): boolean;
/** points[floor(k * n / quota)] for k = 0..quota-1; RangeError "<label>: only <n> decision points, need <quota>". */
export function evenlySpaced<T>(points: readonly T[], quota: number, label: string): T[];
/** True iff decideStyleTraced(view, style, botRandom(seed)).bluff carries foldChance. */
export function foldChanceComputed(point: DecisionPoint, style: StyleName): boolean;
/** The REQ-055.3 mix: per style, cellQuotas() samples from all-style tables at 2/6/10 seats, 200 hands, seed 42. */
export function generalSamples(style: StyleName): DecisionPoint[];   // 200
/** Per style: BLUFF_SPOT_QUOTA flop + BLUFF_SPOT_QUOTA river bluff spots from one Mixed run; for
 *  FOLD_CHANCE_STYLES only spots with foldChanceComputed. */
export function bluffSpotSamples(): Map<StyleName, DecisionPoint[]>; // 40 each
/** Wall ms per point, timed around handleAdviceRequest({id, kind:'bot', view, style, seed}); throws on ok:false. */
export function timeDecisions(style: StyleName, points: readonly DecisionPoint[]): number[];
/** "<style> bluff spots: p95 <x.xx> ms over <n> decisions (limit <limit> ms)" */
export function bluffSpotReport(style: StyleName, timesMs: readonly number[], limitMs: number): string;
/** "<style> bluff spots: p95 <x.xx> ms > <limit> ms" per failing style; [] when all within. */
export function slowBluffSpots(results: readonly { style: StyleName; timesMs: readonly number[] }[], limitMs: number): string[];
```
```ts
// tests/support/playtest-runtime.ts
export const BASELINE_TAG = 'v1.1.0';
export const RUNTIME_RATIO_LIMIT = 1.2;
export const RUNTIME_PLAYTEST_ARGS = ['--hands', '100000', '--seed', '42', '--size', '6', '--lineup', 'mixed'];
export const PLAYTEST_TIMEOUT_MS = 900_000;      // per child
export const CPU_LINE_PREFIX = 'TLH playtest CPU ms: ';
export interface PlaytestTiming { cpuMs: number; wallMs: number; stdout: string; status: number | null }
/** env.PLAYTEST_RUNTIME_RATIO_LIMIT or RUNTIME_RATIO_LIMIT; RangeError unless finite > 0. */
export function runtimeRatioLimit(env?: Record<string, string | undefined>): number;
/** currentCpuMs / baselineCpuMs; RangeError unless both finite > 0. */
export function runtimeRatio(baselineCpuMs: number, currentCpuMs: number): number;
export function runtimeReport(baseline: PlaytestTiming, current: PlaytestTiming, limit: number): string[];
/** null when ratio <= limit, else "Runtime ratio <r.rrr> > <limit.toFixed(2)> (current / v1.1.0, CPU)". */
export function runtimeFailure(ratio: number, limit: number): string | null;
/** The number after the last CPU_LINE_PREFIX line in stderr; RangeError when absent or non-finite. */
export function parseCpuMs(stderr: string): number;
/** git worktree prune; mkdtemp(tmpdir()/tlh-baseline-); git worktree add --detach <dir> <ref>; fn(dir); finally
 *  git worktree remove --force <dir>, rmSync(dir, recursive, force), git worktree prune. Rethrows fn's error;
 *  throws "git worktree add <ref> failed: <stderr>" when add fails (dir still removed). */
export function withWorktree<T>(ref: string, fn: (dir: string) => T): T;
/** spawnSync(process.execPath, [--import CPU report, --import ./tools/playtest/resolve-ts.js,
 *  tools/playtest/main.ts, ...RUNTIME_PLAYTEST_ARGS], {cwd, env: sandboxEnv(), timeout: PLAYTEST_TIMEOUT_MS,
 *  maxBuffer: 64 MiB}); wallMs = performance.now() around it; cpuMs = parseCpuMs(stderr). */
export function timePlaytest(cwd: string): PlaytestTiming;
```
`tests/support/playtest-cpu-report.ts`: `process.on('exit', …)` that calls
`fs.writeSync(2, CPU_LINE_PREFIX + (user + system) / 1000 + '\n')` from `process.cpuUsage()`. It must use
`writeSync`, because `process.stderr` to a pipe is asynchronous on macOS and could be lost at exit. It imports
nothing from `src/` and has no type annotations.

### Rules and algorithms
- AC#1, per style in `BOT_SPEED_STYLES` order:
  - `general = generalSamples(style)`: 200 samples.
  - `spots = bluffSpotSamples().get(style)`: 40 samples.
  - Time each set with `timeDecisions`. `limit = decisionLimitMs(process.env)`.
  - Print `styleReport(style, [...generalMs, ...spotMs], limit)` (over 240 decisions) and
    `bluffSpotReport(style, spotMs, limit)`.
  - Fail on `[...slowStyles(all, limit), ...slowBluffSpots(spots, limit)]`, which must be `[]`.
  - Example line: `TAG bluff spots: p95 1.02 ms over 40 decisions (limit 100 ms)`.
- Bluff-spot collection: one `runPlaytest({hands: BLUFF_SPOT_HANDS, seed: 42, size: 6, lineUp: 'Mixed'})`.
  - `onAction` buffers views of bot seats (seat ≠ 1) that pass `isBluffSpot`. At hand end, each buffered view gets
    `botDecisionSeed(replayCode, view)`.
  - Bucket by `seatLineUp('Mixed', 6, 1)` style and street. For TAG and the Maniac keep only `foldChanceComputed`
    spots. Then `evenlySpaced(bucket, 20, '<style> <street>')`.
- Worked example (measured): TAG river has 1,310 spots, 32 with the fold chance computed. 20 are taken at indices
  floor(k·32/20).
- AC#2:
  - `limit = runtimeRatioLimit(process.env)`.
  - `baseline = withWorktree('v1.1.0', dir => timePlaytest(dir))`, then `current = timePlaytest(REPO_ROOT)`.
  - Both must have status 0 and stdout lines `Hands played: 100000` and `Invariant violations: 0`.
  - `console.log(runtimeReport(...).join('\n'))`, then `expect(runtimeFailure(ratio, limit)).toBeNull()`.
  - Example with the spec-time figures:
    ```
    Playtest runtime, 100,000-hand Mixed 6-max, seed 42:
    v1.1.0: 184.8 s CPU (181.8 s wall)
    current: 199.4 s CPU (196.1 s wall)
    Ratio current / v1.1.0 (CPU): 1.079 (limit 1.20)
    ```
  - Seconds use 1 decimal, the ratio 3 decimals, the limit 2. Ratio 1.2 passes; 1.2001 fails with
    `Runtime ratio 1.200 > 1.20 (current / v1.1.0, CPU)`.

### Error handling and configuration
- `BOT_DECISION_LIMIT_MS` (existing) and `PLAYTEST_RUNTIME_RATIO_LIMIT` (new): an invalid value throws a RangeError
  naming the variable and the value.
- Too few points: a RangeError names the style, street and count, so the test fails rather than passing
  vacuously.
- A child error, timeout or non-zero exit fails the test. The message includes the last 20 stderr lines. The
  worktree is still removed (`finally`).
- Missing tag: `git worktree add` fails with "git worktree add v1.1.0 failed: …" (for example a clone without
  tags).
- Timeouts:
  - AC#1 test: 600,000 ms. Measured: about 1 min of collection and timing.
  - Each child: 900,000 ms.
  - AC#2 test: 2,000,000 ms. Two runs are about 385 s idle, about 13 min under heavy load.
  - Cleanup test: 120,000 ms.

## 6. Behaviour specification

### SPEC-01: Every style's p95 is within 100 ms, including fold-chance bluff spots, and is printed
- Verifies: AC#1, DoD#1
- Behaviour: Given `TLH_SLOW_TESTS=1` and the default limit, When the bot-speed check runs, Then for each of TAG,
  Calling station, Maniac and Rock it times 200 general samples and 40 bluff-spot samples (20 flop, 20 river, each
  with exactly 2 live opponents). It prints `<style>: p95 <x.xx> ms over 240 decisions (limit 100 ms)` and
  `<style> bluff spots: p95 <x.xx> ms over 40 decisions (limit 100 ms)`, and passes because every p95 is ≤ 100 ms
  (measured about 1 ms).
- Verification: acceptance `tests/bots/bluff-speed.acceptance.test.ts::AC#1 each style decides within the limit at p95 including 2-opponent flop and river bluff spots`

### SPEC-02: The TAG and Maniac bluff spots really compute the fold chance
- Verifies: AC#1
- Behaviour: Given the Mixed 6-max seed-42 20,000-hand collection, When bluff spots are selected, Then each of TAG
  and Maniac has at least 20 flop and 20 river spots where `foldChanceComputed` is true (measured TAG 91/32, Maniac
  704/279). Every selected TAG/Maniac spot has `foldChanceComputed` true. Every selected spot of every style has
  `isBluffSpot` true and the expected street.
- Verification: acceptance `tests/bots/bluff-speed.acceptance.test.ts::AC#1 TAG and Maniac bluff spots compute the fold chance`

### SPEC-03: Bot-speed helpers (predicate, spacing, report, limit failure)
- Verifies: AC#1
- Behaviour: Given the pure bot-speed helpers, When they are called with fixed inputs, Then:
  - `isBluffSpot` is true for flop/river views with exactly 2 non-folded opponents (an all-in opponent counts as
    live). It is false for preflop/turn, 1 or 3 live opponents.
  - `evenlySpaced([0..31], 20, 'x')` returns indices floor(k·32/20).
  - `evenlySpaced` of 5 points with quota 20 throws `RangeError` "x: only 5 decision points, need 20".
  - `bluffSpotReport('Rock', Array(40).fill(0.5), 100)` returns `Rock bluff spots: p95 0.50 ms over 40 decisions
    (limit 100 ms)`.
  - `slowBluffSpots` returns `['Maniac bluff spots: p95 150.00 ms > 100 ms']` for a 150 ms p95 Maniac set and `[]`
    when every set is within the limit. A p95 exactly at the limit passes.
- Verification: unit `tests/support/bluff-speed.test.ts::bluff-speed helpers`

### SPEC-04: v1.1.0 and the current build are timed in the same slow run; the ratio is printed and judged
- Verifies: AC#2, DoD#1
- Behaviour: Given tag `v1.1.0` and `TLH_SLOW_TESTS=1`, When the comparison runs, Then it checks out v1.1.0 into a
  temporary worktree and runs `--hands 100000 --seed 42 --size 6 --lineup mixed` there, then on the current build.
  Both exit 0 and print `Hands played: 100000` and `Invariant violations: 0`. It prints the four report lines
  (§5) and passes when the CPU ratio is ≤ 1.20 (measured 1.079). Afterwards `git worktree list --porcelain` has no
  entry for the temporary directory, and the directory no longer exists.
- Verification: acceptance `tests/playtest/runtime-vs-v110.acceptance.test.ts::AC#2 the 100,000-hand Mixed 6-max playtest takes at most 20% longer than v1.1.0`

### SPEC-05: Ratio helpers fail above the limit and parse their inputs strictly
- Verifies: AC#2
- Behaviour: Given the pure runtime helpers, When they are called with fixed inputs, Then:
  - `runtimeRatio(184_800, 199_400)` ≈ 1.079.
  - `runtimeFailure(1.2, 1.2)` is null. `runtimeFailure(1.25, 1.2)` returns `Runtime ratio 1.250 > 1.20 (current
    / v1.1.0, CPU)`.
  - `runtimeRatio(0, 1)` and `runtimeRatio(1, NaN)` throw RangeError.
  - `runtimeReport` returns exactly the 4 lines of the §5 example for the spec-time figures.
  - `runtimeRatioLimit({})` is 1.2 and `runtimeRatioLimit({PLAYTEST_RUNTIME_RATIO_LIMIT: '1.5'})` is 1.5. `'0'`,
    `''`, `'abc'` and `'-1'` throw RangeError.
  - `parseCpuMs('noise\nTLH playtest CPU ms: 1234.5\n')` is 1234.5. A missing line throws RangeError.
- Verification: unit `tests/support/playtest-runtime.test.ts::runtime ratio helpers`

### SPEC-06: The temporary worktree is removed even when the run fails
- Verifies: AC#2
- Behaviour: Given `TLH_SLOW_TESTS=1`, When `withWorktree('HEAD', fn)` runs with an `fn` that checks
  `<dir>/package.json` exists and then throws `Error('boom')`, Then the error `boom` propagates, the directory no
  longer exists, and `git worktree list --porcelain` has no entry for it. `withWorktree('no-such-tag-xyz', fn)`
  throws an error that starts with `git worktree add no-such-tag-xyz failed` and does not call `fn`.
- Verification: integration `tests/playtest/runtime-vs-v110.acceptance.test.ts::the baseline worktree is removed when the run fails`

### SPEC-07: Timing checks run only under npm run test:slow, never in npm test or CI
- Verifies: AC#3, DoD#4, DoD#8
- Behaviour: Given `package.json` and `.github/workflows/*.yml`:
  - `test:slow` starts with `TLH_SLOW_TESTS=1 ` and its words contain `tests/bots/bluff-speed.acceptance.test.ts`.
  - The comparison file appears in `test:slow` only after the `&& TLH_SLOW_TESTS=1 vitest run` part.
  - `test` is exactly `vitest run --coverage`. No other script except `test:slow`/`e2e:slow` contains
    `TLH_SLOW_TESTS`, and no workflow file contains `TLH_SLOW_TESTS` or `test:slow`.
  - Without `TLH_SLOW_TESTS=1`, both timing describes are skipped. This is checked by an ungated test that asserts
    the gate constant equals `process.env.TLH_SLOW_TESTS === '1'`, and by `npm test` output listing them as
    skipped.
- Verification: acceptance `tests/bots/bluff-speed.acceptance.test.ts::AC#3 timing checks are opt-in and listed in test:slow`; acceptance `tests/playtest/runtime-vs-v110.acceptance.test.ts::AC#3 the runtime comparison runs only under test:slow`

### SPEC-08: Quality gates hold with no product change
- Verifies: DoD#2, DoD#3, DoD#5, DoD#6, DoD#7, DoD#9
- Behaviour: Given the finished build, When the quality gates run, Then:
  - `npm run lint`, `npm run typecheck` and `npm test` pass, including the golden-spot suite.
  - Coverage thresholds are unchanged. No `src/` file changes, so bot behaviour is unchanged and the DoD#5
    `--check-styles` record is N/A (stated in the story doc). There is no review text (DoD#6 N/A).
  - No network requests: the worktree uses only local git objects, and no npm install. No stored-data change.
  - The story doc records the measured figures (§3) and the test:slow runtime change.
- Verification: command `npm run lint && npm run typecheck && npm test && git diff --name-only 19893a1c -- src | wc -l` (the last must print 0)

## 7. Edge cases
- Too few decision points (bot behaviour changes later): RangeError names the style and street (SPEC-03).
- Tag missing (clone without tags): a clear git error, worktree directory removed (SPEC-06). CI never runs it.
- Child crash, timeout or non-zero exit: the test fails with stderr, and the worktree is removed (`finally`,
  SPEC-06).
- Interrupted run (Ctrl-C/SIGKILL): `finally` may not run. The next `withWorktree` starts with `git worktree
  prune`, which drops stale entries. A leftover `tlh-baseline-*` directory in the OS temp folder is possible
  (documented in README).
- Ratio exactly at the limit: passes (SPEC-05). Invalid env limits: RangeError (SPEC-05).
- Loaded machine: the comparison runs alone after the parallel list (D-2) and is judged on CPU time (A-2).
  Decisions have about 100× margin.
- Concurrency: only one comparison runs per `test:slow`. Each worktree gets its own unique `mkdtemp` directory.

## 8. Security considerations
- Trust boundaries: none new. Inputs are the repo's own tag, the env limits (validated) and child output (parsed
  strictly).
- Shell injection: none. `spawnSync` gets an argument array (no shell). The ref and paths are constants or
  `mkdtemp`.
- No secrets, no network, no new dependencies, no randomness concerns (fixed seeds).
- `git worktree remove --force` touches only the directory this run created.

## 9. Non-functional
- REQ-117.1: p95 ≤ 100 ms per style (measured ≈ 1 ms).
- REQ-117.3: CPU ratio ≤ 1.20 (measured 1.079).
- test:slow runtime:
  - AC#1 file: about 1–1.5 min, inside the parallel list. It adds load but little wall time.
  - Comparison: runs alone afterwards, about 6.5 min idle (184.8 s + 199.4 s CPU plus worktree setup), up to about
    13 min loaded.
  - So `npm run test:slow` grows by about 6.5–7 min wall when idle. The new total is the current parallel slow
    list (the five 100,000-hand tests at about 190–300 s each idle set its floor) plus about 6.5 min.
- `npm test` / CI: the new unit tests add under 2 s. The slow describes are skipped.

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run test:slow` (or alone: `TLH_SLOW_TESTS=1 npx vitest run tests/bots/bluff-speed.acceptance.test.ts` and `TLH_SLOW_TESTS=1 npx vitest run tests/playtest/runtime-vs-v110.acceptance.test.ts`)
- New tests:
  - `tests/bots/bluff-speed.acceptance.test.ts` → SPEC-01, SPEC-02, SPEC-07.
  - `tests/support/bluff-speed.test.ts` → SPEC-03.
  - `tests/playtest/runtime-vs-v110.acceptance.test.ts` → SPEC-04, SPEC-06, SPEC-07.
  - `tests/support/playtest-runtime.test.ts` → SPEC-05.
- Judge end-to-end (one at a time, nothing else heavy running):
  1. `TLH_SLOW_TESTS=1 npx vitest run tests/bots/bluff-speed.acceptance.test.ts`: 8 p95 lines, pass (about
     1.5 min).
  2. `BOT_DECISION_LIMIT_MS=0.01 TLH_SLOW_TESTS=1 npx vitest run tests/bots/bluff-speed.acceptance.test.ts`: fails,
     naming every style.
  3. `TLH_SLOW_TESTS=1 npx vitest run tests/playtest/runtime-vs-v110.acceptance.test.ts`: 4 report lines, ratio
     about 1.08, pass (about 7 min). Then `git worktree list` shows only the main checkout.
  4. Optional: `PLAYTEST_RUNTIME_RATIO_LIMIT=1.0` on the same command fails with `Runtime ratio … > 1.00`.
  5. `npm test`: both timing describes are reported as skipped.

## 11. Open questions
None. Q-1 was auto-accepted (recommended), not a user decision: option (a), recorded as D-5.

## 12. Clarifications log
See `doit/TASK-16.13/qa.md`.
