# Spec: TASK-16.15 — Advice-following river calls against bot bets break even

Status: READY (locked by autopilot 2026-12-15; no user approval)
Task: TASK-16.15 · Parent/epic: TASK-16 · Requirements: REQ-114 (REQ-114.3, v1.2 Q-21 call-result definition) · Dream: bot-bluffing

## 1. Summary
REQ-114.3 asks whether a river call that the hint recommends pays against the bluffing bots. This story adds a
`--check-river-calls` playtest flag. With it, seat 1 stops playing TAG and plays the advice engine's recommended move
(the same `recommend(view, { opponentRanges: 'actions', observedOpponents })` the hint shows). The run then prints how
many river calls seat 1 made against a bot's bet or raise, their mean result in big bets per call (net chips from the
call to the end of the hand) with a 95% confidence interval, and exits 1 unless the mean is at least 0. A spec-time
prototype of exactly this seat measured a clearly positive mean (§3), so no advice or bluff tuning is planned.

## 2. Scope
- In scope:
  - New `src/playtest/river-calls.ts`: `riverCallResults` (per-call results of one hand), `RiverCallCheck` (the
    advice-following seat-1 policy, its observed-stats snapshot, and the running tally), `riverCallSummary`,
    `formatRiverCallReport` (lines + pass flag).
  - `src/playtest/cli.ts`: parse `--check-river-calls`, wire `RiverCallCheck.userPolicy` into the run as
    `PlaytestOptions.userPolicy` only when the flag is given, print the report, add its verdict to the exit code,
    extend `USAGE`.
  - Tests (§10): new acceptance test, new unit test, `tests/playtest/cli.test.ts` USAGE re-pin and new error cases.
  - `docs/advice/river-calls.md`: what the check measures, the formula, how to run it, the measured figure.
  - The Judge runs the 100,000-hand AC#1 command once (≈ 9.5 min alone) and the figures go in the story document.
- Not doing:
  - Any change to advice (`src/advice/**`), bots (`src/bots/**`, style JSON), the engine, or bluff tuning. The
    prototype's mean is far above 0 (§3); if the builder's real run ever measures a mean below 0, stop and report —
    do not change advice, bluff settings or the pass bar inside this story.
  - Changing seat 1's play in any run without `--check-river-calls` (all existing output stays byte-identical).
  - Changing `runPlaytest`, `playHand`, `PlaytestOptions`, `BetRecord`, `AdviceCheck`, `BotResults` labels, or the
    `--check-styles` / `--check-advice` behaviour.
  - A new 100,000-hand test in `test:slow` (A-6). No CI, workflow, `package.json` or tooling change. No e2e, no UI.
  - River-call figures in replay mode or in `playtest:million` / shard reports (`src/playtest/shards.ts`).
  - Editing any locked acceptance test (none needs it, §5 "Locked tests").
- Scope budget: files=6, lines=700   (river-calls.ts ≈ 140; cli.ts ≈ 35; acceptance test ≈ 260; unit test ≈ 180;
  cli.test.ts ≈ 35; docs ≈ 50)
- Scope concerns (note for the user, not decided here):
  - The REQ-114.3 bar (mean ≥ 0 per call, counting the whole pot won) is lenient: a sabotaged river advisor (calls
    only the hands the advice folds) still measured +1.37 big bets per call over 5,000 hands (§3). The bar cannot
    detect river over-folding. A stricter measure would need a requirements change; this story implements the bar
    as written.

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | Every river `call` by seat 1 is one counted call, each with its own result. Two river calls in one hand (call a bet, a bot raises, call again) count twice: the first call's chips-from-here include the second call. | yes | REQ-114.3 "river calls … mean per call"; the v1.2 definition is per call. In limit hold'em any river call faces a bet or raise by another seat, and with `--lineup` every other seat is a bot, so no further filter is needed. | Count one result per hand (the first call) |
| A-2 | A call's result = (chips seat 1 wins at the end of the hand − chips seat 1 puts in from that call on, the call included) ÷ the hand's big bet. "Chips won" = seat 1's share of every pot award plus any uncalled bet returned to seat 1. This equals seat 1's final stack minus its stack just before the call; the prototype checked the two agree on 278 calls (0 mismatches). | yes | REQ-114.3 v1.2 (Q-21) wording; AC#4 ((200 − 20) / 20 = +9.0, −20 / 20 = −1.0). | — |
| A-3 | Seat 1's observed-stats snapshot mirrors the hint: one `ObservedOpponent` per other seat with ≥ 1 counted hand (`observedSnapshot`, `src/playtest/advice-check.ts:62-73`). After each hand the check adds that hand's per-seat counts (violating/abandoned hands add nothing), and forgets a seat when its bot is replaced: in a cash line-up run, a bot seat that ends a hand on 0 chips is forgotten right after that hand (it is replaced before the next one, `src/playtest/runner.ts:461-468`). Sit-and-go counts carry across sit-and-goes. | yes | The app keys observed stats by bot id, so a new bot starts with none (`src/table/session.ts:756-775`). `AdviceCheck.add` forgets replaced seats one hand late (`advice-check.ts:135-137`); this check is exact instead. | Reuse `AdviceCheck`'s one-hand-late reset; no observed stats at all |
| A-4 | `--check-river-calls` needs a `--lineup` (preset or per-seat list); without one the CLI exits 2 with a usage error. | yes | Without a line-up seat 1 is counted as a TAG bot in the style, bluff and bot-result lines (`style-check.ts:72-83`, `winrate.ts:83-89`), which would mix the advice seat's play into TAG's figures. | Allow it and leave TAG's figures polluted; exclude seat 1 from those tallies |
| A-5 | The flag works at every `--size` (2–10) and both games; the pass bar (mean ≥ 0) is judged on every run that has the flag. With 0 counted calls the mean is `n/a` and the check fails. With 1 call the CI is `n/a` and only the mean is judged. Each call is divided by its own hand's big bet (sit-and-go levels differ). | yes | The flag exists only to print and check this figure; "n/a is outside" is the existing judging rule (`bluff-check.ts:162-163`). | Judge only Mixed 6-max cash runs and report elsewhere |
| A-6 | No 100,000-hand slow test. AC#1 is covered by a fast in-process 600-hand acceptance test of the same command shape (format, independent recount, exit code) and by the Judge's 100,000-hand CLI run (9.5 min alone, §3). | yes | Standing rule: slow tests opt-in and `test:slow` is already long; one advice decision costs ≈ 3.4 ms (≈ 5.7 ms per hand), 6–9× more under coverage (`tests/playtest/check-advice.acceptance.test.ts:9-10`). | Add a slow test: ≈ 10 min alone, likely 15–25 min inside the parallel first phase of `test:slow`; would need a ≥ 1,800 s timeout |
| A-7 | `--check-river-calls` combines with `--check-styles` and `--check-advice`; each check runs and prints as it does alone, and any failing check makes the exit code 1. `main`'s existing `advise` test seam also drives the advice-following seat. Bot figures under `--check-styles` are then measured against an advice-following seat 1, not TAG (the REQ-111 bands were set with seat 1 as TAG). | yes | No reason to forbid it; the help text says seat 1 follows the advice. | Forbid the combination |
| A-8 | Seat 1's `Bot:` row keeps its current label (`User, TAG`) under the flag; the `River calls:` line states that seat 1 follows the advice. | yes | Avoids touching `BotResults` (locked formats, `winrate.ts:83-89`). | Relabel the row `User, advice` |

## 3. Current system
- Playtest CLI: `src/playtest/cli.ts`. `parseArgs` (`:146-290`) handles boolean flags `--check-styles` /
  `--check-advice` (`:157-166`), the `--help` exclusivity (`:178-182`), the replay-mode rejections (`:217-218`) and
  builds `{ kind: 'run', options, checkStyles?, checkAdvice? }` (`:284-289`). `main` (`:433-574`): the run branch
  echoes `Options:` with `checkOption` (`:478-480`), builds checks, calls `runPlaytest(parsed.options, onHand, seams)`
  (`:493-518`), appends bluff, style and bot-result blocks (`:549-551`), then advice-check lines (`:552-558`); exit
  code `violations > 0 || !stylesPassed || sngProblems > 0` (`:573`). `main` already takes an `advise: AdviseFn`
  test seam (`:438`).
- Seat-1 override already exists: `PlaytestOptions.userPolicy` (`src/playtest/runner.ts:98-99`) is passed to every
  hand; `playHand` gives seat 1 `userPolicy(code, seat)` **without** the bet-record sink (`:276-279`), so seat 1 never
  produces `BetRecord`s (pinned by `tests/playtest/bet-record.test.ts:113`). Existing users: `tests/bots/fixed-styles.acceptance.test.ts:97`,
  `tests/playtest/bluff-replay.acceptance.test.ts:38`. With a line-up, seat 1 otherwise plays `seededTagPolicy`
  (`src/playtest/policy.ts:57-66`). Only the new flag sets `userPolicy` in the CLI, so no existing run changes.
- The hint's advice: `requestHint` → `advisor.recommend(view, observed)` (`src/table/hint.ts:30-38`) →
  `recommend(view, userAdviceOptions(observed))` (`src/table/advice-service.ts:78`), i.e.
  `{ opponentRanges: 'actions', observedOpponents }` with the full equity budget. The playtest already has the same
  function: `userAdvice` (`src/playtest/advice-check.ts:19-21`). `Recommendation.move` is the legal `Action` to play
  (`src/advice/preflop.ts:50`, `src/advice/postflop.ts:56`). TAG instead uses `BOT_ADVICE` + `BOT_EQUITY` (500 trials)
  and passes the move through the bluff rules (`src/bots/tag.ts:78-101`); the advice-following seat uses neither.
- Observed stats: `observedSnapshot(counts, seat)` (`src/playtest/advice-check.ts:62-73`) and the counting in
  `AdviceCheck.add` (`:135-148`) via `addStyleCounts`/`handStyleCounts` (`src/stats/style-stats.ts`).
- CI arithmetic to reuse: `Tally`/`newTally`/`addResult` (Welford, `src/playtest/winrate.ts:3-18`) and the interval
  `mean ± 1.96 × sample SD / √n`, null below 2 samples (`:41-48`).
- Results data: `ActionRecord { street, seat, type, amount, added }` (`src/engine/hand.ts:59-67`);
  `HandResult.awards[].winners[].amount` and `returned` (`:73-86`); `PlayedHand.record.stakes.bigBet`,
  `violations`, `final.result` (`src/playtest/runner.ts`).
- Locked tests touching USAGE: `tests/playtest/check-advice.acceptance.test.ts:206` requires USAGE line 1 to end
  with ` [--check-styles] [--check-advice]` and `:207` requires the `--check-advice:` line to be followed by `\n`;
  `tests/playtest/lineup.acceptance.test.ts:81` reads line 1 from `USAGE` itself. The full USAGE literal is pinned only
  in the unit test `tests/playtest/cli.test.ts:111-118` (not locked by any `doit/*/state.json`).
- Locked adjacency pins (TASK-6.10/6.11/16.6, see `doit/TASK-16.6/spec.md` §3) cover runs without the new flag only;
  the new lines appear only with the flag.
- Tests: Vitest; `npm test` = `vitest run --coverage`, 90 % line coverage on `src/playtest/**` (`vite.config.ts:34-36`).
  Slow group `npm run test:slow` (`TLH_SLOW_TESTS=1`).
- Existing code to reuse:
  - `src/playtest/advice-check.ts` → `userAdvice`, `AdviseFn`, `observedSnapshot`.
  - `src/playtest/runner.ts` → `PlaytestOptions.userPolicy`, `PolicyFactory`, `PLAYTEST_USER_SEAT`, `PlayedHand`, `GAMES`.
  - `src/playtest/winrate.ts` → `newTally`, `addResult`, `Tally` (Welford mean / m2).
  - `src/stats/style-stats.ts` → `addStyleCounts`, `EMPTY_STYLE_COUNTS`, `handStyleCounts`, `StatHand`.
  - `tests/playtest/check-advice.acceptance.test.ts:15-33` → the in-process `capture` / `sharedCapture` pattern.
- Spec-time prototype (scratch script, seed 42, `--lineup mixed --size 6` equivalent, seat 1 =
  `userAdvice(view, observedSnapshot(counts, 1)).move`, counts kept as A-3 minus the bust reset; run alone, no
  coverage):

  | Hands | Wall time | ms/hand | Seat-1 decisions | River calls | Mean (BB/call) | Sample SD | 95% CI |
  |---|---|---|---|---|---|---|---|
  | 300 | 1.9 s | 6.4 | 519 | 11 | +2.48 | 3.99 | +0.12 to +4.83 |
  | 600 | 3.6 s | 6.1 | 1,017 | 19 | +3.86 | 5.91 | +1.20 to +6.51 |
  | 10,000 | 57.4 s | 5.7 | 16,792 | 278 | +2.10 | 4.96 | +1.52 to +2.69 |
  | 100,000 | 571.8 s (9.5 min) | 5.7 | 167,148 | 2,688 | +2.27 | 4.86 | +2.09 to +2.46 |

  At 100,000 hands the mean is about 21 standard errors above 0 (lower bound +2.09), so the AC#1 run failing is not
  plausible on this code; no advice or bluff change is needed. Per-call result and final-stack-minus-stack-before
  agreed on every call (0 mismatches).
- AC#5 prototype: in the 300-hand seed-42 Mixed run with seat 1 on the advice (empty snapshot), 11 seat-1 postflop
  views were spots where `decideTagTraced` (per-decision seeded random) returns a bluff bet or raise; in all 11 the
  advice move was a different action type.
- AC#2 sabotage prototype (finding): an advisor that on the river turns the advice's fold into a call and its call
  into a fold (seat 1 calls only hands the advice gives up) still measured mean +2.31 (300 hands, 13 calls), +2.03
  (600, 29) and +1.37 (5,000 hands, 172 calls). Because a result counts the whole pot won, the bar "mean ≥ 0" is
  lenient: it can't be made to fail with a plausible seat-1 policy at test sizes, and it does not detect river
  over-folding. So AC#2's CLI exit path is tested with the zero-calls failure instead (SPEC-02). Note that a result counts the whole pot won (earlier chips are not subtracted), so
  "≥ 0" is the pot-odds break-even of the call, not a profit of the whole hand.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | CLI text: the flag name, the USAGE additions and the report lines in §5 "Output format" | Other wording/placement | User-visible CLI text | yes | Q-1: auto-accepted (recommended), not a user decision |
| D-2 | New module `src/playtest/river-calls.ts` rather than extending `advice-check.ts` or `bluff-check.ts` | Extend `AdviceCheck` | Separate concern (a policy + a tally); keeps locked formats elsewhere untouched | no | n/a |
| D-3 | The pass bar is the **unrounded** mean ≥ 0; the CI is reported only | Judge the rounded mean; require the CI's lower bound ≥ 0 | REQ-114.3: "a mean result of at least 0 … reported with a 95% confidence interval"; AC#1 "the mean is at least 0" | no | n/a (requirement text) |
| D-4 | CI = mean ± 1.96 · s / √n with s the sample SD (n − 1 denominator), the same formula as `Bot:` lines (`winrate.ts:41-48`) | t-interval; bootstrap | Consistency with the existing CLI; n is in the thousands | no | n/a |

## 5. Design

### Files to create / modify
- `src/playtest/river-calls.ts` — new: results, check class, summary, report.
- `src/playtest/cli.ts` — flag parsing, wiring, USAGE, exit code.
- `tests/playtest/river-calls.acceptance.test.ts` — new acceptance test (SPEC-01..SPEC-06).
- `tests/playtest/river-calls.test.ts` — new unit test (SPEC-07..SPEC-10).
- `tests/playtest/cli.test.ts` — re-pin the USAGE literal; add the new error cases (SPEC-11).
- `docs/advice/river-calls.md` — new doc (SPEC-12).

### Components, interfaces and data
```ts
// src/playtest/river-calls.ts
/** Seat 1's river calls in `hand`, in action order: each call's result in big bets (A-1, A-2).
 *  [] for a hand with violations or no result. */
export function riverCallResults(hand: PlayedHand, seat: SeatNumber = PLAYTEST_USER_SEAT): number[];

export interface RiverCallSummary {
  readonly calls: number;
  /** null when calls = 0. */
  readonly mean: number | null;
  /** 95% bounds; null when calls < 2. */
  readonly lower: number | null;
  readonly upper: number | null;
}
/** Summary of `results` (big bets): mean, and mean ± 1.96 · s/√n (s with n − 1). */
export function riverCallSummary(results: readonly number[]): RiverCallSummary;

/** The advice-following seat and its running river-call tally (REQ-114.3). */
export class RiverCallCheck {
  constructor(advise?: AdviseFn); // default userAdvice
  /** PlaytestOptions.userPolicy: seat 1 plays advise(view, observedSnapshot(counts, seat)).move. */
  readonly userPolicy: PolicyFactory;
  /** After each hand: adds riverCallResults(hand) to the tally, then updates the observed counts (A-3). */
  add(hand: PlayedHand): void;
  summary(): RiverCallSummary;
}

/** The report lines (whole lines) and whether the REQ-114.3 bar passed (mean !== null && mean >= 0). */
export function formatRiverCallReport(summary: RiverCallSummary): { readonly text: string; readonly passed: boolean };
```
- Invariants: `calls` = number of results added; the policy never returns an action that is not in
  `view.legalActions` (`recommend` picks `move` from them, `src/advice/postflop.ts:269-270`); an advise error
  propagates (as it does for `--check-advice`).
- `RiverCallCheck` is stateful across hands (counts + Welford tally); one instance per run.

### Rules and algorithms
- `riverCallResults(hand, seat)`:
  1. If `hand.violations > 0` or `hand.final.result === null` → `[]`.
  2. `acts = hand.final.actions`, `bb = hand.record.stakes.bigBet`.
  3. `won = Σ awards[].winners[seat].amount + (result.returned?.seat === seat ? result.returned.amount : 0)`.
  4. For each index `i` with `acts[i].seat === seat && acts[i].street === 'river' && acts[i].type === 'call'`:
     `putIn = Σ acts[j].added for j ≥ i with acts[j].seat === seat`; push `(won − putIn) / bb`.
- Worked examples (stakes $5/$10, small bet $10, big bet $20):
  - AC#3/AC#4 win: flop — bot seat 2 bets $10, seat 1 calls $10 (not counted: flop). River — seat 1 bets $20, seat 2
    raises to $40, seat 1 calls $20. Seat 1 wins the $200 pot. One counted call: (200 − 20) / 20 = **+9.0**.
  - AC#3/AC#4 loss: river — seat 2 bets $20, seat 1 calls $20, seat 2 wins. (0 − 20) / 20 = **−1.0**.
  - A-1 double call: river — seat 2 bets $20, seat 1 calls $20, seat 3 raises to $40, seat 2 calls, seat 1 calls $20;
    seat 1 wins $300. Results: (300 − 40) / 20 = +13.0 and (300 − 20) / 20 = +14.0.
  - Call then fold: river — seat 2 bets $20, seat 1 calls, seat 3 raises, seat 1 folds: (0 − 20) / 20 = −1.0.
- `riverCallSummary`: Welford over results (`newTally`/`addResult`); `mean = tally.mean` (null when 0 calls);
  when calls ≥ 2, `half = 1.96 · √(m2 / (n − 1)) / √n`, `lower = mean − half`, `upper = mean + half`.
  Example: results [+9.0, −1.0] → mean +4.00, s = 7.0711, half = 1.96 · 7.0711 / 1.4142 = 9.80 → CI −5.80 to +13.80.
- `RiverCallCheck.add(hand)`: (1) add `riverCallResults(hand)` to the tally; (2) if `hand.violations === 0` and
  `result !== null`, add each dealt-in seat's `handStyleCounts` to `counts` (same `StatHand` as `AdviceCheck.add`);
  (3) if `hand.record.game === 'cash'` and `hand.lineUp` is defined, delete counts for every `kind: 'bot'` seat whose
  final stack is 0 (A-3) — the runner replaces exactly those bots before the next hand (`runner.ts:461-468`). It does
  **not** also delete `hand.replaced` seats: those hold the new bot, whose first hand must count.
- `userPolicy = (_code, seat) => (view) => advise(view, observedSnapshot(counts, seat)).move` — the snapshot is
  read at each decision, so it reflects all hands finished before the current one.

### Output format (Q-1: auto-accepted (recommended), not a user decision)
Printed in run mode with `--check-river-calls` only, after the `Bot results` block and after any `Advice check`
lines (before the summary lines). Two lines:
```
River calls: seat 1 follows the advice, <n> river calls of a bot bet or raise, mean <m> big bets per call, 95% CI <lo> to <hi> (result = seat 1's net chips from the call to the end of the hand)
River call check: passed (REQ-114.3: mean at least 0)
```
or, when the mean is below 0 or n/a:
```
River call check: failed, mean <m> big bets per call is below 0 (REQ-114.3)
River call check: failed, no river calls of a bot bet or raise (REQ-114.3)
```
- `<m>`, `<lo>`, `<hi>`: two decimals with an explicit sign: `t = x.toFixed(2); t.startsWith('-') ? t : '+' + t` —
  i.e. `+2.10`, `-0.01`, `+0.00` for 0 and −0 (`(-0).toFixed(2)` is `0.00`); a negative value that rounds to zero
  prints `-0.00` (it still fails, D-3).
  `n/a` when null. Example: `mean +2.10 big bets per call, 95% CI +1.93 to +2.28`.
- `Options:` echo: ` --check-river-calls` comes after the line-up option and before ` --check-styles` /
  ` --check-advice` (the USAGE order), e.g. `Options: --hands 100000 --seed 42 --size 6 --lineup mixed --check-river-calls`.
- USAGE: line 1 gains ` [--check-river-calls]` immediately **before** ` [--check-styles]` (keeps the locked
  `endsWith(' [--check-styles] [--check-advice]')`); a new last line:
  `--check-river-calls: seat 1 follows the advice (the hint's recommended move) instead of playing TAG; print its river calls of a bot bet or raise with their mean result in big bets per call (net chips from the call to the end of the hand) and 95% confidence interval, and exit 1 unless the mean is at least 0 (REQ-114.3); needs --lineup`
- `--lineup` help line is unchanged.

### Error handling and configuration
- Usage errors (exit 2, message then USAGE on stderr, as every other error):
  - `Error: --check-river-calls given more than once.`
  - `Error: --check-river-calls is only valid without --replay-code.`
  - `Error: --check-river-calls needs --lineup (seat 1 follows the advice, seats 2 and up are bots).`
  - `--help` with the flag → existing `Error: --help cannot be combined with other options.`
- Exit code: `violations > 0 || !stylesPassed || sngProblems > 0 || !riverCallsPassed ? 1 : 0`
  (`riverCallsPassed` is `true` without the flag).
- `ParsedArgs` run variant gains `readonly checkRiverCalls?: true` (present only when given, like `checkStyles`).
- No configuration, no defaults beyond the flag being off.

### Locked tests
None edited. Line 1 of USAGE still ends with ` [--check-styles] [--check-advice]`; the `--check-advice:` line is
still followed by `\n` (the new help line comes after it). Runs without the flag are byte-identical.

## 6. Behaviour specification

### SPEC-01: The flag prints the river-call figure and exits 0 when the mean is at least 0
- Verifies: AC#1, DoD#1
- Behaviour: Given `main(['--hands','600','--seed','42','--lineup','mixed','--size','6','--check-river-calls'])`,
  When it finishes, Then stdout has exactly one line matching
  `^River calls: seat 1 follows the advice, (\d+) river calls of a bot bet or raise, mean ([+-]\d+\.\d\d) big bets per call, 95% CI ([+-]\d+\.\d\d) to ([+-]\d+\.\d\d) \(result = seat 1's net chips from the call to the end of the hand\)$`
  whose count, mean and bounds equal (to two decimals) an independent recount — `runPlaytest` of the same options
  with seat 1 playing `userAdvice` on the A-3 snapshot and the A-1/A-2 rule recomputed in the test — with count ≥ 1;
  the next line is `River call check: passed (REQ-114.3: mean at least 0)`; the mean is ≥ 0; the exit code is 0;
  the `Options:` line is `Options: --hands 600 --seed 42 --size 6 --lineup mixed --check-river-calls`.
- Verification: acceptance `tests/playtest/river-calls.acceptance.test.ts::AC#1 the flag prints seat 1's river calls with mean and 95% CI and exits 0`

### SPEC-02: A negative mean prints a REQ-114.3 failure line and exits 1
- Verifies: AC#2, DoD#1
- Behaviour: Given a summary `{ calls: 100, mean: -0.01, lower: -0.30, upper: 0.28 }`, When `formatRiverCallReport`
  judges it, Then `passed` is false and the text is exactly
  `River calls: seat 1 follows the advice, 100 river calls of a bot bet or raise, mean -0.01 big bets per call, 95% CI -0.30 to +0.28 (result = seat 1's net chips from the call to the end of the hand)\n`
  `River call check: failed, mean -0.01 big bets per call is below 0 (REQ-114.3)\n`;
  and Given `main(['--hands','50','--seed','42','--lineup','mixed','--size','6','--check-river-calls'], io, {},
  STYLE_BANDS, advise)` with an advise seam whose `move` is fold when legal, else check, else the first legal
  action (seat 1 never calls, so the check fails, §3 sabotage finding), When it finishes, Then stdout contains
  `River call check: failed, no river calls of a bot bet or raise (REQ-114.3)`, `Invariant violations: 0`, and the
  exit code is 1 (a failing river-call verdict alone makes the run exit 1).
- Verification: acceptance `tests/playtest/river-calls.acceptance.test.ts::AC#2 a mean below 0 prints a REQ-114.3 failure line and exits 1`

### SPEC-03: Only river calls count
- Verifies: AC#3, DoD#1
- Behaviour: Given a $5/$10 hand (big bet $20) in which seat 1 calls bot seat 2's $10 flop bet, bets $20 on the
  river, seat 2 raises to $40 and seat 1 calls, When `riverCallResults(hand)` counts calls, Then it returns one
  result (the river call of the raise); and Given another hand where seat 1 calls seat 2's $20 river bet, Then it
  returns one result.
- Verification: acceptance `tests/playtest/river-calls.acceptance.test.ts::AC#3 only seat 1's river calls of a bot bet or raise count`

### SPEC-04: Results in big bets
- Verifies: AC#4, DoD#1
- Behaviour: Given the two SPEC-03 hands with seat 1 winning a $200 pot at showdown in the first and losing in the
  second, When results are computed, Then they are `[9]` ((200 − 20) / 20) and `[-1]`, and
  `riverCallSummary([9, -1])` is `{ calls: 2, mean: 4, lower ≈ -5.80, upper ≈ 13.80 }` (±1e-9 of
  4 ∓ 1.96·√50/√2).
- Verification: acceptance `tests/playtest/river-calls.acceptance.test.ts::AC#4 a call's result is net chips from the call to the end of the hand in big bets`

### SPEC-05: The advice-following seat plays the advice's move where TAG would bluff
- Verifies: AC#5, DoD#1
- Behaviour: Given a 300-hand seed-42 Mixed 6-max `runPlaytest` whose seat 1 is `new RiverCallCheck(spy).userPolicy`
  (`spy` records each `(view, observed)` and returns `userAdvice(view, observed)`), When seat 1 acts, Then every action
  seat 1 plays equals the recorded recommendation's `move`; and among seat 1's postflop views, at least one is a
  spot where `decideTagTraced(view, { random: botRandom(botDecisionSeed(code, view)) })` returns a non-null `bluff`
  with a bet or raise, and in each such spot seat 1 played the advice move (not the bluff), with at least one spot
  where the two differ.
- Verification: acceptance `tests/playtest/river-calls.acceptance.test.ts::AC#5 the advice-following seat plays the advice move where TAG's bluff rules would bet`

### SPEC-06: Without the flag nothing changes
- Verifies: AC#1, DoD#2
- Behaviour: Given `--hands 200 --seed 42 --lineup mixed --size 6` without `--check-river-calls`, When `main` runs it
  once with the default advise and once with an advise seam that throws, Then both exit 0 with identical stdout
  (seat 1 never consults the advice without the flag), no line starts with `River call`, and the `Options:` line is
  `Options: --hands 200 --seed 42 --size 6 --lineup mixed`; and Given the same argv plus `--check-river-calls` with
  the throwing seam, Then `main` throws that seam's error (it propagates, as for `--check-advice`), proving the flag
  is what switches seat 1.
- Verification: acceptance `tests/playtest/river-calls.acceptance.test.ts::without the flag seat 1 still plays TAG and no river-call lines print`

### SPEC-07: Edge rules of riverCallResults
- Verifies: AC#3, AC#4
- Behaviour: Given synthetic hands, Then: a violating or abandoned hand → `[]`; a river call followed by a fold →
  `[-1]` (call $20); two river calls in one hand winning $300 → `[13, 14]` (A-1); a river call where seat 1 later
  raises and the raise is returned uncalled counts the returned chips as won; a call by another seat is not
  counted; preflop/flop/turn calls are not counted; a sit-and-go hand divides by its own `stakes.bigBet`.
- Verification: unit `tests/playtest/river-calls.test.ts::riverCallResults edge rules`

### SPEC-08: Summary and formatting edges
- Verifies: AC#1, AC#2
- Behaviour: `riverCallSummary([])` → `{calls: 0, mean: null, lower: null, upper: null}` and the report says
  `… 0 river calls …, mean n/a big bets per call, 95% CI n/a …` and `River call check: failed, no river calls of a bot bet or raise (REQ-114.3)`
  (passed false); one call `[0]` → mean `+0.00`, CI `n/a`, passed true; mean exactly 0 → passed; mean −0.004 →
  `mean -0.00`, failed; values format with explicit sign and two decimals.
- Verification: unit `tests/playtest/river-calls.test.ts::summary and report edges`

### SPEC-09: Observed snapshot follows the hint's rules
- Verifies: AC#5
- Behaviour: Given a `RiverCallCheck` with a spy advise, When hands are added, Then the snapshot passed at a decision
  lists each other seat with ≥ 1 counted hand in ascending seat order, never seat 1; a violating hand adds no counts;
  a cash line-up bot seat that ended a hand on 0 chips is absent from the snapshot in the next hand.
- Verification: unit `tests/playtest/river-calls.test.ts::observed snapshot rules`

### SPEC-10: Flag parsing
- Verifies: AC#1
- Behaviour: `parseArgs(['--lineup','mixed','--check-river-calls'])` → run with `checkRiverCalls: true`; without the
  flag the key is absent; with `--check-styles --check-advice` all three keys are set and the Options echo is
  ` --lineup mixed --check-river-calls --check-styles --check-advice`.
- Verification: unit `tests/playtest/river-calls.test.ts::parseArgs accepts --check-river-calls`

### SPEC-11: Usage errors and help text
- Verifies: AC#1, DoD#2
- Behaviour: each §5 error case exits 2 with its exact message followed by USAGE; `--help` prints the new USAGE;
  USAGE line 1 ends ` [--check-river-calls] [--check-styles] [--check-advice]` and the last line is the §5
  `--check-river-calls:` line. The full-literal pin in `tests/playtest/cli.test.ts` is updated to the new text.
- Verification: unit `tests/playtest/cli.test.ts::rejects every invalid argument with its fixed message`

### SPEC-12: Documentation and recorded figure
- Verifies: DoD#9, DoD#5, DoD#7
- Behaviour: `docs/advice/river-calls.md` explains the flag, the call definition (A-1, A-2), the CI formula and the
  pass bar, and records the Judge's 100,000-hand figure; the story document records the same figure. No bot
  behaviour changes, so the `--check-styles` figures recorded are the unchanged Mixed 6-max run (DoD#5). No network
  request or stored format change (DoD#7: only playtest code).
- Verification: manual `docs/advice/river-calls.md` and the story document contain the 100,000-hand `River calls:` line

### SPEC-13: The 100,000-hand Judge run passes
- Verifies: AC#1, DoD#4
- Behaviour: Given `npm run -s playtest -- --hands 100000 --seed 42 --lineup mixed --size 6 --check-river-calls`
  (run alone, foreground, ≈ 9.5 min; the prototype took 571.8 s), When it finishes, Then it prints the two river-call lines, the mean is ≥ 0,
  `River call check: passed (REQ-114.3: mean at least 0)`, `Invariant violations: 0`, and it exits 0. This run is
  not in `npm test` or CI (DoD#4).
- Verification: command `npm run -s playtest -- --hands 100000 --seed 42 --lineup mixed --size 6 --check-river-calls; echo "exit $?"`

### SPEC-14: Quality gates
- Verifies: DoD#2, DoD#3, DoD#6, DoD#8
- Behaviour: `npm run lint`, `npm run typecheck`, `npm test` (golden-spot suite included) pass with zero errors;
  `src/playtest/**` line coverage stays ≥ 90 %; CI is green on the branch. DoD#6 is N/A (no review text added).
- Verification: command `npm run lint && npm run typecheck && npm test`

## 7. Edge cases
- 0 river calls (short runs, tiny tables): SPEC-08 (fails, `n/a`).
- 1 call: SPEC-08 (CI n/a, mean judged).
- Two river calls in a hand, call then fold, returned uncalled raise: SPEC-07.
- Violating / abandoned hands: SPEC-07, SPEC-09 (count nothing).
- Bot replaced after busting (cash line-up): SPEC-09.
- Sit-and-go levels (different big bets), seat 1 busting in a sit-and-go: SPEC-07 (per-hand big bet); a busted seat
  1 simply makes no calls until the next sit-and-go.
- Combination with `--check-styles` / `--check-advice`: A-7, SPEC-10.
- Without `--lineup`, with `--replay-code`, duplicate flag, with `--help`: SPEC-11.
- Advice error (throws): propagates as in `--check-advice`; not expected (golden suite and `--check-advice` runs).
- Concurrency / interruption / permissions: N/A (single-threaded CLI, no files written).

## 8. Security considerations
- Trust boundary: CLI argv only; the flag is a fixed token, parsed with the existing strict parser. No new input.
- No authn/authz, secrets, network, storage or new dependency. Randomness: the existing seeded deterministic
  generators; nothing security-relevant. Logs contain only simulated figures.

## 9. Non-functional
- Cost: ≈ 5.7 ms per hand with the advice-following seat (≈ 3.4 ms per seat-1 decision; prototype, no coverage), so
  100,000 hands ≈ 9.5 min alone (§3). Runs without the flag are unaffected (no extra work: `RiverCallCheck` is not
  created).
- Fast tests: total added to `npm test` ≲ 120 s under coverage (600 + 600 + 300 + 200×2 hands of advice-seat play in
  one file; the builder shares runs via `sharedCapture` and may lower hand counts if the file exceeds that, keeping
  SPEC-01's count ≥ 1 and SPEC-05's ≥ 1 bluff spot). Timeouts: 300,000 ms per test, as `check-advice.acceptance.test.ts:11`.
- Determinism: same seed ⇒ same output (equity sampling is seeded).

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run -s playtest -- --hands 100000 --seed 42 --lineup mixed --size 6 --check-river-calls`
- New tests: `tests/playtest/river-calls.acceptance.test.ts` → SPEC-01..06 (locked after the first green build).
  `tests/playtest/river-calls.test.ts` → SPEC-07..10. `tests/playtest/cli.test.ts` → SPEC-11.
- Judge end-to-end (one at a time, foreground, nothing else heavy running):
  1. SPEC-13: the run command (≈ 9.5 min) → exit 0, the two river-call lines, mean ≥ 0; record the line.
  2. `npm run -s playtest -- --hands 2000 --seed 42 --lineup mixed --size 6 --check-river-calls --check-styles --check-advice`
     → all three checks print; exit code reflects all three.
  3. `npm run -s playtest -- --hands 100 --check-river-calls` → exit 2 with the `needs --lineup` error.
  4. `npm run -s playtest -- --hands 200 --seed 42 --lineup mixed --size 6` → no `River call` lines, output as on `main`.
  5. `npx vitest run tests/playtest/river-calls.acceptance.test.ts tests/playtest/river-calls.test.ts tests/playtest/cli.test.ts`.

## 11. Open questions
None open. Q-1 (CLI text: the §5 output lines, the USAGE addition and help line, and the three error messages) was
auto-accepted (recommended), not a user decision; it is taken as written in §5 and no locked test changes.

## 12. Clarifications log
See `doit/TASK-16.15/qa.md`.
- Q-1 (CLI text, D-1, §5 "Output format"): auto-accepted (recommended), not a user decision. Taken as written.
- A-1..A-8: kept as written.
