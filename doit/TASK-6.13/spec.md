# Spec: TASK-6.13 — Compute every bot decision within 100 ms

Status: READY
Task: TASK-6.13 · Parent/epic: TASK-6 · Requirements: REQ-055 (REQ-055.3) · Dream: limit-holdem-trainer

## 1. Summary
Adds an opt-in Playwright timing test that samples 200 bot decision points per style (TAG, Calling station,
Maniac, Rock) across preflop, flop, turn and river at table sizes 2, 6 and 10. It times each decision in
Chromium and fails, naming the style and its p95, when a style's 95th-percentile time is over 100 ms.
This is a **test-only story**. A scratch run on the reference Mac (§3, "Measured today") gives a p95 of at most
1.3 ms per style, about 75× under the limit, so no bot or advice code changes.

## 2. Scope
- In scope:
  - A pure helper module (`tests/support/bot-speed.ts`) with the limit, the nearest-rank p95, the per-style
    report line and the failure verdict.
  - A test-only browser harness (`e2e/support/bot-speed-harness.ts`) that samples the decision points with the
    headless playtest runner and times each one through the worker's own request handler.
  - One exported bundle builder added to `e2e/support/table-harness-bundle.ts`.
  - An opt-in Playwright spec (`e2e/bot-speed.spec.ts`), Chromium only, listed in `npm run e2e:slow`.
  - A unit test of the helper module that runs on every push. It proves the AC#2 failure path with injected
    times, because the real code is far too fast to fail.
  - A README entry under the existing performance list, and the measured p95 per style in the story notes.
- Not doing:
  - No change to `src/` (bots, advice, equity, engine, worker or UI). If the real run ever exceeds 100 ms, the
    optimisation is a new story.
  - No timing check in `npm test`, `npm run e2e` or CI. The Playwright test skips unless `TLH_SLOW_TESTS=1`
    (standing rule, 2026-11-21).
  - No WebKit timing (Chromium only, as in `e2e/rapid-pace.spec.ts:291`).
  - No timing of the worker message round trip (postMessage and structured clone). REQ-055.3 is about computing
    the decision. Responsiveness while the worker computes is REQ-055.6, which `e2e/responsive-table.spec.ts`
    already covers.
  - No change to `test:slow` (the Vitest slow list) or to the locked Node perf tests
    (`tests/advice/*.perf.test.ts`).
- Scope budget: files=7, lines=320

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | "Latest Chrome" means Playwright's bundled Chromium (1.65.1 ships Chromium 159.0.8154.6) on the reference Mac (Apple-silicon, the M4 Pro used for TASK-7.34/7.39). | yes | Every earlier "measured in Chrome" story did the same (`e2e/rapid-pace.spec.ts:17,291`; TASK-3.13 A-4). | Use `channel: 'chrome'` (installed Google Chrome). That needs a local install the project doesn't provision. |
| A-2 | The style's samples come from tables where every bot seat plays that style: `runPlaytest({ hands: 200, seed: 42, size, seatStyles: Array(size - 1).fill(style) })` at sizes 2, 6 and 10. Seat 1 is the user seat (TAG) and is never sampled. | yes | Every sample is then a real decision by that style, in the spot it actually reached. At size 2 this is the only way to seat a non-TAG bot (`src/bots/lineup.ts:52` Mixed gives TAG first). | Sample from the Mixed/Soft/Tough presets. That is more multiway for the Rock, but the bot equity budget (500 trials, `src/bots/tag.ts:29`) caps the work whatever the opponent count. |
| A-3 | 200 samples per style = 12 cells (size × street) in the order 2, 6, 10 × preflop, flop, turn, river. The first 8 cells take 17 points each and the last 4 take 16 (8×17 + 4×16 = 200). Within a cell the k-th of q picks is the point at index `floor(k × n / q)` in play order, from n ≥ q distinct points. Fewer than q points throws a RangeError naming the style, size, street and count. | yes | The spread is even and deterministic, with no randomness. Size 10 gets the smaller quota because it has the most points to choose from. | Random sampling with a seed. Proportional sampling, which would put most samples preflop, the cheapest street. |
| A-4 | Each decision is timed once with `performance.now()` around `handleAdviceRequest({ id, kind: 'bot', view, style, seed })` on the page's main thread. The seed is `botDecisionSeed(replayCode, view)`, the same seed the app sends (`src/table/advice-service.ts:68-72`). There is no warm-up, and each style gets a fresh page, so each style is measured from cold. | yes | It is the exact computation the app's worker runs for a bot request, with the same V8. The main thread and a worker JIT the same way, and cold is the conservative choice. In the scratch run, cold and warm p95 differed by ≤ 0.1 ms. | Time it inside a real worker, round trip included. That would add message cost, which this story excludes (see Not doing). |
| A-5 | p95 is nearest-rank: sort ascending, take index `ceil(0.95 × n) − 1`. That is the 190th of 200 values. | yes | A standard definition that needs no interpolation, and it is easy to check by hand. | Linear interpolation. Index `n − 2` as in `tests/advice/postflop.perf.test.ts:113`, which was written for 20 runs. |
| A-6 | The limit is 100 ms, overridable by `BOT_DECISION_LIMIT_MS` (a positive finite number, else the test throws before timing). With `BOT_DECISION_LIMIT_MS=0.01` the opt-in run fails on purpose, which shows AC#2 end to end. | yes | Same pattern as the `EQUITY_PERF_SCALE`/`ADVICE_PERF_SCALE` overrides (`tests/advice/equity.perf.test.ts:15`). | No override, so the failure path is only shown by the unit test. |
| A-7 | No CI branch (`speedLimitsEnforced`). The test is opt-in and never runs in CI, the same as the other e2e slow specs, none of which reads `CI`. | yes | Keeps the spec small. CI runs `npm run e2e` without `TLH_SLOW_TESTS` (`.github/workflows/ci.yml:80`). | Copy the Vitest perf tests' CI print-only mode. |

## 3. Current system
- Bot decisions: `decideStyle(view, style, random)` (`src/bots/decide.ts:10-15`) dispatches to TAG/Calling
  station/Maniac/Rock. The app's worker serves `{ kind: 'bot', view, style, seed }` through
  `handleAdviceRequest` (`src/table/advice-service.ts:56-72`), which validates the seed, builds
  `botRandom(seed)` and calls `decideStyle`.
- Bot equity is capped: `BOT_EQUITY_BUDGET = { exactLimit: 2_500, trials: 500 }` (`src/bots/tag.ts:29`), and
  bots use the action-range model (`src/bots/tag.ts:38`). Postflop multiway equity therefore costs little.
- Sampling: `runPlaytest(options, onHand, { onAction })` (`src/playtest/runner.ts:373-410`) accepts
  `seatStyles` (size − 1 styles; `src/playtest/runner.ts:95-96,381-383`). `onAction(step, view)` receives the
  exact view the deciding seat saw (`src/playtest/runner.ts:267-271`), and the hook must return a violation list
  (`checkStep` is the default). `onHand` receives `hand.record.replayCode` (`src/playtest/runner.ts:292,406`).
  `botDecisionSeed(code, view)` (`src/engine/bot-random.ts:29-33`) gives the seed the app uses.
- Precedent for REQ-055 timing:
  - The Node/Vitest perf tests for equity and postflop advice (TASK-7.1, 7.3, 7.18, 7.34, 7.39) time
    components in Node with a slack scale (`tests/advice/postflop.perf.test.ts:1-8`). They were Node because
    they target components, not "latest Chrome".
  - Browser timing is in Playwright, Chromium only, opt-in: `e2e/rapid-pace.spec.ts:15-17,290-291`,
    `e2e/statistics-speed.spec.ts:8-9`, listed in `package.json` `e2e:slow`.
  - Test-only bundles are built with Vite as one IIFE (`e2e/support/table-harness-bundle.ts:101-147`, one
    exported `build…Harness()` per harness entry) and injected with `page.addScriptTag`.
- Tests: `npm test` = `vitest run --coverage` over `src/**/*.test.*` and `tests/**/*.test.*`
  (`vite.config.ts:11`). Helper unit tests live beside their helper in `tests/support/` (e.g.
  `tests/support/speed.test.ts`). Playwright projects are chromium and webkit (`playwright.config.ts:12-15`).
  CI shards every e2e spec automatically (`tests/ci/ci-shards.acceptance.test.ts`), so the new spec is listed
  there and skips.
- Locked tests touched: none. No test asserts the `e2e:slow` script contents. Only
  `tests/playtest/tag-strength.acceptance.test.ts:69-72` reads `test:slow`, which this story doesn't change.
- Measured today (scratch run, 2026-11-30, Apple M4 Pro, Playwright Chromium 159.0.8154.6, 200 samples per
  style as in A-2/A-3, a fresh JIT, `performance.now()` around `handleAdviceRequest`):

  | Style | p95 cold | max cold | p95 warm |
  |---|---|---|---|
  | TAG | 0.50 ms | 0.8 ms | 0.50 ms |
  | Calling station | 1.30 ms | 2.0 ms | 1.30 ms |
  | Maniac | 0.80 ms | 1.7 ms | 0.70 ms |
  | Rock | 0.50 ms | 0.8 ms | 0.50 ms |

  A Node 22.18.0 run gave the same picture: p95 0.54 / 1.45 / 0.90 / 0.50 ms. The slowest cell is the 10-seat
  turn for the Calling station, with a p95 of 2.0 ms. The whole Chromium run took about 3 s.
- Existing code to reuse:
  - `src/playtest/runner.ts` `runPlaytest` (with `seatStyles`, `onAction`, `onHand`) → generates real decision
    points. Don't write a new hand driver.
  - `src/engine/bot-random.ts` `botDecisionSeed` → each sample's seed.
  - `src/table/advice-service.ts` `handleAdviceRequest` → the timed call (the worker's entry point).
  - `e2e/support/table-harness-bundle.ts` `buildIife` (private) → add `buildBotSpeedHarness()` next to
    `buildPaceHarness()`.
  - `e2e/rapid-pace.spec.ts:15-17` → the `SLOW`/`SLOW_REASON`/Chromium skip pattern and wording.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | Time the decisions in Chromium through Playwright (a Vite IIFE harness), not in Node/Vitest. | (b) A Vitest perf test in Node like `postflop.perf.test.ts`, which is cheaper but is not "latest Chrome". (c) A full app run timing worker replies, which mixes in message and UI cost. | The AC names latest Chrome. The harness pattern already exists. The run takes about 3 s plus the build. | no | n/a |
| D-2 | Test-only story: no optimisation. | Optimise equity anyway. | The measured p95 is ≤ 1.3 ms against 100 ms (§3). | no | n/a |
| D-3 | Sampling runs inside the page, and timing results come back as plain numbers. The p95, report and verdict are computed in the Playwright test from `tests/support/bot-speed.ts`. | Compute everything in the page. | The verdict and printing logic is then unit-testable in Node on every push, without a browser. | no | n/a |

## 5. Design

### Files to create / modify
- `tests/support/bot-speed.ts` — new. The constants, `p95`, `styleReport`, `slowStyles` and `decisionLimitMs`
  (pure; type-only import of `StyleName`).
- `tests/support/bot-speed.test.ts` — new. Unit tests of the helper (every push, milliseconds).
- `e2e/support/bot-speed-harness.ts` — new. The IIFE entry that sets `window.__tlhBotSpeed`.
- `e2e/support/table-harness-bundle.ts` — modify. Add the `BOT_SPEED_ENTRY` const and an exported
  `buildBotSpeedHarness()`.
- `e2e/bot-speed.spec.ts` — new. The opt-in Chromium timing test.
- `package.json` — modify. Append ` e2e/bot-speed.spec.ts` to the `e2e:slow` script.
- `README.md` — modify. Add a "Bot decisions" bullet to the performance list (next to "Rapid pace") with the
  command.

### Components, interfaces and data
`tests/support/bot-speed.ts`:
```ts
export const BOT_SPEED_STYLES: readonly StyleName[] = ['TAG', 'Calling station', 'Maniac', 'Rock'];
export const BOT_SPEED_SIZES: readonly number[] = [2, 6, 10];
export const BOT_SPEED_STREETS = ['preflop', 'flop', 'turn', 'river'] as const;
export const BOT_SPEED_SAMPLES = 200;
export const BOT_DECISION_LIMIT_MS = 100;
/** Cells in order size-major (2,6,10) × street; quota 17 for the first 8, 16 for the last 4 (sum 200). */
export function cellQuotas(): { size: number; street: Street; quota: number }[];
/** Nearest-rank p95: sorted ascending, index ceil(0.95 n) - 1. RangeError on an empty list or a non-finite time. */
export function p95(timesMs: readonly number[]): number;
/** "<style>: p95 <x.xx> ms over <n> decisions (limit <limit> ms)" */
export function styleReport(style: StyleName, timesMs: readonly number[], limitMs: number): string;
/** One line per style whose p95 > limitMs: "<style>: p95 <x.xx> ms > <limit> ms"; [] when every style is within. */
export function slowStyles(results: readonly { style: StyleName; timesMs: readonly number[] }[], limitMs: number): string[];
/** BOT_DECISION_LIMIT_MS, or env.BOT_DECISION_LIMIT_MS when set: must parse to a finite number > 0, else RangeError. */
export function decisionLimitMs(env?: Record<string, string | undefined>): number;
```
(`decisionLimitMs` takes a plain record so the module stays free of Node types. Callers pass `process.env`.)

`e2e/support/bot-speed-harness.ts` (bundled for the browser only) sets:
```ts
window.__tlhBotSpeed = (style: StyleName) => BotSpeedRun;
interface BotSpeedRun {
  style: StyleName;
  /** One entry per sample, in sample order. */
  samples: { size: number; street: Street; ms: number }[];
  /** Distinct decision points available per cell, keyed "<size>/<street>". */
  available: Record<string, number>;
}
```
- For each size in `BOT_SPEED_SIZES`: `runPlaytest({ hands: 200, seed: 42, size, seatStyles })` with `onAction`.
  The hook buffers `view` when `step.action.seat !== 1` and returns `[]`. The playtest's invariants are covered
  elsewhere, and returning `[]` keeps them out of the measurement. `onHand` then assigns each buffered view
  `seed = botDecisionSeed(hand.record.replayCode, view)` and files it into its `<size>/<view.street>` cell.
- It picks the samples per `cellQuotas()` and A-3, then times each with `handleAdviceRequest`. A response with
  `ok: false` throws `Error('<style> decision failed: <name>: <message>')`.

`e2e/bot-speed.spec.ts`:
- `test.skip(process.env.TLH_SLOW_TESTS !== '1', 'timing check: run npm run e2e:slow')` and
  `test.skip(browserName !== 'chromium', 'timing measured in Chromium (A-1)')`. Both run before any bundle is
  built, so a skipped run costs nothing.
- `const limit = decisionLimitMs(process.env)` and `const bundle = await buildBotSpeedHarness()`.
- For each style, in `BOT_SPEED_STYLES` order: open a fresh page (`context.newPage()`), call
  `page.setContent('<!doctype html><html lang="en"><head><title>Bot speed</title></head><body></body></html>')`,
  `addScriptTag({ content: bundle })`, then `evaluate((s) => window.__tlhBotSpeed(s), style)`, then close the
  page.
- Per style it asserts `samples.length === 200`, that all 12 size × street cells are present with their quotas,
  and that `available[cell] ≥ quota`. It then `console.log(styleReport(...))`.
- Finally it computes `const failures = slowStyles(results, limit)`, then
  `if (failures.length > 0) console.log(failures.join('\n'))`, then `expect(failures).toEqual([])`.
- Test timeout: 120 s.

### Rules and algorithms
- Quotas: cells (2,preflop) … (6,river) take 17 each, and (10,preflop) … (10,river) take 16 each.
- p95 example: for times 1..200 ms (one of each), p95 = 190 ms. For 200 values with 189 at 1 ms and 11 at
  150 ms, p95 = 150 ms (index 189 is the first 150).
- Verdict: a style fails when `p95 > limitMs`. A p95 exactly equal to the limit passes ("at most 100 ms").
- Number format: `toFixed(2)` for p95. The limit is printed as given (`100`).

### Error handling and configuration
- `TLH_SLOW_TESTS=1` turns the test on. `BOT_DECISION_LIMIT_MS` overrides the limit. A bad value (e.g. `abc`,
  `0`, `-5`) throws
  `RangeError('BOT_DECISION_LIMIT_MS must be a positive number of ms, got "<value>"')`.
- Too few points in a cell: `RangeError('<style>: only <n> decision points for <size> seats <street>, need <q>')`
  (thrown in the page, so it surfaces as a failed `evaluate`).
- No network: the harness is served by `setContent` and an inline script, so it makes no requests.

## 6. Behaviour specification

### SPEC-01: Every style's p95 is within 100 ms in Chromium
- Verifies: AC#1, DoD#2
- Behaviour: Given `TLH_SLOW_TESTS=1`, the chromium project and no `BOT_DECISION_LIMIT_MS`, When
  `e2e/bot-speed.spec.ts` runs, Then for each of TAG, Calling station, Maniac and Rock it times 200 decisions
  (17 or 16 in each of the 12 size × street cells, sizes 2, 6, 10 × preflop, flop, turn, river). It prints one
  line per style of the form `TAG: p95 0.50 ms over 200 decisions (limit 100 ms)`, and the test passes because
  every p95 ≤ 100 ms.
- Verification: acceptance `e2e/bot-speed.spec.ts::each bot style decides within 100 ms at the 95th percentile`

### SPEC-02: A style over the limit is printed with its p95 and fails the test
- Verifies: AC#2, DoD#2
- Behaviour: Given results for TAG (200 times of 1 ms) and Maniac (189 times of 1 ms and 11 of 150 ms), When
  `slowStyles(results, 100)` runs, Then it returns exactly `['Maniac: p95 150.00 ms > 100 ms']`. Given every
  style's p95 ≤ 100 (including one exactly 100.00), Then it returns `[]`.
- Verification: acceptance `tests/support/bot-speed.test.ts::slowStyles names each style over the limit with its p95`

### SPEC-03: The opt-in run fails visibly when the limit is forced below the real times
- Verifies: AC#2
- Behaviour: Given `TLH_SLOW_TESTS=1 BOT_DECISION_LIMIT_MS=0.01`, When the chromium timing test runs, Then it
  prints a `<style>: p95 <x.xx> ms > 0.01 ms` line for every style whose p95 is over 0.01 ms, and the test
  fails.
- Verification: manual `TLH_SLOW_TESTS=1 BOT_DECISION_LIMIT_MS=0.01 npx playwright test e2e/bot-speed.spec.ts --project=chromium` (expect exit 1 and the style lines)

### SPEC-04: Nearest-rank p95 and the report line
- Verifies: AC#1
- Behaviour: Given the times 1..200 ms in any order, When `p95` runs, Then it returns 190. Given `[]` or a list
  containing `NaN`, Then it throws RangeError. Given `('Rock', 200 × 0.5, 100)`, When `styleReport` runs, Then
  it returns `Rock: p95 0.50 ms over 200 decisions (limit 100 ms)`. `cellQuotas()` returns 12 cells in
  size-major order with quotas `[17×8, 16×4]` summing to 200.
- Verification: unit `tests/support/bot-speed.test.ts::p95 report and quotas`

### SPEC-05: Limit override validation
- Verifies: AC#2
- Behaviour: Given no `BOT_DECISION_LIMIT_MS`, When `decisionLimitMs({})` runs, Then it returns 100. Given
  `'0.01'` it returns 0.01. Given `'abc'`, `'0'`, `'-5'` or `''`, it throws
  `RangeError('BOT_DECISION_LIMIT_MS must be a positive number of ms, got "<value>"')`.
- Verification: unit `tests/support/bot-speed.test.ts::decisionLimitMs`

### SPEC-06: The timing test never runs outside the slow group
- Verifies: DoD#3, DoD#11
- Behaviour: Given `TLH_SLOW_TESTS` unset, When `npm run e2e` (or CI's sharded e2e) runs, Then
  `e2e/bot-speed.spec.ts` is reported as skipped in both projects without building the bundle. `package.json`
  `e2e:slow` lists `e2e/bot-speed.spec.ts`, and `test`/`e2e` are unchanged. `npm run lint`, `npm run typecheck`
  and `npm test` pass, and CI is green on the branch.
- Verification: command `npm run lint && npm run typecheck && npm test && npx playwright test e2e/bot-speed.spec.ts` (the last shows 2 skipped)

### SPEC-07: Measured p95 per style recorded
- Verifies: DoD#1, DoD#12
- Behaviour: Given the SPEC-01 run on the reference Mac, When the story is documented, Then the four printed
  p95 values, the Chromium version and the machine appear in the story notes and the published story doc. The
  README gains a "Bot decisions" bullet with the `npm run e2e:slow` command and the 100 ms p95 target.
- Verification: manual `TLH_SLOW_TESTS=1 npx playwright test e2e/bot-speed.spec.ts --project=chromium` then compare the printed lines with the story notes

### SPEC-08: Standing DoD items that this test-only story leaves unchanged
- Verifies: DoD#4, DoD#5, DoD#6, DoD#7, DoD#8, DoD#9, DoD#10, DoD#13
- Behaviour: Given no file under `src/` changes, When `npm test` runs, Then the golden-spot suite passes 100%,
  the coverage thresholds hold (≥ 90% engine/bots/advice/statistics, ≥ 70% overall), and the bots import
  boundary test still passes. The other items don't apply: no engine/bots/advice change (so no 10,000-hand
  playtest), no screen or dialog, no strategy content. The harness page makes no network requests.
- Verification: command `npm test && git diff --name-only main... -- src | wc -l` (expect 0 src files)

## 7. Edge cases
- Too few decision points in a cell (e.g. the Rock rarely sees the river): the harness throws a named
  RangeError (§5). Scratch data: 200 hands fill every cell for all four styles.
- p95 exactly at the limit: passes (SPEC-02).
- Empty or non-finite times: `p95` throws (SPEC-04).
- A bot request that errors: the harness throws with the style and error (§5), so the test fails rather than
  timing an error path.
- Timer resolution: Chromium coarsens `performance.now()` to 0.1 ms without cross-origin isolation. That is
  fine against a 100 ms limit, and reported values may read 0.00–0.10 ms preflop.
- Concurrency, persistence, permissions, interruption: N/A (one single-page synchronous computation, no
  storage).

## 8. Security considerations
- No new trust boundary or input. The harness runs only in tests, from inline content. No new dependency (Vite
  and Playwright already exist). No randomness: the samples and seeds are deterministic (seed 42, replay-code
  seeds). No secrets and no logs of sensitive data. The env override is parsed and validated (SPEC-05).

## 9. Non-functional
- REQ-055.3: p95 bot decision ≤ 100 ms per style over 200 samples, in Chromium on the reference Mac (Apple M4
  Pro). Measured today ≤ 1.3 ms (§3).
- The opt-in test should finish in under 30 s locally (build plus four styles at about 1 s each). The
  every-push cost is one skipped e2e test per project plus a millisecond unit test.

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `TLH_SLOW_TESTS=1 npx playwright test e2e/bot-speed.spec.ts --project=chromium` (or `npm run e2e:slow`)
- New tests:
  - `e2e/bot-speed.spec.ts` → SPEC-01, SPEC-03, SPEC-06
  - `tests/support/bot-speed.test.ts` → SPEC-02, SPEC-04, SPEC-05
- Judge scenario: run the Run command and check that four style lines print with p95 ≤ 100 ms and the test
  passes. Rerun with `BOT_DECISION_LIMIT_MS=0.01` and check that it fails, naming the styles and their p95.
  Run `npx playwright test e2e/bot-speed.spec.ts` without the env var and check that it shows 2 skipped.

## 11. Open questions
- None.

## 12. Clarifications log
See `doit/TASK-6.13/qa.md`.
