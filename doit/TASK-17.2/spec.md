# Spec: TASK-17.2 — River bet ranges keep the balanced share of Air and missed draws

Status: READY (approved 2026-12-14, autopilot)
Task: TASK-17.2 · Parent/epic: TASK-17 · Requirements: REQ-113.2, REQ-113.3, REQ-113.4, REQ-113.5, REQ-113.7, REQ-113.8, REQ-114.1, REQ-114.2 · Dream: bot-bluffing

## 1. Summary
TASK-17.1 gave flop and turn bets the balanced bluff share; a river bet still keeps Strong, Pair and Draw and drops
every Air combo (`src/advice/ranges.ts:768-772`, "The river bet keeps today's rule until TASK-17.2"). This task
applies REQ-113.2 on the river: a river bet keeps the k Strong and Pair combos plus a = ⌊k ÷ (P + 1)⌋ combos chosen
from Air and Draw together (a Draw on the river is a missed draw), lowest showdown value first, with the same order
and too-few rule as TASK-17.1. Bots (`BOT_ADVICE`) and hints share `estimateOpponentRanges`, so a new acceptance test
pins that they narrow identically and that bots never pass observed stats. The golden suite, the moved earlier tests
and the Mixed 6-max `--check-styles` figures are re-checked and recorded.

## 2. Scope
- In scope:
  - `src/advice/ranges.ts`: `narrowRange(…, 'bet', P)` on a 5-card board treats Draw as part of the bluff pool
    (value = Strong and Pair); `estimateOpponentRanges` passes P for a river bet too; doc comments updated.
  - New test `tests/advice/river-bluff-share.acceptance.test.ts` (AC#1..AC#7).
  - `tests/advice/bluff-share.test.ts` (TASK-17.1 unit file, not locked): its "river bets keep today's rule" test is
    rewritten to the new river rule (D-3).
  - Golden data: re-author the 2 river spots the change makes non-clear-cut (D-2), listed with reasons in a new
    `docs/advice/golden-spots.md` section.
  - Re-pin the 4 earlier tests whose pinned seeds or indices moved (§5 "Unlocked files"), never removing or loosening
    an assertion.
  - Docs: `docs/advice/range-model.md` (river row, river rule, worked river example, bots and hints share the
    narrowing), `docs/advice/postflop-rules.md` (`:177` sentence now covers every street).
  - Record the Mixed 6-max `--check-styles` figures (before and after) and the `npm run test:slow` result in
    `doit/TASK-17.2/build-log.md` and the story document.
- Not doing:
  - Flop and turn bet narrowing (TASK-17.1), check, call and raise narrowing, `KEEP`, `AGGRESSION`, the "nothing left"
    and "fully blocked start" rules, `callingRange` / `CONTINUE_CLASSES`, `potInBetsBefore`.
  - Grading rules (`src/advice/grade.ts`), the clear-cut rule (`src/advice/golden.ts:503-530`), thresholds, style
    bands, bot style files, any bot bluff rule (TASK-16.x).
  - Bringing all-TAG WTSD back to ≤ 42 or 3-seat TAG aggression above 65 (TASK-16.7); editing the 3 slow test files
    that already fail on main (§5 "Expected slow-test failures").
  - The REQ-114.3 river-call break-even playtest (TASK-16.15); hint timing (TASK-17.3).
  - Any UI text, review text, storage format, network, `package.json`, CI or tooling change; no new e2e journey
    (the only e2e edit is the D-6 re-pin).
- Scope budget: files=16, lines=530   (ranges.ts ≈ 15; new acceptance test ≈ 280; bluff-share.test.ts ≈ 25; docs ≈ 60;
  postflop-spots.json ≈ 8; re-pins in 4 test files ≈ 30; build log ≈ 60; slack for further index re-pins)

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | `narrowRange` picks the river rule from the board: with `action === 'bet'`, `potInBets` given and `board.length === 5`, value = Strong + Pair and the bluff pool = Air + Draw; with 3 or 4 cards the TASK-17.1 rule applies. No new parameter. | yes | `estimateOpponentRanges` always passes the street's own board (`view.board.slice(0, size)`, `src/advice/ranges.ts:767`), so 5 cards means the river; the signature stays `narrowRange(range, board, action, potInBets?)`, which TASK-17.1's locked test calls. | An explicit `street` argument; a separate `narrowRiverBet` |
| A-2 | Without `potInBets` a river bet keeps today's Strong/Pair/Draw filter (TASK-17.1 A-1 unchanged). | yes | Keeps `narrowRange(…, 'bet')` meaning "every Air dropped" for existing comparisons. | Make P required on the river |
| A-3 | Air and Draw are ordered together by the existing `airKey` (high card rank, low card rank, high suit, low suit; c < d < h < s, `src/advice/ranges.ts:579-584`). Draw class is not a tie-breaker. | yes | REQ-113.2/113.3 say "chosen from Air and Draw together" in the same order. AC#2: 5h3h < 7h6h < Ah8h. | Draws before Air, or after |
| A-4 | P on the river = `potInBetsBefore(view, seat, 'river')` (chips before the bettor's first river bet ÷ big bet), as TASK-17.1 A-2. | yes | Same definition on every street (`src/advice/ranges.ts:615-629`). | — |
| A-5 | The golden change log is a new section `## Changes from TASK-17.2 (river bluff share)` at the end of `docs/advice/golden-spots.md` before `## Originality`, same table shape as the TASK-17.1 section (`:369-389`). | yes | One place for every golden change. | Story document only |
| A-6 | `tests/playtest/games.acceptance.test.ts` AC#7 moves from seed 45 to seed 47 (not 46). | yes | Seed 45 has 0 side pots in 1,000 hands after the change; 46 has 2, 47 has 4 in 1,000 and 9 in 10,000 hands, the widest margin among the next seeds, so TASK-16.x bot changes are less likely to move it again. | Seed 46 (2 and 7) |

## 3. Current system
- Narrowing: `KEEP` (`src/advice/ranges.ts:63-68`), `classifyCombo` (`:562-576`; on a 5-card board a combo with four
  to a flush or an open-ended four-card run is still `draw`, which is the "missed draw" of doc-303's glossary),
  `airKey` (`:579-584`), `narrowRange` (`:590-613`), `potInBetsBefore` (`:615-629`), `estimateOpponentRanges`
  (`:727-780`; river excluded at `:768-772`).
- Users: hints and review via `userAdviceOptions` (`src/advice/recommend.ts:70-74`, `ACTION_RANGE_ADVICE` `:66`);
  bots via `BOT_ADVICE` (`src/bots/tag.ts:38`; `decideTag` `:70-76`, Rock `src/bots/rock.ts:27`, Maniac
  `src/bots/maniac.ts:27-28`); `adviceOptions` (`src/advice/recommend.ts:77-83`) copies only equity, chart and
  opponentRanges, so a bot never forwards `observedOpponents`. The worker's `'bot'` request carries no observed field
  (`src/table/advice-service.ts:15-23`, `:69-72`); hints and grades get the snapshot (`:74-85`,
  `userObservedSnapshot` `src/table/session.ts:756-774`).
- Golden suite: `tests/golden/postflop-spots.json` (120 spots; 45/40/35), validated by `parsePostflopGoldenSpots`
  (clear-cut rule); graded examples `tests/golden/graded-examples.json` (9). TASK-17.1's locked
  `tests/advice/bluff-share.acceptance.test.ts:229-286` requires `fr-river-utg-fold-jts` to still exist (it is a
  TASK-17.1 "Id kept" row) and the file to keep 120 spots with 45/40/35.
- Tests: Vitest (`npm test` = `vitest run --coverage`; slow files skip unless `TLH_SLOW_TESTS=1`; `npm run test:slow`
  list in `package.json:17`); Playwright `npm run e2e` (Chromium and WebKit).
- Spec-time prototype (the §5 rule applied to a scratch worktree of `a2073a5`; full fast suite, full slow suite and
  golden comparison run to completion):
  - Golden postflop spots: no recommended action changes. 9 river spots move numbers, 2 stop being clear-cut:
    - `fr-river-utg-call-aks` (Ac Kc on 6c 3d 2s 2h 5s): equity 31.5 → 16.0 vs 16 required, fold now only Minor
      (margin 0). The big blind's turn-call/river-bet range kept 29 missed draws before; now 6 Draw + 6 Air.
    - `fr-river-utg-fold-jts` (Jc Tc on Ks 4c 5s 8d 2s): equity 4.5 → 14.6 vs 16, call/raise Minor (margin 1.4).
    - Others still clear-cut: `6max-river-bb-call-j8o` 31.6 → 27.0, `6max-river-btn-call-88` 36.9 → 27.4,
      `6max-river-utg-fold-t9s` 9.2 → 11.4, `6max-river-btn-fold-76s` 2.5 → 3.2, `6max-river-btn-raise-a3s`
      82.3 → 83.8, `6max-river-sb-raise-55` 96.0 → 96.2, `6max-river-bb-raise-a4o` 80.3 → 81.1.
  - Graded examples: all 9 unchanged (grade, rule id and margin).
  - Re-authoring feasibility (exhaustive search over all hole cards, then over each single board card):
    - `fr-river-utg-call-aks`: no ace-king (or any non-pair) hole cards stay clear-cut on that line and board; only
      sevens do (7s 7d and 7s 7h 18.2, 7s 7c / 7h 7d 17.3, 7d 7c / 7h 7c 16.5). Every one-card board change that
      keeps Ac Kc puts a 2-3-4-5-6 straight on the board. Chosen: id `fr-river-utg-call-77`, hole cards 7s 7d,
      margin 18.2 (D-2).
    - `fr-river-utg-fold-jts`: no hole cards reach 10 on the old board. River card 2s → 9s (still the third spade)
      gives margin 11.5 with Jc Tc, id kept (D-2).
    - With both edits applied, `npx vitest run tests/golden tests/advice/bluff-share.acceptance.test.ts` passes
      (8 files, 308 tests).
  - Other fast tests that fail (each first failing assertion; the builder re-runs after each re-pin because a later
    assertion in the same test may also move):
    - `tests/bots/calling-station.acceptance.test.ts:206` Example B (point 286 = fold[106] is now a preflop view).
      Feasible: flop points where the station calls and TAG folds exist at points 29 (6d 9c), 36 (Ac 9c), 37 (Td Ts).
    - `tests/bots/maniac.acceptance.test.ts:328` Example H (point 98 is now a flop view). Feasible: the same 8s 8d
      river view is now point 235 = call[28] (call list 69 long), Maniac raises and TAG calls there.
    - `tests/playtest/cli.test.ts:762`: seed 42's first Mixed 6-max replacement moves from hand 18 to hand 42.
    - `tests/playtest/games.acceptance.test.ts:206` AC#7 (1,000 hands, seed 45): side pots 2 → 0. Seeds 46/47 have
      2/4 side pots in 1,000 hands and 7/9 in 10,000 (A-6).
    - `tests/advice/bluff-share.test.ts:108` (TASK-17.1's "river bets keep today's rule", unit): the river range now
      holds the bluff share (294 combos vs 276).
  - `npm run test:slow` (33 files): 129 passed, 5 failed: the 4 known failures in the 3 files that already fail on
    main (figures improve: 6-max all-TAG WTSD 46.9 → 43.4, 3 seats 49.0 → 45.8, 4 seats 48.5 → 44.9, 3-seat TAG
    aggression 62.1 → 62.6) and the same games AC#7 1,000-hand test as above. The 10,000-hand AC#7 run passes.
  - Mixed 6-max `--check-styles`, 100,000 hands, seed 42: passes before and after (exit 0, `Style check: passed`).
    Base (TASK-17.1 recorded figures) → prototype: TAG aggression 59.1 → 59.6, Calling station 18.6 → 18.4, Rock
    49.8 → 50.5, Maniac 82.6 → 82.5; VPIP/PFR unchanged; showdowns 41,482 → 40,276; user seat 2.10 → 1.75 BB/100
    (CI 0.84 to 2.65). The builder re-measures; these are expectations, not pins.
  - `npm run e2e` (run alone, Chromium and WebKit): 898 passed, 48 skipped, 2 failed, both
    `e2e/review.spec.ts:232` "after a played hand the review opens beside the table …": the pinned hand's River
    entry (Call $8, advice Fold) is now graded `Minor error` instead of `Major error`; every other pinned field
    (cards, advice, Preflop/Flop/Turn grades, "Cal wins $50") matched. With the river grade and the 4th badge colour
    re-pinned (D-6), `npx playwright test e2e/review.spec.ts` passes 6/6 in both browsers.
- Existing code to reuse:
  - `src/advice/ranges.ts` → `classifyCombo`, `airKey`, `narrowRange`, `potInBetsBefore` (extend, do not duplicate).
  - `tests/advice/bluff-share.test.ts:15-58` → `spotDeck` / `viewAfter` / `LIMPED` pattern for engine-built views.
  - `src/table/session.ts` → `seatSession`, `dealHand`, `nextStep`, `stepBot`, `botTurn`, `applyUserAction`,
    `completedHand`, `countObserved`, `nextHand`, `userObservedSnapshot`; `tests/table/observed-snapshot.test.ts:33-55`
    → `randomLegal` / `playOut` to build 30+ observed hands cheaply; `tests/support/session-play.ts` → `checkOrCall`.
  - `src/table/advice-service.ts` → `handleAdviceRequest` (the worker's bot and recommend paths).
  - `tests/bots/tag-playtest.acceptance.test.ts:18-33` → the `vi.hoisted` + `vi.mock(importOriginal)` spy pattern.
  - `src/advice/golden.ts` → `parsePostflopGoldenSpots`, `checkGoldenSpot`, `checkGradedExample`.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | Implement REQ-113.2 inside `narrowRange` (A-1) and drop the `street !== 'river'` guard in `estimateOpponentRanges`; k = Strong + Pair, a = `Math.floor(k / (P + 1) + 1e-9)` (TASK-17.1 D-1), first a of Air ∪ Draw by `airKey`, result in input order. | A street argument | Smallest change; the board already identifies the street. | no | n/a |
| D-2 | Re-author the 2 non-clear-cut river spots, following TASK-17.1 Q-1/Q-5: `fr-river-utg-call-aks` → `fr-river-utg-call-77` (same line and board, hole cards 7s 7d, margin 18.2, justification rewritten for two pair); `fr-river-utg-fold-jts` id kept (same line and hole cards, river card 2s → 9s, margin 11.5). Street, size, position and recommended action unchanged; both listed with a reason (A-5). | Loosen the clear-cut rule; drop the spots; change the line to keep AKs | Precedent from TASK-17.1 (Q-1, Q-5); the search in §3 shows these are the reachable options; `fr-river-utg-fold-jts` must keep its id for TASK-17.1's locked AC#8. | no (precedent) | n/a (TASK-17.1 Q-1/Q-5 precedent) |
| D-3 | Rewrite TASK-17.1's unit test "river bets keep today's rule …" (`tests/advice/bluff-share.test.ts:84-128`) to the new river rule: title "river bets keep the Air-and-Draw share and an all-Air range is kept by the nothing-left rule"; `:108` expects `narrowRange(prev, river.board, 'bet', potInBetsBefore(river, 2, 'river'))`; `:110` becomes "the result holds at least one Air or Draw combo and its Strong/Pair count equals the previous range's". The nothing-left half stays as is. | Leave it failing; delete it | It pins the behaviour this task replaces by design (TASK-17.1 D-2 deferred the river to this task); the file is not locked. | no | n/a |
| D-4 | Re-pin only (§5 "Unlocked files"), with a one-line `TASK-17.2:` history comment each; no assertion removed or loosened. | Leave failing | Same as TASK-17.1 Q-3; each file unlocked under its owner with reason "TASK-17.2 re-pin for river bluff share". | no (precedent) | n/a (TASK-17.1 Q-3 precedent) |
| D-6 | Re-pin `e2e/review.spec.ts` (TASK-9.1, TASK-15.2): River entry `grade: 'Major error'` → `'Minor error'` and the 4th badge background `rgb(163, 21, 28)` → `rgb(154, 91, 0)` (the Minor colour already pinned for the Flop), with a `TASK-17.2:` comment; same replay code `REVIEW_WORDS`, no other change. | Re-point to another replay code with the old Major river (TASK-17.1 Q-8 searched ~560 codes in Playwright) | The change is exactly what this story intends: calling a river bet whose range now holds missed draws is a smaller error. The test keeps the same exact-equality assertions, still shows both Minor and Major badges, and the re-pin was verified in both browsers at spec time. | no (re-pin, TASK-17.1 Q-3/Q-8 precedent) | n/a |
| D-5 | The 3 slow files already failing on main stay unedited and remain expected failures (TASK-16.7 owns them). | Re-pin their bounds | Standing rule: never loosen a measured bound; all 4 figures move toward passing. | no | n/a |

## 5. Design

### Files to create / modify
- `src/advice/ranges.ts` — river rule in `narrowRange`; `estimateOpponentRanges` passes P on every street's bet;
  doc comments (`KEEP` comment `:62`, `narrowRange` comment `:586-589`, the `:768` comment removed).
- `tests/advice/river-bluff-share.acceptance.test.ts` — new: SPEC-01..SPEC-07.
- `tests/advice/bluff-share.test.ts` — D-3 rewrite of the river test (SPEC-08).
- `tests/golden/postflop-spots.json` — the 2 river spots (D-2).
- `docs/advice/golden-spots.md` — new section (A-5).
- `docs/advice/range-model.md`, `docs/advice/postflop-rules.md` — SPEC-10.
- `tests/bots/calling-station.acceptance.test.ts`, `tests/bots/maniac.acceptance.test.ts`, `tests/playtest/cli.test.ts`,
  `tests/playtest/games.acceptance.test.ts`, `e2e/review.spec.ts` — re-pins (D-4, D-6).
- `doit/TASK-17.2/build-log.md` — playtest figures, slow and e2e results, re-pin list.

### Unlocked files (locked tests this task may edit, and only as stated)
Owners from `doit/*/state.json` `locked_tests`. Each edit re-pins a number, index or seed with a
`// TASK-17.2: <old> before river bet ranges kept the bluff share` note extending the existing history comment.
- `tests/golden/postflop-spots.json` (TASK-7.14): only the 2 D-2 spots.
- `tests/bots/calling-station.acceptance.test.ts` (TASK-6.3): Example B point/index, code, cards, `currentBet`,
  `botDecisionIndex`, seed and first draw re-pinned to a flop view where the station calls and TAG folds (spec-time
  candidates: point 29 6d 9c, 36, 37); the station/TAG decision assertions stay.
- `tests/bots/maniac.acceptance.test.ts` (TASK-6.4, TASK-6.25): Example H re-pinned to point 235 = call[28] (same
  8s 8d river view), code, seed and first draw; every other assertion stays. Examples B and C only if they move.
- `tests/playtest/games.acceptance.test.ts` (TASK-1.16): AC#7 seed 45 → 47 and its comment (A-6).
- `e2e/review.spec.ts` (TASK-9.1, TASK-15.2): only D-6 (River grade and 4th badge colour, comment).
- `tests/playtest/cli.test.ts` (unit, TASK-1.6, not locked): hands `['17', 0], ['18', 1]` → `['41', 0], ['42', 1]`
  and comment.
- Not unlocked: `tests/advice/bluff-share.acceptance.test.ts` (TASK-17.1) — must pass unedited.

### Expected slow-test failures (D-5) — builder, reviewer and judge treat these as expected
- Exactly these 4 tests in 3 files may fail, only in `npm run test:slow`, unedited:
  `tests/advice/postflop-folding.acceptance.test.ts` AC#2 (spec-time WTSD 43.4, limit 42),
  `tests/bots/tag-short-handed-playtest.acceptance.test.ts` 3 seats (45.8) and 4 seats (44.9),
  `tests/playtest/check-styles-three-seats.acceptance.test.ts` (aggression 62.6, needs > 65).
- Their figures are recorded in the build log and story document. Every other test in `npm test`, `npm run test:slow`
  and `npm run e2e` must pass.

### Components, interfaces and data
- `narrowRange(range, board, action, potInBets?)` — signature unchanged. New branch when `action === 'bet'`,
  `potInBets !== undefined` and `board.length === 5`: classify each combo once; value = `strong` | `pair`
  (k = their count); pool = `air` | `draw`; a = `Math.floor(k / (potInBets + 1) + 1e-9)`; chosen = first a of the
  pool sorted by `airKey` (all when fewer); return `range` filtered to value ∪ chosen, input order. The flop/turn
  branch, the no-P branch, the `RangeError` for invalid P and the other actions are unchanged.
- `estimateOpponentRanges`: `action === 'bet'` → `narrowRange(combos, board, 'bet', potInBetsBefore(view, seat,
  street))` on every street. The "nothing left" rule is unchanged (k = 0 → a = 0 → empty → street skipped).
- No new exports, types or options.

### Rules and algorithms
- AC#2 worked example, board Kh 9h 4c 2s Jd: KsKc, 9s9c Strong (trips); AdKd, QsJs Pair; Ah8h, 7h6h, 5h3h Draw
  (four hearts) → k = 4, pool order 5h3h < 7h6h < Ah8h.
  - P = 3: a = ⌊4 ÷ 4⌋ = 1 → KsKc, 9s9c, AdKd, QsJs, 5h3h (5).
  - P = 1: a = ⌊4 ÷ 2⌋ = 2 → those 4 plus 7h6h and 5h3h (6). Ah8h dropped in both.
- AC#1 fixture (same board; spec-time checked): Strong/Pair KsKc, 9s9c, AdKd, QsJs, KcQc, JcTc, 4d4s, 2c2d (k = 8);
  Draw Ah8h, 7h6h, 5h3h; Air 8c7d, 6c5d, AcTd. P = 3 → a = 2 → the 8 plus 5h3h (Draw, five high) and 6c5d (Air, six
  high), 10 combos: one missed draw and one Air, showing the pool is shared.
- AC#3: the 8 Strong/Pair plus 5h3h, 6c5d, AcTd only; P = 1 → a = 4 > 3 → all 11 kept.
- AC#4 on that board: check keeps {AdKd, QsJs, KcQc, JcTc, Ah8h, 7h6h, 5h3h, 8c7d, 6c5d, AcTd}; call {AdKd, QsJs,
  KcQc, JcTc, Ah8h, 7h6h, 5h3h}; raise {KsKc, 9s9c, 4d4s, 2c2d, Ah8h, 7h6h, 5h3h}; identical with and without P = 3.

### Error handling and configuration
- No new errors or configuration. Invalid P still throws the TASK-17.1 `RangeError`.

## 6. Behaviour specification

### SPEC-01: A river bet keeps Strong and Pair plus the lowest a of Air and Draw together
- Verifies: AC#1, DoD#2
- Behaviour: Given the §5 AC#1 fixture on Kh 9h 4c 2s Jd (the test asserts each combo's class with `classifyCombo`:
  8 Strong/Pair, 3 Draw, 3 Air), When `narrowRange(range, board, 'bet', 3)` runs, Then the result is exactly the 8
  Strong/Pair combos plus 5h3h and 6c5d in input order (10 combos).
- Verification: acceptance `tests/advice/river-bluff-share.acceptance.test.ts::AC#1 a river bet into 3 big bets keeps the 8 value combos plus the 2 lowest Air or Draw combos`

### SPEC-02: The AC#2 worked example
- Verifies: AC#2, DoD#2
- Behaviour: Given the range KsKc, 9s9c, AdKd, QsJs, Ah8h, 7h6h, 5h3h on Kh 9h 4c 2s Jd (classes asserted), When
  narrowed for a bet with P = 3, Then the result is KsKc, 9s9c, AdKd, QsJs, 5h3h (5); with P = 1 it is those 4 plus
  7h6h and 5h3h (6); Ah8h is in neither.
- Verification: acceptance `tests/advice/river-bluff-share.acceptance.test.ts::AC#2 missed draws are kept lowest first: 5h3h at P = 3, 5h3h and 7h6h at P = 1`

### SPEC-03: Too few Air and Draw combos: all kept, nothing added
- Verifies: AC#3, DoD#2
- Behaviour: Given the 8 Strong/Pair combos plus 5h3h, 6c5d, AcTd on the same board, When narrowed for a bet with
  P = 1 (a = 4), Then all 11 input combos are returned and every returned combo is from the input.
- Verification: acceptance `tests/advice/river-bluff-share.acceptance.test.ts::AC#3 with fewer Air and Draw combos than the share all are kept and none added`

### SPEC-04: River check, call and raise are unchanged
- Verifies: AC#4, DoD#2
- Behaviour: Given the AC#1 fixture on the river board, When narrowed for check, call and raise, with and without
  P = 3, Then the results are exactly the §5 AC#4 sets (Pair, Draw, Air / Pair, Draw / Strong, Draw) and the with-P
  and without-P results are equal; and Given an engine-built river view where the opponent checked, called or raised
  the river, Then that opponent's `combos` equal `narrowRange(prev, board, action)`.
- Verification: acceptance `tests/advice/river-bluff-share.acceptance.test.ts::AC#4 river check, call and raise keep today's classes`

### SPEC-05: Bots and hints narrow identically on every street
- Verifies: AC#5, DoD#2
- Behaviour: Given engine-built $4/$8 6-max views from one seat on the flop, turn and river of a hand where an
  opponent bets each street (the river bettor's range contains Draw or Air combos), and a spy on
  `estimateOpponentRanges` (`vi.mock` of `src/advice/ranges` wrapping the real function), When `decideTag(view, {
  random: botRandom(1) })` and `recommend(view, userAdviceOptions())` run on each view, and `handleAdviceRequest`
  with `kind: 'bot'` for each of the 4 styles on the river view, Then every recorded call returns per-seat `combos`
  deep-equal to the hint's for the same view, and the river bettor's combos equal `narrowRange(prev, river,
  'bet', potInBetsBefore(view, seat, 'river'))` and hold at least one Air or Draw combo.
- Verification: acceptance `tests/advice/river-bluff-share.acceptance.test.ts::AC#5 bot and hint advice estimate identical ranges on the flop, turn and river`

### SPEC-06: Bot decisions never pass observed stats, even with 30+ observed hands
- Verifies: AC#6, DoD#2, DoD#8
- Behaviour: Given a `seatSession()` table played for at least 30 hands (cheap seeded random policy, as
  `tests/table/observed-snapshot.test.ts`), so `userObservedSnapshot(table, counts)` has entries with `hands >= 30`,
  and a later postflop bot turn (`botTurn(table)`), When the bot decision runs through `handleAdviceRequest({ kind:
  'bot', view, style, seed })` and through `decideTag(view, { random, observedOpponents: snapshot } as TagOptions)`,
  Then every recorded `estimateOpponentRanges` call made by them has an empty or absent observed argument and every
  returned range has `basis.observedHands === null`; and, as a contrast, the user's hint at the next user decision
  (`recommend(view, userAdviceOptions(snapshot))`) records a call whose observed argument has hands ≥ 30.
- Verification: acceptance `tests/advice/river-bluff-share.acceptance.test.ts::AC#6 a bot decision after 30 observed hands uses the typical-player basis only`

### SPEC-07: Golden suite passes and the river change log lists every moved spot
- Verifies: AC#7, DoD#3
- Behaviour: Given the change, When `npm test` runs, Then the golden files pass at 100% (TASK-17.1's locked AC#8
  included); and `docs/advice/golden-spots.md` has `## Changes from TASK-17.2 (river bluff share)` with
  `Recommended actions changed: none.` and one row per re-authored spot (`fr-river-utg-call-aks` →
  `fr-river-utg-call-77`; `fr-river-utg-fold-jts` → same id, "Id kept"), each reason longer than 20 characters. The
  test reads the section: every new id exists, every changed old id is gone (or the row says "Id kept"), both ids
  above are listed, and the file still has 120 spots (45/40/35).
- Verification: acceptance `tests/advice/river-bluff-share.acceptance.test.ts::AC#7 the golden change log lists every river spot the change moved`

### SPEC-08: The nothing-left rule and the TASK-17.1 river unit test follow the new rule
- Verifies: AC#1, DoD#2
- Behaviour: Given TASK-17.1's engine-built river view (everyone checks flop and turn, SB bets the river), When
  `estimateOpponentRanges` runs, Then the SB's combos equal `narrowRange(prev, board, 'bet', potInBetsBefore(view,
  2, 'river'))` and hold ≥ 1 Air or Draw combo; and Given a river range with no Strong or Pair combo and a river bet,
  Then the street is skipped (range kept from before the river).
- Verification: unit `tests/advice/bluff-share.test.ts::river bets keep the Air-and-Draw share and an all-Air range is kept by the nothing-left rule`

### SPEC-09: Graded examples and grading rules unchanged
- Verifies: AC#8, DoD#3
- Behaviour: Given the change, When `tests/golden` runs, Then all 9 graded examples match grade, rule id and margin
  with `tests/golden/graded-examples.json` unchanged, and `src/advice/grade.ts`, `src/advice/golden.ts` are
  byte-identical to the base.
- Verification: command `npx vitest run tests/golden && git diff --exit-code a2073a5 -- src/advice/grade.ts src/advice/golden.ts tests/golden/graded-examples.json`

### SPEC-10: Docs describe the river rule and the shared narrowing
- Verifies: DoD#1, DoD#10
- Behaviour: Given the docs, Then `docs/advice/range-model.md`'s table row reads `| bet (river) | Strong, Pair, plus
  ⌊k ÷ (P + 1)⌋ Air or Draw |`; the paragraph "A river bet keeps Strong, Pair and Draw only, for now." is replaced
  by a "river bluff share" paragraph (k counts Strong and Pair; Air and Draw chosen together in the same order; a
  river Draw is a missed draw; too few → all kept); a worked river example uses the §5 AC#2 numbers and contains
  "5h3h (five high)"; "Who uses it" says bots and hints share the same narrowing on every street, bots on the
  typical-player basis only. `docs/advice/postflop-rules.md:177` says opponents' bet ranges on every street include
  the balanced bluff share (missed draws on the river). The story document records the rule, the golden change table,
  the re-pin list, the slow-test figures and the playtest figures.
- Verification: command `grep -n "bet (river).*Air or Draw" docs/advice/range-model.md && grep -n "5h3h (five high)" docs/advice/range-model.md && grep -n "missed draw" docs/advice/range-model.md && ! grep -n "for now" docs/advice/range-model.md && grep -n "missed draws" docs/advice/postflop-rules.md && ! grep -n "flop and turn bet ranges" docs/advice/postflop-rules.md`

### SPEC-11: Full gates, coverage and CI stay green; slow work stays opt-in
- Verifies: DoD#3, DoD#4, DoD#5, DoD#9
- Behaviour: Given the change, When lint, typecheck, `npm test` (coverage thresholds from `vite.config.ts`) and
  `npm run e2e` run (not concurrently), Then all pass; the new test file runs no playtest over 1,000 hands and no
  timing bound; `package.json` is unchanged; `npm run test:slow` fails only the 4 §5 expected tests; CI on the branch
  is green.
- Verification: command `npm run lint && npm run typecheck && npm test && npm run e2e && git diff --exit-code a2073a5 -- package.json`

### SPEC-12: Mixed 6-max --check-styles run and recorded
- Verifies: DoD#6
- Behaviour: Given base `a2073a5` and the change, When `npm run -s playtest -- --hands 100000 --seed 42 --size 6
  --lineup mixed --check-styles` runs on each, Then the change exits 0 with `Style check: passed`, and the build log
  and story document record each style's VPIP / PFR / aggression, `Ended at showdown` and the user seat's BB/100 for
  both runs.
- Verification: command `npm run -s playtest -- --hands 100000 --seed 42 --size 6 --lineup mixed --check-styles | grep -E "^Style|Style check: passed"`

### SPEC-13: No review text, network or stored-format change
- Verifies: DoD#7, DoD#8
- Behaviour: Given the change, Then nothing under `src/ui`, `src/table`, `src/storage`, `src/engine`, `src/bots` or
  `public` changes (no review text, so DoD#7's Playwright/axe check is N/A; the existing review e2e still runs axe),
  the only `e2e` change is the D-6 re-pin in `e2e/review.spec.ts`, and `ranges.ts` gains no I/O.
- Verification: command `git diff --exit-code --stat a2073a5 -- src/ui src/table src/storage src/engine src/bots public && test "$(git diff --name-only a2073a5 -- e2e)" = "e2e/review.spec.ts"`

## 7. Edge cases
- k = 0 on the river (no Strong/Pair, only Draw/Air): a = 0, empty → nothing-left keeps the pre-river range. Before
  this task the Draws were kept; now the whole range is (SPEC-08).
- Fewer Air + Draw than a (SPEC-03); P = 0 → a = k (TASK-17.1 unit test, unchanged).
- Fractional P on the river (e.g. 4.5): unrounded, D-1 epsilon.
- Bet then raised and called on the river: most aggressive is the opponent's own action; a re-raise uses `raise`.
- Combos in another order or as `[high, low]`: `airKey` is order-free (TASK-17.1 AC#4 covers the key).
- Observed basis: same rule on the resized start (no basis-specific code).
- Concurrency, persistence, permissions: N/A — pure function on a view.

## 8. Security considerations
N/A: no new input surface, network, storage, secret or dependency. Bluff choice is a fixed order, no randomness.

## 9. Non-functional
- Speed: the river branch is one classification pass plus a sort of ≤ 1,326 keys, as on the flop and turn. TASK-17.3
  owns the 1-second hint bound; no timing test here.
- Determinism: identical views give identical ranges, so seeded playtests and replays stay reproducible.

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run -s playtest -- --hands 100000 --seed 42 --size 6 --lineup mixed --check-styles`
- New tests:
  - `tests/advice/river-bluff-share.acceptance.test.ts` → SPEC-01..SPEC-07
  - `tests/advice/bluff-share.test.ts` (rewritten test) → SPEC-08
  - Re-pinned (not new): §5 "Unlocked files".
- End-to-end scenario for the Judge:
  1. `npx vitest run tests/advice/river-bluff-share.acceptance.test.ts tests/advice/bluff-share.acceptance.test.ts tests/advice/bluff-share.test.ts tests/golden`.
  2. Read `docs/advice/range-model.md` "Narrowing after the flop" and the TASK-17.2 section of
     `docs/advice/golden-spots.md`; check both re-authored spots keep street, size, position and action.
  3. `npm run test:slow`: only the 4 §5 expected failures.
  4. Run the Mixed 6-max `--check-styles` command on base and change; compare with the recorded figures.
  5. Run `npm run e2e` alone (not alongside `npm test`).

## 11. Open questions
None.

## 12. Clarifications log
See `doit/TASK-17.2/qa.md` (no questions asked at spec time).
