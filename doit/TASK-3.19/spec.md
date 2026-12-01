# Spec: TASK-3.19 — Read every amount as US dollars in English

Status: READY (approved 2026-11-29, autopilot)
Task: TASK-3.19 · Parent/epic: TASK-3 (Play hands at the table) · Requirements: REQ-060.4 · Dream: limit-holdem-trainer

## 1. Summary
Every amount on the Table screen is printed today as `$` followed by bare digits (`$1240`). This holds even in a
sit-and-go, where stacks read `$1500` although the game is played in chips. This story adds one locale-independent
amount formatter and routes every Table-screen amount through it. Cash amounts then read `$1,240`, and sit-and-go
amounts are plain chips with no `$`. The story also adds an English copy list: a test fixture of every visible
label and accessible name on the Table screen at each street and in the bust dialog. A test checks the rendered
screen against that list.

## 2. Scope
- In scope:
  - New `src/table/money.ts`: digit grouping, dollars, chips and unit-aware amount text (§5).
  - Use it for every amount the Table screen shows. That covers the header limits, the seat stack, "This
    street", the action line, the pot and pot lines, the action-bar labels, the hand result (win text and pot
    text), the bust dialog's rebuy amount, and the review panel's "You won/lost". Each uses the table's unit:
    chips for a sit-and-go, dollars otherwise.
  - `src/stats/trends.ts` `countText` delegates to the new grouping function, so only one implementation
    exists.
  - New scenes (AC#1, AC#2, sit-and-go deal) in the shared scenarios and the e2e harness.
  - The English copy list fixture and its acceptance test (AC#3).
  - Edit to one existing locked e2e assertion (Q-1 = a, §5 "Locked-test edits").
- Not doing:
  - Other screens: Game Config (stake list, buy-in), Home resume line, Report, Statistics, CLI/playtest output.
    The only shared helper they reach is `limitsText`, used by Home's resume line. Its amounts stay below
    1,000, so its text is unchanged.
  - Removing `$` from the review panel in a sit-and-go. `review.ts` calls `actionLabel` with no unit, so it
    stays dollars, as today. The amounts only gain separators. See scope concerns.
  - The hint card, review panel, seat stats panel and Leave-now dialog in the copy list (A-3).
  - Localisation or i18n machinery. The app is English-only. No `Intl`/`toLocaleString`.
  - Any change to `src/engine`, `src/bots`, `src/advice`.
- Scope budget: files=17, lines=650

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | The grouping is an own regex on `String(n)` (comma every three digits), not `Intl.NumberFormat`/`toLocaleString`. | yes | Output can't depend on the machine or browser locale (CI is Linux, users are on macOS). Same choice as TASK-11.1 A-7 (`src/stats/trends.ts:537-540`). | `Intl.NumberFormat('en-US')` (locale data is bundled in the engine, so it's still deterministic but heavier to reason about) |
| A-2 | Amounts are non-negative safe integers (engine invariant). The formatter does not validate them. `resultText` already passes `-net` for losses (`src/table/review.ts:200-203`). | yes | No reachable negative or fractional amount at the table. | Throw RangeError on bad input |
| A-3 | "Every visible label and accessible name" covers the Table screen as rendered by default at each street: header, felt, seats, action row, hand result, Deal next/Continue. It also covers the bust dialog. Hint card, review panel, stats panel and Leave-now dialog are excluded. They are opened panels or dialogs with their own owner tests and their own English copy. | yes | Keeps the list to what AC#3 names and reduces churn when those panels change. | Include every panel and dialog (much larger list; review/hint copy is long, generated explanation text) |
| A-4 | The copy list is a set of templates with typed placeholders (`{amount}`, `{name}`, `{card}`, …), not a literal snapshot per street. Each scene declares the entry ids it must show. | yes | It still catches any unknown or non-English string and any missing label. A new label costs one list entry, so future Table stories (like TASK-3.14–3.17) don't rewrite whole snapshots. | Literal aria snapshot per street (`ariaSnapshot()`), exact but rewritten by every Table change |
| A-5 | The copy check runs in Vitest on `renderToString` output: text runs plus `aria-label` values. Every accessible name on this screen is either an `aria-label` or the element's own text (the Speed radiogroup's `aria-labelledby` points at the "Speed" text). The Playwright part of DoD#7 is the money-format e2e spec, with axe. | yes | Deterministic and fast. It matches how every existing Table acceptance test reads markup (`tests/ui/table.acceptance.test.tsx:13-21`). | Playwright `ariaSnapshot()` per scene |

## 3. Current system
- Amount sites, all `$${n}` with no grouping:
  - `src/ui/table/Table.tsx:140` ("This street"), `:181` and `:217` (seat stacks), `:412` (`Pot $n`).
  - `src/table/table-view.ts:67` (`limitsText`, already unit-aware), `:85-97` (`lastActionText`), `:191`
    (`potLines` text).
  - `src/table/action-bar.ts:33-34` (`money`, already unit-aware: chips print `String(amount)`. The `:15`
    comment says no separator, which comes from TASK-3.7 D-4/Q-2).
  - `src/table/hand-result.ts:119` (`winText`), `:163` (`potText`).
  - `src/ui/table/BustDialog.tsx:29` (rebuy amount, cash only, shown at `src/ui/table/Table.tsx:488`).
  - `src/table/review.ts:201-202` (`resultText`).
- Sit-and-go defect: the seat stack, "This street", the pot, the pot lines, the action line and the win text
  ignore the game type. A sit-and-go at the table therefore shows `$1500`. Only the action bar
  (`src/table/action-bar.ts:78-81`), the hint (`src/table/hint.ts:125`) and the header (`limitsText`) use chips
  today. The e2e `e2e/game-type-choice.spec.ts:95` only checks `toContainText('1500')`.
- Chip amounts at the table reach 1,000+ in every sit-and-go (1,500 starting chips, `src/table/session.ts:129-141`).
  Cash amounts reach 1,000+ only when a stack grows (max buy-in $800, `src/table/session.ts:57-64`). No existing
  Table test asserts a 4-digit amount (`grep -rnE '\$[0-9]{4,}' tests e2e` matches only CLI/engine tests).
- Tests: Vitest renders with `renderToString` and reads `data-part` spans. Scenarios live in
  `tests/support/table-scenarios.ts`: `PREFLOP_DECISION` (:158), `FLOP_BET`, `TURN_DECISION` (:160), `RIVER` and
  `SHOWDOWN` (:148), `withFinalStacks` (:245), plus `seatSession`/`dealHand`. Playwright scenes are registered in
  `e2e/support/table-scenes.tsx:40-58` and typed in `e2e/support/table-harness-bundle.ts:293-314`, and opened
  with `openTableScene`. Axe: `expectNoSeriousAxeViolations` (`e2e/support/axe.ts`). Projects are Chromium and
  WebKit at 1280 x 720 (`playwright.config.ts:13-16`).
- Existing code to reuse:
  - `src/stats/trends.ts:538` `countText` → its regex becomes `groupDigits` in `money.ts`. `countText`
    delegates to it. (`trends.ts` already imports from `src/table`, so `src/table` must not import `trends`.)
  - `src/table/action-bar.ts:16` `AmountUnit` → moves to `money.ts` and is re-exported from `action-bar.ts`
    (tests import it from there: `tests/table/action-bar-limits.acceptance.test.ts:16`).
  - `src/bots/lineup.ts:7` `BOT_NAMES`, `src/ui/cards/card-art.ts:21-23` `SUIT_NAMES`/`RANK_NAMES`,
    `src/table/session.ts:189` `BOT_STYLES`, `src/ui/speed-labels.ts` → the copy list uses literal English text,
    not imports (D-3).
  - `tests/ui/bust-dialog.acceptance.test.tsx:21-35` → the render pattern for the bust scene (`BUST` stacks,
    `withFinalStacks`).

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | One module `src/table/money.ts` (UI-free) owns amount text. `TableViewModel` gains `unit: AmountUnit`. Table.tsx formats seat stack, "This street" and pot with `amountText(n, model.unit)`. | Pre-formatted `stackText`/`potText` fields on the model | Smallest change to the model shape. Numbers stay numbers for tests that read `.stack`/`.pot`. | no | n/a |
| D-2 | Unit rule: `gameType === 'sit-and-go'` → chips, otherwise dollars. This is the same rule as `userActionBar`. It is exported once as `amountUnit(config)` and reused by action-bar, hint, table-view and hand-result. | Keep the three copies | One rule, one place. | no | n/a |
| D-3 | The copy list holds literal English strings and patterns. It never imports app constants. | Build the list from `BOT_STYLES`, `SPEED_LABELS`, … | A list derived from the code can't catch a wrong word in the code. | no | n/a |
| D-4 | Chips grouping: sit-and-go chip amounts use thousands separators (`1,500`, `Raise to 1,200`), no `$`. | Plain digits `1500` (TASK-3.7 D-4/Q-2) | User-visible text. It reverses TASK-3.7 D-4 (Q-2, auto-accepted), whose rationale was "match every existing money label". | yes | Approved by Q-1 (autopilot, 2026-11-29) |

## 5. Design

### Files to create / modify
- `src/table/money.ts` — new: `AmountUnit`, `groupDigits`, `dollars`, `chips`, `amountText`, `amountUnit`.
- `src/table/table-view.ts` — `limitsText`, `lastActionText(record, unit = 'dollars')`,
  `potLines(view, handOver, unit = 'dollars')`, `actionLine` passes unit, model field `unit`.
- `src/table/action-bar.ts` — `money` → `amountText`. Re-export `AmountUnit`. `userActionBar` uses `amountUnit`.
  Fix the `:15` comment.
- `src/table/hint.ts` — `:125` uses `amountUnit(table.config)` (one line).
- `src/table/hand-result.ts` — `winText`/`potText` via `amountText(…, amountUnit(table.config))`.
- `src/table/review.ts` — `resultText` uses `dollars`.
- `src/ui/table/Table.tsx` — seat stack (both seat kinds), "This street", `Pot` via `amountText(n, model.unit)`.
  `SeatMarkers` receives the unit.
- `src/ui/table/BustDialog.tsx` — `Rebuy for ${dollars(amount)}`.
- `src/stats/trends.ts` — `countText(n)` returns `groupDigits(n)`.
- `tests/support/table-scenarios.ts` — add `BIG_POT`, `BIG_BLIND_999`, `SIT_AND_GO_DEALT`.
- `e2e/support/table-scenes.tsx`, `e2e/support/table-harness-bundle.ts` — register scenes `big-pot`,
  `big-blind-999`, `sit-and-go-dealt`.
- `tests/table/money.test.ts` — new unit tests.
- `tests/ui/money-format.acceptance.test.tsx` — new (AC#1, AC#2, chips).
- `tests/ui/table-copy.ts` — new: the English copy list fixture (no test runner imports).
- `tests/ui/english-copy.acceptance.test.tsx` — new (AC#3).
- `e2e/money-format.spec.ts` — new (DoD#7, DoD#8).
- `e2e/game-type-choice.spec.ts` — `:95` (locked; Q-1 = a).

### Components, interfaces and data
```ts
// src/table/money.ts
export type AmountUnit = 'dollars' | 'chips';
export function groupDigits(n: number): string;          // String(n).replace(/\B(?=(\d{3})+$)/g, ',')
export function dollars(n: number): string;              // `$${groupDigits(n)}`
export function chips(n: number): string;                // groupDigits(n) (Q-1 = a)
export function amountText(n: number, unit: AmountUnit): string;
export function amountUnit(config: SessionConfig): AmountUnit; // 'chips' iff sit-and-go
```
`money.ts` imports only the `SessionConfig` type from `./session`. Nothing from `src/ui` or `src/stats`.

### Rules and algorithms
- `dollars`: 0 → `$0`, 4 → `$4`, 999 → `$999`, 1000 → `$1,000`, 1240 → `$1,240`, 12500 → `$12,500`,
  1000000 → `$1,000,000`.
- `chips` (Q-1 = a): 20 → `20`, 1500 → `1,500`, 1200 → `1,200`.
- Sit-and-go at the table, after the deal: seats 3, 4, 5, 6 stack `1,500`, seat 1 `1,490`, seat 2 `1,480`.
  Seat 2 action `Big blind 20` and `This street 20`, `Pot 30`, header `Sit-and-go · 6 players · 20/40 · Hand #1`.
  The rendered table contains no `$`.

### English copy list (`tests/ui/table-copy.ts`)
Exports `TABLE_COPY: Record<CopyId, string>` (templates), `copyPattern(template, ctx): RegExp` (anchored
`^…$`), and `SCENE_COPY: Record<Scene, readonly CopyId[]>` (ids each scene must show).

Placeholders. `ctx` is built from the rendered `TableState`:
- `{amount}` — cash: `\$(0|[1-9]\d{0,2}(,\d{3})*)`; sit-and-go: the same without `\$`.
  `{dollars}` is always the cash form. `{int}`: `\d+`.
- `{name}` — exact alternation of the table's seat names (bots plus `You`).
- `{game}` `Cash|Sit-and-go`. `{position}` `Small blind|Big blind|Button|Cutoff|Hijack|Under the gun( \+\d)?`.
  `{style}` `TAG|Calling station|Maniac|Rock`. `{potLabel}` `Main pot|Side pot( \d)?`.
- `{card}` `(Two|Three|Four|Five|Six|Seven|Eight|Nine|Ten|Jack|Queen|King|Ace) of (clubs|diamonds|hearts|spades)`.
- `{hand}` — `{Rank} high | Pair of {ranks} | Two pair, {ranks} and {ranks} | Three of a kind, {ranks} |
  Straight | Flush | Full house, {ranks} over {ranks} | Four of a kind, {ranks} | Straight flush`, with
  ranks `twos…aces` (`src/table/hand-result.ts:61-63`).

| id | template(s) |
|---|---|
| heading | `TLH Trainer` |
| header | `{game} · {int} players · {amount}/{amount} · Hand #{int}` |
| speed / rapid / realistic | `Speed` / `Rapid` / `Realistic` |
| home / leave | `Home` / `Leave table` |
| table / board / seats / pots | `Table` / `Board` / `Seats` / `Pots` |
| pot / pot-line | `Pot {amount}` / `{potLabel} {amount}` |
| seat-name / separator / position | `{name}` / `·` / `{position}` |
| stack-label / stack / style | `Stack` / `{amount}` / `{style}` |
| stats | `{name}'s stats` |
| dealer-mark / dealer | `D` / `Dealer button` |
| to-act / street | `To act` / `This street {amount}` |
| action-line | `Small blind {amount}`, `Big blind {amount}`, `Folded`, `Checked`, `Called {amount}`, `Bet {amount}`, `Raised to {amount}`, `Waiting` |
| your-cards / card / face-down | `Your cards` / `{card}` / `Face-down card` |
| your-actions | `Your actions` |
| action-button | `Fold`, `Check`, `Call`, `Raise`, `Call {amount}`, `Call all-in {amount}`, `Bet {amount}`, `Bet all-in {amount}`, `Raise to {amount}`, `Raise all-in to {amount}` |
| hint | `Hint`, `Hide hint` |
| result / winners / pot-winners | `Hand over` / `Winners` / `Pot winners` |
| win | `You win {amount}`, `{name} wins {amount}` |
| pot-win-line | `({name} wins|You win) {amount}(, ({name} wins|You win) {amount})*` |
| shown-hands / shows / hand-name | `Shown hands` / `You show`, `{name} shows` / `{hand}` |
| shown-cards | `Your shown cards`, `{name}'s cards` |
| deal-next | `Deal next hand`, `Continue` |
| bust-title / bust-text / rebuy | `Out of chips` / `Your stack is $0. Rebuy for {dollars} to keep playing, or leave the table.` / `Rebuy` |

Scenes (all rendered with `TableView` and `onHome`, `onSpeedChange`, `onHint`, `onRebuy`, `onDealNext` set to
no-ops):
- `seated` = `seatSession()`, plus `renderToString(<TableScreen config={DEFAULT_SESSION_CONFIG} />)` for
  `heading`.
- `preflop` = `PREFLOP_DECISION`, `flop` = `FLOP_BET`, `turn` = `TURN_DECISION`, `river` = `RIVER`.
- `showdown` = `SHOWDOWN` with `review={{ entries: [], open: false }}`.
- `bust` = `withFinalStacks([160, 222, 160, 160, 0, 165])` with `review={null}`.

`SCENE_COPY`. BASE = header, speed, rapid, realistic, home, leave, table, board, seats, pot, seat-name,
separator, position, stack-label, stack, style, stats, dealer-mark, dealer.
- seated: BASE + heading.
- preflop, flop: BASE + action-line, street, to-act, your-cards, card, face-down, your-actions, action-button,
  hint.
- turn, river: BASE + action-line, to-act, your-cards, card, face-down, your-actions, action-button, hint.
- showdown: BASE + action-line, your-cards, card, face-down, your-actions, action-button, hint, result, winners,
  win, shown-hands, shows, hand-name, shown-cards, deal-next.
- bust: BASE + action-line, your-cards, card, face-down, your-actions, action-button, hint, result, winners,
  win, hand-name, shown-cards, bust-title, bust-text, rebuy.

Extraction (in the test). From the HTML: remove `<!-- -->`. Collect every `aria-label="…"` value. Then collect
every text run between tags (drop `<style>`/`<script>` bodies), HTML-unescaped (`&#x27;` `&amp;` `&quot;` `&lt;`
`&gt;`), trimmed, non-empty. Both kinds are "strings".

Maintenance rule (written as the fixture's header comment): a story that adds or renames Table-screen copy adds
or edits one `TABLE_COPY` entry. If the label shows by default, it also adds the id to the scenes that show it.

### Locked-test edits
- Q-1 = (a): `e2e/game-type-choice.spec.ts:95` (owner TASK-2.4, last edited TASK-2.8): change
  `toContainText('1500')` to `toHaveText('1,500')`. No other existing test asserts a 4-digit Table amount or a
  sit-and-go `$`. The builder must stop and report if the suite shows any other.
- The orchestrator runs the unlock before build:
  `python3 /Users/gregwhite/.claude/skills/doit/scripts/doit.py unlock TASK-2.4 e2e/game-type-choice.spec.ts --reason "TASK-3.19 Q-1: sit-and-go chips grouped, 1500 -> 1,500"`.
  The file is in `doit/TASK-2.4/state.json` locked_tests only (TASK-2.8 does not lock it). The builder must not run unlock.

### Error handling and configuration
None new. No settings. Formatting is pure.

## 6. Behaviour specification

### SPEC-01: Cash stack and pot read with thousands separators
- Verifies: AC#1, DoD#1
- Behaviour: Given `BIG_POT`: a cash table (default config) whose hand is `createHand` with stakes
  `{smallBlind: 2500, bigBlind: 5000, smallBet: 5000, bigBet: 10000}`, button 6, stacks 20000 except seat 4 at
  1240, fixed deck, after `3:call`. When `TableView` renders it, Then seat 4's `[data-part="stack"]` reads
  exactly `$1,240` and the pot paragraph reads exactly `Pot $12,500`.
- Verification: acceptance `tests/ui/money-format.acceptance.test.tsx::a $1,240 stack and a $12,500 pot read with thousands separators`

### SPEC-02: A $999 bet and a $1,000 stack
- Verifies: AC#2, DoD#1
- Behaviour: Given `BIG_BLIND_999`: stakes `{500, 999, 999, 1998}`, button 6, stacks 5000 except seat 2 at 1999
  and seat 5 (user) at 1000, after `3:fold 4:fold`. When rendered, Then seat 2's stack reads `$1,000`, seat 2
  shows `This street $999` and `Big blind $999`, the user's stack reads `$1,000`, and the action buttons are
  exactly `Fold`, `Call $999`, `Raise all-in to $1,000`.
- Verification: acceptance `tests/ui/money-format.acceptance.test.tsx::a $999 bet and a $1,000 stack read as $999 and $1,000`

### SPEC-03: Sit-and-go amounts are chips with no $
- Verifies: AC#1, AC#2
- Behaviour: Given `SIT_AND_GO_DEALT` = `dealHand(seatSession({ gameType: 'sit-and-go' }), SCENARIO_CODE)`.
  When rendered, Then the stacks read `1,490`, `1,480`, `1,500`, `1,500`, `1,500` for seats 1, 2, 3, 4, 6 and
  `1,500` for the user. Seat 2 shows `Big blind 20` and `This street 20`, the pot reads
  `Pot 30`, and the whole HTML contains no `$`. `KINGS_SHOWDOWN` with its config replaced by `resolveSessionConfig({ gameType: 'sit-and-go' })`
  renders the win text `Ben wins 122`, with no `$`.
- Verification: acceptance `tests/ui/money-format.acceptance.test.tsx::sit-and-go amounts are chips with no dollar sign`

### SPEC-04: Formatter rules
- Verifies: AC#1, AC#2
- Behaviour: `dollars`: 0→`$0`, 4→`$4`, 999→`$999`, 1000→`$1,000`, 1240→`$1,240`, 12500→`$12,500`,
  1000000→`$1,000,000`. `chips` per §5. `amountText(n,'dollars') === dollars(n)`,
  `amountText(n,'chips') === chips(n)`. `amountUnit` returns chips for a sit-and-go config and dollars for cash.
  `countText(1500) === '1,500'` (unchanged). The result is the same with `process.env.LANG`/`LC_ALL` set to
  `de_DE.UTF-8` (the formatter never reads the locale).
- Verification: unit `tests/table/money.test.ts::formats dollars and chips without reading the locale`

### SPEC-05: Other Table amounts use the formatter
- Verifies: AC#1, AC#2
- Behaviour: `lastActionText` of a 1200 raise → `Raised to $1,200`, with `'chips'` → `Raised to 1,200`. `resultText(1240)` →
  `You won $1,240`, `resultText(-1240)` → `You lost $1,240`. BustDialog with amount 1600 says `Rebuy for $1,600`.
  `actionLabel({type:'bet',amount:1000})` → `Bet $1,000`.
- Verification: unit `tests/table/money.test.ts::every table amount site groups thousands`

### SPEC-06: Table screen copy matches the English copy list
- Verifies: AC#3, DoD#1
- Behaviour: Given each scene in §5 (seated, preflop, flop, turn, river, showdown, bust). When its strings are
  extracted, Then every string matches at least one `TABLE_COPY` template, and the failure message lists each
  unmatched string verbatim. Every id in `SCENE_COPY[scene]` is matched by at least one string, and the failure
  lists each missing id. The bust scene's strings include `Out of chips` and
  `Your stack is $0. Rebuy for $160 to keep playing, or leave the table.`
- Verification: acceptance `tests/ui/english-copy.acceptance.test.tsx::every Table screen label and accessible name is in the English copy list`

### SPEC-07: The copy check catches foreign, unformatted and missing copy
- Verifies: AC#3
- Behaviour: Given the `flop` scene's extracted strings. When `Pot $30` is replaced by `Bote $30`, or
  `Leave table` by `Quitter la table`, or a stack by `$1240`, Then the check reports that exact string as
  unmatched. When the `Your actions` label is removed, Then the check reports `your-actions` missing.
- Verification: acceptance `tests/ui/english-copy.acceptance.test.tsx::the copy check rejects other languages, ungrouped amounts and missing labels`

### SPEC-08: Browser flow in Chromium and WebKit, axe clean, no network
- Verifies: AC#1, AC#2, DoD#7, DoD#8
- Behaviour: In each project, `openTableScene` `big-pot` shows seat 4 stack `$1,240` and the text `Pot $12,500`.
  `big-blind-999` shows `This street $999`, the user stack `$1,000` and the button `Call $999`.
  `sit-and-go-dealt` shows seat 3 stack `1,500` and no element whose text contains `$`. Each
  scene passes `expectNoSeriousAxeViolations`. No `http(s)` request leaves the page (the harness uses
  `setContent`).
- Verification: acceptance `e2e/money-format.spec.ts::amounts read as grouped dollars or plain chips, axe clean`

### SPEC-09: Quality gates
- Verifies: DoD#2, DoD#3, DoD#4, DoD#5, DoD#6, DoD#9, DoD#10, DoD#11, DoD#12
- Behaviour: `npm run lint`, `npm run typecheck` and `npm test` exit 0. Coverage thresholds hold. `money.ts`
  imports nothing from `src/ui`. DoD#3, #6, #9 and #12 don't apply: no golden spots, no engine/bots/advice
  change, no strategy content, no new screen. CI is green on the branch. The story doc is published.
- Verification: command `npm run lint && npm run typecheck && npm test`

## 7. Edge cases
- 0 → `$0` (bust dialog text, empty pot): SPEC-04, SPEC-06 (bust).
- Boundary 999/1000: SPEC-02, SPEC-04. Millions: SPEC-04.
- Sit-and-go (no `$`): SPEC-03, SPEC-08.
- Negative or fractional amounts: N/A, the engine produces none (A-2).
- Locale of the machine: SPEC-04.
- Concurrency, permissions, dependency failure: N/A (pure formatting).

## 8. Security considerations
No new input, storage, network or dependency. Names are rendered by React (escaped) as before. N/A otherwise.

## 9. Non-functional
- No measurable cost. Formatting is O(digits) per render. No slow-group test is needed.
- `money-format.spec.ts` opens three harness scenes. Target under 10 s per project, in the normal e2e run.

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run e2e -- e2e/money-format.spec.ts e2e/game-type-choice.spec.ts` (and `npm run dev`, then
  start a sit-and-go: stacks read `1,500` with no `$`)
- New tests: `tests/table/money.test.ts` → SPEC-04, SPEC-05. `tests/ui/money-format.acceptance.test.tsx` →
  SPEC-01–03. `tests/ui/english-copy.acceptance.test.tsx` (+ `tests/ui/table-copy.ts`) → SPEC-06, SPEC-07.
  `e2e/money-format.spec.ts` → SPEC-08.
- Judge scenario: run the e2e spec in both projects. Then in `npm run dev`, start a cash game and confirm stacks
  read `$160` and pot `Pot $6`. Start a sit-and-go and confirm `1,500` stacks, `Pot 30` and action buttons with
  no `$`.

## 11. Open questions
None. Q-1 answered (a) — see `doit/TASK-3.19/qa.md`.

## 12. Clarifications log
See `doit/TASK-3.19/qa.md`.
