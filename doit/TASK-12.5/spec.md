# Spec: TASK-12.5 — Choose the default speed for new sessions in Settings

Status: READY (approved 2026-11-30)
Task: TASK-12.5 · Parent/epic: TASK-12 · Requirements: REQ-050.1, REQ-050.5, REQ-012.3 · Dream: limit-holdem-trainer

## 1. Summary
The Settings screen's Play section gains a "Default speed" choice with two native radios, Rapid and Realistic
(Rapid on a fresh install). A change is saved at once through the existing `writeSettings` and read back at
launch. Game Config already opens at `settings.defaultSpeed` (TASK-2.11), so this story only adds the control and
its tests. A running or paused session keeps its own speed. This story also adds the first component test that
fires real change events on the Settings controls (the TASK-12.2 follow-up, AC#7).

## 2. Scope
- In scope:
  - `SettingsScreen`: a `<fieldset>` "Default speed" with the radios Rapid and Realistic, directly after the Play
    h2 (D-1, D-2). There is an exported pure helper `withDefaultSpeed(settings, speed)`. The radios are disabled
    while the settings load, like the checkbox.
  - CSS for the choice: each radio input is at least 44x44 (D-2).
  - An event-capable component test of both Settings controls (AC#7). It needs a DOM test environment, which
    means a new dev dependency (D-3).
  - A unit test of the `defaultSpeed` round trip through `writeSettings`/`readSettings` (AC#6).
  - A new e2e `e2e/default-speed.spec.ts` for AC#1-5, keyboard use, axe, origins and a 1280x720 layout check with
    the wide-font stand-in.
  - Locked-test edits: `e2e/settings.spec.ts` and `tests/ui/opponent-styles.acceptance.test.tsx` (D-4).
  - Docs: `docs/storage/settings.md`, `docs/ui/navigation.md`.
- Not doing:
  - The in-table Settings overlay (TASK-12.3, To Do, not a dependency). AC#4 is verified through the path that
    exists today: Table Home → Settings → Resume (D-5). The overlay story re-checks it.
  - Any change to `App.tsx`, `GameConfigScreen.tsx`, `gameConfigDefaults`, `writeSettings`, `parseSettings` or the
    stored record format (codebase points C-1 to C-4).
  - The table header's Speed control (TASK-3.15) and the speed of a running session.
  - Other Settings controls (12.4, 12.6-12.9). The storyboard's auto-open Hand Review checkbox in the Play section
    belongs to TASK-12.6.
  - Switching the whole Vitest suite to a DOM environment. Only the new component test file uses it (A-6).
- Scope budget: files=13, lines=750 (about 100 of these are `package-lock.json` lines for the new dev dependency)

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | While the settings are loading (`settings === undefined`) or `onSettingsChange` is missing, both radios are `disabled`. They show `DEFAULT_SETTINGS.defaultSpeed` (Rapid) as checked. `withDefaultSpeed(undefined, …)` returns `undefined`, so no handler call is possible. | yes | Same guard as the checkbox (`src/ui/settings/SettingsScreen.tsx:19-25,55-60`, TASK-12.2 A-1). It stops a record built from defaults from overwriting the stored one. | Hide the radios until loaded. |
| A-2 | The radio group name is `default-speed`. The values are `rapid` and `realistic`. | yes | Game Config uses `speed` and the table header uses `table-speed` (`src/ui/config/GameConfigScreen.tsx:141`, `src/ui/table/Table.tsx:436`). A distinct name keeps the groups apart. | `speed`. |
| A-3 | In e2e, "the app is closed and relaunched" means closing the page and opening a new page in the same browser context (same IndexedDB). | yes | Closer to a relaunch than `page.reload()`. Both keep the origin's storage. | `page.reload()`. |
| A-4 | AC#6's "validated write API next to readSettings()" is the existing `writeSettings` (`src/storage/hand-store.ts:521`, `SettingsWriter` `src/table/settings.ts:34-37`, validated by `parseSettings`). No new write API is added. A new unit test pins the `defaultSpeed` round trip and the rejection. | yes | TASK-12.2 added the API after this AC was written (TASK-12.1 follow-up). | A field-specific `writeDefaultSpeed`. |
| A-5 | A failed save of the speed uses the existing TASK-12.11 path: revert, then the message. The speed gets no extra test of its own, because the saver is field-agnostic (`src/ui/settings/settings-save.ts`) and is covered by `e2e/settings-save-failed.spec.ts`. | yes | No speed-specific logic exists. | A speed-specific failed-save e2e. |
| A-6 | Only the new event test file runs in the DOM environment, through the per-file docblock `// @vitest-environment happy-dom`. `vite.config.ts` keeps `environment: 'node'`. | yes | All 1400+ existing tests stay unchanged and fast. | A global environment switch. |
| A-7 | The e2e layout check reads: at 1280x720 with default fonts and with the wide-font stand-in (`* { font-family: Verdana, "DejaVu Sans", sans-serif !important; }`, copied from `e2e/hint-labels.spec.ts:13-16`), both radio labels sit on one row inside the Play section, with no horizontal overflow of the section. | yes | Standing rule. The pattern is copied from hint-labels. | Default fonts only. |

## 3. Current system
- Settings model (`src/table/settings.ts`): `DefaultSpeed = 'rapid' | 'realistic'` (`:6`), `Settings.defaultSpeed`
  (`:9-10`), `DEFAULT_SETTINGS.defaultSpeed: 'rapid'` (`:21-27`), `SettingsReader` / `SettingsWriter` (`:29-37`),
  `parseSettings` rejects a bad `defaultSpeed` with `RangeError('Invalid settings: defaultSpeed')` (`:46-53`), and
  `gameConfigDefaults(settings)` returns `{ ...DEFAULT_SESSION_CONFIG, speed: settings.defaultSpeed }` (`:69-71`).
- Store (`src/storage/hand-store.ts:517-525`): `readSettings()` and `writeSettings(settings)` (a validated
  whole-record put with strict durability). Record format and DB version 5 are unchanged by this story.
- App (`src/ui/App.tsx`): `settings` state, `undefined` until the launch read (`:100`, read effect `:116-135`).
  `changeSettings(next)` sets state and then saves through `createSettingsSaver` (`:438-450`). The `config` case
  mounts `GameConfigScreen` only after both launch reads settle, with `config={gameConfigDefaults(settings)}`
  (`:482-489`). The `settings` case passes `settings`, `onSettingsChange={changeSettings}` and `saveFailed`
  (`:553-560`).
- Game Config (`src/ui/config/GameConfigScreen.tsx:113-114`): `useState<Speed>(config.speed)`. It reads the
  initial state once per mount, and each New game mounts it again, so the next Game Config after a Settings
  change shows the new default. `LastConfig` has no speed field (`src/table/last-config.ts:16-25`), so REQ-012.3
  already holds.
- A session's speed lives in its own config (`table.config.speed`). The table header radiogroup "Speed"
  (`src/ui/table/Table.tsx:429-445`) shows it, and a resumed session uses its stored record's config (TASK-3.15
  A-5). Nothing at the table reads `settings.defaultSpeed`.
- Settings screen (`src/ui/settings/SettingsScreen.tsx`): the Play section holds only its h2 (`:48-50`). The
  Display section has the checkbox and its guard helper `withOpponentStyles` (`:19-25,51-66`). Styles are
  `.settings-section` and `.settings-toggle` (44x44 input) in `src/ui/styles.css:2011-2045`.
- Storyboard (`dreams/limit-holdem-trainer/storyboards/Settings.dc.html:27-33`): `<fieldset>` with
  `<legend>Default speed</legend>` and two radio labels, Rapid (checked) and Realistic, as the first item of Play.
- Labels: `SPEED_LABELS` (`src/ui/speed-labels.ts`) gives `{ rapid: 'Rapid', realistic: 'Realistic' }`. `SPEEDS`
  (`src/table/session.ts:99`) is `['rapid', 'realistic']`.
- Tests: `npm test` runs `vitest run --coverage` with `environment: 'node'` (`vite.config.ts:12`). UI tests use
  `renderToString`. No DOM environment package is installed (no `jsdom`, `happy-dom` or `@testing-library/*` in
  `package.json` or `node_modules`). Vitest 5.1.0 lists `happy-dom` (dev `^21.0.3`) and `jsdom` as optional
  peers (`node_modules/vitest/package.json:127-128,208-209`). React 19.3.1 exports `act` from `react` only in the
  development build (`node_modules/react/cjs/react.development.js`), which Vitest loads (NODE_ENV=test).
  `createRoot` is in `react-dom/client`. `npm run e2e` is Playwright in Chromium and WebKit against
  `vite build && vite preview` at `http://localhost:4173`.
- Tests that pin what this story changes (grep of `tests/` and `e2e/` for `SettingsScreen`, `settings-play`,
  `<input`, `defaultSpeed`, `getByRole('radio'`, `readSettings`, `gameConfigDefaults`):
  - `e2e/settings.spec.ts:72-81` [locked: TASK-12.1, TASK-12.2, TASK-12.10]. It lists every focusable control in
    `main` and expects `['← Home', 'Show opponent styles at the table']`. The Tab walk must equal that list, and
    every control must be at least 44x44 (`:83-90`). **Must change** (D-4).
  - `tests/ui/opponent-styles.acceptance.test.tsx:82` [locked: TASK-12.2] has
    `expect(occurrences(on, '<input')).toBe(1)`. With two radios added this becomes 3. **Must change** (D-4).
  - `tests/ui/settings.acceptance.test.tsx:30-37` [locked: TASK-12.1] needs
    `<section class="settings-section" aria-labelledby="settings-play"><h2 id="settings-play">Play</h2>` to stay
    contiguous. Unchanged, because the fieldset comes after the h2.
  - `tests/ui/settings-save-failed.acceptance.test.tsx:27-30` [locked: TASK-12.11] needs the alert before the Play
    section. Unchanged.
  - `e2e/opponent-styles.spec.ts`, `e2e/settings-save-failed.spec.ts`, `e2e/settings-save-held.spec.ts` [locked]
    use the checkbox by role and name, and compare stored records with `defaultSpeed: 'rapid'`. Unchanged: they
    never touch the radios.
  - `e2e/back-focus.spec.ts` [locked: TASK-12.10] needs one Tab from the h1 to reach `← Home`. Unchanged.
  - `e2e/speed-choice.spec.ts`, `tests/ui/game-config-speed.acceptance.test.tsx`,
    `tests/table/game-config-defaults.test.ts` [locked: TASK-2.11] cover the Game Config Speed group and
    `gameConfigDefaults`. Unchanged. `e2e/table-speed.spec.ts` and other `radiogroup { name: 'Speed' }` locators
    run only on Game Config or the Table, never on Settings. The new group is a `fieldset` (role `group`, not
    `radiogroup`), so it cannot match them.
  - `e2e/play-money.spec.ts`, `tests/ui/screen-list.acceptance.test.ts` [locked: TASK-12.1]: no new screen or
    dialog. Unchanged.
  - `tests/storage/settings-write.test.ts`, `tests/storage/settings-store.test.ts`, `tests/table/settings.test.ts`
    (not locked): unchanged.
- Existing code to reuse:
  - `withOpponentStyles` (`src/ui/settings/SettingsScreen.tsx:19-25`) → the shape of `withDefaultSpeed`.
  - `SPEEDS` (`src/table/session.ts:99`), `SPEED_LABELS` (`src/ui/speed-labels.ts`) → radio values and labels.
  - `.settings-toggle input` sizing (`src/ui/styles.css:2039-2045`) → 44x44 radio inputs.
  - `rawSettings` pattern (`tests/storage/settings-write.test.ts:9-26`) → the unit test (copy, not exported).
  - e2e: `readStore` and `storedSessions` (`e2e/support/hand-records.ts:8,164`), `expectNoSeriousAxeViolations`
    (`e2e/support/axe.ts`), `buttonTabKey` (`e2e/support/keyboard.ts`), and the `openSettings`, `settingsToHome`
    and `startDefaultGame` helpers from `e2e/opponent-styles.spec.ts:26-46` (copy).

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | Control and text: `<fieldset className="settings-choice"><legend>Default speed</legend>` with one `<label><input type="radio" name="default-speed" value={v} …/>{SPEED_LABELS[v]}</label>` for each `v` in `SPEEDS` (Rapid, then Realistic). It is placed directly after `<h2 id="settings-play">Play</h2>`. No helper text. | `role="radiogroup"` div as on Game Config; a `<select>` | Matches the storyboard (`Settings.dc.html:27-33`) and REQ-050.1 wording. A fieldset gives the accessible group name "Default speed". | yes (user-visible text/UX) | user (Q-2, autopilot recommended, 2026-11-30) |
| D-2 | Look: the two options sit side by side in one row (gap 24px). Each radio input element is itself 44x44 (`width/height: 44px`, `accent-color: #d7262e`), like the Display checkbox. There is no pill border. | Game Config pills (border on the label, small radio); that would need the locked 44x44 check to measure labels instead of inputs | Keeps the locked "every control ≥ 44x44" assertion as strict as it is now (TASK-12.2 D-4 precedent). It looks the same as the Settings checkbox. | yes (user-visible layout) | user (Q-2, autopilot recommended, 2026-11-30) |
| D-3 | AC#7's event-capable renderer: add `happy-dom` `21.0.4` as an exact-pinned devDependency (`npm install --save-dev --save-exact happy-dom@21.0.4`). The one test file opts in with `// @vitest-environment happy-dom` and renders through `createRoot` (`react-dom/client`) inside `act` (`react`), with `globalThis.IS_REACT_ACT_ENVIRONMENT = true`. | `jsdom@31.0.1` (heavier, many more transitive packages); no dependency: split out a hook-free `SettingsControls` and call its `onChange` props directly (the `tests/ui/action-bar-limits.acceptance.test.tsx:138-142` pattern), which does not fire real events and so does not meet "event-capable" | Smallest DOM that Vitest 5 supports out of the box (its own dev pin is `^21.0.3`). Dev-only, so nothing is shipped to the browser and DoD#8 is unaffected. | yes (new dependency) | user (Q-1, autopilot recommended, 2026-11-30; flagged for review as a new dependency) |
| D-4 | Locked-test edits (§5 "Locked-test edits"). In `e2e/settings.spec.ts` the control list becomes `['← Home', 'Rapid', 'Realistic', 'Show opponent styles at the table']`. The Tab walk is pinned to the literal `['← Home', 'Rapid', 'Show opponent styles at the table']`, because a native radio group is one Tab stop: the checked radio, Rapid on a fresh install. The size, tag and Enter/Space checks are unchanged. In `tests/ui/opponent-styles.acceptance.test.tsx:82` `'<input'` becomes `'<input type="checkbox"'`. | New tests instead of edits (the old assertions would then fail) | Direct consequence of AC#1. Every assertion stays as strict as before. | yes (locked edit) | user (Q-4, autopilot recommended, 2026-11-30; unlocks run by the orchestrator) |
| D-5 | AC#4 ("Settings overlay") is verified through the path that exists now: start at Rapid → table header `Home` (pauses) → Settings → Realistic → `← Home` → Resume session. The resumed table's header Speed is Rapid, and the stored session's `config.speed` is `'rapid'`. Then table `Home` → New game pre-selects Realistic. | Block TASK-12.5 until TASK-12.3 builds the overlay; build a minimal overlay here (out of scope) | The overlay does not exist (TASK-12.3 To Do, not a dependency of 12.5). The behaviour AC#4 protects (a running session keeps its speed, and the next Game Config uses the default) is the same on both paths, because App holds one `settings` state and the session's speed lives in its own config. | yes (AC wording vs system) | user (Q-3, autopilot recommended, 2026-11-30; overlay AC added to TASK-12.3) |

## 5. Design

### Files to create / modify
- `src/ui/settings/SettingsScreen.tsx` — `withDefaultSpeed` helper and the Default speed fieldset (D-1, A-1).
- `src/ui/styles.css` — `.settings-choice` rules (D-2).
- `package.json` — devDependency `"happy-dom": "21.0.4"` (D-3).
- `package-lock.json` — lockfile update from `npm install` (D-3).
- `tests/ui/default-speed.acceptance.test.tsx` — new (SPEC-01, SPEC-07).
- `tests/ui/settings-events.acceptance.test.tsx` — new, happy-dom (SPEC-08).
- `tests/storage/settings-default-speed.test.ts` — new (SPEC-06).
- `e2e/default-speed.spec.ts` — new (SPEC-02 to SPEC-05, SPEC-09, SPEC-10).
- `e2e/settings.spec.ts` — locked edit (D-4, SPEC-11).
- `tests/ui/opponent-styles.acceptance.test.tsx` — locked edit, one line (D-4).
- `docs/storage/settings.md` — the "App reader" paragraph names the Default speed control; Tests list.
- `docs/ui/navigation.md` — Settings paragraph: Default speed and when it applies.

### Components, interfaces and data
- `src/ui/settings/SettingsScreen.tsx`:
  ```ts
  /** The record after Default speed changes; undefined (no change) while settings are still loading. */
  export function withDefaultSpeed(
    settings: Settings | undefined,
    defaultSpeed: DefaultSpeed,
  ): Settings | undefined {
    return settings && { ...settings, defaultSpeed };
  }
  ```
  Markup, inserted right after `<h2 id="settings-play">Play</h2>`:
  ```tsx
  <fieldset className="settings-choice">
    <legend>Default speed</legend>
    {SPEEDS.map((value) => (
      <label key={value}>
        <input
          type="radio"
          name="default-speed"
          value={value}
          checked={(settings ?? DEFAULT_SETTINGS).defaultSpeed === value}
          disabled={settings === undefined || onSettingsChange === undefined}
          onChange={() => {
            const next = withDefaultSpeed(settings, value);
            if (next !== undefined) onSettingsChange?.(next);
          }}
        />
        {SPEED_LABELS[value]}
      </label>
    ))}
  </fieldset>
  ```
  Imports: `SPEEDS` from `../../table/session`, `SPEED_LABELS` from `../speed-labels`, type `DefaultSpeed` from
  `../../table/settings`. Props are unchanged.
- `src/ui/styles.css` (after `.settings-toggle input`):
  - `.settings-choice { display: flex; flex-wrap: wrap; gap: 8px 24px; min-width: 0; margin: 14px 0 0; padding: 0; border: 0; }`
  - `.settings-choice legend { padding: 0; margin-bottom: 8px; font-size: 14px; font-weight: 600; }`
  - `.settings-choice label { display: flex; align-items: center; gap: 12px; min-height: 44px; font-size: 15px; cursor: pointer; }`
  - `.settings-choice input { width: 44px; height: 44px; margin: 0; flex: none; accent-color: #d7262e; }`
  - In both Chromium and WebKit the input element's bounding box must be at least 44x44. WebKit may paint a smaller
    glyph centred in the box, which is acceptable (TASK-12.2 D-4).
- Data: the stored record and DB version are unchanged. A click writes `{ ...settings, defaultSpeed }` through the
  existing App `changeSettings` → `writeSettings`.

### Locked-test edits (D-4)
Already run by the orchestrator (Q-4), recorded here for reference (one file per command):
```
python3 /Users/gregwhite/.claude/skills/doit/scripts/doit.py unlock TASK-12.1 e2e/settings.spec.ts --reason "TASK-12.5 D-4: Default speed radios join the Settings control list and Tab walk"
python3 /Users/gregwhite/.claude/skills/doit/scripts/doit.py unlock TASK-12.2 e2e/settings.spec.ts --reason "TASK-12.5 D-4: Default speed radios join the Settings control list and Tab walk"
python3 /Users/gregwhite/.claude/skills/doit/scripts/doit.py unlock TASK-12.10 e2e/settings.spec.ts --reason "TASK-12.5 D-4: Default speed radios join the Settings control list and Tab walk"
python3 /Users/gregwhite/.claude/skills/doit/scripts/doit.py unlock TASK-12.2 tests/ui/opponent-styles.acceptance.test.tsx --reason "TASK-12.5 D-4: count checkbox inputs only; Settings now also has two radios"
```
- `e2e/settings.spec.ts` (owners TASK-12.1, TASK-12.2, TASK-12.10), test "every Settings control is reachable by
  Tab, native, keyboard-operable and at least 44x44":
  1. `:77` → `expect(expected).toEqual(['← Home', 'Rapid', 'Realistic', 'Show opponent styles at the table']);`
  2. `:80-81` → add the comment `// A native radio group is one Tab stop: the checked radio (Rapid on a fresh install).` and use
     `expect(order).toEqual(['← Home', 'Rapid', 'Show opponent styles at the table']);`
  3. Nothing else changes. The 44x44 loop now also measures both radio inputs.
- `tests/ui/opponent-styles.acceptance.test.tsx` (owner TASK-12.2), `:82` →
  `expect(occurrences(on, '<input type="checkbox"')).toBe(1);`. Nothing else changes.

### Rules and algorithms
- Checked radio = `(settings ?? DEFAULT_SETTINGS).defaultSpeed`. Example: loading shows Rapid checked and disabled.
  Stored `realistic` shows Realistic checked.
- On a change, `onSettingsChange({ ...settings, defaultSpeed: clicked })` is called exactly once per change event.
  Example: settings `{ defaultSpeed: 'rapid', autoOpenReview: false, showOpponentStyles: false, fourColourDeck: true, botBanter: false }`
  and a click on Realistic give the same record with `defaultSpeed: 'realistic'`.
- Game Config shows `gameConfigDefaults(settings).speed` on every mount (existing). The last session's speed is
  never used (REQ-012.3).
- A running or paused session's speed is `table.config.speed` from its own config or stored record. A Settings
  change never alters it.

### Error handling and configuration
- Save failure: existing TASK-12.11 handling (A-5). Read failure or an invalid stored `defaultSpeed`: App falls back
  to `DEFAULT_SETTINGS` (Rapid) and logs `Settings could not be read` (existing). The next change stores a valid
  record.
- No new configuration.

## 6. Behaviour specification

### SPEC-01: Default speed markup, defaults and loading state
- Verifies: AC#1, AC#7
- Behaviour: Given `renderToString(<SettingsScreen onHome={noop} version="1.2.0" settings={DEFAULT_SETTINGS} onSettingsChange={noop}/>)`,
  When the markup is read, Then it contains exactly one `<fieldset class="settings-choice"><legend>Default speed</legend>`.
  The fieldset starts right after `<h2 id="settings-play">Play</h2>` and comes before `<h2 id="settings-display">`.
  It holds exactly two `<input type="radio"` elements, each with `name="default-speed"`, labelled `Rapid` (value
  `rapid`) and `Realistic` (value `realistic`) in that order. Only `rapid` has `checked=""`, and neither has
  `disabled`. With `{ ...DEFAULT_SETTINGS, defaultSpeed: 'realistic' }` only `realistic` is checked. With
  `settings={undefined}`, with and without `onSettingsChange`, both radios have `disabled=""` and `rapid` is
  checked. The test parses each `<input …/>` and checks its attribute set, so it does not depend on attribute order.
- Verification: acceptance `tests/ui/default-speed.acceptance.test.tsx::Default speed offers Rapid and Realistic with Rapid selected by default and is disabled while loading`

### SPEC-02: Fresh install shows Rapid, with no axe violations and no outside requests
- Verifies: AC#1, DoD#7, DoD#8
- Behaviour: Given a new browser context, When Home → Settings is opened, Then `getByRole('group', { name: 'Default speed' })`
  has exactly two radios, with accessible names `['Rapid', 'Realistic']`. Rapid is checked and enabled, and
  Realistic is not checked. The stored settings record equals the defaults (`defaultSpeed: 'rapid'`). axe reports
  zero serious or critical violations, and every request goes to `http://localhost:4173`.
- Verification: acceptance `e2e/default-speed.spec.ts::a fresh install shows Default speed with Rapid selected`

### SPEC-03: The Settings default wins over the last session's speed
- Verifies: AC#2, AC#5
- Behaviour: (a) Given a fresh install, When New game → Start game at the pre-selected Rapid, then the table header
  `Home`, then Settings → Realistic → `← Home` → New game, Then the stored session's `config.speed` was `'rapid'`.
  Game Config's `radiogroup` "Speed" (exact) has Realistic checked and Rapid not checked. (b) Given the stored
  default Realistic (set by clicking in Settings), When New game → Start game at the pre-selected Realistic,
  then table `Home`, then Settings → Rapid → `← Home` → New game, Then the session's stored `config.speed` is
  `'realistic'` and Game Config has Rapid checked. Each radio click is followed by a poll until the stored record's
  `defaultSpeed` equals the clicked value.
- Verification: acceptance `e2e/default-speed.spec.ts::Game Config pre-selects the Settings default, not the last session's speed`

### SPEC-04: Default speed survives a relaunch
- Verifies: AC#3, AC#6
- Behaviour: Given Settings with Realistic clicked and the stored record polled to
  `{ ...DEFAULTS, defaultSpeed: 'realistic' }`, When the page is closed and a new page in the same context opens
  `/` (A-3), Then Settings shows Realistic checked and enabled, and New game shows Game Config with Realistic
  checked.
- Verification: acceptance `e2e/default-speed.spec.ts::Realistic is kept across a relaunch in Settings and Game Config`

### SPEC-05: A change made during a session does not change that session
- Verifies: AC#4
- Behaviour: Given a session started at Rapid (fresh install) with its stored session record present, When the user
  chooses the table header `Home`, opens Settings, clicks Realistic (stored record polled to `realistic`), chooses
  `← Home` and then `Resume session`, Then the table shows. Its header `radiogroup` "Speed" (exact) has Rapid
  checked, and the latest stored session record's `config.speed` is still `'rapid'`. When the user then chooses the
  table header `Home` and New game, Then Game Config has Realistic checked (D-5).
- Verification: acceptance `e2e/default-speed.spec.ts::a default changed mid-session leaves the session at its speed and applies to the next Game Config`

### SPEC-06: defaultSpeed round-trips through the validated writer
- Verifies: AC#6
- Behaviour: Given `openHandStore(new IDBFactory())`, When `writeSettings({ ...DEFAULT_SETTINGS, defaultSpeed: 'realistic' })`
  resolves, Then `readSettings()` on the same store and on a second `openHandStore(factory)` (the next launch)
  both resolve to that record. When `writeSettings({ ...DEFAULT_SETTINGS, defaultSpeed: 'fast' } as never)` is
  called, Then it rejects with `RangeError('Invalid settings: defaultSpeed')` and the raw stored record is still
  `defaultSpeed: 'realistic'`.
- Verification: unit `tests/storage/settings-default-speed.test.ts::writeSettings stores the default speed for the next launch and rejects an unknown speed`

### SPEC-07: The change helper merges and refuses while loading
- Verifies: AC#7
- Behaviour: Given `S = { defaultSpeed: 'rapid', autoOpenReview: false, showOpponentStyles: false, fourColourDeck: true, botBanter: false }`,
  When `withDefaultSpeed(S, 'realistic')` is called, Then it returns `{ ...S, defaultSpeed: 'realistic' }`, a new
  object, and `S` is unchanged. `withDefaultSpeed(undefined, 'realistic')` returns `undefined`.
- Verification: unit `tests/ui/default-speed.acceptance.test.tsx::withDefaultSpeed merges into the current record and gives nothing while loading`

### SPEC-08: Real change events call the handler with the merged record, never while loading
- Verifies: AC#7
- Behaviour: Given the happy-dom environment and `<SettingsScreen onHome={noop} settings={S} onSettingsChange={spy}/>`
  (S from SPEC-07) mounted with `createRoot` inside `act`, When the Realistic radio's `click()` runs inside `act`,
  Then `spy` is called once with `{ ...S, defaultSpeed: 'realistic' }`. When the checkbox's `click()` runs, Then
  `spy` is called once more with `{ ...S, showOpponentStyles: true }`. Given the same screen mounted with
  `settings={undefined}` and `onSettingsChange={spy2}`, When the Realistic radio and the checkbox are each clicked
  and also receive a dispatched bubbling `click` `MouseEvent`, Then `spy2` is never called. The test unmounts its
  roots in `afterEach`.
- Verification: acceptance `tests/ui/settings-events.acceptance.test.tsx::Settings controls call the handler with the merged record and not while settings load`

### SPEC-09: Keyboard choice and layout
- Verifies: AC#1, DoD#7
- Behaviour: Given Settings on a fresh install, When the Rapid radio is focused and `ArrowRight` is pressed, Then
  Realistic is checked and focused, and the stored record's `defaultSpeed` becomes `'realistic'`. Given a 1280x720
  viewport, with default fonts and with the wide-font stand-in (A-7), When Settings is shown, Then the two radio
  labels' bounding boxes have the same `y` (one row), both lie inside the Play section's box, the section's
  `scrollWidth - clientWidth ≤ 0`, and each radio input is at least 44x44.
- Verification: acceptance `e2e/default-speed.spec.ts::Default speed works from the keyboard and fits at 1280x720 with wide fonts`

### SPEC-10: Settings Tab walk and sizes include the radios
- Verifies: AC#1, DoD#7
- Behaviour: Given the D-4 edit, When `e2e/settings.spec.ts` runs in Chromium and WebKit, Then the controls in
  `main` are `['← Home', 'Rapid', 'Realistic', 'Show opponent styles at the table']`. Tab (Alt+Tab in WebKit)
  from the h1 reaches `['← Home', 'Rapid', 'Show opponent styles at the table']`. Every control is a native
  element and at least 44x44.
- Verification: acceptance `e2e/settings.spec.ts::every Settings control is reachable by Tab, native, keyboard-operable and at least 44x44`

### SPEC-11: Project checks
- Verifies: DoD#1, DoD#2, DoD#4, DoD#5, DoD#10
- Behaviour: Lint, typecheck, the full Vitest suite with coverage (overall ≥ 70%, headless folders ≥ 90%) and the
  e2e suite pass with zero errors. Every AC has a passing test (SPEC-01 to SPEC-10). `src/engine`, `src/bots`,
  `src/advice` and `src/stats` are unchanged. CI is green on `doit/TASK-12.5`.
- Verification: command `npm run lint && npm run typecheck && npm test && npm run e2e`

### SPEC-12: Documentation
- Verifies: DoD#11
- Behaviour: `docs/storage/settings.md` says that the Settings Play section's Default speed radios write
  `defaultSpeed` (replacing "TASK-12.5 adds the Settings control for `defaultSpeed`") and lists the new tests.
  `docs/ui/navigation.md`'s Settings paragraph describes Default speed (Rapid/Realistic, disabled until loaded,
  saved at once, applies from the next Game Config, never to a running or paused session). The story doc is
  published to Backlog.
- Verification: manual the two doc files and the `backlog doc list --plain` entry for TASK-12.5

### SPEC-13: Not-applicable DoD items
- Verifies: DoD#3, DoD#6, DoD#9, DoD#12
- Behaviour: No engine, bots or advice change, so the golden-spot suite (part of `npm test`) and the 10,000-hand
  playtest are unaffected. There is no strategy content. No new screen or dialog is added, and no service worker
  exists yet (E13-S07).
- Verification: command `git diff --stat main -- src/engine src/bots src/advice src/stats` prints nothing

## 7. Edge cases
- Settings still loading: radios disabled, Rapid shown, and no handler call possible (A-1; SPEC-01, SPEC-07,
  SPEC-08).
- Clicking the already-checked radio: native radios fire no change, so there is no write (browser behaviour; no test).
- Invalid stored `defaultSpeed` (devtools edit): the read rejects, App uses defaults (Rapid), and the next change
  repairs it. This is existing behaviour, covered for the record as a whole by `e2e/opponent-styles.spec.ts`
  (invalid record) and `tests/table/settings.test.ts`.
- Rapid back-to-back changes: the last write wins (TASK-12.2 A-6, existing `settings-write.test.ts`).
- Save failure: existing TASK-12.11 revert and message (A-5).
- Paused session resumed after a change: SPEC-05.
- Cross-tab: N/A. Each tab reads at launch, and live sync is not a requirement.
- Empty, max or out-of-range input: N/A. The value comes from two fixed radios, and `parseSettings` rejects
  anything else (SPEC-06).

## 8. Security considerations
- Trust boundary: the stored record (editable in devtools) is validated by `parseSettings` on read and before every
  write (SPEC-06). No new input enters.
- New dependency: `happy-dom@21.0.4`, dev-only, exact-pinned, never bundled. It runs only inside Vitest on
  trusted, static test markup. Dependabot already tracks npm devDependencies. Approved by Q-1.
- No network calls (SPEC-02 checks origins), secrets, authn or authz. Labels are static React text. Randomness: N/A.

## 9. Non-functional
- Accessibility: fieldset/legend group name "Default speed", native radios with label text, inputs at least 44x44
  (SPEC-09, SPEC-10), axe zero serious or critical (SPEC-02). The text colour inherits `#f2f3f5` on `#1a1d22`
  (≥ 4.5:1).
- Layout: 1280x720 with default and wide fonts (SPEC-09).
- Suite speed: the new Vitest files render in memory (happy-dom for one file only), well under 1 s each. The new e2e
  has 5 short tests with no hand played to completion. Nothing is added to the opt-in slow lists, and no timing
  checks are made.

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run build && npm run preview`, then Home → Settings → Default speed: Realistic → ← Home → New game (Speed shows Realistic) → reload → Settings still shows Realistic
- New tests (path → SPEC ids):
  - `tests/ui/default-speed.acceptance.test.tsx` → SPEC-01, SPEC-07
  - `tests/ui/settings-events.acceptance.test.tsx` → SPEC-08
  - `tests/storage/settings-default-speed.test.ts` → SPEC-06
  - `e2e/default-speed.spec.ts` → SPEC-02, SPEC-03, SPEC-04, SPEC-05, SPEC-09
  - `e2e/settings.spec.ts` (locked edit) → SPEC-10
- Mutation checks the builder runs once before handing over (TASK-12.2 lesson). Each change must make at least one
  new test fail: (1) remove `disabled` from the radios; (2) make `withDefaultSpeed` return
  `{ ...(settings ?? DEFAULT_SETTINGS), defaultSpeed }`; (3) build the next record from `DEFAULT_SETTINGS` instead of
  `settings`; (4) set `checked` from a constant `'rapid'`.
- Judge end-to-end scenario (both browsers, built preview): fresh profile → Settings shows Rapid → pick Realistic
  → ← Home → New game shows Realistic → Start game → table header Speed Realistic → Home → Settings → Rapid →
  ← Home → Resume session (header still Realistic) → Home → New game shows Rapid → close the tab, reopen →
  Settings shows Rapid. Run axe on Settings and check that no requests leave the origin.

## 11. Open questions
- None. Q-1 to Q-4 were answered in `doit/TASK-12.5/qa.md` (recommended options, 2026-11-30).

## 12. Clarifications log
See `doit/TASK-12.5/qa.md`.
