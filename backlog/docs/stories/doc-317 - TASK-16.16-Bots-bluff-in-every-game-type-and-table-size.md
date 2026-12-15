---
id: doc-317
title: 'TASK-16.16: Bots bluff in every game type and table size'
type: other
created_date: '2026-12-15T13:38:00Z'
updated_date: '2026-12-15T13:38:00Z'
---
# TASK-16.16: Bots bluff in every game type and table size

Status: Done · Completed: 2026-12-15 · Epic: TASK-16 — Play against bots that bluff · Milestone: m-6 · Requirements: REQ-110 (REQ-110.10) · Branch: doit/TASK-16.16

## What was asked
Prove that bots bluff in both cash games and Sit & Go at every table size from 2 to 10, and that nothing lets the player turn bluffing off.
- AC#1: seeded cash playtests (`--game cash --lineup mixed --seed 42 --hands 5000`) at sizes 2..10 each record at least 1 bot bluff.
- AC#2: the same for Sit & Go.
- AC#3: the Settings screen and settings store have no option that turns bot bluffing off, and the bluff rules read no setting.

The bluff rules (TASK-16.1/16.3/16.4) and the CLI `Bluffs:` lines (TASK-16.6) already existed, so this is a test-only story. Spec: doit/TASK-16.16/spec.md.

## Assumptions made without asking — please review
All five were accepted as written in qa.md (autopilot, no ask items).

| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| A-1 | "Records at least 1 bot bluff" means the sum of continuation-bet, semi-bluff and river bluffs over all `Bluffs:` lines is at least 1. Any style counts. | yes | The AC says "bot bluff", not "TAG bluff". Only TAG has bluff rules today. | Require each seated style to bluff once Maniac, Rock and Calling station have rules. |
| A-2 | The normal suite runs the AC's flags with `--hands 300`. The literal 5,000-hand runs only happen under `npm run test:slow`. | yes | 18 x 5,000 hands is far too slow for every push. The latest first bluff at seed 42 is hand 208 (cash, 8 seats), so 300 hands has margin. | Change `HANDS` in the test, for example to 500 for more margin. |
| A-3 | Each run also checks `Hands played: <HANDS>` and `Invariant violations: 0`. | yes | Shows the run finished, as "When they finish" says. | Drop those two assertions. |
| A-4 | "The bluff rules read no setting" is checked statically. The relative-import closure of `src/bots/bluff.ts`, `tag.ts` and `decide.ts` must contain no `src/table/settings.ts`, no `src/storage/**` and no `src/ui/**` file. | yes | Bots get only `PlayerView`, style data and a random generator, so a setting could only arrive through an import. | Replace with a run-time spy on `readSettings`. |
| A-5 | "No option turns bluffing off" means: no `DEFAULT_SETTINGS` key and no `parseSettings` output key matches `/bluff/i`, and the rendered Settings screen has no `/bluff/i` text. The exact key list is not pinned. | yes | Later stories can add unrelated settings without re-pinning this locked test. The in-table overlay renders the same `SettingsContent`. | Pin the exact six keys. |

## Clarifications and decisions
- No questions were asked (autopilot).
- D-1: AC#1/AC#2 run the AC's exact flags through the CLI `main` in-process, 5,000 hands only under `TLH_SLOW_TESTS=1`, otherwise 300.
- D-2: One `it` per (game, size), so a failure names the exact run. Timeouts are 60 s normal and 180 s slow.
- D-3: The AC#3 test lives in `tests/ui/` as `.tsx`, next to the Settings screen tests.

## What was built
No `src/` change (`git diff --quiet 8e3efdd3 -- src/` is clean).
- `tests/playtest/bluff-everywhere.acceptance.test.ts` (new, 19 tests). Runs `main` for cash and sng at sizes 2..10. Each run must exit 0, print `Hands played: <HANDS>` and `Invariant violations: 0`, and have at least 1 bluff summed over its `Bluffs:` lines. The helper also fails if no `Bluffs:` line matches, so a format change fails loudly instead of counting 0. A 19th test checks that the file is listed in `test:slow`, that `npm test` is `vitest run --coverage`, and that `HANDS` is 5,000 only under `TLH_SLOW_TESTS=1`.
- `tests/ui/bluff-always-on.acceptance.test.tsx` (new, 1 test). Checks the settings keys (defaults and parsed, with a stored `botBluffing: false` dropped), the server-rendered Settings screen text, and the import closure of the bluff rules.
- `package.json`: the new file is appended to the `test:slow` list.

The closure the build measured has 32 files (21 `.ts` plus 11 JSON data files), all under `src/advice/`, `src/bots/` and `src/engine/`. The spec had predicted 21 because it counted only `.ts` files.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01 | AC#1 cash sizes 2..10 | acceptance test, 9 `it`s; real CLI at 5,000 hands | PASS | all 9 runs exit 0 with bluffs |
| SPEC-02 | AC#2 sng sizes 2..10 | acceptance test, 9 `it`s; real CLI at 5,000 hands | PASS | all 9 runs exit 0 with bluffs |
| SPEC-03 | AC#3 no off switch, no setting read | acceptance test | PASS | 5 mutants each fail it |
| SPEC-04 | DoD#4 slow group | acceptance test on `package.json` | PASS | removing the listing fails it |
| SPEC-05 | DoD#5-7 no src change | git diff | PASS | unchanged |
| SPEC-06 | lint, typecheck, tests, slow group | commands | PASS | below |
| SPEC-07 | CI and docs | CI after merge, this doc | Pending CI | below |

Commands (build log and judge):
- `npm run lint` and `npm run typecheck`: exit 0.
- `npm test`: 556 files passed / 12 skipped; 2,217 tests passed / 69 skipped; coverage thresholds met (statements 91.15%, branches 91.29%, functions 87.75%, lines 91.59%).
- `TLH_SLOW_TESTS=1 npx vitest run tests/playtest/bluff-everywhere.acceptance.test.ts`: 19 passed (255 s at build, 260 s at judge). The slowest single 5,000-hand run took 36.5 s against the 180 s timeout.
- `npm run e2e`: 904 passed, 48 skipped.
- `TLH_SLOW_TESTS=1 npm run test:slow`: 152 passed, 1 failed. The failure is `tests/playtest/check-styles-three-seats.acceptance.test.ts` (owned by TASK-16.7), not touched by this story. bluff-everywhere passed 19/19 inside it.

### The 18 five-thousand-hand bluff counts
Seed 42, `--lineup mixed --hands 5000`, run through the CLI. The numbers are the TAG `Bluffs:` line: continuation-bet / semi-bluffs / river bluffs. Every run exited 0 and printed `Hands played: 5000` and `Invariant violations: 0`. The other styles' lines read 0/0/0 and the user seat records none. The judge re-ran all 18 and got identical counts.

| Size | Cash | Sit & Go |
|---|---|---|
| 2 | 498 / 181 / 137 | 497 / 198 / 137 |
| 3 | 162 / 81 / 113 | 202 / 82 / 111 |
| 4 | 88 / 66 / 49 | 110 / 71 / 47 |
| 5 | 78 / 61 / 42 | 78 / 52 / 42 |
| 6 | 144 / 81 / 66 | 113 / 57 / 55 |
| 7 | 105 / 59 / 47 | 137 / 58 / 57 |
| 8 | 55 / 27 / 23 | 72 / 48 / 38 |
| 9 | 46 / 28 / 18 | 67 / 43 / 38 |
| 10 | 65 / 39 / 36 | 109 / 66 / 33 |

Totals over all lines (judge): cash 816/356/203/181/291/211/105/92/140 and sng 832/395/228/172/225/252/158/148/208 for sizes 2..10.

### Judge
Round 1 passed 7/7 with no send-backs. Judge mutation checks were all caught (8 in total):
- adding a bluff key to `DEFAULT_SETTINGS`
- passing a bluff key through `parseSettings`
- adding bluff text to the Settings screen
- importing settings from `bluff.ts`
- a transitive storage import from `bots/style.ts`
- disabling all bluff rules (AC#1 and AC#2 fail, "expected 0 >= 1")
- changing the `Bluffs:` line format (AC#1 fails loudly)
- removing the file from `test:slow`

The unmutated copy passed. `doit.py test-integrity` found nothing.

Branch CI was not run before the judge. Main CI runs after merge, and its result is not part of this document.

DoD#5 (Mixed 6-max `--check-styles`) and DoD#6 (review text, Playwright/axe) are N/A: no bot behaviour, UI or review text changed.

## Review
Round 1: 0 blocking findings. The security review was skipped (test-only change, no src, storage, network, dependency or workflow change).

### Non-blocking review notes (deliberately not fixed)
- MINOR: `tests/playtest/bluff-everywhere.acceptance.test.ts:82`, `expect(HANDS).toBe(SLOW ? 5000 : 300)` repeats the constant definition and cannot fail. It was left in place because deleting an assertion in a locked test is not allowed. The `package.json` checks above it are the real guard.
- NIT: the 18 runs at 300 hands take about 15 s in this file alone (0.5-1.4 s each) and run in parallel with other files. Under coverage and parallel load in `npm test`, each took 3.2-7.6 s. Keep 300 hands; the latest first bluff is at hand 208.
- Judge, LOW: two non-blocking notes, covered by the points above.

## How to try it
- Normal suite: `npx vitest run tests/playtest/bluff-everywhere.acceptance.test.ts tests/ui/bluff-always-on.acceptance.test.tsx`
- Literal 5,000-hand runs: `TLH_SLOW_TESTS=1 npx vitest run tests/playtest/bluff-everywhere.acceptance.test.ts` (about 4 minutes)
- One run by hand: `npm run playtest -- --game cash --lineup mixed --seed 42 --hands 5000 --size 8`, then look at the `Bluffs: TAG` line.

## Run metrics
Questions 0 · assumptions logged 5 (A-1..A-5, all accepted) · review rounds 1 · judge rounds 1 · gate runs 1 · send-backs 0 · escalations 0 · changed lines: 2 new test files plus a one-line `package.json` append (spec budget was 3 files / 220 lines).

## Known limitations and follow-ups
- The normal suite checks 300 hands, not 5,000. The literal AC runs are opt-in only (`test:slow`).
- Only TAG bluffs today. The sum rule (A-1) lets later stories add bluff rules for the other styles without breaking these tests.
- Follow-ups: none for `[trainer]`. The `check-styles-three-seats` failure in `test:slow` is already owned by TASK-16.7.

### Not tracked (below the value bar)
- The tautological `HANDS` assertion at `bluff-everywhere.acceptance.test.ts:82` (MINOR). It is harmless and removing it needs a locked-test edit.
- `[infra]` `test:slow` takes about 4 minutes for this file alone. It has not caused a failure, so it is not tracked.

## Lessons for the factory (proposals — not applied)
- The spec's time estimate for the slow group was about 170 s, but the measured run took 255 s (36.5 s for the slowest test under parallel load). Estimate slow-group time from parallel runs, or state the figure as a range.
- The spec predicted an import closure of 21 files, and the build found 32 because it also counts JSON data files. Specs should say whether data files are counted.
