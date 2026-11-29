# Spec: TASK-2.11 — Choose Rapid or Realistic speed for the session

Status: READY (approved 2026-11-28, autopilot)
Task: TASK-2.11 · Parent/epic: TASK-2 (Launch and set up a session) · Requirements: REQ-011, REQ-012 · Dream: limit-holdem-trainer

## 1. Summary
Game Config's read-only "Speed: Rapid" row becomes a choice between Rapid and Realistic. Each time Game Config
opens, the choice starts at the Settings default speed (`readSettings().defaultSpeed`, Rapid when none is
stored), never at the last session's speed. Start game hands the chosen speed to the new session, so the pacing
from TASK-3.13 (Rapid) and TASK-3.18 (Realistic, 0 ms while leaving) applies at the table. The session record
already stores `config.speed`, so a resumed session keeps it.

## 2. Scope
- In scope:
  - `src/ui/config/GameConfigScreen.tsx`: a Speed radio group (Rapid, Realistic) with its own state, initialised
    from `config.speed`; Start game passes `{ ...config, speed }`.
  - `src/table/settings.ts`: `gameConfigDefaults(settings)`, the config Game Config opens with.
  - `src/ui/App.tsx`: Game Config mounts once both launch reads (settings, last config) have settled, and gets
    `gameConfigDefaults(settings)` instead of `DEFAULT_SESSION_CONFIG`.
  - Docs: `docs/storage/last-config.md` (speed note) and `docs/storage/settings.md` (who reads `defaultSpeed`).
  - The stale "No app UI can choose Realistic yet" comment in `e2e/support/realistic-harness.tsx`.
  - New tests (unit, render acceptance, Playwright) and the locked-test amendments in Q-2.
- Not doing:
  - The Settings control for the default speed (TASK-12.5) and changing speed at the table (REQ-011.3, E03-S14).
  - Storing speed in the last-configuration record (REQ-012.3 says the opposite; `src/table/last-config.ts` is
    not changed).
  - Any change to pacing: `botActionDelayMs`, `scheduleBotAction`, `useTableSession`, the 800–2900 ms range or
    the leaving rule. Engine, bots and advice are not touched.
  - A new real-time (wall-clock) pace run. The opt-in slow runs in `e2e/rapid-pace.spec.ts` and
    `e2e/realistic-pace.spec.ts` already measure real time; this story's checks use the paused clock (A-4).
  - No new stored data, store, key or DB version.
- Scope budget: files=14, lines=800

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | Game Config mounts only after both the settings and the last-config launch reads have settled. Until then New game shows the existing empty busy `<main className="screen" aria-busy="true">` (`src/ui/App.tsx:444-445`). | yes | The screen reads its initial state once on mount (`GameConfigScreen.tsx:105`), so the speed must be known first. Same pattern as TASK-2.10 A-6. | Re-key the screen when settings land (could reset edits) |
| A-2 | A failed or invalid settings read gives Rapid: App already falls back to `DEFAULT_SETTINGS` and logs `Settings could not be read` (`src/ui/App.tsx:117-122`). No new message. | yes | Existing behaviour; REQ-012.2 default is Rapid. | Show an error |
| A-3 | The speed choice is not remembered anywhere except in the started session. Changing it and then Cancel / ← Home discards it; every open starts at the Settings default as held in App state at that moment. | yes | REQ-012.3; matches the other fields' "unstarted choices are not kept" rule (TASK-2.10 A-2). | Keep the choice for the page load |
| A-4 | AC#4 and AC#5 are verified on every push with a paused clock, metering each of the first 10 bot actions after Start game the way `e2e/realistic-pace.spec.ts:195-219` and `e2e/rapid-pace.spec.ts:206-217` do. No new wall-clock run (standing rule: speed checks are opt-in). | yes | Same method TASK-3.13 / TASK-3.18 accepted; the slow real-time runs already exist. | Add an opt-in real-time run through Game Config |
| A-5 | To show the choice (not just the default) reaches the table: AC#4 starts at first use (default Rapid) and the user picks Realistic; AC#5 seeds Settings `defaultSpeed: 'realistic'` and the user picks Rapid. AC#6 starts without touching the choice. | yes | Each test can then only pass if the clicked value is what the session plays. | Use defaults only |
| A-6 | AC#7 is shown by: after Confirm in the Leave dialog at Realistic, the Session report heading appears within 700 ms of fake time (below the 800 ms minimum Realistic delay), and the stored hand record has at least one bot action after the user's fold. Leaving the first hand shows the 1-hand Session report, not Home (`e2e/leave-mid-hand.spec.ts:230-250`); "before Home opens" is read as "before the session ends". | yes | One Realistic wait alone would exceed 700 ms. With the pinned replay words the user (seat 5) acts before seat 6 preflop, so seat 6 must still act. | Count each remaining bot action's fake time |

## 3. Current system
- Speed type and default: `Speed = 'rapid' | 'realistic'`, `SPEEDS` (`src/table/session.ts:92-96`);
  `DEFAULT_SESSION_CONFIG.speed = 'rapid'` (`:118-127`). Realistic delay 800–2900 ms per bot action
  (`:525-536`, `botActionDelayMs` `:546-553`).
- Settings: `DefaultSpeed`, `DEFAULT_SETTINGS.defaultSpeed = 'rapid'` (`src/table/settings.ts:4,19-25`). App
  reads them once at launch into `settings` state, `undefined` until settled, `DEFAULT_SETTINGS` on failure
  (`src/ui/App.tsx:92,107-127`). No Settings control writes `defaultSpeed` yet (TASK-12.5).
- Game Config: `src/ui/config/GameConfigScreen.tsx`. Speed row shows `SPEED_LABELS[config.speed]` as text
  (`:41,183`). Game type is the radio-group pattern to copy (`:116-131`: `div role="radiogroup"
  aria-labelledby`, `<label><input type="radio" name value checked onChange/>Label</label>`, class
  `config-choice`). Start game: `onStart(configForGameType(seated, gameType, stake), preset)` (`:281`); `seated`
  keeps `config.speed` through `configForLineUp` / `configWithSeatStyles`.
- Last config never holds speed: `LastConfig` and `configPrefill` have no speed field
  (`src/table/last-config.ts:16-37,105-129`), so REQ-012.3's "not from the last session" holds structurally.
- App passes `config={DEFAULT_SESSION_CONFIG}` and `last={lastConfig}` (`src/ui/App.tsx:443-466`);
  `startTable` opens the Table with the config handed over (`:327-334`).
- Table pace reads the session's speed: `delayMs: leaving ? 0 : botActionDelayMs(table.config.speed)`
  (`src/ui/table/useTableSession.ts:236`, TASK-3.18 D-4).
- Session records store `config` including `speed` (`docs/storage/sessions.md:34`); resume restores it
  (`tests/table/resume.acceptance.test.ts:131`).
- Tests: vitest `npm test` (coverage; `src/table/**` ≥ 90 %); UI rendered with `renderToString`
  (`tests/ui/game-config-*.acceptance.test.tsx`). Playwright Chromium + WebKit, `e2e/support/axe.ts`,
  `e2e/support/paused-clock.ts` (`runUntil`, `runUntilMyTurn`, `axeWithPausedClock`),
  `e2e/support/hand-records.ts` (`readStore`, `storedSessions`, `storedRecords`, `header`, `handOver`),
  `stubReplayWords` (`e2e/support/table-harness-bundle.ts`). Settings are seeded from the page by opening
  `tlh-trainer` v5 and putting the record under key `'settings'` in store `settings`
  (`e2e/opponent-styles.spec.ts:140-158`).
- Existing code to reuse:
  - `src/ui/config/GameConfigScreen.tsx` → `SPEED_LABELS`, the game-type radio-group markup and `config-choice` class.
  - `src/table/session.ts` → `SPEEDS`, `Speed`, `DEFAULT_SESSION_CONFIG` (no new constants).
  - `e2e/realistic-pace.spec.ts` → `countWorker`, `stepUntil`, `meterBotAction` (copy; the file is locked).
  - `e2e/rapid-pace.spec.ts` → `meterBotAction`, `toNextHand` (copy).
  - `e2e/leave-mid-hand.spec.ts` → Leave dialog locators and the stored-record fold check (copy).
  - `e2e/last-config.spec.ts` → `launch`, `openGameConfig`, `homeThenNewGame` helpers (copy).

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | A radio group like Game type: `<dt><span id="config-speed">Speed</span></dt>`, `<div role="radiogroup" aria-labelledby="config-speed" className="config-choice">` with `name="speed"` inputs `value="rapid"` "Rapid" and `value="realistic"` "Realistic", in that order. | `<select aria-labelledby="config-speed">` without an id; keep text and add a toggle button | Matches the storyboard (`dreams/limit-holdem-trainer/storyboards/Config.dc.html:51-56`) and the Game type control; two options suit radios. | yes (user-visible UI) | Approved by Q-1 (autopilot, recommended option) |
| D-2 | With D-1 radios, five locked assertions describe the old read-only row or count inputs and are amended as listed in §5; each edit replaces expected values only and keeps every check (no assertion dropped). The orchestrator runs the five §5 unlock commands before build and notes each on its owner task; the builder does not run them. | Select form (D-1 alternative) changes three: `game-config-prefill`, `last-config`, `game-type-choice` (Session-panel combobox count 1 → 2) | The story deliberately changes this row. | yes | Approved by Q-2 (autopilot, recommended option) |
| D-3 | `gameConfigDefaults(settings: Settings): CashSessionConfig` in headless `src/table/settings.ts` returns `{ ...DEFAULT_SESSION_CONFIG, speed: settings.defaultSpeed }`. App passes it as Game Config's `config`. `configPrefill` and `GameConfigScreenProps` are unchanged. | New `defaultSpeed` prop on the screen | Unit-testable for AC#6; renders without settings keep today's output. | no | n/a |
| D-4 | Screen state `const [speed, setSpeed] = useState<Speed>(config.speed)`; Start game calls `onStart({ ...configForGameType(seated, gameType, stake), speed }, preset)`. | Thread speed through `configForLineUp` | Smallest change; `configForGameType` keeps every other field. | no | n/a |

## 5. Design

### Files to create / modify
- `src/ui/config/GameConfigScreen.tsx` — Speed radio group, `speed` state, Start game passes the chosen speed.
- `src/table/settings.ts` — `gameConfigDefaults(settings)`.
- `src/ui/App.tsx` — busy placeholder until `settings` and `lastConfig` are both known; `config={gameConfigDefaults(settings)}`.
- `docs/storage/last-config.md` — lines 3-5: speed comes from the Settings default speed (TASK-2.11), never from this record.
- `docs/storage/settings.md` — `defaultSpeed` is read by Game Config each time it opens (TASK-2.11); TASK-12.5 adds its control.
- `e2e/support/realistic-harness.tsx` — line 8 comment: Game Config can now choose Realistic; the harness still seats it directly.
- `tests/table/game-config-defaults.test.ts` — new (unit: SPEC-06).
- `tests/ui/game-config-speed.acceptance.test.tsx` — new (render: SPEC-01, SPEC-02).
- `e2e/speed-choice.spec.ts` — new (browser: SPEC-01, SPEC-03, SPEC-04, SPEC-05, SPEC-06, SPEC-07, SPEC-08).
- Locked-test amendments (approved by Q-2). The orchestrator runs each unlock command below before build; the builder does not run them and edits only these lines, keeping every check:
  - `tests/ui/home.acceptance.test.tsx` (TASK-2.1) lines 83-91: the input/select list becomes
    `<input ` ×2, `<select ` ×2, `<input ` ×5 (two speed radios before the three line-up radios).
    `doit.py unlock TASK-2.1 tests/ui/home.acceptance.test.tsx --reason "TASK-2.11 Q-2: Game Config speed is now two radios"`
  - `tests/ui/game-config-game-type.acceptance.test.tsx` (TASK-2.4) line 81: seven `true`s.
    `doit.py unlock TASK-2.4 tests/ui/game-config-game-type.acceptance.test.tsx --reason "TASK-2.11 Q-2: two speed radios"`
  - `tests/ui/game-config-stake.acceptance.test.tsx` (TASK-2.3) lines 72-78: seven `true`s.
    `doit.py unlock TASK-2.3 tests/ui/game-config-stake.acceptance.test.tsx --reason "TASK-2.11 Q-2: two speed radios"`
  - `tests/ui/game-config-prefill.acceptance.test.tsx` (TASK-2.10) lines 51-52: `speedValue` returns the label of
    the checked `name="speed"` radio; its two uses (`:77`, `:106`) still expect `'Rapid'`.
    `doit.py unlock TASK-2.10 tests/ui/game-config-prefill.acceptance.test.tsx --reason "TASK-2.11 Q-2: speed is a radio group"`
  - `e2e/last-config.spec.ts` (TASK-2.10) lines 141 and 150: `fieldValue(page, 'Speed')).toHaveText('Rapid')`
    becomes the Speed group's `Rapid` radio `toBeChecked()`.
    `doit.py unlock TASK-2.10 e2e/last-config.spec.ts --reason "TASK-2.11 Q-2: speed is a radio group"`

### Components, interfaces and data
```ts
// src/table/settings.ts (imports DEFAULT_SESSION_CONFIG / CashSessionConfig from './session')
/** The config Game Config opens with: the session defaults at the Settings default speed (REQ-011, REQ-012.3). */
export function gameConfigDefaults(settings: Settings): CashSessionConfig;
```
- `GameConfigScreen`: props unchanged. New state `speed` from `config.speed`, read once on mount. The Speed
  field (last row of the Session `dl`, after Buy-in for cash) is the D-1 radio group; `onChange` sets `speed`.
  Changing game type, players, preset or seat styles leaves `speed` alone.
- `App` `case 'config'`: `if (lastConfig === undefined || settings === undefined)` return the busy placeholder;
  else `<GameConfigScreen config={gameConfigDefaults(settings)} last={lastConfig} … />`.

### Rules and algorithms
- Initial selection = `settings.defaultSpeed` (`DEFAULT_SETTINGS` → Rapid when none stored or read failed).
  The last-config record and the last session's speed are never consulted.
- Examples: no settings record → Rapid checked; `defaultSpeed: 'realistic'` stored, last session Rapid →
  Realistic checked; `defaultSpeed: 'rapid'`, last session Realistic → Rapid checked.
- Start game: session `config.speed` = the checked radio's value; every other field as today.

### Error handling and configuration
- No new errors. Settings read failure handled by App as today (A-2). No new config.

## 6. Behaviour specification

### SPEC-01: Speed offers exactly Rapid and Realistic, Rapid on first use
- Verifies: AC#1, DoD#1, DoD#7, DoD#8
- Behaviour: Given Game Config rendered with `DEFAULT_SESSION_CONFIG`, When the Speed field is listed, Then it
  has one `role="radiogroup"` labelled by `id="config-speed"` with text "Speed", holding exactly two
  `name="speed"` radios, values `rapid`, `realistic`, labels "Rapid", "Realistic", with `rapid` checked. In the
  browser on a fresh install, New game shows the "Speed" radio group with Rapid checked and Realistic not
  checked, each option is checkable by click and by keyboard (arrow keys), axe reports no serious or critical
  violations, and every request goes to `http://localhost:4173`.
- Verification: acceptance `tests/ui/game-config-speed.acceptance.test.tsx::speed offers exactly Rapid and Realistic with Rapid checked` and acceptance `e2e/speed-choice.spec.ts::a fresh install offers rapid and realistic with rapid selected`

### SPEC-02: The screen's speed comes from its config, not from the last configuration
- Verifies: AC#2, AC#3, DoD#1
- Behaviour: Given `config.speed = 'realistic'` and any `last` (e.g. TASK-2.10's AC1 record), When rendered,
  Then `realistic` is checked; given `config.speed = 'rapid'` with the same `last`, Then `rapid` is checked; and
  the other fields still follow `last`.
- Verification: acceptance `tests/ui/game-config-speed.acceptance.test.tsx::the checked speed follows the config whatever the last configuration`

### SPEC-03: Settings default speed wins over the last started session
- Verifies: AC#2, AC#3, DoD#1
- Behaviour: Given stored settings `defaultSpeed: 'realistic'`, When the user opens New game (Realistic
  checked), picks Rapid, starts (stored session `config.speed === 'rapid'`), uses Home and opens New game again,
  Then Realistic is checked, and still after a reload. Given `defaultSpeed: 'rapid'` stored, When the user picks
  Realistic and starts (stored `config.speed === 'realistic'`) and reopens New game, Then Rapid is checked.
- Verification: acceptance `e2e/speed-choice.spec.ts::game config selects the settings default speed, not the last session's speed`

### SPEC-04: Realistic chosen on Game Config reaches the table
- Verifies: AC#4, DoD#1
- Behaviour: Given a fresh install, a paused clock and pinned replay words `[0x9e3779b9, 1, 2, 3]`, When the
  user picks Realistic, starts, and plays check/call (clicking Deal next hand when shown) until 10 bot actions
  have been metered, Then for each of those first 10 bot actions the advice request goes out within 100 fake
  ms, the action has not shown after 799 fake ms (with the reply already received), and has shown by 3000 fake
  ms; the stored session's `config.speed` is `'realistic'`.
- Verification: acceptance `e2e/speed-choice.spec.ts::realistic chosen on game config makes each of the first 10 bot actions wait 0.8 to 3.0 s`

### SPEC-05: Rapid chosen on Game Config reaches the table
- Verifies: AC#5, DoD#1
- Behaviour: Given stored `defaultSpeed: 'realistic'`, a paused clock and pinned replay words, When the user
  picks Rapid, starts and plays as in SPEC-04 until 10 bot actions have been metered, Then each of the first 10
  bot actions shows within 100 fake ms of the previous change (so well within REQ-011.1's 300 ms); the stored
  session's `config.speed` is `'rapid'`.
- Verification: acceptance `e2e/speed-choice.spec.ts::rapid chosen on game config shows each of the first 10 bot actions within 300 ms`

### SPEC-06: A new session's initial speed comes from readSettings().defaultSpeed
- Verifies: AC#6, DoD#1
- Behaviour: Given `gameConfigDefaults({ ...DEFAULT_SETTINGS, defaultSpeed: s })` for each `s` in `SPEEDS`,
  Then it equals `{ ...DEFAULT_SESSION_CONFIG, speed: s }` and `DEFAULT_SESSION_CONFIG` is unchanged. In the
  browser, Given stored `defaultSpeed: 'realistic'`, When the user opens New game and starts without touching
  Speed, Then the stored session's `config.speed` is `'realistic'` and the first bot action has not shown after
  799 fake ms.
- Verification: acceptance `e2e/speed-choice.spec.ts::a session started without touching speed plays at the settings default speed` and unit `tests/table/game-config-defaults.test.ts::game config defaults use the settings default speed`

### SPEC-07: Leaving at Realistic finishes the hand with no bot delay
- Verifies: AC#7, DoD#1
- Behaviour: Given a paused clock, pinned replay words and Realistic picked on Game Config, When it is the
  user's first turn in hand 1 and the user clicks Leave table and Confirm, Then the user shows Folded, the
  Session report heading appears within 700 fake ms of the Confirm (A-6), and the stored hand 1 record has
  `forcedFold: true` and at least one action by a seat other than 5 after the user's fold.
- Verification: acceptance `e2e/speed-choice.spec.ts::leaving at realistic speed lets the bots finish the hand with no delay`

### SPEC-08: Unreadable settings give Rapid
- Verifies: AC#1, DoD#1
- Behaviour: Given a stored settings record with `defaultSpeed: 'slow'`, When the app loads and New game opens,
  Then Rapid is checked and the console shows `Settings could not be read`.
- Verification: acceptance `e2e/speed-choice.spec.ts::an invalid stored default speed selects rapid`

### SPEC-09: Earlier stories' tests pass with only the Q-2 amendments
- Verifies: DoD#1, DoD#7
- Behaviour: Given the build, When the full unit and e2e suites run in Chromium and WebKit, Then all pass and no
  locked file other than the five in §5 changed.
- Verification: integration `npm test && npm run e2e`

### SPEC-10: Lint, typecheck, tests, coverage and the headless boundary
- Verifies: DoD#2, DoD#4, DoD#5
- Behaviour: Given the build, When the checks run, Then each exits 0, coverage thresholds hold and
  `src/table/settings.ts` imports only `./session`.
- Verification: command `npm run lint && npm run typecheck && npm test`

### SPEC-11: CI green and story documentation published
- Verifies: DoD#10, DoD#11
- Behaviour: Given the pushed branch, Then the CI workflow is green and the story doc is in Backlog.md.
- Verification: manual CI run on branch `doit/TASK-2.11` and `backlog doc list --plain`

### SPEC-12: Not-applicable DoD items
- Verifies: DoD#3, DoD#6, DoD#9, DoD#12
- Behaviour: No engine, bot or advice code changes (so no playtest is due), no strategy content, and no service
  worker exists yet; the golden-spot suite still passes inside `npm test`.
- Verification: manual Judge confirms `git diff --stat main -- src/engine src/bots src/advice` is empty and no service worker is registered

## 7. Edge cases
- First use / no settings record: SPEC-01. Invalid settings record: SPEC-08. Settings read still pending:
  busy placeholder (A-1), not a separate SPEC (a few ms; existing pattern).
- Last config present with either speed history: SPEC-02, SPEC-03.
- Sit-and-go: Speed row present after Players (no stake rows); radios work the same — covered by SPEC-02's
  render with the AC1 record and the unchanged sit-and-go row check in `game-config-game-type`.
- Leaving mid-hand at Realistic: SPEC-07. Resume keeps the stored speed: existing
  `tests/table/resume.acceptance.test.ts:131`.
- Paused session + End session and start: the prompt carries the config built at Start game (`App.tsx:348-355`),
  so the chosen speed is kept; no separate SPEC.

## 8. Security considerations
- Trust boundary: the stored settings record, validated by `parseSettings` (`src/table/settings.ts:45-64`);
  invalid → defaults (SPEC-08). Radio values are fixed literals.
- No new dependencies, network requests (SPEC-01 checks origins), secrets or logs of user data.
- Randomness: unchanged; Realistic delays use the existing CSPRNG word (`src/table/session.ts:539-541`).

## 9. Non-functional
- REQ-011.1 (Rapid ≤ 300 ms) and REQ-011.2 (Realistic 0.8–3.0 s) per bot action, measured with the paused clock
  for the first 10 bot actions (SPEC-04, SPEC-05). The new e2e file stays under ~60 s per browser.
- Speed field radio labels keep the existing `config-choice` styling (44 px targets as the Game type radios).

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run build && npm run preview`, then open `http://localhost:4173` → New game (or `npm run dev`)
- New tests:
  - `tests/table/game-config-defaults.test.ts` → SPEC-06
  - `tests/ui/game-config-speed.acceptance.test.tsx` → SPEC-01, SPEC-02
  - `e2e/speed-choice.spec.ts` → SPEC-01, SPEC-03, SPEC-04, SPEC-05, SPEC-06, SPEC-07, SPEC-08
- E2E seeding: load `/` once so the app creates the database, put the settings record (all five fields) under
  `'settings'` from the page, then `page.reload()`. Paused clock (`clock.install({ time: 0 })`,
  `pauseAt(1000)`) and `stubReplayWords(WORDS)` before `goto` for SPEC-04/05/06/07.
- Judge end-to-end scenario: fresh browser → New game shows Speed with Rapid selected. Pick Realistic, Start
  game: bots visibly pause about 1–3 s each. Home → New game: Rapid is selected again. Leave table mid-hand at
  Realistic: the hand finishes at once and the Session report opens.

## 11. Open questions
- None. Q-1 (radio group, D-1) and Q-2 (the five §5 locked-test amendments, D-2) were answered 2026-11-28 (autopilot, recommended options).

## 12. Clarifications log
See `doit/TASK-2.11/qa.md`.
