# Spec: TASK-16.12 — TAG pure bluffs pay for themselves

Status: READY (locked by autopilot 2026-12-15; no user approval)
Task: TASK-16.12 · Parent/epic: TASK-16 · Requirements: REQ-112 (.1, .2) · Dream: bot-bluffing

## 1. Summary
The playtest already prints, per style, the share of pure bluffs that won without a showdown and their mean
break-even fold rate, always marked `(reported, no pass bar)` (TASK-16.6). This story makes REQ-112.1 a pass bar.
On an all-TAG 6-max cash `--check-styles` run, the TAG line is marked as judged. If TAG's share is below the mean,
the run prints an `Outside band:` line and exits 1. Mixed and every other run keep the figures as reported only
(REQ-112.2). Bot behaviour does not change. Measured today: share 36.8% / 36.4% / 36.4% against a mean of 17.9% on
seeds 42 / 7 / 1234 at 100,000 hands (margin about 18.5 points). No TAG re-tune is needed (§3).

## 2. Scope
- In scope:
  - `src/playtest/bluff-check.ts`: an optional `pureBluffProfit` flag on a judged-style entry; a new
    `judgePureBluffProfit(tallies, judged)` that returns the REQ-112.1 failure line; the judged TAG `Bluffs:` line
    ends with the pass-bar suffix instead of `(reported, no pass bar)` (D-1, D-2, Q-1).
  - `src/playtest/cli.ts`: the all-TAG 6-max cash `--check-styles` judged entry for TAG gets
    `pureBluffProfit: true`; `judgePureBluffProfit` joins the check-mode `extraOutside` list; the `--check-styles`
    help clause names REQ-112.1 (Q-1).
  - Tests (§10): a new fast acceptance file, unit tests, one re-pin in a locked test (`tag-bluff-profile`, owner
    TASK-16.7) and two help-line re-pins in the unit `cli.test.ts`.
  - `docs/stats/style-stats.md`: the bluff-figures paragraph (`:108`) and the sentence "The all-TAG pass bar comes
    with TASK-16.12." (`:128`) describe the pass bar.
  - Record in the story document: the all-TAG 100,000-hand figures for seeds 42, 7 and 1234, and the TAG profit
    figures of one Mixed 6-max 100,000-hand `--check-styles` run (seed 42) for REQ-112.2.
- Not doing:
  - Any change to TAG (or other) bot behaviour, `tag.json`, bluff rules, ranges or advice. Today's margin is about
    18.5 points (§3), so no re-tune.
  - A new 100,000-hand test, or any change to `test:slow` (A-3).
  - A pass bar for any style other than TAG, or on any run other than all-TAG 6-max cash `--check-styles` (A-1).
  - Changing how the two figures are computed (`BluffCheck.add`, `bluffFigures`), the `Bluff stats:` header, or the
    figure text on the `Bluffs:` line before the suffix.
  - Changes to the bluff audit, the Rock / Calling station limits, REQ-111 bands, CI, tooling, UI, storage or e2e.
- Scope budget: files=7, lines=380   (code ≈ 45; new acceptance test ≈ 210; unit tests ≈ 60; re-pins ≈ 15;
  docs ≈ 15)

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | The pass bar applies to exactly the runs where TAG's REQ-111.1 bands are judged: `--check-styles`, `--size 6`, `--game cash`, no `--lineup` (`src/playtest/cli.ts:525-528`), at any `--hands`. Like the bands, a short run can in theory fail from sample noise; the help text already says so. | yes | REQ-112.1 is stated for the same run as REQ-111.1; one rule for "judged all-TAG run" | Judge only when `--hands ≥ 100000` (a new special case nothing else uses) |
| A-2 | The comparison uses the printed one-decimal values: pass when `round1(share) ≥ round1(mean)`; equal passes. `n/a` (no pure bluffs) fails. | yes | Matches how bands are judged (`roundStat`, `n/a` is outside: `src/playtest/bluff-check.ts:166-167, 183`), so the verdict matches what the reader sees. AC#2 (19.9% vs 20.0%) fails either way | Compare unrounded values |
| A-3 | AC#1 needs no new 100,000-hand test. It is covered by (a) the locked slow test `tag-bluff-profile.acceptance.test.ts::AC#1 AC#2 all-TAG 6-max 100,000 hands…`, which runs this exact command (seed 42) and requires exit 0, `Style check: passed` and no `Outside band:` line; after this story a missed pass bar adds an `Outside band:` line there, and the re-pinned `tagBluffLine` (`:56`) requires the pass-bar suffix; (b) a fast 2,000-hand acceptance test (SPEC-01); (c) the Judge's CLI runs for seeds 42, 7 and 1234 (SPEC-07). `test:slow` is unchanged (five 100,000-hand tests). | yes | Standing rule: slow tests opt-in, keep the slow group lean | A new slow test (+≈100-190 s alone, 600 s timeout) |
| A-4 | The AC#2 end-to-end test forces a failure with a policy seam that keeps every action but records each pure bluff's break-even fold rate as 0.99 (and its fold chance as 1). The bluff audit then also reports record mismatches; the test checks that the REQ-112.1 line is among the `Outside band:` lines and that the run exits 1, not that it is the only failure. The exact "only this line" check is the unit test (SPEC-02). | yes | The won-without-showdown share cannot be lowered without changing play; the audit recomputes break-even from the hand log (`src/playtest/bluff-audit.ts:121, 131-137`) | A threshold knob in `STYLE_BANDS` used only by tests (product data for a test) |

## 3. Current system
- Figures already exist. `BluffTally.pureBluffs` / `pureBluffsWon` / `breakEvenTotal`
  (`src/playtest/bluff-check.ts:27-32`) are counted in `BluffCheck.add` (`:99-106`):
  - **Pure bluff** = a bet record whose `reason` is `'continuation-bet bluff'` or `'river bluff'` and whose action is
    a bet or raise. Semi-bluffs are not pure bluffs. This matches the glossary in
    `dreams/bot-bluffing/requirements.md:20` ("A bluff with an Air hand: a continuation-bet bluff or a river
    bluff"). A river bluff may hold Air or a missed draw (REQ-110), and it counts as pure either way.
  - **Won without showdown** = the hand's result `endedBy === 'fold'` and the bluffer's seat is among the winners of
    any award (`:102-105`). Each bluff counts on its own, so a hand with a c-bet bluff and a river bluff by the same
    seat counts twice.
  - **Break-even fold rate** of one bluff = `record.breakEvenFoldRate` = bet ÷ (pot + bet)
    (`src/bots/bluff.ts:83`; glossary `requirements.md:28`). The **mean** is `breakEvenTotal ÷ pureBluffs`.
  - `bluffFigures` (`:56-63`) gives both as percents, `null` when there are no pure bluffs.
- Printed text (`formatBluffReport`, `:239-269`), on every run except replay, one `Bluffs:` line per seated style:
  `…, pure bluffs won without showdown 36.8% (4483/12192), mean break-even fold rate 17.9% (reported, no pass bar)`.
  Bands get ` (band lo-hi%)` from the `judged` map (`:249-251`).
- Judging: `JudgedBluffBands` (`:142-145`) maps style → bands. `judgeBluffBands` (`:162-182`) returns
  `Outside band: …` lines. The CLI builds `judged` (`src/playtest/cli.ts:525-531`): TAG on an all-TAG 6-max cash
  check run, the Maniac on a Mixed 6-max cash check run. It passes the `Outside band:` lines to
  `formatStyleReport` as `extraOutside` (`:538-543`). These print after the style `Outside band` lines, fail the
  check (`src/playtest/style-check.ts:242-248`), and make `main` return 1 (`cli.ts:571`).
- Help text: `USAGE` `--check-styles` clause (`src/playtest/cli.ts:76`); pinned verbatim by the unit test
  `tests/playtest/cli.test.ts:116, 635`.
- Docs: `docs/stats/style-stats.md:95-108` (figures, "Every line ends with `(reported, no pass bar)`") and `:128`
  ("The all-TAG pass bar comes with TASK-16.12.").
- Tests that pin `(reported, no pass bar)`:
  - `tests/playtest/tag-bluff-profile.acceptance.test.ts:56` (locked, TASK-16.7). Its `tagBluffLine` helper is
    used only on all-TAG 6-max cash `--check-styles` runs (`:69, 126, 134, 151, 160`), so every use becomes a judged
    line. **Re-pin needed.**
  - `tests/playtest/bluff-report.acceptance.test.ts:20, 274, 281, 289, 303` (locked, TASK-16.6): all-TAG without
    `--check-styles`, `formatBluffReport` without a judged map, and Mixed runs. None is a judged all-TAG run, so they
    are unchanged.
  - `tests/playtest/maniac-bluff-profile.acceptance.test.ts:51` (Mixed): unchanged.
  - `tests/playtest/bluff-check.test.ts:300-303, 325` (unit): no `pureBluffProfit` in the maps they pass, so they
    are unchanged.
- Line-order constraints: `tests/playtest/bluff-audit.acceptance.test.ts:153` (locked) requires the line right after
  `Style: TAG, …` on a 300-hand all-TAG check run to be `Bluff audit: …`. So the pass bar adds no `extraLines`
  line. The `Bluffs:` block must still be followed directly by `Style stats:` (`tag-bluff-profile:49`,
  `bluff-report:105`).
- **Spec-time measurements** (current HEAD `3ec0eff9`, `npm run playtest -- --hands N --seed S --size 6
  --check-styles`, run one at a time):

  | Hands | Seed | Won without showdown | Mean break-even | Margin | Exit | Notes |
  |---|---|---|---|---|---|---|
  | 100,000 | 42 | 36.8% (4483/12192) | 17.9% | +18.9 | 0 | ≈ 101 s; river share 11.0%, HU c-bet 74.3%, TAG 21.0 / 16.0 / 61.7 |
  | 100,000 | 7 | 36.4% (4410/12106) | 17.9% | +18.5 | 0 | river share 10.6%, HU c-bet 74.3% |
  | 100,000 | 1234 | 36.4% (4475/12304) | 17.9% | +18.5 | 0 | river share 10.8%, HU c-bet 74.8% |
  | 2,000 | 42 | 40.2% (106/264) | 17.2% | +23.0 | 0 | used by locked `tag-bluff-profile` fast tests |
  | 1,000 | 42 | 45.0% (59/131) | 17.2% | +27.8 | 0 | |
  | 300 | 42 | 47.5% (19/40) | 17.2% | +30.3 | 0 | used by locked `bluff-audit` |
  | 50 | 42 | 37.5% (3/8) | 17.9% | +19.6 | 0 | |

  The bar holds with a wide margin on every measured run, so the "re-tune TAG" risk does not arise.
- Scratch prototype (separate worktree of `3ec0eff9`: `pureBluffProfit` flag, `judgePureBluffProfit` in
  `extraOutside`, judged suffix changed; help text not changed): full `npx vitest run` (≈ 100 s): 1 failure in
  2,343 tests, exactly `tag-bluff-profile.acceptance.test.ts::AC#3 an all-TAG 6-max --check-styles run prints an
  Outside band line…` on the `tagBluffLine` suffix check (`:56`). With `:56` re-pinned to the new suffix,
  `tag-bluff-profile` and `bluff-audit` pass (12 passed, 1 slow skipped). The help-clause change will also re-pin
  the unit `cli.test.ts:116, 635` (known, TASK-16.7 D-4 did the same). Worktree removed afterwards.
- Existing code to reuse:
  - `src/playtest/bluff-check.ts` → `bluffFigures`, `roundStat`, `figure` (`n%` + `(part/whole)` text),
    `valueText`, `STYLE_ORDER`, `JudgedBluffBands`, `EMPTY_BLUFF_TALLY`.
  - `src/playtest/style-check.ts` → `formatStyleReport(…, extraOutside)` for failing the check; no new plumbing.
  - `src/playtest/runner.ts:206` → `defaultPolicyFactory` (all-TAG policies that call the decision sink) to wrap in
    the AC#2 seam (A-4); `src/playtest/policy.ts` `seatStylesPolicyFactory` is not needed.
  - `tests/playtest/tag-bluff-profile.acceptance.test.ts:24-58` and
    `tests/playtest/rock-bluff-profile.acceptance.test.ts:31-37` → `capture`, `bandsWith`/`wideBands`,
    `bluffLines`, `outsideLines` patterns (copied: test files don't export).
  - `tests/playtest/bluff-report.acceptance.test.ts:286-322` → the Mixed seeds 1..10 / 300-hand loop that finds a
    run with TAG's share below its mean.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | The pass bar is a per-style flag `pureBluffProfit?: true` on a `JudgedBluffBands` entry, set by the CLI for TAG on the all-TAG judged run. It is not a field of `STYLE_BANDS`. | Put it in `StyleBands` / `STYLE_BANDS.TAG` | It is not a band. Tests that pass their own band table (`bandsWith`, `wideBands`) still get the REQ-112.1 check, as the real CLI does | no | n/a |
| D-2 | Failure line: `Outside band: TAG pure bluffs won without showdown <share> (<won>/<pure>), must be at least the mean break-even fold rate <mean> (REQ-112.1)`, with `n/a` for missing values (then no counts). It goes after the bluff-band lines and before the forbidden-bluff and audit lines. | A new `Bluff profit:` prefix | Every check failure already starts `Outside band:`, and locked tests count them with that prefix | yes | Q-1 option (a), auto-accepted (recommended), not a user decision |
| D-3 | On the judged run the TAG `Bluffs:` line ends `mean break-even fold rate 17.9% (REQ-112.1 pass bar: won without showdown must be at least the mean)` instead of `(reported, no pass bar)`. All other lines keep `(reported, no pass bar)`. Re-pin `tag-bluff-profile.acceptance.test.ts:56` (locked, TASK-16.7) to that suffix. | (b) keep `(reported, no pass bar)` on every line and add nothing (zero re-pins, but the judged line would say "no pass bar" while one applies) | AC#1 "prints both figures" is met by the existing line; the suffix must not contradict the verdict | yes | Q-1 option (a), auto-accepted (recommended), not a user decision |

## 5. Design

### Files to create / modify
- `src/playtest/bluff-check.ts` — `pureBluffProfit` flag, `judgePureBluffProfit`, judged suffix.
- `src/playtest/cli.ts` — set the flag for TAG on the all-TAG judged run; add to `extraOutside`; help clause.
- `tests/playtest/tag-bluff-profit.acceptance.test.ts` — new: SPEC-01, SPEC-03, SPEC-04, SPEC-05, SPEC-06.
- `tests/playtest/bluff-check.test.ts` — unit: SPEC-02, SPEC-08.
- `tests/playtest/tag-bluff-profile.acceptance.test.ts` — re-pin `:56` only (locked test, owner TASK-16.7; already
  unlocked under TASK-16.7 for Q-1 (a), auto-accepted (recommended), not a user decision; it is re-locked after the build).
- `tests/playtest/cli.test.ts` — help-line strings `:116`, `:635` (unit, not locked).
- `docs/stats/style-stats.md` — bluff figures paragraph and the TASK-16.12 sentence.

### Components, interfaces and data
```ts
// src/playtest/bluff-check.ts
/** Bands per judged style; a style missing from the map, or a band left undefined, is not judged.
 *  pureBluffProfit: judge REQ-112.1 (won without showdown ≥ mean break-even fold rate) for that style. */
export type JudgedBluffBands = ReadonlyMap<
  StyleName,
  Pick<StyleBands, 'riverBluffShare' | 'headsUpCbetRate'> & { readonly pureBluffProfit?: true }
>;

/** For each style in STYLE_ORDER with a tally and `pureBluffProfit` set: the D-2 line when
 *  round1(won) < round1(mean) or either is n/a; [] otherwise. */
export function judgePureBluffProfit(
  tallies: ReadonlyMap<StyleName, BluffTally>,
  judged: JudgedBluffBands,
): string[];

// formatBluffReport: the line's last part is
//   `mean break-even fold rate ${mean} ${judged.get(style)?.pureBluffProfit === true ? PASS_BAR : REPORTED}`
// PASS_BAR = '(REQ-112.1 pass bar: won without showdown must be at least the mean)'
// REPORTED = '(reported, no pass bar)'
```
```ts
// src/playtest/cli.ts (the judged map, :526-531)
judgedRun && lineUpName === undefined
  ? new Map([['TAG', { ...bands.TAG, pureBluffProfit: true }]])
  : …                                   // Mixed / other runs unchanged (no flag)
// extraOutside order:
[...judgeBluffBands(t, judged), ...judgePureBluffProfit(t, judged),
 ...judgeForbiddenBluffs(t), ...judgeForbiddenBluffs(t, NO_BLUFFS), ...(checking ? auditLines.violations : [])]
```
Help clause (`USAGE`, `--check-styles`): after "…are inside their REQ-111 bands," insert
"and TAG's pure bluffs on an all-TAG 6-max cash run win without a showdown at least as often as their mean
break-even fold rate (REQ-112.1)," and change "(REQ-027, REQ-111)" to "(REQ-027, REQ-111, REQ-112)". Nothing else in
the help changes.

### Rules and algorithms
- `won = roundStat(bluffFigures(t).wonWithoutShowdown)`, `mean = roundStat(bluffFigures(t).meanBreakEvenFoldRate)`.
- Fail when `won === null || mean === null || won < mean`. Pass when `won ≥ mean`.
- Worked examples (TAG, `pureBluffProfit` set):
  - pure 1000, won 199, breakEvenTotal 200 → 19.9% vs 20.0% → `Outside band: TAG pure bluffs won without showdown
    19.9% (199/1000), must be at least the mean break-even fold rate 20.0% (REQ-112.1)` (AC#2).
  - pure 1000, won 200, breakEvenTotal 200 → 20.0% vs 20.0% → pass (`[]`).
  - pure 0 → `Outside band: TAG pure bluffs won without showdown n/a, must be at least the mean break-even fold rate
    n/a (REQ-112.1)`.
  - Same tallies without the flag (Mixed, 3 seats, no `--check-styles`, Sit & Go) → `[]`, suffix
    `(reported, no pass bar)`.
- Exit code: unchanged rule `summary.violations > 0 || !stylesPassed || sngProblems > 0 ? 1 : 0`; a REQ-112.1 line is
  an `extraOutside` line, so `Style check: failed` and exit 1.

### Error handling and configuration
- No new options, errors or defaults. `n/a` fails (A-2).

## 6. Behaviour specification

### SPEC-01: all-TAG check run prints both figures as a pass bar and passes
- Verifies: AC#1, DoD#1
- Behaviour: Given `--hands 2000 --seed 42 --size 6 --check-styles` (all TAG, cash), When `main` runs it, Then the
  `Bluffs: TAG, …` line ends `pure bluffs won without showdown <W>% (<a>/<b>), mean break-even fold rate <M>%
  (REQ-112.1 pass bar: won without showdown must be at least the mean)`, `<W> ≥ <M>` (measured 40.2 vs 17.2), `b > 0`,
  no line contains `(REQ-112.1)` as a failure, `Style check: passed`, and exit 0. The help text names REQ-112.1.
- Verification: acceptance `tests/playtest/tag-bluff-profit.acceptance.test.ts::AC#1 an all-TAG 6-max check run prints the pure-bluff share and mean as a REQ-112.1 pass bar and exits 0`

### SPEC-02: the judge fails 19.9% against 20.0% and passes the edge
- Verifies: AC#2, DoD#1
- Behaviour: Given TAG tallies with `pureBluffProfit` set, When `judgePureBluffProfit` judges pure 1000 / won 199 /
  breakEvenTotal 200, Then it returns exactly `['Outside band: TAG pure bluffs won without showdown 19.9% (199/1000),
  must be at least the mean break-even fold rate 20.0% (REQ-112.1)']`; won 200 → `[]`; pure 0 → the `n/a` line of §5;
  and `formatStyleReport(…, check=true, …, extraOutside=<that line>)` gives `passed: false` and `Style check: failed`.
- Verification: unit `tests/playtest/bluff-check.test.ts::judgePureBluffProfit fails 19.9% against a 20.0% mean, passes at equal and fails n/a`

### SPEC-03: a failing all-TAG run prints the REQ-112.1 line and exits 1
- Verifies: AC#2
- Behaviour: Given the SPEC-01 argv and a `makePolicy` seam wrapping `defaultPolicyFactory(6)` that plays the same
  actions but sinks each continuation-bet or river bluff trace with `breakEvenFoldRate: 0.99, foldChance: 1` (A-4),
  When `main` runs it, Then the TAG line shows `mean break-even fold rate 99.0%`, the output contains
  `Outside band: TAG pure bluffs won without showdown <W>% (<a>/<b>), must be at least the mean break-even fold rate
  99.0% (REQ-112.1)` with `<W>`, `<a>`, `<b>` equal to the TAG line's values, `Style check: failed`, and exit 1.
- Verification: acceptance `tests/playtest/tag-bluff-profit.acceptance.test.ts::AC#2 an all-TAG check run whose share is below the mean prints a REQ-112.1 line and exits 1`

### SPEC-04: Mixed runs report the figures only, even when the share is below the mean
- Verifies: AC#3, DoD#1
- Behaviour: Given Mixed 6-max cash `--check-styles` runs of 300 hands, seeds 1..10, with every VPIP/PFR/aggression
  band `[0, 100]` and no bluff bands, When each finishes, Then every `Bluffs:` line ends `(reported, no pass bar)`, no
  line contains `(REQ-112.1)`, and the exit code is 0 exactly when `Style check: passed` and `Invariant violations: 0`
  print; at least one seed has TAG's printed share below its printed mean, and that run exits 0.
- Verification: acceptance `tests/playtest/tag-bluff-profit.acceptance.test.ts::AC#3 a Mixed check run with TAG's share below the mean reports the figures only and exits 0`

### SPEC-05: other runs are not judged
- Verifies: AC#3
- Behaviour: Given all-TAG runs of 300 hands seed 42 (a) without `--check-styles` at `--size 6`, (b) `--size 3
  --check-styles`, (c) `--game sng --check-styles` (50 hands), When each finishes, Then every `Bluffs:` line ends
  `(reported, no pass bar)` and no line contains `(REQ-112.1)`.
- Verification: acceptance `tests/playtest/tag-bluff-profit.acceptance.test.ts::REQ-112.1 is judged only on all-TAG 6-max cash check runs`

### SPEC-06: the 100,000-hand run stays opt-in
- Verifies: DoD#4
- Behaviour: Given `package.json`, Then `test:slow` still starts with `TLH_SLOW_TESTS=1 ` and lists
  `tests/playtest/tag-bluff-profile.acceptance.test.ts`, `test` does not mention `TLH_SLOW_TESTS`, and the new file
  has no 100,000-hand run.
- Verification: acceptance `tests/playtest/tag-bluff-profit.acceptance.test.ts::the 100,000-hand pass-bar run is the opt-in TAG bluff profile test`

### SPEC-07: real 100,000-hand all-TAG runs pass on three seeds
- Verifies: AC#1, DoD#5
- Behaviour: Given `npm run -s playtest -- --hands 100000 --seed <S> --size 6 --check-styles` for S = 42, 7, 1234,
  When each finishes, Then each exits 0, prints `Style check: passed`, no `Outside band:` line, and a TAG line ending
  in the pass-bar suffix with share ≥ mean (expected 36.8 / 36.4 / 36.4 vs 17.9). The locked slow test
  `tag-bluff-profile.acceptance.test.ts::AC#1 AC#2 all-TAG 6-max 100,000 hands…` also passes (`npm run test:slow`).
  The builder records these figures and the Mixed seed-42 TAG profit figures (REQ-112.2) in the story document.
- Verification: command `npm run -s playtest -- --hands 100000 --seed 42 --size 6 --check-styles` (then `--seed 7`, `--seed 1234`, one at a time)

### SPEC-08: the judged suffix appears only with the flag
- Verifies: AC#1, AC#3
- Behaviour: Given one TAG tally, When `formatBluffReport` runs with a judged map whose TAG entry has
  `pureBluffProfit: true`, Then the TAG line ends `(REQ-112.1 pass bar: won without showdown must be at least the
  mean)`; with the same entry without the flag, or with the flag on another style only, it ends `(reported, no pass
  bar)`. `judgePureBluffProfit` with no flag returns `[]` even when the share is below the mean.
- Verification: unit `tests/playtest/bluff-check.test.ts::formatBluffReport marks only flagged styles with the REQ-112.1 pass bar`

### SPEC-09: help text and quality gates
- Verifies: DoD#2, DoD#3, DoD#7, DoD#8, DoD#9, DoD#6
- Behaviour: Given the change, Then `npm run playtest -- --help` shows the §5 help clause (unit `cli.test.ts`
  re-pinned at `:116`, `:635`); `npm run lint`, `npm run typecheck` and `npm test` (with coverage thresholds and the
  golden-spot suite) pass; no network request, storage format or UI text changes (DoD#6, DoD#7: no review text, no
  Playwright needed); CI is green on the branch; the story document is published to Backlog.md.
- Verification: command `npm run lint && npm run typecheck && npm test`

## 7. Edge cases
- No pure bluffs on a judged run (tiny `--hands`): `n/a` fails (A-2, SPEC-02). Such runs already fail the river/c-bet
  bands with `n/a`.
- Share equal to the mean after rounding: passes (SPEC-02).
- Violating or abandoned hands: count nothing, unchanged (`BluffCheck.add`, `:88-89`).
- Mixed, 3 seats, other sizes, per-seat lists, Sit & Go, no `--check-styles`, replay mode: not judged (SPEC-04,
  SPEC-05; replay prints no bluff block).
- Bands seam (`main(…, bands)`): the flag does not come from `bands`, so tests with custom tables still judge REQ-112.1
  (D-1). Every such locked run measured passes with a margin of 19+ points (§3).
- Concurrency, permissions, interruption, dependency failure: N/A (single-process CLI, no I/O beyond stdout).

## 8. Security considerations
- No new input: the flag is set in code from already validated options. No authn/authz, secrets, injection, logs of
  sensitive data, network requests, dependencies or randomness changes. N/A.

## 9. Non-functional
- Run time: judging adds one pass over at most four tallies per run; no measurable change to the ≈ 101 s
  100,000-hand all-TAG run. The new acceptance file runs about ten short CLI runs (≈ 2,000 + 300×13 hands), well
  under its 240 s timeouts. `test:slow` runtime is unchanged.

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run -s playtest -- --hands 100000 --seed 42 --size 6 --check-styles`
- New tests: `tests/playtest/tag-bluff-profit.acceptance.test.ts` → SPEC-01, SPEC-03, SPEC-04, SPEC-05, SPEC-06
  (locked after the first green build; fast, 240 s timeout each like the sibling files). `tests/playtest/bluff-check.test.ts`
  → SPEC-02, SPEC-08.
- Re-pins (same check count, no assertion removed or loosened):

  | File:line | Owner | Locked? | Change | Why |
  |---|---|---|---|---|
  | `tests/playtest/tag-bluff-profile.acceptance.test.ts:56` | TASK-16.7 | yes; unlocked under TASK-16.7 for this story | expected suffix `(reported, no pass bar)` → `expect(line).toMatch(/\(REQ-112\.1 pass bar: won without showdown must be at least the mean\)$/);` with a `// TASK-16.12 (Q-1):` comment; nothing else in that file | Q-1 option (a), auto-accepted (recommended), not a user decision |
  | `tests/playtest/cli.test.ts:116` | unit (no owner lock) | no | help string gains the §5 REQ-112.1 clause and "(REQ-027, REQ-111, REQ-112)" | Q-1 option (a), auto-accepted (recommended), not a user decision |
  | `tests/playtest/cli.test.ts:635` | unit (no owner lock) | no | same help string | Q-1 option (a), auto-accepted (recommended), not a user decision |
- Judge end-to-end (one at a time, foreground, never two heavy runs together):
  1. SPEC-07: the run command for seeds 42, 7 and 1234 → exit 0, pass-bar suffix, share ≥ mean, no `Outside band:`.
  2. `npx vitest run tests/playtest/tag-bluff-profit.acceptance.test.ts tests/playtest/bluff-check.test.ts tests/playtest/tag-bluff-profile.acceptance.test.ts`.
  3. `npm run -s playtest -- --hands 2000 --seed 42 --size 6 --lineup mixed --check-styles` → TAG line ends
     `(reported, no pass bar)`, no `(REQ-112.1)` line.
  4. `npm run -s playtest -- --help` shows the REQ-112.1 clause.

## 11. Open questions
None open. Q-1 (user-visible playtest text) is resolved as option (a), auto-accepted (recommended), not a user decision: the judged all-TAG TAG `Bluffs:` line
ends `(REQ-112.1 pass bar: won without showdown must be at least the mean)`; a miss adds the D-2 `Outside band:` line;
the help clause gains the §5 REQ-112.1 sentence and "(REQ-027, REQ-111, REQ-112)". Re-pins as listed in §10.

## 12. Clarifications log
See `doit/TASK-16.12/qa.md`.
