# Spec: TASK-16.4 — TAG semi-bluffs draws on the flop and turn

Status: READY (approved 2026-12-14)
Task: TASK-16.4 · Parent/epic: TASK-16 · Requirements: REQ-110 (REQ-110.1, .2, .3, .4, .5, .6, .8, .11, .12; REQ-111.1/.6 measured only) · Dream: bot-bluffing

## 1. Summary
TAG's postflop move is the advice move passed through `bluffTrace` (`src/bots/tag.ts:86-88`), which today holds the
c-bet bluff (flop, Air) and the river bluff (`src/bots/bluff.ts:144-155`); TAG never bluffs a draw, so on draw-heavy
boards its bets and raises always mean a made hand. This task adds the third bluff rule, the semi-bluff, for TAG
only: on the flop or turn, holding a Draw, with at most 2 live opponents and no earlier check of its own on the
street, when its value decision is check (no one has bet) or call/fold (facing exactly one bet) and one seeded roll is
below the semi-bluff probability authored in `tag.json`, TAG bets or raises instead. There is no fold-chance
condition (REQ-110.4).

## 2. Scope
- In scope:
  - `src/bots/style.ts`: `BLUFF_RULES = ['river-bluff', 'continuation-bet', 'semi-bluff']`.
  - `src/bots/bluff.ts`: `BLUFF_REASON['semi-bluff'] = 'semi-bluff'`; new `checkedThisStreet`, `semiBluffTrace`;
    `bluffTrace` dispatch extended (flop: c-bet, then semi-bluff; turn: semi-bluff; river: river bluff).
  - `src/bots/tag.ts`: doc comment only (names the semi-bluff); no logic change.
  - `src/bots/styles/tag.json`: one `semi-bluff` entry, probability (Q-1) and justification.
  - New acceptance test `tests/bots/semi-bluff.acceptance.test.ts` (AC#1..AC#8 plus REQ-110.5/.11 checks).
  - New test helper `tests/support/semi-bluff-oracle.ts` (independent oracle for the re-pins, D-3).
  - Unit addition in `tests/bots/style.test.ts` (the `semi-bluff` rule parses alongside the other two).
  - Re-pin 7 locked tests and fix 1 unlocked unit test (§5 "Unlocked files", Q-2); no assertion removed or loosened.
  - Record the Mixed 6-max `--check-styles` figures (before/after), the all-TAG HU c-bet rate, river-bluff share and
    semi-bluff counts, `npm run test:slow` and `npm run e2e` results in `doit/TASK-16.4/build-log.md` and the story doc.
- Not doing:
  - Scare-card / acting-last factors (TASK-16.5); CLI bluff figures (TASK-16.6); band assertions or tuning for
    REQ-111.1 (TASK-16.7); Maniac / Rock / Calling-station bluffs (TASK-16.8/16.9/16.14); audit (TASK-16.10).
  - Any change to `src/advice/**`, `src/engine/**`, `src/table/**`, `src/playtest/**`, `src/ui/**`, storage,
    `package.json`, CI or tooling. No new e2e journey (no UI or review text; DoD#6 N/A).
  - Changing `BluffTrace`, `StyleDecision`, `BetRecord`, `BET_REASONS` — they already carry the `'semi-bluff'` variant
    (`src/bots/bluff.ts:8,21`, `src/playtest/bet-record.ts:8-13,74`).
  - Editing the 3 opt-in slow failures owned by TASK-16.7 (§9 records how this story moves them).
  - Editing `tests/table/lone-fold-session.v1.0.0.json` (the v1.0.0 fixture stays byte-identical).
- Scope budget: files=16, lines=780   (bluff.ts ≈ 55; style.ts 1; tag.ts ≈ 3; tag.json ≈ 5; new acceptance test
  ≈ 520 (≈ 50 lines per AC with the range mock, × 1.3 for turn fixtures); semi-bluff-oracle.ts ≈ 35; style.test.ts ≈ 20;
  re-pins ≈ 120 (7 locked + bot-turn.test.ts); build-log not counted)

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | "Raise of a single bet" = exactly one `bet` or `raise` record on the current street before the decision (a short all-in bet counts as a bet). The raise played is the legal `raise` from `view.legalActions`; if none is legal (cap, everyone else all-in) the rule does not fire. "A bet when no one has bet" = zero such records and a legal `bet`. | yes | REQ-110.1 wording; same counting as `BetRecord.betsOnStreet` postflop (`src/playtest/bet-record.ts:69-71`). | Count only full bets |
| A-2 | Value `fold` facing one bet may be replaced by the raise (AC#2 says "call or fold"); value `check` only by the bet; a value `bet`/`raise` is never touched (REQ-110.5). | yes | AC#2 text. | Only replace call |
| A-3 | REQ-110.2 is enforced inside `semiBluffTrace` via `checkedThisStreet(view)` (the seat has a `check` record on this street). The c-bet and river rules cannot fire after the bot's own check: both need value `check` with no bet on the street, and a bot that checked acts again on a street only when facing a bet. No change to those rules. | yes | `src/bots/bluff.ts:78,120-121`. | Add the check to all three rules |
| A-4 | Dispatch: river → `riverBluffTrace`; flop → `continuationBetTrace`, and if it did not fire, `semiBluffTrace`; turn → `semiBluffTrace`. The c-bet needs Air and the semi-bluff needs Draw, so each decision draws from `random` at most once (each rule draws only after its class check passes). | yes | Keeps `continuationBetTrace`/`riverBluffTrace` byte-identical. | One merged flop rule |
| A-5 | Rule id `semi-bluff`; reason `'semi-bluff'`; trace `{ reason: 'semi-bluff', breakEvenFoldRate: breakEvenFoldRate(view, move) }` (raise: chips added = raise-to − own street contribution). No fold chance is computed (REQ-110.4), so `BetRecord.foldChance` is null. | yes | Existing `BluffTrace` variant (`src/bots/bluff.ts:21`) and `betRecord` (`src/playtest/bet-record.ts:74-75`). | — |
| A-6 | Live opponents = other seats not folded, all-in included (as the other two rules, `src/bots/bluff.ts:84,127`). | yes | Consistency. | Exclude all-in |
| A-7 | Without `options.random` TAG never semi-bluffs (as TASK-16.1 A-6 / TASK-16.3 A-7). | yes | `src/bots/tag.ts:86`. | — |
| A-8 | AC#4 "a Draw hand on the river: the semi-bluff rule is not used" = no decision has a `'semi-bluff'` trace on the river; the river bluff may still fire for a missed draw (REQ-110.1), so the test uses opponent ranges with fold share 0 to show the move is the value move for every seed, and asserts the trace reason is never `'semi-bluff'`. | yes | REQ-110.1 counts Draw as a river-bluff class. | — |

## 3. Current system
- TAG decision: `decideTagTraced` (`src/bots/tag.ts:77-103`) returns `bluffTrace(view, advice.move, TAG_STYLE,
  options.random)` for postflop (equity-basis) advice when `random` is given (`:86-88`). App worker (`decideStyle`,
  `src/table/advice-service.ts`), session `stepBot` (`src/table/session.ts:810-817`) and playtests
  (`src/playtest/policy.ts`) all reach it, so no change outside `src/bots` is needed.
- Bluff module `src/bots/bluff.ts`: `BLUFF_REASON` (`:9-12`), `BluffTrace` already has the semi-bluff variant
  (`:15-21`), `MAX_BLUFF_OPPONENTS = 2` (`:32`), `breakEvenFoldRate` (`:59-64`), `riverBluffTrace` (`:71-99`),
  `continuationBetTrace` (`:113-142`), `bluffTrace` (`:146-155`), `riverBluff` (`:158-165`).
- Style data: `BLUFF_RULES` (`src/bots/style.ts:62`), bluff parsing with "has no justification (at least 10 words)"
  (`:298-310`, `JUSTIFICATION_WORDS = 10` at `:113`); `drawDeviation` = one `nextUint32() < p × 2^32` (`:489`).
  Adding the id to `BLUFF_RULES` is the whole parser change; `BLUFF_REASON: Record<BluffRule, …>` forces the mapping.
- Hand class: `classifyCombo` (`src/advice/ranges.ts:562-576`) — Draw = flush draw or open-ender, no pair (no
  gutshots).
- Harness record: `betRecord` (`src/playtest/bet-record.ts:53-77`) fills `reason`, `betsOnStreet`,
  `checkedThisStreet`, `valueDecision`, `foldChance` (pure bluffs only), `breakEvenFoldRate`.
- Tests: Vitest (`npm test` = `vitest run --coverage`; slow group via `npm run test:slow`, `package.json:18-19`);
  Playwright `npm run e2e`. Run suites strictly one at a time (TASK-16.2/16.3 lessons).
- Existing code to reuse:
  - `src/bots/bluff.ts` → `breakEvenFoldRate`, `MAX_BLUFF_OPPONENTS`, `continuationBetTrace`, `riverBluffTrace`.
  - `src/bots/style.ts` → `drawDeviation`, bluff parsing.
  - `tests/bots/continuation-bet.acceptance.test.ts:32-142` → range `vi.mock`, `viewAfter` line builder, `fixed`
    equity seam, `firstSeed` BELOW/ABOVE pattern (copy into the new test; the turn card sits at deck 17, river at 19).
  - `tests/support/cbet-oracle.ts` → `expectedFlopMove` (composed with the new oracle in the re-pins).
- Spec-time prototype (scratch worktree of `b8733bd7`, §5 design, every run to completion, strictly one at a time):
  - Lint, typecheck: pass. `npm test` without re-pins: 5 failures in 4 files (§5); with the §5 re-pins at p 0.3:
    544 files passed (12 skipped), 2141 tests passed (69 skipped), coverage lines 91.43% — golden suite included,
    unchanged (no advice change).
  - Fixture probe (real engine, stakes 2/4/4/8, button 1, board `2h 7h 3c` + turn `Kd`): `Qh 9h` and `5c 4d` are Draw
    on flop and turn, `Jc 8d` Air on the turn; TAG seat 2 heads-up line `4c4 5f 6f 1f 2r8 3f 4c4` pot 20, legal
    `check, bet 4`, value at fixed equity 5%/30% = check; turn facing UTG's bet (`… 2x 4x 2x 4b8`): legal
    `fold, call 8, raise 16`, value 5% = fold, 30% = call; two bets on the turn (TAG seat 1, `4c4 5f 6f 1r8 2f 3c4 4c4
    3x 4x 1x 3b8 4r16`): legal `fold, call 16, raise 24`; flop check then bet (`… 2x 4b4`): legal `fold, call 4,
    raise 8`, and the following turn (`… 4b4 2c4`) TAG acts first with `check, bet 8`; 3-live flop pot 36.
  - All-TAG 6-max, seed 42, 20,000 hands (HU c-bet rate as TASK-16.3 §3; river-bluff share = river bluffs ÷ river
    bets; aggression = postflop bets+raises ÷ (bets+raises+calls), all seats):

    | semi-bluff p | Semi-bluffs flop bet / flop raise / turn bet / turn raise | HU c-bet rate | River-bluff share | All-TAG aggression |
    |---|---|---|---|---|
    | 0 (main) | 0 | 69.0% | 10.4% (429 / 4,116) | 61.6 |
    | 0.2 | 108 / 41 / 203 / 37 | 69.6% | 10.0% | 61.7 |
    | **0.3** | **180 / 52 / 306 / 60** | **69.9%** | **10.1% (407 / 4,028)** | **61.8** |
    | 0.4 | 241 / 76 / 409 / 85 | 70.2% | 10.1% | 61.8 |
    | 0.5 | 290 / 88 / 529 / 116 | 70.5% | 9.7% | 61.8 |
    | 0.7 | 410 / 130 / 737 / 163 | 71.0% | 9.6% | 62.0 |
    | 1.0 | 570 / 190 / 1,016 / 251 | 71.7% | 9.5% | 62.2 |

    Semi-bluff bets in c-bet spots count toward the HU c-bet rate (REQ-111.1 "value and bluff together").
  - Mixed 6-max `--check-styles` (100,000 hands): see §9 — TAG aggression 61.7 → 62.8 at p 0.3, 63.1 at p 0.4
    (band ceiling 66). The Mixed table moves far more than all-TAG because the Calling station and Rock call the
    semi-bluff bets and raises TAG used to check or call.
  - E2E and `test:slow`: §9.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | Semi-bluff probability in `tag.json` = 0.3 with a ≥ 10-word justification | 0.4 (Mixed TAG aggression 63.1, user BB/100 1.50), 0.2 (fewer than 600 semi-bluffs per 20k hands) | Mixed TAG aggression 62.8 keeps 3.2 points under the 66 ceiling for TASK-16.5's scare-card / acting-last factors, which multiply every rule's probability; user-seat BB/100 1.61 vs 1.64 before; river share 10.1% and HU c-bet 69.9% stay in their bands | yes | Q-1 |
| D-2 | New rule as `semiBluffTrace` + `checkedThisStreet`; `bluffTrace` dispatch per A-4; `continuationBetTrace`, `riverBluffTrace`, `riverBluff` unchanged | Generalise into one rule table | Smallest diff; re-pinned tests import `riverBluff` | no | n/a |
| D-3 | Re-pins of TAG flop/turn expectations use a new independent oracle `tests/support/semi-bluff-oracle.ts` (`expectedSemiBluffMove(view, value, seed)`), written from REQ-110.1/.2/.3/.5 with the probability read from raw `tag.json` and the seed's first draw; it never imports `semiBluffTrace`/`bluffTrace`/`decideTag`. Composed as `expectedSemiBluffMove(view, street === 'flop' ? expectedFlopMove(view, advice, seed) : advice, seed)` (safe because Air and Draw are exclusive and a value bet is never replaced) | Call the code under test; loosen to "advice or bluff" | Exact equality kept and the pins fail if the rule is wrong (TASK-16.1 lesson) | yes | Q-2 |
| D-4 | Re-pin the 7 locked tests and fix the 1 unlocked unit test in §5 with the exact values listed | Change the rule to dodge the fixtures | Each fails with the §5 design and passes with the listed edit in the prototype; nothing removed or loosened | yes | Q-2 |

## 5. Design

### Files to create / modify
- `src/bots/style.ts` — `BLUFF_RULES` gains `'semi-bluff'`.
- `src/bots/bluff.ts` — `BLUFF_REASON['semi-bluff']`; `checkedThisStreet`, `semiBluffTrace`; `bluffTrace` dispatch.
- `src/bots/tag.ts` — doc comment of `decideTag` names the semi-bluff (TASK-16.4).
- `src/bots/styles/tag.json` — `bluffs` gains `{ "rule": "semi-bluff", "probability": 0.3, "justification": … }` last.
- `tests/bots/semi-bluff.acceptance.test.ts` — new; SPEC-01..SPEC-10.
- `tests/support/semi-bluff-oracle.ts` — new; `expectedSemiBluffMove` (D-3).
- `tests/bots/style.test.ts` — SPEC-11 unit case.
- `tests/bots/river-bluff.acceptance.test.ts` — re-pin (locked, TASK-16.1).
- `tests/bots/tag-mixing.acceptance.test.ts` — re-pin (locked, TASK-6.2).
- `tests/bots/tag-short-handed.acceptance.test.ts` — re-pin (locked, TASK-7.37 / TASK-7.46).
- `tests/bots/continuation-bet.acceptance.test.ts` — re-pin (locked, TASK-16.3).
- `tests/bots/maniac.acceptance.test.ts` — re-pin (locked, TASK-6.4 / TASK-6.25).
- `tests/playtest/games.acceptance.test.ts` — re-pin (locked, TASK-1.16).
- `tests/table/lone-fold-stats.acceptance.test.ts` — re-pin (locked, TASK-15.2).
- `tests/table/bot-turn.test.ts` — fix (unlocked unit test).

### Components, interfaces and data
- `checkedThisStreet(view: PlayerView): boolean` — true iff `view.actions` has a record with
  `street === view.street`, `seat === view.seat`, `type === 'check'`. Pure.
- `semiBluffTrace(view, value, style, random): StyleDecision` — same signature as `riverBluffTrace`. Returns
  `{ action: value, value, bluff: null }` unless every rule below holds; then `{ action: move, value, bluff: { reason:
  'semi-bluff', breakEvenFoldRate } }`.
- `bluffTrace` — A-4 dispatch; still draws at most once.
- `tag.json` justification (≥ 10 words), e.g.: "A draw that bets or raises can win the pot at once when opponents fold
  and can still improve to the best hand when called, so TAG plays some of its flop and turn draws aggressively; doing
  it only part of the time keeps its checks and calls from always meaning a draw."
- No change to `BluffTrace`, `StyleDecision`, `BetRecord`, `BET_REASONS`, `PlaytestSeams`, `PlayerView`, worker
  messages, hand records or storage (DoD#7).

### Rules and algorithms
`semiBluffTrace` returns the bluff only when all hold, in this order:
1. `view.street` is `'flop'` or `'turn'`;
2. `!checkedThisStreet(view)` (REQ-110.2);
3. `bets` = records on this street of type `bet` or `raise`. If `bets === 0` and `value.type === 'check'`, `move` =
   legal `bet`; if `bets === 1` and `value.type` is `'call'` or `'fold'`, `move` = legal `raise`; otherwise no move
   (A-1, A-2; value bet/raise never replaced);
4. `move` exists and `style.bluffs.get('semi-bluff')` exists;
5. `classifyCombo(view.holeCards, view.board) === 'draw'`;
6. live opponents ≤ `MAX_BLUFF_OPPONENTS` (2);
7. `drawDeviation(rule.probability, random)` — exactly one draw. No fold-chance test.

Worked examples (stakes 2/4/4/8, 6 × 160 chips, button 1, board `2h 7h 3c`, turn `Kd`):
- AC#1: TAG seat 2 `Qh 9h`, line `4c4 5f 6f 1f 2r8 3f 4c4`, pot 20, value check, seed BELOW → `{seat 2, bet 4}`,
  break-even 4 / 24.
- AC#2: TAG on the button, seat 1 `5c 4d`, line `4f 5f 6f 1r8 2f 3c4 3x 1x 3b8` (TAG has not acted on the turn; BB
  bets into it), pot 26, legal raise 16, value fold (5%) or call (30%), seed BELOW → `{seat 1, raise 16}`. (A line
  where TAG checks the turn before facing the bet is the AC#6 shape and never raises.)
- AC#3: seat 1 `5c 4d`, line `4c4 5f 6f 1r8 2f 3c4 4c4 3x 4x 1x 3b8 4r16` → value move for every seed.
- AC#6: seat 2 `Qh 9h`, `… 4c4 2x 4b4` (checked, faces a bet) → never a raise; after `2c4`, on the turn TAG acts
  first, value check, seed BELOW → `{seat 2, bet 8}`.

### Error handling and configuration
- No new errors. `tag.json` problems are reported by `parseStyle` as for the other rules ("tag.json: style TAG bluff
  rule semi-bluff has no justification (at least 10 words)").
- Configuration: the probability only (Q-1).

### Unlocked files (tests this change moves — re-pinned, each change commented `// TASK-16.4:`)
| Test | Owner | Why it fails | Re-pin (independent literal / oracle; no assertion removed or loosened) |
|---|---|---|---|
| `tests/bots/river-bluff.acceptance.test.ts` (AC#7) | TASK-16.1 | Exact `toEqual` on the problem list of a `tag.json` copy with every justification deleted now has 3 entries | Append `'tag.json: style TAG bluff rule semi-bluff has no justification (at least 10 words)'` as the third expected entry |
| `tests/bots/tag-mixing.acceptance.test.ts` ("outside mixed spots TAG plays the recommended action") | TASK-6.2 | Flop/turn semi-bluffs differ from `expectedFlopMove` / `riverBluff` | `street === 'river' ? riverBluff(…) : expectedSemiBluffMove(seen, street === 'flop' ? expectedFlopMove(seen, advice.move, seed) : advice.move, seed)` |
| `tests/bots/tag-short-handed.acceptance.test.ts` ("an explicit chart wins and postflop play ignores the short-handed chart") | TASK-7.37 / TASK-7.46 | Same | Same expression with `engine` |
| `tests/bots/continuation-bet.acceptance.test.ts` ("REQ-110.5 … every c-bet bluff is a flop check turned into the legal bet in a c-bet spot") | TASK-16.3 | A flop semi-bluff differs from advice but is not a c-bet | The `else if` compares `step.action` with `expectedSemiBluffMove(view, advice, seed)` instead of `advice`; every other difference must still pass all c-bet assertions (a wrong semi-bluff or a missing one lands in that branch and fails) |
| `tests/bots/maniac.acceptance.test.ts` (check and call examples) | TASK-6.4 / TASK-6.25 | Seat 1 TAG semi-bluffs change the collected view lists (check 45 → 44 views, call 69 → 70), so point-indexed examples move | Example A: `at(check, 6401, 7)`, code `…0008`, seed 1807093382, u 135638424 (same 6d 9c flop view; Maniac bet 4, TAG check). D: `at(check, 6401, 44)` (= check[0], Th 8c turn), seed 199656724, u 3759416237, both check. E: `at(check, 6401, 6)`, code `…0007`, seed 858450420, u 1059062439 (96o BB option; Maniac raise 8, TAG check). H: `at(call, 6402, 98)` (= call[28], 8s 8d river), code `…0063`, seed 2215881066, u 538411937 (Maniac raise 16, TAG call 8). B, C, F unchanged. History comments extended as the file already does |
| `tests/playtest/games.acceptance.test.ts` (AC#7 cash 1,000 hands has side pots) | TASK-1.16 | Seed 47 now has 0 side pots in 1,000 hands | Seed 48 (3 side pots, 20 all-in hands, 9 rebuys, 0 violations in the prototype); all assertions unchanged |
| `tests/table/lone-fold-stats.acceptance.test.ts` (report equals the v1.0.0 fixture) | TASK-15.2 | A TAG semi-bluffs hand 3's flop, so the user's flop decision becomes a call (major 3 → 2, minor 1 → 2) | Hand-3 words `[0x9e3779b9, 1, 2, 3]` → `[0x9e3779b9, 1, 2, 103]`. Verified at spec time: run at `6168bccf` (v1.0.0) and on the prototype, these words give a report exactly equal to the unchanged fixture `lone-fold-session.v1.0.0.json` (errors, rate tiles, leak counts, hints); hands 1–2 unchanged |
| `tests/table/bot-turn.test.ts` ("applyBotDecision applies only to the turn it was asked for") — unlocked unit | n/a | The later-streets loop applies `decideTag(next.view)` (no generator) and compares with `stepBot`, which decides seeded (`src/table/session.ts:813-815`); a semi-bluff makes them differ | Use `decideTag(next.view, { random: botRandom(next.seed) })` — exactly `stepBot`'s documented decision |

Checked and not moved: `tests/playtest/bet-record.acceptance.test.ts` (hand 790 records identical, potBefore 98,
8 / 106, 13 / 98), `continuation-bet` SPEC-10 (hand 790 action 9 unchanged), `tag-short-handed-river`, the
`PlaytestSeams` key pin, `BET_REASONS`, every other locked test (prototype `npm test`, `npm run e2e`, `test:slow`).

## 6. Behaviour specification

Fixtures for SPEC-01..07 (in `tests/bots/semi-bluff.acceptance.test.ts`): the §5 worked-example lines built with
`createHand`/`applyAction`/`playerView` (stakes 2/4/4/8, 160 chips each, button 1; seat s's hole cards at deck
positions (s − 2) mod 6 and +6, flop 13–15, turn 17, river 19; board `2h 7h 3c Kd` + river `Js`); the classes are
asserted first; opponent ranges replaced through a `vi.mock` of `estimateOpponentRanges` (as
`tests/bots/continuation-bet.acceptance.test.ts:32-47`); value moves pinned with `equity: fixed(pct)` and asserted;
`BELOW` / `ABOVE` = first seeds whose first `botRandom(seed).nextUint32()` is below / at or above
`probability × 2^32`, probability read from `TAG_STYLE.bluffs.get('semi-bluff')`; `SEEDS` = 0..19.

### SPEC-01: flop semi-bluff bet with a flush draw
- Verifies: AC#1
- Behaviour: Given TAG seat 2 with `Qh 9h` (Draw) on `2h 7h 3c`, line `4c4 5f 6f 1f 2r8 3f 4c4` (1 live opponent,
  no flop bet), value `{ seat: 2, type: 'check' }` (fixed 5%), When `decideTagTraced(view, { equity, random:
  botRandom(BELOW) })`, Then the action is `{ seat: 2, type: 'bet', amount: 4 }` with bluff `{ reason: 'semi-bluff',
  breakEvenFoldRate ≈ 4 / 24 }` and no `foldChance` key; with `ABOVE` it checks.
- Verification: acceptance `tests/bots/semi-bluff.acceptance.test.ts::AC#1 TAG bets a flop flush draw when no one has bet and the roll is below the semi-bluff probability`

### SPEC-02: turn semi-bluff raise with an open-ended straight draw
- Verifies: AC#2
- Behaviour: Given TAG seat 1 with `5c 4d` (Draw) on `2h 7h 3c Kd`, line `4f 5f 6f 1r8 2f 3c4 3x 1x 3b8` (facing one
  turn bet), When it decides with `BELOW` and value fold (fixed 5%) or value call (fixed 30%), Then both return
  `{ seat: 1, type: 'raise', amount: 16 }` with reason `'semi-bluff'`; with `ABOVE` they return the value move.
- Verification: acceptance `tests/bots/semi-bluff.acceptance.test.ts::AC#2 TAG raises a turn open-ender facing a single bet when its value decision is call or fold`

### SPEC-03: two bets switch the rule off
- Verifies: AC#3
- Behaviour: Given TAG seat 1 with `5c 4d` on the turn facing a bet and a raise (line in §5), When it decides with each
  seed in `SEEDS` at fixed 5% and 30%, Then every move equals the value move (fold / call 16) and no trace is
  `'semi-bluff'`.
- Verification: acceptance `tests/bots/semi-bluff.acceptance.test.ts::AC#3 facing a bet and a raise the semi-bluff never applies`

### SPEC-04: only Draw hands on the flop and turn
- Verifies: AC#4
- Behaviour: Given TAG seat 2 with `Jc 8d` (Air) checked to on the turn (`… 4c4 2x 4x`, value check), When it decides
  with each seed, Then it checks; Given `Qh 9h` on the river `2h 7h 3c Kd Js` (class asserted `'draw'`), no river bet,
  opponent ranges with fold share 0, When it decides with each seed, Then the move is the value check and no trace has
  reason `'semi-bluff'` (A-8).
- Verification: acceptance `tests/bots/semi-bluff.acceptance.test.ts::AC#4 Air on the turn and a Draw on the river are never semi-bluffed`

### SPEC-05: no fold-chance condition
- Verifies: AC#5
- Behaviour: Given the SPEC-01 and SPEC-02 spots with every opponent's range mocked to Pair/Strong combos only
  (`foldChance(view)` asserted 0), When TAG decides with `BELOW`, Then it still bets 4 / raises 16.
- Verification: acceptance `tests/bots/semi-bluff.acceptance.test.ts::AC#5 a semi-bluff needs no fold chance`

### SPEC-06: no check-raise bluff, rule back on the next street
- Verifies: AC#6
- Behaviour: Given TAG seat 2 with `Qh 9h` that checked the flop and faces UTG's bet (`… 4c4 2x 4b4`; legal raise
  exists), When it decides with each seed at fixed 5% and 30%, Then the move is the value fold / call, never a raise,
  and `checkedThisStreet` is true; Given the same hand after `2c4` on the turn (TAG first, value check), When it decides
  with `BELOW`, Then it bets `{ seat: 2, type: 'bet', amount: 8 }` with reason `'semi-bluff'`.
- Verification: acceptance `tests/bots/semi-bluff.acceptance.test.ts::AC#6 after checking a street TAG never raises as a bluff and semi-bluffs again on the next street`

### SPEC-07: at most 2 live opponents
- Verifies: AC#7
- Behaviour: Given TAG seat 2 with `Qh 9h` on the flop, value check, When 3 opponents are live
  (`4c4 5c4 6c4 1f 2r8 3f 4c4 5c4 6c4`) and it decides with each seed, Then it checks; When 2 are live
  (`4c4 5c4 6f 1f 2r8 3f 4c4 5c4`) with `BELOW`, Then it bets 4.
- Verification: acceptance `tests/bots/semi-bluff.acceptance.test.ts::AC#7 three live opponents never get a semi-bluff`

### SPEC-08: tag.json holds the semi-bluff probability with a justification
- Verifies: AC#8
- Behaviour: Given `tag.json`, When parsed, Then `TAG_STYLE.bluffs.get('semi-bluff')` has 0 < probability ≤ 1 and a
  justification of ≥ 10 words; a `structuredClone` with only that entry's `justification` deleted throws
  `StyleValidationError` whose `problems` equal exactly
  `['tag.json: style TAG bluff rule semi-bluff has no justification (at least 10 words)']`; Rock, Maniac and
  Calling-station have no `semi-bluff` rule.
- Verification: acceptance `tests/bots/semi-bluff.acceptance.test.ts::AC#8 tag.json holds the semi-bluff probability with a justification and a copy without one is rejected`

### SPEC-09: in real play a semi-bluff only replaces check/call/fold with a Draw
- Verifies: AC#1, AC#2, AC#3, AC#4, AC#6, AC#7, DoD#1
- Behaviour: Given a 300-hand all-TAG 6-max playtest (seed 42), When every flop and turn decision is replayed with its
  seed, Then the played move equals `decideTag`; value bets and raises are never changed; every move that differs from
  `expectedFlopMove(view, advice, seed)` (flop) / `advice` (turn) is the legal bet (no bet yet, advice check) or legal
  raise (one bet, advice call or fold), with a Draw, ≤ 2 live opponents and no earlier check by the seat on the street;
  at least one semi-bluff occurs (REQ-110.5). Conditions are checked from the view's records, not via the bluff module.
- Verification: acceptance `tests/bots/semi-bluff.acceptance.test.ts::REQ-110.5 in a playtest every semi-bluff is a check, call or fold with a Draw turned into a bet or raise`

### SPEC-10: the harness records semi-bluffs
- Verifies: DoD#1
- Behaviour: Given the 1,000-hand Mixed 6-max playtest (seed 42) with `onBet`, When hand 242 is played, Then its
  record for action 9 matches `{ seat: 2, style: 'TAG', street: 'flop', action: { seat: 2, type: 'raise', amount: 8 },
  reason: 'semi-bluff', handClass: 'draw', liveOpponents: 1, betsOnStreet: 1, checkedThisStreet: false,
  valueDecision: 'call', foldChance: null }` with `breakEvenFoldRate` ≈ 4 / 19, and action 13 is a turn
  `{ raise, 16 }` with `valueDecision: 'fold'`, `breakEvenFoldRate` ≈ 8 / 37; every `'semi-bluff'` record in the run
  is on the flop or turn with `handClass` `'draw'`, `checkedThisStreet` false, `liveOpponents` ≤ 2, `foldChance` null,
  and either (`bet`, `betsOnStreet` 0, `valueDecision` `'check'`) or (`raise`, `betsOnStreet` 1, `valueDecision`
  `'call'`/`'fold'`) (REQ-110.11). (Values from the prototype at p 0.3: 17 semi-bluff records.)
- Verification: acceptance `tests/bots/semi-bluff.acceptance.test.ts::REQ-110.11 the playtest records each semi-bluff with its audit fields`

### SPEC-11: style file parses the semi-bluff rule
- Verifies: AC#8
- Behaviour: Given a style file with `bluffs: [river-bluff 0.35, continuation-bet 0.5, semi-bluff 0.3]`, When parsed,
  Then all three are in `bluffs` with their values; a duplicate `semi-bluff` gives "lists bluff rule semi-bluff
  twice"; probability 1.5 gives "has an invalid probability".
- Verification: unit `tests/bots/style.test.ts::bluffs block accepts the semi-bluff rule`

### SPEC-12: locked tests re-pinned, suites green
- Verifies: DoD#2, DoD#3, DoD#4, DoD#7, DoD#8
- Behaviour: Given the §5 re-pins, When `npm run lint`, `npm run typecheck`, `npm test` (golden suite, coverage
  thresholds) run, Then all pass; `npm run test:slow` fails only TASK-16.7-owned checks (prototype: only check-styles-three-seats; at most the 3 known) and no slow
  check enters `npm test`; `git diff` shows no change under `src/advice`, `src/engine`, `src/table`, `src/playtest`,
  `src/ui`, storage, `package.json`, CI, or to `tests/table/lone-fold-session.v1.0.0.json`; CI on the branch is green.
- Verification: command `npm run lint && npm run typecheck && npm test && npm run test:slow`

### SPEC-13: behaviour-change playtest recorded
- Verifies: DoD#5, DoD#6, DoD#9
- Behaviour: Given the change, When `npm run -s playtest -- --hands 100000 --seed 42 --size 6 --lineup mixed
  --check-styles` runs, Then it exits 0 ("Style check: passed") and its figures (before/after), the all-TAG HU c-bet
  rate, river-bluff share and semi-bluff counts are recorded in `doit/TASK-16.4/build-log.md` and the story document
  published to Backlog.md; DoD#6 N/A (no review text).
- Verification: command `npm run -s playtest -- --hands 100000 --seed 42 --size 6 --lineup mixed --check-styles`

## 7. Edge cases
- Bet then raised (two bets) / facing bet + raise: SPEC-03. Capped street or no legal raise: rule off (A-1).
- Bot checked then faces a bet (check-raise bluff): SPEC-06. Next street resets: SPEC-06.
- 2 vs 3 live opponents: SPEC-07; all-in opponents count as live (A-6).
- Flop Air (c-bet path) vs Draw (semi-bluff path): exclusive classes, one draw per decision (A-4; SPEC-09 replays).
- River Draw (missed draw): SPEC-04. Value bet/raise never replaced: SPEC-09.
- TAG short: whatever legal bet/raise the engine offers; none → no bluff.
- No generator: never semi-bluffs (A-7). Concurrency, permissions, network: N/A (pure synchronous function).

## 8. Security considerations
N/A beyond determinism: no new input surface, network, storage, dependency or secret; `tag.json` is bundled data
validated at import. Randomness is the existing seeded `botRandom` (REQ-110.8, replay reproducibility; not
security-sensitive, no CSPRNG). The rule reads only `PlayerView` (REQ-110.9).

## 9. Non-functional
- Determinism: same view + seed → same move (SPEC-09).
- Speed: the semi-bluff computes no ranges (no fold chance), so it adds only a class check and one draw; all-TAG 20,000
  hands took 20.1 s at p 0.3 vs 19.8 s at p 0. Speed budgets stay with TASK-16.13 / the opt-in group.
- REQ-111.1 (measured only): HU c-bet 69.9%, river-bluff share 10.1% at p 0.3 (§3).
- Mixed 6-max `--check-styles` (seed 42, 100,000 hands), exit 0, "Style check: passed", 0 invariant violations:

  | Figure (VPIP / PFR / aggression) | Before (TASK-16.3 doc) | After p 0.3 (approved, Q-1) | p 0.4 |
  |---|---|---|---|
  | TAG | 18.8 / 14.4 / 61.7 | 18.8 / 14.4 / 62.8 (band 45–66) | 18.8 / 14.4 / 63.1 |
  | Calling station | 59.7 / 7.1 / 17.2 | 59.7 / 7.1 / 16.9 | 59.7 / 7.1 / 16.9 |
  | Maniac | 55.6 / 53.0 / 82.0 | 55.6 / 53.0 / 81.4 | 55.6 / 53.0 / 81.2 |
  | Rock | 8.4 / 7.0 / 49.6 | 8.4 / 7.0 / 49.3 | 8.4 / 7.0 / 49.2 |
  | Ended at showdown | 40,027 | 39,864 | 39,807 |
  | User seat (TAG) BB/100 | 1.64 (CI 0.72 to 2.56) | 1.61 (CI 0.68 to 2.53) | 1.50 (CI 0.57 to 2.42) |

- Prototype `npm run e2e` and `npm run test:slow` (p 0.3, §5 re-pins, one at a time):
  - `npm run e2e` (Chromium and WebKit): 900 passed, 48 skipped, 0 failed — no e2e pins a TAG flop/turn move.
  - `npm run test:slow`: 134 tests, 133 passed, 1 failed. The two TASK-16.7-owned tag-short-handed-playtest WTSD
    checks now pass (3 seats 42.10 → 41.7, 4 seats 42.02 → 41.5; limit ≤ 42); check-styles-three-seats 3-seat TAG
    aggression 61.9 → 62.1 (must be > 65) still fails, not edited. No new failure; Mixed style-bands seeds 7/1234 pass
    (seed 7 TAG aggression 62.6).

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run -s playtest -- --hands 100000 --seed 42 --size 6 --lineup mixed --check-styles`
- New tests: `tests/bots/semi-bluff.acceptance.test.ts` → SPEC-01..SPEC-10; `tests/bots/style.test.ts` → SPEC-11;
  `tests/support/semi-bluff-oracle.ts` (helper for the re-pins). Re-pinned: §5 "Unlocked files".
- Judge end-to-end: run the check-styles playtest above; run an all-TAG 6-max playtest with `onBet` and count
  `'semi-bluff'` records by street/type; replay a hand with a semi-bluff from its replay code and confirm the same move.
  Run `npm test`, `npm run e2e`, `npm run test:slow` strictly one at a time (never overlapping a gate run).

## 11. Open questions
None. Q-1 answered 0.3 (D-1); Q-2 approved: 7 locked re-pins + bot-turn.test.ts fix as in §5 (D-3, D-4); locked files unlocked under their owners. No assertion removed or loosened.

## 12. Clarifications log
See `doit/TASK-16.4/qa.md`.
