# Spec: TASK-16.1 — TAG bluffs the river with Air or a missed draw when a fold is likely enough

Status: READY (approved 2026-12-14)
Task: TASK-16.1 · Parent/epic: TASK-16 · Requirements: REQ-110.1, REQ-110.3, REQ-110.4, REQ-110.5, REQ-110.6, REQ-110.8, REQ-110.9, REQ-110.12 · Dream: bot-bluffing

## 1. Summary
TAG's postflop move today is the advice engine's move (`src/bots/tag.ts:70-92`), which never bluffs. This task adds
the first bluff rule, the river bluff, for TAG only: when TAG's value decision on the river is check (no one has bet
the river), its hand class is Air or Draw (a missed draw), at most 2 opponents are live and one seeded roll is below
the river-bluff probability authored in `src/bots/styles/tag.json`, TAG bets instead, provided the fold chance (product
of live opponents' fold shares on the typical-player range model) is at least the bet's break-even fold rate. The rule
lives in a new shared module `src/bots/bluff.ts` that later bluff rules and styles reuse.

## 2. Scope
- In scope:
  - New `src/bots/bluff.ts`: `MAX_BLUFF_OPPONENTS`, `foldShare`, `foldChance`, `breakEvenFoldRate`, `riverBluff`.
  - `src/bots/style.ts`: optional `bluffs` list in style files (`BLUFF_RULES = ['river-bluff']`), validated like
    `deviations`; `BotStyleData.bluffs` (frozen map, empty when absent).
  - `src/bots/styles/tag.json`: one `river-bluff` entry with probability and justification (D-2, Q-1).
  - `src/bots/tag.ts`: `decideTag` passes a postflop value move through `riverBluff` when `options.random` is given.
  - New acceptance test `tests/bots/river-bluff.acceptance.test.ts` (AC#1..AC#8); unit additions in
    `tests/bots/style.test.ts` for the bluffs block's error paths.
  - Re-pin 4 locked tests (§5 "Unlocked files", Q-2), never removing or loosening an assertion.
  - Record the Mixed 6-max `--check-styles` figures (base and change), `npm run test:slow` and `npm run e2e` results
    in `doit/TASK-16.1/build-log.md` and the story document.
- Not doing:
  - Continuation-bet and semi-bluff rules (TASK-16.3, TASK-16.4); scare-card and acting-last factors (TASK-16.5);
    the harness value/bluff record (TASK-16.2); CLI bluff figures and REQ-111 bands (TASK-16.6, TASK-16.7); Maniac,
    Rock and Calling-station bluffs (TASK-16.8/16.9/16.14); tuning the probability to the 8–20% band (TASK-16.7).
  - Any change to `src/advice/**` (range model, grading, golden data), `src/engine/**`, `src/table/**`,
    `src/playtest/**`, `src/ui/**`, storage, `package.json`, CI or tooling. No new e2e journey (none needed: no UI).
  - Editing or loosening the 3 opt-in slow files already failing on main (TASK-16.7 owns them).
  - The TAG `description` text in `tag.json` (not shown in the UI; TASK-16.7 may reword it).
  - The optional REQ-110.9 lint rule from the task notes: already enforced (§3).
- Scope budget: files=10, lines=520   (bluff.ts ≈ 70; style.ts ≈ 45; tag.ts ≈ 5; tag.json ≈ 7; new acceptance test
  ≈ 280; style.test.ts ≈ 40; 4 re-pins ≈ 25; build log ≈ 50)

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | An all-in opponent's fold share counts as 0 (it cannot fold), so TAG never river-bluffs into an all-in player. | yes | Glossary "live opponents" includes all-in players, but a bet cannot make them fold; reachable in Sit & Go and short cash stacks. | Count its range's Air/Draw share like any other |
| A-2 | Break-even fold rate = chips the bet adds ÷ (every chip in `view.actions` + those chips). The bet is the legal `bet` action (a big bet, or less when TAG is short). | yes | Same pot definition as `potInBetsBefore` (`src/advice/ranges.ts:623-635`); AC#1: 8 ÷ (32 + 8) = 0.20. | Use `pots` + street contributions (same total) |
| A-3 | The fold chance meets the break-even fold rate when `foldChance + 1e-9 >= breakEven`. | yes | AC#1 and AC#3 are exact ties (0.20 = 0.20, 0.5 × 0.4); the epsilon only absorbs float error, as TASK-17.1 D-1. | Exact `>=` |
| A-4 | Order inside `riverBluff`: cheap conditions (river, value check, bet legal, class, ≤ 2 live opponents), then the one roll, then the fold chance. The roll is drawn exactly once whenever the cheap conditions hold. | yes | Deterministic either way (each decision gets a fresh `botRandom(botDecisionSeed(code, view))`, `src/engine/bot-random.ts:31-45`, and TAG draws nothing else postflop); computing ranges only after a successful roll saves time (TASK-16.13). | Fold chance before the roll |
| A-5 | `foldShare(combos, board)` follows the glossary: Air share, or Air-or-Draw share on a 5-card board; an empty list gives 0. | yes | TASK-16.3 reuses it on the flop (its AC#6); `estimateOpponentRanges` never returns an empty range (`src/advice/ranges.ts:770-786`). | River-only helper |
| A-6 | Without `options.random` TAG never bluffs (as it never mixes today, `src/bots/tag.ts:22-23`). | yes | Every seeded path passes `random` (`src/playtest/policy.ts:14,51`, `src/table/session.ts:814`, `src/bots/decide.ts:14`); `tagPolicy` stays the plain advice. | Bluff with a default generator |
| A-7 | The SnG levels test re-pin uses replay words `[13, 1, 2, hand]` (was 12). | yes | Spec-time probe: word 12 now busts out before hand 90; 13 passes; 14–18 fail. | Another word |

## 3. Current system
- TAG: `decideTag` (`src/bots/tag.ts:70-89`) = `recommend(view, { ...BOT_ADVICE, ...adviceOptions(options), equity })`,
  with preflop mixing from `TAG_STYLE.mixedSpots` (one `drawMixed` draw). Postflop it returns `advice.move` and draws
  nothing. `adviceOptions` strips `observedOpponents` (`src/advice/recommend.ts:77-83`), so bots never pass observed
  stats; `BOT_ADVICE = { opponentRanges: 'actions' }` (`src/bots/tag.ts:37-38`).
- Style files: `parseStyle` (`src/bots/style.ts:117-298`) validates `mixedSpots`, `deviations`, `startingRange`,
  `postflopValue`; justification ≥ 10 words (`JUSTIFICATION_WORDS`, `:96`); problems collected into
  `StyleValidationError(fileName, problems)` (`:83-92`); result deep-frozen with `freezeCollection` (`:300-316`).
  `drawDeviation(probability, random)` (`:419-422`) = one `nextUint32` draw, `u < p × 2^32`.
- Range model: `estimateOpponentRanges(view, observed = [])` (`src/advice/ranges.ts:732-786`) reads only `view` (live
  opponents, ascending seat; typical-player basis when `observed` is empty); `classifyCombo` (`:562-576`; a river Draw
  is a missed draw); river bet ranges keep the balanced Air/Draw share since TASK-17.2.
- Seeded bot RNG: `botDecisionSeed(code, view)` / `botRandom(seed)` (`src/engine/bot-random.ts:31-45`), used by the
  worker (`src/table/advice-service.ts:66-70`), the session (`src/table/session.ts:797,814`) and playtests
  (`src/playtest/policy.ts:14,51`). All-TAG and Mixed playtests (including the user seat) use the seeded TAG.
- REQ-110.9 guard already exists: bot code may import only sibling bot files, `src/advice/*` (not golden), two engine
  type modules and session lineup types (`tools/lint/headless-boundary.js:221-241`), so `src/bots/bluff.ts` cannot
  import `src/stats` or session state. `src/bots` may not import `src/engine/cards`; use `PlayerView['board']` and
  `HoleCards` from `src/advice/equity`.
- Tests: Vitest (`npm test` = `vitest run --coverage`; slow files only with `TLH_SLOW_TESTS=1`, list in
  `package.json:17`); Playwright `npm run e2e` (Chromium and WebKit). Run `npm test` and `npm run e2e` one at a time.
- Spec-time prototype (scratch worktree of `2ed7db7`, the §5 design with probability 0.35; every run to completion,
  one at a time):
  - Lint, typecheck: pass. `npm test`: 4 failures, all locked tests that pin "TAG's postflop move equals the advice"
    or a seed that the new bluffs move (§5 "Unlocked files"). With the §5 re-pins all 4 pass (spot-checked).
  - A prototype of AC#1, AC#2, AC#5 and AC#7 with the §5 fixtures passes (feasibility of the `vi.mock` range
    override, the `equity` seam and seeds chosen from `TAG_STYLE`).
  - River bluff share (river bluffs ÷ all river bets, all-TAG 6-max, seed 42, 20,000 hands): p 0.25 → 11.0%,
    p 0.35 → 14.7%, p 0.45 → 18.3%; about 76% of eligible spots pass the fold-chance test. p = 1 gives 32% (5,000
    hands). Basis for Q-1.
  - `npm run test:slow`: 3 failures, all expected (§5); postflop-folding AC#2 now passes. `npm run e2e` (alone,
    Chromium and WebKit): 900 passed, 48 skipped, 0 failed — no e2e pins bot river actions that moved, so no e2e
    edit. Mixed `--check-styles`: passes (SPEC-12).
- Existing code to reuse:
  - `src/bots/style.ts` → `isProbability`, `wordCount`, `echo`, `freezeCollection`, `drawDeviation`, the
    `deviations` parsing loop shape.
  - `src/advice/ranges.ts` → `estimateOpponentRanges`, `classifyCombo`, `unseenCombos` (test fixtures).
  - `tests/advice/river-bluff-share.acceptance.test.ts:51-100` → `vi.hoisted` + `vi.mock(importOriginal)` wrapper of
    `estimateOpponentRanges`, `spotDeck` / `viewAfter`; `:320-372` → the 30-observed-hands session loop for AC#8.
  - `tests/bots/rock-postflop.acceptance.test.ts:70-77` → `fixed(pct)` equity seam.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | Shared module `src/bots/bluff.ts` with pure helpers and `riverBluff(view, value, style, random): Action`; `decideTag` calls it for postflop advice (`advice.basis === 'equity'`) when `random` is given. | Inline in `tag.ts` | Later rules (TASK-16.3/16.4) and styles (TASK-16.8/16.9) reuse the step; TASK-16.2 can wrap it. | no | n/a |
| D-2 | Style data: optional top-level `"bluffs": [{ "rule": "river-bluff", "probability": p, "justification": "…" }]`, a list like `deviations`; unknown rule, repeated rule, invalid probability and a justification under 10 words are problems. Absent → empty map (other styles unchanged). | An object keyed by rule; a `deviations` entry | Same shape and messages as the existing authored data (REQ-110.6 "in the same way"); bundled authored data, not a stored format (DoD#7). | yes (authored data format) | Q-1 |
| D-3 | Locked tests that assert "TAG's postflop move equals the advice move" are re-pinned to expect `riverBluff(view, adviceMove, TAG_STYLE, botRandom(sameSeed))` — still an exact `toEqual` on every view, now also pinning each bluff. | Exclude river views; compare only non-check moves | Keeps every assertion exact and strictly stronger; their claim (no mixing, no short-handed rule postflop) is unchanged. | yes (locked-test edit) | Q-2 |
| D-4 | The 3 slow files already failing on main stay unedited (TASK-16.7 owns them); figures recorded. | Re-pin bounds | Standing rule. | no | n/a |

## 5. Design

### Files to create / modify
- `src/bots/bluff.ts` — new: the river-bluff rule and helpers.
- `src/bots/style.ts` — `BLUFF_RULES`, `BluffRule`, `BluffSpec`, `BotStyleData.bluffs`, parsing.
- `src/bots/styles/tag.json` — the `bluffs` entry.
- `src/bots/tag.ts` — call `riverBluff`; doc comment.
- `tests/bots/river-bluff.acceptance.test.ts` — new: SPEC-01..SPEC-09.
- `tests/bots/style.test.ts` — SPEC-10 unit cases.
- `tests/bots/tag-mixing.acceptance.test.ts`, `tests/bots/tag-short-handed.acceptance.test.ts`,
  `tests/bots/tag-short-handed-river.acceptance.test.ts`, `tests/table/sit-and-go-levels.acceptance.test.ts` — re-pins.
- `doit/TASK-16.1/build-log.md` — playtest, slow and e2e figures.

### Unlocked files (locked tests this task may edit, and only as stated)
Owners from `doit/*/state.json` `locked_tests`; each edit carries a `// TASK-16.1:` comment; no assertion removed or
loosened. All four were re-pinned in the prototype and pass.
- `tests/bots/tag-mixing.acceptance.test.ts` (TASK-6.2): `:215` `toEqual(advice.move)` →
  `toEqual(riverBluff(seen, advice.move, TAG_STYLE, botRandom(botDecisionSeed(handReplayCode(6, hand), seen))))`.
- `tests/bots/tag-short-handed.acceptance.test.ts` (TASK-7.37, TASK-7.46): `:144` `toEqual(engine)` →
  `toEqual(riverBluff(view, engine, TAG_STYLE, botRandom(seed)))`; the `aggressive` / `rangeSensitive` counts stay.
- `tests/bots/tag-short-handed-river.acceptance.test.ts` (TASK-7.47): `:28` the same change with
  `botRandom(botDecisionSeed(code, view))`; the river-raise count and `raise` check stay.
- `tests/table/sit-and-go-levels.acceptance.test.ts` (TASK-5.4): `codeFor` words `[12, 1, 2, hand]` →
  `[13, 1, 2, hand]` (A-7) and comment.

### Expected slow-test failures (D-4) — builder, reviewer and judge treat these as expected
- At most these 4 tests in 3 files may fail, only in `npm run test:slow`, unedited:
  `tests/advice/postflop-folding.acceptance.test.ts` AC#2 (WTSD limit 42; main 43.4),
  `tests/bots/tag-short-handed-playtest.acceptance.test.ts` 3 seats (main 45.8) and 4 seats (main 44.9),
  `tests/playtest/check-styles-three-seats.acceptance.test.ts` (3-seat TAG aggression must be > 65; main 62.6).
  Spec-time figures with this change (33 files, 134 tests: 131 passed, 3 failed): postflop-folding AC#2 now
  PASSES; tag-short-handed 3 seats WTSD 43.2, 4 seats 42.4 (both still > 42, improved); check-styles-three-seats
  aggression 62.8 (still not > 65). If postflop-folding fails again in the build it stays an expected failure.
- Every other test in `npm test`, `npm run test:slow` and `npm run e2e` must pass.

### Components, interfaces and data
- `src/bots/style.ts`:
  - `export const BLUFF_RULES = ['river-bluff'] as const; export type BluffRule = (typeof BLUFF_RULES)[number];`
  - `export interface BluffSpec { readonly probability: number; readonly justification: string }`
  - `BotStyleData.bluffs: ReadonlyMap<BluffRule, BluffSpec>` — empty when the file has no `bluffs`; frozen with
    `freezeCollection`, entries `Object.freeze`d.
  - Problems (exact text): `${file}: bluffs must be a list`; `${file}: style ${name} has unknown bluff rule "${echo}"`;
    `${file}: style ${name} lists bluff rule ${rule} twice`; `${file}: style ${name} bluff rule ${rule} has an invalid
    probability`; `${file}: style ${name} bluff rule ${rule} has no justification (at least 10 words)`.
- `src/bots/bluff.ts` (imports: `../engine/hand` Action type, `../engine/player-view` PlayerView type,
  `../advice/equity` HoleCards type, `../advice/ranges` `classifyCombo` and `estimateOpponentRanges`, `./style`):
  - `MAX_BLUFF_OPPONENTS = 2`.
  - `foldShare(combos: readonly HoleCards[], board: PlayerView['board']): number` (A-5).
  - `foldChance(view: PlayerView): number` = ∏ over `estimateOpponentRanges(view)` (no observed argument) of
    `foldShare(r.combos, view.board)`, 0 for an all-in seat (A-1).
  - `breakEvenFoldRate(view: PlayerView, bet: Action): number` (A-2).
  - `riverBluff(view, value: Action, style: BotStyleData, random: { nextUint32(): number }): Action` — returns
    `value` unless all hold: `view.street === 'river'`, `value.type === 'check'`, a legal `bet` exists (no one has bet
    the river), `style.bluffs` has `river-bluff`, `classifyCombo(view.holeCards, view.board)` is `air` or `draw`, live
    opponents (not folded, not the viewer) ≤ 2, `drawDeviation(p, random)` is true and the A-3 test passes; then
    the legal `bet` action. Never returns anything but `value` or a bet (REQ-110.5).
- `decideTag`: after `recommend`, if `options.random !== undefined && advice.basis === 'equity'` return
  `riverBluff(view, advice.move, TAG_STYLE, options.random)`; preflop unchanged.

### Rules and algorithms
- AC#1: heads-up river between SB (seat 2) and the TAG BB (seat 3): blinds 2/4, SB completes, BB checks; flop SB bets
  4, BB calls; turn SB bets 8, BB calls (pot 32 = 4 big bets); river SB checks. Board 2h 7h 3c Jd 4s; TAG holds Kc 9d
  (Air) or Qh 9h (four hearts: Draw). Bet = 8: break-even 8 ÷ 40 = 0.20. SB's range has 5 combos, 1 Air or Draw → 0.20
  → bet {seat 3, bet, 8} when the roll is below p.
- AC#3: 0.5 × 0.4 = 0.20 ≥ any break-even ≤ 0.20; with 3 live opponents the rule never fires.
- AC#5: (30 + 12) ÷ 120 = 0.35; 0.35 × 0.35 = 0.1225.

### Error handling and configuration
- Style errors: `StyleValidationError` at import (existing mechanism). `riverBluff` throws nothing new.
- Configuration: `tag.json` river-bluff probability = 0.35 (Q-1).

## 6. Behaviour specification
Test fixture rules for `tests/bots/river-bluff.acceptance.test.ts`: engine-built views (`createHand`/`applyAction`/
`playerView`, as `tests/advice/river-bluff-share.acceptance.test.ts:72-100`); opponent ranges controlled by a
`vi.mock` of `src/advice/ranges` that wraps the real `estimateOpponentRanges` and replaces a listed seat's `combos`
(other fields kept); value decisions forced with the `equity` seam `fixed(pct)` and asserted with
`recommend(view, { ...BOT_ADVICE, equity })`; each combo's class asserted with `classifyCombo`. Seeds are chosen by
search so that `botRandom(seed).nextUint32()` is below / at-or-above `TAG_STYLE.bluffs.get('river-bluff').probability
× 2^32`; the probability is read from `TAG_STYLE`, never hard-coded, so TASK-16.7 can retune it without editing the
locked file.

### SPEC-01: TAG bets the river with Air or a missed draw when the fold chance meets the break-even rate
- Verifies: AC#1, DoD#1
- Behaviour: Given the §5 AC#1 view with Kc 9d (Air), and separately Qh 9h (Draw), pot 32, one live opponent whose
  range is 5 combos with exactly 1 Air or Draw (fold share 0.20), value decision check, When
  `decideTag(view, { equity: fixed(5), random: botRandom(BELOW) })` runs, Then it returns `{ seat: 3, type: 'bet',
  amount: 8 }`; and `breakEvenFoldRate(view, bet)` is 0.2 and `foldChance(view)` is 0.2.
- Verification: acceptance `tests/bots/river-bluff.acceptance.test.ts::AC#1 TAG bets 1 big bet on the river with Air or a missed draw when the fold share meets the break-even rate`

### SPEC-02: Otherwise the move is the value decision
- Verifies: AC#2
- Behaviour: Given the SPEC-01 spot, When the roll is at or above the probability (`botRandom(ABOVE)`), Then the move
  equals the value decision (check); Given TAG holds a Pair hand (Kc 7d) or Strong hand (7c 7d) with value check and a
  low roll, Then it checks; Given the river line where SB bets 8 instead of checking (TAG faces a bet, value call or
  fold), Then the move equals the value decision.
- Verification: acceptance `tests/bots/river-bluff.acceptance.test.ts::AC#2 a high roll, a Pair or Strong hand or a river bet already made leaves the value decision`

### SPEC-03: At most 2 live opponents
- Verifies: AC#3
- Behaviour: Given a 3-handed river (pot ≥ 32, all checked to TAG) with two live opponents whose ranges give fold
  shares 0.5 and 0.4 and a low roll, Then TAG bets; Given a 4-handed river with three live opponents whose ranges are
  all Air or Draw (fold share 1) and any of 20 seeds, Then the move equals the value decision.
- Verification: acceptance `tests/bots/river-bluff.acceptance.test.ts::AC#3 two opponents with fold chance 0.20 get a bluff and three opponents never do`

### SPEC-04: Fold chance below break-even checks
- Verifies: AC#4
- Behaviour: Given the SPEC-01 spot with an opponent range of 100 combos, 19 Air or Draw (fold share 0.19 < 0.20) and
  a low roll, Then TAG checks.
- Verification: acceptance `tests/bots/river-bluff.acceptance.test.ts::AC#4 fold share 0.19 against a break-even rate of 0.20 checks`

### SPEC-05: Fold share and fold chance arithmetic
- Verifies: AC#5
- Behaviour: Given a river view and a range of 120 combos (28 Strong, 50 Pair, 12 Draw, 30 Air, classes asserted),
  Then `foldShare` is 0.35; with that range for both opponents of a 3-handed view, `foldChance(view)` is 0.1225
  (toBeCloseTo 12 places); and on an unmocked engine-built river view `foldChance` equals the product of
  `foldShare(r.combos, board)` over the real `estimateOpponentRanges(view)`.
- Verification: acceptance `tests/bots/river-bluff.acceptance.test.ts::AC#5 fold share is the Air and missed-draw share of the narrowed range and fold chance multiplies them`

### SPEC-06: A bluff only ever turns a check into a bet
- Verifies: AC#6
- Behaviour: Given every river decision of TAG seats in a seeded 300-hand all-TAG 6-max playtest (seed 42, recorded
  via `onAction`) plus the SPEC-02 facing-a-bet view, When `decideTag(view, { random: botRandom(s) })` runs for its
  own seed and 10 further seeds, Then where the value decision (`recommend(view, { ...BOT_ADVICE, equity: BOT_EQUITY
  }).move`) is bet or raise the move equals it, and every move that differs from the value decision has type `bet`
  with value type `check`; at least one bluff occurs in the sample.
- Verification: acceptance `tests/bots/river-bluff.acceptance.test.ts::AC#6 value bets and raises stand and every changed move is a bet, never a fold or call`

### SPEC-07: tag.json holds a justified river-bluff probability
- Verifies: AC#7
- Behaviour: Given `TAG_STYLE`, Then `bluffs.get('river-bluff')` has a probability in (0, 1] and a justification of at
  least 10 words; Given a copy of the raw `tag.json` with that justification removed, Then `parseStyle(copy,
  'tag.json')` throws `StyleValidationError` whose `problems` equal `['tag.json: style TAG bluff rule river-bluff has
  no justification (at least 10 words)']`.
- Verification: acceptance `tests/bots/river-bluff.acceptance.test.ts::AC#7 tag.json holds the river-bluff probability with a justification and a copy without one is rejected`

### SPEC-08: No observed stats, nothing carried between hands
- Verifies: AC#8, DoD#7
- Behaviour: Given a river view where the SPEC-01 bluff fires and a `seatSession()` table played ≥ 30 hands so
  `userObservedSnapshot` has `hands >= 30` (loop as `tests/advice/river-bluff-share.acceptance.test.ts:320-350`),
  When TAG decides with the same seed (a) directly, (b) with `observedOpponents: snapshot` cast into `TagOptions`, (c)
  with the view's `earlierShowdowns` filled from played hands, and (d) via `handleAdviceRequest({ kind: 'bot', style:
  'TAG', seed })` after those hands, Then all four moves are identical, and every `estimateOpponentRanges` call they
  make has an empty or absent observed argument.
- Verification: acceptance `tests/bots/river-bluff.acceptance.test.ts::AC#8 the same view and seed give the same decision after 30 observed hands and other hands`

### SPEC-09: Other styles never river-bluff in this story
- Verifies: AC#6
- Behaviour: Given the SPEC-01 view, When `decideStyle` runs for Rock, Maniac and Calling station with a low seed,
  Then each returns exactly what it returned before this task (their style data has empty `bluffs`).
- Verification: acceptance `tests/bots/river-bluff.acceptance.test.ts::AC#6 only TAG has a river-bluff rule`

### SPEC-10: Style bluffs block validation
- Verifies: AC#7, DoD#2
- Behaviour: `parseStyle` reports each §5 problem text for a non-list `bluffs`, an unknown rule, a repeated rule, a
  probability of -0.1 / 1.1 / "x", and a 9-word justification; a style without `bluffs` parses to an empty frozen map
  whose `set` throws `TypeError`.
- Verification: unit `tests/bots/style.test.ts::bluffs block problems and the frozen empty default`

### SPEC-11: Gates, coverage, slow group and CI
- Verifies: DoD#1, DoD#2, DoD#3, DoD#4, DoD#8
- Behaviour: lint, typecheck, `npm test` (coverage thresholds from `vite.config.ts`, golden suite included) and
  `npm run e2e` pass, run one at a time; the new test file runs no playtest over 300 hands and no timing bound;
  `package.json` unchanged; `npm run test:slow` fails only the §5 expected tests; CI on the branch is green.
- Verification: command `npm run lint && npm run typecheck && npm test && npm run e2e && git diff --exit-code 2ed7db7 -- package.json`

### SPEC-12: Mixed 6-max --check-styles run and recorded
- Verifies: DoD#5
- Behaviour: Given base `2ed7db7` and the change, When `npm run -s playtest -- --hands 100000 --seed 42 --size 6
  --lineup mixed --check-styles` runs on each, Then the change exits 0 with `Style check: passed` and the build log and
  story document record each style's VPIP / PFR / aggression, `Ended at showdown` and the user seat's BB/100 for both.
  Spec-time (prototype, p 0.35; base = TASK-17.2's recorded figures): exit 0, `Style check: passed`; TAG
  18.8 / 14.4 / 59.6 → 18.8 / 14.4 / 60.5; Calling station aggression 18.4 → 17.7; Maniac 82.5 → 82.3; Rock 50.5 →
  50.0; VPIP/PFR unchanged; showdowns 40,276 → 40,280; user seat 1.75 → 1.67 BB/100 (CI 0.76 to 2.58). The builder
  re-measures base and change; these are expectations, not pins.
- Verification: command `npm run -s playtest -- --hands 100000 --seed 42 --size 6 --lineup mixed --check-styles | grep -E "^Style|Style check: passed"`

### SPEC-13: No review text, network, stored-format or non-bot source change
- Verifies: DoD#6, DoD#7, DoD#9
- Behaviour: nothing under `src/advice`, `src/engine`, `src/table`, `src/storage`, `src/stats`, `src/playtest`,
  `src/ui`, `public` or `e2e` changes (no review text, so DoD#6's Playwright/axe check is N/A); the story document is
  written and published.
- Verification: command `git diff --exit-code --stat 2ed7db7 -- src/advice src/engine src/table src/storage src/stats src/playtest src/ui public e2e`

## 7. Edge cases
- Exact ties fold chance = break-even (SPEC-01, SPEC-03; A-3).
- TAG short of a full big bet: the legal bet is all-in for less; A-2 uses its chips (no SPEC; arithmetic only).
- An all-in opponent (A-1): fold chance 0 → no bluff. Covered by a SPEC-03 case: [2 live, one all-in] → value.
- TAG already checked the river: the street ends or TAG faces a bet (value call/fold), so no check-raise bluff (REQ-110.2)
  is reachable (SPEC-02 facing-a-bet case).
- Strong hands that check (e.g. a weak two pair on a paired board): not Air/Draw → value (SPEC-02).
- Concurrency, persistence, permissions: N/A — pure function of a view and a seeded generator.

## 8. Security considerations
N/A: no new input surface, network, storage, secret or dependency. Randomness is the existing seeded game generator
(fairness of a training bot, not security); no CSPRNG needed.

## 9. Non-functional
- Speed: one extra `estimateOpponentRanges` call only on river check spots that pass the roll (A-4); TASK-16.13 owns
  the timing bounds; no timing test here.
- Determinism: same view + same seed → same move (SPEC-08); replays reproduce bluffs (TASK-16.11 tests at scale).

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run -s playtest -- --hands 100000 --seed 42 --size 6 --lineup mixed --check-styles`
- New tests:
  - `tests/bots/river-bluff.acceptance.test.ts` → SPEC-01..SPEC-09
  - `tests/bots/style.test.ts` → SPEC-10
  - Re-pinned (not new): §5 "Unlocked files".
- End-to-end scenario for the Judge:
  1. `npx vitest run tests/bots tests/table/sit-and-go-levels.acceptance.test.ts`.
  2. Read `src/bots/styles/tag.json` `bluffs` and `src/bots/bluff.ts` against REQ-110.1/.3/.4/.5.
  3. `npm run test:slow`: only the §5 expected failures.
  4. Mixed 6-max `--check-styles` on base and change; compare with the recorded figures.
  5. `npm run e2e` alone.

## 11. Open questions
None. Resolved (autopilot, recommended options, see `qa.md`):
- Q-1: TAG `bluffs` is a list `[{ "rule": "river-bluff", "probability": 0.35, "justification": "…" }]` (D-2);
  0.35 gives 14.7% of river bets in the all-TAG 6-max probe; TASK-16.5/16.7 tune later.
- Q-2: re-pin the 3 locked "TAG postflop = advice" tests to the advice move passed through `riverBluff` with the same
  seed (exact equality kept, each bluff pinned) and move the SnG replay words [12,1,2,hand] → [13,1,2,hand] (D-3);
  files unlocked under their owners (§5).

## 12. Clarifications log
See `doit/TASK-16.1/qa.md`.
