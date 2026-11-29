# Spec: TASK-6.32 — Make TAG beat a table of five Maniacs

Status: DRAFT
Task: TASK-6.32 · Parent/epic: TASK-6 · Requirements: REQ-030.2 (and REQ-030.1, REQ-030.3, REQ-061.2; touches REQ-035.5, REQ-046 if Q-1 option A) · Dream: limit-holdem-trainer

## 1. Summary
REQ-030.2 asks TAG to beat five Maniacs over 100,000 hands at 95% confidence; at seed 42 it measures -3.85 BB/100
(CI -5.08 to -2.61). Spec-time probes (§9) found shared advice-rule changes that do clear the bar (best: a bet keeps
every class and a raise also keeps pairs, +2.75 BB/100, CI +1.30 to +4.20) and keep every style band on seeds
42/7/1234. But each of them stops 13+ golden spots being clear-cut, makes the user's advice call bets with no pair and
no draw (6-high, 7-high, 9-high) against typical opponents, and pushes all-TAG WTSD to 63.5%. The healthy WTSD range
(REQ-046) is 30-42%. So this is the AC#5 case. The recommended outcome (Q-1, option B) keeps the advice unchanged,
revises REQ-030.2 so the five-Maniac result is measured and reported with no pass bar, and makes
`playtest:million -- --strength` report that table without failing on it. If the user chooses option A instead, this
spec is rewritten in REVISE mode around the rule change in §5 "Option A".

## 2. Scope
- In scope (option B, recommended):
  - `dreams/limit-holdem-trainer/requirements.md`: REQ-030.2 reworded, the REQ-030 statement and fit criterion
    adjusted, changelog row 1.20.
  - `src/playtest/shards.ts`: the five-Maniac line-up's `TAG strength` line ends `REPORTED` and no longer counts
    toward `Result:` or the exit code; `MILLION_USAGE` text updated.
  - Tests: `tests/playtest/million-strength.acceptance.test.ts` (TASK-6.12, locked: one expectation changes, see
    D-3), new `tests/playtest/maniac-report.acceptance.test.ts`, `tests/playtest/shards.test.ts` unit addition.
  - `README.md` "TAG strength" paragraph (lines 149-157).
  - Story doc: the probe table in §9, with each rule tried and why it was rejected (AC#3).
- Not doing:
  - No change to `src/advice/**`, `src/bots/**`, any style JSON, chart, range file, golden spot or graded example.
  - No change to the style bands (REQ-027), healthy ranges (REQ-046) or `tests/playtest/tag-strength.acceptance.test.ts`.
  - No observed-stats use by bots (REQ-029.2 and REQ-029.3 unchanged).
  - No 100k runs added to `npm test` or push CI. They stay opt-in (`TLH_SLOW_TESTS=1`, manual workflow).
  - No change to the `tag-strength.yml` workflow (it runs the same command; it now exits 0 when Stations and Rocks pass).
- Scope budget: files=7, lines=160

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | The report-only verdict line reads `TAG strength for line-up tag,maniac,maniac,maniac,maniac,maniac: lower 95% bound <x> BB/100, REPORTED (REQ-030.2: no pass bar)`. | yes | Keeps the existing line prefix and number format (`src/playtest/shards.ts:316`), so the parsers and readers still work. Developer tool output, not app UI. | `INFO`; omit the verdict line |
| A-2 | A crashed or missing five-Maniac shard still fails the run (`Shard n failed`, `Result: FAIL`). | yes | The shard-failure rule is separate from the strength verdict (`src/playtest/shards.ts:359`). A crash is a real defect. | Ignore Maniac shard failures too |
| A-3 | The five-Maniac table stays in `STRENGTH_LINE_UPS` and its pooled lines are still printed. | yes | REQ-030.4 reporting and trend tracking. TASK-6.12 D-5 kept it in the run. | Drop it from `--strength` |
| A-4 | The recorded REQ-030.2 measurement is the seed-42 100k result at build time (expected -3.85, CI -5.08 to -2.61, since no rule changes). | yes | Same command as AC#1. | Pool three seeds |

## 3. Current system
- Range narrowing: `src/advice/ranges.ts:61-67` `KEEP` (bet: Strong/Pair/Draw; check: Pair/Draw/Air; call:
  Pair/Draw; raise: Strong/Draw), applied per street in `estimateOpponentRanges` (`src/advice/ranges.ts:714-724`).
  The table is fixed by REQ-035.5 (`dreams/limit-holdem-trainer/requirements.md:645`) and documented in
  `docs/advice/range-model.md:376-390`. `CONTINUE_CLASSES` = call ∪ raise (`src/advice/ranges.ts:588`, REQ-033.6).
- Every bot starts from `recommend` with `BOT_ADVICE` (`src/bots/tag.ts:38`), so a range-rule change moves the user's
  advice and all four bots (REQ-026.1, REQ-029.2 at `requirements.md:492,541`).
- Golden spots: `tests/golden/postflop-spots.json` (120 spots) must be clear-cut (call-fold margin ≥ 10,
  aggression margin ≥ 15; `docs/advice/golden-spots.md:108-122`). Earlier rule changes replaced spots that stopped
  being clear-cut like-for-like (`docs/advice/golden-spots.md:219-245`, TASK-7.32: 13 spots).
- Strength mode: `src/playtest/shards.ts:20-31` (`STRENGTH_LINE_UPS`), `:300-320` (`strengthLines`, verdict and
  `passed`), `:345-359` (report, `Result:`), `:486-487` (exit code), `:79` (usage). Locked test
  `tests/playtest/million-strength.acceptance.test.ts:141-170` expects the Maniac verdict to be `FAIL`, `Result: FAIL`
  and exit 1 for a low Maniac bound.
- Healthy WTSD 6-max 30-42% (`src/stats/healthy-ranges.json:48-51`). The all-TAG fast check allows 30-50%
  (`tests/advice/postflop-folding.acceptance.test.ts:27-28,249-256`).
- Tests: Vitest (`npm test`). Slow checks are opt-in via `TLH_SLOW_TESTS=1` and `npm run test:slow` (`package.json`).
- Existing code to reuse:
  - `src/playtest/shards.ts` `strengthLines` / `poolStrength` → add the report-only branch; no new pooling.
  - `tests/playtest/million-strength.acceptance.test.ts` `fakeRunner` / `capture` → drive the new acceptance test.
  - `tests/playtest/tag-strength.acceptance.test.ts` → AC#4 re-run of Stations and Rocks (unchanged, slow).
  - `tests/bots/style-bands.acceptance.test.ts`, `tests/playtest/check-styles.acceptance.test.ts`, `tests/golden/` → AC#2.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | The AC#5 outcome applies: tuning can't meet AC#1 without breaking other confirmed rules. Recommend revising REQ-030.2 to report-only. | A: KEEP change (bet keeps all, raise keeps pairs) + re-author golden spots + REQ-035.5; C: Maniac retune; D: bots read observed stats | §9: A passes AC#1 and bands but breaks golden clear-cut (13 spots + 1 graded), REQ-046 WTSD and the quality of typical-player advice. C breaks the TAG aggression band and still fails AC#1. D breaks REQ-029.2/029.3. | yes | [NEEDS CLARIFICATION: Q-1, see §11] |
| D-2 | Under B, the five-Maniac verdict is `REPORTED` and excluded from `Result:` and the exit code; the line-up and pooled lines stay. | Remove the table from `--strength` | REQ-030.4 still wants the number visible. | yes | user (Q-1) |
| D-3 | Edit locked `tests/playtest/million-strength.acceptance.test.ts` only where it pins the Maniac `FAIL` verdict (`:141-152`); the crash case (`:154-169`) stays. | Leave it failing; delete the case | The pinned behaviour is the one this story changes on purpose. | yes | user (Q-1) |

## 5. Design

### Files to create / modify
- `dreams/limit-holdem-trainer/requirements.md` — REQ-030 statement, REQ-030.2, fit criterion, changelog 1.20
- `src/playtest/shards.ts` — report-only verdict for the five-Maniac line-up; usage text
- `tests/playtest/maniac-report.acceptance.test.ts` — new: SPEC-01, SPEC-02
- `tests/playtest/million-strength.acceptance.test.ts` — locked edit per D-3
- `tests/playtest/shards.test.ts` — unit: `REPORT_ONLY_LINE_UPS` contents
- `README.md` — "TAG strength" paragraph
- `doit/TASK-6.32/story-doc.md` — probe table and decision (written at the docs stage)

### Components, interfaces and data
- `src/playtest/shards.ts`: `export const REPORT_ONLY_LINE_UPS: readonly StrengthLineUp[] = ['tag,maniac,maniac,maniac,maniac,maniac']`.
  In `strengthLines`, for a line-up in that list the verdict suffix is `REPORTED (REQ-030.2: no pass bar)` and
  `passed` is not changed. Other line-ups are unchanged: `PASS` / `FAIL` with lower > 0. A missing TAG row on a
  report-only line-up prints `lower 95% bound n/a BB/100, REPORTED (REQ-030.2: no pass bar)`. The run still fails
  through the shard-failure count (A-2).
- `MILLION_USAGE` `--strength` sentence ends: `fails unless TAG's pooled lower 95% bound is above 0 BB/100 against
  the Calling stations and the Rocks; the Maniac table is reported only (REQ-030.2)`.
- REQ-030.2 new text (proposed, subject to Q-1):
  `REQ-030.2: TAG vs five Maniacs: TAG BB/100 and its 95% confidence interval are measured and reported; there is
  no pass bar (TASK-6.32 Q-1: the shared advice cannot beat five Maniacs without breaking golden spots and healthy
  WTSD).` Statement: "…a TAG bot seated with five Calling stations or five Rocks shall win at a positive rate; its
  result against five Maniacs is reported." Fit criterion: "Two harness runs (Calling stations, Rocks) each report
  TAG's lower 95% bound above 0; the five-Maniac run is reported." Changelog `| 1.20 | <date> | TASK-6.32: REQ-030.2
  report-only (no pass bar) … | User (TASK-6.32 Q-1) |`.

### Rules and algorithms
- Example: Stations lower 9.5 (PASS), Maniacs lower -5.08, Rocks lower 5.03 (PASS) → Maniac line
  `…lower 95% bound -5.08 BB/100, REPORTED (REQ-030.2: no pass bar)`, `Result: PASS`, exit 0.
- Stations lower -0.5 → `FAIL`, `Result: FAIL`, exit 1 (unchanged).

### Option A (only if the user picks it at Q-1; the probe evidence for REQ-061.2 justifications)
- `KEEP.bet = Strong, Pair, Draw, Air`. Justification: in fixed limit a bet costs one small bet to win a pot of
  several, so bettors bluff and semi-bluff with air, above all the preflop raiser's continuation bets. A bet alone
  doesn't show strength.
- `KEEP.raise = Strong, Pair, Draw`. Justification: the commonest limit raise is top pair raising for value and
  protection, so a raise doesn't rule out a pair.
- `CONTINUE_CLASSES` stays Strong, Pair, Draw (call ∪ raise).
- Costs (measured, §9): REQ-035.5 rewording; 13 postflop golden spots and 1 graded example replaced like-for-like;
  about 14 other locked/unit tests re-pinned (16 failing test files in the fast suite); all-TAG WTSD 63.5% at 2,000
  hands, above the healthy 42% (REQ-046 fit criterion), still needing its own fix (unmeasured).

### Error handling and configuration
- No new errors. Usage errors (exit 2) are unchanged.

## 6. Behaviour specification

### SPEC-01: The five-Maniac table is reported, not judged
- Verifies: AC#1, AC#5
- Behaviour: Given `--strength` shard outputs where TAG's Stations and Rocks lower bounds are above 0 and the
  five-Maniac lower bound is -0.50, When `npm run playtest:million -- --strength --hands 600000` reports, Then the
  Maniac line is `TAG strength for line-up tag,maniac,maniac,maniac,maniac,maniac: lower 95% bound -0.50 BB/100,
  REPORTED (REQ-030.2: no pass bar)`, the other two end `, PASS`, the output ends `Result: PASS\n` and the exit code
  is 0.
- Verification: acceptance `tests/playtest/maniac-report.acceptance.test.ts::the five-Maniac verdict is reported and does not fail the run`

### SPEC-02: Stations and Rocks verdicts and crashed shards still fail
- Verifies: AC#4, AC#5
- Behaviour: Given a Stations TAG lower bound of -0.50 (others above 0), When `--strength` reports, Then the Stations
  line ends `, FAIL`, the output ends `Result: FAIL\n` and the exit code is 1. Given the five-Maniac shard exits with
  `code: null`, Then `Shard 2 failed: stopped before finishing` is printed, the Maniac line reads `lower 95% bound n/a
  BB/100, REPORTED (REQ-030.2: no pass bar)`, and the output ends `Result: FAIL\n`, exit 1.
- Verification: acceptance `tests/playtest/maniac-report.acceptance.test.ts::a failing Stations or Rocks bound or a crashed shard still fails the run`

### SPEC-03: REQ-030.2 is revised and the decision recorded
- Verifies: AC#5, AC#3
- Behaviour: Given the build, When `dreams/limit-holdem-trainer/requirements.md` is read, Then REQ-030.2 has the
  §5 text, the REQ-030 statement and fit criterion name only Calling stations and Rocks as pass bars, and a changelog
  row `1.20` cites `TASK-6.32 Q-1`. When the story doc is read, Then it holds the §9 probe table (each rule, its poker
  justification, TAG BB/100 + CI, band and golden result) and states that no advice or range rule changed.
- Verification: manual `grep -n "REQ-030.2\|^| 1.20 " dreams/limit-holdem-trainer/requirements.md` and a read of `doit/TASK-6.32/story-doc.md`

### SPEC-04: Advice, bands and golden spots are untouched
- Verifies: AC#2
- Behaviour: Given the build, When `git diff --stat <base>.. -- src/advice src/bots tests/golden` runs, Then it is
  empty. When the golden suite runs, Then all 300 tests pass. When the style-band checks run on seeds 42, 7 and 1234,
  Then each prints `Style check: passed`.
- Verification: command `npx vitest run tests/golden && TLH_SLOW_TESTS=1 npx vitest run tests/bots/style-bands.acceptance.test.ts tests/playtest/check-styles.acceptance.test.ts`

### SPEC-05: Stations and Rocks still clear the bar; the Maniac result is recorded
- Verifies: AC#4, AC#1
- Behaviour: Given seed 42, 100,000 6-max hands, When the Stations and Rocks lists run, Then TAG's lower 95% bound is
  above 0 for both. When `npm run playtest -- --hands 100000 --size 6 --seed 42 --lineup
  tag,maniac,maniac,maniac,maniac,maniac` runs, Then its TAG row is recorded in the story doc (expected -3.85, CI -5.08
  to -2.61).
- Verification: command `TLH_SLOW_TESTS=1 npx vitest run tests/playtest/tag-strength.acceptance.test.ts` plus the AC#1 command (opt-in, slow)

### SPEC-06: Report-only list contents
- Verifies: AC#5
- Behaviour: Given `REPORT_ONLY_LINE_UPS`, Then it equals `['tag,maniac,maniac,maniac,maniac,maniac']` and is a subset
  of `STRENGTH_LINE_UPS`, and `MILLION_USAGE` contains `the Maniac table is reported only (REQ-030.2)`.
- Verification: unit `tests/playtest/shards.test.ts::report-only strength line-ups`

## 7. Edge cases
- Missing TAG row in a report-only shard: SPEC-02 (n/a, still REPORTED; shard failure fails the run).
- All three lower bounds above 0, including Maniacs: Maniac still `REPORTED` (no PASS claim), `Result: PASS`. Covered
  by the SPEC-01 rule, no separate item.
- Invalid input and usage errors: unchanged (TASK-6.12 SPEC-12/13).
- Concurrency, permissions: N/A (no new I/O).

## 8. Security considerations
- No new trust boundary, input, dependency, secret or randomness. Shard stdout parsing is unchanged. N/A.

## 9. Non-functional
Probe measurements (spec time, scratch worktrees, since removed; seed order 42 / 7 / 1234; 10k = 10,000 6-max hands
`--lineup tag,maniac×5`; bands = 100,000-hand Mixed `--check-styles` on all three seeds; golden = `npx vitest run tests/golden`):

| Variant | Rule | TAG vs 5 Maniacs, 10k (BB/100) | 100k seed 42 (BB/100, 95% CI) | Bands 42/7/1234 | Golden |
|---|---|---|---|---|---|
| base | REQ-035.5 as is | -2.46 / 0.07 / -3.18 | -3.85 (-5.08 to -2.61), TASK-6.12 | pass (TAG 18.8/14.4/~56, Maniac agg ~82) | 300/300 pass |
| v4 | bet keeps all classes | -0.18 / 2.84 / -0.28 | not run | not run | 8 spots + 1 graded fail |
| raise+pair only | raise keeps Strong, Pair, Draw | not run | not run | not run | 6 spots fail |
| v1 | bet keeps all; raise keeps S/P/D | 2.01 / 4.68 / 4.91 | **+2.75 (+1.30 to +4.20) PASS** | pass all 3 (TAG agg 56.4-56.7, Maniac agg 82.1-82.3) | 13 spots + 1 graded fail |
| v2 | bet and raise keep all | 3.32 / 5.85 / 4.81 | **+3.52 (+2.04 to +5.01) PASS** | pass all 3 | 13 spots + 1 graded fail |
| v3 | v1 + call keeps all (CONTINUE = all) | 4.38 / 7.14 / 5.82 | **+4.09 (+2.64 to +5.54) PASS** | pass all 3 (TAG agg ~60, Maniac ~79.8) | 33 spots + 1 graded fail |
| v5 | bet keeps all on turn/river only | -1.59 / 0.91 / -2.61 | not run | not run | 1 spot fails |
| v6 | v5 + raise keeps pair on turn/river | -1.08 / 1.35 / -1.49 | not run | not run | 1 spot fails |
| bust | turn/river bet also keeps busted draws (draw last street, air now) | -1.84 / 0.07 / -2.46 | not run | not run | 300/300 pass |
| cbet | preflop raiser's flop bet keeps all | -3.18 / -2.41 / 0.76 | not run | not run | 300/300 pass |
| agg | preflop raiser's bets keep all, every street | 0.26 / 2.44 / -0.23 | -1.29 (-2.57 to -0.01) FAIL | not run | 1 spot fails |
| aggr | agg + preflop raiser's raises keep all | 1.69 / 4.67 / 2.65 | not run | not run | 4 spots fail (88 and 66 folds flip to call) |
| m1 | Maniac only: postflop check→bet 0.6→0.4 | -1.18 / 0.97 / -1.11 | not run | not run | unaffected |
| m2 | m1 + fold→call 0.8→0.9 | -0.30 / 1.68 / -0.68 | not run | not run | unaffected |
| m3 | Maniac check→bet 0.3 | 1.51 / 2.35 / 0.04 | +1.02 (-0.18 to +2.23) FAIL | **fail**: TAG agg 67.4 (> 66) | unaffected |
| m4 | Maniac check→bet 0.2 | 1.94 / 4.93 / 1.87 | -0.73 (-1.94 to +0.48) FAIL | **fail**: TAG agg 69.7 | unaffected |
| m5 | Maniac check→bet 0.3, fold→call 0.9 | 1.75 / 2.31 / 0.94 | not run | **fail**: TAG agg 67.5 | unaffected |

- Other strength tables, 10k seed 42: base Stations 11.29 (7.67 to 14.90), Rocks 5.42 (3.82 to 7.03); v2 Stations
  10.69, Rocks 5.23; v3 Stations 12.95, Rocks 5.23. v1 was not run on these tables. 100k Stations/Rocks under a
  variant was not measured.
- v1 fast suite (`vitest run`, tooling excluded): 16 files / 20 tests fail, including the golden files,
  `tests/advice/range-model.acceptance.test.ts` (REQ-035.5 pins), the Maniac and Calling-station acceptance tests,
  `tests/ui/review-numbers.acceptance.test.tsx`, `tests/table/{hinted,next-hand,short-stack}.acceptance.test.ts`, and
  `tests/advice/postflop-folding.acceptance.test.ts`. The last one measures **all-TAG WTSD 63.5%** at 2,000 hands
  (allowed 30-50; healthy 30-42).
- Golden spots that v1 flips from fold to call (margin > 0): `6max-flop-sb-fold-64s` (+0.5), `6max-flop-bb-fold-95o`
  (+6.2), `hu-flop-btn-fold-73s` (+5.4), `fr-flop-btn-fold-66` (+6.9), `6max-flop-hj-fold-88` (+5.5),
  `6max-flop-co-fold-j9s` (+5.3), `fr-river-utg-fold-jts` (+3.3). That means calling a single bet with 6-high, 7-high
  or 9-high and no draw.
- Under option B, nothing new runs in `npm test` or push CI. The 100k runs stay opt-in (≈5 min for the Maniac table,
  ≈14 min for Stations on this machine).

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run playtest:million -- --strength`
- New tests (path → SPEC ids):
  - `tests/playtest/maniac-report.acceptance.test.ts` → SPEC-01, SPEC-02 (fast, fake runner)
  - `tests/playtest/shards.test.ts` → SPEC-06
  - Locked edit: `tests/playtest/million-strength.acceptance.test.ts:141-152` (D-3)
- End-to-end scenario for the Judge:
  1. `npx vitest run tests/golden` → 300 passed; `git diff --stat <base>.. -- src/advice src/bots` → empty.
  2. `npm run playtest -- --hands 100000 --size 6 --seed 42 --lineup tag,maniac,maniac,maniac,maniac,maniac` (opt-in,
     about 5 min) → record the TAG row.
  3. `npm run playtest:million -- --strength` (opt-in, about 15 min) → Stations and Rocks `PASS`, Maniacs `REPORTED`,
     `Result: PASS`, exit 0.
  4. `TLH_SLOW_TESTS=1 npx vitest run tests/playtest/tag-strength.acceptance.test.ts tests/bots/style-bands.acceptance.test.ts tests/playtest/check-styles.acceptance.test.ts` → pass.

## 11. Open questions
- [NEEDS CLARIFICATION: Q-1 — TAG can't beat five Maniacs with the current advice. Which way?
  (B, recommended) Keep the advice. Revise REQ-030.2 to "measured and reported, no pass bar", and make `--strength`
  report the Maniac table without failing on it.
  (A) Change REQ-035.5: a bet keeps every class and a raise also keeps pairs. Measured: TAG +2.75, CI +1.30 to +4.20
  (passes), all bands hold. Costs: replace 13 golden spots and 1 graded example, re-pin about 14 tests, the user's
  advice calls single bets with no pair and no draw, and all-TAG WTSD rises to 63.5% (healthy 30-42, REQ-046). That
  WTSD problem needs its own fix, and that fix is unmeasured.
  (B2) Keep a bar but lower it, e.g. "TAG lower bound above -6 BB/100". This is arbitrary and only guards against
  regressions.
  (C) Retune the Maniac (bot only). Measured: fails the TAG aggression band (67.4-69.7 > 66) and still fails AC#1.
  Not viable.]

## 12. Clarifications log
See `doit/TASK-6.32/qa.md`.
