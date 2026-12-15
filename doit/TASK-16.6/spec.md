# Spec: TASK-16.6 — Playtest CLI reports bluff figures per style

Status: READY (approved 2026-12-15)
Task: TASK-16.6 · Parent/epic: TASK-16 · Requirements: REQ-111 (REQ-111.8 report part, REQ-111.1 c-bet definition), REQ-112 (REQ-112.2) · Dream: bot-bluffing

## 1. Summary
The playtest harness already records why every bot bet or raise was made (value or one of the three bluff rules,
`src/playtest/bet-record.ts:8-50`, TASK-16.2), but nothing reads those records: the CLI prints no bluff figures, so a
maintainer can't see whether a style bluffs as its profile says. This task adds a `BluffCheck` tally and a bluff block
to every `npm run playtest` run (not replay mode). The block has one line per seated style, with its continuation-bet
bluff, semi-bluff and river bluff counts, river bluff share, heads-up continuation-bet rate, pure-bluff
win-without-showdown share and mean break-even fold rate. In this story the figures are reported only: they are
never judged and never change the exit code. Band checks belong to TASK-16.7, 16.8, 16.9 and 16.14, and the REQ-112.1
pass bar belongs to TASK-16.12.

## 2. Scope
- In scope:
  - New `src/playtest/bluff-check.ts`: `BluffTally`, `EMPTY_BLUFF_TALLY`, `BluffCheck` (buffers `onBet` records and
    counts them per hand in `add`), `bluffFigures`, `formatBluffReport`.
  - `src/playtest/style-check.ts`: extract the existing seat → style mapping (`:79-93`) into an exported
    `countedSeatStyles(hand)` that both `StyleCheck.add` and `BluffCheck.add` use (D-3). `StyleCheck` behaviour does not change.
  - `src/playtest/cli.ts` run branch: create a `BluffCheck`, compose its `onBet` with any `seams.onBet`, call
    `bluffs.add(hand)` in the per-hand callback, and add `formatBluffReport(...)` to the header immediately before
    the style block (Q-1). The exit-code expression (`:527`) does not change.
  - New acceptance test `tests/playtest/bluff-report.acceptance.test.ts` (AC#1–AC#6), new unit test
    `tests/playtest/bluff-check.test.ts` (edge rules), additions to `tests/playtest/cli.test.ts` (replay mode prints no
    bluff block) and re-pinning of its two `Line-up → Style stats` adjacency strings (§5 "Re-pinned unit test").
  - `docs/stats/style-stats.md` "In the playtest CLI": one paragraph defining the bluff figures.
  - Run the Mixed 6-max `--check-styles` playtest (100,000 hands) once and record its figures, including the new bluff
    lines, in `doit/TASK-16.6/build-log.md` and the story document. This shows that bot play did not change.
- Not doing:
  - Bands or pass/fail on any bluff figure, `Outside band` lines for bluff figures, or any exit-code change: TASK-16.7
    (TAG, REQ-111.1/.8), TASK-16.8 (Maniac), TASK-16.9 (Rock), TASK-16.14 (Calling station), TASK-16.12 (REQ-112.1
    all-TAG pass bar).
  - Any bot behaviour change: no edits to `src/bots/**`, `src/advice/**`, `src/engine/**` or style JSON. No tuning.
  - Changing `BetRecord`, `BET_REASONS`, `PlaytestSeams`, `runPlaytest` or `playHand` (`src/playtest/runner.ts`).
  - Changing `USAGE` / `--help` text (it is pinned at `tests/playtest/cli.test.ts:629-635`), adding CLI options, or
    making the bluff block depend on `--check-styles`.
  - Bluff figures in replay mode, in `playtest:million` / shard combined reports (`src/playtest/shards.ts`), or in the app UI.
  - The bluff audit (TASK-16.10). Any CI, workflow, `package.json` or tooling change. No e2e journey (CLI only).
  - Editing any locked acceptance test. None needs re-pinning (§5).
- Scope budget: files=7, lines=800   (bluff-check.ts ≈ 150; style-check.ts ≈ 15 net; cli.ts ≈ 12; acceptance test
  ≈ 330, which includes scripted-hand builders; unit test ≈ 210; cli.test.ts ≈ 25; style-stats.md ≈ 20. Build log and
  story doc are not counted.)

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | "River bets" (the share's denominator) are bot **bets** on the river (`record.street === 'river' && record.action.type === 'bet'`), value and bluff. River raises are not counted. | yes | REQ-111.8 "all river bets"; glossary "River bluff: a river bet"; every earlier measurement used bets only (`doit/TASK-16.5/build-log.md:30-31` 435 / 3,976; `doit/TASK-16.1/judge/round-1.json:6` "of bets" vs "bets+raises"). The prototype reproduces 435 / 3,976 exactly. | Bets and raises (TAG 11.65% vs 14.68% in TASK-16.1) |
| A-2 | Heads-up c-bet flop (spot): the seat of the hand's last preflop `raise` is a counted seat (A-6), it has at least one flop action, no flop `bet` comes before its first flop action, and exactly one other dealt-in seat had not folded before that action. All-in seats count as live, as in `BetRecord.liveOpponents` (`src/playtest/bet-record.ts:38-39`). The spot counts as a c-bet when that first flop action is a `bet`. All of this is computed from `hand.final.actions`. | yes | REQ-111.1 v1.2 and the task description; the prototype reproduces TASK-16.5's 4,908 / 6,551 (`doit/TASK-16.5/build-log.md:30`) exactly. | Count live opponents at the start of the flop (same result, because no one can fold before a bet) |
| A-3 | A pure bluff (a `continuation-bet bluff` or `river bluff` record) "won without a showdown" when its hand ended by fold (`result.endedBy === 'fold'`) and the bluffer's seat is among `result.awards[].winners`. Each bluff counts on its own, so two pure bluffs by one seat in one hand count twice. | yes | REQ-111.8 "share of pure bluffs whose hand the bluffer won without a showdown". | Count hands rather than bluffs |
| A-4 | Mean break-even fold rate = the arithmetic mean of `record.breakEvenFoldRate` over the same pure bluffs (always non-null for bluffs, `src/playtest/bet-record.ts:48-49`). | yes | REQ-111.8 "mean break-even fold rate bet / (pot + bet) of those pure bluffs". | Bet-weighted mean |
| A-5 | Percentages are printed to one decimal with `roundStat(100 × a / b)` and `toFixed(1)` (66.666… → `66.7%`), and `n/a` when the denominator is 0. | yes | Same rounding as the style lines (`src/playtest/style-check.ts:141-144`). The style lines use `—` for no data (`NO_STAT`), but AC#5 requires `n/a`. | `—` |
| A-6 | Which seats count, and under which style, follows `StyleCheck` exactly. Without `--lineup` every seat is TAG; with a line-up only bot seats count and the user seat (seat 1) never does. Hands with a violation or abandoned (`violations > 0` or `result === null`) count for nothing, and records buffered for them are dropped. A "seated style" is a style with at least one counted seat. | yes | `src/playtest/style-check.ts:73-93` (TASK-6.11 A-1/A-2); user-seat decisions produce no records anyway (`src/playtest/policy.ts:57-66`). | Count the user seat as TAG |
| A-7 | In this story every bluff line ends with `(reported, no pass bar)`, all-TAG runs included, because no pass bar exists yet. The acceptance tests pin the marker only on line-up runs, so TASK-16.12 can replace it on all-TAG `--check-styles` runs without re-pinning this story's locked tests. | yes | REQ-112.2; TASK-16.12 owns REQ-112.1. | Mark only line-up runs |
| A-8 | The bluff block is printed only when at least one style was counted. A run where every hand violated prints no block, the same as the style block (`src/playtest/style-check.ts:168-171`). Replay mode prints no block. | yes | Keeps `tests/playtest/invariants.acceptance.test.ts:165-170` (every line between Options and Invariant violations is a summary label) and `tests/playtest/cli.test.ts:534-538` true unchanged. | Print an empty header |

## 3. Current system
- Bet records: `BetRecord` / `BET_REASONS` (`src/playtest/bet-record.ts:8-50`). `playHand` calls `seams.onBet` once per
  accepted bot bet or raise, in action order, during the hand and so before `runPlaytest`'s `onHand` for that hand
  (`src/playtest/runner.ts:256-298, 441-447`). Records exist only when `onBet` is given and the seat's policy passes the
  sink. All-TAG runs (`defaultPolicyFactory`, `:202-205`) and line-up bot seats (`src/playtest/policy.ts:57-66`) do;
  the user seat and test `makePolicy` seams that ignore the sink do not.
- Giving `onBet` does not change play. The sink only observes (`src/playtest/policy.ts:16-29`). The prototype gives
  identical HU c-bet spots with and without `onBet` (4,908 / 6,551) and the same run time (19.1 s against 19.6 s, all-TAG,
  20,000 hands).
- CLI run branch (`src/playtest/cli.ts:462-512`). The header is Options, Table and Line-up, then
  `formatStyleReport(...).text` (`:502-504`), then `formatBotResults` (`:505`), then advice lines. `formatReport`
  appends the summary and then `checks` (sit-and-go lines) (`:286-315`). The exit code is
  `violations > 0 || !stylesPassed || sngProblems > 0` (`:527`).
- Style tally pattern to mirror: `StyleCheck` (`src/playtest/style-check.ts:54-139`) buffers per-hand data from a hook
  and commits it in `add(hand)`. `STYLE_ORDER` (`:35`) orders style lines. `roundStat` (`:142-144`).
- Where the block can go: locked acceptance tests pin the lines around the style and bot blocks.
  - `tests/playtest/check-styles.acceptance.test.ts:147`: the 4th style line is followed directly by `Bot results:`.
  - `:226`: `Style check: passed` is followed directly by `Bot results:` (TASK-6.11/6.25/6.31).
  - `tests/playtest/bot-results.acceptance.test.ts:104`: the 6th `Bot:` line is followed directly by `Hands played:`.
  - `:274-286`: no lines after the summary in cash runs, and a line-up run ends with `Bots replaced:` (TASK-6.10).
  The only slot that no locked test pins is between the Table/Line-up lines and `Style stats:`. Two `toContain`
  strings in the **unit** test `tests/playtest/cli.test.ts:543-544, 550-551` (not locked by any task: checked every
  `doit/*/state.json` `locked_tests`) pin `Line-up → Style stats` and are re-pinned (§5).
- Other output readers: `src/playtest/shards.ts:204-258, 319` read only `Options`, `Hands played`,
  `Invariant violations`, `Violations by invariant`, sit-and-go and `Bot:` lines, so new `Bluff…` lines don't affect
  them. `tests/playtest/playtest.acceptance.test.ts:46-88` checks only the relative order of its labels.
- Tests: Vitest. `npm test` = `vitest run --coverage`, with 90% line coverage for `src/playtest/**`
  (`vite.config.ts:34-37`). The opt-in slow group is `npm run test:slow` (`TLH_SLOW_TESTS=1`). `*.acceptance.test.ts`
  files are locked per task in `doit/*/state.json`.
- Existing code to reuse:
  - `src/playtest/style-check.ts` → `STYLE_ORDER`, `roundStat`, and the seat → style mapping (extracted as
    `countedSeatStyles`, D-3).
  - `src/playtest/bet-record.ts` → `BetRecord`, `BetReason`; `src/playtest/runner.ts` → `PlayedHand`,
    `runPlaytest`, `playHand`, `handReplayCode`; `src/playtest/policy.ts` → `scriptedPolicy` for scripted test hands.
  - `tests/playtest/style-check.test.ts:25-45` → the `played(k)` and `lineUp(...)` fixture helpers (copy the pattern;
    don't import from a test file).
  - `tests/playtest/check-styles.acceptance.test.ts:40-58` → the `capture` / `sharedCapture` pattern for running
    `main` in-process and sharing runs between tests.
  - `src/bots/bluff.ts:162-165` `madeLastPreflopRaise` takes a `PlayerView`, not a finished hand. Its rule (the last
    preflop `raise`) is re-applied to `final.actions`; it is not imported.
- Spec-time prototype (scratch worktree of `dfe1f421`, removed; one run at a time, A-1..A-6 rules):

  | Run (seed 42, 6-max) | Style | c-bet / semi / river bluffs | River bluff share | HU c-bet rate | Won w/o showdown | Mean BEFR |
  |---|---|---|---|---|---|---|
  | all-TAG 20,000 | TAG | 2,000 / 754 / 435 | 10.9% (435/3976) | 74.9% (4908/6551) | 37.2% (905/2435) | 17.7% |
  | Mixed 20,000 | TAG | 543 / 298 / 236 | 11.4% (236/2067) | 72.0% (1178/1635) | 23.5% (183/779) | 19.7% |
  | Mixed 20,000 | Calling station | 0 / 0 / 0 | 0.0% (0/1162) | 5.4% (12/222) | n/a | n/a |
  | Mixed 20,000 | Maniac | 0 / 0 / 0 | 0.0% (0/3410) | 70.2% (3412/4857) | n/a | n/a |
  | Mixed 20,000 | Rock | 0 / 0 / 0 | 0.0% (0/335) | 18.8% (85/453) | n/a | n/a |
  | Mixed 1,000 | TAG | 28 / 24 / 14 | 12.1% (14/116) | 74.0% (57/77) | 26.2% (11/42) | 21.6% |

  The all-TAG figures match TASK-16.5's independent measurement exactly. Mixed 6-max, 300 hands, seeds 1–10: TAG's
  won-without-showdown share is below its mean break-even fold rate in 4 of 10 runs (seeds 1, 2, 7 and 9; for example
  seed 1 is 0.0% (0/9) against 22.4%). AC#6 uses these runs. A 1,000-hand Mixed run takes about 2 s.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | Bluff block text and placement as in §5 "Output format": a `Bluff stats:` header line and one `Bluffs: <style>, …` line per seated style in `STYLE_ORDER`, printed between the Table/Line-up lines and `Style stats:` | After the style block or after the bot block. Both would need locked TASK-6.10/6.11 tests re-pinned (§3). | User-visible CLI text; the only slot no locked test pins | yes | user (Q-1, auto-accepted recommended) |
| D-2 | A new module `src/playtest/bluff-check.ts`, not an extension of `style-check.ts` | Add to `StyleCheck` | `style-check.ts` is 218 lines with locked formatting. A separate tally keeps the TASK-16.7..16.14 band work local. | no | n/a |
| D-3 | Extract `countedSeatStyles(hand: PlayedHand): ReadonlyMap<SeatNumber, StyleName> \| null` from `StyleCheck.add` (`style-check.ts:79-93`). It returns `null` for a violating or abandoned hand. `StyleCheck.add` calls it, so its behaviour is unchanged. | Duplicate the 10 lines in `bluff-check.ts` | One rule for "which seats count" (A-6) | no | n/a |
| D-4 | The CLI always tallies bluffs in run mode, with or without `--check-styles`. `formatBluffReport` returns a string only, with no pass flag, so it cannot change the exit code. | Only with `--check-styles` | AC#1 "Given a seeded playtest"; the style lines are also always printed (`style-check.ts:173-194`) | no | n/a |
| D-5 | Locked tests: none edited. The unit test `tests/playtest/cli.test.ts` re-pins two `toContain` strings from `…\n' + 'Style stats: '` to `…\n' + 'Bluff stats: '` (owners TASK-6.11 commit 337ab67f / TASK-7.6 commit 599c0652). The assertions keep the same strength and now pin the new adjacency. | Place the block elsewhere and re-pin locked tests | Smallest change. No assertion is removed or loosened. | no | n/a |

## 5. Design

### Files to create / modify
- `src/playtest/bluff-check.ts` — new: tally, figures, formatter (below).
- `src/playtest/style-check.ts` — export `countedSeatStyles`; `StyleCheck.add` uses it (D-3).
- `src/playtest/cli.ts` — run branch wiring (below).
- `tests/playtest/bluff-report.acceptance.test.ts` — new acceptance test (SPEC-01..SPEC-07).
- `tests/playtest/bluff-check.test.ts` — new unit test (SPEC-08..SPEC-12).
- `tests/playtest/cli.test.ts` — re-pin two strings (D-5); add SPEC-13 replay test.
- `docs/stats/style-stats.md` — "In the playtest CLI": a bluff-figures paragraph (SPEC-16).

### Components, interfaces and data
```ts
// src/playtest/bluff-check.ts
export interface BluffTally {
  readonly continuationBetBluffs: number; // records with reason 'continuation-bet bluff'
  readonly semiBluffs: number;            // reason 'semi-bluff'
  readonly riverBluffs: number;           // reason 'river bluff'
  readonly riverBets: number;             // street 'river' and action.type 'bet' (A-1)
  readonly headsUpFlops: number;          // heads-up c-bet spots (A-2)
  readonly headsUpBets: number;           // spots whose first flop action is a bet
  readonly pureBluffs: number;            // continuation-bet + river bluffs
  readonly pureBluffsWon: number;         // pure bluffs won without showdown (A-3)
  readonly breakEvenTotal: number;        // sum of pure bluffs' breakEvenFoldRate (0..1)
}
export const EMPTY_BLUFF_TALLY: BluffTally; // all zeros, frozen

/** Percent values (0..100), unrounded; null when the denominator is 0. */
export interface BluffFigures {
  readonly riverBluffShare: number | null;     // 100 × riverBluffs / riverBets
  readonly headsUpCbetRate: number | null;     // 100 × headsUpBets / headsUpFlops
  readonly wonWithoutShowdown: number | null;  // 100 × pureBluffsWon / pureBluffs
  readonly meanBreakEvenFoldRate: number | null; // 100 × breakEvenTotal / pureBluffs
}
export function bluffFigures(tally: BluffTally): BluffFigures;

export class BluffCheck {
  /** Buffers one record of the hand being played (pass as PlaytestSeams.onBet). */
  readonly onBet: (record: BetRecord) => void;
  /** Counts `hand` and the records buffered since the last add, then clears the buffer either way.
   *  A violating or abandoned hand counts nothing (A-6). */
  add(hand: PlayedHand): void;
  /** One entry per seated style (≥ 1 counted seat), insertion order; zero tallies included. */
  tallies(): ReadonlyMap<StyleName, BluffTally>;
}

/** The bluff block (whole lines); '' when `tallies` is empty. Styles in STYLE_ORDER. */
export function formatBluffReport(tallies: ReadonlyMap<StyleName, BluffTally>): string;
```
- Invariants: `riverBluffs ≤ riverBets` (river bluffs are bets: REQ-110.1, no one has bet the river yet);
  `headsUpBets ≤ headsUpFlops`; `pureBluffsWon ≤ pureBluffs`; `pureBluffs = continuationBetBluffs + riverBluffs`.
- A record is counted under `record.style`. `add` creates a zero tally for every style in `countedSeatStyles(hand)`,
  so a seated style with no bets still gets a line (AC#1, AC#5).

### Rules and algorithms
- `add(hand)`:
  1. `records ← buffer; buffer ← []`; `seats ← countedSeatStyles(hand)`; if `seats === null`, return.
  2. For each style in `seats`, ensure a tally exists.
  3. For each record, add 1 to the counter for its reason. If street is river and the action is a bet, add 1 to
     `riverBets`. If it is a pure bluff, add 1 to `pureBluffs`, add `breakEvenFoldRate` to `breakEvenTotal`, and if
     `result.endedBy === 'fold'` and the record's seat is an award winner, add 1 to `pureBluffsWon`.
  4. Heads-up c-bet (A-2) over `acts = hand.final.actions`: `raiser` = seat of the last preflop `raise`. If there is
     none, or `raiser` is not in `seats`, stop. `i` = index of `raiser`'s first flop action; if there is none, stop. If
     any flop `bet` comes before `i`, stop (an opponent bet first: excluded from both counts). Count the seats in
     `hand.record.seats` other than `raiser` that do not fold in `acts[0..i)`. If that count is 1, add 1 to
     `headsUpFlops`, and if `acts[i].type === 'bet'`, add 1 to `headsUpBets`.
- Worked examples:
  - AC#2: 10 river bet records for TAG, 2 with reason `river bluff` → `riverBluffShare` 20 → `river bluff share 20.0% (2/10)`.
  - AC#3: TAG last preflop raiser on 50 heads-up flops. On 10 the opponent bets first (excluded). TAG bets first on 28
    of the other 40 and checks on 12 → `headsUpFlops` 40, `headsUpBets` 28 → `heads-up c-bet rate 70.0% (28/40)`.
  - AC#4: pure bluffs with BEFR 0.20, 0.25, 0.15; two in hands the bluffer won by fold → `pure bluffs won without
    showdown 66.7% (2/3), mean break-even fold rate 20.0%` (0.60 / 3 = 0.20).
  - A 3-handed flop where the raiser has 2 live opponents is not a spot. Neither is a flop where the user seat (line-up
    run) made the last raise.

### Output format (Q-1, approved)
Printed in run mode only, immediately after the Table/Line-up lines and before `Style stats:`. The block is one
header line and then one line per seated style in `STYLE_ORDER`:
```
Bluff stats: river bluff share = river bluffs / river bets; heads-up c-bet rate = flop bets / flops where the style made the last preflop raise, had one live opponent and no one bet before its turn; pure bluffs = continuation-bet and river bluffs
Bluffs: TAG, continuation-bet bluffs 2000, semi-bluffs 754, river bluffs 435, river bluff share 10.9% (435/3976), heads-up c-bet rate 74.9% (4908/6551), pure bluffs won without showdown 37.2% (905/2435), mean break-even fold rate 17.7% (reported, no pass bar)
```
- A figure whose denominator is 0 reads `n/a` with no count in brackets. Example:
  `…, river bluff share n/a, heads-up c-bet rate n/a, pure bluffs won without showdown n/a, mean break-even fold rate n/a (reported, no pass bar)`.
- Line regex (for tests): `^Bluffs: (TAG|Calling station|Maniac|Rock), continuation-bet bluffs (\d+), semi-bluffs (\d+),
  river bluffs (\d+), river bluff share (n/a|\d+\.\d% \(\d+/\d+\)), heads-up c-bet rate (n/a|\d+\.\d% \(\d+/\d+\)),
  pure bluffs won without showdown (n/a|\d+\.\d% \(\d+/\d+\)), mean break-even fold rate (n/a|\d+\.\d%) \(reported, no pass bar\)$`
  (this is one line; it is wrapped here only for reading).

### CLI wiring (`src/playtest/cli.ts`, run branch)
- `const bluffs = new BluffCheck();`. In the `runPlaytest` per-hand callback, call `bluffs.add(hand)`.
- Build the seams as today, then add `onBet: (r) => { seams.onBet?.(r); bluffs.onBet(r); }`. A test seam's `onBet`
  still receives every record.
- Before `header += styleReport.text`, add `header += formatBluffReport(bluffs.tallies());`.
- Replay branch: unchanged.

### Re-pinned unit test (not locked)
| File (test) | Change | Why |
|---|---|---|
| `tests/playtest/cli.test.ts` ("…line-up…" test at `:540-552`) | `'Style stats: '` → `'Bluff stats: '` in the two `toContain` strings that follow a `Line-up: soft…\n` line; each change is commented `// TASK-16.6: the bluff block now follows the Line-up line` | The bluff block now sits between Line-up and Style stats (D-1). The assertion keeps its strength. |

Locked acceptance tests that need re-pinning: **none**. Section §3 lists the locked adjacency pins that this placement
leaves true.

### Error handling and configuration
- No new errors or options. `add` tolerates a hand with no records. A record whose style is not in that hand's
  `countedSeatStyles` cannot occur (records come only from counted bot seats), but if one did it would still be counted
  under `record.style`. Division by zero is reported as `n/a`, never `NaN`.

## 6. Behaviour specification

### SPEC-01: one bluff line per seated style with its bluff counts
- Verifies: AC#1, DoD#1
- Behaviour: Given `main(['--hands','1000','--seed','42','--size','6','--lineup','mixed'])` and
  `main(['--hands','1000','--seed','42','--size','6'])` (all-TAG), When each finishes, Then it exits 0 and its output
  has a `Bluff stats: ` header followed directly by one line matching the §5 regex per seated style. The styles are
  exactly those of the run's `Style: ` lines in the same order (Mixed: TAG, Calling station, Maniac, Rock; all-TAG:
  TAG). Each line's continuation-bet, semi-bluff and river bluff counts equal an independent tally made in the test:
  `runPlaytest` with the same options and an `onBet` that collects records, keeping only hands with
  `violations === 0 && final.result !== null` and counting by `record.style` and `record.reason`. The `Style stats:`
  line comes directly after the last bluff line.
- Verification: acceptance `tests/playtest/bluff-report.acceptance.test.ts::AC#1 a seeded playtest prints one bluff line per seated style with its bluff counts`

### SPEC-02: river bluff share
- Verifies: AC#2, DoD#1
- Behaviour: Given a `BluffCheck` whose `onBet` received 10 TAG river records with `action.type 'bet'` (2 with reason
  `river bluff`, 8 `value`) and 1 TAG river `raise` record with reason `value`, followed by `add` of a clean all-TAG
  hand (`playHand(handReplayCode(42, k), 6, 1, k)` with `violations 0`), When `formatBluffReport(check.tallies())`
  prints, Then the TAG line contains `river bluffs 2` and `river bluff share 20.0% (2/10)`. The raise is not counted (A-1).
- Verification: acceptance `tests/playtest/bluff-report.acceptance.test.ts::AC#2 ten river bets with two river bluffs print a 20.0% river bluff share`

### SPEC-03: heads-up continuation-bet rate excludes flops where the opponent bet first
- Verifies: AC#3, DoD#1
- Behaviour: Given 50 real 3-seat all-TAG hands played with `playHand` and a scripted policy (button seat 1 raises
  preflop, seat 2 folds, seat 3 calls; on the flop seat 3 acts first). In 10 hands seat 3 bets the flop. In 28 seat 3
  checks and seat 1 bets. In 12 both check. All later actions check or call. Plus 5 extra hands where seat 2 also calls
  preflop (2 live opponents) and seat 1 bets the flop after checks. When each hand is passed to `BluffCheck.add` and
  the report prints, Then the TAG line reads `heads-up c-bet rate 70.0% (28/40)`.
- Verification: acceptance `tests/playtest/bluff-report.acceptance.test.ts::AC#3 50 heads-up raised flops with 10 opponent leads give a 70.0% c-bet rate`

### SPEC-04: pure-bluff win-without-showdown share and mean break-even fold rate
- Verifies: AC#4, DoD#1
- Behaviour: Given three real clean all-TAG hands. Hands A and B ended by fold and were won by seat S (scripted, e.g.
  S bets and every opponent folds). Hand C ended at showdown. `onBet` receives, before each hand's `add`, one pure
  bluff record for seat S, style TAG: A `continuation-bet bluff` BEFR 0.20, B `river bluff` BEFR 0.25, C `river bluff`
  BEFR 0.15. When the report prints, Then the TAG line contains `pure bluffs won without showdown 66.7% (2/3)` and
  `mean break-even fold rate 20.0%`.
- Verification: acceptance `tests/playtest/bluff-report.acceptance.test.ts::AC#4 three pure bluffs, two won without showdown, print 66.7% and a 20.0% mean break-even fold rate`

### SPEC-05: n/a when a figure has no denominator
- Verifies: AC#5, DoD#1
- Behaviour: Given a `BluffCheck` with one clean all-TAG hand that ended preflop and no records. When the report
  prints, Then the TAG line reads `Bluffs: TAG, continuation-bet bluffs 0, semi-bluffs 0, river bluffs 0, river bluff
  share n/a, heads-up c-bet rate n/a, pure bluffs won without showdown n/a, mean break-even fold rate n/a (reported, no
  pass bar)`. Also, a tally with river bets but no pure bluffs and no spots shows only those figures as `n/a`.
- Verification: acceptance `tests/playtest/bluff-report.acceptance.test.ts::AC#5 a figure with no river bets, heads-up raised flops or pure bluffs reads n/a`

### SPEC-06: Mixed line-up profit figures are reported with no pass bar and never change the exit code
- Verifies: AC#6, DoD#1
- Behaviour: Given `main` runs of Mixed 6-max for 300 hands at seeds 1 to 10 without `--check-styles`. When each
  finishes, Then every one exits 0. Every `Bluffs:` line ends with `mean break-even fold rate <p|n/a> (reported, no
  pass bar)`. At least one run prints a TAG won-without-showdown share below its mean break-even fold rate (the
  prototype has 4 of 10). Also, Given the same 10 runs with `--check-styles` and a `bands` seam of `[0, 100]` for every
  style and stat, Then each exit code is 0 exactly when the output has `Style check: passed` and
  `Invariant violations: 0`, whatever the bluff figures are. Only the `(reported, no pass bar)` marker and the two
  profit figures are asserted on `--check-styles` runs, so later band stories can add band text.
- Verification: acceptance `tests/playtest/bluff-report.acceptance.test.ts::AC#6 Mixed runs mark the profit figures as reported with no pass bar and they never change the exit code`

### SPEC-07: figures in the CLI match an independent computation over a real run
- Verifies: AC#1, AC#2, AC#3, AC#4, DoD#1
- Behaviour: Given the 1,000-hand Mixed run of SPEC-01, When the test recomputes, for each style, river bets, river
  bluffs, heads-up spots and bets, pure bluffs won and the BEFR mean. It uses its own code over the collected records
  and `hand.final.actions` (A-1..A-6 written out independently; no import of `bluff-check.ts` internals). Then each
  printed figure equals `roundStat` of the recomputed value, with matching numerators and denominators. Prototype
  values for TAG: `river bluff share 12.1% (14/116)`, `heads-up c-bet rate 74.0% (57/77)`, `pure bluffs won without
  showdown 26.2% (11/42)`, `mean break-even fold rate 21.6%`. These are illustrative; the test compares with its
  recomputation, not with these constants.
- Verification: acceptance `tests/playtest/bluff-report.acceptance.test.ts::a real Mixed run's bluff figures match an independent recomputation`

### SPEC-08: violating or abandoned hands count for nothing
- Verifies: DoD#1
- Behaviour: Given a `BluffCheck` that buffered 3 records and then `add`s a hand with `violations > 0` (from `playHand`
  with an `onAction` seam that reports a violation), When a clean hand with 1 record is added next, Then the tallies
  hold only the clean hand's record and seats. Given only violating hands, `tallies()` is empty and
  `formatBluffReport` returns `''`.
- Verification: unit `tests/playtest/bluff-check.test.ts::violating hands count nothing and their records are dropped`

### SPEC-09: line-up runs count bot seats only, by their style
- Verifies: DoD#1
- Behaviour: Given a hand whose `lineUp` is user seat 1 plus bots (`TAG`, `Rock`) and records from seats 2 and 3, When
  added, Then `tallies()` has keys `TAG` and `Rock` (bot seats), each record is counted under its own style, and a flop
  where seat 1 (user) made the last preflop raise heads-up and bet adds no spot.
- Verification: unit `tests/playtest/bluff-check.test.ts::line-up hands count bot seats under their style and never the user seat`

### SPEC-10: multiway flops and raisers with no flop action are not spots
- Verifies: DoD#1
- Behaviour: Given hands where (a) the last preflop raiser has 2 live opponents at its first flop action, (b) the hand
  ends preflop, and (c) there is no preflop raise (limped pot), When added, Then `headsUpFlops` stays 0. Given (d) the
  raiser's opponent folds to a flop bet *after* the raiser's first flop action, Then the spot counts (live opponents are
  measured before the raiser's first flop action).
- Verification: unit `tests/playtest/bluff-check.test.ts::only heads-up flops of the last preflop raiser are c-bet spots`

### SPEC-11: win without showdown needs a fold-out won by the bluffer
- Verifies: DoD#1
- Behaviour: Given pure bluff records in (a) a hand ended by fold won by another seat, (b) a hand won at showdown by
  the bluffer, and (c) a hand ended by fold won by the bluffer, When added, Then `pureBluffs` is 3 and `pureBluffsWon`
  is 1. Semi-bluff records add to `semiBluffs` only, not to `pureBluffs` or `breakEvenTotal`.
- Verification: unit `tests/playtest/bluff-check.test.ts::only fold-outs won by the bluffer count as won without showdown`

### SPEC-12: figures and formatting
- Verifies: DoD#1
- Behaviour: Given tallies, When `bluffFigures` / `formatBluffReport` run, Then 2/3 prints `66.7%`, 1/8 prints `12.5%`,
  0/5 prints `0.0% (0/5)`, a zero denominator prints `n/a`, never `NaN`. Lines follow `STYLE_ORDER` whatever the
  insertion order. An empty map gives `''`.
- Verification: unit `tests/playtest/bluff-check.test.ts::figures round to one decimal, read n/a on zero denominators and print in style order`

### SPEC-13: replay mode and other report lines are unchanged
- Verifies: DoD#1, DoD#2
- Behaviour: Given `main(['--replay-code', VALID_CODE, '--size', '3', '--lineup', 'mixed'])`, When it finishes,
  Then its output has no `Bluff stats:` or `Bluffs:` line. The re-pinned `toContain` strings (D-5) pass with
  `Bluff stats: `. Every other existing `tests/playtest/**` test, locked or not, passes unedited, including
  `check-styles`, `bot-results`, `invariants` and `playtest` acceptance tests.
- Verification: unit `tests/playtest/cli.test.ts::replay mode prints no bluff block`

### SPEC-14: lint, typecheck, full suite, coverage and CI
- Verifies: DoD#2, DoD#3, DoD#8
- Behaviour: Given the change, When `npm run lint`, `npm run typecheck` and `npm test` run, Then all exit 0 with zero
  errors. This includes the golden-spot suite and the coverage thresholds (`vite.config.ts:34-37`: 70% overall, 90% lines
  for `src/playtest/**`), with `src/playtest/bluff-check.ts` ≥ 90% lines. The CI workflow on `doit/TASK-16.6` is
  green.
- Verification: command `npm run lint && npm run typecheck && npm test`

### SPEC-15: no long runs in the normal suite; Mixed check-styles run recorded
- Verifies: DoD#4, DoD#5
- Behaviour: Given the new tests, When `npm test` runs, Then no new test plays more than 1,000 hands per run (SPEC-06
  uses 10 × 300 + 10 × 300). The new acceptance file finishes in under 30 s locally, and nothing is added to
  `test:slow`. Given `npm run -s playtest -- --hands 100000 --seed 42 --size 6 --lineup mixed --check-styles`, When it
  finishes, Then it exits 0 with `Style check: passed` and 0 violations. Its `Style:` lines and user BB/100 equal the
  TASK-16.5 after-figures (TAG 18.8 / 14.4 / 63.2, Station aggr 16.6, Maniac 81.2, Rock 49.1, user 1.58 BB/100;
  `doit/TASK-16.5/build-log.md:22-27`), which proves bot play did not change. Its bluff lines are recorded in
  `doit/TASK-16.6/build-log.md` and the story document.
- Verification: command `npm run -s playtest -- --hands 100000 --seed 42 --size 6 --lineup mixed --check-styles`

### SPEC-16: no UI, network or stored-data change; docs published
- Verifies: DoD#6, DoD#7, DoD#9
- Behaviour: Given the branch diff against base `dfe1f421`, When listed, Then the changed files are only
  `src/playtest/**`, `tests/playtest/**`, `docs/stats/style-stats.md` and `doit/TASK-16.6/**`. That means no UI, no
  review text (DoD#6 does not apply: no Playwright test is needed), no network code and no storage or hand-record
  format change. `docs/stats/style-stats.md` defines the bluff figures (A-1..A-4, `n/a`, "reported, no pass bar").
  The story document is published to Backlog.md.
- Verification: command `git diff --name-only dfe1f421...HEAD`

## 7. Edge cases
- Empty run (every hand violates): no block (SPEC-08, A-8; `invariants.acceptance` stays true, SPEC-13).
- Style seated but never bets: a line with zero counts and `n/a` (SPEC-05).
- Zero denominators: `n/a`, never `NaN` (SPEC-05, SPEC-12).
- Opponent bets before the raiser's turn: excluded from both counts (SPEC-03).
- Multiway flop, limped pot, hand over before the flop, raiser all-in preflop (no flop action): not a spot (SPEC-10).
  All-in preflop is possible with carried-over short stacks and in sit-and-go.
- River raises: not in the share's denominator (SPEC-02).
- Pure bluff in a hand lost, won at showdown, or won by fold: only the last counts as won (SPEC-11).
- User seat in line-up runs: never counted (SPEC-09).
- Test seams with their own `onBet`: still receive every record (CLI wiring; SPEC-01's independent tally uses
  `runPlaytest` directly).
- Sit-and-go runs: tallied the same way; the sit-and-go lines stay after the summary (unchanged code path).
- Concurrency, interruption, permissions: N/A (a single-process synchronous CLI run).

## 8. Security considerations
- Trust boundaries: none new. The CLI's argv parsing is unchanged, and the figures come from harness data in the same
  process.
- No authn/authz, secrets, injection, network, storage or new dependencies.
- Randomness: none added. The tally only observes seeded play and never draws from a generator, so replays and seeds
  are unaffected (REQ-110.8).
- `BetRecord` stays harness-only (REQ-110.11). `bluff-check.ts` lives in `src/playtest`, which app code may not import
  (the lint boundary, `tests/toolchain/bot-import-gaps.acceptance.test.ts:225`).

## 9. Non-functional
- Run time: no measurable cost. Prototype all-TAG 20,000 hands: 19.1 s with `onBet` against 19.6 s without (noise).
  The 100,000-hand throughput budget (`tests/playtest/throughput.acceptance.test.ts`, 60 min) is unaffected.
- Memory: O(styles) tallies plus one hand's buffered records, so memory stays O(1) in hands, as `runPlaytest`
  requires (`src/playtest/runner.ts:403`).
- Determinism: same seed and options give byte-identical output (existing `playtest.acceptance` AC#3 and
  `check-styles.acceptance:137` cover the new lines).
- Test time: the new acceptance file takes under 30 s (about 2 s per 1,000-hand Mixed run, about 0.7 s per 300-hand run).

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run -s playtest -- --hands 1000 --seed 42 --size 6 --lineup mixed`
- New tests: `tests/playtest/bluff-report.acceptance.test.ts` → SPEC-01..SPEC-07 (locked after the first green build);
  `tests/playtest/bluff-check.test.ts` → SPEC-08..SPEC-12; `tests/playtest/cli.test.ts` → SPEC-13 (plus the D-5
  re-pin). Commands: SPEC-14, SPEC-15, SPEC-16.
- Judge end-to-end:
  1. Run `npm run -s playtest -- --hands 20000 --seed 42 --size 6` and confirm the TAG line reads
     `continuation-bet bluffs 2000, semi-bluffs 754, river bluffs 435, river bluff share 10.9% (435/3976), heads-up
     c-bet rate 74.9% (4908/6551)`, matching TASK-16.5's independent figures.
  2. Run the Mixed command above and check four `Bluffs:` lines in style order, all ending `(reported, no pass bar)`, with
     exit 0.
  3. Run the 100,000-hand Mixed `--check-styles` command (SPEC-15) and compare it with TASK-16.5's figures.
  Run `npm test` and any other suite strictly one at a time.

## 11. Open questions
None. Q-1 answered (auto-accepted, recommended): a `Bluff stats:` definitions line, then one `Bluffs: <style>, …`
line per seated style in `STYLE_ORDER`, between the Table/Line-up lines and `Style stats:`; `n/a` for empty
denominators; every line marked `(reported, no pass bar)` (D-1, §5 "Output format"). No locked test changes; only the
two unlocked `toContain` strings in `tests/playtest/cli.test.ts` are re-pinned (D-5).

## 12. Clarifications log
See `doit/TASK-16.6/qa.md`.
