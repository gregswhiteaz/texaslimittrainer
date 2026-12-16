# Hand Review panel (TASK-9.1, TASK-9.3, TASK-9.4, TASK-9.5, TASK-9.6, TASK-9.7, TASK-18.1, TASK-18.2, TASK-18.3, TASK-18.4)

After a hand in which the user made a decision (other than a lone preflop fold), the Hand Review panel opens beside
the table with one entry per user decision, in order (REQ-043). Each entry shows the numbers and the reason behind
the advice, in the hint card's own words (`docs/ui/hint.md`), so the review matches the hint the user could have
seen at that decision (REQ-036.2).

## Header

The panel opens with the heading "Hand #N review". Under it a one-line subtitle (`data-part="summary"`, 14 px)
sums up the hand, then a small replay line (12 px):

| Part                    | Shows                                                                      | Example                                                    |
| ----------------------- | -------------------------------------------------------------------------- | ---------------------------------------------------------- |
| `result`                | the user's net result for the hand                                         | "You lost $48", "You won $56", "You broke even"            |
| "Your hole cards" group | the user's two hole cards, drawn as small cards (24 × 34 px)               | A♥ 9♠                                                      |
| `position`              | the user's position name, the same name the table shows on the user's seat | "Cutoff"                                                   |
| `replay`                | the hand number and the hand's replay code (`replay-code`, monospace)      | "Hand #133 · Replay code 9e3779b9000000010000000200000003" |

- **Net result.** The user's share of every pot award, plus any uncalled amount returned to the user, minus every
  chip the user put in (blinds included). It always equals the user's final stack minus the starting stack.
  Amounts use `$` in cash and sit-and-go alike.
- **Replay code.** The same code the hand record stores as `replayCode` (REQ-013.5), so it can be quoted in a bug
  report. It is shown only after the hand ends, inside the review panel; never during the hand (REQ-013.4).
- **Source.** `reviewSummary(hand, handNumber)` in `src/table/review.ts`, built by `TableView` from the finished
  hand in memory (`completedHand(table)`) and the table's hand number. Nothing is stored or graded again. If the
  hand has no result yet, the panel shows no subtitle and no replay line.

## Shown hands

Between the header and the decisions, a "Shown at showdown" list (`ul.review-shown`, 14 px) has one line for each
opponent who turned their cards face up at showdown, in showdown order:

> Ben showed K♦ 7♣ · Pair of kings

- **Who is listed.** Only opponents whose hand was shown at showdown (casino show/muck order, TASK-1.15). The
  user's own seat is left out even when the user showed; the user's cards are in the header. After a fold-out, or
  when every opponent mucked, there is no list.
- **Parts.** `<li data-review-shown="<seat>">` with the name (`review-shown-name`, "Ben showed"), the two cards
  drawn as small cards (24 × 34 px) in a group named "Ben's shown cards", and the hand name (`review-shown-hand`,
  the best five-card hand from the shown cards and the board, as the table's "Hand over" block names it).
- **Source.** `shownOpponents(hand)` in `src/table/review.ts` reads only the finished hand's `shown` field
  (`CompletedHand.shown`, the hands shown at showdown), the same data the hand record stores as `shown`. Nothing
  else that holds hole cards is read.
- **Never revealed.** Mucked and folded hands never appear in the panel: not in its text, its accessible names,
  its card image labels or the data passed to it. There is no way to ask for them (REQ-043.6). The replay code is
  never used to deal cards again for display.

## Bluff labels (TASK-18.1, TASK-18.2)

Directly below the "Shown at showdown" list, one line names each shown bot that bluffed, with the latest street on
which it did (REQ-115):

> Ben bluffed the flop with queen high.

- **Texts.** Three forms, one per kind of bluff:
  - Air on any street: "<Name> bluffed the <flop|turn|river> with <rank> high." — e.g. "Ben bluffed the flop with
    queen high." The rank word (two, three, … ten, jack, queen, king, ace) is always the higher of the bot's two
    hole cards, even when a board card is higher (J♠ 7♦ on A♣ Q♥ 9♣ 4♦ 2♠ is "jack high").
  - Draw on the flop or turn: "<Name> semi-bluffed the <flop|turn> with a <draw>." — e.g. "Ben semi-bluffed the turn
    with a flush draw."
  - Draw on the river: "<Name> bluffed the river with a missed <draw>." — e.g. "Ben bluffed the river with a missed
    flush draw."
  - The three draw descriptions: "flush draw" (a four-flush using a hole card), "straight draw" (an open-ended
    four-card run using a hole card) and "flush and straight draw" (both at once).
- **Bluff streets.** A street counts when the bot has a `bet` or `raise` action on it in the hand's public actions
  and its hand is Air or Draw class in the range model (`classifyCombo` in `src/advice/ranges.ts`) on that street's
  board: the flop is the first 3 board cards, the turn 4, the river 5. Preflop raises never count (there is no
  board). A street where the bot's cards with that board make a straight or a flush never counts, even when the
  range model calls the hand Air or Draw (a board-made hand, e.g. A♦ 2♥ on 5♣ 6♦ 7♥ 8♠ 9♣).
- **Latest street.** Each bot gets at most one line, naming the latest bluff street: a bot that bet the flop with
  Air and the river with Air reads "… bluffed the river with queen high."; a bot that bet the flop with Air and then
  bet the turn and river after pairing reads "… bluffed the flop with queen high." (the later Pair bets do not
  count); when the river is board-made, the line falls back to the latest earlier bluff street, or there is none. A
  draw is described as it stood on the named street, even if it completed later.
- **Who is labelled.** Only bots whose cards were shown at showdown. Never the user, even when the user showed;
  never folded or mucked hands; never a bot that bet or raised only with Pair or Strong hands, or only checked and
  called. After a fold-out there is no label.
- **Source.** `bluffLabels(hand)` in `src/table/review.ts` reads only the hand's `shown` cards, `board`, public
  `actions` and seat names; each street's Air or draw kind comes from `bluffHand(hole, board)` in
  `src/advice/ranges.ts`. It never reads a bot's style, bot id or the playtest harness record (REQ-115.1,
  REQ-110.11), so two hands with the same cards and actions get the same labels whatever bot sat in the seat.
- **Placement.** One `<p class="review-bluff" data-review-bluff="<seat>">` per labelled bot, in ascending seat order,
  after `ul.review-shown` and before the Decisions list; plain text (no role, no extra accessible name), styled like
  the shown list (14 px, `#a7aeb8`). With no label nothing is rendered.
- **Stored data.** Labels are computed when the review renders; nothing new is stored.

## What an entry shows

| Part (`data-part`)        | Preflop                                                                  | Flop, turn, river                                                                                          |
| ------------------------- | ------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------- |
| `street`, board, `grade`  | "Preflop", no cards, the grade badge                                     | street name, the board at that decision, the badge                                                         |
| `hinted`                  | a "hinted" tag after the badge, only if Hint was opened at this decision | same                                                                                                       |
| `moves` (`you`, `advice`) | "You: Raise to $8 · Advice: Raise to $8"                                 | same                                                                                                       |
| `chart`                   | the chart basis, e.g. "From the 6-max chart: raise A9o from the cutoff"  | absent                                                                                                     |
| `equity`, `required`      | absent                                                                   | "Equity 37.1%" and "Required equity 11.8%"                                                                 |
| `explanation`             | the stored explanation, exactly as stored                                | same                                                                                                       |
| `bluff-check`             | absent                                                                   | river only: the bluff check tip whenever the user owed chips — call, fold or raise (see "Bluff check tip") |
| "Opponent ranges" list    | one line per live opponent: "Ava: typical player"                        | one line per opponent the advice read: "Ben: based on 40 hands of this opponent" or "Eli: typical player"  |

Opponent lines are `<li data-opponent="<seat>">` items (not `data-seat`, which the table's own seat and winner
lists use). Long explanations and many opponent lines wrap inside the 400 px panel; at 1280 × 720 the page scrolls
vertically, never horizontally, even at a ten-seat table.

## Bluff check tip (TASK-18.3, TASK-18.4)

On the entry of every river decision where the user owed chips — whether the user called, folded or raised — one
line directly after the explanation shows how often the last bet or raise has to work as a bluff and how often that
player must be bluffing for a call to pay (REQ-116):

> Bluff check: Ben's $8 bet into $40 must make you fold 16.7% of the time (1 in 6). Calling $8 to win $48 pays if
> Ben is bluffing at least 14.3% of the time (1 in 7).

- **Text.** "Bluff check: <Name>'s <b> <bet|raise> into <P> must make you fold <f> of the time (1 in <n>). Calling
  <c> to win <w> pays if <Name> is bluffing at least <r> of the time (1 in <m>)."
- **Who is named.** The last player who bet or raised on the river before the user acted, with "bet" or "raise" as
  that player's action was. After "Ava bets $8, Ben raises to $16" the tip names Ben.
- **Numbers.** `b` = the chips that player added with that bet or raise (a raise-to minus the raiser's earlier river
  chips); `P` = the chips in the middle before it (the sum of every earlier action's chips); `c` = the legal call
  amount; `w` = the pot the call can win (all pots plus all
  street contributions, or the capped pot on a short all-in call) — `c` and `w` come from `callOdds(view)` in
  `src/advice/postflop.ts`, the same numbers the advice uses.
  - `f = b ÷ (P + b)` — the bet's break-even fold share.
  - `r = c ÷ (w + c)` — always the entry's Required equity, character for character.
  - Percentages have one decimal, rounded half up, as Required equity is.
  - "1 in n" is the nearest whole number of (P + b) ÷ b (and "1 in m" of (w + c) ÷ c), halves rounded up, computed
    from the exact fraction: 36 ÷ 8 = 4.5 reads "1 in 5", 44 ÷ 8 = 5.5 reads "1 in 6".
- **Units.** Cash amounts in dollars ("$8", "$1,240"); Sit & Go amounts in chips with thousands separators ("Ben's
  400 bet into 1,200 … Calling 400 to win 1,600").
- **Fixed when the user acts.** `c` and `w` come from the decision's view, taken before the user acts, so a fold, a
  call and a raise of the same bet show the same tip — a raise does not change "Calling $8 to win $48".
- **Re-raise example.** Ben bets $8 into $40, the user raises to $16, Ben re-raises to $24, and the user calls: the
  call's entry reads "Bluff check: Ben's $16 raise into $64 must make you fold 20.0% of the time (1 in 5). Calling $8
  to win $80 pays if Ben is bluffing at least 9.1% of the time (1 in 11)." — Ben's re-raise adds $24 − $8 = $16, and
  the user's raise entry keeps the $8-bet tip above.
- **When it shows.** On every river entry where something is owed (the user called, folded or raised). No tip on
  preflop, flop or turn entries, or on a river check or bet (nothing owed); a river with two user decisions shows each
  entry's own tip, or none.
- **Same either way.** The tip reads only the decision's public actions, pots and legal call, the seat names and the
  unit — never shown cards, bot styles or the replay code — so it is identical whether the bettor was bluffing or
  not (REQ-116.7).
- **Placement.** A plain `<p data-part="bluff-check">` directly after `<p data-part="explanation">`, before the
  short-stack note and the "Opponent ranges" list; no role, no live region; styled like the explanation (14 px,
  `#c9ced6`, wraps inside the panel).
- **Stored data.** `bluffCheckTip(view, names, unit)` in `src/table/review.ts` runs when the review entries
  are built (`StoredReviewEntry.bluffCheck`); nothing is stored and the hand record format is unchanged.

## Hinted tag

An entry whose decision was made with help shows a small outlined "hinted" tag right after its grade badge
(REQ-040.2, REQ-043.5):

- **When it shows.** Iff the stored decision's `hinted` flag is true (`HandRecordDecision.hinted`, TASK-8.2). The
  flag is set when Hint was opened at that decision before acting, even if it was hidden again before acting.
  Other entries of the same hand show no tag, and a hand with no hinted decision shows none.
- **The grade still shows.** A hinted decision is graded as usual: a hinted Major error reads "Major error" and
  "hinted". The tag is an outlined pill (`#d7dce3` text, `#a7aeb8` border), never a filled badge, so it is not
  read as a fourth grade.
- **Markup.** The badge and the tag sit together in `<span class="review-verdict">`:
  `<span data-part="grade" …>Major error</span><span data-part="hinted" class="hinted-tag">hinted</span>`.
- **Wrapping.** `.review-entry-top` wraps. When the street, the board and the verdict group don't fit on one line
  (a river entry with a tag), the verdict group moves whole to a second line, still right-aligned, so the panel
  never scrolls horizontally.

## Grade summary badge (auto-open off)

Whether the panel opens by itself is the auto-open setting (REQ-050.2): the Settings Play checkbox `Open the hand
review panel after every hand` (TASK-12.6), on by default and saved at once as `autoOpenReview` in the settings
record (`docs/storage/settings.md`). App passes it to `Table` as the `autoOpenReview` prop (on while the launch read
is still pending). The setting is read when each hand ends, so a change, also one made in the Table's Settings
overlay, applies from the next hand end; a panel or badge already showing is left as it is.

When a hand ends, `afterHandReview(hand, autoOpen)` (`src/table/review.ts`) decides what the table shows:

| Hand                                                                              | Auto-open on | Auto-open off |
| --------------------------------------------------------------------------------- | ------------ | ------------- |
| No user decision                                                                  | nothing      | nothing       |
| A lone preflop fold graded Correct (the check panel)                              | nothing      | nothing       |
| A lone preflop fold graded Minor or Major error (TASK-15.2)                       | the panel    | the panel     |
| Any other hand with a user decision (including call or raise, then fold, preflop) | the panel    | the badge     |

A lone preflop fold is decided by its grade, once it is known: see "Review after a wrong lone preflop fold" below.

The badge is a button in the Deal next hand slot under the table. Its text counts the hand's stored grades
(`reviewBadge`): `"<n> Major"` and `"<m> Minor"`, zero counts left out, joined by `", "`; with no errors it reads
`All correct`. Correct grades are not counted. Examples: `1 Major, 1 Minor`, `3 Major`, `1 Minor`, `All correct`.
Its accessible name is `Open hand review: <text>`.

Its colour is the worst grade's badge colour (`data-worst`): major `#a3151c`, minor `#9a5b00`, correct `#2f6fe0`,
with white text. The text always states the grades, so colour is never the only signal.

Lifetime: the badge appears once the hand's grades are stored for the review (if grading fails there is no badge and
no further deal). It shows only while the hand's result is on screen and no review is held, and it goes when the
next hand is dealt. The badge never holds the next hand: without a click the next hand is dealt 1.5 s after the
result. Clicking it opens the panel for that hand, held as with auto-open on, so the next hand waits for Deal next
hand. When the user busts with auto-open off, nothing is held and the bust dialog opens over the badge.

A held review or a badge never outlives its hand number (TASK-12.6). When the shown hand number changes, the
render-time `scopeToHand` (`src/ui/table/Table.tsx`) drops both, so a badge click that lands while the next hand is being
dealt cannot hold that hand with the earlier hand's review.

## Check panel (TASK-15.1)

When the user's first decision of a hand is a preflop Fold graded Correct, a check panel flashes over the felt.
`showsCheckPanel(index, decision)` (`src/table/check-panel.ts`) is true iff the decision is the hand's first (index
0), its street is preflop, its action is Fold and its stored grade is `correct` (also a Correct fold by the
alternative rule). Examples: 7-2 offsuit folded first preflop shows it; aces folded preflop (not `correct`) do not;
call then fold, raise then fold, and call preflop then fold on the flop never show it at either decision.

Where the grade comes from: the advice worker's grade, requested the moment the user acts (TASK-9.3). When that
grade resolves, `requestNewGrades` calls its `onGraded(index, entry)` hook once (never for a retried grade),
`useTableSession` passes it on as `onDecisionGraded(handNumber, index, entry)`, and the Table shows the panel if the
rule holds and the hand is still the one on screen. Nothing is graded on the main thread. A grade that fails shows
no panel.

Look: a 120 × 120 px black (`#000000`) square with a 20 px corner radius, centred over the felt (`.table-felt`), with
a 72 px check in `#34c759` (stroke 3 in a 24-unit viewBox, round caps and joins). No animation: it appears and goes
in one frame.

Announcement (TASK-15.4): the panel itself is `aria-hidden`, so the Table keeps one always-mounted, visually hidden
`aria-live="polite"` region (`.check-announcement`, no `role`) that reads "Correct fold" while the panel is up and is
empty otherwise; a reduce-motion CSS guard keeps any `animation` or `transition` off `.check-panel`.

Timing: visible for `CHECK_PANEL_MS` (1.0 s) from the moment the grade arrives, a worker round trip after the fold,
while the bots finish the hand. It never holds the deal: the next hand is still dealt 1.5 s after the result, so
the panel is always gone before it.

Settings pause (TASK-15.5): while the Settings overlay is open, the panel's 1.0 s is paused with the rest of play.
`useCheckPanel(paused, now)` gets the Table's `settingsOpen` flag (the one that sets `frozen`) and `clockNow`; on
pause it keeps the time left (`holdWait` from `src/table/frozen-wait.ts`) and runs no timer, and on Close it hides
after exactly that time left (shown 0.4 s, then Settings: gone 0.6 s after Close). A grade that lands with the
overlay already open shows the panel at once and starts its full 1.0 s at Close. The deal is unchanged: TASK-12.3's
frozen wait holds it across the overlay, so it still comes 1.5 s of outside-overlay time after the result, after the
panel has gone. A hidden tab and the rebuy/leave prompts do not pause the panel.

It takes no focus and blocks nothing: it is `aria-hidden`, holds no focusable element (the SVG is
`focusable="false"`), is rendered only while visible, and has `pointer-events: none`, so clicks and taps reach
whatever is beneath.

Same rule everywhere (TASK-15.3): the rule and its 1.0 s timer have no game-type or speed branch, so the panel
behaves the same in a cash game and a Sit & Go, at Rapid and at Realistic speed. Viewing a hint does not change
it: the grade request never carries `hinted` (only the stored entry does), so a Correct lone fold after a hint
still shows the panel. A fold forced by Leave table is not a decision: `foldUserToLeave` folds the hand without
adding to `userDecisions`, so no grade is requested and no panel is shown. A grade that arrives for a hand no
longer on screen is ignored (the `handNumber` check in `Table.tsx`). Tests: `e2e/check-panel-modes.spec.ts`,
`tests/table/check-panel-modes.acceptance.test.ts`, `tests/ui/check-panel-stale.acceptance.test.tsx`.

Follow-ups: the "Correct fold" announcement and reduced-motion
handling (TASK-15.4), and pausing the timer while Settings is open (TASK-15.5).

## Review after a wrong lone preflop fold (TASK-15.2)

A lone preflop fold is a hand whose only user decision is a preflop Fold (`isLonePreflopFold`,
`src/table/review.ts`). At hand end `afterHandReview` still returns `'none'` for it, because its grade may not be
known yet. Instead the Table holds the deal in a `foldWait` state (`src/ui/table/Table.tsx`) that shows nothing: no
panel, no badge and no Deal next hand. When the hand's grades arrive (`onHandGraded`),
`afterGradedLoneFold(hand, decisions)` decides:

- `'deal'` (graded Correct): the hold is released and the next hand is dealt 1.5 s later, as before. The check
  panel flashes as described above. The grade usually lands before the result, so no delay is visible.
- `'panel'` (graded Minor or Major error): the Hand Review opens with one entry for the fold (street, You Fold, the
  advice, the grade and the explanation), whatever the auto-open setting. Nothing is dealt until the user chooses
  Deal next hand. No check panel and no badge appear.

Example: pocket aces folded in the cutoff (Major error, advice Raise), or pocket twos folded in the small blind when
everyone has folded to the user (Minor error: "Calling is also fine, because this hand is close to the line").

The deal waits for the grade rather than racing a timer, so a slow worker can never let a wrong fold pass. If
grading fails, the save-failed dialog applies and nothing is dealt; a successful Retry applies the rule once. A
repeated grading of the same hand (a retried save) never re-opens a review the user closed. Leave table works as
before.

Statistics do not change: grading, the stored hand and session records, error counts and rates, and leak
statistics are exactly as in v1.0.0. `tests/table/lone-fold-stats.acceptance.test.ts` checks this against a fixture
captured at v1.0.0.

## Where it comes from

- **Stored decision.** Every part comes from the hand's stored decision entries (`HandRecordDecision`,
  `docs/storage/hand-records.md`): `storedReviewEntries(hand, decisions)` in `src/table/review.ts`. The grade, the
  advised move, the equity numbers, the explanation and the opponent basis are read, never recomputed.
- **Decision time, in the worker.** Each entry was graded when the user acted, by the advice worker's `grade`
  request with that decision's observed-stats snapshot. The hand's record and the review use the same entries.
  So stats that change later (for example an opponent reaching 30 observed hands at the end of the hand) do not
  change what the review shows.
- **Chart line.** The record has no chart cell, so the preflop line is formatted at display time with
  `chartBasisText` from the decision's chart size, chart position and hand class (the inputs the preflop advice
  uses) and the stored advised action (TASK-9.3 A-4). It equals the hint's line.
- **Names and boards** come from the hand just played (`CompletedHand`), which is in memory when the review opens.

## Timing

The result and the held next hand (Deal next hand) appear as soon as the hand ends. The panel appears once every
grade of the hand has come back from the worker, which is normally already the case. There is no loading text. If
a grade request fails, the hand record cannot be saved: the failure is logged, the panel does not open and no
further hand is dealt (the hand-record write-failure rule). A grade that fails mid-hand is handled when it is
requested, so it is not an unhandled rejection and shows no error screen; the hand plays to its result first
(TASK-9.10, `docs/ui/navigation.md` "Failed decision grade").

## Security

Stored strings (the explanation and opponent basis text) are untrusted once read back from storage, so the panel
renders them as React text nodes only, never as HTML.

Opponents' hole cards are hidden information (REQ-025, REQ-043.6). The panel gets only the user's cards, the board
and the hands shown at showdown; the full deal (every seat's hole cards, the deck, or a deck rebuilt from the replay
code) never reaches it (TASK-9.5).
