# Spec: TASK-16.8 — The Maniac bluffs with up to 3 opponents instead of betting any hand

Status: READY (approved 2026-12-15)
Task: TASK-16.8 · Parent/epic: TASK-16 · Requirements: REQ-110 (.3, .4 v1.4, .6, .7), REQ-111 (.3, .4, .6, .8) · Dream: bot-bluffing

## 1. Summary
The Maniac drops its postflop "check, bet instead" deviation (0.6, any hand). In its place it bluffs through the
three REQ-110 bluff rules, with up to 3 live opponents (TAG keeps 2). Under REQ-110.4 v1.4 (Q-1, user decision Q-25)
its river bluffs and continuation bets have no fold-chance condition. Its probabilities and factors are authored in
`maniac.json` (§3 row 6: river 0.8, c-bet 1, semi 1, scare 1.3, last 1.2). TASK-16.7 already built the band mechanism (optional bluff bands on `StyleBands`,
`judgeBluffBands`, `formatBluffReport(…, judged)`, `formatStyleReport(…, extraOutside)`). This story gives the
Maniac its REQ-111.3 bands and makes `--check-styles` judge them on Mixed 6-max cash runs.

## 2. Scope
- In scope:
  - `src/bots/bluff.ts`: per-style opponent limit `maxBluffOpponents(style)` (Maniac 3, others
    `MAX_BLUFF_OPPONENTS` = 2) in all three rules (D-1), and `needsFoldChance(style, rule)`, false for the Maniac's
    river bluff and continuation bet (D-5).
  - `src/bots/maniac.ts`: `decideManiacTraced` (value move from advice + deviations as today, then `bluffTrace`
    postflop when `random` is given). `decideManiac` returns its `.action` (D-2).
  - `src/bots/decide.ts`: the Maniac seat goes through `decideManiacTraced`, so bet records carry its bluff reasons.
  - `src/bots/styles/maniac.json`: remove the postflop check→bet deviation. Add `bluffs` (river-bluff 0.8,
    continuation-bet 1, semi-bluff 1) and `bluffFactors` (scare-card 1.3, acting-last 1.2), each justification at
    least 10 words. Rewrite the description sentence "bets most of the time when everyone checks to it" (A-2).
  - `src/playtest/style-check.ts`: `STYLE_BANDS.Maniac` gets `riverBluffShare: [25, 50]`, `headsUpCbetRate: [80, 95]`.
  - `src/playtest/cli.ts`: the `judged` map (`:516-520`) also judges the Maniac on a Mixed 6-max cash
    `--check-styles` run; the `--check-styles` help line gains the Maniac clause (D-4).
  - Tests (§10) and re-pins of locked tests (§5 "Locked tests needing re-pin", Q-2).
  - `docs/stats/style-stats.md`: the bluff-bands paragraph (`:110-116`) adds the Maniac.
  - Run the Mixed 6-max `--check-styles` 100,000-hand playtest (seeds 42, 7, 1234) and record the figures (DoD#5).
- Not doing:
  - Anything TASK-16.7 already did: `judgeBluffBands`, `formatBluffReport` band text, `extraOutside`, the
    `Band`-optional fields, TAG's bands, `n/a`-is-outside, edge rounding. No new code in `bluff-check.ts` or in
    `formatStyleReport`.
  - Rock (TASK-16.9), Calling station (TASK-16.14), the REQ-112 pass bar (TASK-16.12). The `(reported, no pass bar)`
    tail stays on every line.
  - Changing the Maniac's other five deviations, any other style file, TAG / Rock / Calling station code, advice,
    engine, UI, storage, CI workflows or tooling.
  - Judging the Maniac's bands outside `--lineup mixed --size 6 --game cash --check-styles` (Tough / Soft, per-seat
    lists, other sizes, Sit & Go, replay, `playtest:million`).
  - Loosening any assertion or band. REQ-027 bands stay as they are.
- Scope budget: files=20, lines=600   (bluff.ts ≈ 25; maniac.ts ≈ 20; decide.ts ≈ 6; maniac.json ≈ 40;
  style-check.ts ≈ 8; cli.ts ≈ 10; new acceptance tests ≈ 300; cli.test.ts ≈ 4; package.json 1; style-stats.md ≈ 6;
  re-pins of 10 locked files + 3 unit files ≈ 200)

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | The Maniac's bluff bands are judged only on `--check-styles` runs with `--lineup mixed` (the preset; a per-seat list is not "mixed"), `--size 6` and `--game cash`. A band table whose Maniac entry has no bluff bands (as tests inject, e.g. the `wide` table at `tests/playtest/bluff-report.acceptance.test.ts:291-293`) judges nothing. | yes | REQ-111.3 defines the bands on "the 100,000-hand Mixed 6-max playtest". Mirrors TASK-16.7 A-1 (`src/playtest/cli.ts:516`). | Judge wherever a Maniac sits (Tough, other sizes) |
| A-2 | Description: "…raises where the advice only calls, and bets most of the time when everyone checks to it." becomes "…raises where the advice only calls, and bluffs often with weak hands and draws when one, two or three opponents are left." The rest is unchanged. The description is not shown in the app (no `src/ui`/`src/table` reference). | yes | Task note. | Leave as is |
| A-3 | The bluff layer runs on the Maniac's value move after its deviations (a fold→call or call→raise deviation result is the "value decision" of REQ-110.5). The bluff draw is a second draw from the same generator, after any deviation draw. Preflop never bluffs. | yes | REQ-110 says a bluff replaces the bot's value decision. A second draw keeps every first-draw pin in `tests/bots/maniac.acceptance.test.ts`. TAG does the same (`src/bots/tag.ts:87-89`). | Apply bluffs to the raw advice before the deviations |
| A-4 | Under the v1.4 exemption the Maniac's river bluff and c-bet traces still carry `foldChance` (computed, not checked) and `breakEvenFoldRate`, so `BluffTrace`, bet records and the "mean break-even fold rate" report are unchanged in shape. | yes | `BluffTrace` requires `foldChance` for pure bluffs (`src/bots/bluff.ts:16-22`); TASK-16.10's audit can read it. | Make `foldChance` optional |
| A-5 | The 100,000-hand AC#4/AC#6 test runs in-process through `main` (seed 42) and is added to `test:slow`. A fast test checks that it is listed and gated (pattern `tests/playtest/tag-bluff-profile.acceptance.test.ts:233-241`). | yes | DoD#4 / REQ-117.4. | CLI only |

## 3. Current system
- Bluff rules: `src/bots/bluff.ts`. `MAX_BLUFF_OPPONENTS = 2` (`:33`) is checked in each rule (`:145, :188, :240`).
  The river bluff and c-bet also need `foldChance ≥ breakEvenFoldRate` (`:150-152, :190-192`).
  `bluffProbability` applies the factors (`:117-128`). `bluffTrace` dispatches by street (`:257-267`).
- TAG wiring to copy: `decideTagTraced` calls `bluffTrace` when `random` is given and `advice.basis === 'equity'`
  (`src/bots/tag.ts:87-89`; basis is `'equity'` exactly postflop, `src/advice/recommend.ts:33`). The Maniac has no
  bluff layer: `decideManiac` (`src/bots/maniac.ts:25-42`) applies one deviation draw. `decideStyleTraced` gives
  non-TAG styles `bluff: null` (`src/bots/decide.ts:16-29`).
- Style file parsing: `bluffs` / `bluffFactors` blocks need a probability in [0, 1] or a multiplier ≥ 1 and a
  justification of at least 10 words (`src/bots/style.ts:303-356`); `tag.json:33-60` is the shape to copy.
  `maniac.json` has six deviations, the fourth being postflop check→bet 0.6.
- Band mechanism (TASK-16.7, merged): `StyleBands.riverBluffShare?` / `headsUpCbetRate?`
  (`src/playtest/style-check.ts:22-31`), `STYLE_BANDS.Maniac` has none yet (`:43`). `judgeBluffBands` and
  `formatBluffReport(tallies, judged)` (`src/playtest/bluff-check.ts:160-218`). `formatStyleReport(…, extraOutside)`
  (`src/playtest/style-check.ts:178-243`). In `main`, `judged` is TAG-only on all-TAG 6-max cash checks
  (`src/playtest/cli.ts:516-520`); `lineUpName` is `'mixed'` exactly for `--lineup mixed` (`:447-450`). Help line `:72`.
- Tests that judge Mixed 6-max with default bands and need exit 0 (so the Maniac's bands must also pass):
  `tests/playtest/check-styles-not-judged.acceptance.test.ts:8-30` (1,000 hands, seed 42, fast, locked TASK-6.31) and
  `tests/playtest/check-styles.acceptance.test.ts:380-429` (100,000 hands, seeds 42/7/1234, slow, 1,200 s timeout).
  The first is re-pinned to stop judging the Maniac's bluff bands (§5), the second must pass unedited.
- **Spec-time measurements.** Original prototype (draft, `bf395feb`) rows 0-3 and row 5 (seed 42); rows 5-6 re-measured on this branch
  (`9b2d747d`, TASK-16.7 merged) with the §5 code in a scratch worktree, one run at a time (≈ 187 s each). Bands:
  Maniac river share 25–50, HU c-bet 80–95, AGG 65–85; TAG AGG 45–66; Rock AGG 35–55; Calling station AGG 10–25.

  | # | maniac.json river / c-bet / semi / scare / last | Fold-chance rule for the Maniac | Maniac river share | Maniac HU c-bet | Maniac V/P/AGG | TAG AGG | Rock AGG | CS AGG | Verdict |
  |---|---|---|---|---|---|---|---|---|---|
  | 0 | main before (check→bet 0.6, no bluffs) | — | n/a | — | 55.6 / 53.0 / 81.2 | 63.2 | 49.1 | 16.6 | passes REQ-027 |
  | 1 | deviation removed, all 0 | REQ-110.4 v1.3 | 0.0 | 23.6 | 55.6 / 53.0 / 61.5 | 75.5 | 61.6 | 23.6 | fails |
  | 3 | 1 / 1 / 1 / 1 / 1 | REQ-110.4 v1.3 | 23.0 | 80.9 | 55.6 / 53.0 / 75.1 | 66.4 | 55.2 | 19.4 | fails (→ Q-1) |
  | 5 | **0.6 / 1 / 1 / 1.3 / 1.2** | **v1.4: river bluff and c-bet exempt** | **41.4** (6515/15748) | **82.0** (19540/23840) | 55.6 / 53.0 / 77.0 | 65.4 | 54.4 | 18.6 | **passes seed 42 (re-measured, identical)** |
  | 5 | same, seed 7 | v1.4 | 41.6 (6627/15939) | 81.6 | 55.6 / 53.0 / 76.8 | 65.3 | 53.6 | 18.4 | passes |
  | 5 | same, seed 1234 | v1.4 | 41.9 (6550/15644) | 82.0 | 55.3 / 52.7 / 76.5 | 65.8 | **55.4** | 18.3 | **fails** (Rock AGG) |
  | 6 | **0.8 / 1 / 1 / 1.3 / 1.2** (chosen) | v1.4 | 47.4 / 47.0 / 47.5 (seeds 42 / 7 / 1234) | 82.0 / 81.6 / 82.0 | 77.6 / 77.4 / 77.2 AGG | 65.1 / 65.1 / 65.5 | 54.2 / 53.0 / 54.9 | 18.4 / 18.2 / 18.1 | **passes all three seeds**, exit 0 |
  | 6 | same, 1,000 hands seed 42, default bands | v1.4 | **54.4** (99/182) | 82.9 | 55.8 / 53.8 / 75.7 | 62.7 | 51.4 | 16.7 | Maniac river share outside 25–50 by sample noise → the locked 1,000-hand test needs a re-pin (§5) |
  | — | river 0.65 / 0.7 / 0.75, 1,000 hands seed 42 | v1.4 | 50.0 / 51.4 / 52.8 | | | | | | 0.6–0.65 needed for the 1,000-hand test, ≥ ~0.75 for seed 1234's Rock band: no single value serves both |

  Row 6, seed 42: Maniac c-bet / semi / river bluffs 16,423 / 5,055 / 8,296 (seed 7: 16,257 / 5,311 / 8,271; seed 1234:
  16,331 / 5,057 / 8,241); invariant violations 0 on every run; VPIP / PFR of every style inside band. Margins are thin
  (seed 1234 Rock AGG 54.9 vs 55, HU c-bet 81.6 vs 80, river share 47.5 vs 50, TAG 65.5 vs 66). Seeded runs are
  deterministic, so these figures reproduce exactly; the builder re-runs them first and records them.
- Existing code to reuse:
  - `src/bots/bluff.ts` → `bluffTrace` and the three rule traces, unchanged apart from the limit and the fold-chance switch.
  - `src/bots/tag.ts:87-89` → the `bluffTrace` call pattern.
  - `src/playtest/bluff-check.ts` → `judgeBluffBands`, `formatBluffReport`, `EMPTY_BLUFF_TALLY`, `JudgedBluffBands` (no change).
  - `src/playtest/style-check.ts` → `formatStyleReport(…, extraOutside)` (no change).
  - `tests/playtest/tag-bluff-profile.acceptance.test.ts:24-64` → `capture`, `bandsWith`, `bluffLines`,
    `outsideLines`, `tenth` patterns for the new profile test (copied, not imported: test files don't export).
  - `tests/bots/river-bluff.acceptance.test.ts` → `headsUp`, `withRanges`, `rangeOf`, `SB_RANGE`, `BELOW` patterns for SPEC-02.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | The opponent limit is per style in code: `maxBluffOpponents(style)` returns `MANIAC_MAX_BLUFF_OPPONENTS = 3` when `style.style === 'Maniac'`, else `MAX_BLUFF_OPPONENTS = 2` (kept, still exported). | A `maxBluffOpponents` field in the style JSON | REQ-110.3 fixes the limit as a rule, not a tunable. No style-file format change. The locked `expect(MAX_BLUFF_OPPONENTS).toBe(2)` (`tests/bots/river-bluff.acceptance.test.ts:229`) still holds. | no | n/a |
| D-2 | `decideManiacTraced(view, options): StyleDecision`. The value is advice plus deviation exactly as today. With `random` and postflop (`advice.basis === 'equity'`), the value goes through `bluffTrace(view, value, options.style ?? MANIAC_STYLE, random)`. | Bluff before the deviations | A-3 | no | n/a |
| D-3 | Judging extends `main`'s `judged` map in `src/playtest/cli.ts`: TAG on all-TAG 6-max cash checks (unchanged), Maniac (`bands.Maniac`) on `lineUpName === 'mixed'` 6-max cash checks. | A new `judgedBluffBands` helper | TASK-16.7 kept the rule inline; two cases do not need a helper. | no | n/a |
| D-4 | CLI wording reuses TASK-16.7 Q-2's approved format: `… river bluff share 41.4% (6515/15748) (band 25.0-50.0%)`, `Outside band: Maniac river bluff share 24.9% (band 25.0-50.0%)`, `Outside band: Maniac heads-up c-bet rate 95.1% (band 80.0-95.0%)`. Help line in §5. | Separate bluff verdict | Already produced by `judgeBluffBands` / `formatBluffReport`. | yes | user (TASK-16.7 Q-2) |
| D-5 | `needsFoldChance(style, rule)` is false for the Maniac (both rules), true otherwise; the river-bluff and c-bet traces skip the fold-chance test when false. `maniac.json`: river-bluff **0.8**, continuation-bet 1, semi-bluff 1, scare-card 1.3, acting-last 1.2 (§3 row 6). | Row 5 (river 0.6) | REQ-110.4 v1.4. Row 5 fails seed 1234 (Rock AGG 55.4) on this branch; row 6 is the nearest passing setting (only the river probability moves; c-bet and semi are already 1), as the coordinator's instruction allows. | yes | user (Q-1, dream Q-25) |
| D-6 | Locked-test re-pins as listed in §5, each prototyped and green on this branch. Each edit is commented `// TASK-16.8:`, keeps its check count and exact values, and is never loosened. | Change fixtures | The AC makes the Maniac bluff, which these tests pinned as absent. | yes | Q-2 (auto-accepted; the files beyond Q-2's list fall under its "builder adds any further failing locked file" clause) |

## 5. Design

### Files to create / modify
- `src/bots/bluff.ts` — `MANIAC_MAX_BLUFF_OPPONENTS`, `maxBluffOpponents`, `needsFoldChance`.
- `src/bots/maniac.ts` — `decideManiacTraced`.
- `src/bots/decide.ts` — Maniac through `decideManiacTraced`.
- `src/bots/styles/maniac.json` — deviation removed, bluffs, factors, description (A-2).
- `src/playtest/style-check.ts` — `STYLE_BANDS.Maniac` bluff bands.
- `src/playtest/cli.ts` — `judged` map and help line.
- `tests/bots/maniac-bluff.acceptance.test.ts` — new: SPEC-01..SPEC-03.
- `tests/playtest/maniac-bluff-profile.acceptance.test.ts` — new: SPEC-04..SPEC-08, SPEC-10.
- `tests/playtest/cli.test.ts` — help-line re-pin at `:116` and `:635` (unit, not locked).
- `tests/bots/style.test.ts` — `findDeviation` and bluffs-size re-pins (unit, not locked).
- `tests/bots/maniac.test.ts` — two unit tests restated for the bluff layer (unit, not locked).
- `package.json` — `test:slow` lists the new profile test.
- `docs/stats/style-stats.md` — bluff bands paragraph.
- Re-pins (locked): `tests/bots/maniac.acceptance.test.ts`, `tests/bots/river-bluff.acceptance.test.ts`,
  `tests/bots/continuation-bet.acceptance.test.ts`, `tests/bots/semi-bluff.acceptance.test.ts`,
  `tests/bots/bluff-factors.acceptance.test.ts`, `tests/bots/calling-station-postflop.acceptance.test.ts`,
  `tests/playtest/tag-bluff-profile.acceptance.test.ts`, `tests/playtest/check-styles-not-judged.acceptance.test.ts`.

### Components, interfaces and data
```ts
// src/bots/bluff.ts
export const MAX_BLUFF_OPPONENTS = 2;            // unchanged
export const MANIAC_MAX_BLUFF_OPPONENTS = 3;
export function maxBluffOpponents(style: BotStyleData): number;   // 3 for style.style === 'Maniac', else 2
export function needsFoldChance(style: BotStyleData, rule: 'river-bluff' | 'continuation-bet'): boolean; // false for 'Maniac'
// riverBluffTrace / continuationBetTrace: `if (needsFoldChance(style, rule) && chance + TIE_EPSILON < breakEven) return unchanged;`
// all three traces: `if (live > maxBluffOpponents(style)) return unchanged;`

// src/bots/maniac.ts
export function decideManiacTraced(view: PlayerView, options?: ManiacOptions): StyleDecision;
export function decideManiac(view, options) { return decideManiacTraced(view, options).action; }

// src/bots/decide.ts
if (style === 'Maniac') return decideManiacTraced(view, { random });

// src/playtest/style-check.ts
STYLE_BANDS.Maniac = { vpip: [50, 75], pfr: [35, 60], aggression: [65, 85], riverBluffShare: [25, 50], headsUpCbetRate: [80, 95] }

// src/playtest/cli.ts (replaces :516-520)
const judgedRun = checking && size === 6 && game === 'cash';
const judged: JudgedBluffBands =
  judgedRun && lineUpName === undefined ? new Map([['TAG', bands.TAG]])
  : judgedRun && lineUpName === 'mixed' ? new Map([['Maniac', bands.Maniac]])
  : new Map();
```

### Rules and algorithms
- The Maniac's decision: `value = advice.move`, or the deviation's action when one exists and its draw passes (today's
  code). Preflop, or without `random`: `{action: value, value, bluff: null}`. Postflop: `bluffTrace(view, value, style, random)`.
- Live opponents = non-folded seats other than the bot. A rule fires only if `live ≤ maxBluffOpponents(style)`.
  Example: 3 live opponents → the Maniac may bluff, TAG may not. 4 → neither.
- Fold chance: TAG's river bluff and c-bet still need `foldChance ≥ breakEvenFoldRate`. The Maniac's do not. Example:
  heads-up river, Maniac checks with Air, opponent range all Pair (fold share 0), draw below 0.8 × factors → it bets;
  TAG in the same spot checks.
- Band judging (unchanged TASK-16.7 code): `v = roundStat(figure)`, outside iff `v === null || v < lo || v > hi`.
  riverBluffs 249 / riverBets 1000 → `Outside band: Maniac river bluff share 24.9% (band 25.0-50.0%)`; headsUpBets 951 /
  headsUpFlops 1000 → `Outside band: Maniac heads-up c-bet rate 95.1% (band 80.0-95.0%)`. 250, 500 / 1000 and 800,
  950 / 1000 are inside.

### Error handling and configuration
- No new errors. `parseStyle` already rejects a bad bluff probability, a factor below 1 or a short justification.
- Help line (`src/playtest/cli.ts:72`), new text:
  `--check-styles: exit 1 unless every seated bot style's VPIP, PFR and aggression is inside its target band, every mixed spot that came up at least 10 times used both actions (rarer spots are listed as not judged), and TAG's river bluff share and heads-up c-bet rate on an all-TAG 6-max cash run, and the Maniac's on a Mixed 6-max cash run, are inside their REQ-111 bands; the bands are judged over 100,000 hands (REQ-027, REQ-111), so shorter runs can fail from sample noise`

### Locked tests needing re-pin (each edit commented `// TASK-16.8:`; owner in brackets)
| Locked test | Owner | Why it changes | Re-pin (same check count, exact values) |
|---|---|---|---|
| `tests/bots/maniac.acceptance.test.ts` deviation list (`:155-167`) | TASK-6.4/6.25 | AC#1 removes check→bet | Expect the five remaining entries |
| same file, Example A (`:230-243`) | TASK-6.4/6.25 | Point 7 (flop 6d 9c, Air, no preflop raiser) is no bluff spot, so the Maniac now checks | Point 14: code `0000000000001901000000000000000f`, flop, `['8s', 'As']`, currentBet 0, betCount 0, decision index 1, seed 2098061339, first `nextUint32` 2636943727, Maniac `{seat: 1, type: 'bet', amount: 4}` (c-bet bluff), TAG check. Example D (point 44, check) and E unchanged. "Bets at more points than TAG" still holds. |
| `tests/bots/river-bluff.acceptance.test.ts` AC#6 (`:374-396`) | TASK-16.1 | The Maniac has the rule and bluffs without a likely fold | Size-0 loop over Rock and Calling station + `expect(MANIAC_STYLE.bluffs.size).toBe(3)`; Maniac under the all-Pair range `toEqual(tagBluff)` (bet 8); bluffable = unbluffable loop over Rock and Calling station |
| `tests/bots/continuation-bet.acceptance.test.ts:336-338`, `semi-bluff.acceptance.test.ts:283-285` | TASK-16.3/16.4 | "Maniac has no rule" | Loop over Rock and Calling station; `expect(MANIAC_STYLE.bluffs.has(rule)).toBe(true)` |
| `tests/bots/bluff-factors.acceptance.test.ts:414-416` | TASK-16.5 | "Maniac has no factor" | Loop over Rock and Calling station; `expect(MANIAC_STYLE.bluffFactors.size).toBe(2)` |
| `tests/bots/calling-station-postflop.acceptance.test.ts:183-193` | TASK-6.17 | Pins the Maniac's postflop check→bet 0.6 and its justification wording | Two remaining postflop entries; the two justification checks become `findDeviation(MANIAC_STYLE, 'postflop', 'check')` `toBeUndefined()` and `MANIAC_STYLE.bluffs.get('river-bluff')?.probability` `toBe(0.8)` (import `findDeviation`). Test title kept for gate identity; the comment explains. |
| `tests/playtest/tag-bluff-profile.acceptance.test.ts:32-43` (`bandsWith`) | TASK-16.7 | Run (c) is Mixed 6-max `--check-styles`, so the Maniac line would carry `(band ` from `STYLE_BANDS.Maniac` | Non-TAG entries become `{ vpip: WIDE, pfr: WIDE, aggression: WIDE }` (bluff bands cleared), as its doc comment intends. No assertion changes. |
| `tests/playtest/check-styles-not-judged.acceptance.test.ts:11-14` | TASK-6.31 | 1,000 hands with default bands now judge the Maniac's river share, 54.4% by sample noise at river 0.8 (§3); the test is about rare mixed spots | Pass `{}` seams and `{ ...STYLE_BANDS, Maniac: { vpip: [50, 75], pfr: [35, 60], aggression: [65, 85] } }` to `main` (REQ-027 bands unchanged, the Maniac's 100,000-hand bluff bands not judged). No assertion changes. |
| (unit) `tests/bots/style.test.ts:310-314, :519-521` | — | check→bet gone; Maniac has bluffs | `toBeUndefined()`; loop over Rock and Calling station + Maniac size 3 |
| (unit) `tests/playtest/cli.test.ts:756-759` | — | Seed 42 Mixed: the first replacement now takes effect at hand 41 | `['40', 0], ['41', 1]`; help-line strings at `:116` and `:635` per §5 |
| (unit) `tests/bots/maniac.test.ts:46-138` | — | "draws once only" and "checked to … bets" pin the old check→bet | Draw count: postflop check examples draw 0 deviation times; assert each example's exact `calls` (0 or 1, the bluff draw where a rule applies), the rest unchanged. "Checked to": with `stub(0)`, every checked-to postflop view with a legal bet gives the bet iff `decideManiacTraced(…).bluff !== null`, and at least one view per street bets with a bluff reason. |
All locked rows above were applied in a scratch worktree of `9b2d747d` with the §5 code and river 0.8; the ten affected files
(79 tests) passed. `bet-record`, `sit-and-go-levels` and `lone-fold-stats` (in the earlier draft) no longer fail and are
not edited.
The builder confirms the exact list with one full `npm test` run after the code change, before writing new tests.
A locked file that fails and is not in this table is reported, not edited.

## 6. Behaviour specification

### SPEC-01: maniac.json keeps five deviations and drops check→bet
- Verifies: AC#1, DoD#1
- Behaviour: Given `MANIAC_STYLE`, When parsed, Then `deviations` equals exactly (street/advice/instead/probability)
  preflop fold→raise 0.45, preflop call→raise 0.6, preflop check→raise 0.6, postflop call→raise 0.2, postflop
  fold→call 0.8. Their justifications are byte-equal to the ones in `main`'s `maniac.json` (literal strings in the
  test), and `findDeviation(MANIAC_STYLE, 'postflop', 'check')` is undefined.
- Verification: acceptance `tests/bots/maniac-bluff.acceptance.test.ts::AC#1 maniac.json has no postflop check-to-bet deviation and keeps its other five`

### SPEC-02: three live opponents allow a Maniac river bluff, four do not
- Verifies: AC#2, DoD#1
- Behaviour: Given a river view where the Maniac's value move is a check with Air, a legal bet of 8, 3 live opponents
  whose injected ranges give a fold chance ≥ the break-even fold rate, and a generator whose draw is below the
  river-bluff probability. When `decideStyleTraced(view, 'Maniac', random)` runs, Then the action is the bet and
  `bluff.reason` is `river bluff`. The same spot with a 4th live opponent gives the check and `bluff: null`. TAG with
  3 opponents gives the check. `maxBluffOpponents(MANIAC_STYLE)` is 3, `maxBluffOpponents(TAG_STYLE)` is 2.
  The same holds for a semi-bluff spot (flop, Draw, checked to): 3 opponents → the bet with reason `semi-bluff`, 4 → value.
- Verification: acceptance `tests/bots/maniac-bluff.acceptance.test.ts::AC#2 the Maniac bluffs with 3 live opponents and not with 4`

### SPEC-03: maniac.json holds the three bluff probabilities and both factors with justifications
- Verifies: AC#3, DoD#1
- Behaviour: Given `MANIAC_STYLE`, Then `bluffs` holds river-bluff 0.8, continuation-bet 1 and semi-bluff 1, and
  `bluffFactors` scare-card 1.3 and acting-last 1.2, each with a justification of ≥ 10 words. A copy of
  `maniac.json` with the semi-bluff justification deleted is rejected with
  `maniac.json: style Maniac bluff rule semi-bluff has no justification (at least 10 words)`.
- Verification: acceptance `tests/bots/maniac-bluff.acceptance.test.ts::AC#3 maniac.json authors every bluff probability and factor with a justification`

### SPEC-04: the Maniac's pure bluffs skip the fold-chance condition, TAG's do not (REQ-110.4 v1.4)
- Verifies: AC#2, DoD#1
- Behaviour: Given a heads-up river spot, value move check, Air, legal bet 8, the opponent's range all Pair (fold
  share 0, so fold chance 0 < break-even), and a draw below the probability. Then the Maniac bets with reason
  `river bluff` and a trace `foldChance` 0; TAG checks. Given a heads-up flop c-bet spot (bot made the last preflop
  raise, Air, nothing bet) with the same all-Pair range, Then the Maniac bets with reason `continuation-bet bluff`;
  TAG checks. `needsFoldChance(MANIAC_STYLE, r)` is false and `needsFoldChance(TAG_STYLE, r)` true for both rules.
  Semi-bluffs still have no condition for either style.
- Verification: acceptance `tests/bots/maniac-bluff.acceptance.test.ts::REQ-110.4 the Maniac river-bluffs and c-bets without a likely fold, TAG does not`

### SPEC-05: the 100,000-hand Mixed run meets the Maniac's bluff profile and every REQ-027 band
- Verifies: AC#4, AC#6, DoD#1, DoD#4, DoD#5
- Behaviour: Given `TLH_SLOW_TESTS=1`, When `main(['--hands','100000','--seed','42','--lineup','mixed','--size','6','--check-styles'])`
  finishes, Then the exit code is 0, `Style check: passed` and `Invariant violations: 0` are printed, there is no
  `Outside band:` line, the `Bluffs: Maniac, ` line has continuation-bet bluff, semi-bluff and river bluff counts each
  > 0, `river bluff share (\d+\.\d)% \(\d+/\d+\) \(band 25\.0-50\.0%\)` with the value in [25.0, 50.0], and `heads-up
  c-bet rate (\d+\.\d)% \(\d+/\d+\) \(band 80\.0-95\.0%\)` with the value in [80.0, 95.0]. Every `Style:` line
  (TAG, Calling station, Maniac, Rock) has VPIP, PFR and aggression inside the band it prints. Timeout 600 s.
- Verification: acceptance `tests/playtest/maniac-bluff-profile.acceptance.test.ts::AC#4 AC#6 Mixed 6-max 100,000 hands meets the Maniac bluff bands and every REQ-027 band`

### SPEC-06: a 24.9% river share or 95.1% heads-up c-bet rate is outside and fails --check-styles
- Verifies: AC#5, DoD#1
- Behaviour: Given Maniac tallies (from `EMPTY_BLUFF_TALLY`, riverBets 1000, headsUpFlops 1000) judged with
  `new Map([['Maniac', STYLE_BANDS.Maniac]])`: riverBluffs 249 / headsUpBets 850 → exactly
  `['Outside band: Maniac river bluff share 24.9% (band 25.0-50.0%)']`; 300 / 951 → exactly
  `['Outside band: Maniac heads-up c-bet rate 95.1% (band 80.0-95.0%)']`; 250 / 950 and 500 / 800 → `[]`.
  Through the CLI (`--hands 1000 --seed 42 --lineup mixed --size 6 --check-styles`, bands where every VPIP/PFR/AGG
  band is `[0, 100]`, TAG has no bluff bands, and the Maniac's bluff bands are as given): with `[0,100]`/`[0,100]` exit
  0, read the printed Maniac figures v and w. With `[v, v]`/`[w, w]` → exit 0, both figures print their band, no
  `Outside band:` line. With river `[v + 0.1, 100]` → exit 1, `Outside band:` lines exactly
  `[Outside band: Maniac river bluff share <v>% (band <v+0.1>-100.0%)]`, and `Style check: failed`. With heads-up
  `[0, w − 0.1]` → exit 1 with exactly its line. The `Bluffs:` lines sit between `Bluff stats:` and `Style stats:`
  and every one ends `(reported, no pass bar)`. Timeout 240 s.
- Verification: acceptance `tests/playtest/maniac-bluff-profile.acceptance.test.ts::AC#5 a Maniac bluff figure outside its band prints an Outside band line and exits 1`

### SPEC-07: Maniac bluff bands are judged only on Mixed 6-max cash --check-styles runs
- Verifies: AC#5
- Behaviour: Given bands where the Maniac's bluff bands are `[100, 100]` and every VPIP/PFR/AGG band is `[0, 100]`
  (TAG bluff bands removed), When these run: (a) `--hands 300 --seed 42 --lineup mixed --size 6` without
  `--check-styles`; (b) `--hands 300 --seed 42 --lineup tough --size 6 --check-styles`; (c) `--hands 300 --seed 42
  --lineup mixed --size 5 --check-styles`; (d) `--hands 50 --seed 42 --lineup mixed --size 6 --game sng
  --check-styles`; (e) `--hands 300 --seed 42 --lineup tag,tag,maniac,rock,calling-station,tag --check-styles`, Then
  no `Bluffs:` line contains `(band ` and no line starts `Outside band: Maniac river bluff share` or
  `Outside band: Maniac heads-up c-bet rate`. (a) exits 0. In (b)-(e) the exit code is 0 exactly when
  `Style check: passed` and `Invariant violations: 0` are printed. Timeout 240 s.
- Verification: acceptance `tests/playtest/maniac-bluff-profile.acceptance.test.ts::Maniac bluff bands are judged only on Mixed 6-max cash check runs`

### SPEC-08: default bands
- Verifies: AC#4, AC#5
- Behaviour: `STYLE_BANDS.Maniac.riverBluffShare` is `[25, 50]` and `headsUpCbetRate` is `[80, 95]`. Its VPIP/PFR/AGG
  bands are unchanged (`[50, 75]`, `[35, 60]`, `[65, 85]`). TAG's bands are unchanged. Calling station and Rock have
  no bluff bands.
- Verification: acceptance `tests/playtest/maniac-bluff-profile.acceptance.test.ts::the Maniac carries the REQ-111.3 bluff bands`

### SPEC-09: a short Mixed check run still lists rare mixed spots and passes on the REQ-027 bands
- Verifies: AC#5, AC#6
- Behaviour: The locked `tests/playtest/check-styles-not-judged.acceptance.test.ts`, re-pinned as in §5 (band table =
  `STYLE_BANDS` with the Maniac's bluff bands removed), passes with every assertion unchanged: 1,000-hand Mixed 6-max
  `--check-styles`, exit 0, the five TAG mixed-spot lines and `Style check: passed`. With default bands the same run
  exits 1 on `Outside band: Maniac river bluff share 54.4% (band 25.0-50.0%)` (sample noise; the help line says short
  runs can fail), which SPEC-06's CLI checks rely on not at all.
- Verification: command `npx vitest run tests/playtest/check-styles-not-judged.acceptance.test.ts`

### SPEC-10: the 100,000-hand test is opt-in
- Verifies: DoD#4
- Behaviour: `package.json` `test:slow` starts `TLH_SLOW_TESTS=1 ` and lists
  `tests/playtest/maniac-bluff-profile.acceptance.test.ts`. `scripts.test` has no `TLH_SLOW_TESTS`. The SPEC-05 test
  is `it.runIf(TLH_SLOW_TESTS === '1')`.
- Verification: acceptance `tests/playtest/maniac-bluff-profile.acceptance.test.ts::the 100,000-hand profile run is opt-in and listed in test:slow`

### SPEC-11: help line
- Verifies: AC#5, DoD#2
- Behaviour: The `--check-styles:` line of `USAGE` equals the §5 text (both expectations in `tests/playtest/cli.test.ts`).
- Verification: unit `tests/playtest/cli.test.ts::rejects every invalid argument with its fixed message`

### SPEC-12: Mixed 6-max on three seeds and the slow group
- Verifies: AC#4, AC#6, DoD#5
- Behaviour: `npm run playtest -- --hands 100000 --lineup mixed --size 6 --check-styles` exits 0 (seed 42). The slow
  tests `tests/playtest/check-styles.acceptance.test.ts` (seeds 42/7/1234), `tests/bots/style-bands.acceptance.test.ts`
  and the new profile test pass unedited. Figures recorded in the build log and story document.
- Verification: command `npm run playtest -- --hands 100000 --lineup mixed --size 6 --check-styles && TLH_SLOW_TESTS=1 npx vitest run tests/playtest/check-styles.acceptance.test.ts tests/bots/style-bands.acceptance.test.ts tests/playtest/maniac-bluff-profile.acceptance.test.ts`

### SPEC-13: gates, coverage, CI
- Verifies: DoD#2, DoD#3, DoD#8
- Behaviour: `npm run lint`, `npm run typecheck`, `npm test` (golden-spot suite and `vite.config.ts` coverage
  thresholds) exit 0 with the §5 re-pins, and the branch's CI is green.
- Verification: command `npm run lint && npm run typecheck && npm test && gh run list --branch doit/TASK-16.8 --limit 1`

### SPEC-14: docs, story document, no UI/storage/network change
- Verifies: DoD#6, DoD#7, DoD#9
- Behaviour: `docs/stats/style-stats.md` says Mixed 6-max cash `--check-styles` runs judge the Maniac's river bluff
  share (25–50%) and heads-up c-bet rate (80–95%), and drops "Bands for the other styles come with TASK-16.8
  (Maniac)". The story document records the SPEC-12 figures. No file under `src/ui`, `src/storage`, `src/table` or
  `e2e` changes, so DoD#6 does not apply (no review text). No network request and no stored format change.
- Verification: command `git diff --stat main...HEAD -- src/ui src/storage src/table e2e` prints nothing; manual `backlog doc list --plain` shows the TASK-16.8 document

## 7. Edge cases
- Exactly 3 vs 4 live opponents: SPEC-02. An all-in opponent counts as live and has fold share 0 (unchanged `foldChance`).
- Fold chance 0 (all-Pair range, all-in opponent): the Maniac still river-bluffs / c-bets (SPEC-04).
- Band edges 25.0/50.0/80.0/95.0 inclusive; 24.9/95.1 outside: SPEC-06. `n/a` is outside (TASK-16.7 unit test).
- Runs that are not judged: SPEC-07. Injected band tables without bluff bands: the locked TASK-16.6 test.
- Short Mixed `--check-styles` runs with default bands: SPEC-09.
- The Maniac without `random` (worker fallback, tests): value move, no bluff (D-2).
- Concurrency, permissions, invalid input: N/A, because this is pure in-process bot and report code with no new input.

## 8. Security considerations
- No new trust boundary, input, dependency, network or storage. Style data is source-controlled JSON validated by `parseStyle`.
- Randomness: bluff draws use the seeded bot generator (REQ-110.8). Replays reproduce them (TASK-16.11 test stays green).

## 9. Non-functional
- Bot decision time: the Maniac now runs `foldChance` on c-bet and river spots (for the trace). TASK-16.13 owns the
  budgets. Measured 100,000-hand Mixed run ≈ 187 s, the same as before.
- 100,000-hand runs only in `test:slow` (DoD#4). In-process playtest tests use a 240 s fast / 600 s slow timeout from
  the start. Coverage: `src/bots/**` and `src/playtest/**` keep their thresholds.

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run -s playtest -- --hands 100000 --seed 42 --lineup mixed --size 6 --check-styles`
- New tests: `tests/bots/maniac-bluff.acceptance.test.ts` → SPEC-01..04; `tests/playtest/maniac-bluff-profile.acceptance.test.ts`
  → SPEC-05..08, SPEC-10 (locked after the first green build); `tests/playtest/cli.test.ts` → SPEC-11. Re-pins: §5 table (verified at spec time).
- Judge end-to-end (one at a time, foreground, nothing else running):
  1. The run command → exit 0; `Bluffs: Maniac` shows both figures with `(band …)` inside; every style line is inside its band.
  2. `npm run -s playtest -- --hands 1000 --seed 42 --lineup mixed --size 6 --check-styles` → exit 0.
  3. `npm run -s playtest -- --hands 1000 --seed 42 --lineup tough --size 6 --check-styles` → no `(band ` in `Bluffs:` lines.
  4. SPEC-12 slow tests.

## 11. Open questions
None. Q-1 answered by the user (option a, REQ-110.4 v1.4, dream Q-25). Q-2 auto-accepted.

## 12. Clarifications log
See `doit/TASK-16.8/qa.md`. Q-1 → D-5 (Maniac river bluffs and c-bets exempt from fold chance; §3 row 6 values: river 0.8, since row 5 fails seed 1234).
Q-2 → D-6 (§5 re-pins; the `tag-bluff-profile` row added under Q-2's "further failing locked file" clause).
TASK-16.7 Q-2 (CLI wording) is reused (D-4).
