# Hand records (REQ-052)

Every completed hand is written once to IndexedDB as a permanent hand record. Later screens (hand review,
session report, statistics) rebuild hands from these records. Records are only ever added: nothing in the app
changes or deletes them, except the one-time version 6 migration that marks hands stored before decisions were
recorded as unreviewable (TASK-13.6, below).

- `src/table/hand-record.ts` (headless): the `HandRecord` type, `handRecord(…)` builder, `parseHandRecord(…)`
  validator and the `HandStore` interface.
- `src/storage/hand-store.ts` (browser): the IndexedDB `HandStore` (`openHandStore`, app-wide
  `sharedHandStore`).
- `src/ui/table/useTableSession.ts`: writes the record when a hand ends and holds the next deal until the
  write has finished.
- The session record written with each hand (database version 2, store `sessions`) is described in
  [sessions.md](sessions.md).

## Database

| Item         | Value                                                                                              |
| ------------ | -------------------------------------------------------------------------------------------------- |
| Database     | `tlh-trainer`, version `6` (the schema version of every store; see [migrations.md](migrations.md)) |
| Object store | `hands` (and `sessions` since version 2, `reports` since 3, `settings` since 4, `meta` since 5)    |
| Key          | `keyPath: ['sessionId', 'handNumber']` (compound, no auto-increment)                               |
| Indexes      | none besides the primary key                                                                       |

The upgrade runs the ordered migration steps of `APP_SCHEMA` ([migrations.md](migrations.md)): step 0→1
creates `hands`; 1→2 adds `sessions` and leaves `hands` and its records untouched. Step 2→3 adds `reports`,
3→4 adds `settings` with its default record ([settings.md](settings.md)), 4→5 adds `meta`, and 5→6 marks
legacy hands unreviewable. An open connection closes itself on `versionchange`. If
another connection does not close (`blocked`, e.g. an older build), the open rejects with
`UpgradeBlockedError` instead of waiting (the callers show their existing failure states),
and the next store call retries the open. While the blocked request is still pending, a new open would queue
behind it, so store calls wait at most 100 ms for it to finish and otherwise reject with `UpgradeBlockedError`;
a blocked open that later succeeds closes its connection at once. An open that gets no first answer
(`blocked`, `upgradeneeded`, `success` or `error`) within 10 s (`OPEN_TIMEOUT_MS`, e.g. a second tab queued
behind another tab's blocked upgrade) is handled the same way as a blocked one.

## Record fields

Values are plain structured-clone data. Cards are engine integers 0..51 (`src/engine/cards.ts`).

| Field           | Type                                             | Meaning                                                                                                                         |
| --------------- | ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------- |
| `sessionId`     | string, 32 lowercase hex                         | One per table mount (new game), from `crypto.getRandomValues(new Uint8Array(16))`                                               |
| `handNumber`    | integer ≥ 1                                      | `TableState.handNumber`                                                                                                         |
| `completedAt`   | string, ISO-8601 UTC                             | When the hand ended, e.g. `2026-11-17T14:32:05.000Z`                                                                            |
| `replayCode`    | string, 32 lowercase hex                         | The hand's replay code                                                                                                          |
| `gameType`      | `'cash'` \| `'sit-and-go'`                       | Game type                                                                                                                       |
| `stake`         | `{ smallBet, bigBet }`                           | Cash stake, or the sit-and-go level limits                                                                                      |
| `level`         | integer ≥ 1 \| null                              | null for cash; the sit-and-go level (1 until TASK-5.4)                                                                          |
| `stakes`        | `{ smallBlind, bigBlind, smallBet, bigBet }`     | Blinds and bets actually played                                                                                                 |
| `lineUp`        | `'Mixed'` \| `'Tough'` \| `'Soft'` \| `'Custom'` | Line-up name                                                                                                                    |
| `button`        | seat 1..10                                       | Dealer button for this hand                                                                                                     |
| `userSeat`      | seat 1..10                                       | The user's seat                                                                                                                 |
| `seats`         | array of seat entries (below), ascending seat    | Every dealt-in seat                                                                                                             |
| `userHoleCards` | `[Card, Card]`                                   | The user's own hole cards                                                                                                       |
| `actions`       | `{ street, seat, type, amount, added }[]`        | Blinds first, then every action in order (`ActionRecord`)                                                                       |
| `decisions`     | decision entries (below), 0..400                 | One per user decision, in order (since TASK-3.12)                                                                               |
| `forcedFold`    | `true`, optional                                 | Only on a hand the user left mid-hand (TASK-10.2): the user's last non-blind action is a fold that is not a decision            |
| `unreviewable`  | `true`, optional                                 | Only on a hand stored before decisions were recorded (TASK-13.6); its `decisions` is `[]`                                       |
| `board`         | `Card[]`, 0..5                                   | Community cards dealt                                                                                                           |
| `shown`         | `{ shown: { seat, holeCards }[] }` \| null       | Hands shown at showdown; null for a fold-out                                                                                    |
| `result`        | `{ endedBy, showdown, awards, returned? }`       | `HandResult`: shown hands with rank, pot awards (`{ pot, amount, winners: { seat, amount }[] }`), and any uncalled bet returned |

Seat entry: `{ seat, kind: 'user' | 'bot', botId, name, style, startingStack }`. `botId` and `style` are null
for the user. `botId` is a whole number unique within the session: at seating, bots get 1..k in ascending seat
order, and a replacement bot gets the next unused number (`TableState.nextBotId`), so a bot is identified
across sessions by `(sessionId, botId)`.

Records do not list bots' unshown hole cards, but they do store the replay code (required by REQ-052.2),
from which the full deck, including every bot's hole cards, can be rebuilt. Screens that read records must
show only the user's cards and cards shown at showdown, and must never deal cards from a stored replay code
for display. Records never hold the user's decision views (`PlayerView`) or the observed-stats snapshots.
Extra fields from a later version are ignored on read.

A stored replay code deals the same cards in every later version (REQ-110.12): the same hole cards to every seat
and the same board. Bot actions can differ, because the bots may have changed. `tests/playtest/v110-deals.acceptance.test.ts`
checks 40 replay codes captured at tag `v1.1.0` (`tests/fixtures/v1.1.0/deals.json`).

### Decision entries

Each entry is graded at the moment of the decision, off the main thread (TASK-9.3). Right after the user acts,
`useTableSession` sends the advice worker one `grade` request with that decision's view, action and observed-stats
snapshot (`requestDecisionGrade`, tracked per hand by `src/table/decision-grades.ts`). The worker answers with
`gradeView(view, action.type, userAdviceOptions(observed))`, where `userAdviceOptions` (`src/advice/recommend.ts`)
is also what the worker uses for `recommend`, the hint's request. `decisionEntry(result, decision)` turns the reply
into the stored entry. At hand end `handWrite(table, meta, decisions)` passes these entries to
`handRecord(hand, meta, decisions)`, which copies them and grades nothing; the Hand Review is built from the same
entries (`docs/ui/review.md`). Stats gathered later in the hand or session never change an entry.

`handRecord(hand, meta)` without `decisions` still grades each decision with `decisionRecord(decision)` (the
same result on the calling thread); only tests use it. A `decisions` list whose length differs from the hand's
decisions throws `RangeError('Invalid hand record: decisions')`.

| Field               | Type                                             | Meaning                                                                |
| ------------------- | ------------------------------------------------ | ---------------------------------------------------------------------- |
| `street`            | `'preflop'` \| `'flop'` \| `'turn'` \| `'river'` | Street of the decision                                                 |
| `action`            | `{ seat, type, amount? }`                        | The user's action (`amount` for call, bet and raise)                   |
| `recommended`       | `{ seat, type, amount? }`                        | The recommended move                                                   |
| `alternative`       | action type \| null                              | A second action the advice also accepts                                |
| `ruleId`            | postflop rule id \| null                         | The postflop rule; null preflop                                        |
| `basis`             | `'chart'` \| `'equity'`                          | `'chart'` preflop, `'equity'` postflop                                 |
| `equityPct`         | number 0..100 \| null                            | Hand equity; null for `'chart'`                                        |
| `requiredEquityPct` | number 0..100 \| null                            | Equity the price needs; null for `'chart'`                             |
| `opponentBasis`     | `{ seat, observedHands, text }[]`                | How each opponent's range was read; `[]` for `'chart'`                 |
| `explanation`       | string, 1..2000                                  | The advice text                                                        |
| `grade`             | `{ grade, ruleId, marginPts }`                   | Grade (`correct`/`minor`/`major`), grading rule and margin             |
| `hinted`            | boolean                                          | True iff the hint was opened at this decision before acting (TASK-8.2) |

The grade is stored as these three fields only, not the whole `GradeResult`: the recommendation it carries is
already flattened into the entry, and the compact form keeps 100,000 records small (REQ-053). `marginPts` is the
equity margin for the margin rules and null otherwise. A preflop fold that ends the user's hand gives exactly one
entry; a hand where the user never acted (bots fold out, big-blind walk) gives `[]`.

## Write before the next deal

1. When a hand ends, `useTableSession` calls `onHandComplete` (exactly once per hand number, read through a ref
   so a new callback each render does not restart any timer). The write waits for the hand's decision grades
   (normally already back from the worker), calls `onHandGraded` with them, builds the record and the updated
   session record with `handWrite(…)` and runs `store.add(record, session)` (one transaction over `hands` and
   `sessions`). If a grade request failed, the write fails (see Write failure).
2. The auto-deal timer still starts at the result (`NEXT_HAND_DELAY_MS`, 1.5 s). When it fires, it waits for
   the write and only then draws the next replay code and deals. "Deal next hand" waits for the write too.
3. So the next hand is dealt at max(1.5 s after the result, write complete). A normal write takes a few
   milliseconds, so there is no visible lag.

`add` uses a readwrite transaction with `{ durability: 'strict' }` and resolves on the transaction's `complete`
event, so a committed record survives the browser process being killed.

## Immutability

For hand records `HandStore` has only `add`, `get` and `count`; there is no put, update or delete
(`putSession`/`getSession` touch only the `sessions` store). `add` of an existing `(sessionId, handNumber)`
rejects with a `ConstraintError` and leaves the stored record, and the session passed with it, unchanged. The hook
never writes a duplicate: each table mount has a new session id and hand numbers only increase. The one case
where `add` meets an existing record is a Retry after a write that committed but was reported as failed; that
`ConstraintError` still overwrites nothing, and the hook treats it as saved (see Write failure). Nothing
deletes records automatically (no age or count limit).

## Write failure

If `add` rejects (for example `QuotaExceededError`, an aborted transaction, or IndexedDB cannot be opened), or
a decision's grade request failed (the advice worker failed), the app logs
`console.error('Hand record could not be saved', error)` and deals no further hand: neither the auto-deal, nor
"Deal next hand", nor a bust's Rebuy, nor a finished sit-and-go's timed end (TASK-13.3). Instead the table shows
the modal **Last hand not saved** dialog (`SaveFailedDialog`): "The last hand could not be saved, so no new hand
will be dealt. Retry the save, or leave the table." Escape is ignored, and focus starts on Retry.

- **Retry** repeats the write with the same inputs: the same `completedAt`, observed counts and table, so the
  stored record is exactly what the first attempt would have written. Only the decision grades that failed are
  requested again (`retryFailedGrades`); resolved grades are reused. Retry is disabled while it runs, and it
  starts one write at a time: a second activation while a retry's write runs (even in the same task, before
  React re-renders) does nothing (TASK-13.14). On success the dialog closes and the next hand follows the usual
  rules from that moment (1.5 s auto-deal, the held review panel, the bust dialog, or the sit-and-go results). A
  retry that `add` rejects with `ConstraintError` means the hand, and the session written in the same
  transaction, are already stored, so it counts as saved (nothing is logged). On any other failure the error is
  logged again, the dialog stays, and focus returns to Retry.
- **Leave table** runs the normal Leave table flow without a further save attempt: the session ends and its
  report covers the stored hands only.

The dialog takes precedence over the bust dialog. A write that fails while leaving mid-hand shows no dialog; the
session ends as before.

## Validation on read

Stored data is untrusted (it can be edited in DevTools). `HandStore.get` always runs `parseHandRecord`, which
checks every field above and throws `RangeError('Invalid hand record: <field>')` naming the first bad field,
for example `Invalid hand record: seats[2].botId`. It returns the stored value typed, without copying.

Since TASK-3.10 it also checks the fields against each other and bounds every list:

- Arrays must be dense: a hole is invalid (`actions[2]`).
- Names are 1–40 characters. `actions` holds at most 400 entries; `shown.shown`, `result.showdown`,
  `result.awards` and each `winners` at most 10.
- `level` is null for cash and a whole number ≥ 1 for a sit-and-go.
- `button` and every seat named in `actions`, `shown.shown`, `result.showdown`, award `winners` and
  `result.returned` must be one of the record's `seats`.
- Each seat shows one pair of two different cards; a seat named again must show the same pair, and the
  user's pair is `userHoleCards`. No card appears twice across `board` and the seats' pairs (`cards`).

Since TASK-3.12 it also checks `decisions` (a missing field is invalid: `Invalid hand record: decisions`; the
version 6 migration marks such records unreviewable, below):

- At most 400 entries. `street` is a street; `action` and `recommended` are the user's seat with a known type
  and a whole amount ≥ 0 for call, bet and raise; `alternative` is null or a known type.
- For `basis: 'chart'`, `ruleId`, `equityPct` and `requiredEquityPct` are null and `opponentBasis` is empty. For
  `'equity'`, `ruleId` is a postflop rule id, both percents are finite 0..100, and `opponentBasis` has at most
  9 entries, each naming one of the record's seats, with `observedHands` null or whole ≥ 0 and `text` of 1–200
  characters.
- `explanation` is 1–2000 characters; `grade.grade` and `grade.ruleId` are known values; `marginPts` is null
  or finite; `hinted` is a boolean.
- The entries match the user's non-blind `actions` one to one, in order: same count (else `decisions`), and the
  same street (`decisions[i].street`), type and amount (`decisions[i].action`).

Since TASK-10.2 a record may carry `forcedFold`. Leave table during a hand folds the user's hand at once, even
out of turn; that fold is in `actions` but is not a decision, so it has no grade and no `decisions` entry.
Error rates, hint usage and leaks read `decisions` only, so the forced fold never counts in them.

- `forcedFold` is absent or exactly `true` (else `forcedFold`). It is written only when the user's non-blind
  actions are the decisions plus one final fold, and left out of every other record, so earlier records are
  unchanged and still valid (no database version change).
- With `forcedFold`, the user's non-blind `actions` number the decisions plus one (else `decisions`), the last
  of them is a `fold` (else `forcedFold`), and the entries match the actions before it as above.

Since TASK-13.6 a record may carry `unreviewable`. The version 5 → 6 migration (`legacyHandRecord`) adds
`decisions: []` and `unreviewable: true` to each stored record that has no `decisions` key and is then valid;
every other field is unchanged, and any other stored value (already current, or invalid in another way) is left
as it is. `handRecord(…)` never writes the marker. Unreviewable hands count in hand counts, style stats, BB/100
and sit-and-go results, and as hands with 0 major errors in the error chart (TASK-13.6 D-3).

- `unreviewable` is absent or exactly `true` (else `unreviewable`).
- With `unreviewable`, `decisions` must be `[]` (else `decisions`) and is not matched against `actions`; with
  `forcedFold` too, the user's last non-blind action must still be a `fold` (else `forcedFold`).

Error fields name the path, for example `Invalid hand record: decisions[2].grade.ruleId`.

The observed-stats snapshot is checked where it is read (`estimateOpponentRanges`): an entry that is not an
object throws `RangeError('Invalid observed stats entry <i>')`, and a seat that is not a whole number 1..10
throws `RangeError('Invalid observed stats seat <seat>')`. The worker returns these as `ok: false` with a
`RangeError`.

## Test seam

`useTableSession` and `Table` take a `handStore` option (default `sharedHandStore()`, created lazily inside
the effect, so importing the hook in Node never touches IndexedDB). The e2e records harness
(`e2e/support/records-harness.tsx`, never imported from `src/`) injects a store that waits a set time on a
page timer before the real `add`, or one that always rejects. No delay or failure code ships in the app.

Vitest uses `fake-indexeddb` (`new IDBFactory()` per test, passed to `openHandStore`). Playwright reads the
real browser's `tlh-trainer` stores directly at version 6 (`e2e/support/hand-records.ts`: `storedRecords`,
`storedSessions`).

## Kill-the-browser check (opt-in)

`e2e/hand-records-kill.spec.ts` plays 12 hands in Chromium with a persistent profile, sends SIGKILL to every
browser process using that profile once hand 12's record is committed, relaunches and reads the record back.
It is slow, so it runs only on request:

```sh
npm run e2e:slow
# or just this test
TLH_SLOW_TESTS=1 npx playwright test e2e/hand-records-kill.spec.ts --project=chromium
```

## 100,000 stored hands (TASK-13.10, REQ-053.1)

`e2e/screen-scale.spec.ts` checks that every screen still opens, and that the REQ-055 limits hold, with
100,000 stored hands.

**Seed** (`screenScaleLayout()` and `scaleReports()` in `tests/support/screen-scale.ts`):

- 500 sessions of 200 hands each.
- Session s seats 2, 6 or 10 players (s % 3) and starts 6 h after session s − 1. Its id is s in hex, padded to
  32 digits.
- Sessions 0…498 are ended. Those with s % 4 = 3 are sit-and-gos finishing 1 + (s % players); the rest are cash
  games.
- Session 499 is a paused 6-player cash session ($4/$8), so Home offers to resume it.
- The hands are clones of really played pool hands (`scalePools`, written by `seedScaleHands`).
- Each ended session also has the stored report built from its own 200 hands, giving 499 reports.

**Why no index is needed.**

- Hands are keyed `[sessionId, handNumber]`, so ending a session reads its own hands by key.
- Reports and sessions are keyed by `sessionId`.
- The only full scans at launch and Home are over sessions and reports, a few hundred records each.
- During play, the Table only adds one record per hand. Hints, grades and bot moves never read the store.

**What is checked:**

- **Screen walk.** With the clock paused, the test opens Splash → Home (Resume shown) → Game Config → Home →
  Resume → Table → Hand Review panel → Leave table → Session Report. It checks:
  - each screen opens;
  - no `pageerror` or `console.error` is raised;
  - every request is same-origin;
  - the new report equals `sessionReport` over the session's own hands, read by a key range;
  - the 499 seeded reports are unchanged.
- **Hint card.** 200 hints by `cellQuotas()` in the hint timing page (`e2e/support/hint-speed-harness.tsx`),
  timed from click to painted card.
- **Review panel and bot decision.** 200 reviewed hands by `reviewQuotas()` in the review timing page
  (`e2e/support/review-speed-harness.tsx`). The review panel is timed from hand end to painted panel. A bot
  decision is timed as the round trip of a bot request posted while no other advice request was unanswered (the
  first 67/67/66 at 2/6/10 seats).
- **Frames.** No gap over 100 ms between `requestAnimationFrame` timestamps may overlap an advice window. In
  Chromium, no long task over 100 ms may overlap one either.

The timing pages open in the seeded context, so every hand they play is written into the 100,000-hand store.
Launch and Statistics at this scale are timed separately by [`e2e/launch-speed.spec.ts`](../../e2e/launch-speed.spec.ts)
and [`e2e/statistics-speed.spec.ts`](../../e2e/statistics-speed.spec.ts).

**Running it.**

- On every push: a wiring walk on a 1,000-hand seed (500 sessions × 2 hands), with no time bound.
- Opt-in, the rest:

```sh
npm run e2e:slow
# or just this spec
TLH_SLOW_TESTS=1 npx playwright test e2e/screen-scale.spec.ts --workers=1
```

**Results** on the reference machine (Apple silicon Mac, 2026-12-02, `--workers=1`):

| Check                                        | Limit            | Chromium                        | WebKit         |
| -------------------------------------------- | ---------------- | ------------------------------- | -------------- |
| Hint card p95 (200 hints)                    | 1000 ms          | 30.90 ms                        | 32.00 ms       |
| Review panel p95 (200 hands)                 | 1000 ms          | 29.00 ms                        | 13.00 ms       |
| Bot decision p95 (200 uncontended requests)  | 100 ms           | 1.20 ms                         | 12.00 ms       |
| Longest frame gap in hint windows            | 100 ms           | 33.3 ms (no long task > 100 ms) | 19.0 ms        |
| Longest frame gap in advice-request windows  | 100 ms           | 33.4 ms (no long task > 100 ms) | 20.0 ms        |
| Screen walk at 100,000 hands (incl. seeding) | opens, no errors | passed, 12.7 s                  | passed, 13.4 s |

```text
Hint card (chromium, 100,000 hands): p95 30.90 ms over 200 samples (limit 1000 ms)
Review panel (chromium, 100,000 hands): p95 29.00 ms over 200 samples (limit 1000 ms)
Bot decision (chromium, 100,000 hands): p95 1.20 ms over 200 samples (limit 100 ms)
Hint card (webkit, 100,000 hands): p95 32.00 ms over 200 samples (limit 1000 ms)
Review panel (webkit, 100,000 hands): p95 13.00 ms over 200 samples (limit 1000 ms)
Bot decision (webkit, 100,000 hands): p95 12.00 ms over 200 samples (limit 100 ms)
```
