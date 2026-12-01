# Spec: TASK-10.19 — Group thousands in every amount on the Report, Statistics and Game Config screens

Status: READY (approved 2026-12-01, autopilot)
Task: TASK-10.19 · Parent/epic: TASK-10 (Read the session report) · Requirements: REQ-060.4 · Dream: limit-holdem-trainer

## 1. Summary
TASK-3.19 added one locale-independent formatter, `src/table/money.ts`, and used it on the Table. The Session
Report and Game Config still build amounts by hand (`$${n}`), so a report reads `+$1240` and
`$600/$1200` instead of `+$1,240` and `$600/$1,200` (REQ-060.4). This story sends every Report and Game Config
amount through `money.ts`. Following Q-1, it also groups the Report's counts (hands, decisions, rebuys, hands
per hour, leak evidence) and the integer part of BB/100. Statistics already groups every amount and count
through `countText` → `groupDigits`. The only Statistics change is BB/100, through the shared `signedTenths`.
This is display only: nothing stored changes.

## 2. Scope
- In scope:
  - `src/table/session-report.ts`:
    - `signedDollars` uses `dollars`.
    - `signedTenths` groups its integer part.
    - `reportView` shows the header limits with `amountText` in the report's unit (dollars for cash, chips for
      a sit-and-go), the header hand count with `groupDigits`, and Rebuys with `groupDigits`.
    - `rateTiles` shows Hands played with `groupDigits`.
    - `hintTile` shows both counts with `groupDigits`.
    - `timeTiles` shows Hands per hour with `groupDigits`.
  - `src/stats/leaks.ts` `leakEvidence`: both counts with `groupDigits` (the evidence line is shown only on the
    Report).
  - `src/ui/config/GameConfigScreen.tsx`: the stake option text and the Buy-in amount via `dollars`.
  - Re-pin one locked e2e assertion and one unlocked unit assertion that pin an ungrouped count (§5 "Test
    re-pins").
  - Docs: `docs/storage/reports.md` (Display rules) and `docs/stats/leaks.md` (evidence example).
  - New tests: one unit file, three SSR acceptance files and one Playwright spec (§10).
- Not doing:
  - **Playtest CLI** (`src/playtest/cli.ts:302-406`, `src/playtest/winrate.ts:123`, `shards.ts`,
    `style-check.ts`, `sng-check.ts`) and the engine invariant messages (`src/engine/invariants.ts`). The task
    description names the CLI, but the ACs name only the three screens (A-1).
  - **Home screen.** The "Last session" card's Hands tile (`src/table/home-snapshot.ts:71`, `String(handsPlayed)`)
    and its stake line (`:84`) are not changed. The resume line (`src/table/table-view.ts:113`) is not changed
    either. The Home BB/100 tile does change, because it reuses the Report's tile value
    (`src/table/home-snapshot.ts:72-74`). See scope concerns (A-2).
  - **Other one-decimal rates:** Major/Minor errors /100, the hint percentage, the Statistics Major-error values,
    target line and G-2 verdict. They keep `toFixed(1)` with no grouping (A-4).
  - The Table screen. TASK-3.19 already covered it.
  - `money.ts` itself: no new export and no change.
  - Stored data: `SessionReport`, `parseSessionReport`, `docs/storage/reports.md` field tables, IndexedDB
    schema and migrations are unchanged (A-6).
  - New timers, on the Table or anywhere else. New dependencies.
  - Layout/CSS changes. A comma adds one narrow glyph per group, and the fit check (SPEC-07) shows whether any
    is needed. If it fails, the builder stops and reports rather than restyling.
- Scope budget: files=12, lines=600

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | The playtest CLI and engine invariant messages keep ungrouped `$1240`. | yes | The ACs name only Report, Statistics and Game Config. REQ-060 is about the PWA's screens ("Compatibility and look"). The CLI is a developer tool, and its output is pinned by many locked playtest tests (e.g. `tests/playtest/cli.test.ts:219-223`, `tests/playtest/games.acceptance.test.ts:21`, `tests/playtest/maniac-report.acceptance.test.ts:42-54`, `tests/playtest/million-strength.acceptance.test.ts:35-99`). Grouping it would re-pin about 15 locked files for no user-visible gain. | Group CLI output too: a separate story with its own re-pin sweep |
| A-2 | The Home screen is out of scope. Its Hands tile stays `String(handsPlayed)`. Its BB/100 tile changes with the Report, because it reuses `reportView`'s value. | yes | The story's title and ACs name three screens. The BB/100 change on Home is a side effect of one shared function, and it is consistent with the Report. | Group Home's Hands tile and resume line here (+2 src files, re-pin `tests/table/home-snapshot*.test.ts` oracles) |
| A-3 | Game Config's in-app stakes stop at $20/$40 (buy-in $800, `src/table/session.ts:66-68`), so nothing on the screen changes today. AC#1's "stake list including amounts of $1,000 or more" is checked by adding a $600/$1,200 stake to `CASH_STAKES` in the test with `vi.mock` (dry-run against today's code: the option renders, `$600 / $1200` and `$24000 (20 big bets)`). | yes | This is the only way to show a ≥ $1,000 stake on the real component without adding a stake to the app. | Export a pure `stakeOptionText` helper and unit-test it (it doesn't exercise the screen) |
| A-4 | Among the one-decimal rates, only BB/100 is grouped. Errors /100 and Statistics Major-error values would need 10+ unhinted Major errors per hand on average to reach 1,000. Hint percentages are at most 100.0. BB/100 reaches 1,000 easily: one $4/$8 hand that wins $400 gives `+5,000.0` (`bbPer100(400, 8, 1)`). | yes | Edge cases are covered only where they can occur. One function (`signedTenths`) covers BB/100 on Report, Statistics and Home. | Group every one-decimal rate with a shared helper |
| A-5 | A sit-and-go report has no chip amount tiles. It shows only the finishing position (`src/table/session-report.ts:392-399`), so AC#3's chips are the header limits. In-app those are always 20/40 (`tableStake` → level 1, `src/table/session.ts:153-155`). The ≥ 1,000 case is checked with a hand-built report at 1,000/2,000, which `parseSessionReport` accepts. | yes | A sit-and-go report shows no other chip amount. | — |
| A-6 | Grouping is display only. Stored fields stay numbers, and nothing parses grouped text back. | yes | Standing rule; `parseSessionReport` validates numbers (`:310-349`). | — |

## 3. Current system
- **Formatter (reuse, do not change).** `src/table/money.ts:7-27`: `groupDigits(n)` (a regex on `String(n)`,
  not the locale; negative numbers are safe because `\B` does not match between `-` and a digit), `dollars(n)`,
  `chips(n)`, `amountText(n, unit)`, `amountUnit(config)`, `type AmountUnit`. `src/stats/trends.ts:6` already
  imports from `../table/money`, so `src/stats` → `src/table/money` is an allowed edge.
- **Report text builders** (`src/table/session-report.ts`):
  - `signedDollars` `:351-355` → `+$1240`.
  - `signedTenths` `:357-361` → `+1234.5`. It is shared with Statistics (`src/stats/trends.ts:9,672-681`).
  - `reportView` `:376-402`: limits `$${smallBet}/$${bigBet}` or `${smallBet}/${bigBet}` (`:378-381`), hands
    `${handsPlayed} hands` (`:382`), Rebuys `String(cash.rebuys)` (`:390`).
  - `rateTiles` `:406-415`: Hands played `String(handsPlayed)` (`:411`).
  - `hintTile` `:418-424`: `${hinted} of ${decisions} …` (`:423`).
  - `timeTiles` `:427-435`: pace `String(pace)` (`:434`). This is TASK-10.11 A-6, "plain integer".
  - All of them are pure and rendered unchanged by `src/ui/report/ReportScreen.tsx:85-129`.
- **Leak evidence.** `src/stats/leaks.ts:309-313` `leakEvidence` → `${errors} of ${decisions} …`. It is used
  only by `sessionLeaks` (`:357`), which is shown on the Report (`src/ui/report/ReportScreen.tsx:47-61`). Home
  reads only `title` (`src/table/home-snapshot.ts:89`).
- **Game Config.** `src/ui/config/GameConfigScreen.tsx:189` option text `$${s.smallBet} / $${s.bigBet}`, `:196`
  Buy-in `$${stack} (${stack / stake.bigBet} big bets)`. A sit-and-go shows no amount (the cash fields are
  hidden, `:201`). `configPrefill` keeps a cash config's stake (`src/table/last-config.ts:111`).
- **Statistics is already grouped** (TASK-11.1 A-7): `countText` → `groupDigits` (`src/stats/trends.ts:609-611`)
  for totals, group labels, session numbers, more-hands messages and the sit-and-go Count column
  (`src/ui/stats/StatisticsScreen.tsx:350`). The style basis uses `groupDigits`
  (`src/stats/style-summary.ts:93`). A dry run of `StatisticsScreen` with a hand-built view showed:
  - grouped: `12,345 hands over 1,234 sessions`, `Hands 1,001–1,500: 4.2`, `Session 1,234, 12 Nov 2026: …`,
    the row `Hands 1,001–1,500 | 2.5 | 1,234`, `6-max · last 1,000 hands`;
  - still ungrouped: BB/100 `Cash hands 1,001–1,500: +1234.5` and `+5000.0`. This is the only ungrouped
    Statistics text.
- **Tests.** Vitest renders with `renderToString` and strips `<!-- -->` (e.g. `tests/ui/report-time.acceptance.test.tsx:31`,
  `tests/stats/bb100.acceptance.test.tsx:63`). Playwright seeds stored reports with `seedStoredReports`
  (`e2e/support/hand-records.ts:123`) and opens them from Home's "Last session" → "Open session report"
  (`e2e/report-time.spec.ts:36-39,170-176`). That spec is the pattern for the 1280×720 default and wide-font
  fit check (`e2e/report-time.spec.ts:24-28,154-200`). Axe: `expectNoSeriousAxeViolations` (`e2e/support/axe.ts:10`).
- Existing code to reuse:
  - `src/table/money.ts` → `groupDigits`, `dollars`, `amountText`, `type AmountUnit`. No new formatter.
  - `src/table/session-report.ts` `signedTenths` → stays the single BB/100 text function (Report, Home,
    Statistics).
  - `src/stats/trends.ts` `totalsLine`, `src/stats/style-summary.ts` `styleBlock` → build the Statistics test
    view (no stored records needed).
  - `e2e/report-time.spec.ts:24-28` `FONTS` and `:180-195` → the fit-check pattern (copy, don't import a spec).
  - `e2e/support/hand-records.ts` `seedStoredReports`; `e2e/support/axe.ts` `expectNoSeriousAxeViolations`.

### Locked-test sweep (done for this spec)
Method:
1. Listed every `locked_tests` path in `doit/*/state.json`.
2. Scanned every test and e2e file that mentions report, statistics, config or leaks for string literals that
   hold a 4+ digit number without a comma.
3. Scanned for pure 4+ digit string literals.
4. Opened each test that renders `ReportScreen`, `StatisticsScreen`, `GameConfigScreen`, `HomeScreen` or calls
   `reportView`, `rateTiles`, `hintTile`, `timeTiles`, `signedDollars`, `signedTenths` or `leakEvidence`.

Findings:
- `e2e/report-time.spec.ts:168` — **LOCKED, owner TASK-10.11.** It pins pace `'1000'` for a 9,999-hand,
  10 h report. Under Q-1 (a) or (b) this must become `'1,000'`.
- `tests/table/session-report-errors.test.ts:76` — not locked (owner TASK-10.4 unit test). It pins Hands
  played `'1500'`. Under Q-1 (a) or (b) this must become `'1,500'`.
- No other test needs an edit. Each of the following was opened and checked:
  - Report, cash and sit-and-go: `tests/ui/report-*.acceptance.test.tsx`,
    `tests/table/session-report*.ts`, `tests/storage/session-end-*.acceptance.test.ts` (≤ 200 hands, ≤ 50-hand
    decision counts), `e2e/session-report.spec.ts:207` (hands ≤ 214), `e2e/report-finish.spec.ts:39`
    (`20/40 · 47 hands`), `e2e/report-*.spec.ts`.
  - Sit-and-go, no `$`: `tests/ui/sit-and-go-no-dollar.acceptance.test.tsx:113-121`. It stays true.
  - BB/100 oracles: `tests/stats/bb100.acceptance.test.tsx:114` and
    `tests/stats/bb100-tampered.acceptance.test.tsx:42,85`. Both build ungrouped text, but every value they
    produce is below 1,000; the dry run gave `+22.7` for the tampered case. `tests/stats/trend-grouping.acceptance.test.tsx:374`
    uses `signedTenths` itself.
  - Home: `tests/table/home-snapshot*.test.ts` (Hands tile unchanged; BB/100 compared with `reportView`),
    `e2e/home-snapshot*.spec.ts`.
  - Game Config: `tests/ui/game-config-*.acceptance.test.tsx`, `e2e/stake-choice.spec.ts` (all stakes
    < $1,000, so the text is unchanged).
  - Statistics: `tests/stats/*.acceptance.test.tsx`, `tests/ui/statistics*.acceptance.test.tsx`,
    `e2e/statistics*.spec.ts` (already grouped).
  - Not affected: `tests/ui/english-copy.acceptance.test.tsx` (Table only). The visual baselines
    `e2e/table.visual.spec.ts` and `e2e/cards.visual.spec.ts` are Table and cards only; no Report, Statistics
    or Config baseline exists. The playtest CLI golden files are out of scope (A-1).

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | Reuse `money.ts` (`groupDigits`, `dollars`, `amountText`) everywhere. `signedTenths` groups its integer part inline. No new module or export. | A `groupedTenths` export in `money.ts` | Only one caller needs decimal grouping. | no | n/a |
| D-2 | The Report groups counts as well as money: header hand count, Hands played, Rebuys, hint counts, leak evidence counts and Hands per hour. It also groups BB/100's integer part. This reverses TASK-10.11 A-6 ("pace is a plain integer"). Q-1 = (a). | (b), (c) | AC#2 already holds Statistics to "every amount and count", and Statistics reads `1,840 hands over 9 sessions`. The same session would then read `1240 hands` on the Report. REQ-060.4 asks for separators "throughout". | yes | Approved by Q-1 (autopilot, 2026-12-01) |
| D-3 | The report's unit is `gameType === 'cash' ? 'dollars' : 'chips'`, inline in `reportView`. `amountUnit(config)` needs a `SessionConfig`, and a report has none. | Build a fake config for `amountUnit` | It is the same rule as `amountUnit` (`src/table/money.ts:25-27`), applied to the report's own `gameType`. | no | n/a |
| D-4 | Game Config's Buy-in keeps `(${stack / stake.bigBet} big bets)` as is. | `groupDigits` it | The value is always 20 (`buyIn` = 20 × big bet). | no | n/a |

## 5. Design

### Files to create / modify
- `src/table/session-report.ts` — `signedDollars`, `signedTenths`, `reportView`, `rateTiles`, `hintTile`,
  `timeTiles` via `money.ts`. Import `{ amountText, dollars, groupDigits, type AmountUnit } from './money'`.
  Update the doc comments' examples.
- `src/stats/leaks.ts` — `leakEvidence` via `groupDigits` (import from `../table/money`).
- `src/ui/config/GameConfigScreen.tsx` — option text and Buy-in amount via `dollars`.
- `tests/table/session-report-grouping.test.ts` — new unit tests (SPEC-05).
- `tests/ui/report-money.acceptance.test.tsx` — new (SPEC-01, SPEC-02).
- `tests/ui/game-config-money.acceptance.test.tsx` — new (SPEC-03).
- `tests/ui/statistics-money.acceptance.test.tsx` — new (SPEC-04).
- `e2e/report-money.spec.ts` — new Playwright spec (SPEC-06, SPEC-07).
- `e2e/report-time.spec.ts` — `:168` re-pin (LOCKED, TASK-10.11; §"Test re-pins").
- `tests/table/session-report-errors.test.ts` — `:76` re-pin (unlocked).
- `docs/storage/reports.md` — Display rules `:73`, `:123`, `:137-140`: amounts and counts are grouped.
- `docs/stats/leaks.md` — `:80-81`: counts are grouped (`1,240 of 1,500 flop calls graded as errors`).

### Components, interfaces and data
No signature changes. Every function keeps its name, inputs and output type; only the text changes.
```ts
// src/table/session-report.ts
export function signedDollars(amount: number): string;   // 0 → '$0'; else sign + dollars(|amount|)
export function signedTenths(value: number): string;     // 0 → '0.0'; else sign + grouped integer part + '.' + tenth
// src/stats/leaks.ts
export function leakEvidence(count: CategoryCount): string; // `${groupDigits(errors)} of ${groupDigits(decisions)} ${evidenceName} graded as errors`
```

### Rules and algorithms
- `signedDollars`: 0 → `$0`; 46 → `+$46`; -40 → `-$40`; 999 → `+$999`; 1240 → `+$1,240`; -1240 → `-$1,240`;
  -160160 → `-$160,160`; 1234560 → `+$1,234,560`.
- `signedTenths(v)`: 0 → `0.0`. Otherwise sign (`+` or `-`), then `[int, tenth] = Math.abs(v).toFixed(1).split('.')`,
  then `${groupDigits(Number(int))}.${tenth}`. Examples: 2.7 → `+2.7`; -5 → `-5.0`; 999.9 → `+999.9`;
  1234.5 → `+1,234.5`; -1500 → `-1,500.0`; 5000 → `+5,000.0`; -1614.5 → `-1,614.5`; -0.1 → `-0.1`.
- `reportView`:
  - unit = `'dollars'` for cash, else `'chips'`;
  - limits = `${amountText(smallBet, unit)}/${amountText(bigBet, unit)}`;
  - hands = `1 hand` when `handsPlayed === 1`, else `${groupDigits(handsPlayed)} hands`;
  - Rebuys = `groupDigits(cash.rebuys)`.

  Examples: `Cash · 6 players · $4/$8 · 214 hands` (unchanged); `Cash · 6 players · $600/$1,200 · 1,240 hands`;
  `Sit-and-go · 6 players · 20/40 · 47 hands` (unchanged); `Sit-and-go · 6 players · 1,000/2,000 · 1,240 hands`.
- `rateTiles` Hands played = `groupDigits(handsPlayed)` (`1,240`). `hintTile` value =
  `${groupDigits(hinted)} of ${groupDigits(decisions)} ${noun} (${pct}%)` (`1,240 of 1,500 decisions (82.7%)`).
  `timeTiles` pace = `groupDigits(pace)` (`1,240`; 9,999 hands in 10 h → `1,000`).
- Game Config: option `${dollars(s.smallBet)} / ${dollars(s.bigBet)}` (`$4 / $8` unchanged, `$600 / $1,200`).
  Buy-in `${dollars(stack)} (${stack / stake.bigBet} big bets)` (`$160 (20 big bets)` unchanged,
  `$24,000 (20 big bets)`).

### Test re-pins (Q-1 = a)
- `e2e/report-time.spec.ts:168` (LOCKED, owner TASK-10.11): change `'1000'` to `'1,000'`. No other change.
  Already unlocked under TASK-10.11 by the orchestrator. The builder must not run unlock.
- `tests/table/session-report-errors.test.ts:76` (unlocked): `'1500'` → `'1,500'`.
- Any other existing test that fails because of grouped text: stop and report. Do not edit it.

### Error handling and configuration
None. The functions are pure, with no new settings and no new error paths. Inputs are the same validated whole
numbers and tenths as today (`parseSessionReport`, `bbPer100`).

## 6. Behaviour specification

### SPEC-01: A cash report reads every amount and count with thousands separators
- Verifies: AC#1
- Behaviour: Given a hand-built cash `SessionReport` that `parseSessionReport` accepts:
  - sessionId `'a'.repeat(32)`, 6 players, stake `{smallBet: 600, bigBet: 1200}`, handsPlayed 1240;
  - cash `{buyIn: 24000, rebuys: 0, finalStack: 25240, result: 1240, bbPer100: 0.1}`;
  - playingMs 3,600,000, errors `{major: 1, minor: 2}`, hints `{hinted: 1240, decisions: 1500}`;
  - leakCounts `[{category: 'flop-facing-a-bet-call', decisions: 1500, errors: 1240, major: 1000}]`.

  When `ReportScreen` renders it, Then:
  - the header line is exactly `Cash · 6 players · $600/$1,200 · 1,240 hands`;
  - the `<dt>`/`<dd>` pairs are exactly Result `+$1,240`, BB/100 `+0.1`, Rebuys `0`, Hands played `1,240`,
    Major errors /100 `0.1`, Minor errors /100 `0.2`, Hints used `1,240 of 1,500 decisions (82.7%)`, Playing
    time `1 h 0 min`, Hands per hour `1,240`;
  - the leak evidence is `1,240 of 1,500 flop calls graded as errors`;
  - the visible text (tags stripped) contains no run of 4 or more digits (`/\d{4}/` does not match).

  A second report, after a big loss: stake `{4, 8}`, handsPlayed 1240, cash
  `{buyIn: 160, rebuys: 1000, finalStack: 0, result: -160160, bbPer100: -1614.5}`. Its tiles read Result
  `-$160,160`, BB/100 `-1,614.5`, Rebuys `1,000`. A third report: stake `{4, 8}`, handsPlayed 1, cash
  `{buyIn: 160, rebuys: 0, finalStack: 560, result: 400, bbPer100: 5000}`. Its tiles read Result `+$400`,
  BB/100 `+5,000.0`, and its header ends `· $4/$8 · 1 hand`.
- Verification: acceptance `tests/ui/report-money.acceptance.test.tsx::a cash report groups every amount and count`

### SPEC-02: A sit-and-go report groups chips and shows no $
- Verifies: AC#3
- Behaviour: Given a hand-built sit-and-go report that `parseSessionReport` accepts: 6 players, stake
  `{smallBet: 1000, bigBet: 2000}`, handsPlayed 1240, cash `null`, finishingPosition 2, playingMs 3,600,000.
  When `ReportScreen` renders it, Then:
  - the header line is exactly `Sit-and-go · 6 players · 1,000/2,000 · 1,240 hands`;
  - the Result tile reads `2nd of 6`;
  - Hands per hour reads `1,240`;
  - the HTML contains no `$`, and its visible text has no `/\d{4}/` run.

  The in-app case is unchanged: a hand-built sit-and-go report at stake `{20, 40}` with 47 hands and
  finishingPosition 3 (the shape of `e2e/report-finish.spec.ts:39`) reads `Sit-and-go · 6 players · 20/40 · 47 hands`
  and has no `$`.
- Verification: acceptance `tests/ui/report-money.acceptance.test.tsx::a sit-and-go report groups chips with no dollar sign`

### SPEC-03: Game Config's stake list and buy-in are grouped
- Verifies: AC#1
- Behaviour: Given `CASH_STAKES` extended in the test with `{smallBet: 600, bigBet: 1200}` (`vi.mock` of
  `src/table/session` spreading the real module; dry-run confirmed it reaches the screen), and `GameConfigScreen`
  rendered with `{...DEFAULT_SESSION_CONFIG, stake: {smallBet: 600, bigBet: 1200}}`. When it renders, Then:
  - the stake `<option>` texts are exactly `$2 / $4`, `$3 / $6`, `$4 / $8`, `$6 / $12`, `$10 / $20`,
    `$20 / $40`, `$600 / $1,200`, with the last one selected;
  - the Buy-in `<dd>` is exactly `$24,000 (20 big bets)`;
  - the HTML contains no `$` followed by 4 or more digits (`/\$\d{4}/` does not match).

  With `DEFAULT_SESSION_CONFIG`, the Buy-in reads `$160 (20 big bets)`. A sit-and-go config shows no Buy-in row
  and no `$`.
- Verification: acceptance `tests/ui/game-config-money.acceptance.test.tsx::the stake list and buy-in read with thousands separators`

### SPEC-04: Statistics groups every amount and count the same way as the Table
- Verifies: AC#2
- Behaviour: Given a hand-built `StatisticsView`:
  - hands 12345, sessions 1234, totals `totalsLine(12345, 1234)`;
  - Major points `{1001–1500, 4.2}` and `{1501–2000, 3.1}`;
  - BB/100 points `{1001–1500, 1234.5}` and `{1501–2000, -1500}`;
  - g2Target null;
  - sitAndGo rows `{1001–1500, count 1234, average 2.5}` and `{1501–2000, count 0, average null}`;
  - style `{kind: 'block', block: styleBlock('6-max', counts, 1000)}`.

  When `StatisticsScreen` renders it, Then:
  - `.stats-totals` is `12,345 hands over 1,234 sessions`;
  - the point titles are exactly `Hands 1,001–1,500: 4.2`, `Hands 1,501–2,000: 3.1`,
    `Cash hands 1,001–1,500: +1,234.5`, `Cash hands 1,501–2,000: -1,500.0`;
  - the BB/100 chart's `aria-label` ends `: +1,234.5, -1,500.0`;
  - the sit-and-go rows read `Hands 1,001–1,500 | 2.5 | 1,234` and `Hands 1,501–2,000 | — | 0`;
  - the style basis is `6-max · last 1,000 hands`.

  The same view with Session grouping, a Major point `{group: {kind: 'session', number: 1234, day: '2026-11-12'}, majorPer100: 0}`
  and a BB/100 point with the same group and `bb100: 5000`, has the titles `Session 1,234, 12 Nov 2026: 0.0` and
  `Session 1,234, 12 Nov 2026: +5,000.0`. In both renders, the visible text plus every `<title>` and
  `aria-label`, after removing day texts (`/\b\d{1,2} [A-Z][a-z]{2} \d{4}\b/`), has no `/\d{4}/` run. Each
  grouped string equals what `groupDigits` gives, e.g. `countText(1234) === groupDigits(1234)`.
- Verification: acceptance `tests/ui/statistics-money.acceptance.test.tsx::statistics groups every amount and count`

### SPEC-05: Text rules and edges
- Verifies: AC#1, AC#2, AC#3
- Behaviour: Given the pure text functions, When they are called with the values below, Then they return exactly:
  - `signedDollars`, `signedTenths`, `reportView` and Game Config text give exactly the §5 "Rules" examples.
  - `rateTiles` of a 1,500-hand report: Hands played `1,500`.
  - `hintTile` `{hinted: 1, decisions: 1}` → `1 of 1 decision (100.0%)` (unchanged).
  - `timeTiles` of 9,999 hands in 36,000,000 ms → pace `1,000`; of 300 hands in 5,400,000 ms → `200`.
  - `leakEvidence` of `{flop-facing-a-bet-call, 1500, 1240, 0}` → `1,240 of 1,500 flop calls graded as errors`;
    of `{…, 10, 4, 0}` → `4 of 10 flop calls graded as errors`.
  - With `Number.prototype.toLocaleString` and `Intl.NumberFormat` stubbed to German output (`1.240`), the
    results are unchanged. This is the TASK-3.19 SPEC-04 technique; setting `LANG` is not enough.
- Verification: unit `tests/table/session-report-grouping.test.ts::report text groups thousands without reading the locale`

### SPEC-06: In the browser, a big stored report reads grouped (Chromium and WebKit)
- Verifies: AC#1, AC#3
- Behaviour: Given, in a fresh browser context, exactly one stored cash report seeded with `seedStoredReports`:
  - stake `{600, 1200}`, handsPlayed 12345;
  - cash `{buyIn: 24000, rebuys: 1000, finalStack: 25258560, result: 1234560, bbPer100: 8.3}`;
  - playingMs 36,000,000, errors `{major: 1, minor: 2}`, hints `{hinted: 12345, decisions: 123456}`;
  - leakCounts `[{category: 'flop-facing-a-bet-call', decisions: 123456, errors: 61728, major: 1}]`.

  When Home's "Open session report" is clicked, Then:
  - the header line reads `Cash · 6 players · $600/$1,200 · 12,345 hands`;
  - Result `+$1,234,560`, BB/100 `+8.3`, Rebuys `1,000`, Hands played `12,345`;
  - Hints used `12,345 of 123,456 decisions (10.0%)`, Hands per hour `1,235`;
  - the leak evidence `61,728 of 123,456 flop calls graded as errors`;
  - axe reports no serious violation, and every request is same-origin.

  A second fresh context with one sit-and-go report (stake `{1000, 2000}`, 1,240 hands, finishingPosition 2)
  shows the header `Sit-and-go · 6 players · 1,000/2,000 · 1,240 hands`, and the `main` text contains no `$`.
- Verification: acceptance `e2e/report-money.spec.ts::a big stored report reads with thousands separators`

### SPEC-07: The grouped report fits at 1280×720 with default and wide fonts
- Verifies: AC#1
- Behaviour: Given the SPEC-06 cash report at a 1280×720 viewport, When it is opened with the default fonts and
  again with the wide-font stand-in (`* { font-family: Verdana, "DejaVu Sans", sans-serif !important; }`, as in
  `e2e/report-time.spec.ts:24-28`) after `document.fonts.ready`, Then:
  - `scrollWidth − clientWidth` of the document is ≤ 0;
  - every `.report-kpis dd` and `.report-leak-evidence` has `scrollWidth − clientWidth ≤ 1`;
  - the header line is not clipped either (`scrollWidth − clientWidth ≤ 1`).
- Verification: acceptance `e2e/report-money.spec.ts::the grouped report fits at 1280 x 720 with default and wide fonts`

### SPEC-08: No regressions; single formatter
- Verifies: AC#1, AC#2, AC#3
- Behaviour: `npm test`, `npm run lint`, `npm run typecheck` and the full `npm run e2e` pass. The only edits to
  existing tests are the two re-pins in §5. `git grep -nE '\$\$\{' -- src/table/session-report.ts src/ui/config/GameConfigScreen.tsx`
  prints nothing, and `src/stats/leaks.ts` contains no `${count.errors} of ${count.decisions}`. No file outside
  `money.ts` defines a thousands regex.
- Verification: command `npm test && npm run lint && npm run typecheck && npm run e2e`

## 7. Edge cases
- 0 and boundaries: `$0`, `0.0`, `+$999`, `+999.9` and `999` stay ungrouped; 1,000 is the first grouped value
  (SPEC-05).
- Negative amounts and rates: the sign stays outside the grouping (`-$1,240`, `-1,500.0`) (SPEC-01, SPEC-05).
- Singular forms are unchanged: `1 hand`, `1 of 1 decision` (SPEC-01, SPEC-05).
- Millions: `+$1,234,560` (SPEC-06).
- Sit-and-go: no `$` anywhere on the report (SPEC-02, SPEC-06).
- Locale: the output does not depend on the browser or machine locale (SPEC-05).
- Old stored reports (no `playingMs`, `errors` or `hints`): the same tiles are absent as before. Only the
  text of the present ones changes (unchanged code paths; existing `tests/ui/report-*.acceptance` stay green,
  SPEC-08).
- Invalid input, concurrency, interruption, permissions: N/A. These are pure text functions over validated
  numbers, with no I/O.

## 8. Security considerations
- Trust boundaries: stored reports are parsed by the unchanged `parseSessionReport`. The formatter's input is
  numbers only, and React escapes the text output. No HTML sink.
- ReDoS: `groupDigits`'s regex is bounded by `String(n)` of a safe integer (≤ 16 digits).
- No new dependencies, secrets, logging or randomness.

## 9. Non-functional
- Layout: no horizontal scroll and no clipped tile at 1280×720 with default and wide fonts (REQ-060.1, SPEC-07).
- Performance: there is no measurable change (a few string operations per render), so no speed test is added
  and nothing joins the slow group.
- No new timers on the Table or anywhere else.

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run build && npm run preview`, then `npx playwright test e2e/report-money.spec.ts` (seeds a big report and opens it from Home); or play a session at http://localhost:4173, click "Leave table" and read the Session report
- New tests:
  - `tests/ui/report-money.acceptance.test.tsx` → SPEC-01, SPEC-02.
  - `tests/ui/game-config-money.acceptance.test.tsx` → SPEC-03.
  - `tests/ui/statistics-money.acceptance.test.tsx` → SPEC-04.
  - `tests/table/session-report-grouping.test.ts` → SPEC-05.
  - `e2e/report-money.spec.ts` → SPEC-06, SPEC-07 (Chromium and WebKit; default group, not slow).
- End-to-end scenario for the Judge:
  1. Build and preview.
  2. In Playwright, seed the SPEC-06 cash report into a fresh context, open Home, click "Open session report",
     and read the header, tiles and leak line.
  3. Repeat with the wide-font style.
  4. Seed the sit-and-go report and confirm `1,000/2,000` with no `$`.
  5. Open Statistics on any seeded data and confirm that totals still read grouped.
  6. Open New game and confirm the stake list `$2 / $4 … $20 / $40` and Buy-in `$160 (20 big bets)` are
     unchanged.

## 11. Open questions
- None. Q-1 answered (a): counts and BB/100 grouped (see `doit/TASK-10.19/qa.md`).

## 12. Clarifications log
See `doit/TASK-10.19/qa.md`.
