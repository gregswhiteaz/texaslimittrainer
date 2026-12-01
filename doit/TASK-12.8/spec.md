# Spec: TASK-12.8 — Turn bot banter off

Status: READY (approved 2026-12-01)
Task: TASK-12.8 · Parent/epic: TASK-12 · Requirements: REQ-071 (071.5) · Dream: limit-holdem-trainer

## 1. Summary
The Settings Display section gets a native checkbox labelled `Bot banter`, checked by default. It writes the
`botBanter` field that the stored settings record already has, so a change is saved at once and kept across
launches. App passes the value to the Table on every render, and `useBanter` shows no speech bubble while it is
off. Banter words still come only from the separate per-seat banter generator. Turning banter off therefore never
changes a bot decision. Because the control is part of the shared `SettingsContent`, it also appears in the
Table's Settings overlay, and a change made there applies from the next table event.

## 2. Scope
- In scope:
  - `SettingsScreen.tsx`: a `withBotBanter` helper and the `Bot banter` checkbox as the last control of the Display
    section, after `Show opponent styles at the table`.
  - `useBanter.ts`: a fourth parameter `enabled` (default `true`). The Table passes it a `botBanter` prop.
    `TableScreen` forwards that prop, and App sets it from the saved settings.
  - Tests, three locked-test edits (D-5) and a docs paragraph.
- Not doing:
  - Any storage change. `botBanter` is already in `Settings`, `DEFAULT_SETTINGS` (`true`) and `parseSettings`
    (`src/table/settings.ts:18,26,43,64`). It is documented in `docs/storage/settings.md:35` and has been written by
    every save since TASK-12.1 (`git log -S botBanter` → `ff57ad76 doit(TASK-12.1): build`). There is no DB version
    bump, no migration and no new field.
  - Changing banter rules, lines, triggers, durations, the 10-hand cap, the resume quiet rule, `banter.ts` or the
    banter JSON files (TASK-4.2, TASK-4.8).
  - Changing bot decisions, the engine, bots, advice, stats, storage or the playtest.
  - New timers on the Table, and new CSS. The checkbox reuses `.settings-toggle` (`src/ui/styles.css:2164-2180`).
  - The other Settings controls (`Show amounts as`, Reset all data TASK-12.4).
  - A banter toggle anywhere other than Settings and its overlay.
- Scope budget: files=14, lines=620

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | While the launch read of settings is pending, the Table gets `botBanter = true` (the default) through `(settings ?? DEFAULT_SETTINGS).botBanter`. If the read fails, App already falls back to `DEFAULT_SETTINGS` (`App.tsx:130-132`), so banter is on. | yes | This is the rule used for `autoOpenReview` and `showOpponentStyles` (`App.tsx:557-558`), and TASK-12.6 A-1 and TASK-12.7 A-1 made the same choice. The read settles within milliseconds of launch, before a table can be opened. | `settings?.botBanter ?? false`, which keeps banter quiet until the read settles. |
| A-2 | Turning banter off removes a bubble that is on screen at once, at the next render. Its timer is cleared by the existing effect (`useBanter.ts:128-133`). | yes | The learner turned banter off to concentrate. No timer is added. The overlay freezes play, so no new event happens while it is open. | Let the bubble on screen run out its 1.5 s or 3 s. |
| A-3 | While banter is off, every event of the hand is still marked seen, but no bubble is shown and nothing is written to the banter log. After banter is turned back on, events that have already happened in this hand never show. The next new event can show a bubble, and the 10-hand cap counts only bubbles that were actually shown. | yes | Task: "a mid-session change applies from the next table event". REQ-071.4 limits bubbles that are shown. A bubble that was never shown should not silence a bot later. | Log would-be bubbles while off, which keeps bots quiet for up to 10 hands after banter is turned back on. |
| A-4 | AC#2 is verified with the pure seeded session that `tests/table/banter-cap.acceptance.test.ts:67-91` already uses (1,000 hands, 6-max Mixed, pinned replay codes). The run feeds a `useBanter` probe in happy-dom at each hand's deal state and final state. A hand's final state holds every event of that hand, so `tableBanter` on it sees them all. Every state of every hand is covered by the scripted unit tests (SPEC-04). The live browser game (SPEC-07) covers the rendered `.banter-bubble` elements. | yes | Rendering `TableView` ~12,000 times in happy-dom would take tens of seconds. Two probe renders per hand keep this correctness check in the normal suite, as the 1,000-hand banter-cap check already is (about 3 s). | Render at every state (slower), or put the check in the slow group. |
| A-6 | The AC#3 browser replay check (SPEC-07; about 60 hands, 240 s) is in its own file, `e2e/bot-banter-replay.spec.ts`. It is opt-in slow: `test.skip(process.env.TLH_SLOW_TESTS !== '1', 'replay check: run npm run e2e:slow')`, the same mechanism as `e2e/realistic-pace.spec.ts:17-18,294`, and the file is appended to the `e2e:slow` script in `package.json`. The fast vitest 1,000-hand on/off comparison (SPEC-06) proves AC#3 on every push. | yes | The standing rule keeps slow checks out of every push. Decided by the Spec Detective (qa.md). | Keep it in the normal e2e run. |
| A-5 | The 1,000-hand test runs in the normal suite, not the opt-in slow group. Its budget is under 10 s for the file on a developer machine. | yes | It checks correctness, not speed or scale. The precedent is the existing 1,000-hand banter-cap acceptance test, which runs in the normal suite. | Use the `TLH_SLOW_TESTS=1` group and a 100-hand fast twin. |

## 3. Current system
- **Settings record.** `Settings.botBanter: boolean` with default `true`, validated as a required boolean
  (`src/table/settings.ts:17-18,26,39-44,64`). There is no format change (see Not doing).
- **Settings UI.** `SettingsContent` renders Play (Default speed radios, the auto-open checkbox), Display (Deck
  colours radios, then `Show opponent styles at the table`) and Your data (`src/ui/settings/SettingsScreen.tsx:86-179`).
  `SettingsScreen` and the Table overlay `SettingsDialog` share it (`SettingsDialog.tsx:89-95`, with h3 headings).
  Each checkbox follows the same pattern: `<label className="settings-toggle"><input type="checkbox"
  checked={(settings ?? DEFAULT_SETTINGS).X} disabled={settings === undefined || onSettingsChange === undefined}
  onChange={…withX(settings, e.currentTarget.checked)…}/>Label</label>` (`SettingsScreen.tsx:151-162`).
- **Save path.** `App.changeSettings` sets the state and saves at once through `createSettingsSaver`. On failure it
  reverts and shows an alert (`App.tsx:469-482`, `src/ui/settings/settings-save.ts`). Nothing new is needed here.
- **Settings to Table.** App passes `autoOpenReview` and `showOpponentStyles` to `TableScreen` as
  `(settings ?? DEFAULT_SETTINGS).X` (`App.tsx:557-558`). `TableScreen` forwards them to `Table`
  (`TableScreen.tsx:8-48`).
- **Banter.** `Table` calls `useBanter(table, banterWords, options.resume !== undefined)` (`Table.tsx:828`) and passes
  the result to `TableView`, whose `BanterLayer` draws one `<p class="banter-bubble" data-banter-seat>` per entry
  (`Table.tsx:390-419,638`). `useBanter` (`src/ui/table/useBanter.ts:61-143`) tracks the hand, then computes
  `fresh` bubbles from `tableBanter(table, seated, words, handLog)`, de-duplicated by `seen` keys. It keeps shown
  bubbles of the same bot, appends the fresh ones, logs them with `logBanter`, and runs one timer per shown bubble.
- **Generator separation (AC#3).** Banter words come from `banterWords(code)`, which creates a fresh
  `Xoshiro128(fnv1a32(`${code}/banter/${seat}`))` per seat on every call (`src/table/banter.ts:213-219`). Bot
  decisions use `decideStyle(view, style, botRandom(turn.seed))` in the session (see
  `tests/table/banter-cap.acceptance.test.ts:80-81`). No state is shared, so this story changes nothing in
  either path. The tests below prove the separation holds.
- **Tests.** Vitest (`npm test` = `vitest run --coverage`). Files `*.acceptance.test.*` are acceptance tests.
  happy-dom is used per file with `// @vitest-environment happy-dom`. Playwright runs `e2e/*.spec.ts` in Chromium
  and WebKit (`npm run e2e`). The slow group is `npm run test:slow` / `e2e:slow` (`package.json:17,20`).
- Existing code to reuse:
  - `src/ui/settings/SettingsScreen.tsx:32-37` (`withOpponentStyles`) → the model for `withBotBanter`.
  - `tests/table/banter-cap.acceptance.test.ts:58-91` (`codeOf`, `mixedRun`) → copy the 1,000-hand seeded Mixed
    loop into the new test. The file is locked, so it is copied, not imported.
  - `tests/support/session-play.ts` (`checkOrCall`), `tests/support/table-scenarios.ts` (`userTableAfter`) → the
    user's moves and the scripted `CAL_80` table (as in `tests/ui/banter-cap.acceptance.test.tsx:20-29`).
  - `tests/ui/banter-cap.acceptance.test.tsx:14-80` → the happy-dom mount, act, fake-timer and `matchMedia` setup.
  - `e2e/banter.spec.ts:17-18,95-121` (`WORDS`, live-game loop), `e2e/support/table-harness-bundle.ts:102`
    (`stubReplayWords`), `e2e/support/paused-clock.ts` (`installPausedClock`, `runUntil`, `axeWithPausedClock`),
    `e2e/support/hand-records.ts` (`readStore`, `storedRecords`, `headerHand`, `handOver`),
    `e2e/support/table-locators.ts` (`checkOrCall`, `enabledActions`, `box`), and `e2e/opponent-styles.spec.ts:8-36`
    (`DEFAULTS`, `openSettings`, reload pattern).
- Locked tests from earlier tasks that this change touches (full sweep):

| File | Owner | Effect | Edit |
|---|---|---|---|
| `e2e/settings.spec.ts:77-85` control list | TASK-12.1 (extended by 12.5-12.7, 12.10) | gains `Bot banter` | D-5 (1) |
| `e2e/settings.spec.ts:89-96` Tab order | TASK-12.1 | gains `Bot banter` (a new Tab stop) | D-5 (1) |
| `tests/ui/settings-overlay.acceptance.test.tsx:163` `toHaveLength(6)` | TASK-12.3 (raised by 12.6, 12.7) | 7 inputs | D-5 (2) |
| `tests/ui/opponent-styles.acceptance.test.tsx:82-87` one checkbox in Display | TASK-12.2 | 2 checkboxes | D-5 (3) |
| `tests/ui/settings-events.acceptance.test.tsx:59,68` first Display checkbox | TASK-12.5 | still the styles toggle (Bot banter comes after it) | none |
| `e2e/settings-overlay.spec.ts:240-270` Tab loop, `checkbox>settings-dialog-close` | TASK-12.3 | last stop is still a checkbox (Bot banter) | none |
| `e2e/settings-overlay.spec.ts:437-446` 44 px list | TASK-12.3 | names its controls; does not count them | none |
| `tests/ui/auto-open-review.acceptance.test.tsx` | TASK-12.6 | scoped to Play and to its label | none |
| `tests/ui/deck-colours.acceptance.test.tsx:60-71` | TASK-12.7 | radios before the styles label; no checkbox count | none |
| `tests/ui/default-speed.acceptance.test.tsx:42` | TASK-12.5 | `name="default-speed"` count | none |
| `tests/ui/storage-warning*.ts*`, `tests/ui/settings*.acceptance.test.tsx`, `tests/ui/settings-save*.test.ts` | TASK-12.9, 12.1, 12.11 | no control counts | none |
| `tests/table/settings.test.ts`, `tests/storage/settings-store.test.ts` | TASK-12.1 | record unchanged | none |
| `tests/ui/banter.acceptance.test.tsx`, `tests/ui/banter-cap.acceptance.test.tsx` | TASK-4.2, 4.8 | call `useBanter(table, words[, resumed])`; the new 4th parameter defaults to `true` | none |
| `tests/table/banter*.ts`, `e2e/banter.spec.ts` | TASK-4.2, 4.8 | `banter.ts` unchanged; default settings keep banter on | none |
| e2e files seeding `botBanter: true` (`e2e/default-speed.spec.ts:13` and others) | various | still valid | none |

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | The control is a native checkbox labelled exactly `Bot banter`: `<label class="settings-toggle"><input type="checkbox" …/>Bot banter</label>`. It is the last control of the Display section, right after `Show opponent styles at the table`. | The Play section; a descriptive label such as `Show bot banter at the table`. | The label comes from REQ-071.5 and AC#1. REQ-071 is Area: Presentation, next to the other at-the-table display toggle. Being last keeps the overlay's last Tab stop a checkbox (`e2e/settings-overlay.spec.ts:266`). The storyboard (`dreams/limit-holdem-trainer/storyboards/Settings.dc.html`) shows no banter row. | yes | user (Q-1, auto-accepted) |
| D-2 | `withBotBanter(settings, botBanter)` returns `settings && { ...settings, botBanter }`. It is exported from `SettingsScreen.tsx`, like `withOpponentStyles`. | Inline spread. | The same tested pattern, so a change while loading produces no record. | no | n/a |
| D-3 | `useBanter(table, words = banterWords, resumed = false, enabled = true)`. When `enabled` is false, the hand tracking (`handTable`, `hand`, `seated`, `handLog`) runs as now, and the fresh keys are added to `seen`, but `shown` becomes `[]` and `log` is left unchanged. The hook returns `[]`. | Filter at the Table (`botBanter ? bubbles : []`). This keeps timers and the log running while off and re-shows a live bubble when banter is turned back on. | It gives A-2 and A-3 with about 6 changed lines and no new timer. Existing callers are unchanged. | no | n/a |
| D-4 | `Table` gets `botBanter?: boolean` (default `true`) and calls `useBanter(table, banterWords, options.resume !== undefined, botBanter)`. `TableScreen` forwards `botBanter`. App passes `botBanter={(settings ?? DEFAULT_SETTINGS).botBanter}`. | Read settings inside Table. | The same path as `showOpponentStyles` and `autoOpenReview`. Every render passes the current value, so a change made in the overlay applies at once. | no | n/a |
| D-5 | Locked tests from earlier tasks that the build must edit, and no others (§3 table). **(1)** `e2e/settings.spec.ts` (owner TASK-12.1): add `'Bot banter'` after `'Show opponent styles at the table'` in the expected control list (line 84) and in the expected Tab order (line 95). **(2)** `tests/ui/settings-overlay.acceptance.test.tsx` (owner TASK-12.3): line 163 `expect(inputs).toHaveLength(6);` becomes `expect(inputs).toHaveLength(7);`. The rule that every input is disabled (line 164) is unchanged. **(3)** `tests/ui/opponent-styles.acceptance.test.tsx` (owner TASK-12.2): line 87 `).toBe(1);` (the checkbox count in Display) becomes `).toBe(2);`. Line 81 still pins exactly one `Show opponent styles at the table` toggle. No assertion is removed. | Put the toggle in Play. That avoids (3), but it is the wrong section for a presentation setting. | Each edit keeps its test's intent (every Settings control and the Tab order; every overlay input disabled while loading; no stray checkbox in Display) and adds the new control. | yes | user (Q-1, auto-accepted) |
| D-6 | AC#3 is verified twice. (a) A fast vitest check over the 1,000-hand seeded Mixed session, played once with the banter-on hook probe running between steps and once with it off: every hand's `actions` are equal. (b) A live browser check, in the opt-in slow group (A-6): the same pinned game played to the end of hand H with banter on and with banter off, comparing the stored hand records' `actions`. | Browser only (slow); vitest only (the app's wiring is not exercised). | (a) is a fast guard that banter draws never disturb the decision stream. (b) runs the real App, Table, settings and session. | no | n/a |

## 5. Design

### Files to create / modify
- `src/ui/settings/SettingsScreen.tsx` — `withBotBanter`; the `Bot banter` checkbox at the end of Display.
- `src/ui/table/useBanter.ts` — the `enabled` parameter (D-3).
- `src/ui/table/Table.tsx` — the `botBanter` prop on `TableProps` and `Table`, passed to `useBanter`.
- `src/ui/table/TableScreen.tsx` — accept and forward `botBanter`.
- `src/ui/App.tsx` — `botBanter={(settings ?? DEFAULT_SETTINGS).botBanter}` on `TableScreen`.
- `tests/ui/bot-banter.acceptance.test.tsx` — new: SPEC-01, SPEC-02, SPEC-05, SPEC-06.
- `tests/ui/bot-banter.test.tsx` — new: SPEC-03, SPEC-04 (unit).
- `e2e/bot-banter.spec.ts` — new: SPEC-08, SPEC-09.
- `e2e/bot-banter-replay.spec.ts` — new, opt-in slow (A-6): SPEC-07.
- `package.json` — append `e2e/bot-banter-replay.spec.ts` to the `e2e:slow` script.
- `e2e/settings.spec.ts` — D-5 (1).
- `tests/ui/settings-overlay.acceptance.test.tsx` — D-5 (2).
- `tests/ui/opponent-styles.acceptance.test.tsx` — D-5 (3).
- `docs/ui/navigation.md` — a "Display: Bot banter (TASK-12.8)" paragraph after the opponent-styles paragraph.

### Components, interfaces and data
```ts
// SettingsScreen.tsx
/** The record after the Bot banter toggle changes; undefined (no change) while settings are still loading. */
export function withBotBanter(settings: Settings | undefined, botBanter: boolean): Settings | undefined;

// useBanter.ts
/** enabled: false shows no bubble and logs none; events seen while off never show later (TASK-12.8 A-2, A-3). */
export function useBanter(
  table: TableState,
  words: (code: ReplayCode) => BanterWords = banterWords,
  resumed = false,
  enabled = true,
): readonly SeatBubble[];

// Table.tsx — TableProps gains:
/** REQ-071.5: bot speech bubbles (default on). */
readonly botBanter?: boolean;
```
- Checkbox markup, inside the Display `<section>` after the styles `<label>`:
  `checked={(settings ?? DEFAULT_SETTINGS).botBanter}`,
  `disabled={settings === undefined || onSettingsChange === undefined}`, and
  `onChange={(e) => { const next = withBotBanter(settings, e.currentTarget.checked); if (next !== undefined) onSettingsChange?.(next); }}`.
  React SSR renders it as `<label class="settings-toggle"><input type="checkbox" checked=""/>Bot banter</label>`
  (on), `<input type="checkbox"/>` (off), and `<input type="checkbox" disabled="" checked=""/>` (loading). This
  attribute order is the one the passing test at `tests/ui/opponent-styles.acceptance.test.tsx:80,93,100` already
  asserts for the same pattern.

### Rules and algorithms
- `useBanter` with `enabled === false` (D-3). Changes to the code at `useBanter.ts:88-113`:
  - `kept = enabled ? next.shown.filter(sameBot) : []`.
  - The fresh loop that appends to `shown` runs only when `enabled`.
  - `seen` always adds the fresh keys.
  - `log` is `enabled ? logBanter(next.log, table, freshBubbles) : next.log`.
  - The hook returns `next.shown`, which is `[]` while off.
  - The `setState` condition is unchanged. While off, after the first render that marks the keys, `fresh` is empty
    and `kept.length === next.shown.length === 0`, so there is no render loop.
  - The timer effect clears the timer of any bubble that left `shown` (`useBanter.ts:128-133`). No timer starts
    while off.
- Worked example (with `ALWAYS_SPEAK`, the scripted CAL_80 hand as hand 40, then hand 41):
  - Off at hand 40, final state: no bubble; Cal's `won` key is seen; nothing is logged.
  - Turned on, same table: still no bubble (the key is seen).
  - Hand 41 (`calAt(41)`): Cal's bubble shows, because nothing was logged at hand 40 and the cap does not quieten him.
  - With banter on throughout, the same sequence shows Cal at hand 40 and quietens him at hand 41 (TASK-4.8).
- Mid-session change: App passes the current value on every render, so a change in the overlay takes effect at the
  next Table render (A-2). Bubbles for events after the change follow the new value.

### Error handling and configuration
- A save failure is handled by the existing TASK-12.11 path: the checkbox reverts to the stored value and the alert
  shows. The Table then gets the reverted value.
- There are no new errors, messages or configuration. Default: `DEFAULT_SETTINGS.botBanter === true`.

## 6. Behaviour specification

### SPEC-01: The Bot banter toggle's markup and default
- Verifies: AC#1, DoD#1
- Behaviour: Given `SettingsScreen` rendered with SSR. When settings are `DEFAULT_SETTINGS` (a fresh install), Then
  the markup holds `<label class="settings-toggle"><input type="checkbox" checked=""/>Bot banter</label>` exactly
  once, and `Bot banter` occurs exactly once. It sits between `<h2 id="settings-display">Display</h2>` and
  `<h2 id="settings-data">`, after `Show opponent styles at the table</label>`. Given
  `{ ...DEFAULT_SETTINGS, botBanter: false }`, Then `<input type="checkbox"/>Bot banter</label>` occurs once.
  Given `settings={undefined}` with `onSettingsChange={noop}`, Then
  `<input type="checkbox" disabled="" checked=""/>Bot banter</label>` occurs once. Given `SettingsDialog` with
  `DEFAULT_SETTINGS`, Then the checked toggle occurs once, between `<h3 id="settings-display">` and
  `<h3 id="settings-data">`. Also `DEFAULT_SETTINGS.botBanter === true`.
- Verification: acceptance `tests/ui/bot-banter.acceptance.test.tsx::Display offers Bot banter, on by default, on the screen and in the overlay`

### SPEC-02: Toggling sends the merged record, never while loading
- Verifies: AC#4, DoD#1
- Behaviour: Given `SettingsScreen` mounted in happy-dom with a spy `onSettingsChange` and settings
  `S = { defaultSpeed: 'realistic', autoOpenReview: false, showOpponentStyles: false, fourColourDeck: true, botBanter: true }`.
  When the `Bot banter` checkbox (found by its label text) is clicked, Then the spy is called once with
  `{ ...S, botBanter: false }`. Re-rendered with that record and clicked again, Then it is called with
  `{ ...S, botBanter: true }`. Given `settings={undefined}`, When the checkbox is clicked and a synthetic click is
  dispatched, Then the spy is never called. Also `withBotBanter(undefined, false)` and
  `withBotBanter(undefined, true)` are `undefined`, and `withBotBanter(S, false)` equals `{ ...S, botBanter: false }`.
- Verification: acceptance `tests/ui/bot-banter.acceptance.test.tsx::toggling Bot banter sends the whole record with only botBanter changed and nothing while loading`

### SPEC-03: Banter off shows nothing at any state, even when every bot would speak
- Verifies: AC#2, DoD#1
- Behaviour: Given a probe component calling `useBanter(table, ALWAYS_SPEAK, false, false)` inside `StrictMode` with
  fake timers. When it is rendered at every state of the scripted CAL_80 hand
  (`userTableAfter({}, …)` built prefix by prefix, ending with CAL_80) and of `FLOP_BET` followed by the user's raise
  (the `raised` trigger from `tests/ui/banter.acceptance.test.tsx`), Then every returned array is empty,
  `vi.getTimerCount()` is 0 throughout, and a `TableView` given the probe's bubbles renders no `.banter-bubble`.
  The same states with `enabled = true` show at least one bubble (control).
- Verification: unit `tests/ui/bot-banter.test.tsx::with banter off no state of a hand shows a bubble or starts a timer`

### SPEC-04: Off hides a live bubble at once; back on applies from the next event
- Verifies: AC#2, DoD#1
- Behaviour: Given the probe with `ALWAYS_SPEAK` showing `calAt(40)` with `enabled = true`, so Cal's bubble shows
  and 1 timer runs. When it is re-rendered with the same table and `enabled = false`, Then no `.banter-bubble` is
  in the DOM and `vi.getTimerCount()` is 0 (A-2). Given a fresh probe with `enabled = false` at `calAt(40)`, When it
  is re-rendered with `enabled = true` at the same `calAt(40)`, Then there is still no bubble (A-3). When it then
  shows `calAt(41)`, Then Cal's bubble shows (nothing was logged while off). Control: a probe on throughout shows
  Cal at 40 and nothing at 41 (the TASK-4.8 cap).
- Verification: unit `tests/ui/bot-banter.test.tsx::turning banter off hides a shown bubble and turning it on shows only later events`

### SPEC-05: A 1,000-hand seeded 6-max Mixed session with banter off shows zero bubbles
- Verifies: AC#2, DoD#1
- Behaviour: Given the 1,000-hand seeded 6-max Mixed session (`configForLineUp(DEFAULT_SESSION_CONFIG, 6, 'Mixed')`,
  replay code `replayCodeFromWords([0xb0ff, 4, 2, i])` for hand index `i`, rebuy when `nextStep` says `rebuy`, bots
  by `decideStyle(turn.view, turn.style, botRandom(turn.seed))`, user by `checkOrCall`). Each hand's deal state
  and final state are rendered in a happy-dom probe using `useBanter(table, banterWords, false, enabled)`. When
  `enabled = false`, Then the hook returns an empty array at all 2,000 renders (zero bubbles). When `enabled = true`
  (control, the same run), Then at least 50 distinct bubble keys are returned over the session.
- Verification: acceptance `tests/ui/bot-banter.acceptance.test.tsx::with Bot banter off a 1,000-hand seeded 6-max Mixed session shows zero speech bubbles`

### SPEC-06: Banter on or off never changes a bot action (fast check)
- Verifies: AC#3, DoD#1
- Behaviour: Given the two SPEC-05 runs, each of which plays its own session (the session is recomputed, with the
  probe rendering between steps). When each hand's `actions` (`ActionRecord[]` of the final state) are compared,
  Then the 1,000 lists of the banter-on run equal those of the banter-off run (`toEqual`). The banter-on run
  showed at least one bubble (SPEC-05 control).
- Verification: acceptance `tests/ui/bot-banter.acceptance.test.tsx::the same seed with Bot banter on and off gives identical bot actions in every hand`

### SPEC-07: Live game: off shows no bubble and every action matches the game with banter on
- Verifies: AC#2, AC#3, DoD#7, DoD#8
- Behaviour: Given viewport 1280×720, `stubReplayWords(WORDS)` with `WORDS = [0x9e3779b9, 1, 2, 3]` (as in
  `e2e/banter.spec.ts:18`) and a paused clock. **Run A** (fresh context, banter on by default): New game → Start
  game; check or call at each user turn and click `Deal next hand` when shown, until a `.banter-bubble` appears in
  hand H (H ≤ 30). Then play on to H's result, and read the stored hand records for hands 1..H. **Run B** (a new
  browser context, so a fresh IndexedDB): Home → Settings, uncheck `Bot banter` with Space, poll the stored settings
  until they equal `{ ...DEFAULTS, botBanter: false }`, ← Home → New game → Start game. Play the same way to hand H's
  result, asserting `.banter-bubble` count is 0 at every step. Then the stored records' `actions` for hands
  1..H, sorted by `handNumber`, equal run A's. Every request in both runs goes to `http://localhost:4173`.
  Timeout 240 s. Skipped unless `TLH_SLOW_TESTS=1` (A-6). Run it with `npm run e2e:slow`.
- Verification: acceptance `e2e/bot-banter-replay.spec.ts::with Bot banter off a live game shows no bubble and every action matches the same game with banter on`

### SPEC-08: Fresh install shows the toggle on, keyboard-operable, 44 px, axe clean, fits 1280×720
- Verifies: AC#1, DoD#7, DoD#8, DoD#12
- Behaviour: Given a fresh install at 1280×720. When Home → Settings, Then
  `getByRole('region', { name: 'Display', exact: true }).getByRole('checkbox', { name: 'Bot banter', exact: true })`
  is checked and enabled. The stored settings equal `[DEFAULTS]` (`botBanter: true`). Axe reports no serious or
  critical violations. With the default font and with the wide-font stand-in
  (`* { font-family: Verdana, "DejaVu Sans", sans-serif !important; }`), the checkbox's box is at least 44×44 and lies
  inside the Display region, and the page has no horizontal overflow. In a started game the header Settings control
  opens the overlay. In both fonts the overlay's `Bot banter` checkbox (scrolled into view) is checked, at least 44×44,
  inside the dialog's horizontal bounds, and the dialog fits 1280×720. Every request goes to `http://localhost:4173`.
  This story adds no screen or dialog, so DoD#12 adds nothing beyond the existing offline behaviour.
- Verification: acceptance `e2e/bot-banter.spec.ts::a fresh install shows Bot banter on in Display on the screen and in the overlay`

### SPEC-09: Off is saved at once and kept after relaunch
- Verifies: AC#4, DoD#7
- Behaviour: Given a fresh install on Settings. When `Bot banter` is focused and Space is pressed, Then it is
  unchecked, and the stored settings poll to `[{ ...DEFAULTS, botBanter: false }]`. When the page is reloaded and
  Settings is opened again, Then `Bot banter` is enabled and unchecked. When a game is started and the overlay is
  opened, Then its `Bot banter` is unchecked. Checking it there polls the stored settings to `[DEFAULTS]`.
- Verification: acceptance `e2e/bot-banter.spec.ts::turning Bot banter off is saved at once and kept after a relaunch`

### SPEC-10: Existing Settings, overlay and banter tests still pass
- Verifies: AC#1, DoD#1, DoD#2
- Behaviour: Given the D-5 edits only. When the listed suites run, Then they pass in Chromium and WebKit and in vitest.
- Verification: command `npx playwright test e2e/settings.spec.ts e2e/settings-overlay.spec.ts e2e/opponent-styles.spec.ts e2e/auto-open-review.spec.ts e2e/deck-colours.spec.ts e2e/default-speed.spec.ts e2e/storage-warning.spec.ts e2e/banter.spec.ts && npx vitest run tests/ui/settings-events.acceptance.test.tsx tests/ui/opponent-styles.acceptance.test.tsx tests/ui/default-speed.acceptance.test.tsx tests/ui/settings-overlay.acceptance.test.tsx tests/ui/settings.acceptance.test.tsx tests/ui/auto-open-review.acceptance.test.tsx tests/ui/deck-colours.acceptance.test.tsx tests/ui/banter.acceptance.test.tsx tests/ui/banter-cap.acceptance.test.tsx tests/table/banter.acceptance.test.ts tests/table/banter-cap.acceptance.test.ts tests/table/settings.test.ts`

### SPEC-11: Project checks
- Verifies: DoD#2, DoD#3, DoD#4, DoD#5, DoD#6, DoD#10
- Behaviour: Given the change. When the checks run, Then lint, typecheck and the full suite pass (golden spots 100%,
  coverage thresholds hold). No file under engine, bots, advice, stats, playtest, storage or `src/table` changes, so
  DoD#5 and DoD#6 (no engine, bot or advice change, so the 10,000-hand playtest is unaffected) hold by
  construction. CI is green on the branch.
- Verification: command `npm run lint && npm run typecheck && npm test && git diff --quiet main -- src/engine src/bots src/advice src/stats src/playtest src/storage src/table tests/ui/settings-events.acceptance.test.tsx e2e/settings-overlay.spec.ts tests/ui/banter.acceptance.test.tsx tests/ui/banter-cap.acceptance.test.tsx`

### SPEC-12: Not strategy content
- Verifies: DoD#9
- Behaviour: The story adds one label, `Bot banter`, and no chart, range, golden spot or banter line, so DoD#9 does not
  apply. SPEC-01 pins the only new text.
- Verification: acceptance `tests/ui/bot-banter.acceptance.test.tsx::Display offers Bot banter, on by default, on the screen and in the overlay`

### SPEC-13: Story documentation
- Verifies: DoD#11
- Behaviour: `docs/ui/navigation.md` gains a "Display: Bot banter (TASK-12.8)" paragraph covering the label,
  placement, default on, saved at once as `botBanter`, disabled until settings are read, off removes any shown bubble
  and shows none, back on applies from the next table event, and bot decisions are unaffected. The story doc is
  published to Backlog.
- Verification: manual `grep -n "Bot banter" docs/ui/navigation.md` finds the paragraph; `backlog doc list --plain` shows the TASK-12.8 doc.

## 7. Edge cases
- Settings still loading: the checkbox is disabled, and clicks send nothing (SPEC-01, SPEC-02). The Table defaults
  to on (A-1).
- Save failure: the existing TASK-12.11 revert and alert apply. The Table follows the reverted value. Nothing new.
- Turned off with a bubble on screen: it is removed at once, with no timer left (SPEC-04, A-2).
- Turned back on mid-hand: past events never show, and the next event can show a bubble (SPEC-04, A-3).
- Turned on after a bot "would have spoken" while off: the bot is not quietened by the cap (SPEC-04, A-3).
- Resume with banter off: the resume quiet rule still runs, and nothing shows (D-3 keeps hand tracking).
- Bot replaced or seat emptied while off: hand tracking is unchanged and `shown` is empty, so nothing new happens.
- Rapid or Realistic speed: no difference while off, because no bubble or timer exists.
- Concurrent saves: the existing `createSettingsSaver` latest-wins behaviour applies. Nothing new.

## 8. Security considerations
There is no new trust boundary. The only input is a checkbox boolean, stored in the existing field and validated by
`parseSettings`. There are no secrets, injection risks, sensitive logs or new dependencies. Randomness: the banter
generator stays separate from the bot decision stream (SPEC-06, SPEC-07). Fairness of bot play is unaffected.

## 9. Non-functional
- Accessibility: a native checkbox with a visible label, at least 44 × 44 px, keyboard-operable with Space, and axe
  clean (SPEC-08).
- Layout: it fits 1280×720 with the wide-font stand-in on the screen and in the overlay (SPEC-08). The overlay
  already scrolls.
- Performance: no new timers. While off, the hook does less work (no timers, no log writes). The 1,000-hand vitest
  file runs in the normal suite with a budget under 10 s (A-5). It is a correctness check, so nothing goes in the
  slow group.
- Network: no new requests (SPEC-07, SPEC-08).

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run dev`, then Home → Settings → uncheck `Bot banter` → ← Home → New game → Start game.
- New tests:
  - `tests/ui/bot-banter.acceptance.test.tsx` → SPEC-01, SPEC-02, SPEC-05, SPEC-06, SPEC-12
  - `tests/ui/bot-banter.test.tsx` → SPEC-03, SPEC-04
  - `e2e/bot-banter.spec.ts` → SPEC-08, SPEC-09
  - `e2e/bot-banter-replay.spec.ts` → SPEC-07 (opt-in slow: `npm run e2e:slow`)
- Judge end-to-end scenario: on a fresh profile, open Settings from Home. Display ends with `Bot banter`, checked.
  Start a game at Rapid and play until a speech bubble appears. Open the header gear, uncheck `Bot banter` (any bubble
  on screen disappears) and close. Play 15 or more hands: no bubble appears. Reload and open Settings: `Bot banter`
  is still unchecked. Check it in the overlay during a game: bubbles return on later table events. Repeat in WebKit.

## 11. Open questions
- None. Q-1 (D-1 placement and the three D-5 locked-test edits) was auto-accepted as recommended. A-6 (slow group for the replay check) was decided by the Spec Detective (qa.md).

## 12. Clarifications log
See `doit/TASK-12.8/qa.md`.
