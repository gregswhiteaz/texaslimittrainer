# Spec: TASK-2.10 — Pre-fill Game Config from my last session

Status: READY (approved 2026-11-28)
Task: TASK-2.10 · Parent/epic: TASK-2 (Launch and set up a session) · Requirements: REQ-012, REQ-005 · Dream: limit-holdem-trainer

## 1. Summary
Each Start game that actually opens a new Table (not Resume, not a cancelled end-session prompt) saves a small
"last configuration" record: game type, table size, cash stake, line-up preset and every bot row's style. When
Game Config opens it is pre-filled from that record, so the user can start a similar session with fewer
clicks. Speed is not remembered (it stays the config's speed, Rapid). With no record (fresh install, or after
Reset all data clears the store) Game Config shows the first-use defaults Cash game, 6 players, $4/$8, Mixed,
Rapid. A stored stake that is not one of the six `CASH_STAKES` falls back to $4/$8.

## 2. Scope
- In scope:
  - `src/table/last-config.ts` (new, headless): the `LastConfig` type, `lastConfigOf(config, preset)`,
    `parseLastConfig(value)`, `configPrefill(config, last)` and the reader/writer interfaces.
  - `src/storage/hand-store.ts`: `LAST_CONFIG_KEY` in the existing `meta` store, `readLastConfig()` /
    `writeLastConfig(…)` on `openHandStore`. No new object store, no `DB_VERSION` change.
  - `src/ui/config/GameConfigScreen.tsx`: optional `last` prop used for the initial state; `onStart` also passes
    the chosen preset.
  - `src/ui/App.tsx`: reads the record at launch, keeps it in state, passes it to Game Config, and saves it on
    every new-session open (direct start, start after a failed paused-session read, and End session and start).
  - Docs: `docs/storage/last-config.md` (new) and the `meta` record list in `docs/storage/persistent-storage.md`.
  - New tests (unit, store, render acceptance, Playwright) and the one locked-test amendment in Q-2.
- Not doing:
  - Speed pre-fill from Settings `defaultSpeed` (REQ-012.3) and a Realistic option: TASK-2.11 (E02-S11). Speed
    keeps showing `config.speed` (`'rapid'`), as today.
  - Reset all data (TASK-12.4) and schema versions / migrations (TASK-13.6, REQ-054). The record carries no
    version field (A-5).
  - Remembering user seat, button, bot names or Randomise results beyond the resulting per-row styles. REQ-010
    random seating is not implemented and is not touched.
  - Changing `DEFAULT_SESSION_CONFIG`, `resolveSessionConfig`, session records, the Table, Home or Resume.
    Engine, bots and advice code are not touched.
  - Writing anything when Game Config opens, on Cancel / ← Home, or when the end-session dialog is cancelled.
- Scope budget: files=11, lines=900

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | AC#1's "seat 2 changed to Rock" means table seat 2. At 9 players with the user at seat 5, table seat 2 is bot k=6 clockwise, `Fay`, TAG under Tough; it becomes Rock. Rows: `6 Ava Maniac, 7 Ben TAG, 8 Cal TAG, 9 Dee TAG, 1 Eli TAG, 2 Fay Rock, 3 Gus TAG, 4 Hal TAG`. | yes | Seat 2 is a bot seat at 9 players (`seatLineUp`, `src/bots/lineup.ts:60-84`; `USER_SEAT = 5`, `src/table/session.ts:75`), so the literal reading works, unlike TASK-2.8 A-1. | Row 2 (Ben) |
| A-2 | "Started" means a new Table actually opens with a new config: Start game with no paused session, Start game after the paused-session read fails (`src/ui/App.tsx:290-293`), and End session and start after the paused session ended. A cancelled or failed end-session prompt saves nothing. | yes | The description says "created and updated on each Start game (not on Resume)"; AC#4 shows that unstarted choices must not be kept. | Save on every Start game click |
| A-3 | The record is validated when read. A cash stake that is missing, malformed or not in `CASH_STAKES` becomes $4/$8 (AC#6) and the rest of the record is kept. Any other bad field (game type, players, preset, a styles list of the wrong length or with an unknown style, not an object) makes the whole record unusable: Game Config shows the first-use defaults and the problem is logged with `console.error('Last configuration could not be read', …)`. The next start overwrites it. | yes | Only the stake case has a stated fallback; per-field repair of styles against another size or preset has no meaningful answer. Matches the "invalid settings → defaults, next change repairs" pattern (`e2e/opponent-styles.spec.ts:160`). | Per-field fallback for every field |
| A-4 | Bot styles are stored as a list in Opponents-row order (clockwise from the user, `botsClockwise`), not by table seat number. | yes | Rows, names and preset styles are all defined by clockwise position (`seatLineUp`), so the list stays meaningful when REQ-010 later randomises the user seat. | `{ seat: style }` map |
| A-5 | No schema-version field in the record now; TASK-13.6 adds versions to every store (REQ-054.1), as for the settings record. | yes | Consistent with the existing `settings` and `persistentStorage` records. | Add `version: 1` now |
| A-6 | While the launch read of the record is still pending (normally a few ms), opening New game shows an empty busy `<main className="screen" aria-busy="true">` and Game Config mounts once the read settles. A failed read logs `console.error('Last configuration could not be read', error)` and uses the defaults. | yes | `useState` initial values are read once on mount, so the screen must not mount before the record is known. Same pattern as the `ending` screen (`src/ui/App.tsx:397-398`). | Re-key the screen when the read lands (could reset the user's in-progress edits) |
| A-7 | A failed save logs `console.error('Last configuration could not be saved', error)` and does not block or delay the Table. The in-memory value is still updated, so Game Config shows the started values for the rest of this page load. | yes | Pre-fill is a convenience (REQ-012 is Could); the session itself must not fail because of it. | Show an error |
| A-8 | A sit-and-go record has no stake. Game Config then keeps its hidden cash stake at $4/$8 (existing TASK-2.4 A-7, `GameConfigScreen.tsx:103-106`). | yes | A sit-and-go session uses no cash stake, so no "last used" stake exists. | Also store the hidden cash stake |

## 3. Current system
- Game Config: `src/ui/config/GameConfigScreen.tsx`. Props `config`, `onStart(config)`, `onCancel`, `endPrompt`
  (:25-31). Initial state: `gameType` from `config.gameType` (:102); `stake` from `config.stake` for cash else
  `DEFAULT_SESSION_CONFIG.stake` (:104-106); `players` (:107); `preset` from `config.lineUp` if it is a preset,
  else `'Mixed'` (:109-111); `edits` `{}` (:113). `seated = configWithSeatStyles(configForLineUp(config, players,
  preset), preset, edits)` (:115). Speed row shows `SPEED_LABELS[config.speed]` (:185). Start game calls
  `onStart(configForGameType(seated, gameType, stake))` (:283).
- App: `src/ui/App.tsx`. Game Config is always given `DEFAULT_SESSION_CONFIG` (:369-370), so every open shows the
  defaults today. `startGame` (:271-296) opens the Table directly (no paused session or read error) or sets
  `endPrompt`; `confirmEnd` (:300-317) opens it after `endPausedSessions`; `resume` (:247-268) restores a stored
  session. Settings are read once at launch in an effect (:101-121); that is the pattern to copy.
- Session config: `src/table/session.ts`. `DEFAULT_SESSION_CONFIG` is Cash, 6 players, $4/$8, lineUp `Custom`,
  Rapid (:118-127); Game Config shows it as the Mixed preset (`GameConfigScreen.tsx:108-111`). `CASH_STAKES`
  (:63-65), `TABLE_SIZES` (:156), `BOT_STYLES` (:189-194), `botsClockwise` (:248-254), `configForLineUp`
  (:179-186), `configWithSeatStyles` (:236-245), `configForGameType` (:145-155). The session's `lineUp` is
  `'Custom'` whenever a row differs from the preset (`src/table/session.ts:88-90`), so the preset itself is not
  recoverable from a session config. That is why the record stores the preset.
- Line-ups: `src/bots/lineup.ts`. `LINE_UP_PRESETS` (:5), `BOT_NAMES` (:7-17), `presetStyle` (:51-55),
  `seatLineUp` (:60-84).
- Storage: `src/storage/hand-store.ts`. `META_STORE` holds app metadata under out-of-line keys (:37-40), created
  by the version 5 step (:95). `writePersistentStorage` (:382-391) and `readPersistentStorage` (:376-381) are
  the pattern for a keyed `meta` record. `AppStore` type (:243-249). Locked tests check the store names are
  exactly `hands, meta, reports, sessions, settings` (`e2e/home-control.spec.ts:113-119`,
  `tests/storage/session-end.acceptance.test.ts:177`), so a new object store would break them.
- Session records cannot serve as the source: a 0-hand session is deleted when it ends
  (`e2e/new-game-confirm.spec.ts:197-207`) and its config has no preset.
- Tests: vitest (`npm test`, coverage, `environment: 'node'`, `vite.config.ts:10-24`; `src/table/**` needs 90 %
  lines). UI is rendered with `renderToString` (no DOM), e.g. `tests/ui/game-config-seat-style.acceptance.test.tsx`.
  IndexedDB unit tests use `fake-indexeddb` (`tests/storage/settings-store.test.ts`). Playwright in Chromium and
  WebKit with `e2e/support/axe.ts` and `e2e/support/hand-records.ts` (`readStore`, `storedSessions`,
  `seedStoredSessions`).
- Existing code to reuse:
  - `src/table/session.ts` → `CASH_STAKES`, `TABLE_SIZES`, `BOT_STYLES`, `botsClockwise`, `configForLineUp`,
    `DEFAULT_SESSION_CONFIG` (do not add new constants for these).
  - `src/bots/lineup.ts` → `LINE_UP_PRESETS` for preset validation.
  - `src/storage/hand-store.ts` → `META_STORE`, `requested`, `completed`, the `writePersistentStorage` shape.
  - `src/ui/App.tsx` → the settings launch-read effect pattern with `cancelled`.
  - `e2e/seat-style.spec.ts`, `e2e/lineup-choice.spec.ts`, `e2e/new-game-confirm.spec.ts` → `openGameConfig`,
    `preset`, `styleSelect`, `selectedText`, paused-clock and axe helpers (copy the small locator helpers).
  - `e2e/support/hand-records.ts` → `readStore('meta')`, `seedStoredSessions` for the AC#3 paused session.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | Persisted format: one record in the existing `meta` store under key `'lastConfig'`: `{ gameType: 'cash' \| 'sit-and-go', players: 2..10, stake?: { smallBet, bigBet } (cash only), preset: 'Mixed' \| 'Tough' \| 'Soft', styles: BotStyle[] (length players - 1, Opponents-row order) }`, written with strict durability. | New `lastConfig` object store (DB v6; breaks locked store-name checks); derive from the latest session record (loses the preset and 0-hand sessions); localStorage | Reuses the metadata store built for such records, needs no upgrade step, keeps the locked store lists valid, and stores exactly the five REQ-012.1 fields. | yes | Approved by Q-1 (2026-11-28) |
| D-2 | Locked-test impact: `e2e/players-choice.spec.ts:151-152` (TASK-2.2) reopens Game Config after starting each size and expects `'6 (6-max)'`. That now contradicts REQ-012.1; the expectation becomes the size just started (`label`). No other locked assertion changes. | Leave it and fail; rewrite the loop | The story deliberately changes this behaviour. | yes | Approved by Q-2 (2026-11-28) |
| D-3 | Pure logic lives in headless `src/table/last-config.ts`; the screen and App only call it. `configPrefill(config, null)` returns exactly today's initial state, so existing renders without `last` are unchanged. | Logic inside the component | Unit-testable under 90 % coverage; keeps the locked render tests valid. | no | n/a |
| D-4 | `onStart` becomes `(config: SessionConfig, preset: LineUpPreset) => void`; App builds the record with `lastConfigOf(config, preset)` when the Table opens. `EndPromptState` gains `preset`. | Screen builds the record; infer preset from styles | The preset is screen state that is not in a Custom config. Existing callers passing `() => undefined` still type-check. | no | n/a |

## 5. Design

### Files to create / modify
- `src/table/last-config.ts` — new: `LastConfig`, `lastConfigOf`, `parseLastConfig`, `configPrefill`, `LastConfigReader`/`LastConfigWriter`.
- `src/storage/hand-store.ts` — `LAST_CONFIG_KEY`, `readLastConfig`, `writeLastConfig`, `AppStore` gains the two interfaces.
- `src/ui/config/GameConfigScreen.tsx` — `last` prop, initial state from `configPrefill`, `onStart(config, preset)`.
- `src/ui/App.tsx` — launch read, `lastConfig` state, busy placeholder, save on every new-session open.
- `docs/storage/last-config.md` — new: record, key, fields, validation, when it is written, Reset note.
- `docs/storage/persistent-storage.md` — the `meta` store now also holds `'lastConfig'`.
- `tests/table/last-config.test.ts` — new (unit: SPEC-06, SPEC-07).
- `tests/storage/last-config-store.test.ts` — new (fake-indexeddb: SPEC-08).
- `tests/ui/game-config-prefill.acceptance.test.tsx` — new (render: SPEC-01, SPEC-02, SPEC-04, SPEC-05).
- `e2e/last-config.spec.ts` — new (browser: SPEC-01, SPEC-02, SPEC-03, SPEC-04, SPEC-05, SPEC-09).
- Locked-test amendment (Q-2): `e2e/players-choice.spec.ts` (TASK-2.2), line 152 only. The orchestrator unlocks it before build with
  `python3 SKILL_DIR/scripts/doit.py unlock TASK-2.2 e2e/players-choice.spec.ts --reason "TASK-2.10 Q-2: Game Config now pre-fills the last started size; line 152 expects label instead of 6 (6-max)"`;
  the builder does not unlock it.

### Components, interfaces and data
`src/table/last-config.ts` (imports only `../bots/lineup` and `./session`):
```ts
export interface LastConfig {
  readonly gameType: GameType;
  readonly players: number;                 // in TABLE_SIZES
  readonly stake?: Stake;                   // present iff gameType === 'cash'; always a CASH_STAKES member after parse
  readonly preset: LineUpPreset;
  readonly styles: readonly BotStyle[];     // length players - 1, botsClockwise order
}
export interface ConfigPrefill {
  readonly gameType: GameType;
  readonly players: number;
  readonly stake: Stake;                    // the (possibly hidden) cash stake; a CASH_STAKES member or config's stake
  readonly preset: LineUpPreset;
  readonly edits: Readonly<Record<number, BotStyle>>;   // table seat -> style, only rows that differ from the preset
}
export const LAST_CONFIG_KEY = 'lastConfig';
export function lastConfigOf(config: SessionConfig, preset: LineUpPreset): LastConfig;
export function parseLastConfig(value: unknown): LastConfig;          // RangeError('Invalid last configuration: <field>')
export function configPrefill(config: SessionConfig, last: LastConfig | null): ConfigPrefill;
export interface LastConfigReader { readLastConfig(): Promise<LastConfig | null>; }
export interface LastConfigWriter { writeLastConfig(last: LastConfig): Promise<void>; }
```
- `lastConfigOf(config, preset)`: `{ gameType, players, preset, styles: botsClockwise(config).map(s => s.style) }`
  plus `stake: { smallBet, bigBet }` (a plain copy) when cash. JSON-serialisable.
- `parseLastConfig(value)` — field order for the error: `lastConfig` (not a non-null, non-array object),
  `gameType`, `players` (`TABLE_SIZES`), `preset` (`LINE_UP_PRESETS`), `styles` (array of length `players - 1`,
  every entry in `BOT_STYLES`). Stake: for cash, `CASH_STAKES.find(s => s.smallBet === v.stake?.smallBet &&
  s.bigBet === v.stake?.bigBet) ?? DEFAULT_SESSION_CONFIG.stake` (never throws, AC#6); for sit-and-go any stake is
  dropped. Returns a fresh object; extra fields are dropped.
- `configPrefill(config, null)`: `{ gameType: config.gameType, players: config.players, stake: cash ?
  config.stake : DEFAULT_SESSION_CONFIG.stake, preset: isPreset(config.lineUp) ? config.lineUp : 'Mixed',
  edits: {} }` — today's behaviour.
- `configPrefill(config, last)`: `gameType`, `players`, `preset` from `last`; `stake` = `last.stake` for cash,
  else `DEFAULT_SESSION_CONFIG.stake` (A-8); `edits`: with `base = configForLineUp(config, last.players,
  last.preset)`, for each `bot` at index `i` of `botsClockwise(base)`, `edits[bot.seat] = last.styles[i]` when it
  differs from `bot.style`.
- `hand-store.ts`: `readLastConfig()` reads `META_STORE` key `LAST_CONFIG_KEY`; `undefined` → `null`, else
  `parseLastConfig(value)` (rejects with its `RangeError`). `writeLastConfig(last)` puts
  `parseLastConfig(last)`'s result (strict durability) via `completed(...)`.
- `GameConfigScreen`: new optional prop `last?: LastConfig | null`. One `configPrefill(config, last ?? null)`
  computed once on mount (e.g. `useState(() => …)`) seeds `gameType`, `stake`, `players`, `preset`, `edits`.
  Start game: `onStart(configForGameType(seated, gameType, stake), preset)`. Everything else is unchanged.
- `App`: `const [lastConfig, setLastConfig] = useState<LastConfig | null | undefined>(undefined)`. A launch effect
  calls `sharedHandStore().readLastConfig()`: success → set it (only if still `undefined`); failure →
  `console.error('Last configuration could not be read', error)` and set `null`. Case `'config'` renders the busy
  `<main className="screen" aria-busy="true"></main>` while `lastConfig === undefined`, else
  `<GameConfigScreen config={DEFAULT_SESSION_CONFIG} last={lastConfig} …/>`. A helper `startTable(config, preset)`
  does `const last = lastConfigOf(config, preset); setLastConfig(last); void
  sharedHandStore().writeLastConfig(last).catch((e) => console.error('Last configuration could not be saved', e));
  openTable({ name: 'table', config })`. It replaces the three `openTable({ name: 'table', config … })` calls in
  `startGame` (both paths) and `confirmEnd` (success path). `resume` does not call it.

### Rules and algorithms
Worked examples:
- AC#1 start: 9 players, Cash $10/$20, Tough, seat 2 → Rock. Record: `{ gameType: 'cash', players: 9, stake:
  { smallBet: 10, bigBet: 20 }, preset: 'Tough', styles: ['Maniac', 'TAG', 'TAG', 'TAG', 'TAG', 'Rock', 'TAG',
  'TAG'] }`. Prefill: Cash, 9, $10/$20, Tough, `edits = { 2: 'Rock' }`; rows `Ava Maniac, Ben/Cal/Dee/Eli TAG,
  Fay Rock, Gus/Hal TAG`.
- Fresh install (no record): Cash, 6, $4/$8, Mixed, rows `Ava TAG, Ben Calling station, Cal Maniac, Dee Rock,
  Eli TAG`, Speed Rapid.
- Sit-and-go fixture `{ gameType: 'sit-and-go', players: 4, preset: 'Soft', styles: ['Calling station', 'Rock',
  'Calling station'] }`: Sit-and-go checked, 4 players, Soft, no stake row; switching to Cash shows $4 / $8.
- Cash fixture with `stake: { smallBet: 5, bigBet: 10 }` (or `{4, 9}`, or no stake): stake select shows
  `$4 / $8`, buy-in `$160 (20 big bets)`, Start game header `Cash · 6 players · $4/$8 · Hand #1`.
- `{ ..., players: 6, styles: ['TAG'] }` (wrong length) → whole record invalid → defaults (A-3).

### Error handling and configuration
- `parseLastConfig` throws `RangeError('Invalid last configuration: <field>')` for the fields listed above; the
  stake never throws (it falls back).
- App logs and falls back as in A-3, A-6, A-7; the user sees no error.
- No new configuration. Defaults come from `DEFAULT_SESSION_CONFIG`.

## 6. Behaviour specification

### SPEC-01: Game Config shows the last started session's values
- Verifies: AC#1, DoD#1, DoD#7
- Behaviour: Given a fresh browser, When the user opens New game, picks 9 players, `$10 / $20`, Tough, sets
  "Style for Fay" to Rock, chooses Start game (header `Cash · 9 players · $10/$20 · Hand #1`), waits for the
  stored session, chooses the Home control and opens New game, Then Cash game is checked, the players select
  shows `9`, the stake select shows `$10 / $20`, Tough is checked, the rows read (seat, name, selected label)
  `6 Ava Maniac, 7 Ben Tight-aggressive, 8 Cal Tight-aggressive, 9 Dee Tight-aggressive, 1 Eli Tight-aggressive,
  2 Fay Rock, 3 Gus Tight-aggressive, 4 Hal Tight-aggressive`, Speed reads `Rapid`, and the `meta` store holds
  `'lastConfig'` equal to the D-1 record of the worked example. After `page.reload()` and New game the same values
  show. axe reports no serious or critical violations on the pre-filled screen.
- Verification: acceptance `e2e/last-config.spec.ts::game config shows the last started session's game type, size, stake, preset and seat styles`

### SPEC-02: Rendered Game Config uses a given last configuration
- Verifies: AC#1, AC#5, DoD#1
- Behaviour: Given `GameConfigScreen` rendered with `config={DEFAULT_SESSION_CONFIG}` and `last` = the AC#1
  record, Then the Cash radio is checked, the players option `9` and the stake option `$10 / $20` are selected,
  the Tough radio is checked, and the bot rows' selected labels are `Maniac, Tight-aggressive ×4, Rock,
  Tight-aggressive ×2` with names `Ava … Hal`. Given `last` = the sit-and-go fixture of §5, Then the Sit-and-go
  radio is checked, no `config-stake` select is rendered, `4` players is selected and Soft is checked.
- Verification: acceptance `tests/ui/game-config-prefill.acceptance.test.tsx::game config renders the last configuration's game type, size, stake, preset and seat styles`

### SPEC-03: Fresh install shows the first-use defaults
- Verifies: AC#2, DoD#1, DoD#7, DoD#8
- Behaviour: Given a fresh browser, When the user opens New game, Then Cash game is checked, players shows
  `6 (6-max)`, stake shows `$4 / $8`, Mixed is checked, rows read `6 Ava Tight-aggressive, 1 Ben Calling station,
  2 Cal Maniac, 3 Dee Rock, 4 Eli Tight-aggressive`, Speed reads `Rapid`. When the user changes the players to
  9 and chooses Cancel, Then `readStore('meta')` contains no `'lastConfig'` record (only a persistent-storage
  record, if any). Every request goes to the app's own origin.
- Verification: acceptance `e2e/last-config.spec.ts::a fresh install shows cash game, 6 players, $4 / $8, the mixed seats and rapid`

### SPEC-04: Render with no last configuration keeps the first-use defaults
- Verifies: AC#2, DoD#1
- Behaviour: Given `GameConfigScreen` rendered with `config={DEFAULT_SESSION_CONFIG}` and `last` omitted, and
  again with `last={null}`, Then both outputs are identical and show Cash checked, `6 (6-max)`, `$4 / $8`, Mixed
  checked, row labels `Tight-aggressive, Calling station, Maniac, Rock, Tight-aggressive`, and Speed `Rapid`.
- Verification: acceptance `tests/ui/game-config-prefill.acceptance.test.tsx::with no last configuration game config shows the first-use defaults`

### SPEC-05: Resume and Cancel do not change the last configuration
- Verifies: AC#3, AC#4, DoD#1, DoD#7
- Behaviour: (AC#3) Given the app loaded once, then a `meta` `'lastConfig'` record A = `{ cash, 9 players,
  $10/$20, Tough, styles as AC#1 }` and a paused 6-player Mixed $4/$8 session record B with `startedAt` and
  `updatedAt` earlier than now are seeded and the page is reloaded, When the user chooses Resume session (the
  Table shows B's header `Cash · 6 players · $4/$8 · Hand #…`), then the Home control, then New game, Then Game
  Config shows A's values (as SPEC-01) and the stored `'lastConfig'` is unchanged. (AC#4) Given a session started
  with 3 players, Sit-and-go and Soft, When the user goes Home, opens New game, changes to Cash, 10 players,
  `$20 / $40`, Tough and "Style for Ava" Rock, and chooses Cancel, then New game again, Then Game Config shows
  Sit-and-go, `3`, Soft with the Soft rows, and the stored record is unchanged. The same holds after ← Home and
  after cancelling the end-session dialog (paused session present). When the user then picks 9 players and
  chooses Start game and End session and start, Then the stored record becomes the 9-player Sit-and-go Soft
  record and the next New game shows it.
- Verification: acceptance `e2e/last-config.spec.ts::resuming an older paused session or cancelling game config keeps the last started values`

### SPEC-06: A stored sit-and-go is pre-selected and a stored stake outside the list falls back to $4/$8
- Verifies: AC#5, AC#6, DoD#1, DoD#7
- Behaviour: Given the sit-and-go fixture of §5 seeded as `'lastConfig'` and the page reloaded, When the user opens
  New game, Then Sit-and-go is checked, the stake row is absent, players shows `4`, Soft is checked; When the user
  checks Cash game, Then the stake shows `$4 / $8`. Given a cash fixture `{ players: 6, stake: { smallBet: 5,
  bigBet: 10 }, preset: 'Mixed', styles: Mixed rows }`, When the user opens New game, Then the stake select shows
  `$4 / $8` and buy-in `$160 (20 big bets)`; When the user chooses Start game, Then the header reads
  `Cash · 6 players · $4/$8 · Hand #1` and the stored session's `config.stake` is `{ smallBet: 4, bigBet: 8 }`.
- Verification: acceptance `e2e/last-config.spec.ts::a stored sit-and-go is selected and a stored stake outside the list falls back to $4 / $8`

### SPEC-07: Unlisted stakes never reach the screen state
- Verifies: AC#6, DoD#1
- Behaviour: Given `GameConfigScreen` rendered with a `last` whose stake is `{ smallBet: 5, bigBet: 10 }`, Then
  the `$4 / $8` option is selected and no `$5 / $10` option exists. `configPrefill(DEFAULT_SESSION_CONFIG,
  parseLastConfig(v)).stake` is `CASH_STAKES[2]` (identity) for stakes `{5,10}`, `{4,9}`, `{4,'8'}`, `null`,
  missing, and `{ smallBet: 4, bigBet: 8, extra: 1 }` gives `CASH_STAKES[2]` too; `{10,20}` gives `CASH_STAKES[4]`.
- Verification: acceptance `tests/ui/game-config-prefill.acceptance.test.tsx::a stored stake outside the six cash stakes is shown and started as $4 / $8`

### SPEC-08: parseLastConfig, lastConfigOf and configPrefill rules
- Verifies: AC#1, AC#5, AC#6, DoD#1, DoD#4
- Behaviour: `lastConfigOf` of the AC#1 Start game config with `'Tough'` equals the §5 record (styles in
  `botsClockwise` order, plain stake copy) and survives `JSON.parse(JSON.stringify(...))` unchanged; for a
  sit-and-go config it has no `stake` key. `parseLastConfig(lastConfigOf(c, p))` deep-equals the input for every
  size 2–10 × preset × game type. `parseLastConfig` throws `RangeError('Invalid last configuration: lastConfig')`
  for `null`, `[]`, `'x'`; `…: gameType` for `'ring'`; `…: players` for `1`, `11`, `6.5`, `'6'`; `…: preset` for
  `'Custom'`; `…: styles` for a wrong length, a non-array or `'Random'`; a sit-and-go value with a stake parses
  with no `stake`; extra fields are dropped. `configPrefill(DEFAULT_SESSION_CONFIG, null)` equals `{ gameType:
  'cash', players: 6, stake: {4,8}, preset: 'Mixed', edits: {} }`; with the AC#1 record it gives `edits` exactly
  `{ 2: 'Rock' }`; with a record whose styles equal the preset's, `edits` is `{}`; and
  `configWithSeatStyles(configForLineUp(DEFAULT_SESSION_CONFIG, p.players, p.preset), p.preset, p.edits)` has
  `botsClockwise` styles equal to `last.styles` for every size × preset with a random-looking fixed style list.
- Verification: unit `tests/table/last-config.test.ts::last config is built, parsed and turned into the game config pre-fill`

### SPEC-09: The record is stored in the meta store
- Verifies: AC#1, AC#2, AC#6, DoD#1
- Behaviour: Given `openHandStore(new IDBFactory())` from fake-indexeddb, When nothing was written, Then
  `readLastConfig()` resolves `null` and the store names are `hands, meta, reports, sessions, settings`. When
  `writeLastConfig(r)` resolves, Then the raw `meta` value at `'lastConfig'` deep-equals `parseLastConfig(r)`
  and `readLastConfig()` deep-equals it; a second write replaces it. A raw record with stake `{5,10}` reads back
  with stake `{4,8}`; a raw record with `players: 11` makes `readLastConfig()` reject with
  `RangeError('Invalid last configuration: players')`. The `'persistentStorage'` record is untouched by writes.
  `DB_VERSION` is still 5.
- Verification: unit `tests/storage/last-config-store.test.ts::the last configuration is written to and read from the meta store`

### SPEC-10: An unusable stored record shows the defaults and the next start repairs it
- Verifies: AC#2, DoD#1
- Behaviour: Given `'lastConfig'` seeded as `{ gameType: 'cash', players: 6, preset: 'Mixed', styles: ['TAG'] }`
  and the page reloaded, When the user opens New game, Then the first-use defaults of SPEC-03 show and one console
  error starting `Last configuration could not be read` is logged. When the user picks 4 players and Start game,
  Then the stored record becomes the 4-player Mixed cash $4/$8 record.
- Verification: acceptance `e2e/last-config.spec.ts::an invalid stored last configuration shows the defaults and the next start replaces it`

### SPEC-11: Earlier stories' tests pass with the Q-2 amendment only
- Verifies: DoD#1, DoD#7
- Behaviour: Given the Q-2 amendment (`e2e/players-choice.spec.ts:152` expects the size just started instead of
  `'6 (6-max)'`), When the full unit and e2e suites run, Then they pass in Chromium and WebKit with no other
  locked assertion changed.
- Verification: integration `npm test && npm run e2e`

### SPEC-12: Lint, typecheck, tests, coverage and the headless boundary
- Verifies: DoD#2, DoD#4, DoD#5
- Behaviour: Given the change, When the checks run, Then lint, typecheck and tests pass with zero errors, coverage
  thresholds hold (`src/table/last-config.ts` ≥ 90 % lines), `src/table/last-config.ts` imports only
  `../bots/lineup` and `./session`, and `src/engine`, `src/bots`, `src/advice`, `src/stats` are not modified.
- Verification: command `npm run lint && npm run typecheck && npm test`

### SPEC-13: CI green and story documentation published
- Verifies: DoD#10, DoD#11
- Behaviour: Given the branch is pushed, When CI runs, Then every job is green. `docs/storage/last-config.md`
  describes the record, key, fields, validation and fallbacks, when it is written (new Table only, not Resume or
  Cancel), and that Reset all data (TASK-12.4) clears it with the `meta` store; a story doc is published with
  `backlog doc create`.
- Verification: manual CI run on branch `doit/TASK-2.10` and `backlog doc list --plain`

### SPEC-14: Not-applicable DoD items
- Verifies: DoD#3, DoD#6, DoD#9, DoD#12
- Behaviour: The golden-spot suite is unaffected (no advice change) and keeps passing in `npm test`; engine, bots
  and advice are not changed, so the 10,000-hand playtest is unaffected; no strategy content is added; no service
  worker exists yet.
- Verification: manual Judge confirms `git diff --stat main -- src/engine src/bots src/advice` is empty, the golden tests pass in `npm test`, and no service worker is registered

## 7. Edge cases
- No record (fresh install, after Reset all data): defaults (SPEC-03, SPEC-04).
- Stake not in `CASH_STAKES`, missing, malformed: $4/$8, rest kept (SPEC-06, SPEC-07, SPEC-09).
- Any other invalid field: defaults, logged, next start overwrites (SPEC-08, SPEC-10).
- Sit-and-go record: no stake, hidden stake $4/$8 (SPEC-02, SPEC-06).
- Record styles equal to the preset: no edits; the session `lineUp` is the preset again (SPEC-08).
- Heads-up (1 style) and 10 players (9 styles): covered by the size loop in SPEC-08.
- Resume, Cancel, ← Home, cancelled end-session dialog, failed end: nothing written (SPEC-05, A-2).
- End session and start: writes the new config; a cancelled dialog writes nothing (SPEC-05, A-2).
- Read still pending when New game is clicked: busy placeholder, then Game Config (A-6). Read fails: defaults (A-6).
- Save fails: Table still opens; in-memory value used this page load (A-7).
- Two tabs: last writer wins; acceptable (single-user local app). N/A for tests.
- Permissions / network: N/A (local IndexedDB only).

## 8. Security considerations
- Trust boundary: the stored record is read back from IndexedDB, which the user (or another build) can edit. It is
  fully validated by `parseLastConfig` before use; the stake is restricted to `CASH_STAKES`, so no unlisted stake
  reaches the table (AC#6). Unknown fields are dropped.
- No new dependencies, no network (SPEC-03 checks the origin), no randomness, no secrets. Logs carry only the error.

## 9. Non-functional
- One extra read at launch and one small write per started session; no measurable effect. No speed or scale checks
  are added; every new test runs in seconds in the normal suites.
- Accessibility: no new controls; axe zero serious/critical on the pre-filled screen (SPEC-01).

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run build && npm run preview`, then open `http://localhost:4173` → New game (or `npm run dev`)
- New tests:
  - `tests/table/last-config.test.ts` → SPEC-08
  - `tests/storage/last-config-store.test.ts` → SPEC-09
  - `tests/ui/game-config-prefill.acceptance.test.tsx` → SPEC-02, SPEC-04, SPEC-07
  - `e2e/last-config.spec.ts` → SPEC-01, SPEC-03, SPEC-05, SPEC-06, SPEC-10
- E2E seeding: load `/` once so the app creates the database, then write `meta` / `sessions` records from the
  page (a small inline helper opening `tlh-trainer` at version 5, or `seedStoredSessions` for sessions), then
  `page.reload()`. Use the paused clock helpers; no hand needs to be played.
- Builder order: implement, run the suites, then `doit.py unlock TASK-2.2 e2e/players-choice.spec.ts --reason
  "TASK-2.10 REQ-012.1: Game Config now pre-fills the size just started"` and change line 152 only.
- Judge end-to-end scenario: fresh browser → New game shows Cash, 6, $4 / $8, Mixed, Rapid. Pick 9 players,
  $10 / $20, Tough, Fay → Rock, Start game. Home → New game: the same values. Change everything, Cancel, New
  game: still the started values. Reload → New game: still the same. Start a sit-and-go at 3 players, Home →
  New game: Sit-and-go, 3, no stake row.

## 11. Open questions
None. Resolved:
- Q-1 (2026-11-28, recommended option): D-1 approved — one record in the existing `meta` store under key
  `'lastConfig'` with gameType, players, stake (cash only), preset and styles (Opponents-row order), no version
  field, no DB version bump.
- Q-2 (2026-11-28, recommended option): D-2 approved — the orchestrator runs
  `doit.py unlock TASK-2.2 e2e/players-choice.spec.ts --reason "TASK-2.10 Q-2 ..."` before build; the builder then
  changes line 152 only to expect `label` instead of `'6 (6-max)'`. Check count unchanged.

## 12. Clarifications log
See `doit/TASK-2.10/qa.md`.
