# Spec: TASK-6.32 — Make TAG beat a table of five Maniacs

Status: READY (approved 2026-11-30)
Task: TASK-6.32 · Parent/epic: TASK-6 · Requirements: REQ-030.2 (and REQ-030.1, REQ-030.3, REQ-030.4, REQ-061.2) · Dream: limit-holdem-trainer

## 1. Summary
REQ-030.2 asks TAG to beat five Maniacs over 100,000 hands at 95% confidence; at seed 42 it measures -3.85 BB/100
(CI -5.08 to -2.61). Spec-time probes (§9) showed that every advice-rule change that clears the bar also breaks 13+
golden spots, makes the user's advice call single bets with no pair and no draw, and pushes all-TAG WTSD to 63.5%
(healthy 30-42, REQ-046); a Maniac-only retune breaks the TAG aggression band. That is the AC#5 case. The user chose
option B (Q-1): keep the advice unchanged, revise REQ-030.2 so the five-Maniac result is measured and reported with no
pass bar, and make `npm run playtest:million -- --strength` report that table without failing on it.

AC handling under Q-1 = B:
- AC#1 (TAG lower bound > 0 vs five Maniacs) **cannot be met and stays unticked**. The requirement is revised instead
  (AC#5); the seed-42 100k result is still measured and recorded (SPEC-05).
- AC#2 holds trivially (no advice, bot, style, chart, range or golden change) and is still proven by the golden suite
  and the band runs on seeds 42, 7 and 1234 (SPEC-04).
- AC#3: no rule changes ship. The story doc carries the §9 probe table, stating each rule tried, its poker
  justification and why it was rejected (SPEC-03).
- AC#4: the five-Rocks and five-Calling-stations 100k runs are re-run and stay above 0 (SPEC-05).
- AC#5: the user's decision is recorded: REQ-030.2 revised in `dreams/limit-holdem-trainer/requirements.md` with a
  changelog row citing TASK-6.32 Q-1, and in the story doc (SPEC-03).

## 2. Scope
- In scope:
  - `dreams/limit-holdem-trainer/requirements.md` (edited as a file; not Backlog-managed): REQ-030 statement,
    REQ-030.2, fit criterion, changelog row 1.20.
  - `src/playtest/shards.ts`: the five-Maniac `TAG strength` line ends `REPORTED (REQ-030.2: no pass bar)` and no
    longer counts toward `Result:` or the exit code; `MILLION_USAGE` `--strength` sentence updated.
  - Tests: new `tests/playtest/maniac-report.acceptance.test.ts`; `tests/playtest/shards.test.ts` (unit: new list and
    usage text); locked `tests/playtest/million-strength.acceptance.test.ts` edits (D-3).
  - `README.md` "TAG strength" paragraph (`README.md:163-171`).
  - Story doc `doit/TASK-6.32/story-doc.md`: probe table, rejection reasons, decision, measured runs.
- Not doing:
  - No change to `src/advice/**`, `src/bots/**` (incl. `src/bots/styles/*.json`), charts, range files, golden spots or
    graded examples.
  - No change to style bands (REQ-027), healthy ranges (REQ-046), REQ-035.5, or
    `tests/playtest/tag-strength.acceptance.test.ts` / `tests/ci/tag-strength-workflow.acceptance.test.ts`.
  - No observed-stats use by bots (REQ-029.2, REQ-029.3 unchanged).
  - No 100k-hand runs added to `npm test` or push CI. They stay opt-in only (`TLH_SLOW_TESTS=1`, `npm run test:slow`,
    `npm run playtest:million`, manual-dispatch workflow).
  - No change to `.github/workflows/tag-strength.yml` (same command; it now exits 0 when Stations and Rocks pass).
- Scope budget: files=7, lines=170

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | The report-only verdict line reads `TAG strength for line-up tag,maniac,maniac,maniac,maniac,maniac: lower 95% bound <x> BB/100, REPORTED (REQ-030.2: no pass bar)`. | yes | Keeps the existing line prefix and number format (`src/playtest/shards.ts:369`), so readers and parsers still work. Developer tool output, not app UI. | `INFO`; omit the verdict line |
| A-2 | A crashed or missing five-Maniac shard still fails the run (`Shard n failed`, `Result: FAIL`, exit 1). | yes | Shard failure is counted separately from the strength verdict (`src/playtest/shards.ts:396,418,589`). A crash is a real defect. | Ignore Maniac shard failures too |
| A-3 | The five-Maniac table stays in `STRENGTH_LINE_UPS` and its pooled lines are still printed. | yes | REQ-030.4 reporting; TASK-6.12 kept it in the run. | Drop it from `--strength` |
| A-4 | The recorded REQ-030.2 measurement is the seed-42 100k result at build time (expected -3.85, CI -5.08 to -2.61, since no rule changes). | yes | Same command as AC#1. | Pool three seeds |

## 3. Current system
- Range narrowing: `src/advice/ranges.ts:62-67` `KEEP` (bet: strong/pair/draw; check: pair/draw/air; call:
  pair/draw; raise: strong/draw), applied per street by `narrowRange` (`src/advice/ranges.ts:583`) inside
  `estimateOpponentRanges` (`src/advice/ranges.ts:683`). Fixed by REQ-035.5
  (`dreams/limit-holdem-trainer/requirements.md:645`), documented at `docs/advice/range-model.md:376-387`.
  `CONTINUE_CLASSES` = strong/pair/draw (`src/advice/ranges.ts:588`).
- Every bot starts from `recommend` with `BOT_ADVICE` (`src/bots/tag.ts:38`), so a range-rule change would move the
  user's advice and all four bots (REQ-026.1, REQ-029.2 at `requirements.md:492,541`).
- REQ-030 block: `dreams/limit-holdem-trainer/requirements.md:548-560` (REQ-030.2 at `:556`, fit criterion at `:559`).
  Changelog table header `:1357`, last row 1.19 at `:1379`.
- Golden spots: 300 tests in `tests/golden` (7 files, all pass at e2f90d0f). Clear-cut rule
  `docs/advice/golden-spots.md:108-122`; like-for-like replacement precedent `docs/advice/golden-spots.md:219-245`
  (TASK-7.32, 13 spots).
- Strength mode in `src/playtest/shards.ts`: `STRENGTH_LINE_UPS` `:22-26`; `MILLION_USAGE` `:88-93` (`--strength`
  sentence `:92`); `strengthLines` `:352-373` (verdict and `passed` at `:358-360,369`); report `Shard n failed` `:396`,
  `verdicts` `:401`, `Result:` `:418`; exit code `:588-589`.
- Pins on today's behaviour:
  - Locked (owner TASK-6.12) `tests/playtest/million-strength.acceptance.test.ts`: `:101-105` expects the Maniac
    line `lower 95% bound 2.29 BB/100, PASS`; `:140-170` expects a low Maniac bound to give `FAIL`, `Result: FAIL`,
    exit 1 (`:146-152`) and a crashed Maniac shard to print `n/a BB/100, FAIL` (`:162-164`).
  - Unit (not locked) `tests/playtest/shards.test.ts:418-420` pins the full `--strength` usage sentence.
  - Locked (owner TASK-6.12) `tests/ci/tag-strength-workflow.acceptance.test.ts:44-47` requires README to contain
    `tag-strength.yml`, `npm run playtest:million -- --strength` and `TASK-6.32`; the README rewrite keeps all three.
- Bands on three seeds: `tests/bots/style-bands.acceptance.test.ts:99-108` and
  `tests/playtest/check-styles.acceptance.test.ts:381-384` (seeds 42, 7, 1234; opt-in slow). Stations/Rocks strength:
  `tests/playtest/tag-strength.acceptance.test.ts:54,60` (opt-in, `:7`); it has no Maniac list (`:74`).
- Healthy WTSD 6-max 30-42% (`src/stats/healthy-ranges.json:48-51`); all-TAG fast check 30-50%
  (`tests/advice/postflop-folding.acceptance.test.ts:27-28,249-256`).
- Tests: Vitest (`npm test` = `vitest run --coverage`, `package.json:13`); slow list `test:slow` (`package.json:17`).
- Existing code to reuse:
  - `src/playtest/shards.ts` `strengthLines` / `poolStrength` → add the report-only branch; no new pooling.
  - `tests/playtest/million-strength.acceptance.test.ts` `report` / `rowsFor` / `fakeRunner` / `capture` pattern →
    copy into the new acceptance test (with a runner that can set the Stations TAG row too).
  - `tests/playtest/tag-strength.acceptance.test.ts` → AC#4 re-run, unchanged.
  - `tests/bots/style-bands.acceptance.test.ts`, `tests/playtest/check-styles.acceptance.test.ts`, `tests/golden/` → AC#2.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | AC#5 applies: keep the advice unchanged and revise REQ-030.2 to "measured and reported, no pass bar". AC#1 stays unticked. | A: KEEP change (bet keeps all, raise keeps pairs) + re-author golden spots + REQ-035.5; B2: lowered bar (e.g. > -6); C: Maniac retune; D: bots read observed stats | §9: A passes AC#1 and bands but breaks golden clear-cut (13 spots + 1 graded), REQ-046 WTSD and typical-player advice quality. B2 is arbitrary. C breaks the TAG aggression band and still fails AC#1. D breaks REQ-029.2/029.3. | yes | user (Q-1) |
| D-2 | The five-Maniac verdict is `REPORTED (REQ-030.2: no pass bar)` and excluded from `Result:` and the exit code; the line-up and its pooled lines stay. | Remove the table from `--strength` | REQ-030.4 still wants the number visible. | yes | user (Q-1) |
| D-3 | Edit locked `tests/playtest/million-strength.acceptance.test.ts` (owner TASK-6.12) only where it pins the Maniac verdict: `:103` `PASS` → `REPORTED (REQ-030.2: no pass bar)`; `:140-152` low-Maniac case → verdict `REPORTED …`, `Result: PASS`, exit 0, and the `it` title reworded to "a five-Maniac lower bound at or below 0 is reported and a crashed shard fails the run"; `:162-164` crash case `n/a BB/100, FAIL` → `n/a BB/100, REPORTED (REQ-030.2: no pass bar)` (its `Result: FAIL` / exit 1 stay). | Leave it failing; delete the case | The pinned behaviour is exactly what the user chose to change. | yes | user (Q-1) |
| D-4 | REQ-030.2 new text: `REQ-030.2: TAG vs five Maniacs: TAG BB/100 and its 95% confidence interval are measured and reported; there is no pass bar (TASK-6.32 Q-1: the shared advice cannot beat five Maniacs without breaking golden spots and healthy WTSD).` | Lowered bar (B2) | Q-1 = B. | yes | user (Q-1) |

## 5. Design

### Files to create / modify
- `dreams/limit-holdem-trainer/requirements.md` — REQ-030 statement, REQ-030.2, fit criterion, changelog row 1.20
- `src/playtest/shards.ts` — report-only verdict for the five-Maniac line-up; `MILLION_USAGE` text
- `tests/playtest/maniac-report.acceptance.test.ts` — new: SPEC-01, SPEC-02
- `tests/playtest/million-strength.acceptance.test.ts` — locked edit per D-3 (owner TASK-6.12)
- `tests/playtest/shards.test.ts` — SPEC-06; update the usage pin at `:418-420`
- `README.md` — "TAG strength" paragraph `:163-171`
- `doit/TASK-6.32/story-doc.md` — probe table, rejections, decision, measured runs (docs stage)

### Components, interfaces and data
- `src/playtest/shards.ts`:
  `export const REPORT_ONLY_LINE_UPS: readonly StrengthLineUp[] = ['tag,maniac,maniac,maniac,maniac,maniac'];`
  In `strengthLines`, for a line-up in that list the verdict suffix is `REPORTED (REQ-030.2: no pass bar)` and
  `passed` is not changed. Other line-ups unchanged: `PASS` when lower > 0, else `FAIL` (missing TAG row = `n/a`,
  `FAIL`). A report-only line-up with no TAG row prints `lower 95% bound n/a BB/100, REPORTED (REQ-030.2: no pass
  bar)`; the run still fails through the shard-failure count (A-2).
- `MILLION_USAGE` `--strength` sentence: replace `; fails unless TAG's pooled lower 95% bound is above 0 BB/100 at
  every table` with `; fails unless TAG's pooled lower 95% bound is above 0 BB/100 against the Calling stations and
  the Rocks; the Maniac table is reported only (REQ-030.2)`.
- Requirements file (D-4 for REQ-030.2):
  - Statement: `In headless playtests of 100,000 hands, a TAG bot seated with five Calling stations or five Rocks
    shall win at a positive rate; its result against five Maniacs is measured and reported.`
  - Fit criterion: `Two harness runs (five Calling stations, five Rocks) each report TAG's lower 95% bound above 0;
    the five-Maniac run is reported with its 95% confidence interval.`
  - Changelog row after 1.19: `| 1.20 | <build date> | TASK-6.32: REQ-030.2 TAG vs five Maniacs is measured and
    reported with no pass bar (the shared advice cannot beat five Maniacs without breaking golden spots and healthy
    WTSD); REQ-030 statement and fit criterion name Calling stations and Rocks only | User (TASK-6.32 Q-1) |`
- README paragraph: `PASS` when TAG's pooled lower bound is above 0 for the Calling-station and Rock tables; the
  five-Maniac table's line ends `REPORTED (REQ-030.2: no pass bar)` and doesn't affect the result (REQ-030.2 revised
  in TASK-6.32); the run exits 0 when every shard passes and both judged tables pass. Must still contain
  `tag-strength.yml`, `npm run playtest:million -- --strength` and `TASK-6.32`.

### Rules and algorithms
- Stations lower 4.29 (PASS), Maniacs lower -5.08, Rocks lower 5.18 (PASS), all shards ok → Maniac line
  `…lower 95% bound -5.08 BB/100, REPORTED (REQ-030.2: no pass bar)`, `Result: PASS`, exit 0.
- Maniacs lower 2.29 → still `REPORTED` (no PASS claim).
- Stations lower -0.50 → Stations `FAIL`, `Result: FAIL`, exit 1 (unchanged).
- Maniac shard exits `code: null` → `Shard 2 failed: stopped before finishing`, Maniac line `n/a … REPORTED …`,
  `Result: FAIL`, exit 1.

### Error handling and configuration
- No new errors. Usage errors (exit 2) unchanged.

## 6. Behaviour specification

### SPEC-01: The five-Maniac table is reported, not judged
- Verifies: AC#5, AC#1
- Behaviour: Given `--strength` shard outputs where TAG's Stations and Rocks pooled lower bounds are above 0 and the
  five-Maniac TAG rows give a pooled lower bound below 0, When `millionMain(['--strength', '--hands', '600000'])`
  reports, Then the Maniac line is `TAG strength for line-up tag,maniac,maniac,maniac,maniac,maniac: lower 95% bound
  <x> BB/100, REPORTED (REQ-030.2: no pass bar)` with `<x>` negative, the other two lines end `, PASS`, the output
  ends `Result: PASS\n` and the exit code is 0. With a Maniac lower bound above 0 the line still ends `REPORTED
  (REQ-030.2: no pass bar)`. (AC#1 itself is not met; this is the revised REQ-030.2 behaviour that replaces it.)
- Verification: acceptance `tests/playtest/maniac-report.acceptance.test.ts::the five-Maniac verdict is reported and does not fail the run`

### SPEC-02: Stations and Rocks verdicts and crashed shards still fail
- Verifies: AC#4, AC#5
- Behaviour: Given a Stations TAG pooled lower bound below 0 (others above 0), When `--strength` reports, Then the
  Stations line ends `, FAIL`, the output ends `Result: FAIL\n` and the exit code is 1; likewise for a Rocks lower
  bound below 0. Given the five-Maniac shards exit with `code: null` (others good, `--hands 6`), Then `Shard 2 failed:
  stopped before finishing` is printed, the Maniac line reads `lower 95% bound n/a BB/100, REPORTED (REQ-030.2: no
  pass bar)`, the output ends `Result: FAIL\n` and the exit code is 1.
- Verification: acceptance `tests/playtest/maniac-report.acceptance.test.ts::a failing Stations or Rocks bound or a crashed shard still fails the run`

### SPEC-03: REQ-030.2 is revised and the decision and probes are recorded
- Verifies: AC#5, AC#3
- Behaviour: Given the build, When `dreams/limit-holdem-trainer/requirements.md` is read, Then REQ-030.2 has the D-4
  text, the REQ-030 statement and fit criterion have the §5 text (pass bars for Calling stations and Rocks only), and
  a changelog row `1.20` cites `User (TASK-6.32 Q-1)`. When `doit/TASK-6.32/story-doc.md` is read, Then it holds the
  §9 probe table, and for each rule tried (v1-v6, bust, cbet, agg, aggr, m1-m5) the rule, its poker justification and
  the reason it was rejected (golden spots broken, WTSD, band broken, or AC#1 bar not reached); it states that no
  advice or range rule changed, that AC#1 stays unticked, and the user's Q-1 = B decision with its date.
- Verification: manual `grep -n "REQ-030.2\|^| 1.20 " dreams/limit-holdem-trainer/requirements.md` and a read of `doit/TASK-6.32/story-doc.md`

### SPEC-04: Advice, bots, bands and golden spots are untouched
- Verifies: AC#2
- Behaviour: Given the build, When `git diff --stat main...HEAD -- src/advice src/bots tests/golden` runs, Then it is
  empty. When the golden suite runs, Then all 300 tests pass. When the style-band checks run on seeds 42, 7 and 1234,
  Then every band holds (`style-bands` passes for each seed and `--check-styles` prints `Style check: passed` per
  seed).
- Verification: command `npx vitest run tests/golden && TLH_SLOW_TESTS=1 npx vitest run tests/bots/style-bands.acceptance.test.ts tests/playtest/check-styles.acceptance.test.ts` (band runs opt-in, slow)

### SPEC-05: Stations and Rocks still clear the bar; the Maniac result is recorded
- Verifies: AC#4, AC#1
- Behaviour: Given seed 42, 100,000 6-max hands, When the five-Calling-stations and five-Rocks lists run, Then TAG's
  lower 95% bound is above 0 for both, and both numbers are recorded in the story doc. When `npm run playtest --
  --hands 100000 --size 6 --seed 42 --lineup tag,maniac,maniac,maniac,maniac,maniac` runs, Then its TAG row is
  recorded in the story doc (expected -3.85, CI -5.08 to -2.61) as the REQ-030.2 measurement; AC#1 stays unticked.
- Verification: command `TLH_SLOW_TESTS=1 npx vitest run tests/playtest/tag-strength.acceptance.test.ts` plus the AC#1 playtest command (both opt-in, slow; never in `npm test` or push CI)

### SPEC-06: Report-only list and usage text
- Verifies: AC#5
- Behaviour: Given `REPORT_ONLY_LINE_UPS`, Then it equals `['tag,maniac,maniac,maniac,maniac,maniac']` and every
  entry is in `STRENGTH_LINE_UPS`; `MILLION_USAGE` contains `against the Calling stations and the Rocks; the Maniac
  table is reported only (REQ-030.2)` and no longer contains `at every table\n`.
- Verification: unit `tests/playtest/shards.test.ts::report-only strength line-ups`

## 7. Edge cases
- Missing TAG row / crashed report-only shard: SPEC-02 (`n/a`, still `REPORTED`; shard failure fails the run).
- Maniac lower bound above 0: still `REPORTED`, no PASS claim (SPEC-01).
- Stations or Rocks missing TAG row: unchanged `n/a … FAIL` (TASK-6.12 behaviour, SPEC-02 covers the failing path).
- Invalid input and usage errors: unchanged (TASK-6.12).
- Concurrency, permissions: N/A (no new I/O).

## 8. Security considerations
- No new trust boundary, input, dependency, secret or randomness. Shard stdout parsing unchanged. N/A.

## 9. Non-functional
- Nothing new runs in `npm test` or push CI. The 100k-hand runs stay opt-in (`TLH_SLOW_TESTS=1`, `npm run test:slow`,
  `npm run playtest:million`; about 5 min for the Maniac table and about 14 min for Stations on the dev machine).
- New fast tests use the fake shard runner; each completes in well under 1 s.

Probe evidence for AC#3 (spec time, scratch worktrees since removed; seed order 42 / 7 / 1234; 10k = 10,000 6-max
hands `--lineup tag,maniac×5`; bands = 100,000-hand Mixed `--check-styles` on all three seeds; golden =
`npx vitest run tests/golden`). The story doc copies this table and adds each rule's justification and rejection
reason:

| Variant | Rule | TAG vs 5 Maniacs, 10k (BB/100) | 100k seed 42 (BB/100, 95% CI) | Bands 42/7/1234 | Golden | Rejected because |
|---|---|---|---|---|---|---|
| base | REQ-035.5 as is | -2.46 / 0.07 / -3.18 | -3.85 (-5.08 to -2.61), TASK-6.12 | pass | 300/300 | (kept, Q-1 = B) |
| v4 | bet keeps all classes | -0.18 / 2.84 / -0.28 | not run | not run | 8 spots + 1 graded fail | golden; bar not reached at 10k |
| raise+pair | raise keeps Strong, Pair, Draw | not run | not run | not run | 6 spots fail | golden |
| v1 | bet keeps all; raise keeps S/P/D | 2.01 / 4.68 / 4.91 | +2.75 (+1.30 to +4.20) pass | pass (TAG agg 56.4-56.7) | 13 spots + 1 graded fail | golden; all-TAG WTSD 63.5%; advice calls with no pair/no draw |
| v2 | bet and raise keep all | 3.32 / 5.85 / 4.81 | +3.52 (+2.04 to +5.01) pass | pass | 13 spots + 1 graded fail | as v1 |
| v3 | v1 + call keeps all | 4.38 / 7.14 / 5.82 | +4.09 (+2.64 to +5.54) pass | pass | 33 spots + 1 graded fail | as v1, worse golden |
| v5 | bet keeps all on turn/river only | -1.59 / 0.91 / -2.61 | not run | not run | 1 spot fails | bar not reached |
| v6 | v5 + raise keeps pair on turn/river | -1.08 / 1.35 / -1.49 | not run | not run | 1 spot fails | bar not reached |
| bust | turn/river bet keeps busted draws | -1.84 / 0.07 / -2.46 | not run | not run | 300/300 | bar not reached |
| cbet | preflop raiser's flop bet keeps all | -3.18 / -2.41 / 0.76 | not run | not run | 300/300 | bar not reached |
| agg | preflop raiser's bets keep all, every street | 0.26 / 2.44 / -0.23 | -1.29 (-2.57 to -0.01) fail | not run | 1 spot fails | bar not reached |
| aggr | agg + preflop raiser's raises keep all | 1.69 / 4.67 / 2.65 | not run | not run | 4 spots fail | golden (88, 66 folds flip) |
| m1 | Maniac only: postflop check→bet 0.6→0.4 | -1.18 / 0.97 / -1.11 | not run | not run | unaffected | bar not reached |
| m2 | m1 + fold→call 0.8→0.9 | -0.30 / 1.68 / -0.68 | not run | not run | unaffected | bar not reached |
| m3 | Maniac check→bet 0.3 | 1.51 / 2.35 / 0.04 | +1.02 (-0.18 to +2.23) fail | fail: TAG agg 67.4 > 66 | unaffected | band; bar |
| m4 | Maniac check→bet 0.2 | 1.94 / 4.93 / 1.87 | -0.73 (-1.94 to +0.48) fail | fail: TAG agg 69.7 | unaffected | band; bar |
| m5 | Maniac check→bet 0.3, fold→call 0.9 | 1.75 / 2.31 / 0.94 | not run | fail: TAG agg 67.5 | unaffected | band |

- Justifications to carry into the story doc for the main candidates: bet keeps air (in fixed limit a bet costs one
  small bet to win a pot of several, so bettors bluff and semi-bluff, above all the preflop raiser's continuation
  bets); raise keeps pairs (the commonest limit raise is top pair raising for value and protection).
- v1 golden flips from fold to call: `6max-flop-sb-fold-64s`, `6max-flop-bb-fold-95o`, `hu-flop-btn-fold-73s`,
  `fr-flop-btn-fold-66`, `6max-flop-hj-fold-88`, `6max-flop-co-fold-j9s`, `fr-river-utg-fold-jts` (calling a single
  bet with 6-high, 7-high or 9-high and no draw). v1 fast suite: 16 files / 20 tests fail; all-TAG WTSD 63.5% at 2,000
  hands (allowed 30-50, healthy 30-42).

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run playtest:million -- --strength`
- New tests (path → SPEC ids):
  - `tests/playtest/maniac-report.acceptance.test.ts` → SPEC-01, SPEC-02 (fast, fake runner)
  - `tests/playtest/shards.test.ts::report-only strength line-ups` → SPEC-06
  - Locked edit: `tests/playtest/million-strength.acceptance.test.ts:103,140-152,162-164` (D-3, owner TASK-6.12)
- End-to-end scenario for the Judge:
  1. `npx vitest run tests/golden` → 300 passed; `git diff --stat main...HEAD -- src/advice src/bots tests/golden` → empty.
  2. `npm run playtest -- --hands 100000 --size 6 --seed 42 --lineup tag,maniac,maniac,maniac,maniac,maniac` (opt-in,
     about 5 min) → TAG row matches the story doc.
  3. `npm run playtest:million -- --strength` (opt-in, about 15 min with parallel shards) → Stations and Rocks
     `PASS`, Maniacs `REPORTED (REQ-030.2: no pass bar)`, `Result: PASS`, exit 0.
  4. `TLH_SLOW_TESTS=1 npx vitest run tests/playtest/tag-strength.acceptance.test.ts tests/bots/style-bands.acceptance.test.ts tests/playtest/check-styles.acceptance.test.ts` → pass.
  5. Read REQ-030 in `dreams/limit-holdem-trainer/requirements.md` and the story doc (SPEC-03).

## 11. Open questions
- None. Q-1 answered: option B (user, 2026-11-30).

## 12. Clarifications log
See `doit/TASK-6.32/qa.md`.
