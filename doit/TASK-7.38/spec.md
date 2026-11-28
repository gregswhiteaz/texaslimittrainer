# Spec: TASK-7.38 — Review the heads-up and full-ring preflop charts with the user

Status: READY (approved 2026-11-28)
Task: TASK-7.38 · Parent/epic: TASK-7 (Get trustworthy advice) · Requirements: n/a (follow-up from TASK-7.27, doc-164) · Dream: limit-holdem-trainer

## 1. Summary
The heads-up chart (6 spots) and 30 of the 52 full-ring spots were written by Claude in TASK-7.6 and have never been
reviewed. The other 22 full-ring spots were signed off in TASK-7.41 (18 re-raise spots) and TASK-7.42 (4 blind-defence
spots). Claude audited the 36 spots at spec time: dominance, width, seat order, text against grid, and the approved
6-max chart. That gives an 8-item change list (19 cells, 2 texts); item C-8 changes the full-ring `BB blind-defence` grid,
which TASK-7.42 had signed off. The user approved the whole list (Q-1 A, Q-2 A). The builder applies it, adds a test that guards the fixes
and pins the reviewed grids, and writes a sign-off package.

## 2. Scope
- In scope:
  - `src/advice/charts/heads-up.json`: the cell edits C-1 to C-4 (§5). The HU texts stay as they are, because they
    already describe the fixed grids.
  - `src/advice/charts/full-ring.json`: the cell edits C-5 to C-7, the 2 re-justified texts (§5), and C-8 (Q-2 A).
  - New acceptance test `tests/advice/chart-review.acceptance.test.ts` (SPEC-01 to SPEC-05).
  - The sign-off package at
    `/private/tmp/claude-501/-Users-gregwhite-Documents-claudeworkspaces-limitholdem/4f7a755b-7d9f-4f95-8508-90fc0fabf0c8/scratchpad/t738/signoff.md`
    (SPEC-06). The builder hook blocks the work folder, so the package is written outside it.
- Not doing:
  - The 18 re-raise / re-raise-not-mine spots (TASK-7.41) and `SB/BB blind-defence-early` and `SB blind-defence`
    (TASK-7.42). `BB blind-defence` changes only by C-8 (Q-2 A).
  - The 6-max chart, `rock.json`, `tag.json`, opponent ranges (`src/advice/ranges*`), chart format, `chart:print`
    code, UI, explanations/labels, golden spots (no golden cell changes, §3).
  - Re-authoring widths: every spot stays inside its `tests/advice/reference-charts.test.ts` band, and the bands do
    not change.
  - Making full-ring seats match the 6-max seat for seat (see §3 "6-max comparison"). This is recorded as "approve as
    is".
  - Backlog notes. The orchestrator records the user's decisions on the task (AC#1 "recorded on this task").
  - Any playtest run outside the opt-in `npm run test:slow` group.
- Scope budget: files=3, lines=300   (2 chart JSON files ~30 changed lines; new acceptance test ~250; the sign-off
  package is outside the repo)

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | The new test pins each reviewed grid with a SHA-256 of its 13 grid rows joined by `\n`, read from the JSON file. That is 36 spots, plus `full-ring BB blind-defence` (Q-2 A). A later edit of a signed-off grid then needs a deliberate, owner-listed re-pin. | yes | It records the sign-off in code, as AC#1 asks, in ~40 lines instead of ~470 lines of literal rows | Literal rows in the test; no pin (rely on SPEC-01/02 only) |
| A-2 | A fix removes a dominance inversion with the fewest cell edits, and keeps continue/raise % in band. If two fixes are equally small, the one that fits the spot's own "Why:" text wins. For heads-up, that is high cards over offsuit connectors ("Hands are valued mostly by high cards and pairs", HU chart text). | yes | The user wants minimal hand-checking. Small diffs are easy to review. | Re-author whole spots |
| A-3 | "Earlier seat never wider" is checked on continue sets (raise or call) for the full-ring `unopened`, `limpers`, `raise` and `raise-and-calls` spots, from UTG (or UTG+1 for limpers) to BTN. SB and BB are left out: they are out of position, so they may be narrower than BTN (as in the approved 6-max chart). | yes | Same reasoning as the 6-max chart (6-max SB limpers is narrower than BTN) | Include SB |

## 3. Current system
- **Charts (codebase).**
  - `src/advice/charts/heads-up.json` and `full-ring.json` keep each spot as `{position, situation, justification,
    grid}`. The grid is 13 rows of space-padded tokens: suited cells above the diagonal, offsuit below. Example:
    `src/advice/charts/heads-up.json:11-24`.
  - Spot order is set in `APPLICABLE_SPOTS` (`src/advice/preflop-chart.ts:65-93`). Heads-up has 6 spots and full
    ring 52; the 30 in-scope full-ring spots are `unopened` ×8, `limpers` ×8, `raise` ×7, `raise-and-calls` ×7.
  - Bands, 72o-folds, firm R/F and the "text not copied from 6-max" rule live in
    `tests/advice/reference-charts.test.ts:20-70,95-174` (unlocked).
- **A-4 dominance rule (codebase).** `tests/advice/six-max-chart.acceptance.test.ts:27-60` (locked, TASK-7.19/7.40).
  It defines `level`: fold 0; borderline fold 1; borderline continue leaning to fold 2; otherwise 3. Call and raise
  rank the same. `dominancePairs` gives `[Y, X]` when Y's two ranks are each ≥ X's (offsuit), or, for suited hands,
  the same high card where Y has the higher kicker and X's kicker is 6 or higher. An inversion is
  `level(Y) < level(X)`. The 6-max chart has none (`:120`).
- **Audit at spec time (codebase, probe).** I ran `npm run chart:print -- heads-up` / `-- full-ring` and a scratch
  script that applies the A-4 rule, widths and A-3 seat order to every spot. Findings for the 36 spots:

  | Spot | Inversions | Seat order | Text vs grid | Verdict |
  |---|---|---|---|---|
  | HU BTN unopened | 23 (94o/84o/93o/83o/73o fold, but 74o/64o/54o/53o/43o continue; 63o F*/C) | n/a | "fold only the worst offsuit trash" contradicted by 94o/84o folding | C-1 |
  | HU BB limpers | 0 | n/a | ok | approve as is |
  | HU BTN raise | 25 (76o/65o/54o call while 96o/86o/T5o/J4o… fold) | n/a | "call with … reasonable high-card hand" contradicted | C-2 |
  | HU BTN re-raise | 2 (87o C over 97o F, T7o F*/C) | n/a | "pair, an ace or two high cards" contradicted by 87o | C-3 |
  | HU BB re-raise | 0 | n/a | ok | approve as is |
  | HU BB blind-defence | 22 (same shape as C-1; 74o C*/F under 64o C) | n/a | "Only the weakest offsuit hands fold" contradicted | C-4 |
  | FR 8 unopened | 0 | raise sets widen seat by seat (already tested, `reference-charts.test.ts:155-163`) | all 8 agree | approve as is |
  | FR BTN limpers | 2 (QTo F*/C over KTo F, QJo F) | ok | ok | C-5 |
  | FR other 7 limpers | 0 | ok | SB limpers: "complete with pairs and suited hands", but AQo/AJo/KQo complete too | C-6 (SB) |
  | FR UTG+1 raise | 0 | AQo F*/C while UTG and MP have AQo C*/F: UTG (4.7%) is wider than UTG+1 (4.2%) | "call with tens and nines … fold the rest", but AQs calls | C-7 |
  | FR other 6 raise | 0 | ok after C-7 | ok | approve as is |
  | FR 7 raise-and-calls | 0 | ok | ok | approve as is |

  Out of scope but asked (Q-2): `FR BB blind-defence` (signed off in TASK-7.42 with cells unchanged) has 13
  inversions. 98o C and 87o F*/C continue while K8o, Q8o, J8o, T8o, K7o, Q7o, J7o, T7o and 97o fold.
- **6-max comparison (codebase).** `SEATS_BEFORE_BUTTON` (`src/advice/preflop-chart.ts:49-53`) maps FR LJ to 6-max
  UTG, FR HJ to HJ, CO to CO and BTN to BTN. Seat for seat, the full-ring opens are 0.5–3.3 points tighter (LJ 15.5 vs
  16.0, HJ 18.4 vs 19.2, CO 24.6 vs 27.0, BTN 37.3 vs 40.6). This matches the chart text ("we enter far fewer pots
  than at six-handed"), so it is approve as is. The FR SB limpers spot raises AQo nowhere, unlike every other FR
  limpers spot (UTG+1 to BTN and BB) and the approved 6-max SB limpers. That is C-6.
- **Probe of the change list (codebase).** In a scratch worktree I applied C-1 to C-8, all at the recommended values.
  - The audit then shows 0 inversions in all 58 heads-up and full-ring spots, and no A-3 seat-order breaks.
  - `vitest run` (all but tests/ci, tests/git, tests/toolchain) gave 316 files passed, 1450 tests passed, 0 failed.
    So no locked test, golden spot or seeded example shifts in the regular suite.
  - `npm run test:slow`: 27 files and 114 tests passed.
  - The worktree has been removed.
- **Golden spots (codebase).** `tests/golden/preflop-spots.json` (locked, TASK-7.11) holds 20 heads-up and 52
  full-ring entries. None of them sits on a changed cell. The nearest are `hu-btn-unopened-83o` (fold, unchanged) and
  `fr-bb-blind-defence-94o` (fold, unchanged).
- **Subset parents (codebase).** TASK-7.41/7.42 tests use `BB blind-defence` as the parent of BB re-raise /
  re-raise-not-mine / blind-defence-early (`tests/advice/full-ring-re-raise-split.acceptance.test.ts`,
  `tests/advice/blind-defence-split.acceptance.test.ts`). All three fold 98o and 87o, so C-8 keeps them subsets. The
  probe confirms this.
- Existing code to reuse:
  - `tests/advice/six-max-chart.acceptance.test.ts:27-60` `level`, `dominancePairs`, `inversions`, `token` → copy into
    the new test (tests do not import each other).
  - `src/advice/chart-print.ts:18` `spotWidths` → before/after widths in the test and the package.
  - `FULL_RING_CHART`, `HEADS_UP_CHART` from `src/advice/preflop.ts`; `HAND_CLASSES`, `comboCount` from
    `src/advice/hand-class.ts`.
  - `npm run chart:print -- heads-up` / `-- full-ring` → the package's before/after blocks. Save the base-commit
    output first.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | Apply the change list C-1 to C-7 (§5) with the 2 new texts. The other 29 in-scope spots are approved as they are. | Approve with edits; approve the charts as they are | The audit found only these issues; each fix is the smallest one in band (A-2) | yes | user (Q-1 A) |
| D-2 | `FR BB blind-defence`: C-8 folds 98o and 87o (2 cells, continue 36.3% → 35.4%). Its text is unchanged. | Widen 10 offsuit cells to ~44% (close to 6-max 46.3%); leave it as signed off in TASK-7.42 | It is the smallest fix and keeps the TASK-7.41/7.42 subset parents. But it changes a grid that was signed off. | yes | user (Q-2 A) |
| D-3 | Any re-pin the build needs is pre-approved: a locked test, golden spot or seeded example. It follows the TASK-7.40 A-8 method (replace expected values, keep the check count, never loosen) and is listed in the package with its owners. The probe found none in the regular suite. | Stop and ask per file | Same as TASK-7.41 D-7 and TASK-7.42 D-7 | yes | user (Q-1 A) |

## 5. Design

### Files to create / modify
- `src/advice/charts/heads-up.json` — cells C-1 to C-4.
- `src/advice/charts/full-ring.json` — cells C-5 to C-7, the `UTG+1 raise` and `SB limpers` justifications, and C-8
  (Q-2 A).
- `tests/advice/chart-review.acceptance.test.ts` (new) — SPEC-01 to SPEC-05.

### Change list (approved: Q-1 A, Q-2 A)
Notation: `F` fold, `C` call/complete/check, `R` raise, `*` borderline, `/X` alternative.

| ID | Spot | Hand: before → after | Reason |
|---|---|---|---|
| C-1 | HU BTN unopened | 94o F→C, 84o F→C, 53o C→F, 43o C→F, 63o F*/C→F | 94o/84o beat 74o/64o/54o card for card. 53o/43o/63o are the worst offsuit hands left. Continue 88.2% and raise 76.5% unchanged; call % unchanged. |
| C-2 | HU BTN raise | 76o C→F, 65o C→F, 54o C→F | Offsuit connectors called while higher cards (96o, 86o, T5o, J4o) folded. Continue 66.5% → 63.8%. |
| C-3 | HU BTN re-raise | 87o C→F | 97o and T7o* fold. The text says "pair, ace or two high cards". Continue 57.5% → 56.6%. |
| C-4 | HU BB blind-defence | 94o F→C, 84o F→C, 74o C*/F→C, 53o C→F, 43o C→F | Same shape as C-1. 74o was half a step below 64o. Continue 88.2% and raise 19.8% unchanged. |
| C-5 | FR BTN limpers | QTo F*/C→F | KTo and QJo (both better) fold. Matches CO limpers. Widths unchanged (19.2%). |
| C-6 | FR SB limpers | AQo C→R | Every other FR limpers spot and the approved 6-max SB limpers raise AQo. Raise 3.8% → 4.7%; continue 16.7% unchanged. |
| C-7 | FR UTG+1 raise | AQo F*/C→C*/F | UTG and MP both have C*/F; UTG+1 must not be narrower than UTG. Continue 4.2% → 5.1% (band 4–12). |
| C-8 (Q-2 A) | FR BB blind-defence | 98o C→F, 87o F*/C→F | Removes all 13 inversions. Continue 36.3% → 35.4% (band 30–55). |

Re-justified texts (≥ 15 words, not copied from 6-max):
- `full-ring UTG+1 raise`: "Facing an under-the-gun raise, the tightest range at the table, we need a very strong
  hand to continue. We re-raise queens or better and ace-king, treat jacks as a close re-raise, call with tens, nines
  and ace-queen suited, call ace-queen offsuit as a close decision, and fold the rest."
- `full-ring SB limpers`: "The small blind completes for half a bet, so many hands are worth seeing a flop, but we
  act first after it. We raise only premium hands and ace-queen, which play well out of position, and complete with
  pairs, suited hands and the better offsuit broadway cards."

### Components, interfaces and data
- No code or format change. Edited cells keep the token layout (each token padded to 5 characters, rows
  right-trimmed, as in today's files) and pass `npx prettier --check`.
- The new test reads `FULL_RING_CHART`/`HEADS_UP_CHART` (parsed cells) for SPEC-01 to SPEC-03 and SPEC-05. For
  SPEC-04 it reads the raw JSON grid rows (`readFileSync` + `REPO_ROOT` from `tests/support/sandbox`, as in
  `reference-charts.test.ts:2-8`).

### Rules and algorithms
1. Inversions are counted with the copied A-4 helpers, including the suited pairs (`offsuitOnly = false`).
2. Seat order follows A-3. For each situation S in {unopened, limpers, raise, raise-and-calls} and each pair of
   positions i < j in `[UTG, UTG+1, MP, LJ, HJ, CO, BTN]` where both spots exist, `continue(i) ⊆ continue(j)`.
3. Pins: `sha256(grid.join('\n'))` for each pinned spot, keyed `"<size> <position> <situation>"`. The builder
   computes the hashes from the final approved JSON. The test lists them literally.

### Re-pins (owners from every `doit/*/state.json` `locked_tests`)
- Regular suite: none. The probe with C-1 to C-8 passed everything. Locked files that read these charts and stayed
  green:
  - `tests/advice/table-sizes.acceptance.test.ts` (TASK-7.6), `chart-print-sizes.acceptance.test.ts` (TASK-7.27),
    `chart-print.acceptance.test.ts` (TASK-7.19), `preflop-chart-edges.acceptance.test.ts` (TASK-7.20);
  - `full-ring-re-raise-split.acceptance.test.ts` (TASK-7.41), `blind-defence-split.acceptance.test.ts` (TASK-7.42),
    `preflop.acceptance.test.ts` (TASK-7.2), `preflop-voided-raise.acceptance.test.ts` (TASK-10.17, TASK-7.40);
  - `size-ranges.acceptance.test.ts` (TASK-7.26), `small-table-ranges.acceptance.test.ts` (TASK-7.35);
  - `tests/golden/preflop.acceptance.test.ts` (TASK-7.11, TASK-7.40, TASK-7.41, TASK-7.42) and
    `tests/golden/preflop-spots.json` (TASK-7.11);
  - `tests/engine/heads-up.acceptance.test.ts` (TASK-1.11), `tests/stats/preflop-leaks.acceptance.test.ts` and
    `tests/ui/report-preflop-leaks.acceptance.test.tsx` (TASK-10.6).
- Slow group (opt-in), which reads these charts through bots and playtests:
  - `tests/advice/size-ranges-playtest.acceptance.test.ts` (TASK-7.26);
  - `tests/advice/small-table-ranges-playtest.acceptance.test.ts` (TASK-7.35);
  - `tests/playtest/heads-up.acceptance.test.ts` (TASK-1.11);
  - `tests/advice/explanations.acceptance.test.ts` (TASK-7.10);
  - `tests/bots/tag-short-handed-playtest.acceptance.test.ts` (TASK-7.37);
  - `tests/playtest/check-styles*.acceptance.test.ts` (TASK-6.11/6.25/7.46);
  - `tests/stats/healthy-ranges-tag.acceptance.test.ts` (TASK-10.3).

  The probe result is in SLOW-PROBE below. If one shifts in the build, re-pin it under D-3 and list it in the
  package. Never widen a band to make a test pass.
- SLOW-PROBE: `npm run test:slow` with C-1 to C-8 applied: 27 files and 114 tests passed, 0 failed (989 s). So no slow-group re-pin is expected either.

### Error handling and configuration
- A malformed token makes `parseChart` throw `ChartValidationError` at import (existing behaviour). No configuration
  and no dependencies.

## 6. Behaviour specification

### SPEC-01: No dominance inversions in the reviewed spots
- Verifies: AC#1
- Behaviour: Given the heads-up and full-ring charts, When the A-4 inversions are counted for each of the 36 reviewed
  spots (plus `full-ring BB blind-defence` (Q-2 A)), Then the list is empty. A failure prints
  `<size> <spot>: <Y>:<token> < <X>:<token>`.
- Verification: acceptance `tests/advice/chart-review.acceptance.test.ts::AC#1 the reviewed heads-up and full-ring spots have no dominance inversions`

### SPEC-02: An earlier full-ring seat never continues wider than a later one
- Verifies: AC#1
- Behaviour: Given the full-ring chart, When rule 2 (§5) is applied, Then no class continues at an earlier seat
  while folding at a later seat. For example, `UTG raise` AQo C*/F requires `UTG+1 raise` AQo to continue (C-7).
- Verification: acceptance `tests/advice/chart-review.acceptance.test.ts::AC#1 an earlier full-ring seat never continues wider than a later one`

### SPEC-03: Each approved change is applied, and the widths stay in band
- Verifies: AC#1
- Behaviour: Given the approved change list (C-1 to C-8), Then:
  - each listed cell has its "after" token (e.g. `heads-up BTN unopened 94o` = `C`, `full-ring SB limpers AQo` = `R`,
    `full-ring UTG+1 raise AQo` = `C*/F`);
  - each changed spot's continue and raise % equal the §5 "after" values to 0.1;
  - the 2 re-justified texts equal the §5 text exactly.
- Verification: acceptance `tests/advice/chart-review.acceptance.test.ts::AC#1 each approved change is applied`

### SPEC-04: The signed-off grids are pinned
- Verifies: AC#1
- Behaviour: Given the JSON chart files, When each pinned spot's grid rows are hashed (rule 3), Then every hash equals
  the value in the test (37 spots), and the set of pinned keys is exactly the reviewed spots.
- Verification: acceptance `tests/advice/chart-review.acceptance.test.ts::AC#1 the signed-off heads-up and full-ring grids are pinned`

### SPEC-05: Unreviewed and other-task spots are untouched
- Verifies: AC#1
- Behaviour: Given the base commit `6089250e`, When the build is done, Then
  `git diff 6089250e -- src/advice/charts/` changes only the cells and texts in the approved list. The 6-max file,
  the 18 TASK-7.41 spots, and the 3 TASK-7.42 spots other than `full-ring BB blind-defence` are byte-identical.
- Verification: command `git diff --stat 6089250e -- src/advice/charts/six-max.json` (empty) and the package's §2 cell
  diff, which the builder produces with a scratch script and the Judge re-runs

### SPEC-06: Sign-off confirms the applied cells and texts match the approved list
- Verifies: AC#1
- Behaviour: The user's review decision is `doit/TASK-7.38/qa.md` (Q-1 A, Q-2 A). Given the build, the builder
  diffs every grid cell and justification in `src/advice/charts/heads-up.json` and `full-ring.json` against base
  `6089250e` with a scratch script, and compares the result with the §5 change list (C-1 to C-8 and the 2 texts).
  - If they match exactly (same spot, hand, before and after token; no other cell or text changed), the builder
    writes
    `/private/tmp/claude-501/-Users-gregwhite-Documents-claudeworkspaces-limitholdem/4f7a755b-7d9f-4f95-8508-90fc0fabf0c8/scratchpad/t738/signoff.md`
    with these sections: base commit; the applied list (spot, hand, before → after, reason); before and after
    `chart:print` widths for each changed spot; the line "All 19 cells and 2 texts match the approved list
    (qa.md Q-1 A, Q-2 A)"; re-pins with owners (or "none"); and the `npm test` and `npm run test:slow` summary lines.
  - On any mismatch (a missing, extra or different cell or text), the builder writes `blocked.json` in the same
    scratch folder instead, listing each mismatch as `{spot, hand_or_text, expected, actual}`, and stops.
- Verification: manual the Judge re-runs the cell diff against `6089250e` and checks that `signoff.md` exists, that
  `blocked.json` does not, and that the applied list equals §5

### SPEC-07: Every check still passes
- Verifies: AC#1
- Behaviour: Given the build, Then `npm test`, `npm run lint` and `npm run typecheck` exit 0, and
  `npm run test:slow` exits 0 (with any D-3 re-pins listed).
- Verification: command `npm test && npm run lint && npm run typecheck && npm run test:slow`

## 7. Edge cases
- No spot is exempted from SPEC-01, SPEC-02 or SPEC-04: all of C-1 to C-8 are approved (Q-1 A, Q-2 A).
- A borderline cell made firm (63o, 74o, QTo): the token loses `*` and its alternative. Otherwise parseChart rejects
  an alternative on a firm cell (`reference-charts.test.ts:139-142`).
- Concurrency, permissions, invalid input: N/A (static data files).

## 8. Security considerations
N/A. Static JSON data changes, plus a test. No input, secrets, randomness or new dependencies.

## 9. Non-functional
- The new test reads 2 small JSON files: well under 1 s. No slow work is added to `npm test`. Playtests stay in the
  opt-in `npm run test:slow` group.

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run chart:print -- heads-up && npm run chart:print -- full-ring`
- New tests: `tests/advice/chart-review.acceptance.test.ts` → SPEC-01 to SPEC-05. Command checks → SPEC-05, SPEC-07.
  Manual → SPEC-06.
- End-to-end for the Judge:
  1. Run both `chart:print` commands and check the changed cells against §5.
  2. Run `npm test`, then `npm run test:slow`.
  3. Open the sign-off package.

## 11. Open questions
None. Q-1 and Q-2 were answered A (Recommended) on 2026-11-28 (`doit/TASK-7.38/qa.md`). They are folded into
D-1 to D-3, §5, SPEC-01, SPEC-03, SPEC-04 and SPEC-06.

## 12. Clarifications log
See `doit/TASK-7.38/qa.md`.
