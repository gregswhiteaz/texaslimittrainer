# Spec: TASK-9.9 — See approximate and short-stack labels in review entries

Status: READY (approved 2026-11-30)
Task: TASK-9.9 · Parent/epic: TASK-9 · Requirements: REQ-041 · Dream: limit-holdem-trainer

## 1. Summary
The advice result already carries `approximateLabel` (TASK-7.16) and an optional `shortStackNote` (TASK-7.17), and
the hint card shows both (TASK-8.4). Review entries show neither. This story adds both to each stored review entry
(`storedReviewEntries`) and to the rendered entry (`ReviewPanel`), each on its own line apart from the explanation.
The learner can then see how far to trust a grade made at an unusual table size or with a short sit-and-go stack.

## 2. Scope
- In scope:
  - `StoredReviewEntry` gains two optional fields, `approximateLabel` and `shortStackNote`. They are worked out
    from the decision's own `PlayerView` with the same two functions `recommend()` uses
    (`approximateLabel(view.players.length)` and `shortStackNote(view)`, `src/advice/recommend.ts:95-97`), and are
    present only when set (D-1, A-2).
  - `ReviewPanel` renders the label as `<p data-part="approximate">` directly after the `moves` line, and the note
    as `<p data-part="short-stack">` directly after the explanation and before the opponent list (Q-1).
  - CSS for both parts, using the hint card's approved colours and sizes (TASK-8.4 D-2).
  - A test fixture that finishes a hand with two user decisions from a given user-turn table, a Vitest acceptance
    test, a unit test, four deterministic harness scenes and a Playwright spec.
- Not doing:
  - No change to the persisted hand record (`HandRecordDecision`, `checkDecision`, `decisionEntry`). The labels are
    not stored (A-1).
  - No change to `GradeResult`, `gradeDecision`, `recommend` or anything under `src/advice`, `src/engine`,
    `src/bots` or `src/stats`. The grade already carries the recommendation by reference (§3).
  - No change to the hint card, to `reviewEntries` / `ReviewEntry` (the in-memory grading path, which already holds
    `result.recommendation`), to the review badge, the header or the shown-hands list.
  - No reviewing of hands from history (no such screen exists).
  - No phone-width (390 px) layout check (REQ-060 starts at 1280×720; TASK-8.4 D-build-1).
  - No new speed or scale checks.
- Scope budget: files=9, lines=430

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | The label and the note are not added to the stored hand record. The review works them out from the decision's `PlayerView`, which every review already has. | yes | The panel is only ever built from the just-finished `CompletedHand` plus its stored decisions (`src/ui/table/Table.tsx:649-650`; `storedReviewEntries` requires `hand.userDecisions[i].view`, `src/table/review.ts:145-158`). No screen reviews a stored record on its own. REQ-052.2 does not list these fields. A future history review can still rebuild both from the record: the dealt-in count is `seats.length`, and the stack at a decision follows from `startingStack`, `actions`, `gameType` and `stakes`. Keeping the format unchanged avoids a persisted-format change and leaves old records valid (REQ-052.5). | Add optional `approximateLabel` / `shortStackNote` to `HandRecordDecision`, copy them in `decisionEntry` (`src/table/hand-record.ts:173-205`), and validate them in `checkDecision` (`:394-436`). This is a persisted-format change (would be an `ask`). Old records would lack them. |
| A-2 | The two `StoredReviewEntry` fields are optional and present only when set, not `string \| null`. | yes | Matches `Recommendation.shortStackNote` (`src/advice/recommend.ts:38`) and `HintCardView` (`src/table/hint.ts:53-56`, TASK-8.4 A-2). Existing `toEqual` checks of entries at reference sizes stay valid without edits. | `string \| null` on every entry. |
| A-3 | The label follows the dealt-in seat count at the decision (`view.players.length`), not the configured table size. A 6-player sit-and-go that has shrunk to 5 players labels its entries "approximate (based on 6-max)". | yes | It names the chart the advice actually used, and matches the hint card (TASK-8.4 A-1). | Label from the configured size. That would contradict the hint shown at the same decision. |
| A-4 | The new fixture `raiseThenFold(start)` finishes a hand with exactly two preflop user decisions: the user raises, the first bot to act after the user re-raises, every other bot folds (or checks where it cannot fold), and the user folds. Both entries use chart advice, so no equity work is done. | yes | Two entries make "every entry" meaningful. The fixture is cheap enough for every push (no Monte Carlo), works at every size from 2 to 10, and opens the review (`opensReview`, `src/table/review.ts:41-45`). In a sit-and-go at 10 big bets the raise drops the user to exactly 9 big bets, so one hand shows "none at 10" and "one at 9" in separate entries. | Check/call to showdown. That needs postflop equity at up to 10 seats (about 1.2 s per ten-seat hand, `e2e/support/table-scenes.tsx:151`). |
| A-5 | The browser checks use deterministic harness scenes (`five-seat-review`, `six-seat-review`, `eight-seat-review`, `short-stack-review`), graded in the page. There is no random-seat real flow. | yes | The user's seat is random in the real app, so a real flow could be flaky (TASK-8.4 A-5). | A real flow with a stubbed seat. |

## 3. Current system
- Review entries shown to the user come from `storedReviewEntries(hand, decisions, unit)`
  (`src/table/review.ts:145-178`). It builds each `StoredReviewEntry` (`:112-130`) from the stored
  `HandRecordDecision` plus that decision's `PlayerView` (`hand.userDecisions[i].view`, `:158`). It already derives
  the chart line from the view (`chartLine`, `:133-141`).
- `Table.tsx` calls it once the worker's grades arrive (`src/ui/table/Table.tsx:648-655`) and passes the entries to
  `ReviewPanel` (`:576-581`).
- `ReviewPanel` renders each entry as `<li data-entry={i+1} data-street=… class="review-entry">`
  (`src/ui/table/ReviewPanel.tsx:72-114`): top row (street, board, grade, hinted tag), then
  `<p data-part="moves">` (You · Advice, `:94-98`), then `chart` or the numbers row (`:99-105`), then
  `<p data-part="explanation">` (`:106`), then the opponent list (`:107-113`).
- Grade results carry the recommendation by reference: `GradeResult.recommendation` is "the recommendation the
  grade was based on, unchanged (same reference)" (`src/advice/grade.ts:62-63`). That recommendation has
  `approximateLabel` (`src/advice/recommend.ts:35-36`) and the optional `shortStackNote` (`:37-38`) as fields
  separate from `explanation`. So the task's "grade results carry the same optional label and note as separate
  fields" already holds. Nothing in `src/advice` changes.
- The stored decision (`HandRecordDecision`, `src/table/hand-record.ts:52-72`) holds neither field.
  `decisionEntry` (`:173-205`) copies only the move, alternative, explanation, numbers and grade.
- `approximateLabel(dealtIn)` (`src/advice/recommend.ts:24-31`) gives `'approximate (based on 6-max)'` at 3, 4, 5
  and 7, `'approximate (based on full ring)'` at 8, null at 2, 6, 9 and 10 (`:15-21`).
  `shortStackNote(view)` (`:46-51`) returns `SHORT_STACK_NOTE` (`src/advice/explanations.ts:231-232`) when
  `view.gameType === 'sit-and-go'` and the viewer's `stack` is below `10 × view.stakes.bigBet`.
- The hint card copies the same two fields only when present (`src/table/hint.ts:154-155`) and renders them as
  `hint-approximate` / `hint-short-stack` (`src/ui/table/HintCard.tsx:29-41`), styled at
  `src/ui/styles.css:1184-1194`.
- Review entry styles: `src/ui/styles.css:1570-1672` (`.review-entry` is a flex column with 6 px gap; explanation
  14px `#c9ced6`; panel background `#1a1d22`, `:1378-1392`).
- Fixtures: `userTurnAt(players)` (`tests/support/table-scenarios.ts`, TASK-8.4) deals a default cash table at
  that size with every bot checking or calling to the user's first preflop decision. `sitAndGoUserAt(bigBets)` is a
  level-1 sit-and-go (blinds 10/20, big bet 40), user seat 5 with `bigBets × 40` chips behind, to act preflop
  after `3:fold 4:fold`. `configForPlayers` puts the user at `min(5, players)` with the button on the next seat
  (`src/table/session.ts:179-191`).
- Tests run with Vitest (`npm test` = `vitest run --coverage`) and Playwright (`npm run e2e`, Chromium and WebKit).
  Harness scenes are bundled from `e2e/support/table-scenes.tsx`; scene names are typed in
  `e2e/support/table-harness-bundle.ts` (`TableScene`, `:445-484`).
- Existing code to reuse (path → what to reuse instead of writing new):
  - `src/advice/recommend.ts` → `approximateLabel`, `shortStackNote`, type `ApproximateLabel` (do not re-derive the
    table or the threshold).
  - `src/table/hint.ts:154-155` → the "spread only when present" pattern.
  - `tests/support/table-scenarios.ts` → `userTurnAt`, `sitAndGoUserAt`, `applyUserAction`/`stepBot`/`nextStep`
    (via `src/table/session.ts`) for the new `raiseThenFold` fixture.
  - `tests/ui/hint-labels.acceptance.test.tsx` → the `text()` and `parts()` HTML helpers (copy them; do not import
    from a test file).
  - `e2e/hint-labels.spec.ts` → the `FONTS`, `VIEWPORT`, `box`, `intersects` helpers and the request-recording
    pattern.
  - `e2e/support/axe.ts` → `expectNoSeriousAxeViolations`.
  - `e2e/support/table-scenes.tsx` → `openReview(table)` (`:151-155`) for the new review scenes.
- Existing tests checked for exact review-entry text or structure (none needs editing):
  - `tests/table/decision-grades.test.ts:155-180` (`storedReviewEntries` edges): reads single fields; 6-max cash
    fixtures. Unaffected.
  - `tests/table/review.test.ts` (`reviewEntries`, unchanged function). Unaffected.
  - `tests/ui/review-panel.acceptance.test.tsx`, `review-numbers`, `review-hinted`, `review-header`, `review-shown`,
    `review-badge` acceptance tests: all use 6-seat cash fixtures (`REVIEW_FOUR`, `SHOWDOWN`, `REVIEW_LOST_48`, …)
    or `TEN_SEAT_SHOWDOWN` (10 seats), so no label and no note render. They match parts by name with regexes
    (`data-part="explanation"`, `moves`, `you`, `advice`, `grade`, `hinted`), which a new sibling `<p>` does not
    disturb. `review-header.acceptance.test.tsx:120-131` compares the replay font (12px) with existing selectors
    only.
  - `tests/ui/sit-and-go-chips.acceptance.test.tsx` uses `flopBetFinished('sit-and-go')` (6 seats, 1,500 chips at big
    bet 80: never below 800). Unaffected.
  - `tests/ui/sit-and-go-no-dollar.acceptance.test.tsx` plays 50 seeded sit-and-go hands and checks only that no
    `$` shows. Labels and note contain no `$`. Unaffected.
  - e2e: `review-numbers.spec.ts:126-144` reads parts by name; `review.spec.ts`, `review-hinted.spec.ts`,
    `review-header.spec.ts`, `review-shown.spec.ts`, `review-badge.spec.ts` run 6-player cash flows or fixed scenes;
    `sit-and-go-chips.spec.ts` and `sit-and-go-see-results.spec.ts` check visibility and chip text, not entry
    structure; `review-speed.spec.ts` (slow group) measures time only. Unaffected.
  - No locked test needs editing, so no unlock commands are needed.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | `storedReviewEntries` works out the label and note from the decision's `PlayerView` with `approximateLabel(view.players.length)` and `shortStackNote(view)` — the exact calls `recommend` makes on the same view (`src/advice/recommend.ts:95-96`). | Store them in the hand record (A-1); thread `GradeResult` objects through to `Table.tsx` (the worker's grade replies are reduced to `HandRecordDecision` before the panel sees them, `src/ui/table/Table.tsx:649`). | Same inputs and same pure functions as the hint, so review and hint agree by construction. No persisted change, no worker-protocol change. | no | n/a |
| D-2 | Option (a): the label is a 13px `#c9ced6` line directly under the "You: … · Advice: …" line, shown exactly as written (lower case); the note is its own paragraph (14px, `#f2f3f5`, weight 600) after the explanation and before the opponent list; parts `data-part="approximate"` and `data-part="short-stack"`. | (b) the label as a tag beside the grade badge; (c) the label added to the Advice text in parentheses. | Same layout as the hint card (TASK-8.4 D-2): the qualifier sits next to the advice it qualifies, and the note stays apart from the explanation. | yes | user (Q-1, auto-accepted) |

## 5. Design

### Files to create / modify
- `src/table/review.ts` — `StoredReviewEntry` gains `approximateLabel?` and `shortStackNote?`; `storedReviewEntries`
  sets them from the view only when present.
- `src/ui/table/ReviewPanel.tsx` — renders `<p data-part="approximate">` after `moves` and
  `<p data-part="short-stack">` after `explanation`.
- `src/ui/styles.css` — styles for `.review-entry [data-part='approximate']` and
  `.review-entry [data-part='short-stack']`.
- `tests/support/table-scenarios.ts` — new exported fixture `raiseThenFold(start)` (A-4).
- `tests/ui/review-labels.acceptance.test.tsx` — new Vitest acceptance test (SPEC-01..SPEC-04).
- `tests/table/review-labels.test.ts` — new unit test (SPEC-05, SPEC-06).
- `e2e/support/table-scenes.tsx` — four lazy review scenes.
- `e2e/support/table-harness-bundle.ts` — the four scene names in `TableScene`.
- `e2e/review-labels.spec.ts` — new Playwright spec (SPEC-07, SPEC-08).

### Components, interfaces and data
- `src/table/review.ts`:
  ```ts
  export interface StoredReviewEntry {
    // … existing fields unchanged …
    /** approximateLabel(view.players.length); present only when it is not null (REQ-041.1, A-2). */
    readonly approximateLabel?: ApproximateLabel;
    /** shortStackNote(view); present only when it is not null (REQ-041.2, A-2). */
    readonly shortStackNote?: string;
  }
  ```
  In `storedReviewEntries`, for each decision `i` with `view = hand.userDecisions[i].view`:
  `const label = approximateLabel(view.players.length); const note = shortStackNote(view);` and spread
  `...(label === null ? {} : { approximateLabel: label })`, `...(note === null ? {} : { shortStackNote: note })`
  into the entry. Import `approximateLabel`, `shortStackNote` and `type ApproximateLabel` from
  `../advice/recommend`. The existing RangeError for mismatched decisions is unchanged and still thrown first.
- `src/ui/table/ReviewPanel.tsx`, inside each `<li class="review-entry">`, in this order:
  1. top row (unchanged)
  2. `<p data-part="moves">` (unchanged)
  3. new: `{entry.approximateLabel !== undefined && <p data-part="approximate">{entry.approximateLabel}</p>}`
  4. chart / numbers (unchanged)
  5. `<p data-part="explanation">` (unchanged)
  6. new: `{entry.shortStackNote !== undefined && <p data-part="short-stack">{entry.shortStackNote}</p>}`
  7. opponent list (unchanged)
  Text is rendered as React text (escaped), like every other entry field.
- `src/ui/styles.css` (after `.review-opponents`):
  - `.review-entry [data-part='approximate']`: `margin: 0; color: #c9ced6; font-size: 13px;`
  - `.review-entry [data-part='short-stack']`: `margin: 0; color: #f2f3f5; font-size: 14px; font-weight: 600;
    overflow-wrap: anywhere;`
  (Values from TASK-8.4 D-2, approved by Q-1 as D-2.)
- `tests/support/table-scenarios.ts`:
  ```ts
  /** TASK-9.9 (A-4): `start` (the user to act preflop) finished with exactly two user decisions: the user raises,
   *  the first bot to act after the user re-raises, every other bot folds (checks where it cannot fold), and the
   *  user folds. Throws unless the hand has a result and two user decisions. */
  export function raiseThenFold(start: TableState): TableState
  ```
  User moves go through `applyUserAction` (so `userDecisions` records the views); bot moves through `stepBot` with
  a policy. The result's `completedHand(...)` is non-null (both start fixtures set a replay code).
- `e2e/support/table-scenes.tsx`: a lazy map (built only when shown, like `LABEL_SCENES`)
  ```ts
  const REVIEW_LABEL_SCENES: Partial<Record<string, () => TableState>> = {
    'five-seat-review': () => raiseThenFold(userTurnAt(5)),
    'six-seat-review': () => raiseThenFold(userTurnAt(6)),
    'eight-seat-review': () => raiseThenFold(userTurnAt(8)),
    'short-stack-review': () => raiseThenFold(sitAndGoUserAt(10)),
  };
  ```
  Its table joins the `table` fallback chain and the scene gets `openReview(table)` as its review (hint stays null).
  `TableScene` gains the four names.

### Rules and algorithms
- Label per entry: from that decision's dealt-in count. Worked examples: 5 players → `approximate (based on 6-max)`;
  8 → `approximate (based on full ring)`; 2, 6, 9, 10 → no field, no element.
- Note per entry: from that decision's own stack (chips behind) and the level's big bet. Worked examples (level 1,
  big bet 40, threshold 400):
  - `raiseThenFold(sitAndGoUserAt(9))`: entry 1 at 360 chips → note; the user raises to 40, so entry 2 at 320 → note.
  - `raiseThenFold(sitAndGoUserAt(10))`: entry 1 at 400 chips (exactly 10 big bets) → no note; entry 2 at 360
    (9 big bets) → note.
  - Any cash table: no note at any stack.
- Both fixtures above are 6-seat sit-and-goes, so neither shows an approximate label.

### Error handling and configuration
- No new errors. `approximateLabel` throws RangeError outside 2–10 dealt-in seats; a captured decision view always
  has 2–10 players, so this cannot occur. No configuration.

## 6. Behaviour specification

### SPEC-01: At 5 players every entry shows "approximate (based on 6-max)"; at 8, "approximate (based on full ring)"
- Verifies: AC#1, DoD#1
- Behaviour: Given `raiseThenFold(userTurnAt(n))` and its `completedHand`, with entries
  `storedReviewEntries(hand, hand.userDecisions.map(decisionRecord))`, When `TableView` renders that table with
  `review={{ entries, open: true }}` (server render, as `tests/ui/review-panel.acceptance.test.tsx:11-15`), Then the
  panel has 2 entries, and each entry has exactly one `<p data-part="approximate">` whose text is exactly:
  - n = 5: `approximate (based on 6-max)`
  - n = 8: `approximate (based on full ring)`
  - n = 3, 4, 7 (also checked): `approximate (based on 6-max)`
  In each entry the `approximate` element comes directly after the `moves` element (the next sibling `<p>`), and the
  explanation element does not contain `approximate`.
- Verification: acceptance `tests/ui/review-labels.acceptance.test.tsx::every entry at 5 players shows approximate (based on 6-max) and at 8 approximate (based on full ring)`

### SPEC-02: At 2, 6, 9 and 10 players no entry shows an approximate label
- Verifies: AC#2, DoD#1
- Behaviour: Given `raiseThenFold(userTurnAt(n))` for each n in 2, 6, 9, 10, When the panel renders as in SPEC-01,
  Then it has 2 entries, none contains `data-part="approximate"`, and the panel's text content does not contain
  `approximate`. Each entry still shows its grade and a non-empty explanation.
- Verification: acceptance `tests/ui/review-labels.acceptance.test.tsx::no entry at 2, 6, 9 or 10 players shows an approximate label`

### SPEC-03: A sit-and-go entry at 9 big bets shows one short-stack sentence apart from the explanation; an entry at 10 shows none
- Verifies: AC#3, DoD#1
- Behaviour: Rendered as in SPEC-01.
  - Given `raiseThenFold(sitAndGoUserAt(9))`, Then both entries have exactly one `<p data-part="short-stack">`
    whose text is exactly `SHORT_STACK_NOTE`
    (`Short stack: you have fewer than 10 big bets left, so you can make only a few more bets before you are all in.`).
    Each entry's text contains `Short stack:` exactly once; its `explanation` element does not contain
    `Short stack`; the note element is the next sibling `<p>` after the explanation and is not inside it.
  - Given `raiseThenFold(sitAndGoUserAt(10))`, Then entry 1 (made at 400 chips, 10 big bets) has no `short-stack`
    element and its text does not contain `Short stack`; entry 2 (made at 360 chips, 9 big bets) has exactly one
    `short-stack` element with `SHORT_STACK_NOTE`.
  - Given the cash `raiseThenFold(userTurnAt(6))`, Then no entry has a `short-stack` element (cash never shows the
    note).
  - Neither sit-and-go hand shows a `data-part="approximate"` element (6 dealt-in seats).
- Verification: acceptance `tests/ui/review-labels.acceptance.test.tsx::a sit-and-go entry at 9 big bets shows one short-stack sentence and an entry at 10 shows none`

### SPEC-04: Review entries agree with the hint for the same decision
- Verifies: AC#1, AC#3
- Behaviour: Given `raiseThenFold(userTurnAt(7))` and `raiseThenFold(sitAndGoUserAt(9))`, When for each decision
  `i` the advice is computed for that decision's view with `recommend(view, userAdviceOptions())` and the entry is
  rendered as in SPEC-01, Then the entry's `approximate` text equals `recommendation.approximateLabel` (or the
  element is absent when it is null), and the entry's `short-stack` text equals `recommendation.shortStackNote`
  (or absent when undefined).
- Verification: acceptance `tests/ui/review-labels.acceptance.test.tsx::each entry shows the same label and note as the hint at that decision`

### SPEC-05: storedReviewEntries sets the two fields only when present
- Verifies: AC#1, AC#2, AC#3, DoD#9
- Behaviour: Given the fixtures below, When `storedReviewEntries(hand, hand.userDecisions.map(decisionRecord))` runs,
  Then:
  - Given `raiseThenFold(userTurnAt(6))`, When `storedReviewEntries` runs, Then for every entry
    `'approximateLabel' in entry` and `'shortStackNote' in entry` are both false.
  - Given `raiseThenFold(userTurnAt(8))`, Then every entry has `approximateLabel === 'approximate (based on full ring)'`
    and no `shortStackNote` key.
  - Given `raiseThenFold(sitAndGoUserAt(10))`, Then entry 0 has no `shortStackNote` key and entry 1 has
    `shortStackNote === SHORT_STACK_NOTE`.
  - Every value set is a member of `Object.values(APPROXIMATE_LABELS)` or is `SHORT_STACK_NOTE`: no new strategy
    text is introduced (DoD#9).
  - The mismatched-decisions RangeError (`Review needs one stored decision per user decision`) is still thrown.
- Verification: unit `tests/table/review-labels.test.ts::stored review entries carry the label and note only when present`

### SPEC-06: Postflop entries carry the note too
- Verifies: AC#3
- Behaviour: Given `completedHand(SHOWDOWN)` (the storyboard hand used in `tests/table/decision-grades.test.ts:155-164`;
  four decisions: preflop, flop, turn, river; the file sets `vi.setConfig({ testTimeout: 30_000 })` as
  `decision-grades.test.ts:42` does), with every decision's view replaced by a
  copy that has `gameType: 'sit-and-go'` and the user's player `stack: 9 * view.stakes.bigBet`, and the stored
  decisions from the original hand, When `storedReviewEntries` runs, Then all four entries (including the three
  `basis: 'equity'` ones) have `shortStackNote === SHORT_STACK_NOTE`, and none has an `approximateLabel` key
  (6 players).
- Verification: unit `tests/table/review-labels.test.ts::postflop entries carry the short-stack note from their own view`

### SPEC-07: In the browser, the labels show in review entries at 5 and 8 players and the note in a short-stack sit-and-go; none at 6
- Verifies: AC#1, AC#2, AC#3, DoD#1, DoD#7, DoD#8, DoD#12
- Behaviour: In Chromium and WebKit, with requests recorded, each scene opened with `openTableScene` and the panel
  `complementary` region `Hand #1 review` visible:
  - (a) `five-seat-review`: 2 `li[data-entry]`; each has exactly one `[data-part="approximate"]` with exact text
    `approximate (based on 6-max)`. axe reports zero serious or critical violations.
  - (b) `eight-seat-review`: each of the 2 entries has exactly one `[data-part="approximate"]` with text
    `approximate (based on full ring)`.
  - (c) `six-seat-review`: zero `[data-part="approximate"]` and zero `[data-part="short-stack"]` in the panel.
  - (d) `short-stack-review` (`sitAndGoUserAt(10)`): entry 1 has zero `[data-part="short-stack"]`; entry 2 has exactly
    one, visible, with text `SHORT_STACK_NOTE`; entry 2's `[data-part="explanation"]` does not contain
    `Short stack`. axe reports zero serious or critical violations.
  - Every recorded `http(s)` request is to `http://localhost:4173`. No request leaves the machine.
  Scenes are deterministic (fixed fixtures, graded in the page, no random seat; A-5). The test opens 4 scenes only.
- Verification: acceptance `e2e/review-labels.spec.ts::review entries show the approximate label and the short-stack note`

### SPEC-08: The label and note fit inside the review panel with default and wide fonts
- Verifies: DoD#7
- Behaviour: At 1280×720 only (REQ-060's minimum; TASK-8.4 D-build-1), for each font set in default and wide (the
  `Verdana, "DejaVu Sans", sans-serif !important` stand-in for Linux fonts), for scenes `eight-seat-review` (label)
  and `short-stack-review` (note): the panel `aside.review-panel` has `scrollWidth <= clientWidth`; every
  `approximate` and `short-stack` element lies horizontally inside its `li.review-entry` box; and the panel box does
  not intersect the table region (`section[aria-label="Table"]`). Line count is not asserted (the note may wrap).
- Verification: acceptance `e2e/review-labels.spec.ts::the label and note fit inside review entries with default and wide fonts`

### SPEC-09: Every check stays green with no existing test edited
- Verifies: DoD#2, DoD#3, DoD#4, DoD#5, DoD#6, DoD#8, DoD#10
- Behaviour: `npm run lint`, `npm run typecheck` and `npm test` exit 0. The golden-spot suite passes unchanged (no
  advice change). Coverage stays ≥ 90% in engine/bots/advice/statistics and ≥ 70% overall. No file under
  `src/engine`, `src/bots`, `src/advice` or `src/stats` changes, so they import no UI code, and the 10,000-hand
  playtest is unaffected (DoD#6 is N/A: no engine, bot or advice change). No new dependency and no new network
  request. `git diff --stat <base>` shows no change to any existing test file other than the additions to
  `tests/support/table-scenarios.ts`, `e2e/support/table-scenes.tsx` and `e2e/support/table-harness-bundle.ts`.
  The existing review suites listed in §10 pass unedited. CI is green on the branch.
- Verification: command `npm run lint && npm run typecheck && npm test && npx playwright test e2e/review-labels.spec.ts e2e/review.spec.ts e2e/review-numbers.spec.ts e2e/review-hinted.spec.ts e2e/review-header.spec.ts e2e/sit-and-go-chips.spec.ts`

### SPEC-10: Documentation
- Verifies: DoD#9, DoD#11
- Behaviour: The story doc is published to Backlog.md. It covers where the label and note appear (Q-1), that they
  are worked out from each decision's view and not stored (A-1, D-1), and the dealt-in-count rule (A-3). No strategy
  content is added (DoD#9 is N/A beyond SPEC-05's check).
- Verification: manual `backlog doc list --plain` shows the TASK-9.9 story doc

## 7. Edge cases
- Exactly 10 big bets: no note (SPEC-03, SPEC-05, SPEC-07 entry 1).
- Stack changes within a hand: each entry uses its own decision's stack (SPEC-03 `sitAndGoUserAt(10)`: entry 1 none,
  entry 2 note).
- Cash table with a short stack: never a note (`shortStackNote` checks `gameType`; SPEC-03 cash case).
- Both label and note in one entry (a sit-and-go at 3–5, 7 or 8 players with a short stack): both render, each in
  its own place; the rendering of each is independent (SPEC-01, SPEC-03). Not separately fixtured.
- A sit-and-go that has shrunk to an approximate size: the label follows the dealt-in count (A-3).
- Review not yet graded (`entries: null`): unchanged, nothing to render.
- Postflop (equity) entries: SPEC-06.
- Invalid input, duplicates, concurrency, permissions: N/A. Both values come from in-app pure functions on the
  decision-time view and render as escaped text.

## 8. Security considerations
- Trust boundary: none new. Both strings are code constants chosen by in-app pure functions; nothing is read from
  storage or the network. They render as React text (escaped).
- No new dependency, network request, storage, persisted field or randomness. Secrets, authn/authz: N/A.

## 9. Non-functional
- Cost: two pure calls per entry (a lookup and a stack comparison). No new slow test; nothing is added to the
  opt-in slow group.
- Every new Vitest case uses preflop chart advice except SPEC-06, which reuses the existing storyboard decisions
  (already graded by `decisionRecord` in `tests/table/decision-grades.test.ts`).
- The e2e spec opens 4 deterministic scenes in SPEC-07 and 2 scenes × 2 font sets in SPEC-08.
- Accessibility: axe zero serious or critical violations with both lines shown (SPEC-07). `#c9ced6` and `#f2f3f5`
  on `#1a1d22` are the panel's existing text colours.

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run build && npm run preview -- --port 4173`, then New game → Players 5 (or 8) → Start game →
  play a hand past your first decision (any action but a first preflop fold) → the Hand review panel opens.
- New tests (path → SPEC ids):
  - `tests/ui/review-labels.acceptance.test.tsx` → SPEC-01, SPEC-02, SPEC-03, SPEC-04 (every push).
  - `tests/table/review-labels.test.ts` → SPEC-05, SPEC-06.
  - `e2e/review-labels.spec.ts` → SPEC-07, SPEC-08 (every push, Chromium and WebKit).
- Existing tests to edit: none. No locked test is touched, so no unlock commands are needed (§3 "Existing tests
  checked").
- Also run unedited: `tests/ui/review-panel.acceptance.test.tsx`, `tests/ui/review-numbers.acceptance.test.tsx`,
  `tests/ui/review-hinted.acceptance.test.tsx`, `tests/ui/review-header.acceptance.test.tsx`,
  `tests/ui/review-shown.acceptance.test.tsx`, `tests/ui/review-badge.acceptance.test.tsx`,
  `tests/ui/sit-and-go-chips.acceptance.test.tsx`, `tests/ui/sit-and-go-no-dollar.acceptance.test.tsx`,
  `tests/table/decision-grades.test.ts`, `e2e/review*.spec.ts` (not `review-speed`, slow group),
  `e2e/sit-and-go-chips.spec.ts`, `e2e/hint-labels.spec.ts`.
- Judge's end-to-end scenario: build and preview; New game → Players 5 → Start game; play until a hand opens the
  review; every entry shows "approximate (based on 6-max)" directly under the You · Advice line. Repeat with
  Players 8 ("approximate (based on full ring)") and Players 6 (no label). The short-stack note is checked through
  the `short-stack-review` scene (a real sit-and-go starts at 1,500 chips, 37.5 big bets).

## 11. Open questions
- None. Q-1 is resolved as D-2 (see `doit/TASK-9.9/qa.md`).

## 12. Clarifications log
See `doit/TASK-9.9/qa.md`.
