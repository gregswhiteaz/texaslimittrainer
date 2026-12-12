# Spec: TASK-14.2 — Choose Logo, Blue, Green or Red card back in Settings

Status: READY (approved 2026-12-12, autopilot; Q-1, Q-2 auto-accepted)
Task: TASK-14.2 · Parent/epic: TASK-14 · Requirements: REQ-101.1, REQ-101.2, REQ-101.3 (group, name, one checked), REQ-101.4, REQ-101.5, REQ-101.7, REQ-101.9, REQ-102.5, REQ-102.6 · Dream: tlh-fixes-and-prefs

## 1. Summary
Settings gets a Card back control: one native radio group named "Card back" with four swatches, Logo, Blue,
Green, Red, in that order. Each swatch is the table's own half-size `CardBack` for that choice. Selecting a swatch
calls the existing `onSettingsChange` path, so it saves at once, survives a reload and, from the overlay over the
Table, redraws face-down cards through the existing `CardBackContext`. The stored field, default, parse rule and
Green/Red art already exist (TASK-14.3, TASK-14.5). This story only adds the picker and proves the all-screens
behaviour for every back.

## 2. Scope
- In scope:
  - `src/ui/settings/SettingsScreen.tsx`: `withCardBack(settings, back)`, a `CARD_BACK_LABELS` map, and a
    `Card back` fieldset in the shared `SettingsContent` (so the screen and the overlay both get it).
  - `src/ui/cards/PlayingCard.tsx`: a `CardBackSwatch` component (aria-hidden wrapper around
    `<CardBack size="small" back={…} />`).
  - `src/ui/styles.css`: a few lines so the swatch sits in the existing `.settings-choice` label row.
  - New component acceptance test and one e2e journey.
  - Docs: `docs/ui/navigation.md` (the new Display control and tests list), `docs/storage/settings.md` (Reading
    bullet re-wrap NIT from TASK-14.3, and a one-line note that Settings now writes `cardBack`).
- Not doing:
  - No outline, check mark or other custom selected-state marking, no touch-target sizing work, no keyboard tests
    (TASK-14.4, REQ-101.3 marking, REQ-101.8, REQ-101.10). The native radio input stays visible and keeps the
    existing `.settings-choice input` 44 x 44 px rule (`src/ui/styles.css:2280-2286`), so 14.4 has nothing to undo.
  - No change to the card art, `CARD_BACKS`, `parseSettings`, `DEFAULT_SETTINGS`, `CardBackContext`, App's
    provider or `changeSettings` / `settings-save.ts`.
  - No IndexedDB version bump, migration, new dependency or `package.json` change.
  - No edit to any locked acceptance test from earlier stories (in particular
    `tests/ui/card-back-setting.acceptance.test.tsx`, which forbids a `back=` prop on any `<CardBack` outside
    `src/ui/cards`; that is why the swatch component lives in `src/ui/cards`).
  - No new screen or dialog, so no `SCREEN_LIST` change.
  - No new or changed visual baselines (see §9).
- Scope budget: files=7, lines=430   (SettingsScreen ≈ 40, PlayingCard ≈ 15, styles ≈ 12, navigation.md ≈ 14,
  settings.md ≈ 6, new acceptance test ≈ 220, new e2e ≈ 120)

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | Each swatch is `<CardBack size="small" back={choice} />`, the 30 x 42 px half-size seat marker art, byte-for-byte. | yes | REQ-101.2 says "small swatch drawn with the same art the table uses"; the table's only face-down card is `<CardBack size="small" />` (`src/ui/table/Table.tsx:305`), so identical markup proves AC#2 exactly. | Standard 60 x 84 back (larger, but not what the table shows) |
| A-2 | The swatch art sits in `<span class="card-back-swatch" aria-hidden="true">`, so the radio's accessible name is only its choice name and the swatch is not announced as a "Face-down card". | yes | Without it the label's name would be "Face-down card Blue" (the `CardBack` svg has `role="img"` `aria-label="Face-down card"`, `src/ui/cards/PlayingCard.tsx:153-154`). The swatch is a preview, not a face-down card. | Strip role/label from the swatch svg (then it is no longer the same art markup) |
| A-3 | `CardBackSwatch` is exported from `src/ui/cards/PlayingCard.tsx`. | yes | The locked scan in `tests/ui/card-back-setting.acceptance.test.tsx:84-97` exempts `src/ui/cards` and rejects `back=` elsewhere; `<CardBackSwatch` does not match `/<CardBack\b/`. | New file `src/ui/cards/CardBackSwatch.tsx` (one more file) |
| A-4 | Radios use `name="card-back"` and `value` = the stored string (`logo`, `blue`, `green`, `red`), are disabled while settings load, and `checked` is `cardBackOf(settings) === value`. | yes | Same pattern as Deck colours (`src/ui/settings/SettingsScreen.tsx:168-186`) and `cardBackOf` (`:73-75`). | — |
| A-5 | For the all-screens sweep, "a face-down card" is an `svg[data-card="back"]` that is not inside `.card-back-swatch`, equivalently an element with role `img` and name "Face-down card" in the accessibility tree. The Settings swatches are previews of every back and are excluded. | yes | AC#7 says no face-down card uses another back; the picker must show all four by design. | Give swatches no `data-card` (then AC#2 markup equality no longer holds) |
| A-6 | The one e2e journey does Red on the Settings screen (AC#3/4/5) and Green from the overlay (AC#6); Logo and Blue across every screen are covered in the component test. | yes | Lean CI: at most one e2e journey; the render path is the same `CardBackContext` for every back. | Parametrise the e2e over all four backs (4x time) |
| A-7 | "Closed and reopened" is `page.reload()` in the same browser context, as in `e2e/card-back-setting.spec.ts`. | yes | Same IndexedDB, same as earlier persistence stories. | Close the page and open a new one in the context |

## 3. Current system
- Settings UI: `SettingsContent` (`src/ui/settings/SettingsScreen.tsx:107-247`) renders the Play, Display and
  Your data sections and is shared by `SettingsScreen` (`:249-281`) and the Table overlay `SettingsDialog`
  (`src/ui/settings/SettingsDialog.tsx:93-100`). Radio groups are native `<fieldset class="settings-choice">` with
  a `<legend>` and `<label><input type="radio" …/>Text</label>` (Deck colours, `:168-186`). Each control is
  disabled while `settings` is undefined and calls `onSettingsChange(next)` with a `with…` helper (`:35-83`).
- Saving: App's `changeSettings` sets state at once, then saves through `createSettingsSaver`
  (`src/ui/App.tsx:518-527`, `src/ui/settings/settings-save.ts:18-42`); a failed save reverts and shows the
  existing alert. Nothing new is needed for "saves at once".
- Card back: `Settings.cardBack: CardBackSetting`, `CARD_BACKS = ['logo','blue','green','red']`, default
  `'blue'` (`src/table/settings.ts:8-34`). `cardBackOf` (`SettingsScreen.tsx:73-75`). App wraps every screen in
  `<CardBackContext.Provider value={cardBackOf(settings)}>` (`src/ui/App.tsx:707-708`). `CardBack` reads
  `back ?? context`, emits `role="img" aria-label="Face-down card" data-card="back" data-back={choice}`
  (`src/ui/cards/PlayingCard.tsx:143-190`).
- The only face-down card in the app is the half-size seat marker `<CardBack size="small" />`
  (`src/ui/table/Table.tsx:305`), shown while an opponent holds cards, including at showdown
  (`src/table/table-view.ts:302`). No other screen draws a face-down card (grep for `CardBack`/"Face-down" in
  `src/`).
- CSS: `.settings-choice` (flex, wrap, gap 8px 24px), `.settings-choice label` (flex row, gap 12px, min-height
  44px), `.settings-choice input` (44 x 44 px) at `src/ui/styles.css:2254-2286`.
- Tests: Vitest (`npm test` = `vitest run --coverage`), component tests use `renderToStaticMarkup` or happy-dom +
  `createRoot` (`tests/ui/deck-colours.acceptance.test.tsx`, `tests/ui/settings-events.acceptance.test.tsx`).
  Playwright in Chromium and WebKit (`playwright.config.ts:16-18`); e2e helpers `installPausedClock`,
  `advanceToHand`, `readStore`, `axeWithPausedClock`, `seatItems` (used in `e2e/card-back-setting.spec.ts`).
- Accessibility sweep: `e2e/a11y-sweep.spec.ts:228-230` already runs axe on the Settings screen and
  `:254-259` on the Settings overlay. The picker is part of `SettingsContent`, so both sweeps cover it without a
  change; it is not a new screen or dialog, so `e2e/support/screen-list.ts` stays as is.
- Existing code to reuse (path → what to reuse instead of writing new):
  - `src/table/settings.ts` → `CARD_BACKS` for the swatch order, `CardBackSetting` type.
  - `src/ui/settings/SettingsScreen.tsx` → `cardBackOf`, the `with…` helper pattern, the Deck colours fieldset
    markup.
  - `src/ui/cards/PlayingCard.tsx` → `CardBack` with its `back` and `size` props.
  - `tests/support/table-scenarios.ts` → `PREFLOP`, `FLOP_BET`, `SHOWDOWN`, `TEN_SEAT_FLOP`,
    `TEN_SEAT_SHOWDOWN`.
  - `e2e/support/hand-records.ts`, `e2e/support/paused-clock.ts`, `e2e/support/table-locators.ts` → as used by
    `e2e/card-back-setting.spec.ts`.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | Native `<fieldset>`/`<legend>Card back</legend>` with four native `<input type="radio" name="card-back">`. | `role="radiogroup"` on a div with custom radios | Matches every other Settings group; gives the group name, one-checked semantics, one Tab stop and arrow keys for free (task Notes ask for this). | no | n/a |
| D-2 | Swatch order comes from `CARD_BACKS` (`src/table/settings.ts:8`), which is already Logo, Blue, Green, Red. | A second hard-coded list | One source of truth (TASK-14.5 D-3 offered it for this). | no | n/a |
| D-3 | Visible text and layout of each swatch. | see Q-1 | (answered in qa.md: recommended option A auto-accepted) | yes | pending |
| D-4 | Position of the Card back group in Settings. | see Q-2 | (answered in qa.md: recommended option A auto-accepted) | yes | pending |

## 5. Design

### Files to create / modify
- `src/ui/settings/SettingsScreen.tsx` — `withCardBack`, `CARD_BACK_LABELS`, the Card back fieldset in `SettingsContent`.
- `src/ui/cards/PlayingCard.tsx` — export `CardBackSwatch`.
- `src/ui/styles.css` — `.card-back-swatch` rules.
- `tests/ui/card-back-picker.acceptance.test.tsx` — new component acceptance test (SPEC-01 to SPEC-06).
- `e2e/card-back-picker.spec.ts` — new e2e journey (SPEC-07).
- `docs/ui/navigation.md` — describe the Card back group; add the two tests to the tests list (`:335` area).
- `docs/storage/settings.md` — re-wrap the Reading bullet at `:50` to the file's line width; note that the
  Settings Card back group writes `cardBack`.

### Components, interfaces and data
- `export function withCardBack(settings: Settings | undefined, cardBack: CardBackSetting): Settings | undefined`
  — `settings && { ...settings, cardBack }` (same contract as `withDeckColours`).
- `export const CARD_BACK_LABELS: Readonly<Record<CardBackSetting, string>> = { logo: 'Logo', blue: 'Blue', green: 'Green', red: 'Red' }`.
- `export function CardBackSwatch({ back }: { back: CardBackChoice }): React.JSX.Element` — returns
  `<span className="card-back-swatch" aria-hidden="true"><CardBack size="small" back={back} /></span>`.
- Card back fieldset, inside `SettingsContent`, per Q-1 option A (recommended):
  ```
  <fieldset className="settings-choice card-back-choice">
    <legend>Card back</legend>
    {CARD_BACKS.map((value) => (
      <label key={value}>
        <input type="radio" name="card-back" value={value}
               checked={cardBackOf(settings) === value}
               disabled={settings === undefined || onSettingsChange === undefined}
               onChange={() => { const next = withCardBack(settings, value); if (next !== undefined) onSettingsChange?.(next); }} />
        <CardBackSwatch back={value} />
        {CARD_BACK_LABELS[value]}
      </label>
    ))}
  </fieldset>
  ```
  The accessible name of each radio is its label text minus aria-hidden content: "Logo", "Blue", "Green", "Red".
- CSS: `.card-back-swatch { display: inline-flex; flex: none; }` and `.card-back-swatch svg { display: block; }`.
  Nothing else; no outline, check mark or size changes (TASK-14.4).

### Rules and algorithms
- Checked radio = `cardBackOf(settings)`; while loading (`settings` undefined) Blue shows checked and all four are
  disabled, like the other controls.
- Selecting a radio calls `onSettingsChange({ ...settings, cardBack: value })` exactly once. App then sets state
  (context updates on that render) and saves. Example: settings `{…, cardBack: 'blue'}`, click Red →
  handler gets `{…, cardBack: 'red'}`; the stored record's `cardBack` becomes `'red'` without any other action.

### Error handling and configuration
- A failed save is already handled by App: the setting reverts and the existing alert "Your change could not be
  saved, so the setting is unchanged." shows (`src/ui/App.tsx:521-527`). No new error path or text.
- No configuration.

## 6. Behaviour specification

### SPEC-01: One "Card back" radio group with four named swatches in order, one checked
- Verifies: AC#1
- Behaviour: Given `SettingsScreen` and `SettingsDialog` rendered with settings whose `cardBack` is each of
  `logo`, `blue`, `green`, `red`, When the markup is read, Then there is exactly one `<fieldset>` whose
  `<legend>` is "Card back"; it holds exactly four `input[type="radio"][name="card-back"]` with values
  `logo, blue, green, red` in that order; each sits in a `<label>` whose text (excluding the aria-hidden swatch) is
  `Logo`, `Blue`, `Green`, `Red` respectively; exactly one radio is `checked` and it is the one whose value equals
  `cardBack`; the swatch wrapper in each label has `aria-hidden="true"`.
- Verification: acceptance `tests/ui/card-back-picker.acceptance.test.tsx::the Card back group has four named swatches in order with one checked`

### SPEC-02: Each swatch is the table's face-down card art for that choice
- Verifies: AC#2
- Behaviour: Given the Card back group, When the `svg` inside each swatch is compared with the seat marker
  `svg[data-card="back"]` rendered by `TableView` (`PREFLOP`) under `CardBackContext` set to the same choice,
  Then the two `<svg>…</svg>` strings are identical for each of Logo, Blue, Green and Red.
- Verification: acceptance `tests/ui/card-back-picker.acceptance.test.tsx::each swatch is drawn with the table's art for its back`

### SPEC-03: Blue is checked by default and while settings load
- Verifies: AC#3
- Behaviour: Given `DEFAULT_SETTINGS` (a fresh install), When Settings renders, Then the `blue` radio is the only
  checked one; and Given `settings` undefined (launch read pending), Then Blue is checked and all four radios are
  disabled.
- Verification: acceptance `tests/ui/card-back-picker.acceptance.test.tsx::Blue is checked on a fresh install and while settings load`

### SPEC-04: Selecting a swatch hands the whole record over at once
- Verifies: AC#4
- Behaviour: Given happy-dom `SettingsScreen` with `{…S, cardBack: 'blue'}` and a spy handler, When the Red radio
  is clicked, Then the spy is called exactly once with `{…S, cardBack: 'red'}` and no other control needs
  activating; and Given `settings` undefined, clicking any Card back radio calls nothing.
- Verification: acceptance `tests/ui/card-back-picker.acceptance.test.tsx::selecting a swatch hands over the new record at once`

### SPEC-05: Every face-down card on every table state uses the back chosen in Settings
- Verifies: AC#7
- Behaviour: Given a happy-dom harness that holds settings in state and renders `SettingsContent` beside
  `<CardBackContext.Provider value={cardBackOf(state)}>` around `TableView` for each of `PREFLOP`, `FLOP_BET`,
  `SHOWDOWN`, `TEN_SEAT_FLOP`, `TEN_SEAT_SHOWDOWN`, When the Logo, Blue, Green and Red radios are clicked in turn,
  Then after each click every `svg[data-card="back"]` outside `.card-back-swatch` (more than zero per state,
  including the showdown states) has `data-back` equal to the choice and markup equal to
  `<CardBack size="small" back={choice} />`, and none has another `data-back`.
- Verification: acceptance `tests/ui/card-back-picker.acceptance.test.tsx::every face-down card follows each back chosen in Settings`

### SPEC-06: A face-down card is named "Face-down card" for every back; swatches are not face-down cards
- Verifies: AC#8
- Behaviour: Given the SPEC-05 harness, When each back is chosen in turn, Then every `svg[data-card="back"]`
  outside `.card-back-swatch` has `role="img"` and `aria-label="Face-down card"` and no `aria-hidden` ancestor,
  and every swatch svg has an `aria-hidden="true"` ancestor.
- Verification: acceptance `tests/ui/card-back-picker.acceptance.test.tsx::face-down cards keep their name for every back`

### SPEC-07: Journey — choose Red, reload, then Green from the overlay (Chromium and WebKit)
- Verifies: AC#1, AC#3, AC#4, AC#5, AC#6, AC#7, AC#8, DoD#4, DoD#5
- Behaviour: Given a fresh browser profile with the paused clock, When the user opens Settings, Then
  `getByRole('group', { name: 'Card back' })` holds exactly four radios named `Logo`, `Blue`, `Green`, `Red` in
  that order and only `Blue` is checked; axe reports no serious or critical violation. When the user clicks `Red`,
  Then `Red` is checked and the stored `settings` record's `cardBack` becomes `'red'` (polled, no other action).
  When the page reloads and Settings opens, Then `Red` is checked. When a game starts and play reaches a hand with
  opponents holding cards, Then every seat `svg[data-card="back"]` has `data-back="red"` and
  `getByRole('img', { name: 'Face-down card' })` count equals that seat-back count. When the user opens the
  Table's Settings overlay, clicks `Green` and clicks `Close`, Then every seat face-down card has
  `data-back="green"` with name "Face-down card", the stored `cardBack` is `'green'`, and axe on the overlay
  (while open) reports no serious or critical violation. Every request during the test is to the app's own origin
  `http://localhost:4173`.
- Verification: acceptance `e2e/card-back-picker.spec.ts::a chosen card back saves at once, survives a reload and applies from the overlay`

### SPEC-08: Lint, types, tests and coverage
- Verifies: DoD#1, DoD#2, DoD#3
- Behaviour: Given the change, When the commands run, Then all pass with zero errors and the Vitest coverage
  thresholds in the config still hold.
- Verification: command `npm run lint && npm run typecheck && npm test`

### SPEC-09: Shared accessibility sweep still clean with the picker
- Verifies: DoD#4
- Behaviour: Given the existing sweep that visits the Settings screen and the Settings overlay, When it runs in
  Chromium and WebKit, Then it reports no serious or critical violation (the picker is inside both).
- Verification: command `npm run e2e -- e2e/a11y-sweep.spec.ts`

### SPEC-10: No package change, no slow test
- Verifies: DoD#5, DoD#6
- Behaviour: Given the branch, When `package.json` is diffed against `main`, Then there is no change (no
  dependency, no script), and no new test is added to every-push runs that measures time.
- Verification: command `git diff --stat main -- package.json` (empty output)

### SPEC-11: CI green and story doc published
- Verifies: DoD#7, DoD#8
- Behaviour: Given the pushed branch, When CI runs, Then the latest CI run on `doit/TASK-14.2` is success, and the
  TASK-14.2 story doc is listed in Backlog docs.
- Verification: manual `gh run list --branch doit/TASK-14.2 --limit 5` shows the latest CI run as success; `backlog doc list --plain` lists the TASK-14.2 story doc

## 7. Edge cases
- Settings still loading: radios disabled, Blue shown checked, clicks do nothing — SPEC-03, SPEC-04.
- Save fails: existing App revert + alert path, unchanged and already tested (`tests/ui/settings-save-failed.acceptance.test.tsx`); N/A for new tests.
- Selecting the already-checked swatch: native radios fire no change event; nothing saved. N/A.
- Rapid repeated selections: existing `createSettingsSaver` keeps only the latest outcome; unchanged. N/A.
- Logo swatch loads the app's own logo image (`src/assets/tlh-logo.jpg`), same origin — covered by SPEC-07's
  origin check.
- Stored invalid `cardBack`: handled by `parseSettings` (TASK-14.3/14.5); the picker never writes outside
  `CARD_BACKS`. N/A.
- Concurrency, permissions: N/A (single user, local storage).

## 8. Security considerations
- Trust boundary: none new. Radio values are compile-time constants from `CARD_BACKS`; `writeSettings` still
  validates via `parseSettings`.
- No authn/authz, secrets, injection, logging or randomness involved. No new dependency. No network: SPEC-07
  checks every request is same-origin.

## 9. Non-functional
- Accessibility: axe zero serious/critical on Settings screen and overlay (SPEC-07, SPEC-09). Native radios: one
  Tab stop per group, arrow keys (verified formally in TASK-14.4).
- Performance: four extra 30 x 42 inline SVGs in Settings; no measurable cost; no timing test (DoD#6).
- Visual baselines: none change. The only visual specs are `e2e/cards.visual.spec.ts` (card gallery) and
  `e2e/table.visual.spec.ts` (table); neither renders Settings, and the table's default back stays Blue. The
  builder regenerates nothing; the orchestrator has no Linux baselines to make.

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run dev`, open Settings, pick a card back, start a game (or `npm run e2e -- e2e/card-back-picker.spec.ts`)
- New tests (path → SPEC ids):
  - `tests/ui/card-back-picker.acceptance.test.tsx` → SPEC-01 to SPEC-06
  - `e2e/card-back-picker.spec.ts` → SPEC-07
- Run `npm test` and `npm run e2e` one after the other, never at the same time.
- End-to-end scenario for the Judge: fresh profile, Settings shows Card back with Logo, Blue, Green, Red and Blue
  selected; pick Red; reload; Red still selected; start a game; opponents' face-down cards are red cross-hatch;
  open Settings from the table, pick Green, close; face-down cards are green; a screen reader names each one
  "Face-down card" and each swatch only by its colour name.

## 11. Open questions
- [NEEDS CLARIFICATION: Q-1 — How is each swatch labelled and laid out? Recommended A: each choice is one row
  item like the other Settings radios: the native radio circle, then the half-size card back (30 x 42 px), then
  the visible name (Logo, Blue, Green, Red); the four wrap onto two rows on a phone. B: card back above a visible
  name, radio circle hidden (custom look, more CSS, and TASK-14.4 must then build the selected marking from
  scratch). C: swatch only, name as accessible name only (no visible text; less clear for colour-blind users).]
- [NEEDS CLARIFICATION: Q-2 — Where does Card back go in Settings? Recommended A: Display section, directly after
  Deck colours (both change how cards look). B: last control of Display, after Bot banter. C: its own new
  section.]

## 12. Clarifications log
See `doit/TASK-14.2/qa.md`.
