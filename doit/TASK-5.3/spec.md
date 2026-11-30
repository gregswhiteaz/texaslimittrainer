# Spec: TASK-5.3 — Read every sit-and-go chip amount without a $ sign

Status: READY
Task: TASK-5.3 · Parent/epic: TASK-5 · Requirements: REQ-008 (REQ-008.7) · Dream: limit-holdem-trainer

## 1. Summary
A sit-and-go is played in tournament chips, so every amount it shows must be a plain grouped number such as
`1,460`, with no `$`. TASK-3.19 already routes the Table screen through one game-type-aware formatter
(`src/table/money.ts`). The only screen that still prints `$` in a sit-and-go is the Hand Review panel. Its
move texts call `actionLabel` with no unit, and its header result always uses `dollars()`. This story passes
the session's unit through the review code. It also adds tests that pin the whole sit-and-go sweep: the Table,
the action log, the bet chips, the hint card, the Hand Review panel and the Session Report. A matching set of
cash checks confirms that cash games keep `$`.

## 2. Scope
- In scope:
  - `src/table/review.ts`: `resultText`, `reviewSummary` and `storedReviewEntries` take an optional
    `unit: AmountUnit` (default `'dollars'`). The review's move texts and result text use it.
  - `src/ui/table/Table.tsx`: the live table passes `amountUnit(table.config)` to `reviewSummary` (in
    `reviewHeader`) and to `storedReviewEntries` (in `Table`'s `onHandGraded`).
  - New test scenarios: one flop-bet hand per game type, sit-and-go and cash.
  - New acceptance tests: AC#1–#4 and #6 as component renders, AC#5 as a seeded 50-hand sweep, plus one
    Playwright flow (Chromium and WebKit, with axe).
- Not doing:
  - No change to `money.ts`, `action-bar.ts`, `action-log.ts`, `table-view.ts`, `hand-result.ts` or `hint.ts`.
    These are already unit-aware (§3).
  - No change to `reviewEntries` / `userReviewEntries` (`review.ts:79-109`). Only tests call them, and their
    texts never reach the screen (the panel reads `storedReviewEntries`, `Table.tsx:633`).
  - No rename of the `W$SD` stat label (`src/stats/healthy-ranges.ts:20`). It is a stat name, not money (D-2).
  - No change to cash-only texts: the Game Config stake and buy-in (`GameConfigScreen.tsx:189,196`), the Bust
    dialog (`BustDialog.tsx:30`, shown only for cash at `Table.tsx:572`), the Home cash line
    (`home-snapshot.ts:75`), the report's cash Result tile (`session-report.ts:326-329,362`), and the playtest
    CLI and invariant messages (`src/playtest/cli.ts`, `src/engine/invariants.ts`: developer output, not a
    screen).
  - No sit-and-go level schedule (TASK-5.4). The AC#1 scene builds a hand directly at level-3 stakes (A-1).
  - No change to the advice explanation templates. They contain no amounts, only percentages
    (`src/advice/explanations.ts:131-143`).
- Scope budget: files=7, lines=460

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | The AC#1 scene ("flop, Ben has 1,460 and bet 40") is a hand built directly at REQ-008.2 level-3 stakes (blinds 20/40, bets 40/80) under a sit-and-go config. Ben starts with 1,540 and everyone else with 1,500. The engine schedule has level 1 only (`src/engine/sit-and-go.ts:6-9`), where a flop bet is 20. | yes | Only a level whose small bet is 40 can make "Bet 40" on the flop. Tests already build hands at chosen stakes (`stakedTable`, `tests/support/table-scenarios.ts:434-451`). | Use a level-1 turn bet of 40 (the AC says flop); use "Raised to 40" |
| A-2 | The AC#5 sweep picks the user's move as the recommended move (the same advice as the hint), so the user plays postflop and survives. The test asserts exactly 50 hands were played. The builder pins a replay-code seed that reaches 50 hands with the sit-and-go not over and records it in a comment. | yes | A preflop-only folder would never open a review (`opensReview`, `review.ts:41-45`). A calling station risks busting before hand 50. | Always check/call; play until the sit-and-go ends |
| A-3 | The sweep checks the rendered HTML string, attributes included, not just visible text. In the Session Report it first removes the literal `W$SD`. | yes | Screen-reader labels are user-facing too. This matches the existing chips check (`tests/ui/money-format.acceptance.test.tsx:66`). | Check textContent only |
| A-4 | The sweep runs in the default suite with a 120 s test timeout, not in the slow group. It is a correctness check at the size the AC names, not a speed or scale check. The builder reports the measured local time in the build notes. If it is over 20 s, the builder raises it as a finding and does not shrink the run silently. | yes | Standing rule: only speed/scale checks are opt-in. Estimate: about 150 graded decisions at ≤ 30 ms each, plus about 1,500 renders at 1–3 ms each, so roughly 5–10 s. | Gate it behind TLH_SLOW_TESTS=1 and keep a 10-hand default |
| A-5 | `Table` reads the unit for `onHandGraded` from a ref that follows `table.config`, the same pattern as `externalRef` (`Table.tsx:618-624`). This keeps the callback stable. | yes | The callback is created before `useTableSession` returns `table` and must not change between renders (`Table.tsx:617`). | Give `CompletedHand` a `unit` field (it is copied into stored records, so it is a wider change); store decisions and build entries at render time |

## 3. Current system
- TypeScript strict + React 19, Vite, Vitest (node environment, `vite.config.ts:10-12`), Playwright in Chromium and
  WebKit (`playwright.config.ts:13-15`). Component tests render with `react-dom/server` `renderToString`
  (`tests/ui/money-format.acceptance.test.tsx:15`).
- The formatter (TASK-3.19): `src/table/money.ts:4-27` has `AmountUnit`, `groupDigits`, `dollars`, `chips`,
  `amountText(n, unit)` and `amountUnit(config)` (sit-and-go → chips).
- Already unit-aware in a sit-and-go (codebase sweep):
  - Seat stack, street amount, bet chips, won chips, pot: `src/ui/table/Table.tsx:165,170,179,230,266,476`.
  - Last action: `src/table/table-view.ts:95-110` (unit from `tableView`, `:239`).
  - Header limits: `limitsText`, `src/table/table-view.ts:76-80`.
  - Side pot lines: `src/table/table-view.ts:210-218`.
  - Action bar: `src/table/action-bar.ts:32-46,78-81`.
  - Action log, including the street pot line: `src/table/action-log.ts:93,110,135`.
  - Result lines: `src/table/hand-result.ts:119-123,167`.
  - Hint card action: `src/table/hint.ts:126-128`. Its equity numbers are percentages
    (`src/advice/explain.ts:25-27`).
  - Session Report header limits: plain for a sit-and-go (`src/table/session-report.ts:352-355`). Its Result
    tile is the finishing position (`:363-372`).
  - Home snapshot line: `$` only for cash (`src/table/home-snapshot.ts:74-75`).
  - Statistics: the results chart is cash-only (`src/stats/trends.ts:10`). No `$` literal in
    `src/ui/stats/StatisticsScreen.tsx`.
  - Sit-and-go end (TASK-5.7): no table message. The Session Report opens instead (`src/table/session.ts:663`),
    and the Bust dialog is cash-only (`Table.tsx:572`).
- The gap (TASK-3.19 judge J-1-02):
  - `src/table/review.ts:164-165`: `actionLabel(decision.action)` and `actionLabel(decision.recommended)` have
    no unit, so they fall back to dollars (`action-bar.ts:34`).
  - `src/table/review.ts:201-205`: `resultText` always uses `dollars`.
  - Callers: `reviewHeader` (`Table.tsx:343-351`) and `onHandGraded` (`Table.tsx:632-638`).
- `CompletedHand` has no config or game type (`src/table/session.ts:843-862`), so the unit must come from the
  caller.
- The only `$` left in sit-and-go screen text after the fix is the stat label `W$SD`
  (`src/stats/healthy-ranges.ts:20`). It appears in the Session Report style section. TASK-5.7 already treats
  it as the only `$` on the report (`e2e/sit-and-go-finish.spec.ts:97-103`). The Table's opponent-stats panel
  shows VPIP, PFR and Aggression only (`src/table/opponent-stats.ts:38-46`).
- Existing code to reuse:
  - `src/table/money.ts` → `amountUnit`, `amountText`, `AmountUnit` (no new formatter).
  - `src/table/action-bar.ts` → `actionLabel(action, { unit })`.
  - `tests/support/table-scenarios.ts` → `fixedDeck`, `play`, the `userTableAfter` loop (`:395-430`) and the
    `stakedTable` pattern (`:434-451`). Also `REVIEW_DECK` (`:515-525`, user Ah 9s, Ben Kd 7c, board
    Ks 9d 4c 2h 6s) and `SCENARIO_CODE`.
  - `src/table/hand-record.ts:208-211` → `decisionRecord(decision)`, which grades a decision into its stored entry.
    `:217` → `handRecord(hand, meta, decisions)`.
  - `src/table/session-record.ts:135` → `sessionRecord(table, meta)`. `src/table/session-report.ts:159` →
    `sessionReport(session, endedAt, records)` (as the app does, `src/storage/hand-store.ts:206-210`).
  - Session driving: `seatSession`, `dealHand`, `nextStep`, `stepBot`, `applyUserAction`, `userActions`,
    `completedHand`, `nextHand`, `sitAndGoOver` (`src/table/session.ts`), and `replayCodeFromWords`.
  - Advice: `recommend(view, userAdviceOptions())` (`src/advice/recommend.ts:26,42`) and `hintCard(rec, view,
    table)` (`src/table/hint.ts:125`).
  - Render pattern: `seatHtml`, `part` and `potOf` in `tests/ui/money-format.acceptance.test.tsx:18-28` (copy
    them; that file is locked).
  - e2e: `checkOrCall`, `enabledActions`, `handOver` (`e2e/support/table-locators.ts`),
    `installPausedClock`, `runUntil` and `axeWithPausedClock` (`e2e/support/paused-clock.ts`),
    `stubSeatingWords`, and the replay-code pin and app-opening pattern of `e2e/review.spec.ts:47-86`.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | The review functions take the unit as a trailing optional parameter, defaulting to `'dollars'`. Callers that know the config pass `amountUnit(table.config)`. | Pass the whole config; derive the unit from `CompletedHand` | This matches `lastActionText(record, unit = 'dollars')` and `actionBar(view, unit = 'dollars')`. Every existing cash caller and test is unchanged. | no | n/a |
| D-2 | "No `$` anywhere" (AC#5) means no `$` after the stat label `W$SD` is removed. `W$SD` stays as is. | Rename it (e.g. "WSD"); hide it in a sit-and-go | It is the standard poker stat name (won money at showdown), not an amount. TASK-5.7 set this precedent (`e2e/sit-and-go-finish.spec.ts:98`). Renaming would change locked report and stats tests (`tests/ui/report-style.acceptance.test.tsx:65,106`, `tests/stats/healthy-ranges.acceptance.test.ts:177`). | no | n/a |

## 5. Design

### Files to create / modify
- `src/table/review.ts` — modify: add the `unit` parameter to `resultText`, `reviewSummary` and
  `storedReviewEntries`, and import `amountText` / `AmountUnit` instead of `dollars`.
- `src/ui/table/Table.tsx` — modify: pass `amountUnit(table.config)` in `reviewHeader` and, through a ref, in
  `onHandGraded`.
- `tests/support/table-scenarios.ts` — modify: add `flopBetTable(game)` and `flopBetFinished(game)` (below).
- `tests/ui/sit-and-go-chips.acceptance.test.tsx` — new: AC#1–#4 (sit-and-go) and AC#6 (cash).
- `tests/ui/sit-and-go-no-dollar.acceptance.test.tsx` — new: the AC#5 50-hand sweep.
- `tests/table/money.test.ts` — modify (unit, not locked): `resultText` and `storedReviewEntries` in chips.
- `e2e/sit-and-go-chips.spec.ts` — new: a sit-and-go hand in the real app, with the review panel open; no `$`, axe
  clean, no outside requests.

### Components, interfaces and data
```ts
// src/table/review.ts
export function resultText(net: number, unit: AmountUnit = 'dollars'): string;
//   net > 0 → `You won ${amountText(net, unit)}`; net < 0 → `You lost ${amountText(-net, unit)}`; 0 → 'You broke even'
export function reviewSummary(hand: CompletedHand, handNumber: number, unit: AmountUnit = 'dollars'): ReviewSummary;
//   resultText: resultText(net, unit); everything else unchanged
export function storedReviewEntries(
  hand: CompletedHand,
  decisions: readonly HandRecordDecision[],
  unit: AmountUnit = 'dollars',
): readonly StoredReviewEntry[];
//   userActionText: actionLabel(decision.action, { unit }); adviceText: actionLabel(decision.recommended, { unit });
//   same RangeError as today; nothing else changes
```
- `Table.tsx`:
  - `reviewHeader(table)` calls `reviewSummary(hand, table.handNumber, amountUnit(table.config))`.
  - `Table` keeps `unitRef = useRef<AmountUnit>(…)`, updated from `table.config` after `useTableSession` returns
    (an effect, or the existing ref-sync effect). `onHandGraded` calls
    `storedReviewEntries(hand, decisions, unitRef.current)`. Its dependency list stays `[]`.
- Test scenarios (`tests/support/table-scenarios.ts`), with `game: 'sit-and-go' | 'cash'`:
  - `flopBetTable(game)`: button 6, deck `fixedDeck(REVIEW_DECK)`, user seat 5.
    - sit-and-go: `resolveSessionConfig({ gameType: 'sit-and-go' })`, stakes
      `{ smallBlind: 20, bigBlind: 40, smallBet: 40, bigBet: 80 }`, stacks 1,500 except Ben (seat 2) 1,540.
    - cash: the default $4/$8 config, stakes `stakesFor({ smallBet: 4, bigBet: 8 })`, stacks 160 except Ben 154.
    - Moves `3:fold 4:fold 5:call 6:fold 1:call 2:check 1:check 2:bet`. The user's moves go through
      `applyUserAction`, so `userDecisions` is recorded, as in `userTableAfter`.
    - Result: on the flop, Ben has bet one small bet and it is the user's turn.
  - `flopBetFinished(game)`: `flopBetTable(game)` continued with `5:call 1:fold 2:check 5:check 2:check 5:check`,
    to a showdown that Ben wins (kings against nines). The table has its result.

### Rules and algorithms
- Worked values (pot = pots + street contributions, `table-view.ts:194-198`):

| Moment | Sit-and-go (level-3 scene) | Cash $4/$8 |
|---|---|---|
| Ben's stack after his flop bet | `1,460` | `$146` |
| Ben's street amount / bet chips | `40` | `$4` |
| Ben's last action | `Bet 40` | `Bet $4` |
| Pot | `Pot 160` | `Pot $16` |
| Action bar | `Fold`, `Call 40`, `Raise to 80` | `Fold`, `Call $4`, `Raise to $8` |
| Log blinds | `Ava posts small blind 20`, `Ben posts big blind 40` | `Ava posts small blind $2`, `Ben posts big blind $4` |
| Log flop bet | `Ben bets 40` | `Ben bets $4` |
| Review moves (preflop, flop, turn, river) | `Call 40`, `Call 40`, `Check`, `Check` | `Call $4`, `Call $4`, `Check`, `Check` |
| Review result | `You lost 80` | `You lost $8` |

- The AC#2 wording example ("posts small blind 10") is level 1. The level-1 form is checked by
  `logEntries(…, 'chips')` on `SIT_AND_GO_DEALT` (blinds 10/20). That table is already in the scenarios
  (`table-scenarios.ts:469-472`).
- AC#5 sweep algorithm:
  1. Start from `seatSession({ gameType: 'sit-and-go' })`. For hand h = 1..50, `dealHand` with the pinned seed
     code for h.
  2. Until `nextStep` is `'done'`:
     - On `'bot'`, call `stepBot`.
     - On `'user'`, compute `rec = recommend(view, userAdviceOptions())`, render `TableView` with
       `hint={{ status: 'ready', card: hintCard(rec, view, table) }}`, then `applyUserAction(table, rec.move)`.
     - After every action, render `TableView` (no hint).
  3. At the result, `hand = completedHand(table)` and `decisions = hand.userDecisions.map(decisionRecord)`.
     Render `TableView` with `review={{ entries: storedReviewEntries(hand, decisions, 'chips'), open: true }}`
     whenever `opensReview(hand)`. Keep `handRecord(hand, meta, decisions)`.
  4. Then `nextHand`.
  5. After hand 50, build `sessionReport(sessionRecord(table, meta), endedAt, records)` and render
     `<ReportScreen report={…} />`.
  6. Every render's HTML (for the report, with `W$SD` removed first) must not contain `$`.
  7. The test also asserts that 50 hands were played, that the sit-and-go is not over, that at least one review
     panel and one hint card were rendered, and that at least one rendered stack is ≥ 1,000 shown with a
     comma (so grouping is exercised).

### Error handling and configuration
- No new errors. `storedReviewEntries` keeps its RangeError
  (`'Review needs one stored decision per user decision'`). Defaults keep every cash caller unchanged.

## 6. Behaviour specification

### SPEC-01: Sit-and-go flop seat, bet chips and pot read as plain chips
- Verifies: AC#1, AC#3
- Behaviour: Given `flopBetTable('sit-and-go')`, When `TableView` is rendered, Then:
  - Ben's (seat 2) stack is `1,460`, his `street` part is `This street 40`, his bet `chip-amount` is `40` and
    his `action` is `Bet 40`.
  - The pot reads `Pot 160`, the action bar buttons are `Fold`, `Call 40`, `Raise to 80`, and the HTML contains
    no `$`.
- Verification: acceptance `tests/ui/sit-and-go-chips.acceptance.test.tsx::AC#1 AC#3 a sit-and-go flop shows Ben 1,460, bet 40, Bet 40 and a plain pot`

### SPEC-02: Sit-and-go action log reads plain numbers
- Verifies: AC#2
- Behaviour: Given the two sit-and-go tables below, When their logs are read, Then every amount is a plain number:
  - Given `flopBetTable('sit-and-go')`, When `actionLog(table)` is read and the table is rendered, Then the
    entry texts include `Ava posts small blind 20`, `Ben posts big blind 40`, `You call 40` and `Ben bets 40`,
    and no entry text contains `$`.
  - Given `SIT_AND_GO_DEALT`, When `actionLog` is read, Then it includes `Ava posts small blind 10` and
    `Ben posts big blind 20`.
- Verification: acceptance `tests/ui/sit-and-go-chips.acceptance.test.tsx::AC#2 the sit-and-go action log reads posts small blind 10 and bets 40 with no $`

### SPEC-03: Sit-and-go hint card has no $
- Verifies: AC#4
- Behaviour: Given the user's flop decision in `flopBetTable('sit-and-go')`, When the hint card is built with
  `hintCard(recommend(view, userAdviceOptions()), view, table)` and rendered through `TableView` with
  `hint={{ status: 'ready', card }}`, Then `card.action` is one of `Fold`, `Call 40`, `Raise to 80`, the card's
  explanation contains `Pot odds`, and the rendered `Hint` section contains no `$`.
- Verification: acceptance `tests/ui/sit-and-go-chips.acceptance.test.tsx::AC#4 the sit-and-go hint card, pot-odds wording included, has no $`

### SPEC-04: Sit-and-go Hand Review entries and header read plain chips
- Verifies: AC#4
- Behaviour: Given `flopBetFinished('sit-and-go')` with `decisions = hand.userDecisions.map(decisionRecord)`,
  When `TableView` is rendered with `review={{ entries: storedReviewEntries(hand, decisions, 'chips'), open: true }}`,
  Then:
  - The entries' `you` parts are `Call 40`, `Call 40`, `Check`, `Check`, and every `advice` part matches
    `^(Fold|Check|Call 40|Bet 40|Raise to 80|Call 80|Bet 80|Raise to 160)$`.
  - The summary `result` part is `You lost 80`.
  - The flop entry shows `Equity …%` and `Required equity …%` and an explanation with `Pot odds`.
  - The review panel (`aside.review-panel`) contains no `$`.
- Verification: acceptance `tests/ui/sit-and-go-chips.acceptance.test.tsx::AC#4 the sit-and-go Hand Review shows Call 40 and You lost 80 with no $`

### SPEC-05: A seeded 50-hand sit-and-go shows no $ on any screen
- Verifies: AC#5
- Behaviour: Given the sweep in §5 (pinned seed, user plays the recommended move), When the Table is rendered
  after every action, with the hint card at every user decision, the Hand Review panel after every reviewed
  hand and the Session Report at the end, Then:
  - No render's HTML contains `$`. For the report this is checked after removing `W$SD`.
  - Exactly 50 hands were played and `sitAndGoOver(table)` is false.
  - At least one hint card, one review panel and one comma-grouped amount ≥ 1,000 were rendered.
- Verification: acceptance `tests/ui/sit-and-go-no-dollar.acceptance.test.tsx::AC#5 a seeded 50-hand sit-and-go shows no $ on the table, hint card, review panel or Session Report`

### SPEC-06: Cash games keep the $ sign
- Verifies: AC#6
- Behaviour: Given `flopBetTable('cash')` and `flopBetFinished('cash')` at $4/$8, When they are rendered as in
  SPEC-01–04, Then:
  - Ben's stack is `$146`, his bet chips are `$4`, his action is `Bet $4`, and the pot is `Pot $16`.
  - The buttons are `Fold`, `Call $4`, `Raise to $8`, and the log includes `Ava posts small blind $2` and
    `Ben bets $4`.
  - The hint card action is one of `Fold`, `Call $4`, `Raise to $8`.
  - The review `you` parts are `Call $4`, `Call $4`, `Check`, `Check`, and the summary is `You lost $8`.
    This holds both with `storedReviewEntries(hand, decisions)` (default) and with `amountUnit(table.config)`.
- Verification: acceptance `tests/ui/sit-and-go-chips.acceptance.test.tsx::AC#6 a $4/$8 cash game keeps $146, Bet $4 and You lost $8`

### SPEC-07: Review functions format by unit
- Verifies: AC#4, AC#6
- Behaviour: Given a unit, When the review text is built, Then it uses that unit, and dollars when none is given:
  - `resultText(1240, 'chips')` = `You won 1,240`, `resultText(-80, 'chips')` = `You lost 80`, and
    `resultText(0, 'chips')` = `You broke even`.
  - `resultText(1240)` = `You won $1,240`.
  - `reviewSummary(hand, 1, 'chips').resultText` = `You lost 80` for `flopBetFinished('sit-and-go')`.
  - `storedReviewEntries` with `'chips'` gives `Call 40`, and with no unit gives `Call $40` for the same
    decisions.
- Verification: unit `tests/table/money.test.ts::review text uses the given unit and defaults to dollars`

### SPEC-08: In the browser, a sit-and-go Hand Review has no $
- Verifies: AC#4, AC#5, DoD#7, DoD#8
- Behaviour: Given the app with the replay code pinned to `[0x9e3779b9, 1, 2, 3]` and seating words `[0, 0]`
  (as `e2e/review.spec.ts`), When the user chooses New game → Sit-and-go → Start game and checks or calls to
  the result, Then:
  - The `Hand #1 review` panel is visible. Its text contains no `$`, and its `[data-part="result"]` matches
    `^You (won \d{1,3}(,\d{3})*|lost \d{1,3}(,\d{3})*|broke even)$`.
  - The `Table` region's text contains no `$`.
  - axe reports zero serious or critical violations, and every request is to the app's own origin.
  - This runs in Chromium and WebKit.
- Verification: acceptance `e2e/sit-and-go-chips.spec.ts::a sit-and-go hand review reads plain chips with no $, axe clean`

### SPEC-09: Lint, typecheck, tests, coverage and headless boundary
- Verifies: DoD#1, DoD#2, DoD#4, DoD#5
- Behaviour: Given the change, When the checks run, Then lint, typecheck and the full Vitest suite with
  coverage pass with zero errors. No file under `src/engine`, `src/bots`, `src/advice` or `src/stats` changes
  or imports UI code.
- Verification: command `npm run lint && npm run typecheck && npm test`

### SPEC-10: Golden spots and all browser flows still pass
- Verifies: DoD#3, DoD#7
- Behaviour: Given the change, When the golden-spot suite and the Playwright suite run, Then both pass 100%,
  including the existing cash review specs (`e2e/review-header.spec.ts` "You lost $48").
- Verification: command `npx vitest run tests/golden && npx playwright test`

### SPEC-11: CI green, story doc published, not-applicable DoD items
- Verifies: DoD#6, DoD#9, DoD#10, DoD#11, DoD#12
- Behaviour: Given the finished story, When it is handed over, Then CI is green and the doc is published:
  - The branch's CI run succeeds, and the TASK-5.3 doc is published in Backlog.
  - DoD#6 (playtest) does not apply: no engine, bot or advice code changes.
  - DoD#9 does not apply: no strategy content.
  - DoD#12 does not apply: no new screen or dialog, and the panel loads no new assets.
- Verification: manual `gh run list --branch doit/TASK-5.3 --limit 1` shows success, `backlog doc list --plain` lists the TASK-5.3 doc, and the Judge confirms the diff touches no `src/engine/**`, `src/bots/**`, `src/advice/**` or `tests/golden/*.json`

## 7. Edge cases
- Net 0 in a sit-and-go: `You broke even` (SPEC-07).
- Amounts ≥ 1,000 in review text (e.g. a big win): grouped with commas, from `amountText` (SPEC-07, `You won 1,240`).
- A short all-in in review move text: not in scope. The review never passed `allIn`, and that is unchanged.
- Side pots in a sit-and-go: already chips (`table-view.ts:210-218`). The AC#5 sweep covers any that occur.
- A sit-and-go that ends inside the 50 hands: the pinned seed avoids it, and SPEC-05 asserts it (A-2).
- Resumed sit-and-go: the unit comes from the resumed `table.config`, through the same ref (A-5). There is
  no separate path.
- Concurrency, permissions, invalid input: N/A. These are pure formatting changes on trusted engine numbers.

## 8. Security considerations
- No new trust boundary, input, storage format, dependency, network call or randomness. The text is built from
  engine integers. React escapes rendered text. N/A otherwise.

## 9. Non-functional
- The AC#5 sweep finishes within its 120 s timeout. The builder reports its local time, with a 20 s concern
  threshold (A-4).
- No layout change, so the Linux CI font-width caps don't apply. The e2e checks text only, with no size
  assertions.

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run dev`, then from Home choose New game → Sit-and-go → Start game, play a hand past the
  flop, open Hint and read the Hand Review panel. No amount shows `$`.
- New tests:
  - `tests/ui/sit-and-go-chips.acceptance.test.tsx` → SPEC-01, 02, 03, 04, 06.
  - `tests/ui/sit-and-go-no-dollar.acceptance.test.tsx` → SPEC-05.
  - `tests/table/money.test.ts` → SPEC-07.
  - `e2e/sit-and-go-chips.spec.ts` → SPEC-08.
- Locked tests: no locked test needs editing. The new parameters default to `'dollars'`, so every existing
  review assertion still holds. These are all cash and were checked:
  - `tests/ui/review-header.acceptance.test.tsx:71-87` (TASK-9.4).
  - `tests/table/review-summary.test.ts:59-74` (TASK-9.4, unit).
  - `tests/table/money.test.ts:87-88` (TASK-3.19, unit).
  - `e2e/review-header.spec.ts:72-105` (TASK-9.4).
  - `e2e/review.spec.ts` (TASK-9.2).
  - The `$` stat-label tests stay valid under D-2: `tests/ui/report-style.acceptance.test.tsx` (TASK-10.x),
    `tests/stats/healthy-ranges.acceptance.test.ts`.
  - `tests/ui/money-format.acceptance.test.tsx` (TASK-3.19) is untouched. Its helpers are copied, not imported.
- Forbidden-literal check: a grep of `src/` for `$` in screen text finds, outside the review gap, only the
  cash-only sites listed in §2 "Not doing" and the `W$SD` label (D-2).
- End-to-end scenario for the Judge:
  1. `npm run dev`, then New game → Sit-and-go → Start game.
  2. Check or call to the end of a hand that reaches the flop.
  3. Confirm that the seats, pot, log, bet chips, Hint card and Hand Review panel (moves and "You won/lost N")
     show no `$`.
  4. Start a Cash game at $4/$8 and confirm the same places show `$`.

## 11. Open questions
- None.

## 12. Clarifications log
See `doit/TASK-5.3/qa.md`.
