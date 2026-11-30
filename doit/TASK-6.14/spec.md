# Spec: TASK-6.14 — Keep each bot's style fixed whatever the user does

Status: READY
Task: TASK-6.14 · Parent/epic: TASK-6 · Requirements: REQ-029 (REQ-029.1) · Dream: limit-holdem-trainer

## 1. Summary
A bot's style parameters must stay the same for the whole session, whatever the user does (REQ-029.1). That is
already true in practice. Each style file is parsed once, when its module loads, into a module constant. No bot
code reads the user's actions or stats to change those parameters (§3). But the parsed data can still be
changed at runtime: `ReadonlyMap`, `ReadonlySet` and `readonly` are only compile-time types.

This story freezes every parsed style deeply inside `parseStyle`, so any write throws. It also adds the two
acceptance tests from the story:
- two Mixed playtests with opposite user strategies leave every bot's parameters identical and equal to its file;
- a hand-1 bot decision point gives the same action after a long run in which the user raised at every
  opportunity.

## 2. Scope
- In scope:
  - `src/bots/style.ts`: `parseStyle` returns a deeply frozen `BotStyleData`.
    - Every plain object and array is `Object.freeze`d.
    - Every `Map` (`mixedSpots`) and `Set` (`RangeSpot.hands`) gets non-enumerable own `set`/`add`/`delete`/
      `clear` methods that throw, and is then frozen.
    - A doc line on `BotStyleData` states the rule.
  - New acceptance test `tests/bots/fixed-styles.acceptance.test.ts` (AC#1, AC#2). The literal 5,000-hand run
    is in the opt-in slow group (D-2).
  - New unit test `tests/bots/style-frozen.test.ts` (the freezing mechanism and its coverage).
  - `package.json`: add the new acceptance file to the end of the `test:slow` list. Nothing else changes.
- Not doing:
  - Moving style loading. Styles already load once at module import, before any session exists (§3). There is
    no per-session reload and none is added.
  - Any change to bot decisions, the advice engine, the playtest runner, the app session or the worker. The
    playtest output must stay byte-identical to main (SPEC-06).
  - Changing `ranges.ts`'s `continueMemo`. It is a pure per-board cache, so it never changes a result (§3).
  - REQ-029.2 (typical-player basis) and REQ-029.3 (current hand only). They are already enforced and tested by
    TASK-6.1/TASK-7.32 (`BOT_ADVICE`) and TASK-6.20 (`tests/bots/no-session-memory.acceptance.test.ts`).
  - Editing any existing test. The grep in §3 found no locked test that this story breaks.
  - Exporting a new style lookup map. The test builds its own from the four exported constants.
- Scope budget: files=4, lines=320   (style.ts ≈ 40, fixed-styles test ≈ 190, style-frozen test ≈ 80, package.json 1)

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | "Immutable for the session" is enforced by deep-freezing in `parseStyle`. Maps and Sets get throwing `set`/`add`/`delete`/`clear` own properties (non-enumerable), then `Object.freeze`. The error is `TypeError('Bot style data is fixed for the session (REQ-029.1)')`. | yes | `Object.freeze` alone does not stop `Map.prototype.set`. Keeping real `Map`/`Set` instances keeps the six locked `parseStyle(...).toEqual(<STYLE>)` tests green, because Vitest's equality reads entries plus enumerable own keys only. Developer-facing error only. | Wrap in a custom read-only class (breaks `toEqual` against Map); type-only immutability (what exists today). |
| A-2 | "Always calls" (AC#1 run A) = `call` when legal, else `check`. "Always folds or checks" (run B) = `check` when legal, else `fold`. "Raised at every opportunity" (AC#2) = first legal of `raise`, `bet`, `call`, `check`. A capped street offers no raise, so the user calls. | yes | The literal reading. Fold is never legal when a check is free, and raise is impossible at the cap. | Run B folding even when it could check (illegal in the engine). |
| A-3 | AC#1 uses 300 hands per run, seed 14, size 6, `lineUp: 'Mixed'`. "Each bot's style parameters" = the parsed style constant of the bot's style (`TAG_STYLE`, …). It is snapshotted after every hand for every bot seat, then compared across the runs and with a fresh parse of the file read from disk. | yes | Measured 1.25 s + 0.69 s locally, so it fits the normal suite. All seats of a style share one constant (`src/bots/decide.ts:10-15`), so the constant is the bot's parameters. Reading the file with `fs` makes "equal to its style file" independent of the imported JSON module object. | Compare only at the end of the run (weaker); more hands (slower, no extra coverage). |
| A-4 | AC#2 "decision point evaluated at hand 1" = every bot decision of hand 1 of a seed-14 Mixed 6-max session: `(view, replayCode, seat)` and the bot's style. The first evaluation happens before the long run. The decision points of hands 1–3 are also kept, so all four styles appear. Each point is re-evaluated after the run through both `seatStylesPolicyFactory` (playtest path) and `handleAdviceRequest({kind:'bot'})` (the app worker's path). | yes | Hand 1 alone may not reach every style's decision. Checking both paths covers the code the app really runs. | Hand 1 only; playtest path only. |

## 3. Current system
- **Where style parameters come from.** Each style module parses its JSON once at import:
  - `TAG_STYLE` (`src/bots/tag.ts:18`), `ROCK_STYLE` (`src/bots/rock.ts:12`), `MANIAC_STYLE`
    (`src/bots/maniac.ts:10`) and `CALLING_STATION_STYLE` (`src/bots/calling-station.ts:16`).
  - These are module singletons. They load before any session or playtest, and nothing reassigns them (they
    are `export const`).
- **Is the data already frozen? No.**
  - `parseStyle` (`src/bots/style.ts:127`) builds a `Map` for `mixedSpots`, arrays for `deviations` and
    `startingRange`, a `Set` per `RangeSpot.hands` and plain objects.
  - It returns them unfrozen (`src/bots/style.ts:280-288`). Only the TypeScript `readonly`/`ReadonlyMap`/
    `ReadonlySet` types (`src/bots/style.ts:65-87`) prevent writes, and only at compile time.
  - The project freezes other shared constants (`src/bots/lineup.ts:5-7`, `src/table/session.ts:200`).
- **Which code reads the constants?** Read-only use only:
  - `decideTag` reads `TAG_STYLE.mixedSpots.get` (`src/bots/tag.ts:83`).
  - The Rock, Maniac and Calling station read the style (`options.style ?? <CONST>`) via `startingRangeFor`,
    `findDeviation` and `postflopValueMove` (`src/bots/rock.ts:28`, `src/bots/maniac.ts:31`,
    `src/bots/calling-station.ts:48`).
  - `src/playtest/style-check.ts:41-46` keeps a private `STYLE_DATA` map and reads `mixedSpots.has` (`:98`).
  - A grep of `src` and `tests` for `mixedSpots.set|delete|clear`, `deviations.push|splice`, `hands.add|delete`
    and `startingRange.push|splice` finds writes only inside `parseStyle` itself (`src/bots/style.ts:197,240,347`),
    on the fresh objects before they are returned. No `vi.spyOn` targets a style constant.
- **Does any bot path read the user's actions or stats? No.**
  - `decideStyle(view, style, random)` (`src/bots/decide.ts:10-15`) gets only the bot's own view, its style name
    and a generator seeded from the replay code and view (`botDecisionSeed`, `src/engine/bot-random.ts:28`).
  - Bots pass `BOT_ADVICE = { opponentRanges: 'actions' }` (`src/bots/tag.ts:38`) through `adviceOptions`, which
    copies only `equity`, `chart` and `opponentRanges` (`src/advice/recommend.ts:32-39`). So
    `observedOpponents` can never reach a bot. Observed stats feed only `userAdviceOptions`
    (`src/advice/recommend.ts:24-30`).
  - A grep of `src/bots` for `observed|stats` matches only the comment at `src/bots/tag.ts:36`.
  - The app's bot request carries `{view, style, seed}` only (`src/table/advice-service.ts:15-22,69-73`).
    `botTurn` builds it from `playerView(hand, seat)`, the seat's style and `botDecisionSeed`
    (`src/table/session.ts:779-788`).
  - TASK-6.20 already proved that earlier showdowns don't change bot actions
    (`tests/bots/no-session-memory.acceptance.test.ts`).
- **Module-level state on the decision path.** `src/advice/ranges.ts:591-592` (`continueMemo`, `memoBoard`) is
  the only mutable module state in `src/advice`, `src/bots` and `src/engine`. It caches a pure function of
  (combo, board) and resets when the board changes, so it cannot make a decision depend on earlier hands. AC#2's
  test would detect it if it did. `src/advice/golden.ts:479` is a `WeakMap` memo used only by the golden suite.
- **Playtest hooks to reuse.**
  - `runPlaytest(options, onHand, seams)` (`src/playtest/runner.ts:373`) with `lineUp: 'Mixed'` and
    `userPolicy` (seat 1 only, `src/playtest/runner.ts:97-98,258-259`).
  - `onHand` receives each `PlayedHand` with `lineUp` (`src/playtest/runner.ts:160-176`).
  - `seams.onAction(step, view)` receives the exact view each seat decided on (`src/playtest/runner.ts:120-121,
    271`). A custom hook must return the violations of the default `checkStep`, via
    `composeChecks(checkStep, hook)` (`src/playtest/runner.ts:123-125`).
  - `seatStylesPolicyFactory(seats)(code, seat)` is the real per-seat bot decision (`src/playtest/policy.ts:44-55`).
- **Measured cost** (this machine, `npx vitest run`, no coverage, 6-max Mixed, seed 14):
  - 5,000 hands with the user always raising: 11.1 s.
  - 500 such hands: 1.1 s.
  - 300 hands with the user always calling: 1.25 s; 300 hands always folding or checking: 0.69 s.
  - Under coverage in CI this is roughly 2× (see the earlier gating of 1,000+ hand runs, e.g.
    `tests/bots/tag-playtest.acceptance.test.ts:99`).
  - So the literal 5,000 is a scale check and goes in the opt-in group (D-2).
- **Locked tests this story could affect** (grep for `parseStyle`, `_STYLE`, `isFrozen` and `test:slow`):
  - `parseStyle(raw(), '<file>').toEqual(<STYLE>)` in `tests/bots/tag-mixing.acceptance.test.ts:88`,
    `tests/bots/calling-station.acceptance.test.ts:149`, `tests/bots/rock.acceptance.test.ts:162`,
    `tests/bots/calling-station-postflop.acceptance.test.ts:213`, `tests/bots/maniac.acceptance.test.ts:173` and
    `tests/bots/style.test.ts:308-309`. Both sides come from `parseStyle`, so both are frozen the same way. The
    added Map/Set methods are non-enumerable, so `toEqual` is unaffected. **No edit needed.**
  - `tests/playtest/tag-strength.acceptance.test.ts:65-72` asserts that `test:slow` *contains* its files and
    starts with `TLH_SLOW_TESTS=1 `. Appending a file keeps it green. **No edit needed.**
  - Tests that spread a style (`{ ...ROCK_STYLE, startingRange: … }`) make new objects, so freezing doesn't
    affect them.
  - Result: no locked test needs editing, so there is no owner to list.
- Tests run with Vitest. `npm test` = `vitest run --coverage` over `tests/**/*.test.ts`. Coverage thresholds:
  ≥ 90% lines for `src/{engine,bots,advice,stats,playtest,table}/**`, ≥ 70% overall (`vite.config.ts:15-22`).
  Opt-in runs check `process.env.TLH_SLOW_TESTS === '1'` (e.g. `tests/bots/tag-playtest.acceptance.test.ts:15`).
- Existing code to reuse:
  - `src/playtest/runner.ts` → `runPlaytest` (`userPolicy`, `onHand`, `seams.onAction`), `composeChecks`, `checkStep`.
  - `src/playtest/policy.ts` → `seatStylesPolicyFactory` for re-evaluating a decision point.
  - `src/table/advice-service.ts` → `handleAdviceRequest` for the app worker's bot path.
  - `src/engine/bot-random.ts` → `botDecisionSeed` for the app request's seed.
  - `src/bots/lineup.ts` → `seatLineUp('Mixed', 6, 1)`.
  - `src/bots/{tag,rock,maniac,calling-station}.ts` → the four `*_STYLE` constants; `parseStyle` for the fresh
    file parse.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | Freeze in `parseStyle` (one place) instead of in each style module. | Freeze at each `*_STYLE` declaration; freeze in `decideStyle`. | Every style, including test-built ones, comes from `parseStyle`. One helper and one test. | no | n/a |
| D-2 | AC#2 runs 500 always-raise hands on every push. The literal 5,000-hand run runs only with `TLH_SLOW_TESTS=1` and is listed in `test:slow`. Both run the same assertions. | Always run 5,000 (≈ 11 s locally, ≈ 20 s+ under coverage); run only in the slow group. | Standing user rule: speed/scale checks never run in every `npm test`/CI push. The pattern matches `tests/bots/tag-playtest.acceptance.test.ts:99`. 500 hands still checks correctness on every push. | no | n/a (standing rule) |

## 5. Design

### Files to create / modify
- `src/bots/style.ts` — deep-freeze helper used by `parseStyle`'s return; doc line on `BotStyleData`.
- `tests/bots/fixed-styles.acceptance.test.ts` — new: SPEC-01, SPEC-02, SPEC-03 (AC#1, AC#2).
- `tests/bots/style-frozen.test.ts` — new: SPEC-04, SPEC-05.
- `package.json` — append ` tests/bots/fixed-styles.acceptance.test.ts` to the `test:slow` script.

### Components, interfaces and data
- `src/bots/style.ts` (internal, not exported):
  - `const FIXED_MESSAGE = 'Bot style data is fixed for the session (REQ-029.1)'`.
  - `function refuseWrite(): never` throws `new TypeError(FIXED_MESSAGE)`.
  - `function freezeCollection<T extends Map<unknown, unknown> | Set<unknown>>(c: T): T`:
    - For each of `set` (Map only), `add` (Set only), `delete` and `clear`, it calls
      `Object.defineProperty(c, name, { value: refuseWrite, enumerable: false })`.
    - It returns `Object.freeze(c)`.
- `parseStyle`'s success return becomes the same data, frozen bottom-up:
  - each `MixedSpot` value, then the `mixedSpots` Map (frozen collection);
  - each `Deviation` and the `deviations` array;
  - each `RangeSpot`, its `hands` Set (frozen collection), and the `startingRange` array (when not null);
  - `postflopValue` (when not null);
  - the top-level object.
- Signatures and the `BotStyleData` type are unchanged. Validation, error messages and the parsed values are
  unchanged.
- Invariant: for any `BotStyleData` from `parseStyle`, every reachable object, array, Map and Set is frozen, and
  every write attempt throws `TypeError`. A write to a frozen object property or array throws `TypeError` because
  ES modules run in strict mode. Reads behave as before: `get`, `has`, iteration and `size`.

### Rules and algorithms
- AC#1 test (SPEC-01):
  - Read each style file with `readFileSync('src/bots/styles/<file>.json')` and `JSON.parse`, then `parseStyle`
    it. Snapshot each into plain data with a local `params(style)`:
    - `mixedSpots` → `[...entries]`;
    - `startingRange` → each spot with `hands: [...hands]`;
    - every other field as is.
  - Run A and run B: `runPlaytest({ hands: 300, seed: 14, size: 6, lineUp: 'Mixed', userPolicy })`.
    - Run A's user policy is "call, else check" (A-2).
    - Run B's user policy is "check, else fold" (A-2).
  - In `onHand`, for every seat of `hand.lineUp` with `kind === 'bot'`, record
    `{ hand: hand.number, seat, style, params: params(STYLE_DATA[style]) }`. `STYLE_DATA` is the test's own
    map of the four constants.
  - `seams.onAction = composeChecks(checkStep, countSeat1)` counts seat 1's action types.
- AC#2 test (SPEC-02/03), with `HANDS = TLH_SLOW_TESTS === '1' ? 5_000 : 500`:
  1. Capture: `runPlaytest({ hands: 3, seed: 14, size: 6, lineUp: 'Mixed' })`. Its `onAction` hook stores
     `{ hand, code: replayCode, seat, style, view, action }` for each step where `step.action.seat !== 1`.
     - `replayCode` comes from `handReplayCode(14, k, 'cash')`. The action is `step.action` mapped through
       `toAction`.
     - Evaluate each stored point once through `seatStylesPolicyFactory(seatLineUp('Mixed', 6, 1))(code, seat)(view)`
       and `handleAdviceRequest({ id, kind: 'bot', view, style, seed: botDecisionSeed(code, view) })`.
     - Both must equal the recorded action. This is the "hand 1" baseline.
  2. Long run: `runPlaytest({ hands: HANDS, seed: 15, size: 6, lineUp: 'Mixed', userPolicy: raiseAlways })`.
     Count seat 1's action types.
  3. Re-evaluate every stored point through both paths and compare with the baseline action using `toEqual`.
     Also compare `params(STYLE_DATA[s])` for all four styles before and after the run.
  4. Log one line, `AC#2 long run: <HANDS> hands`, so the judge can see which scale ran.
- Worked example of A-2: user to act preflop facing a raise at 2 bets → `raiseAlways` raises (3-bet). At 4 bets
  (capped) the legal set is fold/call → it calls. Facing no bet on the flop → it bets.

### Error handling and configuration
- A write to frozen style data throws `TypeError('Bot style data is fixed for the session (REQ-029.1)')` for
  Map/Set mutators, or the engine's own `TypeError` for frozen objects and arrays. No caller catches it: a write
  is a programming error.
- Configuration: `TLH_SLOW_TESTS=1` selects 5,000 hands in the AC#2 test. Anything else runs 500.

## 6. Behaviour specification

### SPEC-01: Opposite user strategies leave every bot's parameters identical and equal to its file
- Verifies: AC#1, DoD#1
- Behaviour: Given/When/Then as follows.
  - Given two 300-hand 6-max Mixed cash playtests with seed 14 (seats 2–6: TAG, Calling station, Maniac, Rock,
    TAG):
    - in run A seat 1 always calls (else checks);
    - in run B seat 1 always checks (else folds).
  - When every hand ends, Then:
    - both runs report 0 violations and 300 hands;
    - run A's seat 1 made ≥ 1 call and 0 folds/bets/raises;
    - run B's seat 1 made ≥ 1 fold and 0 calls/bets/raises;
    - the bot snapshot lists of A and B are equal, entry by entry (hand, seat, style, params), and have
      300 × 5 entries;
    - every entry's `params` equals `params(parseStyle(<fresh disk parse of that style's file>))`;
    - all four styles appear.
- Verification: acceptance `tests/bots/fixed-styles.acceptance.test.ts::bots keep their style file parameters whatever seat 1 plays`

### SPEC-02: A hand-1 decision point gives the same action after a long always-raise run
- Verifies: AC#2, DoD#1
- Behaviour: Given/When/Then as follows.
  - Given the bot decision points of hands 1–3 of a seed-14 Mixed 6-max session:
    - they include ≥ 1 point from hand 1 and ≥ 1 point per style;
    - each point's action, evaluated before the run through both the playtest policy and the app worker's
      `handleAdviceRequest` bot path, equals the action recorded in play.
  - When a further `HANDS`-hand Mixed 6-max playtest (seed 15) runs with seat 1 raising at every opportunity
    (500 hands on every push, 5,000 with `TLH_SLOW_TESTS=1`), Then:
    - that run reports 0 violations;
    - seat 1 made ≥ 1 raise and 0 folds;
    - re-evaluating every stored point through both paths gives exactly the baseline action (type and amount);
    - all four style snapshots are unchanged.
- Verification: acceptance `tests/bots/fixed-styles.acceptance.test.ts::a hand-1 bot decision point gives the same action after the user raised every hand`

### SPEC-03: The literal 5,000-hand run is opt-in and listed in test:slow
- Verifies: AC#2, DoD#2
- Behaviour: Given `package.json`, When the test reads `scripts['test:slow']`, Then:
  - it starts with `TLH_SLOW_TESTS=1 ` and its space-separated parts include
    `tests/bots/fixed-styles.acceptance.test.ts`;
  - the test file's hand count is 5,000 exactly when `process.env.TLH_SLOW_TESTS === '1'`, else 500;
  - the `test` script is unchanged.
- Verification: acceptance `tests/bots/fixed-styles.acceptance.test.ts::the 5,000-hand run is opt-in and listed in test:slow`

### SPEC-04: Parsed style data is deeply frozen and rejects every write
- Verifies: AC#1, DoD#4
- Behaviour: Given/When/Then as follows.
  - Given each of `TAG_STYLE`, `CALLING_STATION_STYLE`, `MANIAC_STYLE` and `ROCK_STYLE`, Then these are all
    `Object.isFrozen`:
    - the object;
    - `mixedSpots` and each of its values;
    - `deviations` and each deviation;
    - `startingRange` (when not null), each spot and each spot's `hands`;
    - `postflopValue` (when not null).
  - When the test calls any of the following, Then each throws `TypeError` and the data is unchanged:
    - `mixedSpots.set`/`delete`/`clear`;
    - `ROCK_STYLE.startingRange[0].hands.add`/`delete`/`clear`;
    - `deviations.push`;
    - assigning `TAG_STYLE.description`;
    - assigning a `MixedSpot.alternative`.
  - The Map/Set mutators throw with the message `Bot style data is fixed for the session (REQ-029.1)`. The
    casts needed to call them are in the test only.
- Verification: unit `tests/bots/style-frozen.test.ts::parsed styles are deeply frozen`

### SPEC-05: Freezing changes no value or read behaviour
- Verifies: AC#1, DoD#2
- Behaviour: Given fresh parses, Then values and reads are unchanged, as follows.
  - Given a fresh `parseStyle` of each disk file, Then it `toEqual`s the module constant.
  - Two fresh parses are equal but not the same object.
  - `mixedSpots.get`/`has`/`size`/iteration and `hands.has` return the file's values. For example,
    `TAG_STYLE.mixedSpots.size` equals the number of `mixedSpots` entries in `tag.json`.
  - `Object.keys(TAG_STYLE.mixedSpots)` is `[]` (the guards are non-enumerable).
- Verification: unit `tests/bots/style-frozen.test.ts::freezing keeps values and reads`

### SPEC-06: Bot behaviour is unchanged
- Verifies: DoD#2, DoD#3, DoD#6
- Behaviour: Given/When/Then as follows.
  - Given this branch, When `npm run playtest -- --hands 10000 --seed 42 --lineup mixed` runs, Then it prints
    `Invariant violations: 0`.
  - Its whole output is byte-identical to the same command run on `main`. The judge compares the two with a
    worktree of `main`.
  - The golden-spot suite (part of `npm test`) passes 100%.
- Verification: command `npm run -s playtest -- --hands 10000 --seed 42 --lineup mixed | grep -x "Invariant violations: 0"`

### SPEC-07: Standing DoD items
- Verifies: DoD#2, DoD#4, DoD#5, DoD#7, DoD#8, DoD#9, DoD#10, DoD#11, DoD#12
- Behaviour: Given/When/Then as follows.
  - Given the branch, When `npm run lint`, `npm run typecheck` and `npm test` run, Then all three exit 0 with
    zero errors.
  - Coverage holds (≥ 90% bots and the other core folders, ≥ 70% overall).
  - The bots import-boundary test passes: `style.ts` gains no import.
  - Not applicable:
    - DoD#7 and DoD#12: no screen or dialog;
    - DoD#8: no network code;
    - DoD#9: no strategy content.
  - CI is green on the branch. The orchestrator publishes the story doc to Backlog at finish.
- Verification: command `npm run lint && npm run typecheck && npm test`

## 7. Edge cases
- Capped street in the always-raise run: no raise is legal, so the user calls (A-2). This is covered by SPEC-02
  running thousands of hands.
- Bot replaced after busting (cash rebuy, REQ-007.5): the replacement keeps the seat's style. Run A and run B can
  bust different bots, so SPEC-01 compares (hand, seat, style, params) and not names.
- The hand-1 capture may miss a style: SPEC-02 captures hands 1–3 and asserts that all four styles are present.
  If not, the test fails loudly rather than passing vacuously.
- A style without a starting range or `postflopValue` (null): the freezing skips null (SPEC-04 checks
  "when not null").
- Concurrency, persistence, permissions, interruption, invalid input: N/A. The change is pure in-memory data
  with no new input. Invalid style files are already rejected by the existing `StyleValidationError` paths,
  which this story doesn't change.

## 8. Security considerations
- No new trust boundary, input, dependency, network request or secret.
- Randomness is unchanged: bots still draw only from `botRandom(botDecisionSeed(code, view))`.
- Freezing narrows the attack surface: shared style data can no longer be changed by any code in the bundle.

## 9. Non-functional
- Every-push cost of the new tests: about 2 s for SPEC-01 and about 1.5 s for SPEC-02 locally (measured, §3).
  Allow under 10 s total under coverage; per-test timeout 60 s.
- Opt-in SPEC-02 at 5,000 hands: about 11 s locally (measured), timeout 180 s.
- Freezing runs once per style at module load, so decisions cost nothing extra.

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `TLH_SLOW_TESTS=1 npx vitest run tests/bots/fixed-styles.acceptance.test.ts` (the literal 5,000-hand check); `npm run playtest -- --hands 10000 --seed 42 --lineup mixed` (end-to-end bot play)
- New tests:
  - `tests/bots/fixed-styles.acceptance.test.ts` → SPEC-01, SPEC-02, SPEC-03
  - `tests/bots/style-frozen.test.ts` → SPEC-04, SPEC-05
- Judge scenario:
  1. Run `TLH_SLOW_TESTS=1 npx vitest run tests/bots/fixed-styles.acceptance.test.ts`. Check that it passes and
     that the AC#2 test ran 5,000 hands (it logs `AC#2 long run: <n> hands`).
  2. Run it without the variable and check that it passes with 500 hands.
  3. Run `npm run playtest -- --hands 10000 --seed 42 --lineup mixed` on the branch and on a `main` worktree
     (`git worktree add <tmp> main`). Check that the two outputs are identical and that both show
     `Invariant violations: 0`.

## 11. Open questions
- None.

## 12. Clarifications log
See `doit/TASK-6.14/qa.md`.
