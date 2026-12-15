# Spec: TASK-16.9 — The Rock semi-bluffs only by betting

Status: READY (approved 2026-12-15)
Task: TASK-16.9 · Parent/epic: TASK-16 · Requirements: REQ-110 (.1, .3, .5, .6, .7, .8), REQ-111 (.2, .6, .8) · Dream: bot-bluffing

## 1. Summary
The Rock gets one bluff rule: the semi-bluff, and only as a bet (flop or turn, Draw, nobody has bet yet). It never
semi-bluff raises and never makes continuation-bet or river bluffs. `rock.json` authors the semi-bluff probability,
its two factors and zero c-bet and river-bluff probabilities, each justified. The Rock now draws its bluff roll from
the seat's seeded generator. `--check-styles` prints the Rock's forbidden-bluff counts and fails on any of them.
Measured at spec time: a Rock that semi-bluffs at any useful rate pushes its aggression over its 55% ceiling on seed
1234. So the Rock's postflop value bar rises from 80 to 85 to make room (Q-1, approved).

## 2. Scope
- In scope:
  - `src/bots/bluff.ts`: `semiBluffMayRaise(style)` is false for the Rock. `semiBluffTrace` only takes the raise
    branch when it is true (D-1).
  - `src/bots/rock.ts`: `decideRockTraced(view, options): StyleDecision`. `RockOptions` gains `random?`.
    `decideRock` returns `.action` (D-2).
  - `src/bots/decide.ts`: the Rock seat goes through `decideRockTraced(view, { random })`. The "draws nothing"
    doc comments go.
  - `src/bots/styles/rock.json`: `bluffs` (river-bluff 0, continuation-bet 0, semi-bluff p) and `bluffFactors`
    (scare-card, acting-last), each justified with at least 10 words. One description sentence is appended (A-2).
    `postflopValue.thresholdPct` 80 → 85 (Q-1).
  - `src/playtest/bluff-check.ts`: `BluffTally.semiBluffRaises`, `ForbiddenBluff`, `FORBIDDEN_BLUFFS`,
    `bluffLimitLines`, `judgeForbiddenBluffs` (D-4).
  - `src/playtest/style-check.ts`: `formatStyleReport` gets an optional `extraLines` parameter. Those lines print
    in check mode right after the `Style:` lines.
  - `src/playtest/cli.ts`: on every `--check-styles` run (not replay), forbidden-bluff lines join `extraOutside`
    and `bluffLimitLines` go into `extraLines`. Help line clause (§5).
  - Tests (§10), re-pins of locked tests (§5), and `package.json` `test:slow` gains the new slow test.
  - `docs/stats/style-stats.md`: the bluff paragraph (`:110-118`) covers the Rock.
  - Run Mixed 6-max `--check-styles` at 100,000 hands for seeds 42, 7 and 1234, and record the figures (DoD#5).
- Not doing:
  - The Calling station (TASK-16.14), the bluff audit (TASK-16.10), TAG pass bar (TASK-16.12), speed (TASK-16.13).
  - Changing the `Bluffs:` line format, which the locked regex `tests/playtest/bluff-report.acceptance.test.ts:19-20`
    pins.
  - Any change to TAG/Maniac/Calling station code or files, advice, engine, UI, storage, CI or tooling.
  - REQ-027 band changes or loosening any locked assertion.
- Scope budget: files=22, lines=750   (code ≈ 130; rock.json ≈ 35; new acceptance tests ≈ 330; unit tests ≈ 60;
  re-pins of ≈ 10 files ≈ 150; docs/package ≈ 15)

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | The Rock's bluff layer runs on its value move after `postflopValueMove`. A check that the value bar made out of an advised bet is the value decision, so a Draw there may become a semi-bluff bet. Preflop never bluffs, and neither does a call without `random`. | yes | REQ-110.5: a bluff replaces a value decision of check/call/fold. This mirrors TASK-16.8 A-3. | Bluff on the raw advice |
| A-2 | The description gets one more sentence: "Now and then it bets a flush or straight draw on the flop or turn when no one has bet, but it never raises without a very strong hand and never bluffs with nothing." The locked substring "after the flop it bets or raises only with very strong hands" (`tests/bots/rock-postflop.acceptance.test.ts:151-153`) stays. The description is not shown in the app (no `src/ui`/`src/table` reference). | yes | Keeps the style description honest | Leave it unchanged |
| A-3 | Forbidden-bluff judging applies to every `--check-styles` run with a Rock seat (any line-up, size, game). REQ-111.2 is absolute, not a 100,000-hand band, so a sample can't break it. | yes | A clean rule. All locked check runs have 0 Rock forbidden bluffs (verified, §5). | Only Mixed 6-max cash |
| A-4 | rock.json keeps entries for river-bluff and continuation-bet with probability 0. Their traces still run and draw once from the generator (always "no"). This draw comes from a fresh per-decision generator (`src/engine/bot-random.ts:28-33`, `src/playtest/policy.ts:26`), so no other seat's stream changes. | yes | AC#5 asks for the zeros to be authored. | Omit the entries and skip the draw |
| A-5 | The 100,000-hand AC#7 test runs in-process through `main` (seed 42), is `it.runIf(TLH_SLOW_TESTS === '1')` with a 600 s timeout, and is listed in `test:slow`. The fast CLI checks use 240 s. | yes | DoD#4 / standing rule | CLI only |

## 3. Current system
- Rock decision: `decideRock` (`src/bots/rock.ts:24-46`). After the flop it plays `postflopValueMove(style, view, rec) ??
  rec.move` (`:29-32`). Preflop it plays the range or folds/checks. It takes no generator, and `decideStyleTraced`
  gives the Rock `bluff: null` (`src/bots/decide.ts:16-29`). The pattern to copy is `decideManiacTraced`
  (`src/bots/maniac.ts:31-48`): `advice.basis !== 'equity'` → no bluff; otherwise
  `bluffTrace(view, value, style, random)`.
- Bluff rules: `src/bots/bluff.ts`. `semiBluffTrace` (`:209-238`) takes the bet branch when `bets === 0 && value
  check`, and the raise branch when `bets === 1 && value call/fold`. `maxBluffOpponents` (`:39-41`) gives the Rock 2.
  `bluffProbability` applies the factors (`:117-128`). `drawDeviation(0, r)` is always false (`src/bots/style.ts`
  `drawDeviation`).
- Style parsing accepts probability 0 and a multiplier ≥ 1 with a justification of ≥ 10 words
  (`src/bots/style.ts` bluffs/bluffFactors blocks). The shape to copy is `maniac.json` `bluffs` / `bluffFactors`.
- Per-decision generator: `botRandom(botDecisionSeed(code, view))` (`src/playtest/policy.ts:26`), and the same in the
  worker (`handleAdviceRequest`, `seed`). So determinism (AC#6) only needs a pure function of view + generator.
- Playtest bluff tally: `BluffCheck.add` counts reasons (`src/playtest/bluff-check.ts:80-105`). There is no
  raise/bet split for semi-bluffs yet. The `formatStyleReport(…, extraOutside)` order is: `Style:` lines, then (check)
  Mixed spot, Not judged, Outside band, One action only, `Style check:` (`src/playtest/style-check.ts:188-243`).
- Locked line-order constraints, which decide where the new `Bluff limits:` line can go:
  `Bluff stats:` → `Bluffs:`… → `Style stats:` (`tests/playtest/bluff-report.acceptance.test.ts:100-107`,
  `tag-bluff-profile:42-51`, `maniac-bluff-profile:41-50`, `cli.test.ts:1052`). Without check mode, `Bot results:`
  follows the four `Style:` lines (`check-styles.acceptance.test.ts:140-147`). In check mode, `Style check:` is
  followed directly by `Bot results:` (`:224-226`). The last Mixed spot line is followed by Not judged ×2 and then
  `Style check: passed` (`check-styles-not-judged.acceptance.test.ts:29-34`). So the only free slot is between the
  last `Style:` line and the first Mixed spot line, in check mode only.
- **Spec-time measurements** (scratch worktree of `8652492f` with the §5 code, Mixed 6-max 100,000 hands
  `--check-styles`, one run at a time, ≈ 187 s each). Bands: Rock AGG 35–55, TAG AGG 45–66.

  | # | semi p / scare / last / Rock thresholdPct | Seed | Rock semi-bluffs | Rock V / P / AGG | TAG AGG | Maniac AGG | Verdict |
  |---|---|---|---|---|---|---|---|
  | 0 | main (no Rock bluffs, 80) | 42 / 7 / 1234 | 0 | AGG 54.2 / 53.0 / 54.9 | 65.1 / 65.1 / 65.5 | 77.6 / 77.4 / 77.2 | passes (TASK-16.8 §3 row 6) |
  | 1 | 1.0 / 1 / 1 / 80 | 42 | 634 | 8.4 / 7.0 / **57.0** | 65.0 | 77.6 | fails Rock AGG |
  | 2 | 0.03 / 1.2 / 1.5 / 80 | 1234 | 21 | 8.5 / 7.1 / **55.1** | 65.5 | 77.2 | fails Rock AGG |
  | 3 | **0.5 / 1.2 / 1.5 / 85** | 1234 | 419 | 8.5 / 7.1 / 51.9 | 65.6 | 77.3 | passes, exit 0 |
  | 3 | same | 42 | 381 | 8.4 / 7.0 / 50.7 | 65.2 | 77.7 | passes, exit 0 |
  | 3 | same | 7 | 379 | 8.5 / 7.1 / 49.5 | 65.2 | 77.5 | passes, exit 0 |

  Row 2 shows that at threshold 80 even ≈ 20 Rock semi-bluffs per 100,000 hands break the Rock AGG ceiling on seed
  1234, which leaves only 0.1 points of room. So AC#7's band target is out of reach by tuning the semi-bluff
  probability alone at any rate a learner would notice. That is Q-1. In every run the Rock's continuation-bet bluffs,
  river bluffs and semi-bluff raises were 0, and there were 0 invariant violations.
- Existing code to reuse:
  - `src/bots/bluff.ts` → `bluffTrace` and the rule traces, unchanged apart from `semiBluffMayRaise`.
  - `src/bots/maniac.ts:31-48` → the traced-decision pattern.
  - `src/playtest/bluff-check.ts` → `BluffCheck`, `EMPTY_BLUFF_TALLY`. `src/playtest/style-check.ts` → `formatStyleReport`.
  - `tests/bots/semi-bluff.acceptance.test.ts:40-120` → `spotDeck`, `viewAfter`, `HEADS_UP`/`TWO_LIVE`/`THREE_LIVE`
    lines, `fixed`, `pool`, `firstSeed` patterns (copied: test files don't export).
  - `tests/playtest/maniac-bluff-profile.acceptance.test.ts:15-70` → `capture`, `bandsWith`, slow gating, `test:slow`
    listing test.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | "Bet only" is a code rule: `semiBluffMayRaise(style)` returns `style.style !== 'Rock'`. When it is false, `semiBluffTrace` never takes the raise branch and does not draw. | A `semiBluffRaises` flag in style JSON | REQ-111.2 fixes it as a rule, as REQ-110.3's limit is (`maxBluffOpponents`). No style-file format change. | no | n/a |
| D-2 | `decideRockTraced(view, options)`: preflop as today with `bluff: null`. Postflop `value = postflopValueMove ?? rec.move`. Without `random`, or when `rec.basis !== 'equity'`, it returns the value. Otherwise `bluffTrace(view, value, style, random)`. `decideRock = decideRockTraced(...).action`. | Bluff before the value bar | A-1 | no | n/a |
| D-3 | rock.json values: semi-bluff **0.5**, scare-card **1.2**, acting-last **1.5**, river-bluff 0, continuation-bet 0. `postflopValue.thresholdPct` **85** (§3 row 3). | Row 2 (p 0.03, threshold 80) | Q-1 | yes | autopilot, recommended option (Q-1 auto-accepted; not a user decision) |
| D-4 | Forbidden bluffs: `BluffTally.semiBluffRaises` counts `semi-bluff` records whose action is a raise. `FORBIDDEN_BLUFFS = Map([['Rock', ['continuationBetBluffs','riverBluffs','semiBluffRaises']]])`. `judgeForbiddenBluffs` → `Outside band: Rock semi-bluff raises 1 (must be 0)` per count above 0. `bluffLimitLines` → `Bluff limits: Rock, continuation-bet bluffs 0, river bluffs 0, semi-bluff raises 0 (each must be 0)`, printed in check mode after the `Style:` lines (§3 line-order constraints). The structure is generic so TASK-16.14 can add the Calling station. | Extend the `Bluffs:` line (breaks a locked regex); a line after `Style check:` (breaks `check-styles.acceptance:226`) | AC#7 "shows 0 … semi-bluff raises" and "exits 1" | yes | autopilot, recommended option (Q-2 auto-accepted; not a user decision) |
| D-5 | Locked-test re-pins exactly as in §5. Each edit is commented `// TASK-16.9:`, keeps its check count and exact values, and is never loosened. | — | AC#4/AC#5 give the Rock rules and factors, which the tests pinned as absent. Q-1 moves the value bar. | yes | autopilot, recommended option (Q-3 auto-accepted; not a user decision) |

## 5. Design

### Files to create / modify
- `src/bots/bluff.ts` — `semiBluffMayRaise`; the guard in `semiBluffTrace`.
- `src/bots/rock.ts` — `decideRockTraced`, `RockOptions.random`.
- `src/bots/decide.ts` — the Rock through `decideRockTraced`.
- `src/bots/styles/rock.json` — `bluffs`, `bluffFactors`, description sentence, `thresholdPct` 85.
- `src/playtest/bluff-check.ts` — `semiBluffRaises`, forbidden-bluff lines.
- `src/playtest/style-check.ts` — `extraLines` parameter.
- `src/playtest/cli.ts` — wiring and help line.
- `tests/bots/rock-bluff.acceptance.test.ts` — new: SPEC-01..SPEC-06.
- `tests/playtest/rock-bluff-profile.acceptance.test.ts` — new: SPEC-07..SPEC-10.
- `tests/playtest/bluff-check.test.ts` — unit: semiBluffRaises tally, limit lines (SPEC-11).
- `tests/playtest/cli.test.ts` — help-line strings (unit).
- `tests/bots/style.test.ts` — `:515-518` loop re-pin (unit, not locked).
- `package.json` — `test:slow` lists the new profile test.
- `docs/stats/style-stats.md` — bluff paragraph.
- Re-pins (locked): see the table below.

### Components, interfaces and data
```ts
// src/bots/bluff.ts
export function semiBluffMayRaise(style: BotStyleData): boolean; // style.style !== 'Rock'
// semiBluffTrace: `} else if (bets === 1 && semiBluffMayRaise(style) && (value.type === 'call' || value.type === 'fold')) {`

// src/bots/rock.ts
export type RockOptions = RecommendOptions & { readonly style?: BotStyleData; readonly random?: BotRandom };
export function decideRockTraced(view: PlayerView, options?: RockOptions): StyleDecision;
export function decideRock(view: PlayerView, options?: RockOptions): Action; // decideRockTraced(...).action

// src/bots/decide.ts
if (style === 'Rock') return decideRockTraced(view, { random });

// src/playtest/bluff-check.ts
interface BluffTally { …; readonly semiBluffRaises: number }   // EMPTY_BLUFF_TALLY.semiBluffRaises = 0
export type ForbiddenBluff = 'continuationBetBluffs' | 'riverBluffs' | 'semiBluffRaises';
export const FORBIDDEN_BLUFFS: ReadonlyMap<StyleName, readonly ForbiddenBluff[]>;
export function bluffLimitLines(tallies, forbidden = FORBIDDEN_BLUFFS): string[];      // STYLE_ORDER, seated styles only
export function judgeForbiddenBluffs(tallies, forbidden = FORBIDDEN_BLUFFS): string[]; // counts > 0 only

// src/playtest/style-check.ts
formatStyleReport(counts, mixed, check, bands = STYLE_BANDS, extraOutside = [], extraLines = [])
// check mode: lines.push(...extraLines) right after the Style: lines, before Mixed spot lines.

// src/playtest/cli.ts (styleReport call)
formatStyleReport(styles.counts(), styles.mixed(), checking, bands,
  [...judgeBluffBands(bluffs.tallies(), judged), ...judgeForbiddenBluffs(bluffs.tallies())],
  bluffLimitLines(bluffs.tallies()));
```
rock.json additions (justifications are the builder's own wording, ≥ 10 words, stating the reason):
river-bluff 0 ("never bluffs the river, so a Rock river bet is a made hand"), continuation-bet 0 ("never c-bets
Air"), semi-bluff 0.5 ("bets half of its flop and turn draws when checked to, never raises with them, so a Rock bet
can be a draw but a Rock raise is strength"), scare-card 1.2, acting-last 1.5 (each with a reason).

### Rules and algorithms
- The Rock bets as a semi-bluff only if all of these hold: it is the flop or turn; the Rock has not checked on this
  street; no bet or raise on the street; its value move is check; a bet is legal; its hand class is Draw; there are
  ≤ 2 live opponents; and one draw u < min(1, 0.5 × (scare 1.2 on a turn scare card) × (1.5 when acting last)) × 2³².
  Example: heads-up flop, out of position, flush draw, checked to: p = 0.5. On the button: p = 0.75. On the turn with
  a scare card while acting last: min(1, 0.9) = 0.9.
- Facing exactly one bet with a Draw (value call or fold) → value, `bluff: null`, no draw.
- C-bet and river rules have probability 0, so `drawDeviation(0)` is false and the result is value, `bluff: null`.
- Value bar: an advised bet/raise stays only when the rounded equity vs the calling range is > 85.0 (was 80.0).
- Judging: `t.semiBluffRaises` comes from records with `reason === 'semi-bluff' && action.type === 'raise'`. Any Rock
  count above 0 → one `Outside band:` line, `Style check: failed`, exit 1.

### Error handling and configuration
- No new errors. `parseStyle` already rejects bad probabilities, factors below 1 and short justifications.
- Help line (`src/playtest/cli.ts:72`), the clause added before "; the bands are judged":
  `, and the Rock never makes a continuation-bet bluff, river bluff or semi-bluff raise`.

### Locked tests needing re-pin (each edit commented `// TASK-16.9:`; owner in brackets)
| Locked test | Owner | Why it changes | Re-pin (same check count, exact values) |
|---|---|---|---|
| `tests/bots/river-bluff.acceptance.test.ts:374-378` (AC#6) | TASK-16.1 | The Rock now authors three rules | Size-0 loop over the Calling station only, plus `expect(ROCK_STYLE.bluffs.get('river-bluff')?.probability).toBe(0)`. The Rock/Calling station "bluffable = unbluffable" loop (`:395-…`) is unchanged and still passes (river probability 0). |
| `tests/bots/continuation-bet.acceptance.test.ts:331-334` | TASK-16.3 | "Rock has no c-bet rule" | Loop over the Calling station; `expect(ROCK_STYLE.bluffs.get('continuation-bet')?.probability).toBe(0)` |
| `tests/bots/semi-bluff.acceptance.test.ts:283-286` | TASK-16.4 | "Rock has no semi-bluff rule" | Loop over the Calling station; `expect(ROCK_STYLE.bluffs.get('semi-bluff')?.probability).toBe(0.5)` |
| `tests/bots/bluff-factors.acceptance.test.ts:414-418` | TASK-16.5 | "Rock has no factor" | Loop over the Calling station; `expect(ROCK_STYLE.bluffFactors.size).toBe(2)` |
| `tests/bots/rock-postflop.acceptance.test.ts:107-121` ("…only above its 80% value bar") | TASK-6.16 | Q-1 moves the bar to 85 | Every `80.1` → `85.1` and `80` → `85` in the bar block (`[85.1, 85, 60]`, `[85.1, 85]`). The `60`, `40`/`10` rows and the 8s8c bet-$4 spot are unchanged (they pass). The title is kept for gate identity, with a comment. |
| same file `:145-148` | TASK-6.16 | thresholdPct 85 | `thresholdPct: 85`. The justification is read from rock.json (`:91`). The builder rewrites the rock.json justification to name 85% ("more than five times in six"), and the description substring at `:151-153` stays. |
| `tests/bots/calling-station-postflop.acceptance.test.ts:195` | TASK-6.17 | Pins the Rock bar 80 | `toBe(85)` |
| `tests/table/banter.acceptance.test.ts:85` and `tests/table/banter-cap.acceptance.test.ts:58` (`FIRST_WORD`) | TASK-4.2 / TASK-4.8 | The 1,000-hand seeded Mixed session no longer has a bust, so no `sat-down` event (`expected ['lost','raised','won'] to deeply equal ['lost','raised','sat-down','won']`, `:164` / `:200`) | `FIRST_WORD = 0xba80` (was `0xba7f`) in both files. Every assertion is unchanged; both files pass (10 tests). |
| (unit) `tests/bots/style.test.ts:515-518` | — | Rock has bluffs | Loop over the Calling station + `expect(ROCK_STYLE.bluffs.size).toBe(3)` |
| (unit) `tests/playtest/cli.test.ts` help-line strings | — | Help clause (§5) | New text |

Verified at spec time: in a scratch worktree of `8652492f` with the §5 code (semi 0.5, scare 1.2, last 1.5,
threshold 85), a full `npx vitest run` gave 10 failures in 9 files, exactly the rows above. With the re-pins applied,
those 9 files passed (65 tests). `npm run e2e` on the same worktree: 906 passed, 48 skipped, 0 failed, so no e2e re-pin is needed.
The builder confirms the list with one full `npm test` and one `npm run e2e` run after the code change. Any locked
file that fails and is not in this table is reported, not edited.

## 6. Behaviour specification

### SPEC-01: a Rock with a flush draw on an unbet flop bets when the roll is below its probability
- Verifies: AC#1, DoD#1
- Behaviour: Given a heads-up flop view (Rock seat, hole cards giving a flush draw that `classifyCombo` calls
  `draw`, nothing bet on the flop, Rock not yet checked), an equity stub that makes the value move check, and a
  `botRandom(BELOW)` whose first draw is below `bluffProbability(view, 0.5, ROCK_STYLE) × 2³²`. When
  `decideStyleTraced(view, 'Rock', random)` runs, Then the action equals the view's legal bet, `value.type` is
  `check` and `bluff.reason` is `semi-bluff`. With `botRandom(ABOVE)` (draw ≥ the probability) → the check, `bluff: null`.
  The same holds on the turn (unbet, Draw).
- Verification: acceptance `tests/bots/rock-bluff.acceptance.test.ts::AC#1 a Rock bets its flop flush draw when the roll is below its semi-bluff probability`

### SPEC-02: a Rock with a Draw facing one bet never raises as a bluff
- Verifies: AC#2, DoD#1
- Behaviour: Given Rock views with a Draw facing exactly one bet on the flop and on the turn (value move call, with
  equity stubs at 30 and 50), When it decides with seeds 0..19, `BELOW` and `0xffffffff`, Then the action equals
  the value move, never a raise, and `bluff` is null. `semiBluffMayRaise(ROCK_STYLE)` is false, and
  `semiBluffMayRaise` is true for TAG and the Maniac. TAG in the same flop spot with `BELOW` for its probability
  raises with reason `semi-bluff` (the rule is limited for the Rock only).
- Verification: acceptance `tests/bots/rock-bluff.acceptance.test.ts::AC#2 a Rock with a Draw facing one bet never raises as a bluff`

### SPEC-03: three live opponents keep the Rock's value move, two allow the bet
- Verifies: AC#3, DoD#1
- Behaviour: Given the SPEC-01 spot (flush draw, unbet flop, value check, roll below the probability) with 3 live
  opponents → the check, `bluff: null`. The same spot with 2 live opponents → the bet, reason `semi-bluff`.
  `maxBluffOpponents(ROCK_STYLE)` is 2.
- Verification: acceptance `tests/bots/rock-bluff.acceptance.test.ts::AC#3 the Rock semi-bluffs with 2 live opponents and not with 3`

### SPEC-04: no continuation-bet or river bluff
- Verifies: AC#4, DoD#1
- Behaviour: Given (a) a heads-up flop where the Rock made the last preflop raise, holds Air, nobody has bet and its
  value move is check; (b) a heads-up river checked to the Rock with Air; (c) the same with a missed draw (Draw class
  on 5 cards). Opponent ranges are injected so that the fold chance is 1. When it decides with seeds 0..19 and
  `0` (the lowest possible draw, `botRandom` seed giving `nextUint32() === min`), Then every action equals the value
  check and `bluff` is null. Also `ROCK_STYLE.bluffs.get('continuation-bet')?.probability` and `…('river-bluff')` are 0.
- Verification: acceptance `tests/bots/rock-bluff.acceptance.test.ts::AC#4 the Rock makes no continuation-bet or river bluff with any roll`

### SPEC-05: rock.json authors the three rules and both factors with justifications
- Verifies: AC#5, DoD#1
- Behaviour: `ROCK_STYLE.bluffs` has exactly river-bluff 0, continuation-bet 0, semi-bluff 0.5.
  `bluffFactors` has scare-card 1.2 and acting-last 1.5. Each justification has ≥ 10 words (`\p{L}+`). A copy of
  `rock.json` with the semi-bluff justification removed is rejected with exactly
  `rock.json: style Rock bluff rule semi-bluff has no justification (at least 10 words)`.
- Verification: acceptance `tests/bots/rock-bluff.acceptance.test.ts::AC#5 rock.json authors the semi-bluff probability, its factors and zero c-bet and river-bluff probabilities`

### SPEC-06: same view and seed give the same decision
- Verifies: AC#6, DoD#1
- Behaviour: For the SPEC-01..SPEC-04 views and seeds 0..19, `decideStyleTraced(view, 'Rock', botRandom(s))` called
  twice gives `toStrictEqual` results. `handleAdviceRequest({kind: 'bot', style: 'Rock', view, seed})` equals
  `decideStyle(view, 'Rock', botRandom(seed))` for the SPEC-01 view with seeds `BELOW` and `ABOVE`, and the two
  differ (the roll matters).
- Verification: acceptance `tests/bots/rock-bluff.acceptance.test.ts::AC#6 the same Rock view and seed always give the same decision`

### SPEC-07: 100,000-hand Mixed run: Rock profile and every REQ-027 band
- Verifies: AC#7, DoD#1, DoD#4, DoD#5
- Behaviour: Given `TLH_SLOW_TESTS=1`, When `main('--hands 100000 --seed 42 --lineup mixed --size 6 --check-styles')`
  finishes, Then: exit 0; `Style check: passed`; `Invariant violations: 0`; no `Outside band:` line; the
  `Bluffs: Rock, ` line has `continuation-bet bluffs 0`, `river bluffs 0` and a semi-bluff count > 0; the lines contain
  exactly `Bluff limits: Rock, continuation-bet bluffs 0, river bluffs 0, semi-bluff raises 0 (each must be 0)`; and
  every `Style:` line (TAG, Calling station, Maniac, Rock) has VPIP, PFR and aggression inside its printed band.
  Timeout 600 s.
- Verification: acceptance `tests/playtest/rock-bluff-profile.acceptance.test.ts::AC#7 Mixed 6-max 100,000 hands: no forbidden Rock bluffs and every REQ-027 band`

### SPEC-08: any Rock c-bet bluff, river bluff or semi-bluff raise fails --check-styles
- Verifies: AC#7, DoD#1
- Behaviour: (a) `judgeForbiddenBluffs` on a Rock tally (from `EMPTY_BLUFF_TALLY`) with `semiBluffRaises: 1` →
  exactly `['Outside band: Rock semi-bluff raises 1 (must be 0)']`. `continuationBetBluffs: 2` →
  `['Outside band: Rock continuation-bet bluffs 2 (must be 0)']`. `riverBluffs: 1` → its line. All zero → `[]`. TAG
  and Maniac tallies with these counts → `[]`. (b) Through the CLI, `--hands 300 --seed 42 --lineup mixed --size 6
  --check-styles`, with every VPIP/PFR/AGG band `[0, 100]` and no bluff bands, and a `makePolicy` seam that wraps
  `seatStylesPolicyFactory(seatLineUp('Mixed', 6, 1))` and relabels every Rock-seat traced raise on the flop or turn
  as `{reason: 'semi-bluff', breakEvenFoldRate: 0}`: if the run has n ≥ 1 such raises, then exit 1, the Outside band
  lines are exactly `[Outside band: Rock semi-bluff raises <n> (must be 0)]`, `Style check: failed`, and the
  `Bluff limits: Rock, … semi-bluff raises <n> …` line is printed. The same with relabelled Rock flop bets as
  `continuation-bet bluff` and river bets as `river bluff` gives their lines. Without the relabel → exit 0 and all
  zeros. The test asserts n ≥ 1 for each relabel (it picks the hand count from 300 upward in steps of 300 until
  n ≥ 1, max 3,000). Timeout 240 s.
- Verification: acceptance `tests/playtest/rock-bluff-profile.acceptance.test.ts::AC#7 any Rock c-bet bluff, river bluff or semi-bluff raise prints an Outside band line and exits 1`

### SPEC-09: the Bluff limits line is in check mode only and keeps the locked line order
- Verifies: AC#7
- Behaviour: In a `--hands 300 --seed 42 --lineup mixed --size 6 --check-styles` run, the `Bluff limits: Rock, …`
  line comes directly after `Style: Rock, …`. The `Bluffs:` block is still followed directly by `Style stats:`.
  Without `--check-styles` there is no `Bluff limits:` line. A `--lineup tag,tag,tag` check run (no Rock) has no
  `Bluff limits:` line. A Soft 6-max check run has the line and passes.
- Verification: acceptance `tests/playtest/rock-bluff-profile.acceptance.test.ts::the Rock bluff limits line prints only on check runs with a Rock, after the style lines`

### SPEC-10: the 100,000-hand test is opt-in
- Verifies: DoD#4
- Behaviour: `package.json` `test:slow` starts `TLH_SLOW_TESTS=1 ` and lists
  `tests/playtest/rock-bluff-profile.acceptance.test.ts`. `scripts.test` has no `TLH_SLOW_TESTS`. The SPEC-07 test is
  `it.runIf(SLOW)`.
- Verification: acceptance `tests/playtest/rock-bluff-profile.acceptance.test.ts::the 100,000-hand Rock profile run is opt-in and listed in test:slow`

### SPEC-11: semi-bluff raises are tallied apart from semi-bluff bets
- Verifies: AC#7
- Behaviour: A `BluffCheck` fed a TAG `semi-bluff` raise record and a TAG `semi-bluff` bet record gives
  `semiBluffs: 2, semiBluffRaises: 1`. `EMPTY_BLUFF_TALLY.semiBluffRaises` is 0. `formatStyleReport(…, true, bands,
  [], ['X'])` puts `X` directly after the last `Style:` line, and with `check = false` leaves it out.
- Verification: unit `tests/playtest/bluff-check.test.ts::semi-bluff raises are counted apart and limit lines print after the style lines`

### SPEC-12: help line
- Verifies: AC#7, DoD#2
- Behaviour: The `--check-styles:` line of `USAGE` equals the §5 text (both expectations in `tests/playtest/cli.test.ts`).
- Verification: unit `tests/playtest/cli.test.ts::rejects every invalid argument with its fixed message`

### SPEC-13: three seeds and the slow group
- Verifies: AC#7, DoD#5
- Behaviour: `npm run playtest -- --hands 100000 --lineup mixed --size 6 --check-styles` exits 0 for seeds 42, 7 and
  1234. The slow tests `tests/playtest/check-styles.acceptance.test.ts`, `tests/playtest/maniac-bluff-profile.acceptance.test.ts`,
  `tests/playtest/tag-bluff-profile.acceptance.test.ts`, `tests/bots/style-bands.acceptance.test.ts` and the new
  profile test pass. Figures are recorded in the story document.
- Verification: command `for s in 42 7 1234; do npm run -s playtest -- --hands 100000 --seed $s --lineup mixed --size 6 --check-styles || exit 1; done && TLH_SLOW_TESTS=1 npx vitest run tests/playtest/check-styles.acceptance.test.ts tests/playtest/maniac-bluff-profile.acceptance.test.ts tests/playtest/tag-bluff-profile.acceptance.test.ts tests/bots/style-bands.acceptance.test.ts tests/playtest/rock-bluff-profile.acceptance.test.ts`

### SPEC-14: gates, coverage, CI
- Verifies: DoD#2, DoD#3, DoD#8
- Behaviour: `npm run lint`, `npm run typecheck` and `npm test` (golden-spot suite, coverage thresholds in
  `vite.config.ts`) exit 0, and `npm run e2e` passes with the §5 re-pins. The branch CI is green.
- Verification: command `npm run lint && npm run typecheck && npm test && npm run e2e && gh run list --branch doit/TASK-16.9 --limit 1`

### SPEC-15: docs, story document, no UI/storage/network change
- Verifies: DoD#6, DoD#7, DoD#9
- Behaviour: `docs/stats/style-stats.md` says check runs print the Rock's `Bluff limits:` line and fail on any Rock
  continuation-bet bluff, river bluff or semi-bluff raise. The "Bands for the Rock … come with TASK-16.9" wording
  is updated. The story document records the SPEC-13 figures. No file under `src/ui`, `src/storage` or `src/table`
  changes. No review text is added, so DoD#6 does not apply. There is no network request and no stored-format change:
  rock.json is source data, not stored data.
- Verification: command `git diff --stat main...HEAD -- src/ui src/storage src/table` prints nothing; manual `backlog doc list --plain` shows the TASK-16.9 document

## 7. Edge cases
- 2 vs 3 live opponents: SPEC-03. An all-in opponent counts as live (unchanged).
- The Rock checked earlier on the street and then faces a bet: there is no check-raise bluff (unchanged
  `checkedThisStreet`), and the Rock never raises anyway (SPEC-02).
- A value check that came from the 85% bar on an advised bet with a Draw: it may become a semi-bluff (A-1).
- Without a generator (`decideRock(view)`, worker fallback): value only, no bluff (D-2).
- Probability-0 rules with factors: 0 × factors = 0 (SPEC-04).
- Runs that are not check runs, or check runs with no Rock: no limit line (SPEC-09).
- Concurrency, permissions, invalid input: N/A. This is pure in-process bot/report code with no new input.

## 8. Security considerations
- No new trust boundary, input, dependency, network or storage. Style data is source-controlled JSON validated by
  `parseStyle`.
- Randomness: the bluff roll comes from the seeded per-decision bot generator (REQ-110.8). Replays reproduce it
  (SPEC-06; the TASK-16.11 replay test stays green).

## 9. Non-functional
- Decision time: a Rock postflop decision adds at most one draw and, on the flop and river, the probability-0 rule
  checks (they return before `foldChance`). The measured 100,000-hand run took ≈ 187 s, unchanged. TASK-16.13 owns
  the budgets.
- 100,000-hand runs only in `test:slow`. In-process playtest tests use 240 s fast / 600 s slow timeouts. Coverage
  thresholds hold.

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run -s playtest -- --hands 100000 --seed 42 --lineup mixed --size 6 --check-styles`
- New tests: `tests/bots/rock-bluff.acceptance.test.ts` → SPEC-01..06. `tests/playtest/rock-bluff-profile.acceptance.test.ts`
  → SPEC-07..10 (locked after the first green build). `tests/playtest/bluff-check.test.ts` → SPEC-11.
  `tests/playtest/cli.test.ts` → SPEC-12. Re-pins: §5 table (verified at spec time).
- Judge end-to-end (taken from the SPEC items; one at a time, foreground):
  1. SPEC-07 / SPEC-13: the run command for seeds 42, 7 and 1234 → each exits 0 with `Style check: passed`, no
     `Outside band:` line, `Bluffs: Rock, continuation-bet bluffs 0, semi-bluffs <n > 0>, river bluffs 0, …` and
     `Bluff limits: Rock, continuation-bet bluffs 0, river bluffs 0, semi-bluff raises 0 (each must be 0)` directly
     after `Style: Rock, …`.
  2. SPEC-09: `npm run -s playtest -- --hands 300 --seed 42 --lineup mixed --size 6` (no check) → no `Bluff limits:` line.
  3. SPEC-08: `npx vitest run tests/playtest/rock-bluff-profile.acceptance.test.ts tests/bots/rock-bluff.acceptance.test.ts`.

## 11. Open questions
None. Q-1, Q-2 and Q-3 were answered in `doit/TASK-16.9/qa.md` (all auto-accepted, recommended options).

## 12. Clarifications log
See `doit/TASK-16.9/qa.md`. Q-1 → D-3 (option (a): thresholdPct 85, semi 0.5, scare 1.2, last 1.5; §3 row 3). Q-2 → D-4 (`Bluff limits:` line after the `Style:` lines on check runs; `Outside band: Rock <count label> <n> (must be 0)`, exit 1). Q-3 → D-5 (§5 re-pins; files unlocked under TASK-16.1, 16.3, 16.4, 16.5, 6.16, 6.17, 4.2, 4.8).
