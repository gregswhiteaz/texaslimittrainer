# Spec: TASK-16.14 — The Calling station never bluffs

Status: READY (locked by autopilot 2026-12-15; no user approval)
Task: TASK-16.14 · Parent/epic: TASK-16 · Requirements: REQ-110 (.6), REQ-111 (.5, .6, .8) · Dream: bot-bluffing

## 1. Summary
The Calling station already never bluffs: its decision code has no bluff layer (`src/bots/decide.ts:25-26`), and the
TASK-16.10 audit flags any Calling station bluff as a `style-rule` violation. This story makes that explicit and
measurable. `calling-station.json` authors zero continuation-bet, semi-bluff and river-bluff probabilities, each
with a justification. Every `--check-styles` run adds an `Outside band:` line and exits 1 when the Calling station
has any recorded bluff. Bot behaviour, seeded random draws, replays and e2e values do not change (measured, §3).

## 2. Scope
- In scope:
  - `src/bots/styles/calling-station.json`: a `bluffs` list with `continuation-bet` 0, `semi-bluff` 0 and
    `river-bluff` 0, each with a justification of at least 10 words. There are no `bluffFactors` (A-2).
  - `src/playtest/bluff-check.ts`: `ForbiddenBluff` gains `'semiBluffs'` (label `semi-bluffs`). A new exported
    `NO_BLUFFS` map: `Calling station → [continuationBetBluffs, semiBluffs, riverBluffs]` (D-2, Q-1).
  - `src/playtest/cli.ts`: the check-mode `extraOutside` list also gets
    `judgeForbiddenBluffs(bluffs.tallies(), NO_BLUFFS)`. The `--check-styles` help clause names the Calling
    station (§5).
  - Tests (§10). Re-pins of three locked tests and two unit tests (§5 table; Q-1, auto-accepted (recommended), not a user decision).
  - `docs/stats/style-stats.md`: the bluff-limits paragraph (`:118-124`) covers the Calling station.
  - Run Mixed 6-max `--check-styles` at 100,000 hands for seeds 42, 7 and 1234, and record the figures in the story
    document (AC#3, DoD#5).
- Not doing:
  - Any change to Calling station decision code (`src/bots/calling-station.ts`, `src/bots/decide.ts`). It is not
    routed through `bluffTrace` (A-1).
  - A `Bluff limits: Calling station …` line, or adding the Calling station to `FORBIDDEN_BLUFFS`. Either would
    shift six assertions in the locked `tests/playtest/rock-bluff-profile.acceptance.test.ts` (D-2, Q-1).
  - Calling station `bluffFactors`, deviations, `postflopValue` or description changes.
  - A new 100,000-hand test. AC#3 is covered by a fast 3,000-hand test, the existing locked slow tests and the
    Judge's CLI runs (A-3).
  - TAG, Maniac or Rock changes, the bluff audit (TASK-16.10, unchanged), advice, engine, UI, storage, CI or tooling.
  - REQ-027 band changes or loosening any locked assertion.
- Scope budget: files=15, lines=520   (JSON ≈ 20; code ≈ 15; new acceptance tests ≈ 360; unit tests ≈ 25;
  re-pins ≈ 30; docs ≈ 10)

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | The Calling station keeps its current decision path: `decideStyleTraced` returns `{action, value: action, bluff: null}` from `decideCallingStation` and never calls `bluffTrace`. The authored zeros are data that the audit (`src/playtest/bluff-audit.ts:141`) and tests read. | yes | No bot behaviour or RNG change, so no replay, banter or e2e re-pin (verified, §3). Routing through `bluffTrace` with probability 0 could only ever return the value move. | Route it through `bluffTrace` like the Rock (`src/bots/rock.ts:38-44`): same moves, one extra draw per postflop decision from the per-decision generator |
| A-2 | No `bluffFactors` in `calling-station.json`. A factor multiplies a probability of 0, so it would have no effect. | yes | REQ-110.7 factors raise a rule's probability, and there is none to raise. Keeps the locked `bluff-factors.acceptance.test.ts:416-418` pin (size 0) unchanged. | Author scare-card and acting-last at 1 with justifications |
| A-3 | AC#3 needs no new 100,000-hand test. It is covered by (a) the locked slow tests `rock-bluff-profile.acceptance.test.ts::AC#7…` and `maniac-bluff-profile.acceptance.test.ts::AC#4 AC#6…`, which run the same Mixed 6-max 100,000-hand `--check-styles` seed 42 command and require exit 0, no `Outside band:` line and every `Style:` line in band; with D-2 any Calling station bluff now adds an `Outside band:` line, so those tests fail on one; (b) a fast 3,000-hand acceptance test (SPEC-05); (c) the Judge's CLI runs for seeds 42, 7 and 1234 (SPEC-07). `test:slow` is unchanged. | yes | Standing rule: slow tests opt-in, and the slow group already has five 100,000-hand runs | A new slow test (about +190-300 s to `test:slow`, 600 s timeout) |
| A-4 | The justification texts are the builder's own wording, at least 10 words each, saying why the station does not make that bluff and what that teaches (a station bet means a real hand). Suggested texts are in §5. | yes | Matches rock.json's zero entries | — |
| A-5 | `NO_BLUFFS` judging runs wherever `judgeForbiddenBluffs` runs today: every `--check-styles` run with a Calling station seat, any line-up, size or game. Outside lines only print in check mode (`formatStyleReport`). | yes | REQ-111.5 is absolute, as A-3 of TASK-16.9 | Mixed 6-max cash only |

## 3. Current system
- Calling station decision: `decideCallingStation` (`src/bots/calling-station.ts:35-59`) plays the advice, the
  `postflopValue` bar (88%, `calling-station.json`), and one deviation draw from `random`. It never reads
  `style.bluffs`. `decideStyleTraced` gives it `bluff: null` (`src/bots/decide.ts:25-26`).
- Bluff rules read `style.bluffs` only in `src/bots/bluff.ts:164,207,265`. A missing rule and a probability of 0 both
  leave the value move (`drawDeviation(0, r)` is false). The only other reader is the audit
  (`src/playtest/bluff-audit.ts:141`: probability ≤ 0 → `style-rule` violation `Calling station has no <rule> rule`).
- Style parsing (`src/bots/style.ts:303-327`) accepts probability 0 and needs a justification of ≥ 10 words
  (`<file>: style <name> bluff rule <rule> has no justification (at least 10 words)`). The shape to copy is
  `rock.json` `bluffs` (river-bluff 0, continuation-bet 0).
- Playtest judging (`src/playtest/bluff-check.ts:187-246`): `FORBIDDEN_BLUFFS` (Rock only),
  `bluffLimitLines` (one `Bluff limits:` line per style in the map), `judgeForbiddenBluffs(tallies, forbidden)` →
  `Outside band: <style> <label> <n> (must be 0)`. `BluffTally.semiBluffs` counts all semi-bluffs (bets and raises).
  CLI wiring: `src/playtest/cli.ts:533-543`. `extraOutside` lines print in check mode and fail the style check.
- Locked line-order constraints on `Bluff limits:` (why D-2 adds no limits line):
  `rock-bluff-profile.acceptance.test.ts` pins `limitLines(...)` to `[ZERO_LIMITS]` (`:111, :165, :188-190, :204,
  :227`), `check.lines[rock + 1]` to the Rock limits line (`:203`) and `[...FORBIDDEN_BLUFFS.keys()]` to `['Rock']`
  (`:153`). `bluff-audit.acceptance.test.ts:145-147, :325-327` pin `Bluff audit:` right after `Bluff limits: Rock, `.
  A Calling station limits line would print between `Style: Rock, …` and the Rock line (STYLE_ORDER,
  `src/playtest/style-check.ts:52`), so it would break the rock-bluff-profile pins but not the bluff-audit ones.
- Locked tests that pin "the Calling station has no bluff rules" (each re-pinned by TASK-16.9 to a Calling-station-only
  loop): `semi-bluff.acceptance:283-288`, `continuation-bet.acceptance:331-337`, `river-bluff.acceptance:374-380`,
  `bluff-factors.acceptance:414-420` (factors, unchanged by A-2); unit `style.test.ts:514-519`.
- **Spec-time measurements** (scratch worktree of `2a169768` with the §5 JSON, `NO_BLUFFS` and help change):
  - Full `npx vitest run --coverage` (≈ 260 s): 6 failures in 5 files, exactly the §5 re-pin rows
    (`semi-bluff.acceptance` AC#8, `continuation-bet.acceptance` AC#8, `river-bluff.acceptance` AC#6, `style.test`
    "bluffs block problems and the frozen empty default", two `cli.test` help-line tests). With the §5 re-pins
    applied, those 5 files pass (52 tests). ESLint clean on the changed files.
  - Bot behaviour: `npm run -s playtest -- --hands 3000 --seed 42 --lineup mixed --size 6 --check-styles` prints
    byte-identical output (`cmp`) on `2a169768` and on the scratch tree. Its `Bluffs: Calling station, …` line has
    `continuation-bet bluffs 0, semi-bluffs 0, river bluffs 0`.
  - `npm run e2e` was not run and is not needed: no decision code, random draw or worker change (A-1), and the
    playtest output above is identical, so no locked e2e, banter or replay value can move.
  - SPEC-02 prototype (18 spots: c-bet, semi-bluff flop bet, semi-bluff turn bet, semi-bluff flop raise, river Air,
    river missed draw, each with 1, 2 and 3 live opponents; seeds 0..19, `LOWEST_SEED`, `0xffffffff`): every
    Calling station decision was `{action: v, value: v, bluff: null}` with `v` a check or call, and
    `bluffTrace(view, v, CALLING_STATION_STYLE, …)` left `v`. With the same `v` as input, `bluffTrace` with
    `TAG_STYLE` (1, 2 live) or `MANIAC_STYLE` (3 live) and a roll below its probability bet or raised with the
    matching reason in all 18 spots. Note: with Air ranges injected, a `Qh 9h` missed draw on the river is a value
    bet for the station (Q-high beats the first 20 Air combos), so the river missed draw uses `6h 5h`; and the
    semi-bluff spots use the real ranges (injected Air ranges turn the turn draw into a value bet).
  - SPEC-04/05 prototype: at 300 hands, relabelling the first Calling station flop/turn bet as a semi-bluff gave
    exit 1, `Outside band: Calling station semi-bluffs 1 (must be 0)` as the only Outside line, plus 4 audit
    violation lines; the river variant gave `Outside band: Calling station river bluffs 1 (must be 0)`. A clean
    3,000-hand run with wide bands exited 0, `Style check: passed`, audit 1,195 bluffs, 0 violations.
  - 100,000 hands, seed 42, scratch tree (`--check-styles`, ≈ 192 s): exit 0, `Style check: passed`, no
    `Outside band:` line, `Invariant violations: 0`, `Bluff audit: 36032 bluffs audited, 0 violations`.
    `Bluffs: Calling station, continuation-bet bluffs 0, semi-bluffs 0, river bluffs 0`. Calling station VPIP 59.7%
    (45-65), PFR 7.1% (3-10), aggression 18.6% (10-25). TAG 18.8 / 14.4 / 65.2, Maniac 55.6 / 53.0 / 77.7, Rock
    8.4 / 7.0 / 50.7, all inside their bands (unchanged from main, TASK-16.9 §3 row 3).
- Existing code to reuse:
  - `src/playtest/bluff-check.ts` → `judgeForbiddenBluffs`, `FORBIDDEN_LABEL`, `EMPTY_BLUFF_TALLY` (no new judging
    function).
  - `tests/bots/rock-bluff.acceptance.test.ts:27-156` → `mock`/`withRanges`, `spotDeck`, `viewAfter`, line strings
    `HEADS_UP`/`TWO_LIVE`/`THREE_LIVE`/`FLOP_ONE_BET`/`TURN_ONE_BET`/`RIVER_CHECKED`, `fixed`, `pool`, `firstSeed`,
    `below`, `chanceOf`, `SEEDS`, `LOWEST_SEED`, `legal`, `liveOpponents`, `words` (copied: test files don't
    export).
  - `tests/playtest/rock-bluff-profile.acceptance.test.ts:31-92` → `capture`, `wideBands`, `outsideLines`,
    `relabelling` seam pattern.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | Zeros live only in `calling-station.json`; decision code unchanged (A-1). | Route through `bluffTrace` | No behaviour/RNG change | no | n/a |
| D-2 | Calling station bluffs are judged with `judgeForbiddenBluffs(tallies, NO_BLUFFS)`, giving `Outside band: Calling station continuation-bet bluffs <n> (must be 0)`, `… semi-bluffs <n> …`, `… river bluffs <n> …`, after the Rock's forbidden lines and before audit violation lines. No `Bluff limits:` line for it. | Add it to `FORBIDDEN_BLUFFS` (prints `Bluff limits: Calling station, continuation-bet bluffs 0, semi-bluffs 0, river bluffs 0 (each must be 0)`; re-pins six assertions of the locked TASK-16.9 test) | AC#4 asks only for an `Outside band` line and exit 1; the counts are already on the `Bluffs: Calling station, …` line | yes | Q-1 (a): auto-accepted (recommended), not a user decision |
| D-3 | Locked-test re-pins exactly as in §5, each commented `// TASK-16.14:`, keeping check counts and exact values, never loosened. | — | AC#1 makes the Calling station author the three rules that these tests pin as absent | yes | Q-1 (a): auto-accepted (recommended), not a user decision (the re-pins are part of option (a)) |

## 5. Design

### Files to create / modify
- `src/bots/styles/calling-station.json` — `bluffs` (three zero entries).
- `src/playtest/bluff-check.ts` — `'semiBluffs'` in `ForbiddenBluff` and `FORBIDDEN_LABEL`; `NO_BLUFFS`.
- `src/playtest/cli.ts` — `NO_BLUFFS` judging; help clause.
- `tests/bots/calling-station-bluff.acceptance.test.ts` — new: SPEC-01, SPEC-02, SPEC-03.
- `tests/playtest/calling-station-bluff-profile.acceptance.test.ts` — new: SPEC-04, SPEC-05, SPEC-06.
- `tests/playtest/bluff-check.test.ts` — unit: `NO_BLUFFS` / `semi-bluffs` label (SPEC-08).
- `tests/playtest/cli.test.ts` — help-line strings (unit, `:116`, `:635`).
- `tests/bots/style.test.ts` — `:516-518` re-pin (unit, not locked).
- `tests/bots/semi-bluff.acceptance.test.ts` — re-pin (locked, TASK-16.4).
- `tests/bots/continuation-bet.acceptance.test.ts` — re-pin (locked, TASK-16.3).
- `tests/bots/river-bluff.acceptance.test.ts` — re-pin (locked, TASK-16.1).
- `docs/stats/style-stats.md` — bluff-limits paragraph.

### Components, interfaces and data
```ts
// src/playtest/bluff-check.ts
export type ForbiddenBluff = 'continuationBetBluffs' | 'semiBluffs' | 'riverBluffs' | 'semiBluffRaises';
/** Styles that never bluff: every bluff count must be 0 on a --check-styles run; no Bluff limits line (REQ-111.5). */
export const NO_BLUFFS: ReadonlyMap<StyleName, readonly ForbiddenBluff[]> =
  new Map([['Calling station', ['continuationBetBluffs', 'semiBluffs', 'riverBluffs']]]);
// FORBIDDEN_LABEL gains semiBluffs: 'semi-bluffs'. FORBIDDEN_BLUFFS is unchanged (Rock only).

// src/playtest/cli.ts, extraOutside (order):
[...judgeBluffBands(...), ...judgeForbiddenBluffs(bluffs.tallies()),
 ...judgeForbiddenBluffs(bluffs.tallies(), NO_BLUFFS), ...(checking ? auditLines.violations : [])]
// extraLines unchanged: bluffLimitLines(bluffs.tallies()) still uses FORBIDDEN_BLUFFS.
```
`calling-station.json` gains, after `deviations` and before `postflopValue` (any key order parses):
```json
"bluffs": [
  { "rule": "continuation-bet", "probability": 0, "justification": "…" },
  { "rule": "semi-bluff", "probability": 0, "justification": "…" },
  { "rule": "river-bluff", "probability": 0, "justification": "…" }
]
```
Suggested justifications (A-4): c-bet "The Calling station never continuation-bets with Air after its rare preflop
raise, so a station flop bet always shows a real hand."; semi-bluff "The Calling station never bets or raises a
flush or straight draw; it just calls along, so its bets and raises are made hands."; river "The Calling station
never bluffs the river, not even with a missed draw, so every station river bet is a made hand worth respecting."

Help clause (`src/playtest/cli.ts:75`): after "…or semi-bluff raise" insert `, and the Calling station never bluffs`.

### Rules and algorithms
- A Calling station decision is `decideCallingStation(view, {random})`, as today. Its trace always has `bluff: null`,
  so every Calling station bet record has reason `value`, and its `Bluffs:` counts are 0.
- Judging: for a check run, any Calling station tally with `continuationBetBluffs`, `semiBluffs` or `riverBluffs`
  > 0 adds one `Outside band: Calling station <label> <n> (must be 0)` line per count, in that order →
  `Style check: failed`, exit 1. Example: tally `{semiBluffs: 1}` → `Outside band: Calling station semi-bluffs 1
  (must be 0)`. A semi-bluff raise counts in `semiBluffs` (not judged separately for the station).
- An injected Calling station bluff in a CLI run also gets an audit `style-rule` violation line (TASK-16.10,
  unchanged). That line is not an `Outside band:` line.

### Error handling and configuration
- No new errors. `parseStyle` rejects a zero entry with a short or missing justification:
  `calling-station.json: style Calling station bluff rule <rule> has no justification (at least 10 words)`.

### Locked tests needing re-pin (each edit commented `// TASK-16.14:`; unlocked under their owners per Q-1 (a), auto-accepted (recommended), not a user decision)
| Locked test | Owner | Why it changes | Re-pin (same check count, exact values) |
|---|---|---|---|
| `tests/bots/semi-bluff.acceptance.test.ts:285-287` | TASK-16.4 | `CALLING_STATION_STYLE.bluffs.has('semi-bluff')` is now true | `expect(CALLING_STATION_STYLE.bluffs.get('semi-bluff')?.probability).toBe(0)` (loop removed) |
| `tests/bots/continuation-bet.acceptance.test.ts:333-335` | TASK-16.3 | `has('continuation-bet')` is now true | `expect(CALLING_STATION_STYLE.bluffs.get('continuation-bet')?.probability).toBe(0)` |
| `tests/bots/river-bluff.acceptance.test.ts:377-379` | TASK-16.1 | `bluffs.size` is now 3 | `expect(CALLING_STATION_STYLE.bluffs.get('river-bluff')?.probability).toBe(0)`. The `:397-405` "bluffable = unbluffable" loop for Rock and Calling station is unchanged and passes. |
| (unit) `tests/bots/style.test.ts:516-518` | — | `bluffs.size` is now 3 | `expect(CALLING_STATION_STYLE.bluffs.size).toBe(3)` |
| (unit) `tests/playtest/cli.test.ts:116, :635` | — | Help clause | New text |

Verified at spec time (§3): the full suite failed in exactly these rows (6 tests, 5 files) and passed with these
re-pins. `bluff-factors.acceptance.test.ts:416-418` (size 0) is unchanged (A-2). The builder confirms with one full
`npm test` after the change; any locked file that fails and is not in this table is reported, not edited.

## 6. Behaviour specification

### SPEC-01: calling-station.json authors three zero bluff probabilities, each justified
- Verifies: AC#1, DoD#1, DoD#7
- Behaviour: Given `CALLING_STATION_STYLE`, When its bluffs are read, Then
  `[...bluffs].map(([rule, {probability}]) => [rule, probability]).sort()` equals
  `[['continuation-bet', 0], ['river-bluff', 0], ['semi-bluff', 0]]`, every justification has ≥ 10 words
  (`/\p{L}+/gu`), and `bluffFactors.size` is 0. `parseStyle(<raw calling-station.json>)` equals
  `CALLING_STATION_STYLE`. A copy with the river-bluff justification removed is rejected with exactly
  `['calling-station.json: style Calling station bluff rule river-bluff has no justification (at least 10 words)']`;
  a copy with one justification cut to 9 words gives the same message for that rule.
- Verification: acceptance `tests/bots/calling-station-bluff.acceptance.test.ts::AC#1 calling-station.json holds zero continuation-bet, semi-bluff and river-bluff probabilities, each justified`

### SPEC-02: with 1, 2 and 3 live opponents in every bluff spot, the move is the value decision
- Verifies: AC#2, DoD#1
- Behaviour: Given these Calling station views (helpers and lines as in `rock-bluff.acceptance.test.ts`, button 1),
  each with 1, 2 and 3 live opponents (asserted with `liveOpponents`):
  (a) continuation-bet: hero seat 2 made the last preflop raise, Air `Jc 8d`, flop unbet — lines `HEADS_UP`,
  `TWO_LIVE`, `THREE_LIVE`;
  (b) semi-bluff bet, flop: the same lines with the flush draw `Qh 9h`; turn: the same plus every live seat
  checking the flop (`2x 4x`, `2x 4x 5x`, `2x 4x 5x 6x`);
  (c) semi-bluff raise: hero seat 1, Draw `5c 4d`, facing exactly one flop bet — `4f 5f 6f 1r8 2f 3c4 3b4`,
  `4f 5f 6c4 1r8 2f 3c4 6c4 3b4 6c4`, `4f 5c4 6c4 1r8 2f 3c4 5c4 6c4 3b4 5c4 6c4` (a raise is legal);
  (d) river bluff: hero seat 1 checked to on the river (flop and turn checked through by every live seat, river
  checked by the others) with Air `9c 8d` and with the missed draw `6h 5h` — the preflop parts of (c) followed by
  `3x 1x 3x 1x 3x`, `3x 6x 1x 3x 6x 1x 3x 6x`, `3x 5x 6x 1x 3x 5x 6x 1x 3x 5x 6x`.
  In (a) and (d) every live opponent's range is injected as the first 20 unseen Air combos, so `foldChance(view)`
  is 1; (b) and (c) use the real ranges (semi-bluffs have no fold-chance condition). Every spot's hand class is
  asserted (`air` / `draw`).
  When `decideStyleTraced(view, 'Calling station', botRandom(seed))` runs for seeds 0..19, `LOWEST_SEED` and
  `0xffffffff`, Then it equals `{action: v, value: v, bluff: null}` with
  `v = decideCallingStation(view, {random: botRandom(seed)})`, and `v.type` is `check`, `call` or `fold`. The
  data alone blocks a bluff: `bluffTrace(view, v, CALLING_STATION_STYLE, botRandom(LOWEST_SEED))` equals
  `{action: v, value: v, bluff: null}`. Each spot is a real bluff spot: `bluffTrace(view, v, S,
  botRandom(below(chanceOf(view, S, rule))))` with `S = TAG_STYLE` for 1 and 2 live opponents and `MANIAC_STYLE`
  for 3 returns the legal bet (raise in (c)) with reason `continuation-bet bluff` / `semi-bluff` / `river bluff`
  (verified at spec time in all 18 spots, §3).
- Verification: acceptance `tests/bots/calling-station-bluff.acceptance.test.ts::AC#2 with 1, 2 and 3 live opponents in every bluff spot the Calling station plays its value decision with any roll`

### SPEC-03: same view and seed give the same decision; replay path unchanged
- Verifies: AC#2, DoD#7
- Behaviour: For the SPEC-02 views and seeds 0..19, `decideStyleTraced(view, 'Calling station', botRandom(s))`
  called twice gives `toStrictEqual` results, and
  `handleAdviceRequest({id, kind: 'bot', style: 'Calling station', view, seed: s})` returns
  `{id, ok: true, value: decideStyle(view, 'Calling station', botRandom(s))}`.
- Verification: acceptance `tests/bots/calling-station-bluff.acceptance.test.ts::the same Calling station view and seed always give the same decision`

### SPEC-04: one recorded Calling station bluff prints an Outside band line and exits 1
- Verifies: AC#4, DoD#1
- Behaviour: (a) `judgeForbiddenBluffs(new Map([['Calling station', {...EMPTY_BLUFF_TALLY, semiBluffs: 1}]]),
  NO_BLUFFS)` equals `['Outside band: Calling station semi-bluffs 1 (must be 0)']`; with `continuationBetBluffs: 1`
  → `['Outside band: Calling station continuation-bet bluffs 1 (must be 0)']`; with `riverBluffs: 1` →
  `['Outside band: Calling station river bluffs 1 (must be 0)']`; all zero → `[]`; TAG/Maniac/Rock tallies with
  those counts → `[]`. `[...NO_BLUFFS.keys()]` is `['Calling station']` and `[...FORBIDDEN_BLUFFS.keys()]` stays
  `['Rock']`.
  (b) Through the CLI: `main('--hands 300 --seed 42 --lineup mixed --size 6 --check-styles', …, wideBands())` with a
  `makePolicy` seam wrapping `seatStylesPolicyFactory(seatLineUp('Mixed', 6, 1))` that relabels exactly the first
  Calling station flop or turn bet/raise trace as `{reason: 'semi-bluff', breakEvenFoldRate: 0}` (hands raised from
  300 in steps of 300 to at most 3,000 until one is relabelled; the test asserts exactly 1): exit 1, `err` empty,
  `Invariant violations: 0`, `Style check: failed`, the line `Bluffs: Calling station, continuation-bet bluffs 0,
  semi-bluffs 1, river bluffs 0, …`, at least one `Bluff audit violation:` line with `style-rule condition`, and the `Outside band:` lines equal exactly
  `['Outside band: Calling station semi-bluffs 1 (must be 0)']`. The same with the first Calling station river bet
  relabelled `{reason: 'river bluff', foldChance: 0, breakEvenFoldRate: 0}` → exactly
  `['Outside band: Calling station river bluffs 1 (must be 0)']`. Without the relabel → exit 0, no `Outside band:`
  line. Timeout 240 s.
- Verification: acceptance `tests/playtest/calling-station-bluff-profile.acceptance.test.ts::AC#4 one recorded Calling station bluff prints an Outside band line and exits 1`

### SPEC-05: a Mixed 6-max check run records 0 Calling station bluffs
- Verifies: AC#3, DoD#1
- Behaviour: Given `main('--hands 3000 --seed 42 --lineup mixed --size 6 --check-styles', …, wideBands())`, When it
  finishes, Then exit 0, `Style check: passed`, `Invariant violations: 0`, no `Outside band:` line, the line
  starting `Bluffs: Calling station, ` contains `continuation-bet bluffs 0, semi-bluffs 0, river bluffs 0,`, the
  `Bluffs: TAG, ` line has a bluff count > 0 (the run does bluff), and there is no `Bluff limits: Calling station`
  line (D-2). Timeout 240 s.
- Verification: acceptance `tests/playtest/calling-station-bluff-profile.acceptance.test.ts::AC#3 a Mixed 6-max check run records no Calling station bluffs`

### SPEC-06: no new slow test; the 100,000-hand Mixed run is covered by the locked slow tests
- Verifies: AC#3, DoD#4
- Behaviour: `package.json` `test:slow` starts `TLH_SLOW_TESTS=1 `, still lists
  `tests/playtest/rock-bluff-profile.acceptance.test.ts` and `tests/playtest/maniac-bluff-profile.acceptance.test.ts`,
  and does not list the two new test files. `scripts.test` has no `TLH_SLOW_TESTS`. The new test files contain no
  `100000` / `100_000` hand count.
- Verification: acceptance `tests/playtest/calling-station-bluff-profile.acceptance.test.ts::the 100,000-hand Mixed run stays in the opt-in slow group`

### SPEC-07: Mixed 6-max 100,000 hands: 0 Calling station bluffs and every REQ-027 band
- Verifies: AC#3, DoD#4, DoD#5
- Behaviour: `npm run -s playtest -- --hands 100000 --seed <s> --lineup mixed --size 6 --check-styles` for seeds 42,
  7 and 1234 each exits 0 with `Style check: passed`, no `Outside band:` line, `Bluffs: Calling station,
  continuation-bet bluffs 0, semi-bluffs 0, river bluffs 0, …`, and `Style: Calling station, …` VPIP, PFR and
  aggression inside their printed bands. The slow tests `rock-bluff-profile.acceptance.test.ts` and
  `maniac-bluff-profile.acceptance.test.ts` pass with `TLH_SLOW_TESTS=1`. Figures go in the story document.
- Verification: command `for s in 42 7 1234; do npm run -s playtest -- --hands 100000 --seed $s --lineup mixed --size 6 --check-styles || exit 1; done && TLH_SLOW_TESTS=1 npx vitest run tests/playtest/rock-bluff-profile.acceptance.test.ts tests/playtest/maniac-bluff-profile.acceptance.test.ts`

### SPEC-08: semi-bluffs label and NO_BLUFFS map
- Verifies: AC#4
- Behaviour: `judgeForbiddenBluffs` with a custom map `{'TAG': ['semiBluffs']}` and a TAG tally `semiBluffs: 3`
  → `['Outside band: TAG semi-bluffs 3 (must be 0)']`. `bluffLimitLines(tallies)` for a Calling station tally with
  every count 5 → `[]` (default map is `FORBIDDEN_BLUFFS`).
- Verification: unit `tests/playtest/bluff-check.test.ts::a style that never bluffs is judged on every bluff count without a limits line`

### SPEC-09: help line
- Verifies: AC#4, DoD#2
- Behaviour: The `--check-styles:` line of `USAGE` equals the §5 text (`tests/playtest/cli.test.ts:116` and `:635`).
- Verification: unit `tests/playtest/cli.test.ts::rejects every invalid argument with its fixed message` and `tests/playtest/cli.test.ts::--check-styles is a value-less run flag echoed in the Options line`

### SPEC-10: gates, coverage, CI
- Verifies: DoD#2, DoD#3, DoD#8
- Behaviour: `npm run lint`, `npm run typecheck` and `npm test` (golden-spot suite, coverage thresholds in
  `vite.config.ts`) exit 0 with the §5 re-pins. The branch CI is green.
- Verification: command `npm run lint && npm run typecheck && npm test && gh run list --branch doit/TASK-16.14 --limit 1`

### SPEC-11: docs, story document, no UI/storage/network change
- Verifies: DoD#5, DoD#6, DoD#7, DoD#9
- Behaviour: `docs/stats/style-stats.md` says that every `--check-styles` run with a Calling station seat fails on
  any Calling station continuation-bet bluff, semi-bluff or river bluff with a line such as `Outside band: Calling
  station semi-bluffs 1 (must be 0)`, with no limits line, and the "The Calling station's bluff rules come with
  TASK-16.14" wording is replaced. The story document records the SPEC-07 figures. No file under `src/ui`,
  `src/storage`, `src/table` or `src/bots/*.ts` changes. No review text is added, so DoD#6 does not apply. No
  network request and no stored-format change: `calling-station.json` is source data, not stored data.
- Verification: command `git diff --stat main...HEAD -- src/ui src/storage src/table src/bots/calling-station.ts src/bots/decide.ts` prints nothing; manual `backlog doc list --plain` shows the TASK-16.14 document

## 7. Edge cases
- 2 vs 3 live opponents, every rule: SPEC-02 (the station plays its value move with 1, 2 and 3).
- Lowest and highest possible roll: SPEC-02 (`LOWEST_SEED`, `0xffffffff`).
- A Calling station semi-bluff raise: counted in `semiBluffs` → its Outside band line (SPEC-04 (a)).
- Runs without `--check-styles`, or with no Calling station seat: no Calling station Outside band line
  (`formatStyleReport` prints `extraOutside` in check mode only; `judgeForbiddenBluffs` skips styles with no tally).
- Sit & Go and other sizes: judged the same (A-5); the station never bluffs there either (same code path).
- Concurrency, permissions, invalid input: N/A. Pure in-process data and report code with no new input.

## 8. Security considerations
- No new trust boundary, input, dependency, network or storage. Style data is source-controlled JSON validated by
  `parseStyle`.
- Randomness: unchanged. The station's deviation draws still come from the seeded per-decision generator
  (`src/playtest/policy.ts:26`); no new draw (A-1). Replays reproduce every action (SPEC-03).

## 9. Non-functional
- Decision time and playtest speed: unchanged (no decision code change). TASK-16.13 owns the budgets.
- 100,000-hand runs only in `test:slow` / the CLI (SPEC-06, SPEC-07). In-process playtest tests use 240 s timeouts.
  `test:slow` runtime unchanged. Coverage thresholds hold.

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run -s playtest -- --hands 100000 --seed 42 --lineup mixed --size 6 --check-styles`
- New tests: `tests/bots/calling-station-bluff.acceptance.test.ts` → SPEC-01..03.
  `tests/playtest/calling-station-bluff-profile.acceptance.test.ts` → SPEC-04..06 (both locked after the first green
  build). `tests/playtest/bluff-check.test.ts` → SPEC-08. `tests/playtest/cli.test.ts` → SPEC-09. Re-pins: §5 table.
- Judge end-to-end (one at a time, foreground):
  1. SPEC-07: the run command for seeds 42, 7 and 1234 → each exits 0, `Style check: passed`, no `Outside band:`
     line, `Bluffs: Calling station, continuation-bet bluffs 0, semi-bluffs 0, river bluffs 0, …`, and the
     `Style: Calling station, …` figures inside their bands.
  2. SPEC-04: `npx vitest run tests/playtest/calling-station-bluff-profile.acceptance.test.ts tests/bots/calling-station-bluff.acceptance.test.ts`.
  3. `npm run -s playtest -- --help` shows the Calling station clause.

## 11. Open questions
None. Q-1 is resolved below.

- Q-1 (resolved, auto-accepted (recommended), not a user decision): option (a). `--check-styles` judges Calling station bluffs through a new
  `NO_BLUFFS` map with `judgeForbiddenBluffs`, giving one `Outside band: Calling station <continuation-bet
  bluffs|semi-bluffs|river bluffs> <n> (must be 0)` line per non-zero count, no `Bluff limits:` line, and the help
  clause ", and the Calling station never bluffs" (D-2). The three locked re-pins (semi-bluff TASK-16.4,
  continuation-bet TASK-16.3, river-bluff TASK-16.1) are unlocked under their owners and edited as in the §5 table
  (D-3): each replaces "entry absent" with `probability === 0`, keeping the same check count; no assertion is
  dropped. Options (b) and (c) were not taken.

## 12. Clarifications log
See `doit/TASK-16.14/qa.md`.
