# Spec: TASK-16.8 — The Maniac bluffs with up to 3 opponents instead of betting any hand

Status: DRAFT
Task: TASK-16.8 · Parent/epic: TASK-16 · Requirements: REQ-110 (.3, .4, .6, .7), REQ-111 (.3, .4, .6, .8) · Dream: bot-bluffing

## 1. Summary
The Maniac drops its postflop "check, bet instead" deviation (0.6, any hand). In its place it bluffs through the
three REQ-110 bluff rules, with up to 3 live opponents (TAG keeps 2). Its probabilities and factors are authored in
`maniac.json`. `--check-styles` on a Mixed 6-max cash run judges the Maniac's river bluff share (25–50%) and heads-up
c-bet rate (80–95%) and prints `Outside band` lines, using the band mechanism designed for TASK-16.7.
The spec-time prototype (§3) found that **no `maniac.json` setting meets AC#4 and AC#6 under REQ-110.4 as written**.
At every probability at 1, river bluff share is 23.0% and TAG / Rock aggression are 66.4 / 55.2. That is Q-1.

## 2. Scope
- In scope:
  - `src/bots/bluff.ts`: per-style opponent limit `maxBluffOpponents(style)` (Maniac 3, others
    `MAX_BLUFF_OPPONENTS` = 2) used by all three rules (D-1). Under Q-1 (a), also `needsFoldChance(style, rule)`:
    false for the Maniac's river bluff and continuation bet (D-5).
  - `src/bots/maniac.ts`: `decideManiacTraced` (the value move from advice + deviations, then `bluffTrace` postflop
    when `random` is given). `decideManiac` returns its `.action` (D-2).
  - `src/bots/decide.ts`: the Maniac seat goes through `decideManiacTraced`, so bet records carry its bluff reasons.
  - `src/bots/styles/maniac.json`: remove the postflop check→bet deviation. Add `bluffs` (river-bluff,
    continuation-bet, semi-bluff) and `bluffFactors` (scare-card, acting-last) with justifications of at least 10 words
    (values per Q-1, §3). Rewrite the description sentence "bets most of the time when everyone checks to it" (A-2).
  - `src/playtest/style-check.ts`: optional `riverBluffShare` / `headsUpCbetRate` on `StyleBands`.
    `STYLE_BANDS.Maniac` gets `[25, 50]` / `[80, 95]`. `formatStyleReport(..., extraOutside = [])` (TASK-16.7 D-2/D-3).
  - `src/playtest/bluff-check.ts`: `judgeBluffBands`, `judgedBluffBands` (which styles a run judges), and a
    `formatBluffReport(tallies, judged)` that prints the band after a judged figure.
  - `src/playtest/cli.ts`: wire the judged bands in, and update the `--check-styles` help line (TASK-16.7 Q-2 wording, D-4).
  - Tests (§10) and re-pins of locked tests (§5 "Locked tests needing re-pin", Q-2).
  - `docs/stats/style-stats.md`: the bluff-bands paragraph (the Maniac judged on Mixed 6-max cash runs).
  - Run the Mixed 6-max `--check-styles` 100,000-hand playtest (seeds 42, 7, 1234) and record the figures (DoD#5).
- Not doing:
  - TAG's bluff bands or judging all-TAG runs (TASK-16.7). Rock (TASK-16.9), Calling station (TASK-16.14), the
    REQ-112 pass bar (TASK-16.12). The `(reported, no pass bar)` tail stays on every line.
  - Changing the Maniac's other five deviations, any other style file, TAG / Rock / Calling station code, advice,
    engine, UI, storage.
  - Judging bluff bands outside `--lineup mixed --size 6 --game cash --check-styles` (Tough line-up, per-seat
    lists, other sizes, Sit & Go, replay, `playtest:million`).
  - Loosening any assertion or band. REQ-027 bands stay as they are.
- Scope budget: files=22, lines=700   (bluff.ts ≈ 25; maniac.ts ≈ 20; decide.ts ≈ 6; maniac.json ≈ 40;
  style-check.ts ≈ 20; bluff-check.ts ≈ 55; cli.ts ≈ 12; new acceptance test ≈ 260; bluff-check.test.ts ≈ 70;
  cli.test.ts ≈ 4; package.json 1; style-stats.md ≈ 10; re-pins of ≈ 9 locked files ≈ 160)

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | The Maniac's bluff bands are judged only on `--check-styles` runs with `--lineup mixed` (the preset, not a per-seat list), `--size 6` and `--game cash`. A band table whose Maniac entry has no bluff band (as tests inject, e.g. `tests/playtest/bluff-report.acceptance.test.ts:291-293`) judges nothing. | yes | REQ-111.3 defines the bands on "the 100,000-hand Mixed 6-max playtest". It mirrors TASK-16.7 A-1 (all-TAG 6-max cash for TAG). | Judge wherever a Maniac sits (Tough, other sizes) |
| A-2 | Description: "…raises where the advice only calls, and bets most of the time when everyone checks to it." becomes "…raises where the advice only calls, and bluffs often with weak hands and draws when one, two or three opponents are left." The rest is unchanged. The description is not shown in the app (no `src/ui`/`src/table` reference). | yes | Task note. | Leave as is |
| A-3 | The bluff layer runs on the Maniac's value move after its deviations (a fold→call or call→raise deviation result is the "value decision" of REQ-110.5). The bluff draw is a second draw from the same generator, after any deviation draw. | yes | REQ-110 says a bluff replaces the bot's value decision. A second draw keeps every first-draw pin in `tests/bots/maniac.acceptance.test.ts`. TAG does the same (`src/bots/tag.ts:87-89`). | Apply bluffs to the raw advice before the deviations |
| A-4 | Judged figures are compared after `roundStat`, with inclusive edges. `n/a` is outside (TASK-16.7 A-3). 24.9 and 95.1 are outside; 25.0 and 95.0 are inside. | yes | Same as the REQ-027 check (`src/playtest/style-check.ts:193-197`). | Unrounded comparison |
| A-5 | The 100,000-hand AC#4/AC#6 test runs in-process through `main` (seed 42) and is added to `test:slow`. A fast test checks that it is listed and gated (pattern `tests/playtest/tag-strength.acceptance.test.ts:61-73`). | yes | DoD#4 / REQ-117.4. | CLI only |

## 3. Current system
- Bluff rules: `src/bots/bluff.ts`. `MAX_BLUFF_OPPONENTS = 2` (`:33`) is checked in each rule (`:145, :188, :240`).
  The river bluff and c-bet also need `foldChance ≥ breakEvenFoldRate` (`:150-152, :190-192`, REQ-110.4).
  `bluffProbability` applies the factors (`:117-128`). `bluffTrace` dispatches by street (`:257-267`).
- TAG wiring to copy: `decideTagTraced` calls `bluffTrace` when `random` is given and `advice.basis === 'equity'`
  (`src/bots/tag.ts:87-89`). The Maniac has no bluff layer: `decideManiac` (`src/bots/maniac.ts:25-42`) applies one
  deviation draw. `decideStyleTraced` gives non-TAG styles `bluff: null` (`src/bots/decide.ts:22-29`).
- Style file parsing: `bluffs` / `bluffFactors` blocks, each needing a probability in [0, 1] or a multiplier ≥ 1 and a
  justification of at least 10 words (`src/bots/style.ts:303-356`). `maniac.json` has six deviations, the fourth being
  postflop check→bet 0.6.
- Report and check: `formatBluffReport` (`src/playtest/bluff-check.ts:134-155`), `STYLE_BANDS` and
  `formatStyleReport` (`src/playtest/style-check.ts:29-34, 170-225`), and `main(argv, io, seams, bands, advise)`
  (`src/playtest/cli.ts:423-537`), where the exit code is `violations || !stylesPassed || sngProblems`.
  The Mixed 6-max line-up seats one Maniac (`src/bots/lineup.ts:49-53`).
- TASK-16.7's draft (branch `doit/TASK-16.7`) designs the band mechanism this spec reuses: optional bands on
  `StyleBands`, `judgeBluffBands`, `extraOutside` lines that make `Style check: failed`, and the help-line wording
  (its Q-2, now approved with the recommended text).
- Tests that judge Mixed 6-max with default bands and need exit 0 (so the Maniac's bluff bands must also pass):
  `tests/playtest/check-styles-not-judged.acceptance.test.ts:8-18` (1,000 hands, seed 42, fast) and
  `tests/playtest/check-styles.acceptance.test.ts:380-429` (100,000 hands, seeds 42/7/1234, slow).
- **Spec-time prototype** (scratch worktree of `bf395feb`, now removed). Prototype code as §5 (per-style limit 3, Maniac
  bluff layer, deviation removed). Each row is `npm run playtest -- --hands 100000 --seed 42 --lineup mixed --size 6
  --check-styles`, run one at a time (≈ 190 s each). Bands: Maniac river share 25–50, HU c-bet 80–95, AGG 65–85; TAG AGG
  45–66; Rock AGG 35–55; Calling station AGG 10–25.

  | # | maniac.json river / c-bet / semi / scare / last | Fold-chance rule for the Maniac | Maniac river share | Maniac HU c-bet | Maniac c-bet / semi / river bluffs | Maniac V/P/AGG | TAG AGG | Rock AGG | CS AGG | Verdict |
  |---|---|---|---|---|---|---|---|---|---|---|
  | 0 | main today (check→bet 0.6, no bluffs) | — | n/a (0 bluffs) | — | 0 / 0 / 0 | 55.6 / 53.0 / 81.2 | 63.2 | 49.1 | 16.6 | passes REQ-027 (TASK-16.7 §3 row 4) |
  | 1 | deviation removed, all 0 | REQ-110.4 | 0.0 (0/9936) | 23.6 | 0 / 0 / 0 | 55.6 / 53.0 / **61.5** | **75.5** | **61.6** | 23.6 | fails |
  | 2 | 0.6 / 0.9 / 0.6 / 1.3 / 1.2 | REQ-110.4 | **18.4** (2098/11402) | **77.6** | 14,917 / 3,670 / 2,098 | 55.6 / 53.0 / 73.8 | **67.3** | **56.4** | 19.7 | fails |
  | 3 | 1 / 1 / 1 / 1 / 1 (maximum) | REQ-110.4 | **23.0** (2754/11968) | 80.9 | 15,486 / 5,038 / 2,754 | 55.6 / 53.0 / 75.1 | **66.4** | **55.2** | 19.4 | fails |
  | 4 | 1 / 1 / 1 / 1 / 1 | river bluff without fold chance | 49.4 (8989/18200) | 80.9 | 15,482 / 5,042 / 8,989 | 55.6 / 53.0 / 77.6 | 65.5 | 54.2 | 18.6 | passes, thin margins |
  | 5 | 0.6 / 1 / 1 / 1.3 / 1.2 | river bluff and c-bet without fold chance | 41.4 (6515/15748) | 82.0 (19540/23840) | 16,394 / 5,052 / 6,515 | 55.6 / 53.0 / 77.0 | 65.4 | 54.4 | 18.6 | passes (margins: HU c-bet +2.0, TAG −0.6, Rock −0.6) |

  Not measured: seeds 7 and 1234, and the 1,000-hand Mixed check (SPEC-11), for row 5. The builder runs them first; with
  HU c-bet 2.0 above its floor and TAG / Rock 0.6 below their ceilings, other seeds may miss. All rows: TAG VPIP / PFR 18.8 / 14.4. Calling station 59.7 / 7.1 VPIP / PFR. Rock 8.4 / 7.0. Invariant violations 0. TAG's own bluff
  figures stay 11.2–14.3% / 72.6%.
  - Funnel (20,000 hands, row 3 settings): of 1,493 heads-up Maniac river spots with Air or a missed draw that the value
    move checks, 1,015 (68%) fail the fold-chance test; 3-opponent river spots are rare (15). So the river share
    tops out near 23%. The up-to-3 limit barely moves it.
  - Removing the check→bet deviation (row 1) lifts TAG and Rock aggression: they call fewer Maniac bets and bet
    more into its checks. Bluffing with every probability at 1 (row 3) wins most of that back, but not all.
  - So AC#4's 25% floor and AC#6 (REQ-111.6: TAG ≤ 66, Rock ≤ 55) cannot both be met by `maniac.json` values under REQ-110.4.
    The scare-card and acting-last factors can't help at probability 1. This is the risk in requirements assumption
    A-1 (`dreams/bot-bluffing/requirements.md:223`). Q-1.
- Existing code to reuse:
  - `src/bots/bluff.ts` → `bluffTrace` and the three rule traces, unchanged apart from the limit and the fold-chance switch.
  - `src/bots/tag.ts:87-89` → the `bluffTrace` call pattern.
  - `src/playtest/style-check.ts` → `Band`, `roundStat`, `bandText` (`:165`), `STYLE_ORDER`, the `Outside band: ` shape.
  - `src/playtest/bluff-check.ts` → `bluffFigures`, `figure`, `EMPTY_BLUFF_TALLY`.
  - `tests/playtest/check-styles.acceptance.test.ts:41-46, 201-239` → `capture(argv, seams, bands)` and edge-shifting.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | The opponent limit is per style in code: `maxBluffOpponents(style)` returns `MANIAC_MAX_BLUFF_OPPONENTS = 3` for the Maniac and `MAX_BLUFF_OPPONENTS = 2` (kept, still exported) otherwise. | A `maxBluffOpponents` field in the style JSON | REQ-110.3 fixes the limit as a rule, not a tunable. No style-file format change. The locked `expect(MAX_BLUFF_OPPONENTS).toBe(2)` (`tests/bots/river-bluff.acceptance.test.ts:229`) still holds. | no | n/a |
| D-2 | `decideManiacTraced(view, options): StyleDecision`. The value is advice plus deviation exactly as today. Postflop with `random`, the value goes through `bluffTrace(view, value, options.style ?? MANIAC_STYLE, random)`. | Bluff before the deviations | A-3 | no | n/a |
| D-3 | Bluff bands live on `StyleBands` (optional) and judging goes through `judgeBluffBands` plus `extraOutside` in `formatStyleReport`, as TASK-16.7 D-2/D-3. `judgedBluffBands({checking, preset, seatStyles, size, game}, bands)` picks the judged styles: the Maniac on Mixed 6-max cash. TASK-16.7 adds its all-TAG case to the same function. | A Maniac-only check in `cli.ts` | One mechanism both stories share. | no | n/a |
| D-4 | CLI wording is TASK-16.7 Q-2's approved text, with the Maniac: `… river bluff share 30.1% (a/b) (band 25.0-50.0%)`, `Outside band: Maniac river bluff share 24.9% (band 25.0-50.0%)`, `Outside band: Maniac heads-up c-bet rate 95.1% (band 80.0-95.0%)`. Help line in §5. | Separate bluff verdict | The user approved the TASK-16.7 Q-2 recommended wording and asked for it to be reused. | yes | user (TASK-16.7 Q-2) |
| D-5 | Fold-chance rule and final probabilities: per Q-1. | §3 rows | — | yes | [NEEDS CLARIFICATION: Q-1] |
| D-6 | Locked-test re-pins as listed in §5. Each edit is commented `// TASK-16.8:`, keeps exact assertions and is never loosened. | Change fixtures | The AC makes the Maniac bluff, which these tests pinned as absent. | yes | [NEEDS CLARIFICATION: Q-2] |

## 5. Design

### Files to create / modify
- `src/bots/bluff.ts` — `MANIAC_MAX_BLUFF_OPPONENTS`, `maxBluffOpponents`; (Q-1 a) `needsFoldChance`.
- `src/bots/maniac.ts` — `decideManiacTraced`.
- `src/bots/decide.ts` — Maniac through `decideManiacTraced`.
- `src/bots/styles/maniac.json` — deviation removed, bluffs, factors, description (A-2).
- `src/playtest/style-check.ts` — optional bluff bands, `STYLE_BANDS.Maniac`, `extraOutside`.
- `src/playtest/bluff-check.ts` — `judgeBluffBands`, `judgedBluffBands`, `formatBluffReport(tallies, judged)`.
- `src/playtest/cli.ts` — wiring and help line.
- `tests/bots/maniac-bluff.acceptance.test.ts` — new: SPEC-01..SPEC-03, SPEC-05.
- `tests/playtest/maniac-bluff-profile.acceptance.test.ts` — new: SPEC-04, SPEC-06..SPEC-08, SPEC-11.
- `tests/playtest/bluff-check.test.ts` — unit: SPEC-09, SPEC-10.
- `tests/playtest/cli.test.ts` — help-line re-pin (unit, not locked).
- `package.json` — `test:slow` lists the new profile test.
- `docs/stats/style-stats.md` — bluff bands paragraph.
- Re-pins (locked): `tests/bots/maniac.acceptance.test.ts`, `tests/bots/river-bluff.acceptance.test.ts`,
  `tests/bots/continuation-bet.acceptance.test.ts`, `tests/bots/semi-bluff.acceptance.test.ts`,
  `tests/bots/bluff-factors.acceptance.test.ts`, `tests/bots/style.test.ts`, `tests/playtest/bet-record.acceptance.test.ts`,
  `tests/table/sit-and-go-levels.acceptance.test.ts`, `tests/table/lone-fold-stats.acceptance.test.ts`.

### Components, interfaces and data
```ts
// src/bots/bluff.ts
export const MAX_BLUFF_OPPONENTS = 2;            // unchanged
export const MANIAC_MAX_BLUFF_OPPONENTS = 3;
export function maxBluffOpponents(style: BotStyleData): number;   // 3 for 'Maniac', else 2
// Q-1 (a) only:
export function needsFoldChance(style: BotStyleData, rule: 'river-bluff' | 'continuation-bet'): boolean; // false for 'Maniac'

// src/bots/maniac.ts
export function decideManiacTraced(view: PlayerView, options?: ManiacOptions): StyleDecision;
export function decideManiac(view, options) { return decideManiacTraced(view, options).action; }

// src/playtest/style-check.ts  (as TASK-16.7 §5)
interface StyleBands { vpip; pfr; aggression; readonly riverBluffShare?: Band; readonly headsUpCbetRate?: Band }
STYLE_BANDS.Maniac = { vpip: [50, 75], pfr: [35, 60], aggression: [65, 85], riverBluffShare: [25, 50], headsUpCbetRate: [80, 95] }
formatStyleReport(counts, mixed, check, bands = STYLE_BANDS, extraOutside: readonly string[] = [])
//   when check: lines = [...notJudged, ...outside, ...extraOutside, ...oneAction]; passed iff all empty

// src/playtest/bluff-check.ts
export type JudgedBluffBands = ReadonlyMap<StyleName, Pick<StyleBands, 'riverBluffShare' | 'headsUpCbetRate'>>;
export function judgedBluffBands(run: { checking: boolean; preset?: LineUpPreset; seatStyles?: readonly StyleName[];
  size: number; game: GameType }, bands: StyleBandTable): JudgedBluffBands;
//   Maniac → its bands iff checking && preset === 'Mixed' && seatStyles === undefined && size === 6 && game === 'cash'; else empty
export function judgeBluffBands(tallies, judged): string[];   // TASK-16.7 §5 semantics
export function formatBluffReport(tallies, judged = new Map()): string;
```

### Rules and algorithms
- The Maniac's decision: `value = advice.move`, or the deviation's action when one exists and its draw passes (today's
  code). Preflop, or without `random`: `{action: value, value, bluff: null}`. Postflop: `bluffTrace(view, value, style, random)`.
- Live opponents = non-folded seats other than the bot. A rule fires only if `live ≤ maxBluffOpponents(style)`.
  Example: 3 live opponents → the Maniac may bluff, TAG may not. 4 → neither.
- Band judging: `v = roundStat(figure)`, outside iff `v === null || v < lo || v > hi`.
  Worked examples: riverBluffs 249 / riverBets 1000 → 24.9% → `Outside band: Maniac river bluff share 24.9% (band 25.0-50.0%)`.
  250/1000 and 500/1000 → inside. headsUpBets 951 / headsUpFlops 1000 → `Outside band: Maniac heads-up c-bet rate 95.1% (band 80.0-95.0%)`. 950/1000 and 800/1000 → inside.

### Error handling and configuration
- No new errors. `parseStyle` already rejects a bad bluff probability, a factor below 1 or a short justification.
- Help line (TASK-16.7 Q-2 approved text, extended for the Maniac):
  `--check-styles: exit 1 unless every seated bot style's VPIP, PFR and aggression is inside its target band, every mixed spot that came up at least 10 times used both actions (rarer spots are listed as not judged), and, on a Mixed 6-max cash run, the Maniac's river bluff share and heads-up c-bet rate are inside their REQ-111 bands; the bands are judged over 100,000 hands (REQ-027, REQ-111), so shorter runs can fail from sample noise`
  (TASK-16.7 later adds its "on an all-TAG 6-max cash run, TAG's …" clause.)

### Locked tests needing re-pin (each edit commented `// TASK-16.8:`; owner in brackets)
| Locked test | Owner | Why it changes | Re-pin |
|---|---|---|---|
| `tests/bots/maniac.acceptance.test.ts` deviation list (`:155-167`) | TASK-6.4/6.25 | AC#1 removes check→bet | Expect the five remaining entries (AC#1 itself) |
| same file, check-points test, Examples A/D (`:204-270`) | TASK-6.4/6.25 | Postflop check points now bet only through bluff rules | Example A: re-pin to the move an independent oracle (REQ-110 conditions + `maniac.json` values) gives for that view and seed's second draw; Example D: same; Example E (preflop) unchanged. "Bets at more points than TAG" kept if it still holds, otherwise the claim is restated for preflop check points only (listed for Q-2) |
| `tests/bots/river-bluff.acceptance.test.ts` AC#6 "only TAG has a river-bluff rule" (`:374-396`) | TASK-16.1 | The Maniac now has one | Loop over Rock and Calling station only; add an exact Maniac expectation (bets under `SB_RANGE`) |
| `tests/bots/continuation-bet.acceptance.test.ts:331`, `semi-bluff.acceptance.test.ts:283`, `bluff-factors.acceptance.test.ts:414` | TASK-16.3/16.4/16.5 | "Maniac has no rule / factor" | Drop `MANIAC_STYLE` from the "none" list; assert it has the rule / factor (`toBe(true)`, size 2) |
| `tests/bots/style.test.ts:310-320` | (unit) | `findDeviation(MANIAC_STYLE, 'postflop', 'check')` no longer exists | Expect `undefined` |
| `tests/playtest/bet-record.acceptance.test.ts:176-190` | TASK-16.2 | The Mixed hands may move once the Maniac bluffs | Re-pin to the hand the builder finds, same assertions |
| `tests/table/sit-and-go-levels.acceptance.test.ts:39-41`, `tests/table/lone-fold-stats.acceptance.test.ts:78-83` | TASK-5.4 / TASK-15.2 | Replay words chosen for today's bot moves | New words found by search, same assertions |
The builder confirms the exact list with one full `npm test` run after the code change, before writing new tests.
A locked file that fails and is not in this table is reported, not edited.

## 6. Behaviour specification

### SPEC-01: maniac.json keeps five deviations and drops check→bet
- Verifies: AC#1, DoD#1
- Behaviour: Given `MANIAC_STYLE`, When parsed, Then `deviations` equals exactly (street/advice/instead/probability)
  preflop fold→raise 0.45, preflop call→raise 0.6, preflop check→raise 0.6, postflop call→raise 0.2, postflop
  fold→call 0.8. Their justifications are byte-equal to `main`'s, and `findDeviation(MANIAC_STYLE, 'postflop', 'check')` is undefined.
- Verification: acceptance `tests/bots/maniac-bluff.acceptance.test.ts::AC#1 maniac.json has no postflop check-to-bet deviation and keeps its other five`

### SPEC-02: three live opponents allow a Maniac river bluff, four do not
- Verifies: AC#2, DoD#1
- Behaviour: Given a river view where the Maniac's value move is a check with Air, a legal bet of 8, 3 live opponents
  whose ranges (injected as in `tests/bots/river-bluff.acceptance.test.ts`) give a fold chance ≥ the break-even fold
  rate, and a generator whose draw is below the river-bluff probability. When `decideStyleTraced(view, 'Maniac', random)`
  runs, Then the action is the bet and `bluff.reason` is `river bluff`. The same spot with a 4th live opponent gives the
  check and `bluff: null`. TAG with 3 opponents gives the check (`MAX_BLUFF_OPPONENTS` stays 2).
  `maxBluffOpponents(MANIAC_STYLE)` is 3.
- Verification: acceptance `tests/bots/maniac-bluff.acceptance.test.ts::AC#2 the Maniac bluffs the river with 3 live opponents and not with 4`

### SPEC-03: maniac.json holds the three bluff probabilities and both factors with justifications
- Verifies: AC#3, DoD#1
- Behaviour: Given `MANIAC_STYLE`, Then `bluffs` has river-bluff, continuation-bet and semi-bluff, each with a
  probability in (0, 1] and a justification of ≥ 10 words. `bluffFactors` has scare-card and acting-last, each ≥ 1 with ≥ 10
  words. A copy with one justification deleted is rejected with the parser's message. The values equal Q-1's chosen row.
- Verification: acceptance `tests/bots/maniac-bluff.acceptance.test.ts::AC#3 maniac.json authors every bluff probability and factor with a justification`

### SPEC-04: the 100,000-hand Mixed run meets the Maniac's bluff profile
- Verifies: AC#4, DoD#1, DoD#4
- Behaviour: Given `TLH_SLOW_TESTS=1`, When `main(['--hands','100000','--seed','42','--lineup','mixed','--size','6','--check-styles'])`
  finishes, Then the `Bluffs: Maniac, ` line has continuation-bet, semi-bluff and river bluff counts each > 0,
  `river bluff share (\d+\.\d)% \(\d+/\d+\) \(band 25\.0-50\.0%\)` with the value in [25.0, 50.0], and `heads-up c-bet rate
  (\d+\.\d)% \(\d+/\d+\) \(band 80\.0-95\.0%\)` with the value in [80.0, 95.0]. No `Outside band: Maniac` line.
  [NEEDS CLARIFICATION: Q-1. Under REQ-110.4 no setting reaches 25% (§3 row 3: 23.0%).]
- Verification: acceptance `tests/playtest/maniac-bluff-profile.acceptance.test.ts::AC#4 Mixed 6-max 100,000 hands meets the Maniac river bluff and heads-up c-bet bands with every bluff type used`

### SPEC-05: a 24.9% river share or 95.1% heads-up c-bet rate is outside and fails --check-styles
- Verifies: AC#5, DoD#1
- Behaviour: Given Maniac tallies (from `EMPTY_BLUFF_TALLY`) and `judgedBluffBands` of a Mixed 6-max cash check run,
  When riverBluffs 249 / riverBets 1000 (HU 850/1000) are judged, Then `judgeBluffBands` returns exactly
  `['Outside band: Maniac river bluff share 24.9% (band 25.0-50.0%)']`. With HU 951/1000 (river 300/1000), Then exactly
  `['Outside band: Maniac heads-up c-bet rate 95.1% (band 80.0-95.0%)']`. 250/1000 with 950/1000, and 500/1000 with
  800/1000 → `[]`. Through the CLI: `--hands 1000 --seed 42 --lineup mixed --size 6 --check-styles` with bands where the
  other styles' VPIP/PFR/AGG are `[0, 100]` and Maniac `riverBluffShare` is `[v + 0.1, 100]` (v = the figure printed by a
  first run), Then exit 1, the line `Outside band: Maniac river bluff share <v>% (band <v+0.1>-100.0%)` and
  `Style check: failed`. With `headsUpCbetRate` `[0, w − 0.1]`, Then exit 1 with its line. With both `[v, v]` / `[w, w]`, Then exit 0.
  The bluff block still sits between `Bluff stats:` and `Style stats:`, and every line ends `(reported, no pass bar)`.
- Verification: acceptance `tests/playtest/maniac-bluff-profile.acceptance.test.ts::AC#5 a Maniac bluff figure outside its band prints an Outside band line and exits 1`

### SPEC-06: the Maniac's REQ-027 bands, and every other style's, hold in the Mixed run
- Verifies: AC#6, DoD#5
- Behaviour: Given the SPEC-04 run (and seeds 7 and 1234 in the existing slow test), Then the Maniac's VPIP (50–75),
  PFR (35–60) and aggression (65–85) are inside their bands, as are TAG's, Rock's and the Calling station's. The run
  exits 0 with `Style check: passed`. Figures go in the story document. [NEEDS CLARIFICATION: Q-1. Under REQ-110.4,
  TAG 66.4 > 66 and Rock 55.2 > 55 even at maximum bluffing (§3 row 3).]
- Verification: acceptance `tests/playtest/maniac-bluff-profile.acceptance.test.ts::AC#6 Mixed 6-max 100,000 hands keeps every REQ-027 band`

### SPEC-07: bluff bands are judged only on Mixed 6-max cash --check-styles runs
- Verifies: AC#5
- Behaviour: Given bands where the Maniac's bluff bands are `[100, 100]` and every VPIP/PFR/AGG band is `[0, 100]`, When
  these run: (a) Mixed 6-max 300 hands without `--check-styles`; (b) `--lineup tough --size 6 --check-styles`; (c)
  `--lineup mixed --size 5 --check-styles`; (d) `--lineup mixed --size 6 --game sng --check-styles` (50 hands), Then no
  `Bluffs:` line contains `(band ` and no line starts `Outside band: Maniac river bluff share` or `… heads-up c-bet rate`.
  (a) exits 0. In (b)-(d) the exit code is 0 exactly when `Style check: passed` and `Invariant violations: 0` are printed.
  A band table without bluff bands (the `wide` table of the TASK-16.6 test) judges nothing.
- Verification: acceptance `tests/playtest/maniac-bluff-profile.acceptance.test.ts::Maniac bluff bands are judged only on Mixed 6-max cash check runs`

### SPEC-08: default bands
- Verifies: AC#4, AC#5
- Behaviour: `STYLE_BANDS.Maniac.riverBluffShare` is `[25, 50]` and `headsUpCbetRate` is `[80, 95]`. Its VPIP/PFR/AGG
  bands are unchanged (`[50, 75]`, `[35, 60]`, `[65, 85]`). Calling station and Rock have no bluff bands.
- Verification: acceptance `tests/playtest/maniac-bluff-profile.acceptance.test.ts::the Maniac carries the REQ-111.3 bluff bands`

### SPEC-09: judgeBluffBands edge cases
- Verifies: AC#5
- Behaviour: A judged Maniac with riverBets 0 and headsUpFlops 0 gives
  `Outside band: Maniac river bluff share n/a (band 25.0-50.0%)` then `… heads-up c-bet rate n/a (band 80.0-95.0%)`.
  A style not in `judged`, or an undefined band, gives no line and keeps TASK-16.6's text byte for byte. An empty
  tally map gives `[]`.
- Verification: unit `tests/playtest/bluff-check.test.ts::judgeBluffBands treats missing figures as outside and skips unjudged styles`

### SPEC-10: formatStyleReport counts extra Outside band lines
- Verifies: AC#5
- Behaviour: With counts inside every band and `extraOutside = ['Outside band: Maniac river bluff share 24.9% (band 25.0-50.0%)']`,
  `passed` is false and the line comes after the style Outside band lines and before `Style check: failed`. With `[]` → passed.
  With `check` false the line is not printed and `passed` is true.
- Verification: unit `tests/playtest/bluff-check.test.ts::formatStyleReport lists extra Outside band lines and fails the check`

### SPEC-11: the 100,000-hand test is opt-in; the 1,000-hand Mixed check still passes
- Verifies: DoD#4, AC#5
- Behaviour: `package.json` `test:slow` starts `TLH_SLOW_TESTS=1 ` and lists
  `tests/playtest/maniac-bluff-profile.acceptance.test.ts`. `scripts.test` has no `TLH_SLOW_TESTS`. The locked
  `tests/playtest/check-styles-not-judged.acceptance.test.ts` (1,000-hand Mixed 6-max `--check-styles`, exit 0) passes
  unedited with the Maniac's bands judged.
- Verification: acceptance `tests/playtest/maniac-bluff-profile.acceptance.test.ts::the 100,000-hand profile run is opt-in and listed in test:slow`

### SPEC-12: help line
- Verifies: AC#5, DoD#2
- Behaviour: The `--check-styles:` line of `USAGE` equals the §5 text.
- Verification: unit `tests/playtest/cli.test.ts::--check-styles is a value-less run flag echoed in the Options line`

### SPEC-13: Mixed 6-max on three seeds and the slow group
- Verifies: AC#4, AC#6, DoD#5
- Behaviour: `npm run playtest -- --hands 100000 --lineup mixed --size 6 --check-styles` exits 0 (seed 42). The slow
  tests `tests/playtest/check-styles.acceptance.test.ts` (seeds 42/7/1234) and `tests/bots/style-bands.acceptance.test.ts`
  pass unedited. Figures recorded in the build log and story document.
- Verification: command `npm run playtest -- --hands 100000 --lineup mixed --size 6 --check-styles && TLH_SLOW_TESTS=1 npx vitest run tests/playtest/check-styles.acceptance.test.ts tests/bots/style-bands.acceptance.test.ts tests/playtest/maniac-bluff-profile.acceptance.test.ts`

### SPEC-14: gates, coverage, CI
- Verifies: DoD#2, DoD#3, DoD#8
- Behaviour: `npm run lint`, `npm run typecheck`, `npm test` (golden-spot suite and `vite.config.ts` coverage
  thresholds) exit 0 with the §5 re-pins, and the branch's CI is green.
- Verification: command `npm run lint && npm run typecheck && npm test && gh run list --branch doit/TASK-16.8 --limit 1`

### SPEC-15: docs, story document, no UI/storage/network change
- Verifies: DoD#6, DoD#7, DoD#9
- Behaviour: `docs/stats/style-stats.md` says Mixed 6-max cash `--check-styles` runs judge the Maniac's river bluff
  share (25–50%) and heads-up c-bet rate (80–95%). The story document records the SPEC-13 figures. No file under
  `src/ui`, `src/storage`, `src/table` or `e2e` changes, so DoD#6 does not apply (no review text). No network request
  and no stored format change.
- Verification: command `git diff --stat main...HEAD -- src/ui src/storage src/table e2e` prints nothing; manual `backlog doc list --plain` shows the TASK-16.8 document

## 7. Edge cases
- Exactly 3 vs 4 live opponents: SPEC-02. An all-in opponent counts as live and has fold share 0 (unchanged `foldChance`).
- Band edges 25.0/50.0/80.0/95.0 inclusive; 24.9/95.1 outside: SPEC-05. `n/a`: SPEC-09.
- Runs that are not judged: SPEC-07. Injected band tables without bluff bands: SPEC-07, the locked TASK-16.6 test.
- Short Mixed `--check-styles` runs with default bands: SPEC-11 (1,000 hands must still pass).
- The Maniac without `random` (worker fallback, tests): value move, no bluff (D-2).
- Concurrency, permissions, invalid input: N/A, because this is pure in-process bot and report code with no new input.

## 8. Security considerations
- No new trust boundary, input, dependency, network or storage. Style data is source-controlled JSON validated by `parseStyle`.
- Randomness: bluff draws use the seeded bot generator (REQ-110.8). Replays reproduce them (TASK-16.11 test stays green).

## 9. Non-functional
- Bot decision time: the Maniac now runs `foldChance` on c-bet and river spots like TAG. TASK-16.13 owns the budgets. Prototype
  100,000-hand Mixed run time ≈ 190 s, the same as before.
- The 100,000-hand runs run only in `test:slow` (DoD#4). Coverage: `src/bots/**` and `src/playtest/**` keep their thresholds.

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run -s playtest -- --hands 100000 --seed 42 --lineup mixed --size 6 --check-styles`
- New tests: `tests/bots/maniac-bluff.acceptance.test.ts` → SPEC-01..03; `tests/playtest/maniac-bluff-profile.acceptance.test.ts`
  → SPEC-04..08, SPEC-11 (locked after the first green build); `tests/playtest/bluff-check.test.ts` → SPEC-09, SPEC-10;
  `tests/playtest/cli.test.ts` → SPEC-12. Re-pins: §5 table.
- Judge end-to-end (one at a time, foreground):
  1. The run command → exit 0; `Bluffs: Maniac` shows both figures with `(band …)` inside; every style line is inside its band.
  2. `npm run -s playtest -- --hands 1000 --seed 42 --lineup mixed --size 6 --check-styles` → exit 0.
  3. `npm run -s playtest -- --hands 1000 --seed 42 --lineup tough --size 6 --check-styles` → no `(band ` in `Bluffs:` lines.
  4. SPEC-13 slow tests.

## 11. Open questions
- [NEEDS CLARIFICATION: Q-1 (AC#4, AC#6). Under REQ-110.4 (pure bluffs only when fold chance ≥ break-even), no
  `maniac.json` setting gives a Maniac river bluff share ≥ 25% (maximum 23.0%, §3 row 3), and removing the check→bet
  deviation pushes TAG aggression to 66.4–75.5 (band ≤ 66) and Rock to 55.2–61.6 (band ≤ 55) at every setting.
  Recommended (a): amend REQ-110.4 for the Maniac only. Its river bluffs and continuation-bet bluffs skip the fold-chance
  condition ("a Maniac bluffs whether or not a fold is likely"), with values from §3 row 5 (river 0.6, c-bet 1.0, semi-bluff 1.0, scare-card 1.3, acting-last 1.2; the builder may tune within this design if seeds 7/1234 miss). This fits the
  Maniac's story (the learner calls it down lighter) and passes every band (§3 rows 4–5). TASK-16.15 (river calls against
  bot bets break even) then has more Maniac bluffs to call.
  (b): keep REQ-110.4 and amend REQ-111.3's river floor to 15% plus REQ-111.6 / REQ-027 TAG and Rock aggression ceilings
  (loosens bands: not recommended).
  (c): keep part of the check→bet deviation (amends REQ-111.4).
  (d): park the story.]
- [NEEDS CLARIFICATION: Q-2 (locked-test edits). Approve the §5 re-pins (owners TASK-6.4/6.25, 16.1, 16.2, 16.3, 16.4,
  16.5, 5.4, 15.2). Each restates what the AC changes (the Maniac now has bluff rules and no check→bet), keeps exact
  values, and loosens nothing. Recommended: approve; the builder adds any further failing locked file to this list before editing.]

## 12. Clarifications log
See `doit/TASK-16.8/qa.md`. TASK-16.7 Q-2 (CLI wording) is approved with its recommended text and reused here (D-4).
