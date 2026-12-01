# Spec: TASK-4.8 — Keep bot banter rare and free of hidden information

Status: READY (approved 2026-12-01)
Task: TASK-4.8 · Parent/epic: TASK-4 · Requirements: REQ-071 (.4, .6; .1/.2/.3/.7 are TASK-4.2, .5 is TASK-12.8) · Dream: limit-holdem-trainer

## 1. Summary
TASK-4.2 made bots speak after four public table events, with each bot speaking at most once per hand. This task
adds two things. First, a per-bot cap: after a bot shows a bubble in hand N, it can't show another until hand
N + 10. Second, a content check on the line files: no card names, hand names or statements of what the bot holds
or will do. A violating line fails at load and the error names the line. It also proves, with a test, that who
speaks and what they say never depend on hidden cards. The cap only removes bubbles. It never changes another
bot's line, the shuffle, bot decisions, hand records or replays.

## 2. Scope
- In scope:
  - `src/table/banter.ts`: `BANTER_QUIET_HANDS`, `BanterLog`, `quietSeats`, `logBanter`, `resumedLog`,
    `banterLineProblem`; the content check inside `parseBanterLines`; an optional `log` parameter on
    `tableBanter` (default `{}`: today's behaviour).
  - `src/ui/table/useBanter.ts`: keeps a `BanterLog` across hands, applies it, and takes an optional `resumed` flag.
  - `src/ui/table/Table.tsx`: passes `resumed` (a resumed session) to `useBanter`.
  - New tests: headless acceptance (1,000-hand cap, AC#2 scenario, content check, hidden-card independence), a
    happy-dom acceptance test of the cap in the hook, and unit tests of the helpers and rules.
- Not doing:
  - No change to the 48 line texts, the line-file format, the 1-in-4 speaking chance, the seed
    (`${code}/banter/${seat}`), event rules, durations, placement or CSS (TASK-4.2 D-2, A-1…A-10).
  - No change to `src/engine`, `src/bots`, `src/advice`, `src/stats`, `src/playtest`, `src/storage`,
    `src/table/session.ts`, `src/table/hand-record.ts`, `src/table/session-record.ts`. The banter log isn't
    stored in hand records or the session record.
  - No Settings toggle (TASK-12.8).
  - No edit to any TASK-4.2 test (locked or not): `tests/table/banter.acceptance.test.ts`,
    `tests/ui/banter.acceptance.test.tsx`, `e2e/banter.spec.ts`, `tests/table/banter.test.ts`. None needs an
    unlock (§3).
  - No new Playwright spec: no markup, layout or text changes (DoD#7 N/A, §6 SPEC-08).
- Scope budget: files=6, lines=650

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | "Per bot" means per per-session bot id (`TableState.botIds`, `src/table/session.ts:462-463`). A replacement bot gets a new id (`src/table/session.ts:704-705`), so it isn't quiet because of the busted bot's bubble and can still say its sit-down line. | yes | REQ-071.7: "the new bot is the one that speaks". A per-seat cap would mute most sit-down bubbles. The observed-stats counts are also kept by bot id for the same reason (`src/table/session.ts:743-744`). | Per seat |
| A-2 | Window: a bot that spoke in hand N is quiet while `handNumber − N < 10`, so its next bubble can be in hand N + 10 at the earliest. Hands are `TableState.handNumber` (one per `nextHand`, `src/table/session.ts:728`). A rebuy doesn't add a hand. | yes | Any 10 consecutive hands (N…N+9) then hold at most one bubble, which is exactly AC#1. AC#2: spoke in 40 → silent in 45. | Quiet only N+1…N+9 measured by hands the bot was dealt into |
| A-3 | The speaking chance stays 1 in 4 per event (TASK-4.2 A-4). With the cap, a bot speaks a little less often than before (the cap only removes bubbles). | yes | Keeps every TASK-4.2 test and seed valid. The cap is the requirement; the base rate wasn't questioned. | Raise the chance to make up for the cap |
| A-4 | The content check is conservative: it bans whole words, so a harmless future line ("All set!", "Ah, well.", "Hearts to all!", "Nice bet.") also fails and must be reworded. The full word lists are in §5. All 48 current lines pass (probed). | yes | False positives cost one rewording. A false negative would leak information, which REQ-071.6 forbids. | A narrower list with an allow-list |
| A-5 | The content check runs inside `parseBanterLines`, after the existing length / `$` / digit check and before the repeat check. So a bad file fails at module load (`npm test` and the build both catch it), and every existing TASK-4.2 error message stays the same. | yes | Same place and style as every other line rule (`src/table/banter.ts:79-93`). | A separate lint script |
| A-6 | The hook keeps two logs: `log` (every bubble shown so far, updated as bubbles appear) and `handLog` (a copy of `log` taken when a new hand is first rendered). Within a hand `tableBanter` uses `handLog`. So a bubble shown earlier in the same hand doesn't change later renders of that hand, and TASK-4.2's prefix rule (D-3) still holds. | yes | Keeps the stateless per-render recompute of TASK-4.2. | Update the log at hand end only |
| A-7 | The existing line "Back to waiting." (Rock, lost) and "Had to see it." (Calling station, lost) describe mood or the past, not holdings or plans. They stay. The judge reads all 48 lines against REQ-071.6. | yes | They pass the automated check. Changing approved copy (TASK-4.2 Q-1) is out of scope. | Reword them (a copy-only follow-up) |

## 3. Current system
- Banter core (TASK-4.2): `src/table/banter.ts`. `parseBanterLines` validates each line (`:58-100`).
  `banterEvents` reads only `actions`, `players[].seat/folded`, `stakes.bigBet` and `result.endedBy/awards`
  (`:124-167`). `chooseBanter` draws per seat from fresh per-seat word sources and lets a seat speak once
  (`:179-206`). `tableBanter(table, seated, words)` picks dealt-in bot seats and calls both (`:217-239`).
- Hook: `src/ui/table/useBanter.ts`. State per hand is keyed `${handNumber}/${replayCode}` (`:52`); `seated` is
  computed at a new hand (`:53-61`); fresh bubbles are shown once, by key (`:62-85`). `Table` calls
  `useBanter(table)` (`src/ui/table/Table.tsx:735`). `Table`'s `...options` hold `resume` when the session was
  resumed (`src/ui/table/Table.tsx:676-686`, `src/ui/table/useTableSession.ts:66`).
- A resume rebuilds the table with `handNumber = handsPlayed + 1` and no hand (`src/table/session-record.ts:335-356`).
  A hand in progress when the session paused isn't kept, so the resumed deal reuses that hand's number. Leaving
  the Table (Home, Settings, Leave) unmounts it (`src/ui/App.tsx:510-520`), so hook state is lost on every pause.
- Hidden information in `HandState`: `deck` (`src/engine/hand.ts:93`) and each player's `holeCards`
  (`src/engine/hand.ts:38`). Shown hands at showdown are in `result` (`:75`), but banter reads only
  `result.endedBy` and `result.awards`. The replay code is shown only in the review panel after the hand
  (`src/ui/table/ReviewPanel.tsx:45`).
- Tests: `npm test` = Vitest with coverage (`src/table/**` ≥ 90 % lines). A 1,000-hand Mixed run takes about
  3 s (TASK-4.2 A-11), so it belongs in `npm test` (it's a correctness check, not a speed check).
- Existing tests that pin banter rates, seeds or outputs. **None needs an edit or unlock**, because `tableBanter`
  without a `log` behaves exactly as today, `useBanter` without `resumed` starts with an empty log, and the
  content check runs after the existing checks:
  - `tests/table/banter.acceptance.test.ts` (TASK-4.2, **locked**): calls `tableBanter(t, seated)` /
    `tableBanter(t, [], words)` with no log; uncapped results unchanged. The short-file test still gets the
    `has 9 lines` message (the lines it keeps are clean).
  - `tests/ui/banter.acceptance.test.tsx` (TASK-4.2, **locked**): timing within one hand; the replacement test
    renders `before` (hand of `KINGS_SHOWDOWN`) then `after` (next hand). At the deal only seat 3's sit-down event
    exists, and seat 3 has a new bot id, so the cap can't remove it. The "resumed" check mounts without the
    `resumed` flag, so it still shows no bubble. The replaced-bot check is unaffected.
  - `e2e/banter.spec.ts` (TASK-4.2, **locked**): SPEC-07 renders scene bubbles directly (no hook). SPEC-12
    waits for the first bubble of a new game, which no cap can remove (nobody has spoken before it), then
    times only that bubble.
  - `tests/table/banter.test.ts` (TASK-4.2, unit, not locked): the bad-line cases (`''`, `' Hi'`, `'Raise to
    $8'`, `'Seat 3'`, 49 × `x`, `7`) all fail the earlier length / `$` / digit check first, so their messages
    don't change. `APPROVED` still equals the files.
  - Playtest, replay and determinism suites: nothing they import changes (SPEC-08 diff check).
- Existing code to reuse:
  - `src/table/banter.ts` → `tableBanter`, `banterEvents`, `chooseBanter`, `banterWords`, `newlySeated`,
    `parseBanterLines`, `BANTER_LINES`, `BANTER_EVENT_KINDS`.
  - `src/table/session.ts` → `seatSession`, `configForLineUp`, `DEFAULT_SESSION_CONFIG`, `dealHand`, `nextHand`,
    `nextStep`, `rebuy`, `botTurn`, `applyBotDecision`, `applyUserAction`, `BOT_STYLES`.
  - `src/bots/decide.ts` → `decideStyle`; `src/engine/bot-random.ts` → `botRandom`;
    `src/engine/deck.ts` → `replayCodeFromWords`.
  - `tests/support/session-play.ts` → `checkOrCall`. `tests/support/table-scenarios.ts` → `userTableAfter`,
    `withFinalStacks`, `SCENARIO_CODE`.
  - The happy-dom mount/`act`/fake-timer pattern of `tests/ui/banter.acceptance.test.tsx:44-88` (copy the
    pattern; don't import from the locked file).

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | The cap lives in the table layer as a pure `BanterLog` (bot id → hand of last bubble), passed into `tableBanter`. Quiet bots get no events, so they draw no words. Each seat has its own word source, so the other bots' bubbles are unchanged: the capped list equals the uncapped list minus quiet seats. | A counter in `chooseBanter`; a stateful generator | Pure, testable headless, and keeps TASK-4.2's seeds and outputs. | no | n/a |
| D-2 | After a resume (the Table's first hand when `resumed` is true), every bot seat's current bot id is logged at that hand number (`resumedLog`), so every bot stays quiet for the first 10 hands after a resume (hands N…N+9; first possible bubble at N+10). A bot replaced after the resume has a new id and isn't quiet. | (b) start with an empty log; (c) store the log in the session record | Strict cap with no stored data. The resumed deal reuses the abandoned hand's number, so logging at N (not N−1) covers a bubble in that abandoned hand. | yes | user (Q-1 (a), auto-accepted 2026-12-01) |
| D-3 | Hidden-card independence is shown by construction (banter reads no hole cards or deck) and by test: twin hands with different bot hole cards and deck give identical capped banter, and a hand whose `holeCards`/`deck` throw on read still gets banter. | Only a code review | AC#4 asks for an automated check. | no | n/a |

## 5. Design

### Files to create / modify
- `src/table/banter.ts` — cap helpers, `banterLineProblem`, content check in `parseBanterLines`, `log` param on `tableBanter`
- `src/ui/table/useBanter.ts` — keep and apply the banter log; `resumed` flag
- `src/ui/table/Table.tsx` — `useBanter(table, banterWords, options.resume !== undefined)`
- `tests/table/banter-cap.acceptance.test.ts` — new: SPEC-01, SPEC-02, SPEC-04, SPEC-05
- `tests/table/banter-cap.test.ts` — new: SPEC-06, SPEC-07
- `tests/ui/banter-cap.acceptance.test.tsx` — new: SPEC-03

### Components, interfaces and data
`src/table/banter.ts` additions (still no React, DOM, `Math.random` or `crypto`):
```ts
/** A bot that spoke in hand N is quiet until hand N + BANTER_QUIET_HANDS (REQ-071.4, A-2). */
export const BANTER_QUIET_HANDS = 10;
/** Per-session bot id → the hand number of its latest bubble. */
export type BanterLog = Readonly<Record<number, number>>;
/** Bot seats of `table` whose current bot id `id` has log[id] !== undefined and
 *  table.handNumber − log[id] < BANTER_QUIET_HANDS. Ascending. */
export function quietSeats(table: TableState, log: BanterLog): SeatNumber[];
/** A new log: `log` plus, for each bubble, log[table.botIds[bubble.seat]] = table.handNumber. Never mutates. */
export function logBanter(log: BanterLog, table: TableState, bubbles: readonly BanterBubble[]): BanterLog;
/** Every bot seat's id of `table` → table.handNumber (the first hand after a resume, D-2). */
export function resumedLog(table: TableState): BanterLog;
export type BanterLineProblem = 'card' | 'hand' | 'strategy';
/** The first rule `line` breaks (card, then hand, then strategy), or null. Curly ’ is read as '. */
export function banterLineProblem(line: string): BanterLineProblem | null;
/** As today, plus: seats in quietSeats(table, log) are left out of `bots` before banterEvents. log defaults to {}. */
export function tableBanter(table: TableState, seated: readonly SeatNumber[],
  words?: (code: ReplayCode) => BanterWords, log?: BanterLog): BanterBubble[];
```
`src/ui/table/useBanter.ts`:
```ts
export function useBanter(table: TableState, words?: (code: ReplayCode) => BanterWords,
  resumed?: boolean /* default false */): readonly SeatBubble[];
```
- `BanterState` gains `log: BanterLog` (start `{}`) and `handLog: BanterLog` (start `{}`).
- When a render shows a new hand key: `handLog` = (first hand of this mount and `resumed`) ?
  `resumedLog(table)` : `state.log`; `log` = that same value.
- `tableBanter(table, next.seated, words, next.handLog)` replaces today's call.
- When fresh bubbles are shown, `log = logBanter(log, table, freshBubbles)` in the same `setState` as today.
- Nothing else in the hook changes (keys, timers, replaced-bot drop).

### Rules and algorithms
- Cap (A-1, A-2). Example: bot id 4 speaks in hand 40 → log `{4: 40}`. Hands 41–49: `49 − 40 = 9 < 10`, quiet.
  Hand 50: `10`, may speak. If seat 3's bot (id 3) busts after hand 44 and id 7 sits down in hand 45, id 7 isn't
  quiet: it may say its sit-down line in hand 45.
- Within a hand, `handLog` is fixed (A-6), so `tableBanter` for every state of the hand uses the same quiet set.
- Content check (A-4, A-5). The line is first normalised (’ → '). Rules, in order; the first match decides:
  - `card`:
    - `/[♠♥♦♣♤♡♢♧]/u`
    - `/\b(?:spades?|hearts?|diamonds?|clubs?|suited|offsuit)\b/i`
    - `/\b[AKQJT][shdc]\b/` (case-sensitive: rank letter + suit letter, e.g. `Kd`, `Ah`, `As`)
    - `/\b(?:aces?|kings?|queens?|jacks?|tens?|nines?|eights?|sevens?|six(?:es)?|fives?|fours?|threes?|twos?|deuces?|treys?)\b/i`
    - (Digit ranks such as `7h` or `10s` already fail the digit rule.)
  - `hand`: `/\b(?:pairs?|two pair|trips|sets?|straights?|flush(?:es)?|full house|boat|quads|(?:three|four) of a kind|high card|royal|nuts|kickers?|overpairs?|broadway|wheel|gutshot|draws?|pockets?|rockets|cowboys|ladies|hooks|bullets)\b/i`
  - `strategy` (what the bot holds or will do):
    - `/\bmy (?:hand|cards?|holding|range|plan)\b/i`
    - `/\bI(?:'ve|'m holding| have| had| got| hold| held)\b/i`
    - `/\b(?:I'll|I will|I shall|going to|gonna)\b/i`
    - `/\b(?:bets?|betting|raise[sd]?|raising|re-?rais\w*|call(?:s|ed|ing)?|fold(?:s|ed|ing)?|check(?:s|ed|ing)?|bluff\w*|slow-?play\w*|value)\b/i`
    - `/\b(?:tight|loose|aggressive|passive|range|odds|equity|outs)\b/i`
  - Worked examples: `"Ah, well."` → card; `"Queen of hearts."` → card; `"Nice flush."` → hand; `"Top pair,
    baby."` → hand; `"I have it."` → strategy; `"I’ll raise you."` → strategy; `"Just a bluff."` → strategy;
    `"Well played."` → null. All 48 current lines → null.
- No templating: a bubble's text is always one literal line from the files, so a bubble after a showdown can't
  echo the shown hand (task note).

### Error handling and configuration
- `parseBanterLines` new messages (prefix `${fileName}: `, first problem only, after the length/`$`/digit check):
  - `<Style> line "<text>" names a card`
  - `<Style> line "<text>" names a hand`
  - `<Style> line "<text>" says what the bot holds or will do`
  - e.g. `rock.json: Rock line "Nice flush." names a hand`.
- A bad file still fails at module load. No settings, no storage.

## 6. Behaviour specification

### SPEC-01: 1,000 seeded 6-max hands: no bot shows more than one bubble in any 10 consecutive hands
- Verifies: AC#1, DoD#1
- Behaviour: Given a 6-max Mixed session (`seatSession(configForLineUp(DEFAULT_SESSION_CONFIG, 6, 'Mixed'))`),
  hand i dealt with `replayCodeFromWords([0xba7f, 4, 2, i])` for i = 0…999, bots via `botTurn` +
  `decideStyle(view, style, botRandom(seed))`, the user by `checkOrCall`, rebuying when `nextStep` is `'rebuy'`,
  and banter as the hook does it (`seated = newlySeated(previous finished, dealt)`, `handLog` = the log at the
  deal, `tableBanter(state, seated, banterWords, handLog)` at every state, then `log = logBanter(log, done,
  finalBubbles)`), When the bubbles are counted per bot id, Then:
  - for every bot id, any two of its bubbles are ≥ 10 hands apart (so every window of 10 consecutive hands has at
    most one);
  - for every hand, the capped bubbles equal the uncapped bubbles (`tableBanter(done, seated)`) without the seats
    in `quietSeats(done, handLog)`, in the same order (the cap only removes, D-1);
  - every dropped uncapped bubble belongs to a bot that spoke fewer than 10 hands before (the cap removes no more
    than it must);
  - the cap removes at least one bubble in this run, and at least one bubble remains of each of the four kinds
    (the test can fail);
  - every state's capped list is a prefix of the hand's final capped list;
  - every bubble text is in `BANTER_LINES[style][kind]` and `banterLineProblem(text) === null`.
  If the pinned word gives no removed bubble or misses a kind, the builder uses the first word 0 ≥ 0xba7f that
  does and records it in build-log.md.
- Verification: acceptance `tests/table/banter-cap.acceptance.test.ts::in a 1,000-hand seeded 6-max session no bot shows more than one bubble in any 10 consecutive hands`

### SPEC-02: A bot that spoke in hand 40 shows no bubble in hand 45, and may speak again in hand 50
- Verifies: AC#2
- Behaviour: Given `CAL_80` (`userTableAfter({}, '3:raise 4:call 5:call 6:call 1:call 2:call 1:check 2:check
  3:bet 4:call 5:call 6:call 1:fold 2:fold 3:bet 4:call 5:fold 6:fold 3:bet 4:fold')`, Cal at seat 3 wins $80, a
  `won` trigger) and words that always speak, When it is played as hand 40 (`{...CAL_80, handNumber: 40}`) with
  log `{}`, Then `tableBanter` gives Cal's bubble, and `logBanter` gives `{[botIds[3]]: 40}`. With that log, as
  hand 45 (and each of 41…49) the result is `[]`, and `quietSeats` is `[3]`. As hand 50 it is again Cal's `won`
  bubble. A log entry for another bot id (`{99: 45}`) doesn't quiet Cal.
- Verification: acceptance `tests/table/banter-cap.acceptance.test.ts::a bot that spoke in hand 40 shows no bubble after a trigger in hand 45`

### SPEC-03: The table carries the cap across hands, and a resumed session starts with every bot quiet for 10 hands
- Verifies: AC#2, AC#1
- Behaviour: Given happy-dom with fake timers and StrictMode, a probe rendering `<TableView table={t}
  bubbles={useBanter(t, alwaysSpeak, resumed)} …/>`, When `CAL_80` is rendered as hand 40 (distinct
  `replayCode` per hand), then, after `advanceTimersByTime(3000)`, as hand 45, then as hand 50, Then:
  - hand 40 shows `p.banter-bubble[data-banter-seat="3"]`;
  - hand 45 shows no `.banter-bubble`;
  - hand 50 shows the seat 3 bubble again.
  For a resumed mount (`resumed = true`) whose first render is `CAL_80` as hand 40: no bubble at hands 40 and 49, and the
  seat 3 bubble at hand 50 (D-2). A
  mount without `resumed` behaves as TASK-4.2 on its first hand (Cal speaks at hand 40).
- Verification: acceptance `tests/ui/banter-cap.acceptance.test.tsx::the table keeps a bot quiet for 10 hands after it speaks`

### SPEC-04: The content check rejects card names, hand names and holdings or plans, naming the line
- Verifies: AC#3
- Behaviour: Given the four line files, When `BANTER_LINES` loads, Then every one of the 48 lines has
  `banterLineProblem(line) === null`. Given `tag.json` with its `won` group replaced by one bad line `L` (plus
  enough to keep 10+ lines), When `parseBanterLines(file, 'tag.json')` runs, Then it throws `RangeError` with the
  message `tag.json: TAG line "L" <reason>`, for each of:
  - card: `"Ah, well."`, `"Kd"`, `"Queen of hearts."`, `"Pocket aces!"`, `"A ♠ for luck."`;
  - hand: `"Nice flush."`, `"Top pair, baby."`, `"What a pair."`, `"Full house!"`, `"Straight up."`;
  - strategy: `"I have it."`, `"I’ll raise you."`, `"Just a bluff."`, `"Gonna fold."`, `"My hand is good."`.
  The same holds for `rock.json` (message starts `rock.json: Rock line`).
- Verification: acceptance `tests/table/banter-cap.acceptance.test.ts::a line naming a card, a hand or what the bot holds or will do fails the content check naming the line`

### SPEC-05: Only hidden hole cards differ, so the same bots speak in the same hands with the same lines
- Verifies: AC#4
- Behaviour: Given the first 200 hands of the SPEC-01 run, and a twin of every state in which every bot
  player's `holeCards` are rotated to the next dealt-in bot (so every bot's cards differ) and `deck` is reversed,
  with every public field (actions, folded flags, board, result, stakes, botIds, replay code, hand number)
  unchanged, When the capped banter pipeline (SPEC-01) runs on both sequences, Then the lists of `(handNumber,
  seat, event, text)` are identical, state by state. Also, given a finished hand whose players' `holeCards` and
  whose `deck` are getters that throw, `tableBanter`, `quietSeats` and `logBanter` run without throwing and give
  the same bubbles as the original.
- Verification: acceptance `tests/table/banter-cap.acceptance.test.ts::banter is the same when only the bots' hidden hole cards differ`

### SPEC-06: Cap helpers
- Verifies: AC#1, AC#2
- Behaviour: Given small tables, Then:
  - (a) `quietSeats` with `{}` is `[]`; with `{id: N}` it lists the seat at hands N…N+9 and not at N+10;
    seats are ascending; user and empty sit-and-go seats never appear.
  - (b) `logBanter` sets each bubble's current bot id to `handNumber`, keeps other entries, overwrites an older
    entry for the same id, and doesn't mutate its input (deep-frozen input).
  - (c) `resumedLog(table)` maps every bot seat's id to `table.handNumber` and nothing else.
  - (d) `tableBanter(t, seated, words, {})` equals `tableBanter(t, seated, words)`; with a log quieting seat s,
    it equals the unlogged result without seat s, and the other seats' texts are the same (D-1).
  - (e) A replacement bot (new id) is not quiet because of its seat's previous bot (A-1).
- Verification: unit `tests/table/banter-cap.test.ts::the banter log quiets a bot for 10 hands by bot id and removes only its bubbles`

### SPEC-07: Content rules
- Verifies: AC#3
- Behaviour: `banterLineProblem` returns `'card'`, `'hand'`, `'strategy'` or `null` per §5, first rule wins
  (`"Three of a kind."` → `'card'`), curly apostrophes are normalised (`"I’ll call."` → `'strategy'`), matching is
  whole-word (`"Seth"` is not `sets?`; `"Callum"` is not `call`), and `"As"` / `"Ah"` (case-sensitive rank+suit)
  are cards while `"as"` / `"ah"` aren't. Each of the worked examples in §5 gives its listed result.
- Verification: unit `tests/table/banter-cap.test.ts::the content rules flag cards, hands and plans by whole word`

### SPEC-08: Quality gates; engine, bots, replays, stored records and TASK-4.2 tests unchanged
- Verifies: DoD#1, DoD#2, DoD#3, DoD#4, DoD#5, DoD#6, DoD#7, DoD#8, DoD#9, DoD#10, DoD#11, DoD#12
- Behaviour: Given the finished branch, When the gates run, Then:
  - `npm run lint`, `npm run typecheck` and `npm test` exit 0, with coverage thresholds held (`src/table/**`
    ≥ 90 %); the golden-spot suite runs in `npm test` and passes.
  - `src/table/banter.ts` imports nothing from `src/ui`. No engine/bots/advice/stats/playtest/storage file or
    session/record module changes, so the playtest output and replays are unchanged by construction (DoD#6).
  - The TASK-4.2 banter tests are untouched and pass, including `e2e/banter.spec.ts` in Chromium and WebKit
    (DoD#7: no screen markup changes; the existing spec covers the flow and axe).
  - No new network request (no fetch, no new dependency). DoD#9: lines unchanged and original (A-7). DoD#12 N/A
    (no service worker yet; no new screen). CI is green on the branch; the story doc is published by the docs
    stage.
- Verification: command `npm run lint && npm run typecheck && npm test && npx playwright test e2e/banter.spec.ts && git diff --quiet main -- src/engine src/bots src/advice src/stats src/playtest src/storage src/table/session.ts src/table/hand-record.ts src/table/session-record.ts src/table/banter tests/table/banter.acceptance.test.ts tests/table/banter.test.ts tests/ui/banter.acceptance.test.tsx e2e/banter.spec.ts`

## 7. Edge cases
- First bubble ever / empty log: nothing is quiet (SPEC-06a).
- Exactly 10 hands later: allowed (SPEC-02, SPEC-06a). 9 hands later: quiet.
- Several events for a quiet bot in one hand: none produce a bubble, and no words are drawn (D-1, SPEC-06d).
- Replacement bot: new id, not quiet (A-1, SPEC-06e). The busted bot's log entry is never used again.
- Pause/resume: every bot quiet for the first 10 hands after a resume (D-2, SPEC-03). Leaving and returning to the Table is the same as a resume.
- Same-hand re-renders and StrictMode: `handLog` fixed per hand (A-6); keys shown once (TASK-4.2).
- Sit-and-go: hand numbers advance as in cash; empty seats have no id and are never quiet or logged.
- Rebuy: no hand number change, so no effect on the window.
- A line with curly apostrophes: normalised before the check (SPEC-07).
- Concurrency, permissions, storage, invalid user input: N/A (no input, no storage).

## 8. Security considerations
- Hidden information (REQ-071.6): events read only public fields; the cap reads only `botIds`, `seats` and
  `handNumber`; nothing reads `holeCards` or `deck` (SPEC-05 throwing getters). Line text is static and checked
  (SPEC-04).
- Randomness: unchanged seeded Xoshiro128 from `${code}/banter/${seat}` (flavour, not fairness). The replay code
  also seeds the shuffle, but banter output is a 32-bit hash of the code and the code isn't shown until the hand
  is over (`src/ui/table/ReviewPanel.tsx:45`), so seeing who speaks gives no usable information about the cards.
- No new trust boundary, dependency, network or storage. Text still renders as React text.

## 9. Non-functional
- `quietSeats` / `logBanter` are O(seats). Per render cost unchanged in order (O(actions)).
- SPEC-01 runs 1,000 hands (about 3 s; Vitest timeout 60 s) in `npm test`; SPEC-05 reuses 200 of them.

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run dev`. Start a 6-max Mixed cash game at Rapid and play 30+ hands. Note each bubble's bot
  and count hands: no bot speaks twice within 10 hands. E2E: `npx
  playwright test e2e/banter.spec.ts`.
- New tests:
  - `tests/table/banter-cap.acceptance.test.ts` → SPEC-01, SPEC-02, SPEC-04, SPEC-05
  - `tests/ui/banter-cap.acceptance.test.tsx` → SPEC-03
  - `tests/table/banter-cap.test.ts` → SPEC-06, SPEC-07
  - Build `CAL_80` and the Mixed runner inside the new tests; don't import from TASK-4.2's locked test files.
- Builder: probes go only in the scratchpad or holdout, never in the repo.
- Judge scenario:
  1. Run `npm test` and `npx playwright test e2e/banter.spec.ts` in both browsers.
  2. In `npm run dev`, play 40 hands of a 6-max Mixed game at Rapid; check no bot speaks twice within 10 hands
     and a replacement bot can still greet the table.
  3. Pause to Home and resume; check no bot speaks in the first 10 hands after the resume (D-2).
  4. Edit a line file locally to `"Nice flush."` and confirm `npm test` fails naming the line; revert.
  5. Read all 48 lines against REQ-071.6 (A-7).

## 11. Open questions
None. Q-1 is answered (see §12).

## 12. Clarifications log
See `doit/TASK-4.8/qa.md`.
- Q-1 (2026-12-01, autopilot): (a) every bot stays quiet for the first 10 hands after a resume (D-2). Auto-accepted; listed for the user's review.
