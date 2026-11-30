---
id: doc-250
title: 'TASK-11.11: See whether I met the G-2 goal after 5,000 hands'
type: other
created_date: '2026-11-30T20:08:00Z'
updated_date: '2026-11-30T20:08:00Z'
---
# TASK-11.11: See whether I met the G-2 goal after 5,000 hands

Status: Done · Completed: 2026-11-30 · Epic: TASK-11 — Track progress over time · Milestone: m-2 · Requirements: REQ-040 (040.3), REQ-049 (049.4), REQ-048.9 · Branch: doit/TASK-11.11

## What was asked
Once 5,000 hands of any kind are stored, the Statistics screen should say whether the G-2 goal was met: unhinted Major errors per 100 hands in hands 4,001–5,000 must be at most half the rate in the first 1,000 hands. Below 5,000 stored hands there is no verdict. Hinted decisions never count, and no filter changes the result. AC#6 also asks the Major and BB/100 chart captions to use one "(G-n)" convention, with the user's choice recorded. Spec: doit/TASK-11.11/spec.md.

## Assumptions made without asking — please review
Autopilot ran this story, so the questions below were auto-accepted at the recommended option. All are reversible.

| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| Q-1 | One-line wording. Met: "G-2 goal met: 3.1 Major errors per 100 hands in hands 4,001–5,000, at most half your first-1,000 rate of 6.2." Not met: same, with "not met" and "more than half". Rates use one decimal and an en dash. | yes | Names both rates and the rule in plain words. | Change `g2VerdictText` in `src/stats/trends.ts`. |
| Q-2 | The verdict is the last line inside the Major-error card (`p.stats-g2-verdict[data-met]`), green when met and amber when not. | yes | It is about Major errors, and no locked test sees it. | Move the paragraph in `StatisticsScreen.tsx`. |
| **Q-3** | **Caption convention (AC#6, named as the user's choice).** Both captions keep their goal tag: Major "Dashed line: half your first-1,000 rate (G-2)" (unchanged) and BB/100 "Dashed line: break-even (G-3)" (was untagged). | yes | The storyboard text already has the tag. Dropping the tag from both would have meant unlocking 4 locked e2e specs. | Drop the tag from both captions and unlock the 4 e2e specs that assert the BB/100 caption. |
| A-1 | "First 1,000" and "hands 4,001–5,000" are positions 1–1,000 and 4,001–5,000 of every stored hand in `orderHands` order (session start, then sessionId, then hand number). With more than 5,000 hands the windows stay fixed, so the verdict does not move with later play. | yes | G-2 names fixed hand numbers, and this is the order the G-2 target already uses. | Use a rolling window over the latest 1,000 hands. |
| A-2 | "Stored hands of any kind" means every valid hand `trendData` returns: any game type, table size or line-up, with or without hinted decisions, forced folds included. | yes | Same rule as the G-2 target threshold (TASK-11.3 A-2). Invalid records are already skipped. | Count raw IndexedDB rows. |
| A-3 | A baseline of 0.0 counts as met only when the later rate is also 0.0 (0 ≤ 0/2). | yes | Applies "at most half" literally. | Show no verdict when the baseline is 0. |
| A-4 | `StatisticsView.g2Verdict` is optional. It is present only when at least 5,000 hands are stored, and both `statisticsView` and `filteredStatisticsView` carry it. | yes | No existing test stores 5,000 hands, so no existing view `toEqual` changes. | Make it a required `G2Verdict \| null` and edit every view literal in tests. |
| A-5 | The verdict ignores the Group by select as well as the filters. | yes | The task says "whatever filter is set", and grouping only shapes chart points. | — |
| A-6 | No verdict while the view is loading or after a failed read. | yes | There is no data to judge. | — |
| A-7 | The storyboard gains the verdict line in the Major-error card, in the met style. | yes | TASK-11.8 kept the storyboard in step the same way. | Leave the storyboard unchanged. |

Decision D-2: "met" compares exact counts (2 × later Majors ≤ baseline Majors), not the rounded G-2 target. Both windows hold exactly 1,000 hands, so the shown rates are exact tenths and always agree with the verdict.

## What was built
- `src/stats/trends.ts`: `G2_VERDICT_HANDS` (5,000), `G2Verdict` (`baseline`, `later`, `met`), `g2Verdict(ordered)` and `g2VerdictText(verdict)`. `statisticsView` builds the verdict from the one ordered array of all hands, shared with the G-2 target, so there is a single sort. `BB100_GOAL` becomes "Dashed line: break-even (G-3)".
- `src/ui/stats/StatisticsScreen.tsx`: the verdict paragraph, the last line of the Major-error card. It also shows when the card shows a message instead of a chart.
- `src/ui/styles.css`: green `#5fd38d` when met, amber `#ffb44c` when not.
- `dreams/limit-holdem-trainer/storyboards/Stats.dc.html`, `docs/stats/trends.md`: storyboard and docs updated (new "G-2 verdict" section, caption text, test list).
- No change to `App.tsx`, the engine, bots, advice, stored record formats or dependencies. No new IndexedDB read.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01 | AC#1 | Acceptance test: 4,999 mixed hands give no verdict key and no text; the 5,000th hand adds it | PASS | `tests/stats/g2-verdict.acceptance.test.tsx` |
| SPEC-02, 03 | AC#2, AC#3 | 6.2 vs 3.1 is met, 6.2 vs 3.2 is not met, with session start order differing from id order | PASS | same file |
| SPEC-04 | AC#4 | 30 unhinted plus 40 hinted gives a later rate of 3.0, met | PASS | same file |
| SPEC-05 | AC#5 | Cash + Heads-up gives the same result as All | PASS | same file |
| SPEC-06 | AC#6 | Both captions carry a "(G-n)" tag | PASS | same file, `trends.test.ts` |
| SPEC-07 | unit | Verdict function, view plumbing, text | PASS | `tests/stats/trends.test.ts` |
| SPEC-08, 09 | e2e | App flow 4,999 to 5,000 hands, filters, axe, request origins; layout at 1280×720 with default and wide fonts | PASS | `e2e/statistics-g2-verdict.spec.ts`, 4 tests (2 × Chromium, WebKit) |
| SPEC-10 to 12 | DoD | lint, typecheck, `npm test`, golden spots, engine/bots/advice diff empty | PASS | gate `build-1.json` |

- `npm test`: 446 files passed / 11 skipped; 1,854 tests passed / 68 skipped. `src/stats/trends.ts` has 100% line coverage. Lint and typecheck are clean. Existing Statistics e2e: 30 passed in both browsers.
- Judge round 1: PASS, 12/12 items, all ACs and DoD items checked, integrity check clean (no hard-coded or test-aware code).
- Judge's own e2e seed: 4 sessions (1300/1700/1200/800 hands) whose start order differs from id order, with hinted Majors at the window edges.
  - At 4,999 hands there was no verdict.
  - At 5,000 hands exactly one line appeared: "G-2 goal not met: 2.4 Major errors per 100 hands in hands 4,001–5,000, more than half your first-1,000 rate of 4.7."
  - It was the last line of the Major-error card, in amber, and identical across all 180 filter/grouping combinations.
- Judge's boundary holdout: 47/23 is met and 47/24 is not. Hinted Majors are excluded. A baseline of 0 with a later count of 0 is met.

## Review
One round, nothing blocking (code and security).

### Non-blocking review notes (deliberately not fixed)
- MINOR (code): the change is 697 lines against a 650 budget. The extra lines are tests and docs (the two new test files are about 436 lines).
- NIT (code): the storyboard BB/100 chart entry carries `verdict: ''` only so the conditional is false. The design tool may still show a placeholder verdict in that card.
- MINOR (security): a tampered IndexedDB record can hold up to 400 unhinted Majors per hand, so the verdict, the Major chart and the G-2 target can show an implausibly high rate. It pre-dates this story, and only someone who edits their own database sees it. React renders the text safely and there is no crash path.

## How to try it
- `npm test`
- `npx playwright test e2e/statistics-g2-verdict.spec.ts`
- In the app, store 5,000 hands, open Statistics and read the last line of the Major-error card. It disappears if fewer than 5,000 hands are stored.

## Run metrics
Questions asked 0 (3 auto-accepted) · assumptions logged 7 (A-1 to A-7, plus Q-1 to Q-3 auto-accepted) · review rounds 1 · judge rounds 1 · gate runs 1 · escalations 0 · changed lines 697 across 8 files.

## Known limitations and follow-ups
- Not doing, by design: no progress note before 5,000 hands (for example "3,210 so far"), no G-3 or G-4 verdict, no speed work for 100,000 hands (TASK-11.12).
- The G-2 verdict is fixed to the first 5,000 stored hands. It does not roll as more hands are played (A-1).

### Not tracked (infra, below the value bar)
- Security MINOR: the 400-unhinted-Majors-per-hand tamper case (see above).
- MINOR: the line budget overrun (697 vs 650).
- NIT: the storyboard placeholder for an empty verdict.

## Lessons for the factory (proposals — not applied)
- The 650-line budget was too low for a story with two new test files and docs. When a spec plans two or more new test files, size the line budget from the test plan.
