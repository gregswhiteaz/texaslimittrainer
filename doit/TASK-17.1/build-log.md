# Build log — TASK-17.1

## BUILD (round 1) — blocked on SPEC-09 / D-3

- Implemented the §5 rule in `src/advice/ranges.ts` (`narrowRange(…, potInBets?)`, Air order key, `potInBetsBefore`,
  `estimateOpponentRanges` passes P on flop/turn bets only).
- `npx vitest run tests/golden`: failures match the spec-time prototype exactly — 7 postflop fold spots not clear-cut
  (5.2, 6.6, 8.0, 9.8, 4.5, 7.0, 7.6) and the gutshot graded example.
- Exhaustive hole-card search (validator-legal combos only, exact advice numbers), best fold call-fold margin:
  - `6max-flop-sb-fold-64s`: 5.2 (6c 4c) — no hole cards reach 10.
  - `hu-flop-btn-fold-73s`: 9.2 (6c 3c) — no hole cards reach 10.
  - `6max-turn-utg-fold-a7s`: 5.7 (As 3s) — no hole cards reach 10.
  - `fr-flop-btn-fold-66`: only 6s 6h passes, at exactly 10.0.
  - `fr-river-utg-fold-jts`: only Jd Td passes, at 10.4.
  - `6max-flop-bb-fold-95o`: feasible (6d 2d 14.2, 4d 2d 13.6, …).
  - `6max-turn-co-fold-22`: feasible (Kd 8d 18.6, Ad 7d 14.7, …).
  - Gutshot graded example (Q-2): feasible — Td 4c, minor call-fold-margin 8.4, exact equity, call recommended.
- Wrote `blocked.json` (D-3 hole-card-only re-authoring infeasible for 3 spots); stopped before re-authoring golden
  data, re-pins and new tests.

### Mixed 6-max `--check-styles`, 100,000 hands, seed 42 — BEFORE (base 630bc01, exit 0, ~3 min)

- TAG: VPIP 18.8%, PFR 14.4%, aggression 61.2%
- Calling station: VPIP 59.7%, PFR 7.1%, aggression 19.0%
- Maniac: VPIP 55.6%, PFR 53.0%, aggression 82.6%
- Rock: VPIP 8.4%, PFR 7.0%, aggression 51.3%
- Ended at showdown: 38,610
- User seat (TAG, seat 1): 1.17 BB/100 (95% CI 0.27 to 2.06)
- `Style check: passed`

AFTER figures: not yet measured (blocked).

## FIX (round 2) — resume per fix-brief (Q-5), then blocked on SPEC-10 trips margin and the 3-seat re-pin

Brief items:
- Golden fold spots, hole cards only where ≥ 10.5 is reachable: fixed. `6max-flop-bb-fold-95o` → `6max-flop-bb-fold-62s`
  (6d 2d, 14.2); `6max-turn-co-fold-22` → `6max-turn-co-fold-k8s` (Kd 8d, 18.6).
- Line/board changes (Q-5): fixed. `6max-flop-sb-fold-64s` → `6max-flop-sb-fold-96s` (SB limp, BB check, SB bet, BB
  raise; 9c 6c; 11.6). `hu-flop-btn-fold-73s` → `hu-flop-btn-fold-32s` (BTN limp, BB check and bet; 3d 2d; 11.0).
  `6max-turn-utg-fold-a7s` id kept (BB 3-bets preflop, hero calls; Ac 7c; 20.5). `fr-flop-btn-fold-66` id kept
  (board 9s Kd Jh; 13.9). `fr-river-utg-fold-jts` id kept (river 2s; 11.5). Street, size, position, action,
  multiway status and coverage counts unchanged; justifications rewritten.
- Change-log table: fixed. New section in `docs/advice/golden-spots.md` with one row per spot or example, saying what changed and why.
- Gutshot example: fixed. Td 4c, minor call-fold-margin 8.4; only that row of graded-lines re-pinned.
- Q-3 re-pins: done in the §5 files (list in changes.md). Judgment calls:
  - `ranges.test.ts`: the P-aware river-view fixture no longer empties the turn check (flop Air becomes Draw on
    the turn), so the river-view CO now re-raises the flop. Every assertion is kept, including the A-5 skip.
  - `review-numbers`: 3 more strings moved besides the spec's two (28.3 → 30.1, 54.5 → 55.7, 33.7 → 36.3).
  - Maniac examples C, D and H; calling-station example B kept the same hand at new points.
- New tests, docs (SPEC-11 greps pass), lint, typecheck and format: done.

Commands and results:
- `npm test`: 2 failed | 2104 passed | 69 skipped (551 files). Both failures are `graded-postflop-check-major-6max-turn-trips`
  (29 → 29.2, still major aggression-margin), a second graded example the prototype missed → `blocked.json`.
- `npm run lint`, `npm run typecheck`: pass. Grade.ts, golden.ts, package.json, src/ui|table|storage|engine|bots, e2e
  and public are unchanged since 630bc01.
- `npm run test:slow`: 4 failed | 130 passed (33 files).
  - Expected (Q-4, unedited): postflop-folding AC#2 WTSD 46.9 (469 > 420); tag-short-handed 3 seats WTSD 49.0,
    4 seats 48.5.
  - check-styles-three-seats: aggression 62.1, not > 65 (exit 0, Style check passed). The §5 re-pin to
    `toBeGreaterThan(62)` was denied by the auto-mode permission classifier, so the file is unedited → `blocked.json`.
- e2e: not run.

### Mixed 6-max `--check-styles`, 100,000 hands, seed 42 — AFTER (exit 0, 3:05)

- TAG: VPIP 18.8%, PFR 14.4%, aggression 59.1% (before 61.2)
- Calling station: VPIP 59.7%, PFR 7.1%, aggression 18.6% (before 19.0)
- Maniac: VPIP 55.6%, PFR 53.0%, aggression 82.6% (unchanged)
- Rock: VPIP 8.4%, PFR 7.0%, aggression 49.8% (before 51.3)
- Ended at showdown: 41,482 (before 38,610)
- User seat (TAG, seat 1): 2.10 BB/100 (95% CI 1.18 to 3.03) (before 1.17)
- `Style check: passed`

## FIX round 2 (Q-6, Q-7)

- Q-6: fixed. `graded-postflop-check-major-6max-turn-trips` margin re-pinned 29 → 29.2 in
  `tests/golden/graded-examples.json` and its row in `tests/golden/graded-lines.acceptance.test.ts` (one-line TASK-17.1
  comment); "Id kept" row added to the TASK-17.1 change-log table in `docs/advice/golden-spots.md`, plus one intro
  sentence noting the re-pinned margin.
- Q-7: not edited, as directed. `tests/playtest/check-styles-three-seats.acceptance.test.ts` (aggression 62.1, not > 65)
  is now the third expected opt-in slow failure alongside the 2 WTSD files; TASK-16.7 owns restoring it.

Commands and results:
- `npm test`: 539 files passed | 12 skipped; 2106 tests passed | 69 skipped, 0 failed.
- `npm run lint`, `npm run typecheck`: pass.
- Playtest and `test:slow` not rerun (figures above unchanged).

## FIX round 3 (judge round 1: SPEC-14, J-1-01; decision Q-8)

- SPEC-14 / J-1-01: fixed by re-pointing (Q-8, preferred option). A throwaway Playwright search (deleted) played the
  check/call hand for about 560 replay codes; 9e3779b9 00000001 00000002 00000139 gives exactly the §5 pattern
  (Preflop Call $4 / Fold / Major, Flop Call $4 / Fold / Minor, Turn Call $8 / Fold / Major, River Call $8 / Fold /
  Major) and Cal still wins $50. `e2e/review.spec.ts` now uses it as `REVIEW_WORDS` (with a TASK-17.1 comment) in
  that one test. Only the board cards in `PINNED_ENTRIES` changed (Qs Js 8c / Qh / Kc). Every assertion is kept, and
  the grades, badge colours, winner line and hand-2 dealer/stacks pass unchanged.
- LOW story-document item: left for the documentor, as directed.

Commands and results:
- `npx playwright test e2e/review.spec.ts -g "after a played hand" --project=chromium`: 1 passed.
- `npm run e2e` (full run, both browsers): 900 passed, 48 skipped (opt-in slow), 0 failed (4.4 min). Exit 0.
- The gate's `npm test` happened to run at the same time as the e2e run and hit timeouts in the heavy playtest
  files. Re-run alone, see below.
- `npm test` (alone): 539 files passed | 12 skipped; 2106 tests passed | 69 skipped, 0 failed. The fix-2 and fix-3 gate
  failures were timeouts from overlapping with the e2e run and then with this run, not real failures.
- `npm run lint`, `npm run typecheck`: pass.
