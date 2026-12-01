---
id: doc-256
title: 'TASK-6.32: Make TAG beat a table of five Maniacs'
type: other
created_date: '2026-12-01T03:35:00Z'
updated_date: '2026-12-01T03:35:00Z'
---
# TASK-6.32: Make TAG beat a table of five Maniacs

Status: Done · Completed: 2026-11-30 · Epic: TASK-6 — Face distinct opponents · Milestone: m-2 · Requirements: REQ-030.2 (also REQ-030.1, .3, .4, REQ-061.2) · Branch: doit/TASK-6.32

## What was asked
AC#1 asked for TAG's 95% lower bound against five Maniacs to be above 0 BB/100 over 100,000 hands. At seed 42 TAG measures -3.85 BB/100 (CI -5.08 to -2.61). The other ACs: AC#2 no style band or golden spot breaks; AC#3 the story doc records each rule tried, its poker justification and why it was rejected; AC#4 the five-Rocks and five-Calling-stations runs stay above 0; AC#5 if the target needs a change that breaks golden spots or a style band, stop and ask the user. Spec: doit/TASK-6.32/spec.md.

**Outcome.** AC#5 applied. Every advice change that cleared the bar broke 13 or more golden spots, loosened the user's advice and pushed all-TAG WTSD far above the healthy range, and a Maniac-only retune broke the TAG aggression band. The user chose option B on 2026-11-30 (Q-1). The advice is unchanged, REQ-030.2 now says the five-Maniac result is measured and reported with no pass bar, and `npm run playtest:million -- --strength` reports that table without failing on it. **No advice, bot, style, chart, range or golden rule changed** (`git diff --stat` on `src/advice`, `src/bots`, `tests/golden` is empty). **AC#1 stays unticked by design** because it cannot be met under B.

## Assumptions made without asking — please review
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| A-1 | The report-only verdict line reads `TAG strength for line-up tag,maniac,maniac,maniac,maniac,maniac: lower 95% bound <x> BB/100, REPORTED (REQ-030.2: no pass bar)`. | yes | Keeps the existing line prefix and number format, so readers and parsers still work. Developer tool output. | Change the suffix in `strengthLines` (`src/playtest/shards.ts`) and the tests that pin it (e.g. `INFO`, or omit the line). |
| A-2 | A crashed or missing five-Maniac shard still fails the run (`Shard n failed`, `Result: FAIL`, exit 1). | yes | Shard failure is counted separately from the strength verdict; a crash is a real defect. | Stop counting report-only shard failures in the report and exit code. |
| A-3 | The five-Maniac table stays in `STRENGTH_LINE_UPS` and its pooled lines are still printed. | yes | REQ-030.4 reporting; TASK-6.12 kept it in the run. | Remove the line-up from `STRENGTH_LINE_UPS`. |
| A-4 | The recorded REQ-030.2 measurement is the single seed-42, 100,000-hand run. | yes | Same command as AC#1. Since no rule changed, it equals the TASK-6.12 figure (-3.85, CI -5.08 to -2.61). | Pool seeds 42, 7 and 1234 and re-record. |

## Clarifications and decisions
- **Q-1 (AC#5): which way, given TAG cannot beat five Maniacs with the shared advice?** Answer, 2026-11-30: **B** (the recommended option). Keep the advice unchanged, revise REQ-030.2 to "measured and reported, no pass bar", and make `--strength` report the table without failing on it. Rejected alternatives: A (advice range change, see probes), B2 (a lowered, arbitrary bar such as > -6), C (Maniac retune, measured not viable), D (bots read observed stats, which breaks REQ-029.2/029.3).
- D-1: AC#5 applies; AC#1 stays unticked. D-2: the Maniac verdict is `REPORTED (REQ-030.2: no pass bar)`, excluded from `Result:` and the exit code; the line-up and pooled lines stay. D-3: locked `tests/playtest/million-strength.acceptance.test.ts` (owner TASK-6.12) edited only where it pinned the Maniac verdict (three expected values and one `it` title; no assertion removed). D-4: REQ-030.2 reworded (see below).
- REQ-030.2 now reads: "TAG vs five Maniacs: TAG BB/100 and its 95% confidence interval are measured and reported; there is no pass bar (TASK-6.32 Q-1: the shared advice cannot beat five Maniacs without breaking golden spots and healthy WTSD)." Changelog row 1.20 (2026-11-30) cites "User (TASK-6.32 Q-1)". The REQ-030 statement and fit criterion now name Calling stations and Rocks as the pass-bar tables.

## Probe table (AC#3, SPEC-03)
Spec-time probes in scratch worktrees (since removed). Seed order 42 / 7 / 1234. "10k" = 10,000 6-max hands, `--lineup tag,maniac,maniac,maniac,maniac,maniac`, TAG BB/100. "100k" = seed 42, 100,000 hands. "Bands" = 100,000-hand Mixed `--check-styles` on all three seeds. "Golden" = `npx vitest run tests/golden`. Background: every bot and the user's advice start from `recommend`, so a change to the opponent-range narrowing in `src/advice/ranges.ts` (`KEEP`, REQ-035.5) moves the user's advice and all four bots. Pass bar for a rule: lower 95% bound above 0 at 100k, with bands, golden and healthy WTSD (REQ-046, 30-42%) intact.

| Variant | Rule | 10k (BB/100) | 100k seed 42 (BB/100, 95% CI) | Bands 42/7/1234 | Golden | Rejected because |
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

### Rule, poker justification (REQ-061.2) and rejection, per variant
The idea behind the range-narrowing changes (v1-v6, bust, cbet, agg, aggr): the advice narrows an opponent's range by the action they took (`KEEP` by action class), dropping hands that "would not do that". Against Maniacs, who bet and raise with almost anything, that narrowing is too tight, so TAG folds or checks hands that are ahead.

- **base** — REQ-035.5 as written: a bet keeps strong/pair/draw, a raise keeps strong/draw, a call keeps pair/draw. Kept: it is what the golden spots and the user's advice are built on.
- **v4 (bet keeps all classes)** — Rule: a bettor's range keeps air too. Justification: in fixed-limit a bet costs one small bet to win a pot of several, so bettors bluff and semi-bluff, above all the preflop raiser's continuation bets; widening a bettor's range makes TAG call down lighter. Rejected: 8 golden spots plus 1 graded example fail, and at 10k it still reaches only -0.18 / 2.84 / -0.28, so the bar is not reliably cleared even before fixing golden.
- **raise+pair (raise keeps Strong, Pair, Draw)** — Rule: a raiser's range also keeps pairs. Justification: the commonest limit raise is top pair raising for value and protection, so dropping pairs from a raiser's range is wrong. Rejected: 6 golden spots fail (not run on Maniacs).
- **v1 (bet keeps all; raise keeps S/P/D)** — Rule: v4 plus raise+pair. Justification: both reasons above together. Result: the only family that clears the bar with all three seeds positive at 10k and +2.75 (+1.30 to +4.20) at 100k, bands pass. Rejected: 13 golden spots plus 1 graded example fail. Seven flip from fold to call (`6max-flop-sb-fold-64s`, `6max-flop-bb-fold-95o`, `hu-flop-btn-fold-73s`, `fr-flop-btn-fold-66`, `6max-flop-hj-fold-88`, `6max-flop-co-fold-j9s`, `fr-river-utg-fold-jts`), that is, the user's advice would call a single bet with 6-high, 7-high or 9-high and no pair or draw. All-TAG WTSD reaches 63.5% at 2,000 hands (fast check allows 30-50, healthy 30-42, REQ-046), and the fast suite fails 16 files / 20 tests. Re-authoring those spots like-for-like (the TASK-7.32 precedent) would mean teaching the user a worse default against typical opponents just to beat one style.
- **v2 (bet and raise keep all)** — Rule: a raise keeps air as well. Justification: the extreme Maniac raises with anything. Result +3.52 (+2.04 to +5.01) at 100k, bands pass. Rejected for the same reasons as v1 (13 + 1 golden, same WTSD and no-pair/no-draw calls).
- **v3 (v1 + call keeps all)** — Rule: a caller keeps air too. Justification: calling stations call with anything. Result +4.09 (+2.64 to +5.54), bands pass. Rejected: as v1 with worse golden damage (33 spots + 1 graded).
- **v5 (bet keeps all on turn/river only)** — Rule: v4 limited to the late streets. Justification: on the turn and river a bet is more often a bluff or thin value bet because draws have bricked, so busted hands stay in a bettor's range. Rejected: only 1 golden spot fails, but 10k gives -1.59 / 0.91 / -2.61, so the bar is not reached.
- **v6 (v5 + raise keeps pair on turn/river)** — Rule: also keep pairs in late-street raise ranges. Justification: top pair raising for value and protection. Rejected: 1 golden spot fails, and -1.08 / 1.35 / -1.49 still does not reach the bar.
- **bust (turn/river bet keeps busted draws)** — Rule: a river bettor's range keeps missed draws. Justification: a missed draw is the standard river bluff (bet because it cannot win by checking). Golden is untouched (300/300). Rejected: -1.84 / 0.07 / -2.46, so the bar is not reached.
- **cbet (preflop raiser's flop bet keeps all)** — Rule: the preflop raiser's flop bet keeps all classes. Justification: the continuation bet is made on most flops regardless of hand because the raiser is expected to have the range advantage. Golden 300/300. Rejected: -3.18 / -2.41 / 0.76, no real movement.
- **agg (preflop raiser's bets keep all, every street)** — Rule: cbet extended to every street. Justification: a Maniac preflop raiser keeps betting. Rejected: 1 golden spot fails and the 100k run is -1.29 (-2.57 to -0.01), still below the bar.
- **aggr (agg + preflop raiser's raises keep all)** — Rule: also raises by the preflop raiser keep all. Justification: same, for a Maniac who raises back. Rejected: 4 golden spots fail (88 and 66 folds flip), and it is the rule that moves the user's advice most for the smallest 10k gain (1.69 / 4.67 / 2.65).
- **m1 (Maniac only: postflop check→bet 0.6→0.4)** — Rule: edit `src/bots/styles/maniac.json` so the Maniac bets less often when checking is open. Justification: a looser, less relentless Maniac is a more realistic and less extreme style, and only that style changes. Golden and advice are unaffected. Rejected: -1.18 / 0.97 / -1.11, bar not reached.
- **m2 (m1 + fold→call 0.8→0.9)** — Rule: the Maniac also folds less to bets. Justification: Maniacs are loose and rarely give up a hand. Rejected: -0.30 / 1.68 / -0.68, bar not reached.
- **m3 (Maniac check→bet 0.3)** — Rule: bet only 30% when checking is open. Justification: as m1, further. Rejected: +1.02 (-0.18 to +2.23) at 100k still fails the bar, and TAG's aggression is 67.4 against a band maximum of 66, so the TAG aggression band breaks.
- **m4 (Maniac check→bet 0.2)** — Rule: as m3 at 0.2. Rejected: -0.73 (-1.94 to +0.48) at 100k, bar not reached, and TAG aggression 69.7 breaks the band.
- **m5 (Maniac check→bet 0.3, fold→call 0.9)** — Rule: m3 plus the m2 fold change. Rejected: TAG aggression 67.5 breaks the band (the 10k result 1.75 / 2.31 / 0.94 does not rescue it).

Conclusion from the probes: the only rules that clear AC#1 (v1, v2, v3) all break 13+ golden spots and loosen the user's advice with no pair and no draw, and every change that leaves golden and advice alone (bust, cbet, v5, v6, m1-m5) either misses the bar or breaks the TAG aggression band. Hence the AC#5 stop and Q-1.

## What was built
- `src/playtest/shards.ts`: new `REPORT_ONLY_LINE_UPS = ['tag,maniac,maniac,maniac,maniac,maniac']`. In `strengthLines` a report-only line-up gets the verdict `REPORTED (REQ-030.2: no pass bar)` (also when the TAG row is missing: `lower 95% bound n/a BB/100, REPORTED …`) and does not change `passed`. Stations and Rocks keep `PASS` when the pooled lower bound is above 0, else `FAIL`. Shard failures still fail the run (A-2). `MILLION_USAGE` `--strength` sentence now says it fails unless TAG's pooled lower bound is above 0 against the Calling stations and the Rocks, and that the Maniac table is reported only.
- `dreams/limit-holdem-trainer/requirements.md`: REQ-030 statement, REQ-030.2, fit criterion, changelog 1.20. The REQ-030.2 row in `dreams/limit-holdem-trainer/rtm.md` was updated to match (uncommitted at doc time, see follow-ups).
- `README.md` "TAG strength" paragraph: Maniac table reported only, exit rule for the two judged tables; still contains `tag-strength.yml`, `npm run playtest:million -- --strength` and `TASK-6.32`.
- Tests: new `tests/playtest/maniac-report.acceptance.test.ts` (SPEC-01, SPEC-02); new unit `report-only strength line-ups` and updated usage pin in `tests/playtest/shards.test.ts` (SPEC-06); locked `tests/playtest/million-strength.acceptance.test.ts` re-pinned per D-3.
- Not changed: `src/advice/**`, `src/bots/**`, charts, ranges, golden spots, style bands, healthy ranges, `.github/workflows/tag-strength.yml`. The 100k runs stay opt-in (never in `npm test` or push CI).

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01 | AC#5, AC#1 | acceptance `maniac-report … the five-Maniac verdict is reported and does not fail the run` | PASS | Negative Maniac bound gives `REPORTED …`, other lines `PASS`, `Result: PASS`, exit 0; a positive Maniac bound is still `REPORTED`. Judge holdouts (lower exactly 0.00, no TAG row) also pass. AC#1 itself unmet by design. |
| SPEC-02 | AC#4, AC#5 | acceptance `… a failing Stations or Rocks bound or a crashed shard still fails the run` | PASS | `FAIL` line, `Result: FAIL`, exit 1; crashed Maniac shard gives `Shard 2 failed`, `n/a … REPORTED`, exit 1. |
| SPEC-03 | AC#5, AC#3 | manual read of requirements.md and this doc | PASS | REQ-030.2 D-4 text, statement, fit criterion, changelog 1.20; probe table and per-variant rejections above. |
| SPEC-04 | AC#2 | `git diff --stat` on `src/advice src/bots tests/golden`; golden suite; band runs | PASS | Diff empty; golden 7 files, 300/300; style bands pass on seeds 42, 7 and 1234 (judge). |
| SPEC-05 | AC#4, AC#1 | seed-42 100k playtests | PASS | See measurements below. |
| SPEC-06 | AC#5 | unit `shards.test.ts::report-only strength line-ups` | PASS | List equals the Maniac line-up and is a subset of `STRENGTH_LINE_UPS`; usage text updated. |

Measurements (seed 42, 100,000 6-max hands, reproduced by the judge):
| Line-up | TAG BB/100 | 95% CI | Status |
|---|---|---|---|
| five Calling stations | +10.93 | 9.76 to 12.09 | lower bound > 0, PASS |
| five Rocks | +5.54 | 5.03 to 6.04 | lower bound > 0, PASS |
| five Maniacs (REQ-030.2) | -3.85 | -5.08 to -2.61 | reported only; AC#1 unmet |

- `npm test`: 462 files passed, 12 skipped; 1888 tests passed, 69 skipped. Lint, typecheck and format clean. Branch CI on 5af88200: CI and Visual success.
- Judge end-to-end `npm run playtest:million -- --strength` (3 shards, seed 42, 100,000 hands): Stations lower 9.77 PASS, Maniacs lower -5.08 REPORTED, Rocks lower 5.04 PASS, `Result: PASS`, exit 0, 0 invariant violations. The judge also ran a mutation check in a scratch worktree: counting the Maniac verdict toward `passed` again fails the new test, and treating Rocks as report-only fails both new tests.
- Judge round 1: PASS, 6 of 6 SPEC items. Finding J-1-01 (story-doc half of SPEC-03 pending) is closed by this document. J-1-02 (the REQ-030.2 row in `rtm.md` was stale) was fixed by the orchestrator.

## Review
Review round 1 (code and security): no findings at any severity. The code reviewer rated every rubric item pass, including the locked-test edit and scope. The gate's line budget was exceeded (191 vs 170, warning only), mostly from the 137-line acceptance test.

### Non-blocking review notes (deliberately not fixed)
None.

## How to try it
- `npm run playtest:million -- --strength` (opt-in, about 15 min with parallel shards): Stations and Rocks end `PASS`, the Maniac line ends `REPORTED (REQ-030.2: no pass bar)`.
- AC#1 measurement: `npm run playtest -- --hands 100000 --size 6 --seed 42 --lineup tag,maniac,maniac,maniac,maniac,maniac` (about 5 min).
- `TLH_SLOW_TESTS=1 npx vitest run tests/playtest/tag-strength.acceptance.test.ts tests/bots/style-bands.acceptance.test.ts tests/playtest/check-styles.acceptance.test.ts`
- `npx vitest run tests/playtest/maniac-report.acceptance.test.ts tests/playtest/shards.test.ts tests/playtest/million-strength.acceptance.test.ts tests/golden`

## Run metrics
Questions asked: 1 (Q-1) · assumptions logged: 4 (A-1..A-4, in the spec) · review rounds: 1 · judge rounds: 1 · gate runs: 3 (the first two failed only on scope/changes-list, see below) · escalations: 1 (Q-1) · changed lines: 191 outside `doit/` by the gate count (budget 170, warn only).

Process note: `state.json` `base_commit` was moved to e2f90d0f after main was merged into the parked branch. With the old base (1981dd52, TASK-6.12 done) the gate counted all of main's changes (26,633 lines) and gate runs 1-2 failed on scope and changes-list; the builder could not edit task state and logged `blocked.json`.

## Known limitations and follow-ups
- AC#1 is unmet by design. TAG loses 3.85 BB/100 (CI -5.08 to -2.61) to five Maniacs at seed 42, and the run reports it with no bar.
- Uncommitted at doc time: the orchestrator's `dreams/limit-holdem-trainer/rtm.md` REQ-030.2 row update (J-1-02) must be committed with the branch.
- Follow-ups: none proposed. A real fix would mean re-authoring 13+ golden spots and REQ-035.5 so advice calls more with no pair and no draw; that was rejected in Q-1.
- Not tracked (infra, below the value bar): the stale `base_commit` after merging main into a parked branch. It caused two failed gate runs but no real defect; see the lesson below.

## Lessons for the factory (proposals — not applied)
- When main is merged into a parked branch, the merge step should reset `state.json` `base_commit` to the merge-base or the merge commit. Here it stayed at the old commit, the gate counted 26,633 lines of main's changes, two gate runs failed on scope, and the builder had to write `blocked.json` and the orchestrator move the base by hand.
- The spec's probe table (§9) had justifications for the main candidates only; asking the spec author to write one justification line per probed variant at spec time would have saved the docs stage and a judge finding (J-1-01).
- The builder hook reserves the story doc for the docs stage, so SPEC-03's doc half could not be proven at judge time. Marking such items "docs-stage" in `spec-items.json` would make the judge result unambiguous.
