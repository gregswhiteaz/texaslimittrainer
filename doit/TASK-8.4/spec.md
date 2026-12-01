# Spec: TASK-8.4 — See approximate and short-stack labels on the hint card

Status: READY (approved 2026-11-30)
Task: TASK-8.4 · Parent/epic: TASK-8 · Requirements: REQ-041 · Dream: limit-holdem-trainer

## 1. Summary
The advice result already carries `approximateLabel` (TASK-7.16) and an optional `shortStackNote` (TASK-7.17),
but the hint card shows neither. This story adds both to the hint card model (`hintCard`) and to the rendered card
(`HintCard`), each as its own line apart from the explanation. The learner can then see when a hint is only
approximate for this table size, or is affected by a short sit-and-go stack.

## 2. Scope
- In scope:
  - `HintCardView` gains two optional fields, `approximateLabel` and `shortStackNote`. `hintCard` copies them from
    the `Recommendation` and includes each one only when the recommendation has it (D-1, A-2).
  - `HintCard` renders each field as its own paragraph (`data-part="hint-approximate"`,
    `data-part="hint-short-stack"`) with its text verbatim, plus the CSS for both. Placement and styling are set
    by Q-1.
  - Two shared fixtures in `tests/support/table-scenarios.ts`: `userTurnAt(players)` and
    `sitAndGoUserAt(bigBets)`.
  - A new Vitest acceptance test, a unit test added to `tests/table/hint.test.ts`, a new Playwright spec, and
    three new scenes in the e2e table-scene harness.
- Not doing:
  - Showing the label or note in Hand Review entries, the Session Report or stored decision records. That is
    TASK-9.9.
  - Any change to `src/advice/**`: label rules, note text, the 10-big-bet threshold, or which table size the label
    uses (A-1).
  - Rewording the label or note. Both are shown verbatim, with no capitalisation change (Q-1).
  - Any change to the hint request, the worker, the open/hide state machine, or the config screen's
    "Advice will be approximate …" note.
  - Editing any existing test. None needs an edit (§3 "Existing tests checked").
- Scope budget: files=9, lines=360

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | The card shows the label the recommendation carries. That label comes from the dealt-in seats of the decision (`view.players.length`, `src/advice/recommend.ts:95`), not from the table size chosen at setup. So if a 9-player sit-and-go shrinks to 7 players, the card says "approximate (based on 6-max)". | yes | TASK-7.16 A-1 chose the live size and passed the question to this story. The label names the chart the advice actually used, and the card must not compute advice data itself. | Pass the configured size into `hintCard` and label from that, which would contradict the advice the card shows. |
| A-2 | The new `HintCardView` fields are optional and present only when set, rather than `string \| null`. | yes | This follows `Recommendation.shortStackNote` (`src/advice/recommend.ts:37-38`). It also leaves every existing `HintCardView` literal (`tests/table/hint.test.ts:35`, `tests/ui/hint.acceptance.test.tsx:253`, `e2e/support/table-scenes.tsx:114`) and every `hintCard(...)` `toEqual` at 6 seats (`tests/table/hint.test.ts:184,212`, `tests/table/decision-grades.test.ts:201,216`) valid without edits. Vitest's `toEqual` treats a missing key and an absent optional key alike. | `approximateLabel: string \| null` and `shortStackNote: string \| null` on every card. That would mean editing 2 unlocked unit tests and 1 locked acceptance test (TASK-8.1), plus the harness card. |
| A-3 | The sit-and-go fixture plays level 1 (blinds 10/20, big bet 40), as `seatSession({ gameType: 'sit-and-go' })` gives. 9 big bets = 360 chips and 10 big bets = 400 chips behind, with the user (seat 5) to act preflop after `3:fold 4:fold` (button 6). | yes | "Big bets of the current level" is `view.stakes.bigBet` (`src/advice/recommend.ts:50`). Seat 5 posts no blind with the button on 6, so chips behind equal the starting stack. | Level 3 stakes as in `flopBetTable` (`tests/support/table-scenarios.ts:445-466`). |
| A-5 | (Detective, qa.md) The browser checks at 6, 7 and 8 seats and the short-stack check all use deterministic harness scenes. There is no random-seat real-flow loop. | yes | The user's seat is random and not stubbed, so a real-flow loop could be flaky. | A real flow with a stubbed seat. |
| A-4 | The 2–10 seat fixtures deal a default cash table at that size, and bots check or call until the user's first preflop decision. Then no hand can end before the user acts, and `view.players.length` equals the size. | yes | This is deterministic, needs no equity work, and is cheap enough for every push. | Seeded TAG bots, which can fold the hand to the user's big blind. |

## 3. Current system
- `src/table/hint.ts:41-55`: `HintCardView` (action, chartBasis, equity, requiredEquity, explanation, opponents).
  `hintCard(rec, view, table)` at `:129-153` builds the card from a `Recommendation`. It does not read
  `rec.approximateLabel` or `rec.shortStackNote` today.
- `src/ui/table/HintCard.tsx:11-44`: the card renders the title, then `hint-action`, `hint-chart` or
  `hint-numbers`, then `hint-explanation`, then the "Opponent ranges" list. The text is React-escaped.
- `src/ui/table/Table.tsx:692-694`: the worker reply passes through `hintCard(rec, view, table)`, so the new fields
  reach the screen with no wiring change. `src/table/advice-service.ts:74-79` returns `recommend(...)` unchanged,
  so the label and note survive the worker reply.
- `src/advice/recommend.ts:12-22`: `ApproximateLabel` is `'approximate (based on 6-max)'` at 3, 4, 5 and 7 seats,
  `'approximate (based on full ring)'` at 8, and `null` at 2, 6, 9 and 10. `:35-38` defines the field and the
  optional `shortStackNote`. `:46-51`: the note appears only in a sit-and-go when the hero's `stack` is below
  `10 × view.stakes.bigBet`.
- `src/advice/explanations.ts:231-232`: `SHORT_STACK_NOTE` =
  `Short stack: you have fewer than 10 big bets left, so you can make only a few more bets before you are all in.`
- `src/ui/styles.css:1137-1182`: hint card styles. The card is a flex column with `gap: 6px`, `max-width: 640px`,
  `#1a1d22` background and fixed px font sizes (13–16px). The explanation is `#c9ced6` at 14px.
- Tests: `npm test` (Vitest with coverage, every push), `npm run e2e` (Playwright, Chromium and WebKit). Slow
  checks go in `test:slow`/`e2e:slow` (package.json:17,19). This story adds none.
- Existing code to reuse:
  - `tests/support/table-scenarios.ts` → `seatSession`/`dealHand`/`stepBot` usage, `SCENARIO_CODE` (:36),
    `play` (:71), `fixedDeck` (:234), and the `stakedTable` shape (:474-490) for `sitAndGoUserAt`.
  - `src/table/session.ts:179` `configForPlayers(DEFAULT_SESSION_CONFIG, n)` for the 2–10 seat tables.
  - `tests/ui/hint.acceptance.test.tsx:51-109` → the `render` / `text` / `hintSection` / `part` / `workerHint`
    helper pattern (copy into the new test; it is not exported).
  - `src/table/advice-service.ts` `handleAdviceRequest` → the worker's code path in Vitest.
  - `e2e/support/table-scenes.tsx` `SCENES`/`HINTS` and `e2e/support/table-harness-bundle.ts:381` `TableScene` →
    new scenes. `openTableScene` (:417) and `buildTableScenes` (:146).
  - `e2e/support/axe.ts:10` `expectNoSeriousAxeViolations`. The wide-font stand-in CSS from
    `e2e/sit-and-go-level-header.spec.ts:22-25` (copy it).
- Existing tests checked (each still passes with no edit under D-1/A-2):
  - `hintCard(...)` `toEqual`: `tests/table/hint.test.ts:183-194` (FLOP_BET, stub rec with `approximateLabel: null`)
    and `:211-223` (PREFLOP_DECISION, 6 seats). `tests/table/decision-grades.test.ts:201-227` (6 seats, cash). None
    of these cards gains a key. Neither file is locked.
  - `HintCardView` literals: `tests/table/hint.test.ts:35`, `tests/ui/hint.acceptance.test.tsx:253` (locked,
    owner TASK-8.1), `e2e/support/table-scenes.tsx:114` (`TEN_SEAT_CARD`). All stay type-valid because the new
    fields are optional.
  - Rendered hint text: `tests/ui/hint.acceptance.test.tsx:196-248` (6-seat cash tables; `not.toContain('%')`
    after removing the explanation still holds). `tests/ui/hint-toggle.acceptance.test.tsx:116-166` (default
    6-seat cash; `NO_LIMIT_TEXT` cannot meet a note in cash). `tests/ui/sit-and-go-chips.acceptance.test.tsx:111-119`
    and `tests/ui/sit-and-go-no-dollar.acceptance.test.tsx:58-67` (sit-and-go cards: they check only for no `$`
    and `Recommended: …`; the note has no `$`). `tests/table/hinted.acceptance.test.ts:124`,
    `tests/ui/review-numbers.acceptance.test.tsx:217,251` (read single fields only).
  - e2e: `e2e/hint.spec.ts` (default 6-seat cash; `NO_LIMIT_TEXT` at :7 includes `left`, but a cash table never
    gets the note). `ten-seat-hint` uses a static card with no new fields. `e2e/hinted.spec.ts`,
    `review-hinted.spec.ts`, `report-hints.spec.ts`, `play-money.spec.ts`, `hint-observed.spec.ts` and
    `observed-resume.spec.ts` only match `hint-action` or the opponent list.
  - Visual baselines: `e2e/table.visual.spec.ts-snapshots/table-preflop-*.png` show the preflop scene with no hint
    card (`HINTS` only holds `ten-seat-hint`), so no baseline changes.
  - No locked test needs editing, so no unlock commands are needed. If Q-1 is answered with alternative (c) "label
    in the title", `tests/ui/hint.acceptance.test.tsx` still passes, because none of its tables is approximate.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | Optional card fields copied verbatim from the recommendation (A-2). The card never recomputes the label or note. | Recompute from `view`/`table` in `hintCard`. | There is one source of truth (`recommend`), and the card matches what the worker returned. | no | n/a |
| D-2 | Placement and styling of the two lines, option (a): the label as a small muted line (13px, `#c9ced6`) directly under "Recommended: …", text verbatim and lower-case; the note as its own paragraph (14px, `#f2f3f5`, weight 600) directly after the explanation and before the opponent list (`data-part` `hint-approximate` / `hint-short-stack`). | (b) both lines under the "Hint" title; (c) the label in the title; (d) the label as a `.hinted-tag`-style pill | User-visible layout and text, asked as Q-1. (a) keeps the qualifier next to the action it qualifies, keeps the note apart from the explanation (AC#4), and needs no text change. | yes | user (Q-1, auto-accepted) |

## 5. Design

### Files to create / modify
- `src/table/hint.ts` — `HintCardView` gets the optional `approximateLabel` and `shortStackNote`; `hintCard` copies
  them.
- `src/ui/table/HintCard.tsx` — renders `hint-approximate` and `hint-short-stack` per D-2.
- `src/ui/styles.css` — styles for the two parts (D-2).
- `tests/support/table-scenarios.ts` — `userTurnAt(players)` and `sitAndGoUserAt(bigBets)` fixtures.
- `tests/ui/hint-labels.acceptance.test.tsx` — new (SPEC-01..SPEC-04).
- `tests/table/hint.test.ts` — one new `it` (SPEC-05). Existing cases are unchanged.
- `e2e/support/table-scenes.tsx` — scenes `six-seat-hint` (`userTurnAt(6)`), `seven-seat-hint` (`userTurnAt(7)`),
  `eight-seat-hint` (`userTurnAt(8)`) and `short-stack-hint` (`sitAndGoUserAt(9)`). Each card is
  `hintCard(recommend(view, userAdviceOptions()), view, table)`, computed in the page (preflop chart advice, cheap).
  For layout only, the `short-stack-hint` card also sets `approximateLabel: 'approximate (based on 6-max)'`, so
  both lines show together.
- `e2e/support/table-harness-bundle.ts` — the four scene names added to `TableScene`.
- `e2e/hint-labels.spec.ts` — new (SPEC-06, SPEC-07).

### Components, interfaces and data
- `src/table/hint.ts`:
  ```ts
  export interface HintCardView {
    …existing fields unchanged…
    /** rec.approximateLabel; present only when it is not null (REQ-041.1). */
    readonly approximateLabel?: ApproximateLabel;
    /** rec.shortStackNote; present only when the recommendation has one (REQ-041.2). */
    readonly shortStackNote?: string;
  }
  ```
  `hintCard` builds the existing object as today, then adds
  `...(rec.approximateLabel === null ? {} : { approximateLabel: rec.approximateLabel })` and
  `...(rec.shortStackNote === undefined ? {} : { shortStackNote: rec.shortStackNote })`. It must never set a key
  to `undefined` or `null`. `ApproximateLabel` is a type-only import from `../advice/recommend`.
- `src/ui/table/HintCard.tsx` (ready state, placement per Q-1 recommended (a)):
  1. `hint-action`
  2. `{card.approximateLabel !== undefined && <p data-part="hint-approximate">{card.approximateLabel}</p>}`
  3. `hint-chart` / `hint-numbers` (unchanged)
  4. `hint-explanation` (unchanged)
  5. `{card.shortStackNote !== undefined && <p data-part="hint-short-stack">{card.shortStackNote}</p>}`
  6. the "Opponent ranges" list (unchanged)

  Loading and error states are unchanged. The text stays React-escaped, with no `dangerouslySetInnerHTML`.
- `src/ui/styles.css` (per Q-1 (a)): `.hint-card [data-part='hint-approximate'] { color: #c9ced6; font-size: 13px; }`
  and `.hint-card [data-part='hint-short-stack'] { color: #f2f3f5; font-size: 14px; font-weight: 600; }`. Both wrap
  normally, with no `white-space: nowrap`.
- `tests/support/table-scenarios.ts` (no test-runner imports, per its header :1):
  - `userTurnAt(players: number): TableState`. Start from
    `dealHand(seatSession(configForPlayers(DEFAULT_SESSION_CONFIG, players)), SCENARIO_CODE)`, then `stepBot` with a
    check-else-call policy while `nextStep` is `'bot'`. It throws if `nextStep` is not then `'user'`.
  - `sitAndGoUserAt(bigBets: number): TableState`. `session = seatSession({ gameType: 'sit-and-go', button: 6 })`.
    Seat 5 (the user) gets `bigBets × session.stakes.bigBet` and every other seat 1,500. The hand is
    `createHand({ stakes: session.stakes, seats, button: 6, deck: fixedDeck({}) })` played through
    `'3:fold 4:fold'`, with `replayCode: SCENARIO_CODE` (A-3).

### Rules and algorithms
| Decision | Card shows |
|---|---|
| dealt-in seats 3, 4, 5 or 7 | `hint-approximate` = `approximate (based on 6-max)` |
| dealt-in seats 8 | `hint-approximate` = `approximate (based on full ring)` |
| dealt-in seats 2, 6, 9 or 10 | no `hint-approximate` element |
| sit-and-go, user's chips behind < 10 × current big bet (e.g. 360 at big bet 40) | `hint-short-stack` = `SHORT_STACK_NOTE`, exactly once, outside `hint-explanation` |
| sit-and-go at ≥ 10 big bets (400), or any cash table | no `hint-short-stack` element |

Both lines can appear together, for example a 7-seat sit-and-go at 9 big bets.

### Error handling and configuration
No new errors. `hintCard` only copies fields. The label is already validated by `approximateLabel`
(`src/advice/recommend.ts:24-31`). No configuration.

## 6. Behaviour specification

### SPEC-01: 3, 4, 5 and 7 seats show "approximate (based on 6-max)"
- Verifies: AC#1, DoD#1
- Behaviour: Given `userTurnAt(n)` for each n in 3, 4, 5, 7 (`view.players.length === n` asserted), When the
  worker's code path (`handleAdviceRequest` kind `recommend` with `hintInput`) answers and
  `TableView` renders `{ status: 'ready', card: hintCard(rec, view, table) }`, Then the `#hint-card` section has
  exactly one `data-part="hint-approximate"` element whose text is exactly `approximate (based on 6-max)`. The
  text does not appear inside `hint-explanation`.
- Verification: acceptance `tests/ui/hint-labels.acceptance.test.tsx::3, 4, 5 and 7 seats show approximate (based on 6-max)`

### SPEC-02: 8 seats show "approximate (based on full ring)"
- Verifies: AC#2, DoD#1
- Behaviour: Given `userTurnAt(8)`, When the hint renders as in SPEC-01, Then exactly one `hint-approximate`
  element has text exactly `approximate (based on full ring)`.
- Verification: acceptance `tests/ui/hint-labels.acceptance.test.tsx::8 seats show approximate (based on full ring)`

### SPEC-03: 2, 6, 9 and 10 seats show no approximate label
- Verifies: AC#3, DoD#1
- Behaviour: Given `userTurnAt(n)` for each n in 2, 6, 9, 10, When the hint renders as in SPEC-01, Then the
  section has no `data-part="hint-approximate"` and its text content does not contain `approximate`. The card
  still shows `Recommended: …` and a non-empty explanation.
- Verification: acceptance `tests/ui/hint-labels.acceptance.test.tsx::2, 6, 9 and 10 seats show no approximate label`

### SPEC-04: A sit-and-go at 9 big bets shows one short-stack sentence apart from the explanation; at 10 none
- Verifies: AC#4, DoD#1
- Behaviour: Three cases, all rendered as in SPEC-01.
  - Given `sitAndGoUserAt(9)` (360 chips behind, big bet 40), When the hint renders as in SPEC-01, Then the section
    has exactly one `data-part="hint-short-stack"` element. Its text is exactly `SHORT_STACK_NOTE`
    (`Short stack: you have fewer than 10 big bets left, so you can make only a few more bets before you are all in.`).
    The section text contains `Short stack:` exactly once. `hint-explanation` does not contain `Short stack`. The
    note element is not inside the explanation element.
  - Given `sitAndGoUserAt(10)` (400 chips), Then there is no `hint-short-stack` element and the section text does
    not contain `Short stack`.
  - Given `CALL_ALL_IN` (`tests/support/table-scenarios.ts:670`, a cash table with the user under 10 big bets),
    Then there is no `hint-short-stack` element.
- Verification: acceptance `tests/ui/hint-labels.acceptance.test.tsx::a sit-and-go at 9 big bets shows one short-stack sentence and at 10 none`

### SPEC-05: hintCard copies the label and note only when present
- Verifies: AC#1, AC#2, AC#3, AC#4
- Behaviour: Given the existing `postflop(move, equity)` stub recommendation in `tests/table/hint.test.ts`, When
  it is passed with `approximateLabel: 'approximate (based on 6-max)'` and `shortStackNote: 'Note.'`, Then
  `hintCard(...)` has `approximateLabel === 'approximate (based on 6-max)'` and `shortStackNote === 'Note.'`. With
  `approximateLabel: null` and no `shortStackNote`, Then `'approximateLabel' in card` and
  `'shortStackNote' in card` are both false. The same holds for a preflop chart recommendation from
  `recommend(userView(userTurnAt(7)))`, whose card has the 6-max label.
- Verification: unit `tests/table/hint.test.ts::hint card carries the approximate label and short-stack note only when present`

### SPEC-06: In the browser, the labels show on the hint card at 7, 8 and short-stack scenes, and none at 6
- Verifies: AC#1, AC#2, AC#3, AC#4, DoD#1, DoD#7, DoD#8, DoD#12
- Behaviour: In Chromium and WebKit, with requests recorded:
  - (a) Scene `seven-seat-hint` (`userTurnAt(7)`, card computed in the page from `recommend`, A-5): exactly one
    `#hint-card [data-part="hint-approximate"]` with exact text `approximate (based on 6-max)`. axe reports zero
    serious or critical violations with the card open.
  - (b) Scene `eight-seat-hint` (`userTurnAt(8)`): exactly one `hint-approximate` with text
    `approximate (based on full ring)`.
  - (c) Scene `six-seat-hint` (`userTurnAt(6)`): the ready card (`hint-action` matches `/^Recommended: \S/`) has
    zero `hint-approximate` and zero `hint-short-stack` elements.
  - (d) Scene `short-stack-hint` (`sitAndGoUserAt(9)`): exactly one `hint-short-stack` with the exact note text,
    visible, and `hint-explanation` does not contain `Short stack`. axe reports zero serious or critical
    violations with both lines shown.
  - Every recorded request is to `http://localhost:4173` or is the scene's inline content. No request leaves the
    machine.
  Every scene is deterministic (fixed fixtures, no random seat, no hands played in the browser; A-5). The test is
  capped at 4 static scenes. The real Hint open/hide flow is still covered by the unedited `e2e/hint.spec.ts`.
- Verification: acceptance `e2e/hint-labels.spec.ts::the hint card shows the approximate label and short-stack note`

### SPEC-07: The note and label wrap inside the card and never cover the action bar, with wide fonts
- Verifies: DoD#7
- Behaviour: Given scene `short-stack-hint`, where both lines show (§5 Files), For each viewport in 1280×720 and 390×844, and each font set in default and wide (the
  `Verdana, "DejaVu Sans", sans-serif !important` stand-in for Linux fonts): `#hint-card` `scrollWidth <=
  clientWidth`. Each of `hint-approximate` and `hint-short-stack` lies horizontally inside the card box. The card
  box does not intersect the `Your actions` group or the `Hint` toggle. The note's line count is not asserted
  (it may wrap).
- Verification: acceptance `e2e/hint-labels.spec.ts::the label and note fit inside the hint card with default and wide fonts`

### SPEC-08: Every check stays green with no existing test edited
- Verifies: DoD#2, DoD#3, DoD#4, DoD#5, DoD#6, DoD#8, DoD#10
- Behaviour: `npm run lint`, `npm run typecheck` and `npm test` exit 0. The golden-spot suite passes unchanged
  (no advice change). Coverage stays ≥ 90% in engine/bots/advice/statistics and ≥ 70% overall. No file under
  `src/engine`, `src/bots`, `src/advice` or `src/stats` changes, so they import no UI code, and the 10,000-hand
  playtest result is unaffected (DoD#6 is N/A: this story does not touch the engine, bots or advice). No new
  dependency and no new network request. `git diff --stat <base>` shows no change to any existing test file except
  the added `it` in `tests/table/hint.test.ts` and the additions to the two e2e support files and
  `tests/support/table-scenarios.ts`. CI is green on the branch.
- Verification: command `npm run lint && npm run typecheck && npm test && npx playwright test e2e/hint-labels.spec.ts e2e/hint.spec.ts e2e/table.visual.spec.ts`

### SPEC-09: Documentation
- Verifies: DoD#9, DoD#11
- Behaviour: The story doc is published to Backlog.md. It covers where the label and note appear (Q-1), the
  live-size rule (A-1), and the fact that review entries are TASK-9.9. No strategy content is added, so DoD#9 is
  N/A.
- Verification: manual `backlog doc list --plain` shows the TASK-8.4 story doc

## 7. Edge cases
- Both label and note at once (7-seat sit-and-go short stack): both render in their own places. Layout is covered
  by SPEC-07, rendering by SPEC-05.
- Boundary of 10 big bets exactly: no note (SPEC-04, 400 chips).
- Cash table with a short stack: no note (SPEC-04, CALL_ALL_IN).
- A sit-and-go that has shrunk to an approximate size: the label follows the dealt-in count (A-1). This is covered
  by the advice-level tests of TASK-7.16. The card only copies the label.
- Loading and error states: unchanged and show neither line (no card). The existing `hint.spec.ts` covers them.
- Hidden and reopened hint: the same card object is reused (`toggleHint`), so the lines persist. No new logic.
- Invalid input, concurrency, permissions: N/A. The fields come from the in-app advice engine and are rendered as
  escaped text.

## 8. Security considerations
- Trust boundary: none new. Both strings come from the app's own advice engine through the worker and are
  rendered as React text (escaped). No HTML injection path.
- No new dependency, network request, storage or randomness. Secrets and authn: N/A.

## 9. Non-functional
- No measurable cost: two field copies per hint. No new slow test. Every new Vitest case uses preflop chart advice
  (no equity sampling), and the e2e spec is capped as stated in SPEC-06.
- Accessibility: axe zero serious or critical violations on the card with both lines (SPEC-06). Text colours
  `#c9ced6` and `#f2f3f5` on `#1a1d22` reuse contrast-checked card colours.

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run build && npm run preview -- --port 4173`, then New game → Players 7 → Start game → Hint on your turn
- New tests (path → SPEC ids):
  - `tests/ui/hint-labels.acceptance.test.tsx` → SPEC-01..SPEC-04 (every push).
  - `tests/table/hint.test.ts` (added `it`) → SPEC-05.
  - `e2e/hint-labels.spec.ts` → SPEC-06, SPEC-07 (every push, Chromium and WebKit).
- Existing tests to edit: none. No locked test is touched, so no unlock commands are needed (§3 "Existing tests
  checked").
- Also run unedited: `e2e/hint.spec.ts`, `e2e/table.visual.spec.ts`, `tests/ui/hint.acceptance.test.tsx`,
  `tests/ui/hint-toggle.acceptance.test.tsx`, `tests/ui/sit-and-go-chips.acceptance.test.tsx`,
  `tests/ui/sit-and-go-no-dollar.acceptance.test.tsx`, `tests/table/decision-grades.test.ts`.
- Judge's end-to-end scenario:
  1. `npx playwright test e2e/hint-labels.spec.ts e2e/hint.spec.ts e2e/table.visual.spec.ts` passes in both
     browsers.
  2. `npm run build && npm run preview -- --port 4173`. Choose New game → Players `7` → Start game, wait for your
     turn, and select Hint. The card shows `approximate (based on 6-max)` directly under "Recommended: …" (D-2). Repeat with
     Players `8` (`approximate (based on full ring)`) and `6` (no label).

## 11. Open questions
- None. Q-1 is answered (D-2) and A-5 is recorded, both in `doit/TASK-8.4/qa.md`.

## 12. Clarifications log
See `doit/TASK-8.4/qa.md`.
