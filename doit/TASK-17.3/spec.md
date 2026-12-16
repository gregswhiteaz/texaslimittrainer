# Spec: TASK-17.3 — Hints stay within 1 second with bluff-aware ranges

Status: READY (locked by autopilot 2026-12-15; no user approval)
Task: TASK-17.3 · Parent/epic: TASK-17 · Requirements: REQ-117.2, REQ-117.4 · Dream: bot-bluffing

## 1. Summary
TASK-17.1 and TASK-17.2 made an opponent's bet keep the balanced bluff share (`narrowRange(…, 'bet', P)`,
`src/advice/ranges.ts:615-649`), so hint ranges now hold Air (and on the river, missed draws). This task adds six
timing scenarios to the opt-in postflop advice perf file: an opponent bets on the flop, turn and river, heads-up and
3-way. Each scenario first proves that the bluff-share narrowing actually runs and keeps bluffs. It then times the
hint's advice and checks p95 ≤ 1.0 s (REQ-117.2). It runs only under `npm run test:slow` / `ADVICE_PERF_SCALE`,
never in plain `npm test` or CI (REQ-117.4). No `src/` change: at spec time every scenario's p95 was ≤ 14.6 ms,
more than 98% under the bound.

## 2. Scope
- In scope:
  - `tests/advice/postflop.perf.test.ts`: a deck helper, six bluff-share scenarios, one new opt-in test
    (proof + timing), a `scale` parameter on `slowScenarios`, and header comment lines.
  - `README.md`: one bullet sentence plus the command for the new check in the "Postflop advice" perf section
    (`README.md:306-321`).
  - Record the spec-time and build-time p95 figures and the test:slow runtime change in
    `doit/TASK-17.3/build-log.md` and the story document.
- Not doing:
  - Any `src/` change: no memoisation, no change to `narrowRange`, `callingRange`, `estimateOpponentRanges` or
    `recommendPostflop`. The measured margins don't call for one, and the task note's memo idea wouldn't help (§3).
  - `package.json` (the file is already in `test:slow`, `package.json:17`), `.github/workflows/*`,
    `tools/ci/sweep-weights.json`, any e2e spec (incl. `e2e/hint-speed.spec.ts`).
  - Bot decision timing (REQ-117.1, TASK-16.13) and the playtest runtime ratio (REQ-117.3).
  - Changing any existing scenario's target, `ACTION_SCENARIOS`, or the headroom test. The pre-existing scale-1
    headroom failure (§3) is left as is and tracked in TASK-17.4 (Q-1).
  - The 1.0 s bound itself: it is never loosened.
- Scope budget: files=2, lines=150   (perf test ≈ 120 incl. comments; README ≈ 10)

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | "Two opponents bet" means a 3-way pot (two live opponents) where the hero faces a bet. Only one opponent can make the street's `bet`: the engine offers `bet` only while `currentBet` is 0 (`src/engine/hand.ts:443-448`), so every later aggression is a raise, and raise narrowing keeps no bluff share. | yes | AC#1 asks for scenarios the narrowing can actually reach. In the 3-way turn and river lines, seat 2 also bets the earlier streets and seat 6 calls, so the bluff-share path runs once per street in every scenario. Spec-time prototype: a river line where seat 6 bets the turn and seat 2 calls it leaves seat 2 only 4 missed draws, so its river share equals the plain rule (kept = plain = 199 combos) and proves nothing. | Lines where both opponents hold a `bet` record. They can't also keep bluffs, so they don't exercise the share. |
| A-2 | The bluff-share scenarios use a fixed bound of 1000 ms whatever `ADVICE_PERF_SCALE` is (`slowScenarios(…, scale = 1)`). They are not multiplied by the 20x test:slow slack. | yes | 1.0 s is already the user-facing budget (REQ-117.2), not a per-scenario engineering target. A 20 s bound under test:slow would check nothing. The measured p95 is ≤ 14.6 ms, so the fixed bound can't flake. On CI (`CI=true`) the file still only prints (`tests/support/speed.ts:4-7`). | Scale like the other scenarios (1000 ms × SCALE) |
| A-3 | The proof of narrowing is part of the same opt-in test, run before the timing. The file keeps "every test opt-in", so plain `npm test` reports `5 skipped (5)` for it. | yes | Keeps the file's convention (`tests/advice/postflop.perf.test.ts:5-7`) and its shard weight of 0 (`tools/ci/sweep-weights.json:22`). The proof only shows that the *timed* scenarios exercise the narrowing; TASK-17.1/17.2's acceptance tests already pin the narrowing itself in every push. | A separate always-on proof test |
| A-4 | The proof checks properties, not counts: the facing bettor's final range equals `narrowRange(prev, board, 'bet', P)`, holds ≥ 1 bluff-pool combo, and differs from the plain bet filter. Combo counts are recorded in §3 but not pinned. | yes | Counts move with every range or bot change (TASK-17.1/17.2 needed many re-pins). The properties are what show the share path ran. | Pin the §3 counts |
| A-5 | The scenarios use the `spotDeck` layout of `tests/advice/bluff-share.acceptance.test.ts:22-36`: 6 seats, button 1, hero seat 3 holds Ah Qd, board Kc 8d 4s 2h 9c. | yes | A rainbow-ish K-high board with straight and flush draws. The pool has Air on every street and missed draws on the river. `ORDERED_DECK` gives the paired board 5d 5h 5s 6c 6h. Hero AQ facing bets is a typical hint spot. | Other boards |
| A-6 | Timed call: `recommendPostflop(view, ACTION_RANGE_ADVICE)`, as the existing actions-mode scenarios do (`tests/advice/postflop.perf.test.ts:131-160`). | yes | It is the hint's advice path. `userAdviceOptions()` without a snapshot is `ACTION_RANGE_ADVICE` itself (`src/advice/recommend.ts:68-74`). `recommend` only adds labels. | Time `recommend(view, userAdviceOptions())` |

## 3. Current system
- Perf file: `tests/advice/postflop.perf.test.ts`.
  - Opt-in gate: `OPT_IN = TLH_SLOW_TESTS === '1' || ADVICE_PERF_SCALE !== undefined` (`:26`). Each test is
    `it.runIf(OPT_IN)` (`:164-205`). `SCALE` defaults to 20 (`:22`).
  - Timing: 15 warmup + 20 timed runs, p95 = 19th of 20 sorted, in process CPU time (`cpuNowMs`,
    `tests/support/speed.ts`).
  - Printing and failing: `slowScenarios` (`:97-125`) prints `<name>: <n> opponents, <method>, p95 <x> ms (target <t>
    ms x <scale> = <limit> ms)`. It collects failures only when `speedLimitsEnforced()` (CI not `true`).
  - `viewAfter(seats, steps)` (`:32-45`) uses `ORDERED_DECK` and returns the to-act view.
- Opt-in listing: `test:slow` already runs this file (`package.json:17`, …`tests/advice/postflop.perf.test.ts`…).
  `npm test` = `vitest run --coverage` (`package.json:13`) skips its tests. `test:unit` excludes `*.perf.test.*`.
  `test:sweeps` includes it.
- Locked tests that pin `test:slow` or this file: none locks `postflop.perf.test.ts`. Locked
  `tests/bots/bluff-speed.acceptance.test.ts:80-107` (TASK-16.13) pins `test:slow` (starts with `TLH_SLOW_TESTS=1 `,
  no other script uses `TLH_SLOW_TESTS`, no workflow mentions it). `tests/toolchain/test-groups.acceptance.test.ts`
  (TASK-1.50) pins the group partition. Neither changes, because `package.json` and the workflows are untouched,
  so **no re-pins**. Older specs' `command` checks such as `Tests 4 skipped (4)` (TASK-7.39 spec, line 198) are
  history, not tests; after this task the count is 5.
- Narrowing: `narrowRange` (`src/advice/ranges.ts:622-649`) keeps ⌊k ÷ (P + 1)⌋ bluffs (Air on flop and turn; Air +
  Draw on the river) when it is given P. `estimateOpponentRanges` (`:763-812`) passes `potInBetsBefore(view, seat,
  street)` for every `bet` (`:803-806`). `classifyCombo` (`:562`).
- Why the task note's memo idea wouldn't help:
  - `callingRange` already memoises the per-combo class per board (`:670-697`). Estimating ranges takes about
    1.7 ms of a 21-23 ms actions spot, both before and after TASK-17.1. That is spec-time split timing of
    `estimateOpponentRanges` against `recommendPostflop` on the existing actions spot.
  - The extra cost is a second equity run. When the whole range holds Air, `callingRange` drops it, so the "same
    range" shortcut (`src/advice/postflop.ts:216-220`) no longer applies and the calling-range equity runs on its
    own (`:221-235`).
- Spec-time measurements (Apple M4 Pro, Node 22.18.0, CI unset, `HEAD a8aa228e`): a scratch script ran the §5
  scenarios with the file's method (15 warmups, 20 timed, CPU time, 19th of 20). Each scenario ran alone in its own
  process, 3 runs, with nothing heavy running beside it:

  | Scenario | Opp. | Method | p95 runs (ms) | Worst | Margin vs 1000 ms | P | prev → kept (plain) | bluffs kept |
  |---|---|---|---|---|---|---|---|---|
  | flop bet, 1 opponent | 1 | sampled | 9.44 / 9.49 / 9.47 | 9.49 | 99.1% | 2 | 466 → 298 (224) | 74 Air |
  | flop bet, 2 opponents | 2 | sampled | 13.90 / 14.54 / 13.99 | 14.54 | 98.5% | 3 | 466 → 280 (224) | 56 Air |
  | turn bet, 1 opponent | 1 | exact | 3.64 / 3.49 / 3.40 | 3.64 | 99.6% | 2 | 293 → 293 (224) | 69 Air |
  | turn bet, 2 opponents | 2 | sampled | 13.88 / 13.51 / 13.70 | 13.88 | 98.6% | 3 | 275 → 275 (224) | 51 Air |
  | river bet, 1 opponent | 1 | exact | 0.54 / 0.52 / 0.52 | 0.54 | 99.9% | 4 | 285 → 278 (261) | 46 (22 Air) |
  | river bet, 2 opponents | 2 | exact | 5.70 / 5.79 / 5.78 | 5.79 | 99.4% | 6 | 267 → 251 (244) | 31 (21 Air) |

  No scenario is near the bound, so there is no `ask` about memoising or speeding up narrowing. The new test adds
  about 2 s to `test:slow`: each scenario makes 36 advice calls, about 1.7 s in total, plus the proofs. The file
  today takes 10.0 s under `TLH_SLOW_TESTS=1` (4 passed, measured).
- **Pre-existing scale-1 failure (Q-1):** at `ADVICE_PERF_SCALE=1` the headroom test fails today on `main`, twice
  out of two runs:
  - The failing line is `actions: 6-max flop facing a bet, one opponent`: p95 20.99 / 21.17 ms > 18.75 ms (75% of
    its 25 ms target, TASK-7.34/TASK-7.39). It still passes its own 25 ms target (21.26 / 21.44 ms, 85% of target).
  - On a snapshot of `82bc686f` (before the TASK-17.1 build) the same spot measured 10.15 ms (headroom 9.83 ms).
    The bluff share doubled it: its range went from 74 to 87 combos, and the second equity run explained above
    now applies.
  - Under `npm run test:slow` (20x slack) all 4 tests pass. AC#1 is unaffected (21 ms ≪ 1.0 s), but any full
    scale-1 run of the file is red.
  - Q-1 outcome: this story leaves that check and that spot's target untouched; the decision is tracked in
    TASK-17.4. This story's scale-1 verification runs only the new test (`-t bluff-share`).
- Existing code to reuse:
  - `tests/advice/postflop.perf.test.ts` `slowScenarios`, `viewAfter`, `OPT_IN`, `ENFORCED`, `WARMUP_RUNS`, `RUNS`
    → the timing loop and the print line. Add a `scale` parameter instead of writing a second loop.
  - `tests/advice/bluff-share.acceptance.test.ts:22-36` `spotDeck` (pattern, not import: test files don't export)
    → the deck layout.
  - `src/advice/ranges.ts` `estimateOpponentRanges`, `narrowRange`, `potInBetsBefore`, `classifyCombo` → the
    proof.
  - `src/engine/cards.ts` `parseCards` → the deck.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | Add the scenarios to the existing `tests/advice/postflop.perf.test.ts` as one new `it.runIf(OPT_IN)` test. | A new `*.perf.test.ts` file | The task names this file. It is already in `test:slow` (no `package.json` edit, no locked-test re-pin, no sweep-weights entry). | no | n/a |
| D-2 | No `src/` change. | Memoise the narrowing class per board | Measured margins ≥ 98.5%. The memo wouldn't touch the cost that grew (§3). | no | n/a |
| D-3 | Leave the pre-existing scale-1 headroom failure untouched in this story; it is tracked in user-decision task TASK-17.4. No change to `ACTION_SCENARIOS` or any existing target. | (a) raise the actions spot's target 25 → 50 ms; (b) speed up `recommendPostflop` in src | (a) loosens an existing assertion, which needs the user's approval; (b) is out of scope. AC#1 (1.0 s) is unaffected. | yes | Q-1 (autopilot chose (c); not a user decision) |

## 5. Design

### Files to create / modify
- `tests/advice/postflop.perf.test.ts` — deck helper, `stateAfter`, `BLUFF_SCENARIOS`, the new test, the `scale`
  parameter on `slowScenarios`, header comment lines. `ACTION_SCENARIOS` and the headroom test are not edited.
- `README.md` — the "Postflop advice" perf bullet (`:306-321`): the bluff-share check, its 1000 ms bound and its
  command. The headroom sentence is not changed.

### Components, interfaces and data
- `stateAfter(seats, steps, deck = ORDERED_DECK): HandState` holds the action loop that is in `viewAfter` today.
  `viewAfter(seats, steps, deck = ORDERED_DECK)` = `playerView(stateAfter(…), state.toAct)`. Existing callers are
  unchanged.
- `bluffDeck(hero: string, board: string): Card[]`: the `spotDeck` rule. The hero's cards (seat 3) go at deck
  positions 1 and 7, the board at 13, 14, 15, 17, 19, and the other cards fill in ascending order. Called once as
  `bluffDeck('Ah Qd', 'Kc 8d 4s 2h 9c')`.
- `slowScenarios(scenarios, options?, owed = true, scale = SCALE)`: `limit = targetMs * scale`. The print line uses
  `scale` in place of `SCALE`. Existing callers pass no 4th argument, so their output is unchanged.
- `BLUFF_HINT_BOUND_MS = 1000` (REQ-117.2).
- `BLUFF_SCENARIOS: { name: string; steps: Step[]; street: 'flop' | 'turn' | 'river'; opponents: 1 | 2 }[]`.
  `Step = [SeatNumber, Action['type'], number?]`. All have 6 seats, button 1, hero seat 3 (BB), and seat 2 (SB) as
  the facing bettor. The preflop prefixes are:
  - `HU` = `[4,fold] [5,fold] [6,fold] [1,fold] [2,call,2] [3,check]`
  - `THREE` = `[4,fold] [5,fold] [6,call,4] [1,fold] [2,call,2] [3,check]`

  | name | steps after the preflop prefix | street | opp. |
  |---|---|---|---|
  | `bluff share: flop bet, 1 opponent` | HU + `[2,bet,4]` | flop | 1 |
  | `bluff share: flop bet, 2 opponents` | THREE + `[2,bet,4]` (seat 6 acts after the hero) | flop | 2 |
  | `bluff share: turn bet, 1 opponent` | HU + `[2,bet,4] [3,call,4] [2,bet,8]` | turn | 1 |
  | `bluff share: turn bet, 2 opponents` | THREE + `[2,bet,4] [3,call,4] [6,call,4] [2,bet,8]` | turn | 2 |
  | `bluff share: river bet, 1 opponent` | HU + `[2,bet,4] [3,call,4] [2,bet,8] [3,call,8] [2,bet,8]` | river | 1 |
  | `bluff share: river bet, 2 opponents` | THREE + `[2,bet,4] [3,call,4] [6,call,4] [2,bet,8] [3,call,8] [6,call,8] [2,bet,8]` | river | 2 |

### Rules and algorithms
- New test `it.runIf(OPT_IN)('bluff-share hint advice within 1.0 s at p95 (REQ-117.2)', …)`. For each scenario,
  first the proof, with `view = viewAfter(6, steps, deck)` and
  `before = playerView(stateAfter(6, steps.slice(0, -1), deck), 3)`:
  1. `view.seat === 3`, `view.street === street`, and `recommendPostflop(view, ACTION_RANGE_ADVICE).opponents ===
     opponents`.
  2. `P = potInBetsBefore(view, 2, street)`. `prev` = seat 2's `combos` in `estimateOpponentRanges(before)`.
     `kept = narrowRange(prev, view.board, 'bet', P)`. `plain = narrowRange(prev, view.board, 'bet')`.
  3. Seat 2's `combos` in `estimateOpponentRanges(view)` equal `kept`: the facing bet went through the bluff-share
     path.
  4. `kept` holds ≥ 1 bluff-pool combo. A combo is in the pool when `classifyCombo(c, view.board)` is `'air'`, or
     on the river `'air'` or `'draw'`.
  5. `kept` is not equal to `plain`.

  Then the timing: `slowScenarios(BLUFF_SCENARIOS.map(s => [s.name, viewAfter(…), BLUFF_HINT_BOUND_MS]),
  ACTION_RANGE_ADVICE, true, 1)` must equal `[]`. Example print line: `bluff share: flop bet, 1 opponent: 1
  opponents, sampled, p95 9.47 ms (target 1000 ms x 1 = 1000 ms)`.
- Worked example (spec time), flop bet, 1 opponent: the pot before seat 2's flop bet is $8 = 2 small bets, so P = 2.
  `prev` has 466 combos: 224 value plus 242 Air. kept = 224 + ⌊224 ÷ 3⌋ = 224 + 74 = 298, and `plain` = 224.

### Error handling and configuration
- Env: `TLH_SLOW_TESTS=1` runs it with the fixed 1000 ms bound. `ADVICE_PERF_SCALE=<x>` also runs it (still
  1000 ms, A-2). `CI=true` prints the lines with no limit (existing `ENFORCED`).
- An illegal step makes `stateAfter` throw `Error(result.error.message)` (existing behaviour).

## 6. Behaviour specification

### SPEC-01: The timed scenarios exercise the bluff-share narrowing
- Verifies: AC#1, DoD#1
- Behaviour: Given the six `BLUFF_SCENARIOS` (§5), When the opt-in test runs, Then for each scenario:
  - the hero (seat 3) faces seat 2's bet on that street, with `opponents` 1 or 2 as listed;
  - seat 2's estimated range equals `narrowRange(prev, board, 'bet', P)`;
  - that range holds ≥ 1 bluff-pool combo (Air on flop and turn; Air or Draw on the river);
  - that range differs from the plain bet filter.
- Verification: acceptance `tests/advice/postflop.perf.test.ts::postflop advice performance > bluff-share hint advice within 1.0 s at p95 (REQ-117.2)`

### SPEC-02: Each bluff-share scenario's p95 is within 1.0 s and is printed against its bound
- Verifies: AC#1, DoD#1
- Behaviour: Given CI unset on the reference machine (Apple-silicon Mac, Node 22.18.0), When `ADVICE_PERF_SCALE=1
  npx vitest run tests/advice/postflop.perf.test.ts -t bluff-share` runs, Then:
  - the test passes;
  - the output has exactly six lines matching `^bluff share: (flop|turn|river) bet, [12] opponents?: [12]
    opponents, (exact|sampled), p95 \d+\.\d{2} ms \(target 1000 ms x 1 = 1000 ms\)$`, one per scenario;
  - each printed p95 is ≤ 1000.
  The same holds under `TLH_SLOW_TESTS=1` (bound still 1000 ms).
- Verification: command `for i in 1 2 3; do env -u CI ADVICE_PERF_SCALE=1 npx vitest run tests/advice/postflop.perf.test.ts -t bluff-share 2>&1 | tee /dev/stderr | grep -E 'Tests +1 passed \| 4 skipped \(5\)' || exit 1; done && env -u CI ADVICE_PERF_SCALE=1 npx vitest run tests/advice/postflop.perf.test.ts -t bluff-share 2>&1 | grep -cE '^bluff share: .* p95 [0-9]+\.[0-9]{2} ms \(target 1000 ms x 1 = 1000 ms\)$'` (each loop run passes; the count prints 6)

### SPEC-03: Plain `npm test` and CI skip the scenarios; `test:slow` runs them
- Verifies: AC#2, DoD#4, DoD#8
- Behaviour: Given `TLH_SLOW_TESTS` and `ADVICE_PERF_SCALE` unset, When the perf file runs as part of plain
  `npm test`, Then all 5 tests in it are skipped and no `bluff share:` line is printed. `package.json` and
  `.github/workflows/*` are unchanged from `a8aa228e`, so `test:slow` (which lists the file) runs the scenarios,
  and no workflow sets `TLH_SLOW_TESTS`. The locked `tests/bots/bluff-speed.acceptance.test.ts` opt-in check still
  passes. The branch's CI run is green.
- Verification: command `env -u TLH_SLOW_TESTS -u ADVICE_PERF_SCALE npx vitest run tests/advice/postflop.perf.test.ts 2>&1 | tee /dev/stderr | grep -E 'Tests +5 skipped \(5\)' && ! env -u TLH_SLOW_TESTS -u ADVICE_PERF_SCALE npx vitest run tests/advice/postflop.perf.test.ts 2>&1 | grep -q 'bluff share:' && TLH_SLOW_TESTS=1 npx vitest run tests/advice/postflop.perf.test.ts -t bluff-share 2>&1 | grep -E 'Tests +1 passed' && node -e "process.exit(require('./package.json').scripts['test:slow'].split(' ').includes('tests/advice/postflop.perf.test.ts')?0:1)" && git diff --quiet a8aa228e -- package.json .github && npx vitest run tests/bots/bluff-speed.acceptance.test.ts -t 'opt-in'` exits 0; and `gh run list --branch doit/TASK-17.3 --limit 1` shows success

### SPEC-04: Existing scenarios keep their targets and output
- Verifies: AC#1, DoD#4
- Behaviour: Given the `scale` parameter on `slowScenarios`, When the existing tests run, Then their print lines and
  targets are unchanged: `ACTION_SCENARIOS`, the other existing scenario lists and the headroom test are not edited
  (Q-1, TASK-17.4). Under `npm run test:slow` all 5 tests in the file pass. The scale-1 headroom check is not part
  of this story's verification (it fails on `main` already, §3).
- Verification: command `TLH_SLOW_TESTS=1 npx vitest run tests/advice/postflop.perf.test.ts 2>&1 | tee /dev/stderr | grep -E 'Tests +5 passed \(5\)' && git diff a8aa228e -- tests/advice/postflop.perf.test.ts | grep -E '^-' | grep -vE '^---' | grep -cE 'ACTION_SCENARIOS|headroom|, [0-9]+\]' | grep -qx 0` (test:slow passes; no removed line touches an existing target, `ACTION_SCENARIOS` or the headroom test)

### SPEC-05: Quality gates, no behaviour change, docs
- Verifies: DoD#2, DoD#3, DoD#5, DoD#6, DoD#7, DoD#9
- Behaviour: Given the finished build, When the gates run, Then:
  - `npm run lint`, `npm run typecheck` and `npm test` (incl. the golden-spot suite) pass, with coverage
    thresholds unchanged;
  - no `src/` file changes, so bot and hint behaviour are unchanged: the DoD#5 `--check-styles` playtest and the
    DoD#6 Playwright/axe check are N/A, and the story doc says so;
  - there are no network requests and no stored-data change;
  - the README perf section names the bluff-share check, its bound and its command;
  - the story document records the §3 and build-time p95 figures and the test:slow runtime change (≈ +2 s).
- Verification: command `npm run lint && npm run typecheck && npm test && test "$(git diff --name-only a8aa228e -- src | wc -l)" -eq 0 && grep -n 'bluff-share' README.md`

## 7. Edge cases
- Empty or blocked ranges: can't happen with the fixed deck. SPEC-01's proof would fail loudly on an empty pool
  (assert 4).
- Later range or bot changes shrink the bluff pool to 0 in a scenario: SPEC-01 fails and names the scenario. The
  fix is a new board, not dropping the assert.
- CI=true: prints only (existing). Load from other processes: CPU-time measurement (`tests/support/speed.ts`).
- Concurrency, interruption, permissions, invalid input: N/A, since this is a test-only change with fixed
  inputs.

## 8. Security considerations
N/A. Test and README only: no new input surface, no network, no new dependency, no randomness beyond the existing
seeded sampler.

## 9. Non-functional
- REQ-117.2: hint advice p95 ≤ 1000 ms per scenario at scale 1, measured as process CPU time over 20 runs after
  15 warmups (19th of 20). Spec-time worst case 14.54 ms (98.5% margin).
- REQ-117.4: runs only under `TLH_SLOW_TESTS=1` or `ADVICE_PERF_SCALE`. Added `test:slow` runtime ≈ 2 s (file
  10.0 s → ≈ 12 s).

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `env -u CI ADVICE_PERF_SCALE=1 npx vitest run tests/advice/postflop.perf.test.ts -t bluff-share` (or within `npm run test:slow`)
- New tests: `tests/advice/postflop.perf.test.ts` → SPEC-01, SPEC-02 (and SPEC-03/04 by command).
- Judge scenario: on the reference machine with nothing heavy running, run the Run command 3 times. Read the six
  `bluff share:` lines and check each p95 ≤ 1000 ms. Then run plain `npx vitest run tests/advice/postflop.perf.test.ts`
  and see `5 skipped`. Never run this concurrently with `npm run test:slow` or another perf run.

## 11. Open questions
None open. Q-1 resolved: autopilot chose (c); not a user decision (see `qa.md`, D-3).

Scope concerns:
- A full scale-1 run of the perf file (`ADVICE_PERF_SCALE=1 npx vitest run tests/advice/postflop.perf.test.ts`)
  stays red on the one pre-existing spot `actions: 6-max flop facing a bet, one opponent` (≈ 21 ms > 18.75 ms
  headroom) until TASK-17.4 is decided. This story's scale-1 checks (SPEC-02, Run command) use `-t bluff-share`, so
  they are not blocked by it; `npm run test:slow` (20x slack) passes in full.

## 12. Clarifications log
See `doit/TASK-17.3/qa.md`.
