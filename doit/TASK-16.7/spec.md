# Spec: TASK-16.7 — TAG meets its bluff profile and keeps its bands and strength

Status: READY (approved 2026-12-15)
Task: TASK-16.7 · Parent/epic: TASK-16 · Requirements: REQ-111 (REQ-111.1, .6, .7, .8) · Dream: bot-bluffing

## 1. Summary
TAG already bluffs with all three rules (TASK-16.1/16.3/16.4/16.5), and the playtest prints its bluff figures
(TASK-16.6), but nothing judges them. This story gives TAG's two REQ-111.1 figures (river bluff share 8–20%,
heads-up c-bet rate 60–80%) bands on all-TAG 6-max cash `--check-styles` runs, so the run prints each figure with its band,
prints an `Outside band` line and exits 1 when one is missed (REQ-111.8), and records that the current `tag.json`
values already meet every band of AC#1, #2, #4 and #6 (spec-time measurements, §3). The spec-time prototype showed
that the former AC#7 (3-seat all-TAG aggression above 65) cannot be reached by any `tag.json` bluff setting. By
Q-1 (user-approved) AC#7 now asks for TAG aggression inside its REQ-027 band 45-66 at 3 seats, and the locked
3-seat test's `> 65` check is re-pinned to `>= 45`.

## 2. Scope
- In scope:
  - `src/playtest/style-check.ts`: optional `riverBluffShare` and `headsUpCbetRate` bands on `StyleBands`;
    `STYLE_BANDS.TAG` gets `[8, 20]` and `[60, 80]` (D-2). `formatStyleReport` takes an optional list of extra
    `Outside band` lines that it prints with its own and counts in its verdict (D-3).
  - `src/playtest/bluff-check.ts`: `judgeBluffBands` (new) and a `formatBluffReport` that prints a band after a
    judged figure (D-3, §5).
  - `src/playtest/cli.ts`: decide which styles' bluff figures are judged (TAG only, on an all-TAG `--size 6`
    cash `--check-styles` run, A-1), pass the extra lines to `formatStyleReport`, and update the
    `--check-styles` help line (Q-2, D-3).
  - `src/bots/styles/tag.json`: probabilities and factors unchanged (D-1). The river-bluff and continuation-bet
    justifications get one clause naming the band their figure keeps TAG inside (A-2).
  - New `tests/playtest/tag-bluff-profile.acceptance.test.ts` (fast AC#3 tests and an opt-in 100,000-hand AC#1/AC#2
    test); new cases in the unit test `tests/playtest/bluff-check.test.ts`; re-pin of the help line in the unit test
    `tests/playtest/cli.test.ts` (D-4); `package.json` `test:slow` lists the new file.
  - `docs/stats/style-stats.md`: the bluff bands paragraph, plus a fix for the stale 3-seat aggression sentence (65.2%).
  - Run the Mixed 6-max `--check-styles` 100,000-hand playtest and the slow group; record the figures in the build
    log and story document (DoD#5).
  - Re-pin `tests/playtest/check-styles-three-seats.acceptance.test.ts` (user-approved, Q-1, D-5).
- Not doing:
  - The REQ-112.1 pass bar (pure-bluff win-without-showdown share ≥ mean break-even fold rate) and the
    `(reported, no pass bar)` marker at the end of the bluff line: TASK-16.12. This story leaves that marker and the
    two profit figures exactly as TASK-16.6 prints them, on every run.
  - Maniac (TASK-16.8), Rock (TASK-16.9) and Calling station (TASK-16.14) bluff bands or judging in line-up runs.
    D-2 leaves room for them, but this story sets bands only for TAG and judges only all-TAG runs.
  - Bluff bands at table sizes other than 6, in Sit & Go, in replay mode, or in `playtest:million` / shard reports.
  - Any change to bluff rules or other bot code (`src/bots/*.ts`, `src/advice/**`, `src/engine/**`), any other
    style JSON, `MAX_BLUFF_OPPONENTS`, or TAG's preflop mixed spots.
  - Raising 3-seat TAG aggression through TAG's value play (calls/raises): outside a bluffing story (Q-1).
  - Loosening any assertion or editing any locked test other than the user-approved Q-1 re-pin (D-5).
  - CI, workflow or tooling changes; new e2e tests; UI text.
- Scope budget: files=10, lines=450   (style-check.ts ≈ 25; bluff-check.ts ≈ 50; cli.ts ≈ 15; tag.json ≈ 4;
  acceptance test ≈ 190; bluff-check.test.ts ≈ 90; cli.test.ts ≈ 4; package.json 1; style-stats.md ≈ 15;
  check-styles-three-seats re-pin ≈ 4 (D-5). Build log and story doc not counted.)

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | TAG's bluff bands are judged only when `--check-styles` is given on a run with no `--lineup`, `--size 6` and `--game cash`. Any other run prints the bluff line exactly as TASK-16.6 does. | yes | REQ-111.1 defines the bands on "a 100,000-hand all-TAG 6-max playtest", and REQ-111.3 puts the Maniac's bands on the Mixed run, so TAG's bands have no meaning in Mixed. The locked 3-seat all-TAG `--check-styles` test (`tests/playtest/check-styles-three-seats.acceptance.test.ts:16-33`) is then unaffected. | Judge at every all-TAG size (3 seats measures 12.1% / 69.9%, inside today, but REQ-111.1 sets no 3-seat band) |
| A-2 | `tag.json` values stay as they are (river 0.35, c-bet 0.6, semi 0.3, scare-card 1.5, acting-last 1.3). The river-bluff and continuation-bet justifications each gain one clause naming the band they keep TAG inside ("…which keeps its river bluffs about one river bet in nine, inside the 8 to 20 percent profile"; "…which keeps its heads-up continuation bets, value and bluff, about three flops in four, inside the 60 to 80 percent profile"). The other three justifications are unchanged. | yes | The task asks for an "updated justification" for each tuned value. No value is tuned (D-1), so only the two banded figures get new wording. Justifications are not shown in the app (no `.tsx` reads them). Locked tests check only "≥ 10 words" (`tests/bots/river-bluff.acceptance.test.ts:404`, `continuation-bet.acceptance.test.ts:315`). | Leave every justification unchanged |
| A-3 | A judged figure is compared after `roundStat` (one decimal), with inclusive edges, the same as the style bands (`src/playtest/style-check.ts:193-197`): 7.9 and 80.1 are outside; 8.0 and 80.0 are inside. A `null` figure (no river bets / no heads-up spots) is outside and prints `n/a`. | yes | Same rule as the REQ-027 check, and AC#3 uses one-decimal figures. A null style stat is also outside there (`:196`). | Compare unrounded values |
| A-4 | The new opt-in test runs the AC#1 command in-process (`main([...])`, seed 42, as the locked 3-seat test does) and is added to the `test:slow` list in `package.json`. A fast test in the same file checks that it is listed and gated, as `tests/playtest/tag-strength.acceptance.test.ts:61-73` does. | yes | DoD#4 / REQ-117.4; existing pattern. Adding a file to the `test:slow` list is how every earlier slow test was added (not new tooling). | Run it only by hand from the CLI |

## 3. Current system
- Bluff rules and knobs: `src/bots/bluff.ts`. Each rule draws once against
  `bluffProbability = min(1, p × scare × last)` (`:117-128`) and fires only with ≤ 2 live opponents
  (`MAX_BLUFF_OPPONENTS`, `:33`). The river and c-bet rules also need the fold chance to reach the break-even fold
  rate (`:150-152`, `:190-192`). TAG's values are in `src/bots/styles/tag.json` (river 0.35, c-bet 0.6, semi 0.3,
  scare 1.5, last 1.3). Parsing needs a probability in [0, 1] and a multiplier ≥ 1, each with a justification of at
  least 10 words (`src/bots/style.ts:254, 319, 345-347`). No test pins the values themselves.
- Bluff report: `src/playtest/bluff-check.ts`. `BluffTally`, `bluffFigures` (`:47`), `figure` (`:130`) and
  `formatBluffReport(tallies)` (`:134-155`) end every line with `(reported, no pass bar)` (`:152`). The CLI always
  tallies and prints it before the style block (`src/playtest/cli.ts:475, 513`).
- Style check: `STYLE_BANDS` (`src/playtest/style-check.ts:29-34`; TAG aggression `[45, 66]`).
  `formatStyleReport(counts, mixed, check, bands)` (`:170-225`) collects `Outside band: <style> <label> <value>
  (band lo-hi%)` lines and prints them, followed by `Style check: passed|failed` (`:219-220`). Its `passed` feeds the exit code
  `violations > 0 || !stylesPassed || sngProblems > 0` (`src/playtest/cli.ts:537`). `main(argv, io, seams, bands,
  advise)` (`cli.ts:423-429`) passes `bands` through. Tests inject band tables this way
  (`tests/playtest/check-styles.acceptance.test.ts:41-46, 201-239`).
- Locked tests that read the bluff lines (TASK-16.6, `tests/playtest/bluff-report.acceptance.test.ts:19-20`) run
  without `--check-styles` or in Mixed. Their regex requires `(reported, no pass bar)` at the end, and the bluff
  lines must be followed directly by `Style stats:` (`:100-108`). D-3 keeps both. The help line is pinned only in the
  unit test `tests/playtest/cli.test.ts:116, 635`. No `doit/*/state.json` locks that file.
- Slow tests in this story's ACs (seed 42, 100,000 hands, `TLH_SLOW_TESTS=1`):
  - `tests/playtest/check-styles-three-seats.acceptance.test.ts:34-38`: TAG aggression `> 65` and `≤ 66`, exit 0,
    no `Outside band: TAG` line.
  - `tests/advice/postflop-folding.acceptance.test.ts:267-281` (6-max) and
    `tests/bots/tag-short-handed-playtest.acceptance.test.ts:39-58` (3 and 4 seats): all-TAG VPIP, PFR, aggression,
    WTSD and WSD inside the 6-max healthy ranges (aggression 50–66, WTSD 30–42, WSD 47–57; `src/stats/healthy-ranges.json`).
  - Mixed bands: `tests/bots/style-bands.acceptance.test.ts` (seeds 42, 7, 1234) and
    `tests/playtest/check-styles.acceptance.test.ts:380-429` (the same three seeds, through the CLI).
  - Strength: `tests/playtest/tag-strength.acceptance.test.ts` and `npm run playtest:million -- --strength`
    (`src/playtest/shards.ts:96`).
- Aggression is `postflop bets+raises ÷ (bets+raises+calls)` over every counted seat (`src/stats/style-stats.ts:114`).
  In an all-TAG run the opponents are TAGs too, so a bluff bet that gets called adds a call to the same total.
- Spec-time prototype. Scratch worktree of `bf395feb` (removed). `runPlaytest` with `countedSeatStyles`,
  `handStyleCounts`/`styleStats` and `BluffCheck`, seed 42, 100,000 hands, runs one at a time. Bot code has not changed since TASK-16.5
  apart from a `src/advice/ranges.ts` refactor (TASK-18.2); the baseline rows match TASK-16.5/16.6's figures.

  | # | tag.json (river / c-bet / semi / scare / last) | Run | TAG AGG | WTSD | WSD | River share | HU c-bet | c-bet / semi / river bluffs |
  |---|---|---|---|---|---|---|---|---|
  | 1 | 0.35 / 0.6 / 0.3 / 1.5 / 1.3 (current) | all-TAG 6-max | 61.7 | 39.7 | 52.0 | 11.0 | 74.3 | 9,978 / 3,763 / 2,214 |
  | 2 | current | all-TAG 3 seats | **62.0** | 41.2 | 52.1 | 12.1 | 69.9 | 5,830 / 2,202 / 1,391 |
  | 3 | current | all-TAG 4 seats | 61.7 | 41.1 | 51.8 | 11.4 | 72.3 | 8,085 / 3,048 / 1,787 |
  | 4 | current | Mixed 6-max (TAG bot seats) | 63.2 | 51.3 | 61.6 | 11.3 | 72.2 | 2,810 / 1,658 / 1,174 |
  | 5 | 1.0 / 0.6 / 0.3 / 1.5 / 1.3 | all-TAG 3 seats | 62.0 | 41.1 | 52.0 | 23.5 | 69.8 | 5,829 / 2,205 / 2,851 |
  | 6 | 0.35 / 1.0 / 1.0 / 1.5 / 1.3 | all-TAG 3 seats | 62.2 | 39.5 | 52.0 | 8.4 | 86.0 | 8,514 / 6,000 / 860 |
  | 7 | current, preflop mixed spots 0.5 / 0.5 | all-TAG 3 seats | 62.0 | 41.1 | 52.0 | 12.2 | 70.0 | 5,928 / 2,240 / 1,417 |
  | 8 | 0.0001 each, factors 1 / 1 (bluffing off) | all-TAG 3 seats | 62.6 | 45.8 | 52.2 | 0.0 | 40.7 | 1 / 0 / 1 |

  Row 4 Mixed, other styles: Calling station 59.7 / 7.1 / 16.6, Maniac 55.6 / 53.0 / 81.2, Rock 8.4 / 7.0 / 49.1
  (VPIP / PFR / AGG), all inside REQ-027. Mixed TAG VPIP / PFR 18.8 / 14.4. All-TAG 6-max VPIP / PFR 21.0 / 16.0.
  A 2,000-hand all-TAG 6-max `--check-styles` run takes 2.4 s and exits 0 (river share 12.1% (47/389), HU c-bet
  75.9% (485/639)). TASK-16.5 / 16.6 record Mixed seeds 7 and 1234 TAG aggression 63.0 / 63.2 and an exit 0 Mixed run.
  - Rows 5–8 put every bluff setting from off to the maximum (each rule's probability 1, so the factors have nothing left to raise)
    within 62.0–62.6 at 3 seats. No `tag.json` bluff or factor value gets above 65, because each extra bluff a TAG
    opponent calls adds a call to the same aggression total. Preflop mixing (row 7) does not move it either. The
    drop from 65.2 (TASK-7.46) came from TAG calling more after REQ-113 (TASK-17.1 Q-7), not from bluffing.
  - Today's values already meet AC#1 (11.0%, 74.3%), AC#2 (all counts > 0), AC#4 (row 4) and AC#6 (WTSD 39.7 / 41.2 /
    41.1 ≤ 42, and every other healthy-range stat inside its range in rows 1–3).
- Existing code to reuse:
  - `src/playtest/style-check.ts` → `Band`, `roundStat`, `STYLE_ORDER`, the `bandText` format (`:165`) and the
    `Outside band: ` line shape.
  - `src/playtest/bluff-check.ts` → `bluffFigures`, `figure`, `EMPTY_BLUFF_TALLY` (unit tests build tallies from it).
  - `tests/playtest/check-styles.acceptance.test.ts:41-46` → the `capture(argv, seams, bands)` pattern;
    `:201-239` (`bandEdges`) → read the printed figure and shift a band edge by 0.1 to force a failure.
  - `tests/playtest/tag-strength.acceptance.test.ts:61-73` → the "opt-in and listed in test:slow" check.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | Keep every `tag.json` probability and factor (0.35 / 0.6 / 0.3 / 1.5 / 1.3). | Raise the bluff values to push 3-seat aggression up. Rows 5–8 show this cannot work: 62.6 at most, and river share 23.5% / HU c-bet 86.0% break AC#1 first. | Current values meet AC#1, #2, #4, #6 and the amended AC#7 (62.0 inside 45–66) with margin. | yes | user (Q-1) |
| D-2 | Add the REQ-111 bands to the existing band table: `StyleBands` gains optional `riverBluffShare?: Band` and `headsUpCbetRate?: Band`, and `STYLE_BANDS.TAG` sets `[8, 20]` and `[60, 80]`. | A separate `BLUFF_BANDS` constant. `main` has no slot to inject it in tests, so its signature would need a sixth parameter. | Tests already inject `bands` through `main` (`cli.ts:427`). Optional fields keep every existing band-table literal in locked tests valid. TASK-16.8 can add the Maniac's bands the same way. | no | n/a |
| D-3 | Bluff band failures print as `Outside band: TAG river bluff share 7.9% (band 8.0-20.0%)` / `Outside band: TAG heads-up c-bet rate 80.1% (band 60.0-80.0%)`, listed after the style `Outside band` lines and before `One action only`. They make the `Style check:` verdict `failed`, so the run exits 1 through the existing `stylesPassed`. A judged figure in the `Bluffs: TAG` line gets ` (band lo-hi%)` after its `(part/whole)`. | Print a separate `Bluff check: passed/failed` verdict inside the bluff block. That needs a second verdict line and a second exit flag, and it splits one `--check-styles` outcome in two. | One verdict per `--check-styles` run. The bluff block layout stays as TASK-16.6 locked it (`Bluff stats:`, `Bluffs:` lines, then `Style stats:`). | yes | user (Q-2) |
| D-5 | Re-pin the locked `tests/playtest/check-styles-three-seats.acceptance.test.ts` (owner TASK-7.46, already unlocked under TASK-7.46): replace `expect(aggression).toBeGreaterThan(65)` (`:38`) with `expect(aggression).toBeGreaterThanOrEqual(45)`, keep `toBeLessThanOrEqual(66)` (`:39`), and replace the comment at `:37` ("Above the old 65 ceiling: this run needs the TASK-7.46 band.") with a `// TASK-16.7 Q-1 (user-approved):` comment saying the check is TAG's REQ-027 band 45-66, that the measured seed-42 value is 62.0, and that the drop from 65.2 came from TAG calling more after REQ-113 (TASK-17.1 Q-7), not from bluffing; no `tag.json` bluff setting gets above 62.6. Nothing else in the file changes. | (b) move AC#7 to a value-play story and leave the test red; (c) keep `> 65`, so the story cannot finish | Rows 2, 5–8 of §3 show no bluff setting reaches 65; the band 45–66 is the REQ-027 TAG band the test already pins in its regex (`:34`). | yes | user (Q-1) |
| D-4 | Re-pin the `--check-styles` help line in the unit test `tests/playtest/cli.test.ts:116, 635` (owner TASK-6.30/6.31, not locked) to the Q-2 text. | Leave the help text stale | The help line would otherwise say only VPIP, PFR and aggression are judged | no | n/a |

## 5. Design

### Files to create / modify
- `src/playtest/style-check.ts` — `StyleBands` optional bluff bands; `STYLE_BANDS.TAG`; `formatStyleReport(..., extraOutside = [])`.
- `src/playtest/bluff-check.ts` — `judgeBluffBands`; `formatBluffReport(tallies, judged?)`.
- `src/playtest/cli.ts` — judged-style wiring; `--check-styles` help line.
- `src/bots/styles/tag.json` — two justification clauses (A-2).
- `tests/playtest/tag-bluff-profile.acceptance.test.ts` — new (SPEC-01..SPEC-05, SPEC-10).
- `tests/playtest/bluff-check.test.ts` — unit cases (SPEC-06, SPEC-07).
- `tests/playtest/cli.test.ts` — help-line re-pin (SPEC-08).
- `package.json` — append `tests/playtest/tag-bluff-profile.acceptance.test.ts` to `test:slow`.
- `docs/stats/style-stats.md` — bands paragraph, 3-seat sentence (SPEC-15).
- `tests/playtest/check-styles-three-seats.acceptance.test.ts` — Q-1 re-pin (D-5, SPEC-13).

### Components, interfaces and data
```ts
// src/playtest/style-check.ts
export interface StyleBands {
  readonly vpip: Band; readonly pfr: Band; readonly aggression: Band;
  /** REQ-111 river bluff share band, percent, inclusive; judged only where the CLI judges the style's bluffs. */
  readonly riverBluffShare?: Band;
  /** REQ-111 heads-up continuation-bet rate band (value and bluff). */
  readonly headsUpCbetRate?: Band;
}
// STYLE_BANDS.TAG = { vpip: [18, 26], pfr: [14, 22], aggression: [45, 66], riverBluffShare: [8, 20], headsUpCbetRate: [60, 80] }
export function formatStyleReport(counts, mixed, check, bands = STYLE_BANDS,
  extraOutside: readonly string[] = []): { text: string; passed: boolean };
// When check: lines = [...notJudged, ...outside, ...extraOutside, ...oneAction]; passed iff all three lists are empty.
// When !check: extraOutside is ignored.

// src/playtest/bluff-check.ts
/** Bands per judged style; a style missing from the map, or a band left undefined, is not judged. */
export type JudgedBluffBands = ReadonlyMap<StyleName, Pick<StyleBands, 'riverBluffShare' | 'headsUpCbetRate'>>;
/** `Outside band: <style> <label> <value> (band lo-hi%)` for each judged figure outside its band (A-3), styles in
 *  STYLE_ORDER, river bluff share before heads-up c-bet rate. Styles with no tally are skipped. */
export function judgeBluffBands(tallies: ReadonlyMap<StyleName, BluffTally>, judged: JudgedBluffBands): string[];
/** As today; for a judged figure the text gains ` (band lo-hi%)` after its `(part/whole)` (or after `n/a`). */
export function formatBluffReport(tallies: ReadonlyMap<StyleName, BluffTally>, judged: JudgedBluffBands = new Map()): string;
```
- `cli.ts` run branch: `judged = checking && lineUpName === undefined && size === 6 && game === 'cash'` ?
  `new Map([['TAG', { riverBluffShare: bands.TAG.riverBluffShare, headsUpCbetRate: bands.TAG.headsUpCbetRate }]])`
  : `new Map()`. Then `formatStyleReport(..., bands, judgeBluffBands(bluffs.tallies(), judged))` and
  `formatBluffReport(bluffs.tallies(), judged)`. The exit-code expression does not change.

### Rules and algorithms
- Value `v = roundStat(figure)` (one decimal). Outside iff `v === null || v < lo || v > hi` (A-3).
- Printed value: `7.9%` (`toFixed(1)`), `n/a` when null. Band text as `bandText`: `(band 8.0-20.0%)`.
- Worked examples (tally → output):
  - riverBluffs 79, riverBets 1000 → `river bluff share 7.9% (79/1000) (band 8.0-20.0%)` and
    `Outside band: TAG river bluff share 7.9% (band 8.0-20.0%)`.
  - riverBluffs 80 / 1000 → 8.0%, inside, no line. 200 / 1000 → 20.0%, inside.
  - headsUpBets 801, headsUpFlops 1000 → `Outside band: TAG heads-up c-bet rate 80.1% (band 60.0-80.0%)`;
    800 / 1000 and 600 / 1000 → inside; 599 / 1000 → 59.9%, outside.
  - riverBets 0 → `river bluff share n/a (band 8.0-20.0%)` and `Outside band: TAG river bluff share n/a (band 8.0-20.0%)`.
- Judged all-TAG line, example (100,000 hands, seed 42, figures from §3 row 1; exact counts come from the run):
  `Bluffs: TAG, continuation-bet bluffs 9978, semi-bluffs 3763, river bluffs 2214, river bluff share 11.0% (2214/…) (band 8.0-20.0%), heads-up c-bet rate 74.3% (…/…) (band 60.0-80.0%), pure bluffs won without showdown 36.8% (…), mean break-even fold rate 17.9% (reported, no pass bar)`.

### Error handling and configuration
- No new errors or options. Help line (approved by Q-2):
  `--check-styles: exit 1 unless every seated bot style's VPIP, PFR and aggression is inside its target band, every mixed spot that came up at least 10 times used both actions (rarer spots are listed as not judged), and, on an all-TAG 6-max cash run, TAG's river bluff share and heads-up c-bet rate are inside their REQ-111 bands; the bands are judged over 100,000 hands (REQ-027, REQ-111), so shorter runs can fail from sample noise`

## 6. Behaviour specification

### SPEC-01: the 100,000-hand all-TAG run meets TAG's bluff profile and exits 0
- Verifies: AC#1, AC#2, DoD#1, DoD#4
- Behaviour: Given `TLH_SLOW_TESTS=1`, When `main(['--hands','100000','--seed','42','--size','6','--check-styles'])`
  finishes, Then it exits 0 with empty stderr, prints `Style check: passed` and no line starting `Outside band:`. The
  `Bluffs: TAG, ` line matches `river bluff share (\d+\.\d)% \(\d+/\d+\) \(band 8\.0-20\.0%\)` with the value in
  [8.0, 20.0], and `heads-up c-bet rate (\d+\.\d)% \(\d+/\d+\) \(band 60\.0-80\.0%\)` with the value in [60.0, 80.0].
  Its continuation-bet bluff, semi-bluff and river bluff counts are each > 0. Expected about 11.0% and 74.3% (§3).
- Verification: acceptance `tests/playtest/tag-bluff-profile.acceptance.test.ts::AC#1 AC#2 all-TAG 6-max 100,000 hands meets the river bluff and heads-up c-bet bands with every bluff type used`

### SPEC-02: a river bluff share of 7.9% or a heads-up c-bet rate of 80.1% is outside its band
- Verifies: AC#3, DoD#1
- Behaviour: Given TAG tallies built from `EMPTY_BLUFF_TALLY` and judged bands `{riverBluffShare: [8, 20],
  headsUpCbetRate: [60, 80]}`. When `judgeBluffBands` judges riverBluffs 79 / riverBets 1000 (HU 700/1000), Then it returns exactly
  `['Outside band: TAG river bluff share 7.9% (band 8.0-20.0%)']`. With headsUpBets 801 / headsUpFlops 1000 (river
  100/1000), Then exactly `['Outside band: TAG heads-up c-bet rate 80.1% (band 60.0-80.0%)']`. With 80/1000 and
  800/1000, and with 200/1000 and 600/1000, Then `[]` (inclusive edges).
- Verification: acceptance `tests/playtest/tag-bluff-profile.acceptance.test.ts::AC#3 7.9% river bluff share and 80.1% heads-up c-bet rate are outside their bands, the edges are inside`

### SPEC-03: --check-styles prints the Outside band line and exits 1 when a TAG bluff figure misses its band
- Verifies: AC#3, AC#1, DoD#1
- Behaviour: Given `argv = ['--hands','2000','--seed','42','--size','6','--check-styles']` and bands
  `STYLE_BANDS` with TAG's VPIP/PFR/aggression widened to `[0, 100]` (so only bluff bands can fail). When run with
  TAG `riverBluffShare` and `headsUpCbetRate` equal to `[v, v]` (v = the printed values of a first run), Then it
  exits 0, both figures print with `(band v-v%)`, and `Style check: passed`. When `riverBluffShare` is
  `[v + 0.1, 100]` (rounded to 0.1), Then it exits 1, prints `Outside band: TAG river bluff share <v>% (band
  <v+0.1>-100.0%)` and `Style check: failed`. When `headsUpCbetRate` is `[0, w − 0.1]`, Then it exits 1 with
  `Outside band: TAG heads-up c-bet rate <w>% (band 0.0-<w−0.1>%)`. In every run, the `Bluffs:` lines follow
  `Bluff stats:` directly and are followed directly by `Style stats:`, and the TAG line still ends `(reported, no pass bar)`.
- Verification: acceptance `tests/playtest/tag-bluff-profile.acceptance.test.ts::AC#3 an all-TAG 6-max --check-styles run prints an Outside band line and exits 1 when a TAG bluff figure misses its band`

### SPEC-04: bluff bands are judged only on all-TAG 6-max cash --check-styles runs
- Verifies: AC#3, AC#4, DoD#1
- Behaviour: Given bands where TAG's `riverBluffShare` and `headsUpCbetRate` are `[100, 100]` (every real figure
  outside) and VPIP/PFR/aggression `[0, 100]` for every style. When each of these runs: (a) `--hands 2000 --seed 42 --size 6`
  without `--check-styles`, (b) `--hands 2000 --seed 42 --size 3 --check-styles`, (c) `--hands 300 --seed 42 --size 6
  --lineup mixed --check-styles` (other styles' bands `[0, 100]` too), (d) `--hands 50 --seed 42 --size 6 --game sng --check-styles`
  finishes, Then no line contains `(band ` inside a `Bluffs:` line, and no line starts `Outside band: TAG river bluff share`
  or `Outside band: TAG heads-up c-bet rate`. Run (a) exits 0. In (b) and (c) the bluff bands do not change the exit code:
  it is 0 exactly when `Style check: passed` and `Invariant violations: 0` are printed.
- Verification: acceptance `tests/playtest/tag-bluff-profile.acceptance.test.ts::bluff bands are not judged without --check-styles, at 3 seats, in a line-up or in Sit & Go`

### SPEC-05: the default bands are TAG's REQ-111.1 bands
- Verifies: AC#1, AC#3
- Behaviour: Given `STYLE_BANDS`, Then `STYLE_BANDS.TAG.riverBluffShare` is `[8, 20]` and `headsUpCbetRate` is
  `[60, 80]`, and TAG's VPIP/PFR/aggression bands are `[18, 26]`, `[14, 22]`, `[45, 66]`. On the runs judged here
  (all-TAG 6-max cash), only TAG's two bluff bands are added by this story: Calling station and Rock have neither
  band. The test does not assert on Maniac's bluff bands, so TASK-16.8 may later add them through the same
  `StyleBands` fields without editing this test.
- Verification: acceptance `tests/playtest/tag-bluff-profile.acceptance.test.ts::TAG carries the REQ-111.1 bluff bands added by this story`

### SPEC-06: no river bets or no heads-up spots is outside and prints n/a with the band
- Verifies: AC#3
- Behaviour: Given a judged TAG tally with riverBets 0 and headsUpFlops 0, When judged and formatted, Then
  `judgeBluffBands` returns `Outside band: TAG river bluff share n/a (band 8.0-20.0%)` and `Outside band: TAG
  heads-up c-bet rate n/a (band 60.0-80.0%)` in that order, and the line reads `river bluff share n/a (band
  8.0-20.0%), heads-up c-bet rate n/a (band 60.0-80.0%)`. A style that is not in `judged`, or a judged style whose
  band is undefined, gives no line and keeps TASK-16.6's text byte for byte.
- Verification: unit `tests/playtest/bluff-check.test.ts::judgeBluffBands treats missing figures as outside and skips unjudged styles and undefined bands`

### SPEC-07: formatStyleReport counts the extra Outside band lines in its verdict
- Verifies: AC#3
- Behaviour: Given counts inside every band, When `formatStyleReport(counts, mixed, true, STYLE_BANDS, ['Outside
  band: TAG river bluff share 7.9% (band 8.0-20.0%)'])` runs, Then `passed` is false, the text holds that line after any
  style `Outside band` lines and before `Style check: failed`. With `extraOutside` `[]`, Then `Style check: passed`. With
  `check` false, Then the extra line is not printed and `passed` is true.
- Verification: unit `tests/playtest/bluff-check.test.ts::formatStyleReport lists extra Outside band lines and fails the check`

### SPEC-08: the --check-styles help line names the bluff bands
- Verifies: AC#3, DoD#2
- Behaviour: Given `USAGE`, Then its `--check-styles:` line equals the §5 help text (Q-2). The first usage line still ends
  ` [--check-styles] [--check-advice]`.
- Verification: unit `tests/playtest/cli.test.ts::--check-styles is a value-less run flag echoed in the Options line`

### SPEC-09: Mixed 6-max keeps every REQ-027 band
- Verifies: AC#4, DoD#5
- Behaviour: Given `npm run playtest -- --hands 100000 --lineup mixed --size 6 --check-styles` (seed 42), When it
  finishes, Then it exits 0 with `Style check: passed`, and every style's VPIP, PFR and aggression is inside its band
  (expected as §3 row 4: TAG 18.8 / 14.4 / 63.2). Seeds 7 and 1234 pass in the existing slow tests. The figures are
  recorded in the build log and story document.
- Verification: command `npm run playtest -- --hands 100000 --lineup mixed --size 6 --check-styles && TLH_SLOW_TESTS=1 npx vitest run tests/bots/style-bands.acceptance.test.ts tests/playtest/check-styles.acceptance.test.ts`

### SPEC-10: the 100,000-hand profile test is opt-in
- Verifies: DoD#4
- Behaviour: Given `package.json`, Then `scripts['test:slow']` starts `TLH_SLOW_TESTS=1 ` and lists
  `tests/playtest/tag-bluff-profile.acceptance.test.ts`, and `scripts.test` does not mention `TLH_SLOW_TESTS`.
- Verification: acceptance `tests/playtest/tag-bluff-profile.acceptance.test.ts::the 100,000-hand profile run is opt-in and listed in test:slow`

### SPEC-11: TAG strength holds
- Verifies: AC#5
- Behaviour: Given the unchanged bot behaviour (D-1), When `npm run playtest:million -- --strength` finishes, Then it
  exits 0: TAG's pooled lower 95% bound is above 0 BB/100 against the Calling stations and against the Rocks
  (REQ-030.1, REQ-030.3). The seed-42 slow test also passes.
- Verification: command `npm run playtest:million -- --strength && TLH_SLOW_TESTS=1 npx vitest run tests/playtest/tag-strength.acceptance.test.ts`

### SPEC-12: all-TAG WTSD is within 42 at 6, 3 and 4 seats
- Verifies: AC#6
- Behaviour: Given the slow tests, unedited, When they run, Then they pass. Expected all-TAG WTSD is 39.7 (6-max),
  41.2 (3 seats) and 41.1 (4 seats), and aggression, VPIP, PFR and WSD are inside the 6-max healthy ranges (§3 rows 1–3).
- Verification: command `TLH_SLOW_TESTS=1 npx vitest run tests/advice/postflop-folding.acceptance.test.ts tests/bots/tag-short-handed-playtest.acceptance.test.ts`

### SPEC-13: 3-seat all-TAG --check-styles passes with TAG aggression inside 45-66
- Verifies: AC#7
- Behaviour: Given `tests/playtest/check-styles-three-seats.acceptance.test.ts` re-pinned as D-5 (user-approved,
  Q-1), When it runs with `TLH_SLOW_TESTS=1` (seed 42, 100,000 hands, `--size 3 --check-styles`), Then it passes: exit
  0, empty stderr, `Style check: passed`, no `Outside band: TAG ` and no `One action only:` line, and the TAG
  aggression printed with `(band 45.0-66.0%)` is >= 45 and <= 66 (expected 62.0, §3 row 2). The file's diff against
  main is only the D-5 change: `toBeGreaterThan(65)` becomes `toBeGreaterThanOrEqual(45)`, `toBeLessThanOrEqual(66)`
  stays, and the old ":37" comment is replaced by a comment starting `// TASK-16.7 Q-1 (user-approved):` that cites
  the measured 62.0 and its cause (TAG calling more after REQ-113, not bluffing).
- Verification: command `TLH_SLOW_TESTS=1 npx vitest run tests/playtest/check-styles-three-seats.acceptance.test.ts && git diff main...HEAD -- tests/playtest/check-styles-three-seats.acceptance.test.ts`

### SPEC-14: lint, typecheck, unit suite, coverage and CI
- Verifies: DoD#2, DoD#3, DoD#8
- Behaviour: Given the change, When the gates run, Then `npm run lint`, `npm run typecheck` and `npm test` (including
  the golden-spot suite and the coverage thresholds in `vite.config.ts`) exit 0, and the branch's CI workflow is green.
- Verification: command `npm run lint && npm run typecheck && npm test && gh run list --branch doit/TASK-16.7 --limit 1`

### SPEC-15: docs and story document
- Verifies: DoD#5, DoD#9
- Behaviour: Given `docs/stats/style-stats.md`, Then its playtest CLI section says that on an all-TAG 6-max cash
  `--check-styles` run TAG's river bluff share (8–20%) and heads-up c-bet rate (60–80%) are judged with `Outside band` lines,
  and its 3-seat sentence (`docs/stats/style-stats.md:92`) gives the measured 3-seat TAG aggression (62.0%, inside the 45–66 band per Q-1), not 65.2%. The story document
  (Backlog.md) records the Mixed 6-max figures (SPEC-09) and the all-TAG figures (SPEC-01, SPEC-12).
- Verification: manual `backlog doc list --plain` shows the TASK-16.7 story document with the Mixed `--check-styles` figures; `docs/stats/style-stats.md` read by the Judge

### SPEC-16: no review text, network or stored-data change
- Verifies: DoD#6, DoD#7
- Behaviour: Given the diff, Then no file under `src/ui/`, `src/storage/`, `src/table/` or `e2e/` changes. No review text is
  added, so DoD#6 does not apply. No network request is added and no stored format changes.
- Verification: command `git diff --stat main...HEAD -- src/ui src/storage src/table e2e` prints nothing

## 7. Edge cases
- Band edges (8.0, 20.0, 60.0, 80.0): inclusive — SPEC-02.
- Just outside (7.9, 80.1, 59.9): SPEC-02 and §5.
- Empty denominators (`n/a`): SPEC-06.
- Runs that are not judged (no `--check-styles`, other sizes, line-ups, Sit & Go): SPEC-04.
- A run where every hand violated: the bluff block and style block are already omitted (TASK-16.6 A-8), and
  `judgeBluffBands` gets an empty tally map and returns `[]`, so the existing `Style check: failed, no bot hands were counted` path still applies (SPEC-06 covers "no tally").
- Replay mode: no bluff block (TASK-16.6) — unchanged; N/A here.
- Concurrency, permissions, invalid input, interruption: N/A, because the code is a pure in-process formatter and judge with no new input.

## 8. Security considerations
- No new trust boundary, input, dependency, network request, secret or storage. The bands are constants in source.
- Randomness: bluff draws keep the seeded bot generator (REQ-110.8). This story does not change bot play.

## 9. Non-functional
- Run time: judging adds O(styles) work per run and nothing per hand. A 2,000-hand all-TAG 6-max run takes about 2.4 s.
  The fast acceptance tests run four or five short runs (about 10 s in total).
- The 100,000-hand all-TAG run takes about 100 s and runs only in `npm run test:slow` (DoD#4, REQ-117.4).
- Coverage: `src/playtest/**` keeps its 90% line threshold (`vite.config.ts`). The new branches are covered by SPEC-02..07.

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run -s playtest -- --hands 100000 --seed 42 --size 6 --check-styles`
- New tests: `tests/playtest/tag-bluff-profile.acceptance.test.ts` → SPEC-01 (slow), SPEC-02..SPEC-05, SPEC-10
  (locked after the first green build); `tests/playtest/bluff-check.test.ts` → SPEC-06, SPEC-07;
  `tests/playtest/cli.test.ts` → SPEC-08 (help-line re-pin). Commands: SPEC-09, SPEC-11, SPEC-12, SPEC-13, SPEC-14, SPEC-16.
- Judge end-to-end (strictly one at a time, never in the background):
  1. `npm run -s playtest -- --hands 100000 --seed 42 --size 6 --check-styles` → exit 0, the TAG bluff line shows
     `river bluff share 11.0% (…) (band 8.0-20.0%)` and `heads-up c-bet rate 74.3% (…) (band 60.0-80.0%)`, and
     `Style check: passed`.
  2. `npm run -s playtest -- --hands 2000 --seed 42 --size 6 --check-styles` → exit 0 with both bands printed;
     `npm run -s playtest -- --hands 2000 --seed 42 --size 3 --check-styles` → no `(band ` in the `Bluffs:` line.
  3. The Mixed 100,000-hand `--check-styles` run (SPEC-09) → exit 0, figures as §3 row 4.
  4. The slow tests in SPEC-11..SPEC-13.

## 11. Open questions
None. Resolved:
- Q-1 (AC#7), user-approved 2026-12-15, option (a): AC#7 now reads "the 3-seat all-TAG run passes --check-styles
  with TAG aggression inside its REQ-027 band 45-66"; the locked 3-seat test is re-pinned as D-5 (SPEC-13).
- Q-2 (CLI text), recommended option accepted: the D-3 line formats and the §5 help line (SPEC-03, SPEC-06..SPEC-08).

## 12. Clarifications log
See `doit/TASK-16.7/qa.md`.
