# Spec: TASK-16.10 — Playtest audit checks every recorded bluff against the bluff rules

Status: READY (locked by autopilot 2026-12-15; no user approval)
Task: TASK-16.10 · Parent/epic: TASK-16 · Requirements: REQ-110 (.1, .2, .3, .4 v1.4, .5, .11) · Dream: bot-bluffing

## 1. Summary
Every `--check-styles` playtest run audits each bluff the harness recorded (TASK-16.2 bet records). For each one
the audit re-derives from the hand log what it can: the seat, street, action, style, hand class, live opponents,
bets already made on the street, an earlier check by the seat, the last preflop raiser and the break-even fold
rate. It reports any mismatch with the record. It then checks the REQ-110.1–.5 conditions, using the per-style
rules already built (`maxBluffOpponents`, `needsFoldChance`, `semiBluffMayRaise`, the style's authored rules). The run
prints `Bluff audit: <n> bluffs audited, <v> violations`. Each broken condition adds a line naming the hand, the
player action and the condition, and the run exits 1. Spec-time prototype: the seeded 100,000-hand Mixed 6-max run
(seed 42) gives **36,032 audited bluffs and 0 violations** (§3).

## 2. Scope
- In scope:
  - `src/playtest/bluff-audit.ts` (new): `auditBluff` (one record against its hand), `BluffAudit` (fed like
    `BluffCheck`: `onBet` and then `add(hand)`) and `bluffAuditLines` (summary and violation lines).
  - `src/playtest/cli.ts`: on every `--check-styles` run (not replay), the audit runs. Its summary line goes into
    `extraLines` after the `Bluff limits:` lines. Its violation lines go into `extraOutside`, so they fail the style
    check (exit 1). The help line gets one more clause (§5). (Q-1 (a), Q-2: auto-accepted (recommended), not a user decision.)
  - `src/playtest/runner.ts` + `src/playtest/bet-record.ts`: a traced decision whose `bluff` is non-null is also
    recorded when its action is not a bet or raise. Real bots never produce one; this is how AC#5's "bluff-rule
    decision that was a fold or call" reaches the audit (A-5). `src/playtest/bluff-check.ts`: `BluffCheck.add` skips
    such records, so the bluff tallies are unchanged.
  - `src/bots/bluff.ts`: export the existing `TIE_EPSILON` (no behaviour change).
  - Tests (§10), help-line strings in `tests/playtest/cli.test.ts`, and the bluff-audit paragraph in
    `docs/stats/style-stats.md`.
- Not doing:
  - Any change to bot decisions, style files, advice, engine, UI, storage, CI or tooling. The bots already pass the
    audit (§3), so no bot behaviour changes.
  - Recomputing the fold chance or the value decision. They need the bot's private view and the advice engine, so
    the audit takes them from the record (A-3).
  - Auditing value records (bets whose reason is `value`), for example looking for an unrecorded bluff. That is a
    scope concern (see the final report). Measured at spec time: 0 value records whose value decision differs
    from the action in the 100,000-hand run.
  - Per-factor (scare card, acting last) fields on bet records (the TASK-16.5 note). The audit judges conditions,
    not probabilities, so it does not need them.
  - Auditing runs without `--check-styles`, or replay mode.
  - A new 100,000-hand slow test (A-8). The `test:slow` list and its runtime do not change.
  - Changing the `Bluffs:`, `Bluff limits:`, `Style:` or `Outside band:` lines, or any locked test.
- Scope budget: files=11, lines=850   (code ≈ 230: bluff-audit.ts ≈ 190, cli ≈ 15, runner/bet-record/bluff-check/bluff
  ≈ 15; acceptance test ≈ 330; unit tests ≈ 250; cli.test strings ≈ 4; docs ≈ 12)

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | Only hands with no invariant violation and a result are audited. Records of other hands are dropped, as `BluffCheck.add` does (TASK-16.6 A-6). Such a run already exits 1. | yes | A stopped hand's log is incomplete, so recomputation would give false mismatches. | Audit them too |
| A-2 | "Recorded bluff" means a record whose `reason` is not `value`. Value records are neither counted nor audited. | yes | AC wording: "every recorded bluff". | Audit value records too (scope concern) |
| A-3 | Re-derived from the log (§5): seat, street, action type and amount, style (from `hand.lineUp`; TAG without a line-up), hand class, live opponents, bets on the street, checked this street, last preflop raiser and break-even fold rate. Taken from the record: value decision and fold chance. The break-even fold rate and style were not in the task's list. They are cheap and make the fold-chance and per-style checks trustworthy (0 mismatches over 36,032 bluffs at spec time). | yes | The task: "recomputes from the hand log what it can". | Recompute only the listed items |
| A-4 | Per-style conditions reuse `src/bots/bluff.ts` and the style data. A rule is allowed only when the style has it with probability > 0 (so any Calling station bluff and any Rock c-bet or river bluff fail). A semi-bluff raise also needs `semiBluffMayRaise`. The live-opponent limit is `maxBluffOpponents` (Maniac 3, others 2). The fold-chance condition applies only where `needsFoldChance` (the Maniac's river bluffs and c-bets are exempt; REQ-110.4 v1.4, Q-25). | yes | Standing rule: respect the per-style rules already built. | REQ-110 conditions only |
| A-5 | `playHand` also records a traced decision with `bluff !== null` whose action is not a bet or raise. `betRecord` then throws only when the action is neither a bet nor a raise and `bluff` is null. `BluffCheck.add` ignores records whose action is not a bet or raise. | yes | AC#5 needs a "bluff-rule decision that was a fold or call" to reach the audit through a real run. Real bots never make one (REQ-110.5), so nothing changes in practice. | A separate seam for bluff traces |
| A-6 | There is one violation line per broken condition per record. When the record's action is missing from the log, or its seat, street or action differs from the log, only that `record` line is given for the record. A bluff whose action is not a bet or raise gives only the `value-decision` line. Conditions are judged on the log's values. | yes | Precise messages; avoids cascades of meaningless lines | First broken condition only |
| A-7 | At most 20 violation lines are listed. If there are more, `Bluff audit: <k> more violations not listed` follows them. | yes | A systematic bug would otherwise print tens of thousands of lines. | List all |
| A-8 | No new 100,000-hand test. AC#1 is verified by (a) a fast in-process 3,000-hand Mixed check run with wide bands, (b) the 100,000-hand CLI command (Judge, story document) and (c) the existing locked slow test `tests/playtest/rock-bluff-profile.acceptance.test.ts` (SPEC-07 there). That test runs exactly this 100,000-hand Mixed seed-42 `--check-styles` command and requires exit 0 and `Style check: passed`, so any audit violation fails it. The `test:slow` runtime is unchanged (five 100,000-hand tests at ≈ 190–300 s each). | yes | Standing machine-load rule | A new slow test (≈ +200–300 s) |
| A-9 | Fold-chance ties use the bot's own tolerance: a violation only when `foldChance + TIE_EPSILON < breakEvenFoldRate` (`src/bots/bluff.ts:59,173,216`). The recomputed break-even rate must equal the record within 1e-9. | yes | Same rule as the bots | Exact comparison |
| A-10 | The AC#2–AC#5 injection tests use the Mixed 6-max line-up, seed 42, `--check-styles` with wide bands. They inject once, at the first matching TAG spot. Spec-time first hands: river Air with 3 live opponents 56, c-bet spot with a Pair 278, river Air with ≤ 2 live opponents 18, checked-then-faces-one-bet with a Draw 467, unbet Draw spot 13, facing one bet with a Draw (value call) 404. The runs start at 600 hands and grow in steps of 600 up to 3,000 until the injection happens. | yes | Real hand logs, so the recomputation is exercised. Mirrors TASK-16.9 SPEC-08. | Hand-built PlayedHand fixtures |

## 3. Current system
- Bet records: `betRecord` (`src/playtest/bet-record.ts:55-77`) fills hand, actionNumber (1-based among player actions,
  blinds excluded), seat, style, street, action, reason, handClass (`classifyCombo`), liveOpponents (others not folded,
  all-in included), betsOnStreet (bet/raise/big-blind records on the street before the action), checkedThisStreet,
  valueDecision, foldChance (pure bluffs) and breakEvenFoldRate (bluffs). It throws `RangeError('Not a bet or raise')`
  for any other action (`:57`). `playHand` calls `onBet` only for accepted bet/raise actions whose trace is the
  action played (`src/playtest/runner.ts:290-298`).
- Hand log: `PlayedHand.final` (`src/playtest/runner.ts:168-183`) has `players` (seat, holeCards), `board`, and
  `actions` (blinds first, every applied action, each with `street`, `seat`, `type`, `amount`, `added`;
  `src/engine/hand.ts:59-67,87-116`). `PlayedHand.lineUp` gives the seat styles on line-up runs; seat 1 (the user,
  style `null`) gets no records (`src/playtest/policy.ts:58-64`). On all-TAG runs every seat records as TAG
  (`src/playtest/runner.ts:202`).
- Bluff rules and per-style limits: `src/bots/bluff.ts` — `maxBluffOpponents` (`:39-41`), `semiBluffMayRaise`
  (`:45-47`), `needsFoldChance` (`:51-56`), `TIE_EPSILON` (`:59`, not exported), `breakEvenFoldRate` (`:83-88`: added ÷
  (all chips so far + added)), `madeLastPreflopRaise` (`:186-189`), and the rule traces (`:155-276`). Style data:
  `TAG_STYLE` (`src/bots/tag.ts:19`), `MANIAC_STYLE` (`src/bots/maniac.ts:11`), `ROCK_STYLE` (`src/bots/rock.ts:13`),
  `CALLING_STATION_STYLE` (`src/bots/calling-station.ts:16`; no `bluffs` entries). Rock c-bet and river-bluff are
  probability 0 (TASK-16.9 D-3).
- CLI wiring: `BluffCheck` is fed through `onBet` and `add` (`src/playtest/cli.ts:482-511`). The check-mode report
  is `formatStyleReport(…, extraOutside, extraLines)` (`:527-534`). `extraLines` print right after the `Style:`
  lines, and `extraOutside` lines join the Outside block and fail the check (`src/playtest/style-check.ts:186-249`).
  The exit code is 1 when `!stylesPassed` (`cli.ts:560`).
- Locked line-order constraints (TASK-16.9 §3): `Bluff limits: Rock…` directly after `Style: Rock`
  (`tests/playtest/rock-bluff-profile.acceptance.test.ts:203`). `Style check:` is followed by `Bot results:`
  (`check-styles.acceptance.test.ts:226`). The last Mixed spot line is followed by Not judged ×2 and `Style check:`
  (`check-styles-not-judged.acceptance.test.ts:29-34`). Non-check runs have `Bot results:` right after the
  `Style:` lines (`check-styles.acceptance.test.ts:140-147`). The new summary line therefore goes after the limit
  lines in check mode only. Violation lines start with `Bluff audit violation:`, not `Outside band:`, so the locked
  filters on `Outside band:` lines (`rock-bluff-profile.acceptance.test.ts:49-50,191-193`) keep their exact
  expectations.
- **Spec-time prototype** (scratch script over `runPlaytest` with the §5 rules, at `e4da6056`; one run at a time):

  | Run | Hands audited (bluffs) | By style and type | Violations | Time |
  |---|---|---|---|---|
  | Mixed 6-max seed 42, 3,000 hands | 1,195 | Maniac c-bet 545 / semi 167 / river 290; TAG c-bet 89 / semi 49 / river 44; Rock semi 11 | 0 | 6 s |
  | all-TAG 6-max seed 42, 3,000 hands | 497 | TAG c-bet 324 / semi 116 / river 57 | 0 | 3 s |
  | Mixed 6-max seed 42, 100,000 hands | 36,032 | Maniac c-bet 16,421 / semi 5,042 / river 8,277; TAG c-bet 2,980 / semi 1,660 / river 1,271; Rock semi 381 | 0 | 190 s |

  There were 0 record mismatches in every field (break-even within 1e-9), 0 skipped records, 0 invariant
  violations, and 0 value records whose value decision differed from the action. The bots match the rules, so no
  rule mismatch needs a fix.
- Existing code to reuse:
  - `src/playtest/bluff-check.ts` `BluffCheck` → the onBet-buffer / `add(hand)` pattern (`:74-105`).
  - `src/advice/ranges.ts` `classifyCombo` → hand class. `src/bots/bluff.ts` → `maxBluffOpponents`,
    `needsFoldChance`, `semiBluffMayRaise`, `TIE_EPSILON`, `BluffReason`; the four `*_STYLE` exports for
    `bluffs.get(rule)?.probability`. `BLUFF_REASON` (`bluff.ts:9-13`) maps rule → reason; invert it for reason → rule.
  - `src/playtest/style-check.ts` `formatStyleReport` `extraLines` / `extraOutside` → printing and failing.
  - `tests/playtest/rock-bluff-profile.acceptance.test.ts:31-125` → `capture`, `wideBands`, the policy-wrapping
    `DecisionSink` pattern and the hand-count growth loop (copy; test files don't export).
  - `src/bots/bluff.ts` `breakEvenFoldRate`, `checkedThisStreet`, `madeLastPreflopRaise`, `classifyCombo` → used by
    the tests to find injection spots and build traces.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | A new module `src/playtest/bluff-audit.ts`, separate from `bluff-check.ts` (figures) | Extend `BluffCheck` | Keeps the 261-line figures module focused. The audit has its own data (violations). | no | n/a |
| D-2 | Condition names: `record`, `style-rule`, `bluff-type`, `hand-class`, `live-opponents`, `check-raise`, `fold-chance`, `value-decision` (§5) | Free text | The ACs name conditions ("fold-chance", "check-raise", "value-decision"). Stable ids make tests exact. | yes | Q-2: auto-accepted (recommended), not a user decision |
| D-3 | The audit runs on every `--check-styles` run and fails it through `extraOutside` | A new `--audit-bluffs` flag; every run | Q-1 (a). Prototype: 0 violations over 36,032 bluffs (100k Mixed, seed 42), so no existing check-styles run changes exit code. | yes | Q-1: auto-accepted (recommended), not a user decision |

## 5. Design

### Files to create / modify
- `src/playtest/bluff-audit.ts` — new: `auditBluff`, `BluffAudit`, `bluffAuditLines`, `AUDIT_CONDITIONS`.
- `src/playtest/cli.ts` — audit wiring on check runs; help-line clause.
- `src/playtest/runner.ts` — also record a traced decision with a bluff that is not a bet or raise (A-5).
- `src/playtest/bet-record.ts` — `betRecord` throws only for a non-bet/raise action without a bluff; doc comments.
- `src/playtest/bluff-check.ts` — `add` skips records whose action is not a bet or raise.
- `src/bots/bluff.ts` — `export const TIE_EPSILON`.
- `tests/playtest/bluff-audit.acceptance.test.ts` — new: SPEC-01, SPEC-03..SPEC-08.
- `tests/playtest/bluff-audit.test.ts` — new (unit): SPEC-09, SPEC-10.
- `tests/playtest/bet-record.test.ts` — unit: SPEC-11.
- `tests/playtest/cli.test.ts` — help-line strings (SPEC-12).
- `docs/stats/style-stats.md` — bluff-audit paragraph.

### Components, interfaces and data
```ts
// src/playtest/bluff-audit.ts
export const AUDIT_CONDITIONS = ['record', 'style-rule', 'bluff-type', 'hand-class', 'live-opponents',
  'check-raise', 'fold-chance', 'value-decision'] as const;
export type AuditCondition = (typeof AUDIT_CONDITIONS)[number];
export interface AuditViolation {
  readonly hand: number; readonly actionNumber: number; readonly seat: SeatNumber;
  readonly style: StyleName; readonly reason: BluffReason;
  readonly condition: AuditCondition; readonly detail: string;
}
/** [] for a value record; otherwise one entry per broken condition (A-6), in AUDIT_CONDITIONS order. Never throws. */
export function auditBluff(record: BetRecord, hand: PlayedHand): AuditViolation[];
/** `Bluff audit violation: hand <h>, player action <a>, seat <s> <style> <reason>, <condition> condition: <detail>` */
export function auditViolationText(v: AuditViolation): string;
export const MAX_LISTED_AUDIT_VIOLATIONS = 20;
export class BluffAudit {
  readonly onBet: (record: BetRecord) => void;          // buffers the current hand's records
  add(hand: PlayedHand): void;                          // audits them (A-1), clears the buffer either way
  get audited(): number;                                // bluff records audited
  violations(): readonly AuditViolation[];              // run order
}
/** summary: `Bluff audit: <n> bluff(s) audited, <v> violation(s)` (singular for exactly 1);
 *  violations: the first MAX_LISTED texts, then `Bluff audit: <k> more violations not listed` when k > 0. */
export function bluffAuditLines(audit: BluffAudit): { summary: string; violations: string[] };

// src/playtest/cli.ts (run mode)
const audit = new BluffAudit();     // fed in the same onBet / per-hand callback as BluffCheck, only when checking
const auditLines = bluffAuditLines(audit);
formatStyleReport(styles.counts(), styles.mixed(), checking, bands,
  [...judgeBluffBands(…), ...judgeForbiddenBluffs(…), ...(checking ? auditLines.violations : [])],
  [...bluffLimitLines(…), ...(checking ? [auditLines.summary] : [])]);
```

### Rules and algorithms
Let the record be `r`. In the log `L = hand.final.actions`, the player actions are `L` without the `small-blind`
and `big-blind` records. Then `a` = player action number `r.actionNumber`, and `before` = the records of `L` ahead
of `a`.
1. **Record identity** (`record`): `a` exists, `a.seat === r.seat`, `a.street === r.street` and
   `a.type === r.action.type`. For a bet or raise, `a.amount === r.action.amount` too. If any of these fails, emit one
   `record` line (detail `player action <a> not in the hand log` or `<field> recorded <x>, hand log <y>`, with field
   `seat`/`street`/`action`) and stop for this record.
2. **Non-bet bluff** (`value-decision`): if `a.type` is not `bet` or `raise`, emit only
   `value-decision`: `the <reason> rule made a <type>` and stop.
3. **Recompute** from the log: `style` = `hand.lineUp?.[r.seat-1]?.style ?? 'TAG'`. `cls = classifyCombo(holeCards
   of r.seat, final.board.slice(0, {flop:3, turn:4, river:5}[street]))`. `live` = dealt-in players other than r.seat
   with no `fold` in `before`. `bets` = `bet`/`raise` records (and `big-blind` preflop) in `before` on the street.
   `checked` = a `check` by r.seat in `before` on the street. `raiser` = the seat of the last preflop `raise` in `L`,
   or none. `be = a.added / (Σ before.added + a.added)`. Each that differs from the record (`style`, `hand class`,
   `live opponents`, `bets on street`, `checked this street`, `break-even fold rate` beyond 1e-9) emits a `record`
   line: `<field> recorded <x>, hand log <y>`, with the break-even rate as a percentage to 1 decimal. The checks
   below use the log values.
4. **style-rule**: `rule` = the reason's rule (`continuation-bet`, `semi-bluff`, `river-bluff`). Violation when the
   style's `bluffs.get(rule)?.probability ?? 0` is ≤ 0 (`<style> has no <rule> rule`). Also a violation when the
   reason is semi-bluff, the action a raise and `!semiBluffMayRaise(style)` (`<style> never semi-bluff raises`).
5. **bluff-type** (detail `<street> <type> after <bets> bets on the street`; a c-bet adds `, last preflop raise by
   seat <n>` or `, no preflop raise`):
   - continuation-bet bluff: flop, bet, bets 0, raiser = r.seat;
   - semi-bluff: flop or turn, and either (bets 0, bet) or (bets 1, raise);
   - river bluff: river, bet, bets 0.
6. **hand-class**: c-bet needs `air`; semi-bluff needs `draw`; river bluff needs `air` or `draw`. Detail
   `hand class <cls>, needs <air|draw|air or draw>`.
7. **live-opponents**: `live > maxBluffOpponents(styleData)`. Detail `<live> live opponents, at most <max>`.
8. **check-raise**: `checked`. Detail `the seat already checked on the <street>`.
9. **fold-chance**: only c-bet and river bluffs, and only where `needsFoldChance(styleData, rule)`. Violation when
   `r.foldChance === null` (`no fold chance recorded`) or `r.foldChance + TIE_EPSILON < be` (`fold chance <x>%
   below break-even fold rate <y>%`, both `(100 × v).toFixed(1)`).
10. **value-decision**: `r.valueDecision` not in {check, call, fold}. Detail `value decision <type>, must be check,
    call or fold`.

Worked examples (TAG, Mixed seed 42):
- An injected TAG river bet with Air into 3 live opponents, fold chance 1 → one line:
  `Bluff audit violation: hand 56, player action <a>, seat <s> TAG river bluff, live-opponents condition: 3 live opponents, at most 2`.
- The same with 3 live opponents by the Maniac → no line (max 3). A Maniac river bluff with fold chance 0.05 below
  break-even 0.25 → no line (needsFoldChance false). A TAG one → `fold-chance` line.
- A Rock semi-bluff raise → `style-rule` (`Rock never semi-bluff raises`). Any Calling station bluff → `style-rule`
  (`Calling station has no <rule> rule`).

### Error handling and configuration
- `auditBluff` never throws. A record that doesn't fit the log is a `record` violation.
- Help line (`src/playtest/cli.ts:74`): insert, before "; the bands are judged", the clause `, and every recorded
  bluff meets the bluff rules' conditions (REQ-110 audit, listed as Bluff audit violation lines)`
  (Q-2: auto-accepted (recommended), not a user decision).
- No configuration. `MAX_LISTED_AUDIT_VIOLATIONS = 20`.

## 6. Behaviour specification

### SPEC-01: a seeded Mixed check run audits every recorded bluff and reports 0 violations
- Verifies: AC#1, DoD#1
- Behaviour: Given `main('--hands 3000 --seed 42 --lineup mixed --size 6 --check-styles')` with every VPIP/PFR/AGG
  band `[0, 100]` and no bluff bands, and an `onBet` seam collecting every record. When it finishes, Then: exit 0;
  `Invariant violations: 0`; `Style check: passed`; no line starts `Bluff audit violation:`; and exactly one line
  `Bluff audit: <n> bluffs audited, 0 violations` where n = the number of collected records whose reason is not
  `value` and n > 0 (1,195 at spec time; the test does not pin it). The audit line comes directly after the
  `Bluff limits: Rock, …` line. An all-TAG run (`--hands 300 --seed 42 --size 6 --check-styles`, wide bands) also
  prints a `Bluff audit: … 0 violations` line, directly after `Style: TAG, …`, and exits 0.
- Verification: acceptance `tests/playtest/bluff-audit.acceptance.test.ts::AC#1 a Mixed 6-max check run audits every recorded bluff and reports 0 violations`

### SPEC-02: the 100,000-hand Mixed 6-max run passes the audit
- Verifies: AC#1, DoD#4, DoD#5
- Behaviour: Given the real bands, When `npm run -s playtest -- --hands 100000 --seed 42 --lineup mixed --size 6
  --check-styles` runs, Then it exits 0 and prints `Bluff audit: 36032 bluffs audited, 0 violations` (spec-time
  figure; any count > 0 with 0 violations passes) and `Style check: passed`. The figures are recorded in the story
  document. The locked slow test `tests/playtest/rock-bluff-profile.acceptance.test.ts` (same command, exit 0
  required) also covers it (A-8). No 100,000-hand test is added to `npm test`, and `test:slow` is unchanged.
- Verification: command `out=$(npm run -s playtest -- --hands 100000 --seed 42 --lineup mixed --size 6 --check-styles); code=$?; printf '%s\n' "$out" | grep -E '^(Bluff audit|Style check)'; test $code -eq 0`

### SPEC-03: an injected TAG river bluff with 3 live opponents fails the live-opponents condition
- Verifies: AC#2, DoD#1
- Behaviour: Given the Mixed seed-42 check run (wide bands), with a `makePolicy` seam wrapping
  `seatStylesPolicyFactory(seatLineUp('Mixed', 6, 1))`. At the first TAG decision on the river whose value move is
  check, with a legal bet, hand class `air` or `draw` and exactly 3 live opponents, the seam plays the legal bet and
  traces `{action: bet, value: <the check>, bluff: {reason: 'river bluff', foldChance: 1, breakEvenFoldRate:
  breakEvenFoldRate(view, bet)}}`. When the run ends (600 hands, growing by 600 up to 3,000 until injected), Then:
  injected exactly once; exit 1; `Invariant violations: 0`; `Style check: failed`; the `Bluff audit violation:` lines
  are exactly `[Bluff audit violation: hand <h>, player action <a>, seat <s> TAG river bluff, live-opponents
  condition: 3 live opponents, at most 2]`, where h/a/s are the hand, actionNumber and seat of the `onBet` record
  whose `action` is the injected bet object; and the summary ends `, 1 violation`.
- Verification: acceptance `tests/playtest/bluff-audit.acceptance.test.ts::AC#2 an injected TAG river bluff with 3 live opponents names the hand and the live-opponents condition`

### SPEC-04: an injected c-bet bluff with a Pair fails the hand-class condition
- Verifies: AC#2, DoD#1
- Behaviour: As SPEC-03. The spot: the first TAG flop decision with value check, a legal bet, no flop bet yet, TAG
  made the last preflop raise, hand class `pair`, ≤ 2 live opponents. Injected: the bet traced as
  `continuation-bet bluff` with foldChance 1 and the real break-even rate. Then: exit 1 and the only violation line is
  `Bluff audit violation: hand <h>, player action <a>, seat <s> TAG continuation-bet bluff, hand-class condition: hand class pair, needs air`.
- Verification: acceptance `tests/playtest/bluff-audit.acceptance.test.ts::AC#2 an injected c-bet bluff with a Pair hand names the hand and the hand-class condition`

### SPEC-05: an injected pure bluff below its break-even fold rate fails the fold-chance condition
- Verifies: AC#3, DoD#1
- Behaviour: As SPEC-03. The spot: the first TAG river decision with value check, a legal bet, hand class `air` or
  `draw`, ≤ 2 live opponents. Injected: the bet traced as `river bluff` with `foldChance = be / 2` and
  `breakEvenFoldRate = be = breakEvenFoldRate(view, bet)`. Then: exit 1 and the only violation line is
  `Bluff audit violation: hand <h>, player action <a>, seat <s> TAG river bluff, fold-chance condition: fold chance <x>% below break-even fold rate <y>%`,
  with x = `(100 × be / 2).toFixed(1)` and y = `(100 × be).toFixed(1)`. Also, in `tests/playtest/bluff-audit.test.ts`
  (SPEC-09): the same record with `foldChance = be` (tie) gives no line, and a Maniac river bluff with a low fold
  chance gives no line (REQ-110.4 v1.4).
- Verification: acceptance `tests/playtest/bluff-audit.acceptance.test.ts::AC#3 an injected pure bluff below its break-even fold rate names the fold-chance condition`

### SPEC-06: an injected bluff after a check on the same street fails the check-raise condition
- Verifies: AC#4, DoD#1
- Behaviour: As SPEC-03. The spot: the first TAG flop or turn decision where TAG already checked on the street, there
  is exactly one bet on the street, the value move is call or fold, a raise is legal, hand class `draw`, ≤ 2 live
  opponents. Injected: the legal raise traced as `semi-bluff` with the real break-even rate. Then: exit 1 and the only
  violation line is `Bluff audit violation: hand <h>, player action <a>, seat <s> TAG semi-bluff, check-raise condition: the seat already checked on the <flop|turn>`.
- Verification: acceptance `tests/playtest/bluff-audit.acceptance.test.ts::AC#4 an injected bluff after a check on the same street names the check-raise condition`

### SPEC-07: a bluff that replaced a bet, or a bluff rule that called, fails the value-decision condition
- Verifies: AC#5, DoD#1
- Behaviour: (a) As SPEC-03. The spot: the first TAG flop or turn decision with no bet on the street, not checked
  yet, value check, a legal bet, hand class `draw`, ≤ 2 live opponents. Injected: `{action: bet, value: bet (the same
  object), bluff: {reason: 'semi-bluff', breakEvenFoldRate: be}}`. Then: exit 1 and the only violation line ends
  `TAG semi-bluff, value-decision condition: value decision bet, must be check, call or fold`. (b) The spot: the first
  TAG flop or turn decision facing exactly one bet, not checked yet, value call, hand class `draw`, ≤ 2 live
  opponents. Injected: `{action: <the call>, value: <the call>, bluff: {reason: 'semi-bluff', breakEvenFoldRate: 0}}`.
  Then: an `onBet` record exists for the call; exit 1; the only violation line ends `TAG semi-bluff, value-decision
  condition: the semi-bluff rule made a call`; and the `Bluffs: TAG, …` semi-bluff count equals the same run's count
  without the call record (the call is not tallied).
- Verification: acceptance `tests/playtest/bluff-audit.acceptance.test.ts::AC#5 a bluff whose value decision was a bet, or a bluff rule that called, names the value-decision condition`

### SPEC-08: the audit lines print on check runs only, in their place
- Verifies: AC#1, DoD#7
- Behaviour: In `--hands 300 --seed 42 --lineup mixed --size 6 --check-styles` the line after `Bluff limits: Rock, …` is
  `Bluff audit: …`, and the `Bluffs:` block is still followed directly by `Style stats:`. Without `--check-styles` no
  line starts with `Bluff audit` and the last `Style:` line is followed directly by `Bot results:`. A Sit & Go check
  run (`--game sng`, 300 hands, wide bands) prints the audit line with 0 violations.
- Verification: acceptance `tests/playtest/bluff-audit.acceptance.test.ts::the bluff audit line prints on check runs only, after the style and limit lines`

### SPEC-09: auditBluff judges each condition and respects the per-style rules
- Verifies: AC#2, AC#3, AC#4, AC#5
- Behaviour: Records and hands come from an in-process 3,000-hand Mixed seed-42 run (`runPlaytest` with `onBet`),
  with records mutated by spread:
  - a clean record of each reason → `[]`; a `value` record → `[]`;
  - `liveOpponents + 1` → exactly one `record` violation `live opponents recorded <n+1>, hand log <n>`, and the same
    for `handClass`, `betsOnStreet`, `checkedThisStreet`, `breakEvenFoldRate + 0.01` and `style`;
  - `actionNumber` past the log → only `record`, `player action <a> not in the hand log`; `seat` changed → only
    `record`;
  - a real Maniac bluff with 3 live opponents → `[]`; the same with `style: 'TAG'` → `record` (style) +
    `live-opponents`;
  - a Maniac c-bet or river bluff with `foldChance: 0` → `[]`; a TAG one → `fold-chance`; a TAG one with
    `foldChance: null` → `fold-chance` `no fold chance recorded`; a semi-bluff never gets `fold-chance`;
  - a real Rock semi-bluff relabelled `river bluff` → includes `style-rule` `Rock has no river-bluff rule`; a record
    on a Calling station seat → `style-rule`;
  - `valueDecision: 'raise'` → `value-decision`;
  - `BluffAudit` over 25 violating records lists 20 lines plus `Bluff audit: 5 more violations not listed`, and the
    summary says `25 violations`; one violation gives `1 violation`, one bluff `1 bluff audited`.
- Verification: unit `tests/playtest/bluff-audit.test.ts::auditBluff judges each condition and respects the per-style rules`

### SPEC-10: violating hands are not audited
- Verifies: AC#1
- Behaviour: `BluffAudit.add` with a hand whose `violations > 0` (or `final.result === null`) counts nothing, drops
  its buffered records, and leaves the next hand's audit unaffected.
- Verification: unit `tests/playtest/bluff-audit.test.ts::violating hands are not audited`

### SPEC-11: a traced bluff that is not a bet or raise is recorded but not tallied
- Verifies: AC#5
- Behaviour: `betRecord` on a trace whose action is a call and whose bluff is a semi-bluff returns a record with
  `action.type === 'call'` and `reason === 'semi-bluff'`. The same call with `bluff: null` throws
  `RangeError('Not a bet or raise')`. `BluffCheck` fed that call record gives a tally equal to `EMPTY_BLUFF_TALLY`
  for the style.
- Verification: unit `tests/playtest/bet-record.test.ts::a traced bluff that is not a bet or raise is recorded but not tallied`

### SPEC-12: help line
- Verifies: AC#1, DoD#2
- Behaviour: The `--check-styles:` line of `USAGE` equals the §5 text (both expectations in
  `tests/playtest/cli.test.ts`, `:116` and `:635`).
- Verification: unit `tests/playtest/cli.test.ts::rejects every invalid argument with its fixed message`

### SPEC-13: gates, coverage, CI
- Verifies: DoD#2, DoD#3, DoD#8
- Behaviour: `npm run lint`, `npm run typecheck` and `npm test` (golden-spot suite, coverage thresholds in
  `vite.config.ts`) exit 0. Branch CI is green. Run one at a time, never alongside `test:slow` or e2e.
- Verification: command `npm run lint && npm run typecheck && npm test && gh run list --branch doit/TASK-16.10 --limit 1`

### SPEC-14: docs, story document, no UI/storage/network change
- Verifies: DoD#5, DoD#6, DoD#7, DoD#9
- Behaviour: `docs/stats/style-stats.md` gains a "Bluff audit (TASK-16.10, REQ-110)" paragraph. It names the summary
  line, the violation line format, the eight conditions and what each is re-derived from, the 20-line cap, and the
  Maniac fold-chance exception. The story document records the SPEC-02 figures (audited count, 0 violations, style
  lines). No file under `src/ui`, `src/storage`, `src/table` or `src/engine` changes. No review text is added, so
  DoD#6 does not apply. There are no network requests and no stored-format change: bet records are harness-only
  (REQ-110.11), and the locked TASK-16.2 privacy test `tests/playtest/bet-record.acceptance.test.ts:303-313` still
  passes. No bot behaviour changes, so DoD#5 is met by recording the SPEC-02 run.
- Verification: command `git diff --stat main...HEAD -- src/ui src/storage src/table src/engine` prints nothing; manual `backlog doc list --plain` shows the TASK-16.10 document

## 7. Edge cases
- Maniac with 3 live opponents, or with no fold-chance condition: allowed (SPEC-09). 4 live opponents → violation.
- Fold chance exactly at break-even: allowed (A-9, SPEC-05/09).
- Rock semi-bluff raise, Rock c-bet or river bluff, any Calling station bluff: `style-rule` (SPEC-09).
  `judgeForbiddenBluffs` also flags the Rock ones, and both lines print.
- All-in opponents count as live, as in the record and the bots (`bluff.ts:168`).
- A bluff in a hand stopped by an invariant violation: not audited (A-1, SPEC-10).
- A record whose action is missing from the log, or a seat/street/action mismatch: one `record` line (SPEC-09).
- A bluff rule that called or folded: `value-decision` (SPEC-07b).
- Very many violations: capped listing (A-7, SPEC-09).
- A check run with no bluffs at all (e.g. a short heads-up run): `Bluff audit: 0 bluffs audited, 0 violations`.
- Concurrency, permissions, invalid input: N/A. This is in-process harness code with no new input.

## 8. Security considerations
- No new trust boundary, input, dependency, network or storage. The audit reads in-memory harness records and hand
  logs.
- Bet records stay inside `src/playtest` (REQ-110.11). The new module is in `src/playtest`, which the locked privacy
  test allows.
- Randomness: none added. The injection tests wrap the seeded policies, and the audit itself draws nothing.

## 9. Non-functional
- Cost: one `classifyCombo` plus a scan of the hand's actions per bluff (≈ 36k per 100,000 hands). The prototype's
  100,000-hand run took 190 s, against ≈ 187 s without the audit (TASK-16.9 §3), which is within noise. TASK-16.13
  owns the budgets.
- The new tests are fast: ≈ 6 s for the 3,000-hand run and ≈ 1–3 s per injection run. Timeout 240 s, as in TASK-16.9.
  No change to `test:slow`. Coverage thresholds hold (new module fully exercised by SPEC-09/10).

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run -s playtest -- --hands 100000 --seed 42 --lineup mixed --size 6 --check-styles`
- New tests: `tests/playtest/bluff-audit.acceptance.test.ts` → SPEC-01, SPEC-03..SPEC-08 (locked after the first green
  build). `tests/playtest/bluff-audit.test.ts` → SPEC-09, SPEC-10. `tests/playtest/bet-record.test.ts` → SPEC-11.
  `tests/playtest/cli.test.ts` → SPEC-12. The builder confirms with one full `npm test` that no locked test fails.
  Any locked failure is reported, not edited. None is expected (§3 line-order analysis).
- Judge end-to-end (one at a time, foreground):
  1. SPEC-02: the run command → exit 0, `Bluff audit: <n> bluffs audited, 0 violations` with n > 0 (36,032 at spec
     time), `Style check: passed`.
  2. `npm run -s playtest -- --hands 300 --seed 42 --lineup mixed --size 6` (no check) → no `Bluff audit` line.
  3. `npx vitest run tests/playtest/bluff-audit.acceptance.test.ts tests/playtest/bluff-audit.test.ts`.

## 11. Open questions
None. Q-1 (a) and Q-2 were answered in `doit/TASK-16.10/qa.md`: both auto-accepted (recommended), not a user
decision. Q-1: the audit runs inside every `--check-styles` run and violations fail it (exit 1). Q-2: the summary,
violation, overflow and help-clause text are exactly as in §5. Assumptions A-1..A-10 stand as written. The
"unrecorded bluffs" scope concern stays in Not doing (0 measured).

## 12. Clarifications log
See `doit/TASK-16.10/qa.md`.
