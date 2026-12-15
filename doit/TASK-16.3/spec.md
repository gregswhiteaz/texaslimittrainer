# Spec: TASK-16.3 — TAG makes continuation-bet bluffs on the flop with Air

Status: READY (approved 2026-12-14)
Task: TASK-16.3 · Parent/epic: TASK-16 · Requirements: REQ-110 (REQ-110.1, .3, .4, .5, .6, .8, .11, .12; REQ-111.1 measured only) · Dream: bot-bluffing

## 1. Summary
TAG's postflop move is the advice move passed through the river-bluff rule (`src/bots/tag.ts:85-86`); on the flop
it never bluffs, so a user can fold every missed flop against a TAG that raised preflop. This task adds the second
bluff rule, the continuation-bet bluff, for TAG only: on the flop, when TAG made the last preflop raise, no one has
bet the flop, its value decision is check, its hand class is Air, at most 2 opponents are live and one seeded roll is
below the c-bet probability authored in `src/bots/styles/tag.json`, TAG bets instead, provided the fold chance
(product of live opponents' Air shares on the typical-player range model) is at least the bet's break-even fold rate.
It reuses `foldShare`, `foldChance`, `breakEvenFoldRate` and `MAX_BLUFF_OPPONENTS` from TASK-16.1 and the trace/record
plumbing from TASK-16.2.

## 2. Scope
- In scope:
  - `src/bots/style.ts`: `BLUFF_RULES = ['river-bluff', 'continuation-bet']`.
  - `src/bots/bluff.ts`: `BLUFF_REASON['continuation-bet'] = 'continuation-bet bluff'`; new `madeLastPreflopRaise`,
    `continuationBetTrace`, `bluffTrace` (street dispatch). `riverBluffTrace` / `riverBluff` unchanged.
  - `src/bots/tag.ts`: `decideTagTraced` calls `bluffTrace` instead of `riverBluffTrace` (one line + import).
  - `src/bots/styles/tag.json`: one `continuation-bet` entry, probability (Q-1) and justification.
  - New acceptance test `tests/bots/continuation-bet.acceptance.test.ts` (AC#1..AC#8 plus REQ-110.5/.11 checks).
  - New test helper `tests/support/cbet-oracle.ts` (independent oracle for the re-pins, D-3).
  - Unit addition in `tests/bots/style.test.ts` (the `continuation-bet` rule parses; it and `river-bluff` coexist).
  - Re-pin 4 locked tests (§5 "Unlocked files", Q-2), never removing or loosening an assertion.
  - Record the Mixed 6-max `--check-styles` figures (before/after), TAG's heads-up c-bet rate and river-bluff share,
    `npm run test:slow` and `npm run e2e` results in `doit/TASK-16.3/build-log.md` and the story document.
- Not doing:
  - Semi-bluffs (TASK-16.4); scare-card / acting-last factors (TASK-16.5); CLI bluff figures (TASK-16.6); meeting
    or asserting the REQ-111.1 bands in a test (TASK-16.7 owns tuning and band checks — this story only measures and
    records); Maniac/Rock/Calling-station bluffs (TASK-16.8/16.9/16.14); audit (TASK-16.10).
  - Any change to `src/advice/**`, `src/engine/**`, `src/table/**`, `src/playtest/**`, `src/ui/**`, storage,
    `package.json`, CI or tooling. No new e2e journey (no UI or review text change; DoD#6 is N/A).
  - Editing or loosening the 3 opt-in slow failures owned by TASK-16.7 (§3 records whether this story moves them).
  - The TAG `description` text in `tag.json`.
- Scope budget: files=11, lines=640   (bluff.ts ≈ 60; style.ts 1; tag.ts ≈ 4; tag.json ≈ 6; new acceptance test
  ≈ 420 (about 50 lines per AC with the range mock, per the TASK-16.1 lesson); cbet-oracle.ts ≈ 30; style.test.ts
  ≈ 20; 4 re-pins ≈ 30; build-log not counted)

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | "Made the last preflop raise" = the last preflop `ActionRecord` of type `raise` has the bot's seat. No preflop raise (limped or checked pot) means no c-bet; a re-raise by anyone after the bot's raise makes that player the raiser. A short all-in recorded as `raise` counts as a raise. | yes | REQ-110 glossary "Continuation bet (c-bet)"; the engine records opens and re-raises as `raise` with "raise to" amounts (`src/engine/hand.ts:55-62,442`); `big-blind` is never a raise. | Track the last full raise only |
| A-2 | "No one has bet the flop yet" = no flop `ActionRecord` of type `bet`; checked explicitly although a value `check` with a legal `bet` already implies it. | yes | Keeps the rule readable and correct if a caller passes a stale value move. | Rely on the value-check test alone |
| A-3 | The fold share on the flop is the Air share of each live opponent's narrowed range — exactly `foldShare` (`src/bots/bluff.ts:37-46`, Draw counts only on a 5-card board); an all-in opponent counts 0 (TASK-16.1 A-1); tie epsilon 1e-9 (TASK-16.1 A-3). | yes | AC#6; reuse rather than a second helper. | Flop-only helper |
| A-4 | Order inside `continuationBetTrace`: cheap conditions (flop, value check, no flop bet, legal bet, rule present, last raiser, Air, ≤ 2 live), then one `drawDeviation` roll, then the fold chance — the same order as the river rule. Only one rule can apply per decision (street dispatch), so each decision draws at most once. | yes | Deterministic either way: each decision gets a fresh `botRandom(botDecisionSeed(code, view))` (`src/engine/bot-random.ts:28-38`). | Fold chance before the roll |
| A-5 | Rule id in the style file is `continuation-bet` (the `river-bluff` naming pattern); its playtest reason stays the existing `'continuation-bet bluff'` (`src/playtest/bet-record.ts:8-13`, `src/bots/bluff.ts:8`). | yes | Extends the shape approved in TASK-16.1 Q-1; `BLUFF_REASON` is a `Record<BluffRule, …>`, so the typechecker forces the mapping (TASK-16.2 A-9). | `c-bet` |
| A-6 | AC#7's parenthetical "break-even fold rate 0.167" cannot occur with 2 live opponents: TAG's raise plus two callers is at least 6 small bets, so break-even is at most 1/7. The test uses a 2-opponent pot of 28 chips (break-even 4 / 32 = 0.125) and asserts 0.5 × 0.4 = 0.20 ≥ the computed rate; it also shows 0.5 × 0.2 = 0.10 < 0.125 checks (the product, not either share, decides). | yes | The AC's behaviour (2 opponents, product 0.20 above break-even → bet) is unchanged; only the unreachable number differs. | Ask to reword the AC |
| A-7 | Without `options.random` TAG never c-bet bluffs (as for the river bluff, TASK-16.1 A-6). | yes | Every seeded path passes `random` (`src/playtest/policy.ts:26`, `src/table/advice-service.ts:53`). | Bluff with a default generator |

## 3. Current system
- TAG decision: `decideTagTraced` (`src/bots/tag.ts:76-97`) builds the advice move and, when `options.random` is
  given and the advice is equity-based (postflop), returns `riverBluffTrace(view, advice.move, TAG_STYLE, random)`
  (`:85-86`). `decideTag` / `decideStyle` / `decideStyleTraced` are `.action` / dispatchers over it
  (`src/bots/decide.ts:11-31`); the app worker calls `decideStyle` (`src/table/advice-service.ts:5,53`), playtests call
  `decideStyleTraced` (`src/playtest/policy.ts:26`), so the new rule reaches app, worker and harness with no change
  outside `src/bots`.
- Bluff module (`src/bots/bluff.ts`): `BLUFF_REASON` (`:9-11`), `BluffTrace` already has the
  `'continuation-bet bluff'` variant with `foldChance` and `breakEvenFoldRate` (`:14-20`), `MAX_BLUFF_OPPONENTS = 2`
  (`:31`), `TIE_EPSILON` (`:34`), `foldShare` (`:37-46`: Air only unless the board has 5 cards — AC#6 needs no new
  code), `foldChance` (`:49-55`), `breakEvenFoldRate` (`:58-63`: chips added ÷ (all chips in `view.actions` + chips
  added); AC#1: 4 ÷ (20 + 4) = 1/6), `riverBluffTrace` (`:70-98`), `riverBluff` (`:101-108`).
- Style data: `BLUFF_RULES` (`src/bots/style.ts:62`), `BluffSpec` (`:66-69`), `bluffs` parsing (`:292-318`) — unknown
  rule, duplicate, invalid probability and "has no justification (at least 10 words)" (`:310`,
  `JUSTIFICATION_WORDS = 10` at `:113`). Adding the id to `BLUFF_RULES` is the whole parser change.
  `drawDeviation(p, random)` = one `nextUint32()`, `u < p × 2^32` (`:489-491`).
- Range model: `estimateOpponentRanges(view)` (`src/advice/ranges.ts:732-786`) narrows each live opponent's range by
  its own actions on each street seen (`:765-776`; `KEEP` at `:63-68`, bet ranges keep the balanced bluff share since
  TASK-17.1); bots never pass observed stats (`src/bots/tag.ts:37-38`).
- Harness record: `BetRecord.reason` from `bluff?.reason` (`src/playtest/bet-record.ts:66`), `foldChance` filled for
  pure bluffs (`:74`), emitted via `PlaytestSeams.onBet` (`src/playtest/runner.ts:143`).
- Tests: Vitest (`npm test` = `vitest run --coverage`, slow files only via `npm run test:slow`, `package.json:18`);
  Playwright `npm run e2e`. Run them one at a time.
- Spec-time prototype (scratch worktree of `c8939cff`, the §5 design with c-bet probability 0.6, every run to
  completion, strictly one at a time):
  - Lint, typecheck: pass. `npm test` without re-pins: 5 failures in 4 locked files, exactly the §5 "Unlocked files";
    with the §5 re-pins: 543 files passed (12 skipped), 2130 tests passed (69 skipped), coverage lines 91.4% —
    golden suite included, unchanged (no advice change).
  - Fixture probe (the §6 fixtures with the real engine): pot 20 / break-even exactly 1/6 for AC#1; TAG acts first on
    the flop; `Kc 9d` Air, `Qh 9h` and `5c 4d` Draw, `Kc 7d` Pair on `2h 7h 3c`; the 2-opponent pot is 28 (break-even
    0.125), the 3-opponent pot 36; the "only called" and "re-raised" lines reach the flop with TAG to act.
  - All-TAG 6-max, seed 42, 20,000 hands — heads-up c-bet rate (TAG made the last preflop raise, exactly one live
    opponent, no flop bet before its first flop action; value and bluff bets together) and river-bluff share (river
    bluffs ÷ river bets, bets only):

    | c-bet p | HU c-bet rate | c-bet bluffs | River-bluff share |
    |---|---|---|---|
    | 0 (main) | 44.5% | 0 | 14.7% (654 / 4,455) |
    | 0.3 | 56.7% | 850 | — |
    | 0.4 | 60.7% | 1,120 | — |
    | 0.5 | 65.2% | 1,426 | 11.2% |
    | **0.6** | **69.0%** | **1,688** | **10.4% (429 / 4,116)** |
    | 0.7 | 73.0% | 1,962 | 9.7% (392 / 4,049) |
    | 1.0 | 85.5% | 2,831 | 5.3% on a bets-and-raises basis (below the band) |

    At p 0.6: 3 seats 66.4% (river share 9.5%); heads-up table 59.7% (river share 16.0%). C-bet bluffs end hands on
    the flop, so fewer Air hands reach the river and the river-bluff share falls. Basis for Q-1.
  - E2E, `test:slow` and `--check-styles` results: see §9.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | c-bet probability in `tag.json` = 0.6 with a ≥ 10-word justification | 0.5 (65.2%, river 11.2%), 0.7 (73.0%, river 9.7%) | Near the centre of the 60–80% heads-up band (69.0%) with river-bluff share 10.4% (band 8–20%) and Mixed TAG aggression 61.7% (band ceiling 66%; higher p pushes it up); final tuning is TASK-16.7's | yes | Q-1 |
| D-2 | New rule as `continuationBetTrace` + `bluffTrace` dispatcher in `src/bots/bluff.ts`; `riverBluffTrace`/`riverBluff` keep their signatures and behaviour | Generalise `riverBluffTrace` into one parametrised function | Re-pinned tests import `riverBluff` (TASK-16.1); a dispatcher keeps the river rule byte-identical and gives TASK-16.4 one place to add semi-bluffs | no | n/a |
| D-3 | Re-pins of flop expectations use an independent oracle `tests/support/cbet-oracle.ts` written from REQ-110.1/.3/.4 (own last-raiser, Air, live-count, no-flop-bet checks, the seed's first draw against the probability read from `tag.json`, and TASK-16.1's `foldChance`/`breakEvenFoldRate`), never `continuationBetTrace`/`bluffTrace`/`decideTag` | Compute expected via the new function (TASK-16.1 MINOR finding); loosen to "advice or bet" | Exact equality kept and the pin can fail if the rule is wrong (TASK-16.1 lesson) | yes | Q-2 |
| D-4 | Locked-test re-pins: the 4 files in §5 "Unlocked files", with the exact new values listed there | Change fixtures/seeds instead | All four are reachable (each fails today with the §5 design and passes with the listed edit in the prototype); none is removed or loosened | yes | Q-2 |

## 5. Design

### Files to create / modify
- `src/bots/style.ts` — `BLUFF_RULES = ['river-bluff', 'continuation-bet'] as const`.
- `src/bots/bluff.ts` — `BLUFF_REASON` entry; `madeLastPreflopRaise`, `continuationBetTrace`, `bluffTrace`.
- `src/bots/tag.ts` — `decideTagTraced` returns `bluffTrace(...)` where it returned `riverBluffTrace(...)`; doc
  comments updated.
- `src/bots/styles/tag.json` — `bluffs` gains `{ "rule": "continuation-bet", "probability": 0.6, "justification": … }`
  after the `river-bluff` entry.
- `tests/bots/continuation-bet.acceptance.test.ts` — new; SPEC-01..SPEC-10.
- `tests/support/cbet-oracle.ts` — new; `expectedFlopMove(view, advice, seed)` (D-3).
- `tests/bots/style.test.ts` — SPEC-11 unit cases.
- `tests/bots/river-bluff.acceptance.test.ts` — re-pin (locked, TASK-16.1).
- `tests/bots/tag-mixing.acceptance.test.ts` — re-pin (locked, TASK-6.2).
- `tests/bots/tag-short-handed.acceptance.test.ts` — re-pin (locked, TASK-7.37 / TASK-7.46).
- `tests/playtest/bet-record.acceptance.test.ts` — re-pin (locked, TASK-16.2).

### Components, interfaces and data
- `madeLastPreflopRaise(view: PlayerView): boolean` — true iff the last preflop `raise` record's seat is `view.seat`
  (A-1). Pure.
- `continuationBetTrace(view, value, style, random): StyleDecision` — same signature and `StyleDecision` shape as
  `riverBluffTrace`. Returns `{ action: value, value, bluff: null }` unless every §5 rule holds; then
  `{ action: bet, value, bluff: { reason: 'continuation-bet bluff', foldChance, breakEvenFoldRate } }` where `bet` is
  the legal `bet` from `view.legalActions` (a small bet, or less when TAG is short).
- `bluffTrace(view, value, style, random): StyleDecision` — `continuationBetTrace` when `view.street === 'flop'`,
  otherwise `riverBluffTrace` (which returns `value` off the river). Draws at most once.
- `tag.json` entry: `rule` `"continuation-bet"`, `probability` 0.6 (Q-1), `justification` ≥ 10 words, e.g. "TAG raised
  before the flop, so its range holds more big pairs and strong hands than its opponent's; betting the flop with
  Air some of the time, and only when opponents miss often enough to pay for the bet, keeps its flop bets from always
  meaning a made hand."
- No change to `BluffTrace`, `StyleDecision`, `BetRecord`, `BET_REASONS`, `PlaytestSeams`, `PlayerView`, worker
  messages, hand records or storage (DoD#7).

### Rules and algorithms
`continuationBetTrace` returns the bet only when all hold, checked in this order (A-4):
1. `view.street === 'flop'` and `value.type === 'check'`;
2. no flop action of type `bet` (A-2);
3. a legal `bet` exists and `style.bluffs.get('continuation-bet')` exists;
4. `madeLastPreflopRaise(view)` (A-1);
5. `classifyCombo(view.holeCards, view.board) === 'air'` (Draw and Pair never, AC#4);
6. live opponents (other seats not folded, all-in included) ≤ `MAX_BLUFF_OPPONENTS` (2);
7. `drawDeviation(rule.probability, random)` — exactly one draw;
8. `foldChance(view) + 1e-9 >= breakEvenFoldRate(view, bet)`.

Worked examples (stakes 2/4/4/8, 6 seats, button 1, TAG seat 2 = SB, board `2h 7h 3c`, TAG `Kc 9d` = Air):
- Line `4c4 5f 6f 1f 2r8 3f 4c4` (UTG limps, TAG raises to 8, BB folds, UTG calls): pot 20, bet 4,
  break-even 4 / 24 = 1/6 ≈ 0.1667. UTG range 17 Air of 100 → fold chance 0.17 ≥ 1/6 → bet (AC#1); 16 of 100 → 0.16
  < 1/6 → check (AC#5).
- Line `4c4 5c4 6f 1f 2r8 3f 4c4 5c4`: 2 live opponents, pot 28, break-even 4 / 32 = 0.125; shares 0.5 × 0.4 = 0.20
  → bet; 0.5 × 0.2 = 0.10 → check (AC#7, A-6). Line `4c4 5c4 6c4 1f 2r8 3f 4c4 5c4 6c4`: 3 live → value (AC#7).
- Line `4r8 5f 6f 1f 2c6 3f` (TAG only called) and `4c4 5f 6f 1f 2r8 3f 4r12 2c4` (UTG re-raised): no c-bet for any
  seed (AC#2).
- TAG on the button (seat 1, line `4f 5f 6f 1r8 2f 3c4 3b4`): BB bet the flop first → value move (AC#3); also TAG
  checks and UTG bets (`… 4c4 2x 4b4`) → value move.

### Error handling and configuration
- No new errors. `tag.json` problems are reported by `parseStyle` as for `river-bluff` (unknown rule, duplicate,
  invalid probability, "tag.json: style TAG bluff rule continuation-bet has no justification (at least 10 words)").
- Configuration: the probability only (Q-1).

### Unlocked files (locked tests this change moves — re-pinned, each change commented `// TASK-16.3:`)
| Locked test | Owner | Why it fails | Re-pin (independent literal / oracle; no assertion removed or loosened) |
|---|---|---|---|
| `tests/bots/river-bluff.acceptance.test.ts` (AC#7) | TASK-16.1 | Exact `toEqual` on the problem list of a `tag.json` copy with every `justification` deleted now gets 2 problems | Expect exactly `['tag.json: style TAG bluff rule river-bluff has no justification (at least 10 words)', 'tag.json: style TAG bluff rule continuation-bet has no justification (at least 10 words)']` |
| `tests/bots/tag-mixing.acceptance.test.ts` ("outside mixed spots TAG plays the recommended action") | TASK-6.2 | Hand 3 (seed 6): seat 3 c-bets `{bet 4}` where the pin expects `riverBluff(...)` = check | On the flop expect `expectedFlopMove(seen, advice.move, seed)` (oracle, D-3); other streets keep `riverBluff(...)` with the same seed |
| `tests/bots/tag-short-handed.acceptance.test.ts` ("an explicit chart wins and postflop play ignores the short-handed chart") | TASK-7.37 / TASK-7.46 | 3-seat seed 42: seat 2 flop c-bet where the pin expects check | Same as above with `engine` and `seed` |
| `tests/playtest/bet-record.acceptance.test.ts` (AC#1, AC#3) | TASK-16.2 | Hand 790 (Mixed 6-max seed 42): seat 6 TAG now c-bet bluffs the flop (action 9), so seat 4's first flop record is a raise and the river pot grows | AC#1: seat 4 flop action `{ seat: 4, type: 'raise', amount: 8 }` (reason `'value'`, Maniac kept). AC#3: `potBefore` 98 (was 86), `breakEvenFoldRate` ≈ 8 / 106 (was 8 / 94), `foldChance` ≈ 13 / 98 (was 17 / 105); hand 790, action 19, seat 6, `'river bluff'`, Air, 2 live opponents, `valueDecision` `'check'` unchanged |

Checked and not moved: `tests/bots/tag-short-handed-river.acceptance.test.ts` (river only), `BET_REASONS`
(already lists `'continuation-bet bluff'`), the `PlaytestSeams` key pin (TASK-6.19, no new key), the bet-record
app hand (replay words `[6, 7, 2, 1]`, still has a river bluff), every other locked test (full `npm test`, `npm run
e2e` and `npm run test:slow` in the prototype).

## 6. Behaviour specification

Fixtures for SPEC-01..07 (in `tests/bots/continuation-bet.acceptance.test.ts`): the §5 worked-example lines built
with `createHand`/`applyAction`/`playerView` (stakes 2/4/4/8, 160 chips each, button 1; seat s's hole cards at deck
positions (s − 2) mod 6 and +6, flop at 13–15); the opponent ranges replaced through a `vi.mock` of
`estimateOpponentRanges` (as `tests/bots/river-bluff.acceptance.test.ts:64-79`) with pools of unseen combos of a given
class on `2h 7h 3c`; value move pinned with a fixed equity seam (`equity: fixed(5)` → check); `BELOW` / `ABOVE` =
the first seeds whose first `botRandom(seed).nextUint32()` is below / at or above `probability × 2^32`, with the
probability read from `TAG_STYLE.bluffs.get('continuation-bet')`.

### SPEC-01: c-bet bluff when the fold share covers the break-even rate
- Verifies: AC#1
- Behaviour: Given TAG (seat 2) made the last preflop raise, holds Air (`Kc 9d`) on `2h 7h 3c`, no flop bet, 1 live
  opponent whose range is 17 Air + 83 Pair combos (fold share 0.17), pot 20 (break-even 4 / 24 = 1/6) and seed
  `BELOW`, When `decideTag(view, { equity: fixed(5), random: botRandom(BELOW) })`, Then it returns
  `{ seat: 2, type: 'bet', amount: 4 }` while the value move is `{ seat: 2, type: 'check' }`; `breakEvenFoldRate` ≈
  1/6 and `foldChance` ≈ 0.17 (12 digits); with seed `ABOVE` it checks.
- Verification: acceptance `tests/bots/continuation-bet.acceptance.test.ts::AC#1 TAG bets the flop with Air when it made the last preflop raise and the fold share covers the break-even rate`

### SPEC-02: no c-bet bluff unless TAG made the last preflop raise
- Verifies: AC#2
- Behaviour: Given the flop with TAG holding Air, the range with fold share 1 (all Air), and TAG only called preflop
  (`4r8 5f 6f 1f 2c6 3f`) or UTG re-raised after TAG's raise (`4c4 5f 6f 1f 2r8 3f 4r12 2c4`), When TAG decides with
  each seed 0..19, Then every move equals the value move (check); `madeLastPreflopRaise` is false for both views and
  true for the AC#1 view.
- Verification: acceptance `tests/bots/continuation-bet.acceptance.test.ts::AC#2 a TAG that only called or was re-raised preflop makes no c-bet bluff`

### SPEC-03: an opponent's flop bet switches the rule off
- Verifies: AC#3
- Behaviour: Given TAG made the last preflop raise and holds Air, the range with fold share 1, When the BB bets the
  flop before TAG acts (TAG seat 1, `4f 5f 6f 1r8 2f 3c4 3b4`), or TAG checks and UTG bets (`… 4c4 2x 4b4`), Then for
  seeds 0..19 TAG's move equals its value move (fold or call), never a raise made by the rule.
- Verification: acceptance `tests/bots/continuation-bet.acceptance.test.ts::AC#3 after an opponent bets the flop TAG plays its value move`

### SPEC-04: only Air hands c-bet bluff
- Verifies: AC#4
- Behaviour: Given the AC#1 spot with fold share 1 and seed `BELOW`, When TAG holds Draw (`Qh 9h`, `5c 4d`) or Pair
  (`Kc 7d`) and its value move is check, Then it checks (the classes are asserted first).
- Verification: acceptance `tests/bots/continuation-bet.acceptance.test.ts::AC#4 Draw and Pair hands whose value decision is check are not c-bet bluffed`

### SPEC-05: fold share below break-even checks
- Verifies: AC#5
- Behaviour: Given the AC#1 spot with a range of 16 Air + 84 Pair (fold share 0.16 < 1/6) and seed `BELOW`, When TAG
  decides, Then it returns `{ seat: 2, type: 'check' }`.
- Verification: acceptance `tests/bots/continuation-bet.acceptance.test.ts::AC#5 fold share 0.16 against a break-even rate of 1/6 checks`

### SPEC-06: flop fold share counts Air only, on the narrowed range
- Verifies: AC#6
- Behaviour: Given a 100-combo range of 15 Strong, 40 Pair, 25 Draw, 20 Air on `2h 7h 3c` (class counts asserted),
  When `foldShare(range, flop)` and `foldChance` on the AC#1 view with that range, Then both are 0.20 (12 digits);
  and on unmocked flop views (AC#1 and the 2-opponent line) `foldChance(view)` equals the product of `foldShare` over
  `estimateOpponentRanges(view)` (the opponents' actions narrow the range).
- Verification: acceptance `tests/bots/continuation-bet.acceptance.test.ts::AC#6 an opponent's flop fold share is the Air share of its narrowed range`

### SPEC-07: at most 2 live opponents, product of fold shares
- Verifies: AC#7
- Behaviour: Given TAG made the last preflop raise with Air and seed `BELOW`, When 3 opponents are live (all-Air
  ranges, fold chance 1), Then for seeds 0..19 the move is the value move; When 2 are live with fold shares 0.5 and
  0.4 (fold chance 0.20 ≥ break-even 0.125, A-6), Then it bets `{ seat: 2, type: 'bet', amount: 4 }`; with 0.5 and
  0.2 (0.10 < 0.125) it checks.
- Verification: acceptance `tests/bots/continuation-bet.acceptance.test.ts::AC#7 three live opponents never get a c-bet bluff and two get one when the product of fold shares covers break-even`

### SPEC-08: tag.json holds the c-bet probability with a justification
- Verifies: AC#8
- Behaviour: Given `tag.json`, When parsed, Then `TAG_STYLE.bluffs.get('continuation-bet')` has 0 < probability ≤ 1
  and a justification of ≥ 10 words; a `structuredClone` with only that entry's `justification` deleted throws
  `StyleValidationError` whose `problems` equal exactly
  `['tag.json: style TAG bluff rule continuation-bet has no justification (at least 10 words)']`; the Rock, Maniac
  and Calling-station styles have no `continuation-bet` rule.
- Verification: acceptance `tests/bots/continuation-bet.acceptance.test.ts::AC#8 tag.json holds the c-bet probability with a justification and a copy without one is rejected`

### SPEC-09: a c-bet bluff only turns a flop check into a bet, in real play
- Verifies: AC#1, AC#2, AC#3, AC#4, AC#7, DoD#1
- Behaviour: Given a 300-hand all-TAG 6-max playtest (seed 42), When every flop decision is replayed with its seed
  (`botDecisionSeed(handReplayCode(42, hand), view)`), Then the played move equals `decideTag`; every move that differs
  from the advice move (`recommend(view, { ...BOT_ADVICE, equity: BOT_EQUITY })`) has advice `check` and is the legal
  bet, and its view satisfies the independent spot checks (last preflop raiser, no flop bet, Air, ≤ 2 live); value
  bets and raises are never changed; at least one such c-bet bluff occurs (REQ-110.5).
- Verification: acceptance `tests/bots/continuation-bet.acceptance.test.ts::REQ-110.5 in a playtest every c-bet bluff is a flop check turned into the legal bet in a c-bet spot`

### SPEC-10: the harness records c-bet bluffs
- Verifies: DoD#1
- Behaviour: Given the 1,000-hand Mixed 6-max playtest (seed 42) with `onBet`, When hand 790 is played, Then its
  record for action 9 is `{ seat: 6, style: 'TAG', street: 'flop', action: { seat: 6, type: 'bet', amount: 4 },
  reason: 'continuation-bet bluff', handClass: 'air', liveOpponents: 2, betsOnStreet: 0, checkedThisStreet: false,
  valueDecision: 'check' }` with `breakEvenFoldRate` ≈ 4 / 54 and `foldChance` ≥ it; every `'continuation-bet bluff'`
  record in the run is on the flop with `handClass` `'air'`, `valueDecision` `'check'`, `betsOnStreet` 0 and
  `liveOpponents` ≤ 2 (REQ-110.11).
- Verification: acceptance `tests/bots/continuation-bet.acceptance.test.ts::REQ-110.11 the playtest records each c-bet bluff with its audit fields`

### SPEC-11: style file parses the continuation-bet rule
- Verifies: AC#8
- Behaviour: Given a style file with `bluffs: [river-bluff 0.35, continuation-bet 0.5]`, When parsed, Then both rules
  are in `bluffs` (frozen) with their values; a duplicate `continuation-bet` gives "lists bluff rule continuation-bet
  twice"; an invalid probability gives "has an invalid probability".
- Verification: unit `tests/bots/style.test.ts::bluffs block accepts the continuation-bet rule`

### SPEC-12: locked tests re-pinned, suites green
- Verifies: DoD#2, DoD#3, DoD#4, DoD#7, DoD#8
- Behaviour: Given the §5 re-pins, When `npm run lint`, `npm run typecheck`, `npm test` (golden suite included,
  coverage thresholds) run, Then all pass; `npm run test:slow` fails only the 3 TASK-16.7-owned checks (or fewer) and
  no new slow check is added to `npm test`; `git diff` shows no change under `src/advice`, `src/engine`, `src/table`,
  `src/playtest`, `src/ui`, storage, `package.json`, CI; CI on the branch is green.
- Verification: command `npm run lint && npm run typecheck && npm test && npm run test:slow`

### SPEC-13: behaviour-change playtest recorded
- Verifies: DoD#5, DoD#6, DoD#9
- Behaviour: Given the change, When `npm run -s playtest -- --hands 100000 --seed 42 --size 6 --lineup mixed
  --check-styles` runs, Then it exits 0 and its figures (before/after), the all-TAG heads-up c-bet rate and river
  share are recorded in `doit/TASK-16.3/build-log.md` and the story document published to Backlog.md; DoD#6 N/A (no
  review text).
- Verification: command `npm run -s playtest -- --hands 100000 --seed 42 --size 6 --lineup mixed --check-styles`

## 7. Edge cases
- No preflop raise (limped / BB option checked): no last raiser → no c-bet (A-1; SPEC-02 covers "not the raiser").
- Re-raise after TAG's raise; TAG only called: SPEC-02.
- Opponent bet before TAG / TAG checked then faces a bet (REQ-110.2, no check-raise bluff): value move ≠ check →
  rule off (SPEC-03).
- 2 vs 3 live opponents: SPEC-07. All-in opponent: fold share 0 (A-3, proven for the shared `foldChance` by
  TASK-16.1 AC#3).
- Fold chance exactly at / just below break-even: SPEC-01 (0.17 vs 0.1667), SPEC-05 (0.16).
- TAG short-stacked: the bet is whatever legal `bet` the engine offers; no bet legal (all-in already) → no bluff.
- Turn: neither rule applies (`riverBluffTrace` returns value off the river) — covered by SPEC-09/re-pinned
  `tag-short-handed` (all postflop streets compared).
- Without a generator: never bluffs (A-7).
- Concurrency, permissions, network: N/A (pure synchronous function).

## 8. Security considerations
N/A beyond determinism: no new input surface, network, storage, dependency or secret. `tag.json` is bundled source
data validated at import. Randomness is the existing seeded `botRandom` (REQ-110.8, replay reproducibility; fairness
is not security-sensitive here, no CSPRNG needed). Bluff rules read only `PlayerView` and the typical-player range
model (REQ-110.9; import boundary `tools/lint/headless-boundary.js`).

## 9. Non-functional
- Determinism: same view + seed → same move (SPEC-09 replays every flop decision).
- Speed: ranges are computed only after a successful roll in a c-bet spot (A-4); all-TAG 6-max 20,000 hands ran in
  about 20.5 s with the rule vs 19.9 s with p = 0 in the prototype. Speed budgets stay with TASK-16.13 / opt-in group.
- REQ-111.1 (measured, not asserted here): heads-up c-bet rate 69.0% and river-bluff share 10.4% at p 0.6 (§3).
- Prototype suite results (§5 design + re-pins, p 0.6, one at a time):
  - `npm run e2e` (Chromium and WebKit): 900 passed, 48 skipped, 0 failed — no e2e pins a TAG flop move.
  - `npm run test:slow`: 134 tests, 131 passed, 3 failed — the same 3 TASK-16.7-owned checks, moved (not edited):
    tag-short-handed-playtest WTSD 3 seats 43.24 → 42.10 and 4 seats 42.43 → 42.02 (limit ≤ 42, closer);
    check-styles-three-seats 3-seat TAG aggression 62.8 → 61.9 (must be > 65, further away). No new failure.
  - Mixed 6-max `--check-styles` (seed 42, 100,000 hands): exit 0, "Style check: passed".

    | Figure (VPIP / PFR / aggression) | Before (main, TASK-16.2 doc) | After (prototype) |
    |---|---|---|
    | TAG | 18.8 / 14.4 / 60.5 | 18.8 / 14.4 / 61.7 (band 45–66) |
    | Calling station | 59.7 / 7.1 / 17.7 | 59.7 / 7.1 / 17.2 |
    | Maniac | 55.6 / 53.0 / 82.3 | 55.6 / 53.0 / 82.0 |
    | Rock | 8.4 / 7.0 / 50.0 | 8.4 / 7.0 / 49.6 |
    | Ended at showdown | 40,280 | 40,027 |
    | User seat (TAG) BB/100 | 1.67 (CI 0.76 to 2.58) | 1.64 (CI 0.72 to 2.56) |

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run -s playtest -- --hands 100000 --seed 42 --size 6 --lineup mixed --check-styles`
- New tests: `tests/bots/continuation-bet.acceptance.test.ts` → SPEC-01..SPEC-10; `tests/bots/style.test.ts` →
  SPEC-11; `tests/support/cbet-oracle.ts` (helper for the re-pins). Re-pinned: §5 "Unlocked files".
- Judge end-to-end: run the check-styles playtest above and an all-TAG 6-max playtest with `onBet`, count
  `'continuation-bet bluff'` records and the heads-up c-bet rate; replay a hand with a c-bet bluff from its replay code
  and confirm the same flop bet. Run `npm test`, `npm run e2e`, `npm run test:slow` one at a time.

## 11. Open questions
None. Resolved in `qa.md`:
- Q-1 (approved, auto-accepted): c-bet probability 0.6 (D-1). Final tuning is TASK-16.7's.
- Q-2 (approved, auto-accepted): re-pin the 4 locked tests in §5 "Unlocked files" via the independent oracle
  `tests/support/cbet-oracle.ts`; no assertion removed or loosened (D-3, D-4). Files unlocked under their owners.
- Note for TASK-16.7: 3-seat TAG aggression falls 62.8 → 61.9 (needs > 65); short-handed WTSD 42.10 / 42.02 (limit 42).

## 12. Clarifications log
See `doit/TASK-16.3/qa.md`.
