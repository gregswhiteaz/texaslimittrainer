# Spec: TASK-16.5 — Scare cards and acting last raise bluff probabilities

Status: READY (approved 2026-12-15)
Task: TASK-16.5 · Parent/epic: TASK-16 · Requirements: REQ-110 (REQ-110.6, REQ-110.7; REQ-111.1/.6 measured only) · Dream: bot-bluffing

## 1. Summary
TAG's three bluff rules (river bluff 0.35, c-bet 0.6, semi-bluff 0.3) each roll once against a flat probability
(`src/bots/bluff.ts:87,130,182`), so TAG bluffs as often in the spots where a bluff is least believable as in the
spots where it is most believable. This task adds the two REQ-110.7 factors: a scare card on the turn or river and
acting last on the street each multiply the rule's probability by a factor authored in `tag.json` with a
justification (each ≥ 1); when both apply they multiply and the result is capped at 1. Other styles have no factors,
so they are unchanged.

## 2. Scope
- In scope:
  - `src/bots/style.ts`: `BLUFF_FACTORS`, `BluffFactor`, `BluffFactorSpec`, `BotStyleData.bluffFactors`, parsing and
    validation of a new optional `bluffFactors` list (D-1).
  - `src/bots/bluff.ts`: `isScareCard(board)`, `actsLast(view)`, `bluffProbability(view, probability, style)`; the
    three rules roll against `bluffProbability(...)` instead of `rule.probability` (one-token change at each of
    `:87,130,182`). Nothing else in the rules changes.
  - `src/bots/styles/tag.json`: `bluffFactors` with `scare-card` and `acting-last` (values Q-1, justifications ≥ 10
    words).
  - `src/bots/tag.ts`: doc comment only (names the factors).
  - New acceptance test `tests/bots/bluff-factors.acceptance.test.ts` (AC#1–AC#8, one test per clause).
  - New independent oracle `tests/support/bluff-factor-oracle.ts`; `tests/support/cbet-oracle.ts` and
    `tests/support/semi-bluff-oracle.ts` roll against `expectedBluffProbability(view, P)` instead of `P` (D-3).
  - Unit additions in `tests/bots/style.test.ts` (parser: unknown factor, duplicate, non-list, non-number, NaN,
    Infinity; files without the list parse with an empty map).
  - Re-pin 1 locked test (§5 "Unlocked files", Q-2).
  - Record the Mixed 6-max `--check-styles` figures (before/after), all-TAG HU c-bet rate, river-bluff share and
    bluff counts, `npm run e2e` and `npm run test:slow` results in `doit/TASK-16.5/build-log.md` and the story doc.
- Not doing:
  - Factors for Maniac / Rock / Calling station (their profile stories TASK-16.8/16.9/16.14); CLI bluff figures
    (TASK-16.6); band assertions or tuning for REQ-111.1 (TASK-16.7); the audit (TASK-16.10).
  - Changing `BluffTrace`, `StyleDecision`, `BetRecord`, `BET_REASONS` (no factor fields in traces, A-7).
  - Any change to `src/advice/**`, `src/engine/**`, `src/table/**`, `src/playtest/**`, `src/ui/**`, storage,
    `package.json`, CI or tooling. No new e2e journey (no UI or review text; DoD#6 N/A).
  - Editing `tests/playtest/check-styles-three-seats.acceptance.test.ts` (opt-in slow failure owned by TASK-16.7;
    §9 records how this story moves it).
- Scope budget: files=11, lines=820   (bluff.ts ≈ 60; style.ts ≈ 40; tag.json ≈ 12; tag.ts ≈ 3; new acceptance test
  ≈ 560 (≈ 45 lines per AC with the range mock and fixture builder, × 1.5 per the factory lesson); bluff-factor-oracle.ts
  ≈ 50; the two oracle edits ≈ 6; style.test.ts ≈ 45; sit-and-go-levels re-pin ≈ 2; bluff-factors.test.ts ≈ 40; build-log not counted)

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | Suit clause: the new card is a scare card when its suit now has **at least** three cards on the board (it is one of them). A fourth card of a suit on the river counts; an off-suit card on a board that already shows three of a suit does not. | yes | "Puts three of one suit on the board" — a fourth flush card makes the flush more, not less, likely. | Exactly three |
| A-2 | Rank clause: the new card's rank is not already on the board, and some window of five consecutive ranks containing it (A-2-3-4-5 up to T-J-Q-K-A; the ace counts low and high) holds at least four distinct board ranks. A card that pairs the board is never a rank-clause scare card. | yes | Glossary "makes four ranks within a five-rank window"; a pairing card adds no new rank. | Count pairing cards too |
| A-3 | Ace/king clause: the card is an A or K and its rank is strictly higher than every earlier board card (a K on a board with an A, or a second K, is not). On the river "earlier board cards" includes the turn. | yes | AC#2 text. | — |
| A-4 | Acting last: postflop order runs clockwise from the first seat after the button (button last, `src/engine/hand.ts:132,288`; heads-up the button acts last). The bot acts last when no opponent that has not folded **and is not all-in** sits after it in that order. All-in players cannot act, so they do not count; the ≤ 2 live-opponent limit still counts them (TASK-16.4 A-6). Computed from `view.players`, `view.button`, `view.seat` only (REQ-110.9). | yes | REQ-110.7 v1.3 "no live player acts after the bot"; folded players excluded per Q-23. | Count all-in players |
| A-5 | Computation order: `min(1, p × scare × last)`, each factor applied only when it applies (1 otherwise), on the rule's single `drawDeviation` roll. The scare factor is checked on the board as the bot sees it; a 3-card (flop) board is never a scare card, so the c-bet never gets it. AC#7 "0.9" is asserted to 12 decimal places (0.3 × 1.5 × 2.0 is 0.8999999999999999 in floating point). | yes | REQ-110.7; keeps one draw per decision (REQ-110.8). | Round the product |
| A-6 | A style file without `bluffFactors` parses with an empty map, and every factor is then 1 — Maniac, Rock, Calling station unchanged. | yes | Same pattern as `bluffs` (`src/bots/style.ts:88-89`). | Require the list |
| A-7 | `BluffTrace` / `BetRecord` do not record which factors applied (REQ-110.11 asks only which rule fired). | yes | Keeps exact-shape pins on traces and `PlaytestSeams` untouched. | Add `factors` to the trace (TASK-16.10 may) |
| A-8 | Multiplier validation: a finite number ≥ 1; no upper bound (the cap at 1 bounds the result). | yes | REQ-110.7 "each factor is at least 1". | Upper bound e.g. 5 |
| A-9 | Without `options.random` TAG never bluffs, so factors never apply (as TASK-16.1 A-6). | yes | `src/bots/tag.ts:86`. | — |

## 3. Current system
- TAG decision: `decideTagTraced` (`src/bots/tag.ts:77-103`) returns `bluffTrace(view, advice.move, TAG_STYLE,
  options.random)` for postflop advice when `random` is given (`:86-88`); app worker, session `stepBot` and playtests
  all reach it, so nothing outside `src/bots` changes.
- Bluff module `src/bots/bluff.ts`: `riverBluffTrace` (`:72-100`, roll `:87`), `continuationBetTrace` (`:114-143`,
  roll `:130`), `semiBluffTrace` (`:159-190`, roll `:182`), `bluffTrace` dispatch (`:193-203`). Each rule rolls
  `drawDeviation(rule.probability, random)` exactly once, after its class and opponent checks.
- Style parser `src/bots/style.ts`: `BLUFF_RULES` (`:62`), `BluffSpec` (`:66-69`), `BotStyleData` (`:78-90`),
  `JUSTIFICATION_WORDS = 10` (`:113`), the `bluffs` list parser (`:292-318`) — the model for the new list —
  `freezeCollection` (`:335`), `drawDeviation` (`:489-491`: `u < p × 2^32`, so p = 1 always fires).
- Card encoding: `card = rank * 4 + suit`, rank 0..12 = 2..A (`src/engine/cards.ts:1-7`). Bot code may not import
  `src/engine/cards` (`tests/toolchain/bot-boundary.acceptance.test.ts:19`), so `bluff.ts` decodes inline
  (`Math.floor(card / 4)`, `card % 4`) with a comment citing the encoding; tests may import `cardRank`/`cardSuit`.
- Tests: Vitest (`npm test` = `vitest run --coverage`), opt-in slow group `npm run test:slow` (`TLH_SLOW_TESTS=1`),
  Playwright `npm run e2e`. Locked tests are listed in `doit/*/state.json` `locked_tests`.
- Existing code to reuse:
  - `tests/bots/semi-bluff.acceptance.test.ts:24-130` → the range mock (`vi.mock` of `estimateOpponentRanges`),
    `spotDeck`/`viewAfter` fixture builder (generalise the fixed `BOARD` to a parameter), `fixed(pct)` equity,
    `firstSeed`, `withRanges`, `pool`.
  - `src/bots/bluff.ts` → `bluffTrace`, `checkedThisStreet`, `madeLastPreflopRaise`; `src/bots/style.ts` →
    `parseStyle`, `StyleValidationError`, `drawDeviation`.
  - `tests/support/cbet-oracle.ts`, `tests/support/semi-bluff-oracle.ts` → extended, not replaced.
- Spec-time prototype (scratch worktree of `723dcd45`, the §5 design with the bluff-factor oracle and oracle edits,
  every run to completion, strictly one at a time):
  - Lint, typecheck: pass. `npm test`: 1 failure (`tests/table/sit-and-go-levels.acceptance.test.ts`, §5); with that
    re-pin, every other locked test passes unchanged — river-bluff, continuation-bet, semi-bluff, tag-mixing,
    tag-short-handed (through the extended oracles), maniac examples, games seed, lone-fold-stats words. 546 files
    passed before the re-pin (12 skipped), 2161 tests passed (69 skipped).
  - Fixture probe (real engine, stakes 2/4/4/8, button 1, 6 seats, postflop order 2,3,4,5,6,1): all reachable —
    c-bet acting last `4f 5f 6f 1r8 2f 3c4 3x` (TAG seat 1, `9c 8d` Air on `2h 7s Qc`, legal check/bet, `actsLast`
    true); c-bet not last `4c4 5f 6f 1f 2r8 3f 4c4` (TAG seat 2, seat 4 after, false); turn semi-bluff with the only
    later player folded `4c4 5f 6c4 1c4 2f 3x 3x 4b4 6c4 1f 3c4 3x 4x` (TAG seat 6, `Ah 5h` Draw, turn `3d` not a
    scare card, legal check/bet, true); flop raise acting last `4f 5f 6f 1r8 2f 3c4 3b4` (TAG seat 1, `Ah 5h` Draw on
    `2h 7h Qc`, legal fold/call/raise, true); flop raise not last `4r8 5f 6c8 1f 2f 3c4 3b4` (TAG seat 4, seat 6
    after, false). Scare probe: `5c 7d 8h`+`9s` true, `Qc 8d 3h`+`Ah` true, `Ac 8d 3h`+`Kh` false, `2h 7h 3c`+`9h`
    true, `+9d` false, `5c 7d 8h`+`8s` false.
  - All-TAG 6-max, seed 42, 20,000 hands (HU c-bet rate = bets ÷ flop spots where TAG made the last preflop raise,
    has one live opponent and no flop bet or own flop action yet; river share = river bluffs ÷ river bets;
    aggression = postflop bets+raises ÷ (bets+raises+calls), all seats):

    | scare / last | HU c-bet | River-bluff share | Aggression | C-bet bluffs | Semi-bluffs flop b/r, turn b/r |
    |---|---|---|---|---|---|
    | 1 / 1 (main) | 69.9% | 10.1% (407 / 4,028) | 61.8 | 1,676 | 180/52, 306/60 |
    | 1.3 / 1.3 | 74.9% | 10.5% | 61.7 | 2,000 | 194/69, 376/88 |
    | 1.5 / 1.2 | 73.2% | 11.3% | 61.7 | 1,887 | 188/63, 387/84 |
    | **1.5 / 1.3** | **74.9%** | **10.9% (435 / 3,976)** | **61.7** | **2,000** | **193/69, 404/88** |
    | 1.2 / 1.5 | 78.2% | 10.2% | 61.6 | 2,215 | 205/79, 396/99 |
    | 1.5 / 1.5 | 78.2% | 10.7% | 61.6 | 2,215 | 206/79, 429/105 |
    | 2.0 / 1.5 | 78.2% | 11.6% | 61.6 | 2,210 | 205/79, 495/128 |

  - Mixed 6-max `--check-styles`, seed 42, 100,000 hands (all exit 0, 0 invariant violations):

    | scare / last | TAG VPIP / PFR / aggr | Station aggr | Maniac aggr | Rock aggr | User BB/100 (95% CI) |
    |---|---|---|---|---|---|
    | 1 / 1 (main, doc-312) | 18.8 / 14.4 / 62.8 | 16.9 | 81.4 | 49.3 | 1.61 (0.68 to 2.53) |
    | 1.3 / 1.3 | 18.8 / 14.4 / 63.1 | 16.7 | 81.2 | 49.2 | 1.57 (0.65 to 2.50) |
    | 1.5 / 1.2 | 18.8 / 14.4 / 63.1 | 16.7 | 81.2 | 49.2 | 1.55 (0.62 to 2.47) |
    | **1.5 / 1.3** | **18.8 / 14.4 / 63.2** | **16.6** | **81.2** | **49.1** | **1.58 (0.65 to 2.50)** |
    | 1.5 / 1.5 | 18.8 / 14.4 / 63.3 | 16.6 | 81.1 | 49.2 | 1.60 (0.68 to 2.53) |

    The acting-last factor drives the HU c-bet rate (0.6 × 1.5 = 0.9 brings it to 78.2%, 1.8 points under the 80%
    ceiling); Mixed TAG aggression moves only 0.3–0.5 points at any tested pair, well inside the 66 ceiling.
  - E2E and `test:slow`: §9.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | Style-file format: optional top-level `"bluffFactors": [{ "factor": "scare-card" \| "acting-last", "multiplier": <number ≥ 1>, "justification": "<≥ 10 words>" }]`, parsed into `bluffFactors: ReadonlyMap<BluffFactor, BluffFactorSpec>` exactly as `bluffs` is (`src/bots/style.ts:292-318`). One factor per style applies to all three rules (REQ-110.7). | Factor fields inside each `bluffs` entry; a per-rule factor | REQ-110.6 "in the same way as the existing style deviations"; a separate key leaves every locked `bluffs` pin (river-bluff AC#7 deletes every `bluffs[].justification`) untouched | no | n/a |
| D-2 | TAG factor values: `scare-card` multiplier **1.5**, `acting-last` multiplier **1.3** in `tag.json` | 1.5 / 1.5 (HU c-bet 78.2%, little headroom); 1.3 / 1.3; 1.5 / 1.2; 2.0 / 1.5 (§3 table) | Prototype: Mixed TAG aggression 63.2 (≤ 66), HU c-bet 74.9% (60–80%), river-bluff share 10.9% (8–20%), user seat 1.58 BB/100 | yes | user (Q-1, auto-accepted recommended) |
| D-3 | Re-pins use the independent oracle: `bluff-factor-oracle.ts` re-derives scare card and acting last from REQ-110.7 with engine card helpers and its own seat ordering, reading multipliers from raw `tag.json`; it never imports `src/bots/bluff.ts`. `cbet-oracle.ts` / `semi-bluff-oracle.ts` roll against `expectedBluffProbability(view, P)`. | Call `bluffProbability` from the oracles | Factory lesson (TASK-16.1): re-pins that call the code under test cannot fail | no | n/a |
| D-4 | Locked re-pin list: only `tests/table/sit-and-go-levels.acceptance.test.ts` (owner TASK-5.4), replay words `[13, 1, 2, hand]` → `[26, 1, 2, hand]`, commented `// TASK-16.5:`; no assertion removed or loosened | Weaken the assertion (forbidden) | Only locked test the change moves (§5) | yes | user (Q-2, auto-accepted recommended) |

## 5. Design

### Files to create / modify
- `src/bots/style.ts` — `BLUFF_FACTORS`, `BluffFactor`, `BluffFactorSpec`, `BotStyleData.bluffFactors`, list parser.
- `src/bots/bluff.ts` — `isScareCard`, `actsLast`, `bluffProbability`; the three rolls use `bluffProbability`.
- `src/bots/styles/tag.json` — `bluffFactors` (two entries).
- `src/bots/tag.ts` — doc comment only.
- `tests/bots/bluff-factors.acceptance.test.ts` — new, SPEC-01..SPEC-12.
- `tests/support/bluff-factor-oracle.ts` — new independent oracle (D-3).
- `tests/support/cbet-oracle.ts` — roll against `expectedBluffProbability(view, CBET_PROBABILITY)`.
- `tests/support/semi-bluff-oracle.ts` — roll against `expectedBluffProbability(view, SEMI_BLUFF_PROBABILITY)`.
- `tests/bots/style.test.ts` — SPEC-13 parser units.
- `tests/bots/bluff-factors.test.ts` — new unit file, SPEC-16.
- `tests/table/sit-and-go-levels.acceptance.test.ts` — locked re-pin (Q-2).

### Components, interfaces and data
- `style.ts`:
  - `export const BLUFF_FACTORS = ['scare-card', 'acting-last'] as const; export type BluffFactor = (typeof BLUFF_FACTORS)[number];`
  - `export interface BluffFactorSpec { readonly multiplier: number; readonly justification: string; }`
  - `BotStyleData.bluffFactors: ReadonlyMap<BluffFactor, BluffFactorSpec>` — in file order, empty when absent,
    frozen with `freezeCollection` and each entry `Object.freeze`d (REQ-029.1).
  - Problems (pushed into the existing list, so one `StyleValidationError` names all of them):
    - `${fileName}: bluffFactors must be a list`
    - `${fileName}: style ${name} has unknown bluff factor "${echo(factor)}"`
    - `${fileName}: style ${name} lists bluff factor ${factor} twice`
    - `${fileName}: style ${name} bluff factor ${factor} has an invalid multiplier (a number of at least 1)` — not a
      number, not finite, or < 1
    - `${fileName}: style ${name} bluff factor ${factor} has no justification (at least 10 words)`
- `bluff.ts` (all pure, no I/O, no randomness):
  - `isScareCard(board: PlayerView['board']): boolean` — false unless `board.length` is 4 or 5; judges the last card
    against the earlier ones (A-1..A-3).
  - `actsLast(view: PlayerView): boolean` — A-4.
  - `bluffProbability(view: PlayerView, probability: number, style: BotStyleData): number` —
    `min(1, probability × (scare-card multiplier if isScareCard(view.board)) × (acting-last multiplier if actsLast(view)))`;
    a factor missing from the style counts as 1.

### Rules and algorithms
- Scare card (board's last card `c`, earlier cards `E`):
  1. suit: `|{b ∈ board : suit(b) = suit(c)}| ≥ 3` → scare.
  2. A/K: `rank(c) ∈ {K, A}` and `rank(c) > rank(e)` for all `e ∈ E` → scare.
  3. rank window: `rank(c)` not in `E`, and some window `[lo, lo+4]` (straight values 1..14, ace = 1 and 14, lo 1..10)
     containing `c`'s value holds ≥ 4 distinct board values → scare.
  - Examples: `5c 7d 8h`+`9s` (5,7,8,9 in 5-9) yes; `Qc 8d 3h`+`Ah` yes; `Ac 8d 3h`+`Kh` no; `2h 7h 3c`+`9h` yes
    (three hearts); `2h 7h 3c`+`9d` no; `5c 7d 8h`+`8s` no (pairs); `Ac 2d 9h 3s`+`4c` yes (A-2-3-4).
- Acting last: order = seats of `view.players` (ascending) rotated to start after `view.button`; the bot is last iff
  no `p` after `view.seat` in that order has `!p.folded && !p.allIn`.
  - Examples (button 1, 6 seats, order 2..6,1): TAG seat 1 is always last; TAG seat 6 is last once seat 1 folded;
    TAG seat 4 with seat 6 live is not.
- Where the factors apply: the three rules call `bluffProbability` in place of `rule.probability` on their single roll,
  so acting last applies to c-bet (flop), semi-bluff bet or raise (flop, turn) and river bluff; the scare card can only
  be true on a 4- or 5-card board, i.e. the turn semi-bluff and the river bluff (AC#3).
- Worked: river p 0.3, scare 1.5, last 2.0, scare river and last → 0.9 (fires iff `u < 0.9 × 2^32`); p 0.4 → 1.2 →
  capped 1 (always fires once the rule's other conditions hold).

### Error handling and configuration
- Invalid `bluffFactors` throws `StyleValidationError` at import (as today for `bluffs`); `tag.json` must parse.
- Configuration lives only in the style file; no runtime options.

### Unlocked files (tests this change moves — re-pinned, change commented `// TASK-16.5:`)
| Test | Owner | Why it fails | Re-pin (no assertion removed or loosened) |
|---|---|---|---|
| `tests/table/sit-and-go-levels.acceptance.test.ts` ("a sit-and-go that lasts 100 hands plays each block of 10 hands at the next level's limits") | TASK-5.4 (re-pinned before by TASK-16.1) | With the factors TAG bluffs more, and with words 13 the 10-player sit-and-go ends before hand 79 (`'over'`) | Replay words `[13, 1, 2, hand]` → `[26, 1, 2, hand]` (prototype: words 14–25 end between hands 85 and 91; 26 deals all 100 hands and passes all 7 tests in the file); extend the existing history comment |

Checked and not moved (prototype): every other locked test, including river-bluff (AC#7 problem list — new key),
continuation-bet and semi-bluff acceptance (their fixtures' ABOVE seeds stay above the factored probability or the
TAG is not last), tag-mixing, tag-short-handed (via the extended oracles), maniac examples, games seed 48,
lone-fold-stats words, bet-record, style-frozen, bot-boundary.

## 6. Behaviour specification

Acceptance tests use `tests/bots/bluff-factors.acceptance.test.ts` with the semi-bluff test's range mock and a
fixture builder that takes the board as a parameter. "For every seed s in 0..399" means: the move is the bluff bet or
raise iff `botRandom(s).nextUint32() < q × 2^32` for the stated `q`, else the value move; each such test also asserts
at least one seed with `P × 2^32 ≤ u < q × 2^32` exists in the range (so the factor is actually exercised) where
`q > P`. Tests that need a factor value other than `tag.json`'s call `bluffTrace(view, value, parseStyle(copy), random)`
with a `structuredClone` of `tag.json` whose multipliers are changed.

### SPEC-01: Turn three-flush scare card multiplies the semi-bluff probability
- Verifies: AC#1, DoD#1
- Behaviour: Given flop `2h 7h Qc`, turn `9h` (third heart; not A/K, no four-rank window), TAG seat 2 (SB) with a Draw
  (e.g. `Ah 5h`, asserted `classifyCombo === 'draw'`) checked to nobody — first to act on the turn with seat 4 live
  after it (`actsLast` false, asserted via the oracle), value check (fixed equity 5%), When `decideTagTraced` decides
  with `botRandom(s)`, Then for every seed s in 0..399 it bets iff `u < min(1, 0.3 × scare) × 2^32` with the
  `tag.json` scare multiplier; and with a style copy whose scare multiplier is 2.0, iff `u < 0.6 × 2^32`.
- Verification: acceptance `tests/bots/bluff-factors.acceptance.test.ts::AC#1 a turn that makes three hearts multiplies the semi-bluff probability by the scare-card factor`

### SPEC-02: The same semi-bluff spot on a non-scare turn uses the plain probability
- Verifies: AC#1
- Behaviour: Given the SPEC-01 line with turn `9d` instead (not a scare card), When it decides, Then for every seed it
  bets iff `u < 0.3 × 2^32` (control for SPEC-01).
- Verification: acceptance `tests/bots/bluff-factors.acceptance.test.ts::AC#1 a non-scare turn leaves the semi-bluff probability unchanged`

### SPEC-03: Four ranks within a five-rank window is a scare card
- Verifies: AC#2
- Behaviour: Given board `5c 7d 8h` and turn `9s`, When `isScareCard` is asked, Then true; given `5c 7d 8h 6s`
  (also four in a window) true; given `5c 7d 8h 8s` (pairs) false; given `Ac 2d 9h 3s 4c` (A-2-3-4, ace low) true.
- Verification: acceptance `tests/bots/bluff-factors.acceptance.test.ts::AC#2 a turn making four ranks within five is a scare card`

### SPEC-04: An ace or king above every earlier card is a scare card; a king under an ace is not
- Verifies: AC#2
- Behaviour: Given `Qc 8d 3h` + `Ah` → true; `Qc 8d 3h` + `Kd` → true; `Ac 8d 3h` + `Kd` → false; `Kc 8d 3h` + `Kd` →
  false; river: `Qc 8d 3h 2s` + `As` → true and `Qc 8d 3h As` + `Kd` → false; the oracle `expectedScareCard` agrees on
  every case.
- Verification: acceptance `tests/bots/bluff-factors.acceptance.test.ts::AC#2 an ace or king higher than every earlier card is a scare card and a king on an ace board is not`

### SPEC-05: Three of a suit is a scare card; non-scare boards are not
- Verifies: AC#2
- Behaviour: Given `2h 7h 3c` + `9h` → true; `2h 7h 3c 9h` + `Jh` (fourth heart, A-1) → true; `2h 7h 3c` + `9d` →
  false; `2h 7h 9h` + `3c` (monotone flop, off-suit turn, no window, not A/K) → false.
- Verification: acceptance `tests/bots/bluff-factors.acceptance.test.ts::AC#2 a third card of a suit is a scare card and an off-suit card is not`

### SPEC-06: No scare-card factor on the flop
- Verifies: AC#3
- Behaviour: Given every 3-card board in the SPEC-03..05 examples' flops (including `2h 7h 9h` and `Ac Kd Qh`),
  When `isScareCard` is asked, Then false; and given a flop c-bet spot that is not acting last (TAG seat 2, line
  `4c4 5f 6f 1f 2r8 3f 4c4`, Air, fold chance above break-even via the range mock) on the monotone flop `2h 7h 9h`,
  When `decideTagTraced` decides with a style copy whose scare multiplier is 5, Then for every seed it bets iff
  `u < 0.6 × 2^32`.
- Verification: acceptance `tests/bots/bluff-factors.acceptance.test.ts::AC#3 no scare-card factor is applied on the flop`

### SPEC-07: C-bet checked to and acting last gets the acting-last factor
- Verifies: AC#4
- Behaviour: Given TAG seat 1 (button) who raised preflop, BB seat 3 called, the flop checked to TAG (line
  `4f 5f 6f 1r8 2f 3c4 3x`), Air (`9c 8d` on `2h 7s Qc`), fold chance ≥ break-even via the range mock, value check,
  When it decides, Then for every seed it bets iff `u < min(1, 0.6 × last) × 2^32` with the `tag.json` acting-last
  multiplier, and with a copy at last 1.5 iff `u < 0.9 × 2^32`.
- Verification: acceptance `tests/bots/bluff-factors.acceptance.test.ts::AC#4 a c-bet checked to with no live player after TAG uses the acting-last factor`

### SPEC-08: C-bet with a live player still to act after TAG gets no acting-last factor
- Verifies: AC#4
- Behaviour: Given TAG seat 2 (SB) who raised, seat 4 live after it (line `4c4 5f 6f 1f 2r8 3f 4c4`), Air, fold
  chance ≥ break-even, When it decides, Then for every seed it bets iff `u < 0.6 × 2^32`.
- Verification: acceptance `tests/bots/bluff-factors.acceptance.test.ts::AC#4 a c-bet with one live player after TAG has no acting-last factor`

### SPEC-09: Turn semi-bluff bet when the only later player folded
- Verifies: AC#5
- Behaviour: Given TAG seat 6 with a Draw (`Ah 5h`, board `2h 7h Qc` + turn `3d`, asserted not a scare card), line
  `4c4 5f 6c4 1c4 2f 3x 3x 4b4 6c4 1f 3c4 3x 4x` (seat 1 after TAG folded on the flop; seats 3 and 4 checked the
  turn), value check, When it decides, Then for every seed it bets iff `u < min(1, 0.3 × last) × 2^32`; the test
  asserts the fixture's preconditions (seat 1 folded, 2 live opponents, `expectedActsLast` true, turn not a scare
  card). The "live player after" contrast is SPEC-08/SPEC-10.
- Verification: acceptance `tests/bots/bluff-factors.acceptance.test.ts::AC#5 a turn semi-bluff bet with the only later player folded uses the acting-last factor`

### SPEC-10: Flop semi-bluff raise facing one bet — acting last vs not
- Verifies: AC#6
- Behaviour: Given TAG seat 1 with `Ah 5h` (Draw) on `2h 7h Qc`, line `4f 5f 6f 1r8 2f 3c4 3b4` (facing one bet, no
  live player after), value call (fixed equity 30%) and separately value fold (5%), When it decides, Then for every
  seed it raises iff `u < min(1, 0.3 × last) × 2^32`; and given TAG seat 4 with the same hand and board, line
  `4r8 5f 6c8 1f 2f 3c4 3b4` (seat 6 live after), Then it raises iff `u < 0.3 × 2^32`.
- Verification: acceptance `tests/bots/bluff-factors.acceptance.test.ts::AC#6 a flop semi-bluff raise uses the acting-last factor only when no live player is after TAG`

### SPEC-11: Both factors multiply and cap at 1
- Verifies: AC#7
- Behaviour: Given a river-bluff spot where TAG acts last on a scare river (TAG seat 1, line ending with the river
  checked to it, Air, fold chance ≥ break-even via the range mock, river card an ace above every earlier card) and a
  `tag.json` copy with river-bluff probability 0.3, scare 1.5, acting-last 2.0, When `bluffProbability` is computed,
  Then it is 0.9 to 12 decimal places and `bluffTrace` bets for every seed iff `u < 0.9 × 2^32`; with probability 0.4
  and the same factors, Then `bluffProbability` is exactly 1 and `bluffTrace` bets for every seed in 0..399 and for a
  seed whose first draw is ≥ 0.999 × 2^32 (found by search, asserted to exist).
- Verification: acceptance `tests/bots/bluff-factors.acceptance.test.ts::AC#7 both factors multiply to 0.9 and 0.4 is capped at 1`

### SPEC-12: tag.json holds the factors; a bad copy is rejected
- Verifies: AC#8
- Behaviour: Given `tag.json`, When parsed, Then `TAG_STYLE.bluffFactors` has exactly keys `scare-card`, `acting-last`,
  each multiplier ≥ 1 and each justification ≥ 10 words; given a copy with the scare-card justification deleted, Then
  `parseStyle` throws `StyleValidationError` whose `problems` equal
  `['tag.json: style TAG bluff factor scare-card has no justification (at least 10 words)']`; given a copy with
  acting-last multiplier 0.9, Then problems equal
  `['tag.json: style TAG bluff factor acting-last has an invalid multiplier (a number of at least 1)']`; a copy with
  multiplier exactly 1 parses; Maniac, Rock and Calling-station styles have an empty `bluffFactors` map.
- Verification: acceptance `tests/bots/bluff-factors.acceptance.test.ts::AC#8 tag.json holds both factors with justifications and rejects a missing justification or a factor below 1`

### SPEC-13: Parser edge cases
- Verifies: AC#8, DoD#2
- Behaviour: Given style objects with `bluffFactors` as an object, with factor `"bluffy"`, with `scare-card` twice,
  with multiplier `"1.5"`, `NaN`, `Infinity`, When parsed, Then each problem message of §5 appears exactly; a style
  without `bluffFactors` parses with `bluffFactors.size === 0`; the parsed map is frozen (`set` throws TypeError).
- Verification: unit `tests/bots/style.test.ts::bluffFactors`

### SPEC-14: Re-pins hold and the suite is green
- Verifies: DoD#1, DoD#2, DoD#3, DoD#7, DoD#8
- Behaviour: Given the change and the §5 re-pin, When lint, typecheck and the full suite run, Then all pass with zero
  errors, coverage thresholds hold, the golden-spot suite is unchanged (no advice change), the extended oracles keep
  tag-mixing / tag-short-handed / continuation-bet / semi-bluff pins exact, no network request or stored format
  changes (only `src/bots/**` and tests change), and CI is green on the branch.
- Verification: command `npm run lint && npm run typecheck && npm test`

### SPEC-15: Playtest figures recorded, slow checks opt-in, story doc published
- Verifies: DoD#4, DoD#5, DoD#6, DoD#9
- Behaviour: Given the change, When `npm run -s playtest -- --hands 100000 --seed 42 --size 6 --lineup mixed
  --check-styles` runs, Then it exits 0 with TAG aggression ≤ 66 and the figures (before/after) plus the all-TAG HU
  c-bet rate (60–80%) and river-bluff share (8–20%) are recorded in `doit/TASK-16.5/build-log.md` and the story doc
  published to Backlog.md; no new test runs 100,000 hands outside `npm run test:slow`; DoD#6 N/A (no review text).
- Verification: command `npm run -s playtest -- --hands 100000 --seed 42 --size 6 --lineup mixed --check-styles`

### SPEC-16: actsLast and the oracle agree, all-in and folded players do not count
- Verifies: AC#4, AC#5
- Behaviour: Given views at button 1 with 6 seats where TAG is seat 4 and seat 6 is (a) live, (b) folded, (c) all-in,
  and heads-up views where TAG is the button (last) and the big blind (not last), When `actsLast` is asked, Then (a)
  false, (b) true, (c) true, button true, big blind false; and `expectedActsLast` from the oracle gives the same answer
  for each.
- Verification: unit `tests/bots/bluff-factors.test.ts::actsLast`

## 7. Edge cases
- Flop board: never a scare card (SPEC-06). River after a scare turn: the river card is judged alone against all
  earlier cards (A-3; SPEC-04 river cases).
- Pairing card: never a rank-window scare card (SPEC-03); still a scare card through the suit or A/K clause only if
  those hold (a pairing A/K is never "higher than every earlier card").
- Ace low straight window (SPEC-03); ace high window T-J-Q-K-A covered by the A/K clause or window rule.
- All-in opponent after TAG: does not stop acting last (A-4). Covered by SPEC-16 (a hand-built view; reaching it
  through the engine needs a short stack, which the builder may use instead).
- Product above 1: capped (SPEC-11). Factor exactly 1: parses and changes nothing (SPEC-12).
- Style without factors: unchanged behaviour (SPEC-12, A-6).
- Concurrency, interruption, permissions, I/O: N/A (pure functions over a view).

## 8. Security considerations
- Trust boundary: `tag.json` is bundled source validated at import; multipliers validated finite ≥ 1 (no NaN or
  Infinity reaches `drawDeviation`).
- Randomness: the existing seeded bot generator (REQ-110.8); bluffs are not security- or fairness-critical against
  the user beyond replayability, which is unchanged (one draw per decision).
- No authn, secrets, network, storage, injection or new dependency. N/A otherwise.

## 9. Non-functional
- Bands (REQ-111.1/.6, measured not asserted here): at the recommended 1.5 / 1.3, Mixed TAG aggression 63.2 (≤ 66),
  HU c-bet 74.9% (60–80%), river-bluff share 10.9% (8–20%), all Mixed bands pass.
- Performance: three O(board) / O(players) checks per bluff roll; no measurable change to playtest time
  (all-TAG 20k hands ≈ 19 s before and after).
- Prototype suite results at 1.5 / 1.3 with the §5 re-pin: `npm run e2e` 904 passed, 48 skipped, 0 failed. `npm run test:slow`: 134 tests, 133 passed; the only failure is the expected `check-styles-three-seats` (owned by TASK-16.7, not edited): 3-seat TAG aggression 62.1 → 62.0 (needs > 65; this story moves it 0.1 the wrong way, since acting-last bluffs shift TAG's mix only slightly at 3 seats). Short-handed WTSD stays in band (3 seats 41.2, 4 seats 41.1, limit 42); Mixed style-bands TAG aggression 63.2 / 63.0 / 63.2 across the three seeds; TAG heads-up 63.0, full ring 62.3.

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run -s playtest -- --hands 100000 --seed 42 --size 6 --lineup mixed --check-styles`
- New tests: `tests/bots/bluff-factors.acceptance.test.ts` → SPEC-01..SPEC-12; `tests/bots/style.test.ts` → SPEC-13;
  `tests/support/bluff-factor-oracle.ts` (helper for re-pins and cross-checks). Re-pinned: §5 "Unlocked files".
- Judge end-to-end: run the check-styles playtest above; run an all-TAG 6-max playtest (seed 42, 20,000 hands) with a
  decision sink and count bluffs whose view is a scare card or acting last; replay each recorded bluff decision with
  the oracle (`expectedBluffProbability`) and confirm the roll is below the factored probability. Run `npm test`,
  `npm run e2e`, `npm run test:slow` strictly one at a time (never overlapping a gate run).

## 11. Open questions
None. Q-1 answered scare-card 1.5, acting-last 1.3 (D-2); Q-2 approved: re-pin sit-and-go-levels words 13 → 26 (D-4). check-styles-three-seats (TASK-16.7) moves 62.1 → 62.0 and stays the only expected slow failure.

## 12. Clarifications log
See `doit/TASK-16.5/qa.md`.
