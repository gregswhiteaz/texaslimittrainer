# Spec: TASK-14.3 — Card back defaults to Blue for new and older settings

Status: READY (approved 2026-12-12, autopilot; Q-1 auto-accepted)
Task: TASK-14.3 · Parent/epic: TASK-14 · Requirements: REQ-101.5, REQ-101.6, REQ-102.4 (covers REQ-101, REQ-102) · Dream: tlh-fixes-and-prefs

## 1. Summary
The stored settings record gains a card back field that defaults to Blue. A record saved before this change (no
card back field) loads as Blue and keeps every other value, instead of being rejected by `parseSettings`. Every
face-down card reads the stored choice through a new App-root `CardBackContext`, the same way every face card
reads Deck colours today, so Logo draws the unchanged v1.0.0 logo back. There is no Settings control yet
(TASK-14.2) and no Green or Red (TASK-14.5).

## 2. Scope
- In scope:
  - `Settings.cardBack` in `src/table/settings.ts`: type, `DEFAULT_SETTINGS.cardBack = 'blue'`, and
    `parseSettings` treating a missing field as `'blue'` and rejecting any other bad value.
  - `CardBackContext` (default `'blue'`) in `src/ui/cards/PlayingCard.tsx`. `CardBack` reads it when no `back`
    prop is given. App provides `cardBackOf(settings)` at the root next to `DeckColoursContext`.
  - Updating the existing unit/e2e fixtures and expectations that compare a whole settings record the app
    creates or writes. These now carry `cardBack: 'blue'`.
  - `docs/storage/settings.md`: the new field, its default, the missing-field rule and the context.
- Not doing:
  - No Settings control or `withCardBack` helper (TASK-14.2), and no Green or Red values or art (TASK-14.5).
  - No IndexedDB version bump and no migration step (D-2). Old records are not rewritten on read. They gain the
    field the next time any setting is saved.
  - No change to Reset data (`deleteAllData` / `resetAllData`). It already leaves the store empty and App
    state at `DEFAULT_SETTINGS` (`src/ui/App.tsx:540-551`).
  - No change to the Blue or Logo art, card sizes, the gallery or visual baselines.
  - No change to fixtures that seed a pre-existing record and never compare a record the app wrote. For example
    `e2e/a11y-sweep.spec.ts:85`, `e2e/migration-failure.spec.ts:36`, `e2e/schema-migration.spec.ts:61`,
    `e2e/newer-data.spec.ts:96` and `e2e/reset-data.spec.ts:163` stay 5-field "old" records.
  - At most one new e2e journey. No new slow test.
- Scope budget: files=27, lines=480   (5 source/doc files ≈ 110 lines; 3 new test files ≈ 260 lines; about 19
  edited test files at 1–8 lines each ≈ 110 lines)

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | Only an absent field, or one whose value is `undefined`, reads as `'blue'`. Any other non-allowed value (`null`, `'green'` before TASK-14.5, `'purple'`, `7`) makes `parseSettings` throw `RangeError('Invalid settings: cardBack')`. App then logs `Settings could not be read` and uses `DEFAULT_SETTINGS` (`src/ui/App.tsx:150-157`), as it does for every other bad field. | yes | Every other field is strict (`src/table/settings.ts:47-58`, `docs/storage/settings.md` "There is no silent fallback"). The missing-field tolerance is exactly what REQ-101.6 asks for and no more. | Treat any bad `cardBack` as `'blue'` and keep the other fields |
| A-2 | `cardBack` is checked last, after the four booleans, so the first-bad-field order in `docs/storage/settings.md` gains `cardBack` at the end. | yes | It matches the order of the Fields table, where the new row is appended. | Check it first |
| A-3 | The choice reaches `CardBack` through a React context provided at the App root (`CardBackContext`), not through a prop threaded through Table. A `back` prop still overrides it, and the card gallery keeps `back="logo"`. | yes | This mirrors `DeckColoursContext` (`src/ui/cards/PlayingCard.tsx:37,47-49`, `src/ui/App.tsx:702`). It covers every face-down card (REQ-102.5) and any future caller without touching Table. TASK-14.1 A-3 anticipated this. | Prop through `TableScreen` → `Table` → `Seat` |
| A-4 | `cardBackOf(settings)` sits in `src/ui/settings/SettingsScreen.tsx` next to `deckColoursOf` and returns `(settings ?? DEFAULT_SETTINGS).cardBack`. Face-down cards are therefore Blue while the launch read is pending. | yes | It follows the existing pattern (`src/ui/settings/SettingsScreen.tsx:67-70`). TASK-14.2 adds `withCardBack` beside it. | Put it in `PlayingCard.tsx` |
| A-5 | The e2e support mirrors of the version 4 step in `e2e/support/hand-records.ts` (the 6 literal default records, lines ~17-26, 56-65, 95-104, 134-143, 174-183, 225-234) gain `cardBack: 'blue'`, because they document "creating the stores as the app does". So do the `DEFAULTS` constants of the e2e specs that compare stored records with what the app writes. | yes | After this change the app's own migration step stores `{ ...DEFAULT_SETTINGS }` (`src/storage/migrations.ts:203`), which includes `cardBack`. | Leave the mirrors 5-field and relax the comparisons |

## 3. Current system
- `src/table/settings.ts:8-27`: the `Settings` interface (5 readonly fields) and the frozen `DEFAULT_SETTINGS`.
  `parseSettings` (`:47-66`) rejects a non-object, a bad `defaultSpeed` and any non-boolean in `BOOLEAN_FIELDS`
  with `RangeError('Invalid settings: <field>')`. It returns a fresh copy without extra fields. `src/table` is
  headless and imports nothing from `src/ui` (checked with grep).
- `src/storage/migrations.ts:203`: the 3 → 4 step puts `{ ...DEFAULT_SETTINGS }`, so a fresh install stores
  whatever `DEFAULT_SETTINGS` holds. `src/storage/hand-store.ts:51-63` `readSettings` returns `DEFAULT_SETTINGS`
  when there is no record, else `parseSettings(record)`. `writeSettings` stores `parseSettings(settings)`.
  `deleteAllData` clears every store, so after Reset data `readSettings()` returns `DEFAULT_SETTINGS`
  (`docs/storage/settings.md` "Reset all data").
- `src/ui/App.tsx:143-160`: the launch read sets the `settings` state, or `DEFAULT_SETTINGS` on failure.
  `:540-551`: `resetAllData` sets `DEFAULT_SETTINGS`. `:701-705`: the root wraps `content` in
  `<DeckColoursContext.Provider value={deckColoursOf(settings)}>`.
- `src/ui/cards/PlayingCard.tsx:37`: `DeckColoursContext`. `:104-109`: `CardBackProps.back?: CardBackChoice`.
  `:140`: `CardBack({ size = 'standard', back = 'blue' })` draws the logo back (`LogoBackArt`, the v1.0.0 markup
  plus `data-back="logo"`, TASK-14.1 D-3) or the lattice back.
- `src/ui/cards/card-art.ts:14-15`: `LatticeBack = 'blue'`, `CardBackChoice = 'logo' | LatticeBack`.
- `src/ui/table/Table.tsx:305`: `{seat.holdsCards && <CardBack size="small" />}` is the only app caller.
  `e2e/support/card-gallery.tsx:55` passes `back="logo"` explicitly.
- Tests: Vitest (`npm test` = `vitest run --coverage`, thresholds in `vite.config.ts:34-37`: lines 70 overall,
  90 for `src/table/**`), happy-dom or `renderToString` for UI, and `fake-indexeddb` for storage. Playwright
  runs Chromium and WebKit (`playwright.config.ts:16-18`).
- Existing code to reuse:
  - `tests/ui/deck-colours.acceptance.test.tsx:200-213,259-272` → `renderShowdown`-style render of
    `TableView` inside a context provider, and the "every element reads the App root context" source sweep.
  - `tests/ui/card-back.acceptance.test.tsx:33-35` → the `backs(markup)` regex for every face-down `<svg>`.
  - `tests/support/table-scenarios.ts` → `PREFLOP`, `SHOWDOWN`, `TEN_SEAT_FLOP` table states with face-down seats.
  - `tests/storage/settings-store.test.ts:24-58` → `withDb` / `request` / raw `writeSettings` helpers for raw
    records. Copy or extend them rather than writing new IndexedDB plumbing.
  - `e2e/support/hand-records.ts:214` `seedStoredEntries` → seed a raw old-format settings record.
    `readStore` → read the raw record back.
  - `e2e/deck-colours.spec.ts:46-125` → locator, `launch`, `openSettings` and `startGame` patterns. Also
    `e2e/support/paused-clock.ts` `installPausedClock` / `runUntil` to reach a dealt hand deterministically.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | Persisted field name `cardBack`, string values `'logo'` and `'blue'` in this story, default `'blue'`. TASK-14.5 widens the union with `'green'` and `'red'` together with their art. (Q-1: auto-accepted recommended, see qa.md) | (a) accept all four now; (b) numeric codes; (c) name `cardBackChoice` | It matches the existing record style: camelCase field, lower-case string unions such as `defaultSpeed: 'rapid' \| 'realistic'` (`src/table/settings.ts:6`), and the existing `CardBackChoice` union (`src/ui/cards/card-art.ts:15`). Accepting `'green'`/`'red'` before their art exists would let a record ask for a back that cannot be drawn. Typecheck enforces that `Settings['cardBack']` stays assignable to `CardBackChoice`. | yes | pending (Q-1) |
| D-2 | No DB version bump and no backfill migration. A missing `cardBack` is read as `'blue'` (REQ-101.6), and the field is written with the next settings save. | Version 7 step that adds `cardBack` to the stored record | It keeps the DB at version 6, so a rollback of the app never hits `VersionError`. It also avoids a migration for a defaultable field, and REQ-101.6 asks only that the old record *loads* as Blue. | yes | pending (Q-1) |
| D-3 | `src/table/settings.ts` declares its own `export type CardBackSetting = 'logo' \| 'blue'` instead of importing `CardBackChoice` from `src/ui`. | Import from `src/ui/cards/card-art` | It keeps `src/table` headless (no `src/ui` imports today). App passes `settings.cardBack` to a `CardBackChoice` context, so tsc rejects any value without art. | no | n/a |

## 5. Design

### Files to create / modify
- `src/table/settings.ts` — `CardBackSetting`, `Settings.cardBack`, `DEFAULT_SETTINGS.cardBack = 'blue'`, `parseSettings` rule.
- `src/ui/cards/PlayingCard.tsx` — `CardBackContext` (default `'blue'`); `CardBack` uses `back ?? useContext(CardBackContext)`.
- `src/ui/settings/SettingsScreen.tsx` — `cardBackOf(settings)`.
- `src/ui/App.tsx` — wrap `content` in `<CardBackContext.Provider value={cardBackOf(settings)}>` inside the DeckColours provider.
- `docs/storage/settings.md` — Fields row, Reading rule for the missing field, App reader / context note, Tests list.
- `tests/table/settings.test.ts` — edit: `DEFAULT_SETTINGS` and `other` gain `cardBack`; add the cardBack rows (SPEC-02, SPEC-03).
- `tests/storage/settings-card-back.test.ts` — new: fresh install, old record, Logo record, Reset data via `fake-indexeddb` (SPEC-01, SPEC-04, SPEC-05).
- `tests/ui/card-back-setting.acceptance.test.tsx` — new: context → every face-down card; Logo unchanged; App wiring (SPEC-06, SPEC-07, SPEC-08).
- `e2e/card-back-setting.spec.ts` — new: the one e2e journey (SPEC-09).
- `tests/storage/settings-store.test.ts` — edit `DEFAULTS` (`:16-22`) to include `cardBack: 'blue'`.
- `tests/storage/persistent-storage.test.ts` — edit `:258` to `toEqual({ ...settings, cardBack: 'blue' })` (the raw v4 record at `:280` stays 5-field).
- `tests/storage/reset-data.test.ts` — edit `:44-50` typed `writeSettings` literal (add `cardBack`).
- `tests/ui/settings-events.acceptance.test.tsx`, `tests/ui/auto-open-review.acceptance.test.tsx`, `tests/ui/deck-colours.acceptance.test.tsx`, `tests/ui/default-speed.acceptance.test.tsx`, `tests/ui/bot-banter.acceptance.test.tsx` — add `cardBack: 'blue'` to each typed `Settings` literal (typecheck).
- `e2e/support/hand-records.ts` — add `cardBack: 'blue'` to the 6 literal default records (A-5).
- `e2e/default-speed.spec.ts`, `e2e/deck-colours.spec.ts`, `e2e/settings-save-failed.spec.ts`, `e2e/bot-banter.spec.ts`, `e2e/auto-open-review.spec.ts`, `e2e/bot-banter-replay.spec.ts`, `e2e/opponent-styles.spec.ts`, `e2e/settings-save-held.spec.ts` — add `cardBack: 'blue'` to the `DEFAULTS` constant.

Before the build gate the builder runs `npm run typecheck`, `npm test` and `npm run e2e`. Any other test that
compares a whole record the app created or wrote gets the same one-line `cardBack: 'blue'` edit and nothing more.
Its intent must not change.

### Components, interfaces and data
- `src/table/settings.ts`
  - `export type CardBackSetting = 'logo' | 'blue';`
  - `Settings` gains `/** REQ-101 */ readonly cardBack: CardBackSetting;` (last field).
  - `DEFAULT_SETTINGS` gains `cardBack: 'blue'` (still frozen).
  - `parseSettings(value)` returns 6 fields. The doc comment changes to "a copy of `value`'s settings fields".
- `src/ui/cards/PlayingCard.tsx`
  - `export const CardBackContext = createContext<CardBackChoice>('blue');`
  - `CardBackProps.back` doc: "Overrides CardBackContext". `CardBack({ size = 'standard', back })` computes
    `const choice = back ?? useContext(CardBackContext)`. The hook must be called unconditionally:
    `const contextBack = useContext(CardBackContext); const choice = back ?? contextBack;`. `choice` replaces
    `back` in the render, including `data-back`.
- `src/ui/settings/SettingsScreen.tsx`
  - `export function cardBackOf(settings: Settings | undefined): CardBackChoice` returns
    `(settings ?? DEFAULT_SETTINGS).cardBack`.
- `src/ui/App.tsx`
  - Root render:
    `<DeckColoursContext.Provider value={deckColoursOf(settings)}><CardBackContext.Provider value={cardBackOf(settings)}>{content}</CardBackContext.Provider></DeckColoursContext.Provider>`
    (Prettier decides the line breaks).
- Stored record (IndexedDB `tlh-trainer` v6, store `settings`, key `'settings'`). New records:
  `{ defaultSpeed, autoOpenReview, showOpponentStyles, fourColourDeck, botBanter, cardBack }`. Old records may
  lack `cardBack`.

### Rules and algorithms
- `parseSettings`, after the existing checks, in this order:
  1. `const { cardBack } = record;`
  2. If `cardBack === undefined`, use `'blue'`.
  3. Else, if `cardBack !== 'logo' && cardBack !== 'blue'`, throw `RangeError('Invalid settings: cardBack')`.
- Examples:
  - `{ defaultSpeed: 'realistic', autoOpenReview: false, showOpponentStyles: true, fourColourDeck: true, botBanter: true }`
    → the same five values plus `cardBack: 'blue'`.
  - `{ ...DEFAULT_SETTINGS, cardBack: 'logo' }` → `cardBack: 'logo'`.
  - `{ ...DEFAULT_SETTINGS, cardBack: undefined }` → `cardBack: 'blue'` (A-1).
  - `{ ...DEFAULT_SETTINGS, cardBack: 'green' }`, `null`, `'Blue'`, `1` → `RangeError('Invalid settings: cardBack')`.
  - A record missing `autoOpenReview` is still rejected with `Invalid settings: autoOpenReview`. Only `cardBack`
    may be missing.
  - `{ ...DEFAULT_SETTINGS, defaultSpeed: 'fast', cardBack: 'purple' }` → `Invalid settings: defaultSpeed`
    (first bad field).
- Reading never writes. An old record stays 5-field in IndexedDB until the next `writeSettings`, which stores
  all 6 fields.
- The face-down card choice is `back` prop ?? `CardBackContext` ?? `'blue'`.

### Error handling and configuration
- `RangeError('Invalid settings: cardBack')` as above. It is handled by the existing App fallback (log
  `Settings could not be read`, use `DEFAULT_SETTINGS`). No new user-visible text.
- Default: `'blue'` (REQ-101.5).

## 6. Behaviour specification

### SPEC-01: Fresh install stores and draws Blue
- Verifies: AC#1
- Behaviour: Given a new `fake-indexeddb` factory, When `openHandStore(factory)` first opens the database, Then
  the raw record under `'settings'` equals `{ defaultSpeed: 'rapid', autoOpenReview: true,
  showOpponentStyles: true, fourColourDeck: false, botBanter: true, cardBack: 'blue' }`, `readSettings()`
  resolves with `cardBack: 'blue'`, and `cardBackOf(<that result>)` is `'blue'`.
- Verification: acceptance `tests/storage/settings-card-back.test.ts::a fresh install stores Card back Blue`

### SPEC-02: Old record without a card back loads as Blue and keeps its values
- Verifies: AC#3
- Behaviour: Given the raw record `{ defaultSpeed: 'realistic', autoOpenReview: false, showOpponentStyles:
  true, fourColourDeck: true, botBanter: true }` (no `cardBack`), When `parseSettings` reads it, Then it returns
  exactly `{ defaultSpeed: 'realistic', autoOpenReview: false, showOpponentStyles: true, fourColourDeck: true,
  botBanter: true, cardBack: 'blue' }`. The same holds for an all-flipped old record (`'rapid'`, `true`,
  `false`, `false`, `false`), so every stored value is kept. A record with `cardBack: undefined` also reads as
  `'blue'`. A record missing any of the five original fields is still rejected naming that field.
- Verification: unit `tests/table/settings.test.ts::parseSettings reads a missing cardBack as blue and keeps every other value`

### SPEC-03: Invalid card back values are rejected
- Verifies: AC#3
- Behaviour: Given `{ ...DEFAULT_SETTINGS, cardBack: v }` for v in `'green'`, `'red'`, `'Blue'`, `''`, `null`,
  `1`, `true`, When `parseSettings` runs, Then it throws `RangeError('Invalid settings: cardBack')`. Given both
  a bad `defaultSpeed` and a bad `cardBack`, it names `defaultSpeed`. `parseSettings({ ...DEFAULT_SETTINGS,
  cardBack: 'logo' })` returns `cardBack: 'logo'`. `DEFAULT_SETTINGS` equals the 6-field default and is frozen.
- Verification: unit `tests/table/settings.test.ts::parseSettings accepts valid settings and names the first bad field`

### SPEC-04: Old stored record loads through the store as Blue, unchanged on disk
- Verifies: AC#3
- Behaviour: Given a v6 database whose `'settings'` record is the 5-field old record from SPEC-02, When a new
  `openHandStore(factory).readSettings()` runs, Then it resolves with that record plus `cardBack: 'blue'`, and the
  raw stored record is still exactly the 5-field object (reading writes nothing). When
  `writeSettings({ ...<result>, botBanter: false })` then runs, the raw record holds all 6 fields with
  `cardBack: 'blue'`.
- Verification: acceptance `tests/storage/settings-card-back.test.ts::an old record without a card back loads as Blue and keeps its values`

### SPEC-05: Reset data returns Card back to Blue
- Verifies: AC#2
- Behaviour: Given a store where `writeSettings({ ...DEFAULT_SETTINGS, cardBack: 'logo' })` succeeded and
  `readSettings()` resolves `cardBack: 'logo'`, When `deleteAllData()` resolves, Then `readSettings()` resolves
  `DEFAULT_SETTINGS` with `cardBack: 'blue'`, and `cardBackOf` of it is `'blue'`. App's `resetAllData` sets
  `DEFAULT_SETTINGS` (`src/ui/App.tsx:550-551`), which SPEC-08 ties to the provider.
- Verification: acceptance `tests/storage/settings-card-back.test.ts::Reset data turns a Logo card back into Blue`

### SPEC-06: Every face-down card follows the stored card back
- Verifies: AC#1, AC#2
- Behaviour: Given `TableView` rendered for each of `PREFLOP`, `SHOWDOWN` and `TEN_SEAT_FLOP` inside
  `<CardBackContext.Provider value={cardBackOf(s)}>`: When `s` is `DEFAULT_SETTINGS`, `undefined` (loading) or
  an old 5-field record passed through `parseSettings`, Then every face-down `<svg data-card="back">` has
  `data-back="blue"` and a `data-part="lattice"` path, and there is at least one. When `s` is
  `{ ...DEFAULT_SETTINGS, cardBack: 'logo' }`, Then every one has `data-back="logo"` and no lattice. Rendered with
  no provider at all, Then they are Blue (context default). An explicit `back` prop overrides the context:
  `<CardBack back="logo" />` inside a `'blue'` provider is logo.
- Verification: acceptance `tests/ui/card-back-setting.acceptance.test.tsx::every face-down card draws the stored card back`

### SPEC-07: Logo choice draws the v1.0.0 logo back unchanged
- Verifies: AC#4
- Behaviour: Given `TableView` for `PREFLOP` inside a `'logo'` provider, When it renders, Then each face-down
  card's markup is byte-identical to `renderToStaticMarkup(<CardBack size="small" back="logo" />)`. That markup
  holds exactly one `<image data-part="logo">` whose `href` is the logo asset URL and the red frame `rect`
  (`stroke` = `BACK_FRAME`), the existing v1.0.0 art (TASK-14.1 D-3). The logo pixels themselves stay guarded by
  the unchanged `card-back-*` visual baselines in `e2e/cards.visual.spec.ts`.
- Verification: acceptance `tests/ui/card-back-setting.acceptance.test.tsx::a Logo setting draws the v1.0.0 logo back unchanged`

### SPEC-08: The App root provides the stored card back to every face-down card
- Verifies: AC#1, AC#2, AC#4
- Behaviour: Given the sources under `src/ui` outside `src/ui/cards`, When scanned for `<CardBack` elements,
  Then there is at least one and none passes a `back=` prop. `src/ui/App.tsx` contains
  `<CardBackContext.Provider value={cardBackOf(settings)}>`, so the launch read, Reset data (`DEFAULT_SETTINGS`)
  and the loading state all reach every face-down card.
- Verification: acceptance `tests/ui/card-back-setting.acceptance.test.tsx::every CardBack in the app reads the App root context`

### SPEC-09: Real launch with an old stored record (one e2e journey)
- Verifies: AC#1, AC#3, DoD#4
- Behaviour: Given the page has loaded once and the `settings` record is replaced via `seedStoredEntries` with
  the 5-field old record `{ defaultSpeed: 'realistic', autoOpenReview: false, showOpponentStyles: true,
  fourColourDeck: true, botBanter: true }`, When the page reloads, Then:
  - Settings shows Default speed Realistic checked, Auto-open review unchecked, Four-colour checked, and Show
    opponent styles and Bot banter checked.
  - After New game → Start game and a dealt hand, every bot seat's face-down card has `data-back="blue"` and
    there is at least one.
  - The raw stored record read with `readStore('settings')` is still the 5-field record, so nothing was reset.
  - The journey runs in Chromium and WebKit, and axe reports zero serious or critical violations on the Table.
- Verification: acceptance `e2e/card-back-setting.spec.ts::an old settings record loads with Card back Blue and keeps its values`

### SPEC-10: No new network requests and no image download for Blue
- Verifies: DoD#5
- Behaviour: Given the SPEC-09 journey, When the page loads and the hand is dealt, Then every request recorded
  with `page.on('request')` is same-origin (`http://localhost:4173`). This change adds no asset, `fetch` or
  dependency (`package.json` unchanged).
- Verification: acceptance `e2e/card-back-setting.spec.ts::an old settings record loads with Card back Blue and keeps its values`

### SPEC-11: Lint, typecheck, tests and coverage pass
- Verifies: DoD#1, DoD#2, DoD#3
- Behaviour: Given the change, When the commands run, Then each exits 0 with zero errors and warnings, and the
  coverage thresholds in `vite.config.ts:34-37` hold (lines ≥ 70 overall, ≥ 90 for `src/table/**`).
- Verification: command `npm run lint && npm run typecheck && npm test`

### SPEC-12: Slow checks stay opt-in
- Verifies: DoD#6
- Behaviour: Given the diff, When reviewed, Then no test is added to `test:slow` or `e2e:slow`, `package.json`
  is unchanged, and the new e2e test has no `TLH_SLOW_TESTS` gate. It is a short single journey (under 30 s per
  browser).
- Verification: command `git diff --stat main -- package.json` (empty output)

### SPEC-13: CI green and story documentation published
- Verifies: DoD#7, DoD#8
- Behaviour: Given the branch `doit/TASK-14.3` is pushed, When CI runs, Then every job passes, including Visual
  with unchanged baselines. The story documentation is published to Backlog.md by the orchestrator after the
  judge.
- Verification: manual `gh run list --branch doit/TASK-14.3 --limit 5` shows the latest CI and Visual runs as success; `backlog doc list --plain` lists the TASK-14.3 story doc

## 7. Edge cases
- Missing field (old record): SPEC-02, SPEC-04, SPEC-09.
- Field present but `undefined`: SPEC-02 (A-1).
- Invalid value (`null`, wrong case, `'green'`/`'red'` before TASK-14.5, wrong type): SPEC-03. App fallback is
  existing behaviour.
- Settings still loading: SPEC-06 (`cardBackOf(undefined)` → Blue).
- Reset data: SPEC-05, SPEC-08.
- Explicit `back` prop vs context (gallery): SPEC-06.
- Extra unknown fields: existing behaviour (dropped), unchanged and covered by `tests/table/settings.test.ts`.
- Concurrency: back-to-back writes are unchanged (`tests/storage/settings-write.test.ts`). N/A here.
- Rollback to an older app build that rejects a 6-field record: N/A. The old `parseSettings` ignores extra
  fields (`docs/storage/settings.md` "Extra fields are ignored"), so it reads a 6-field record fine.

## 8. Security considerations
- Trust boundary: the IndexedDB record (same-origin, but it may be corrupt or old). It is validated by
  `parseSettings` (SPEC-02, SPEC-03), and only `'logo'`/`'blue'` reach rendering.
- No authn/authz, secrets, injection surface, logging of personal data, randomness or new dependency. The
  privacy scan (`tests/privacy/personal-data.acceptance.test.ts:262-279`) picks up `Settings.cardBack`
  automatically, and the name is not personal-data text.

## 9. Non-functional
- No new network requests (SPEC-10, REQ-102.8).
- No measurable render cost: one extra context read per face-down card. No perf test added (slow checks
  opt-in).
- Visual baselines: none expected to change. The default stays Blue (TASK-14.1 baselines) and the gallery
  passes `back="logo"` explicitly. If Visual CI shows a diff, that is a defect, not a baseline update.

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run dev`, then open the app, start a cash game and check that the bot seats show the Blue back.
  For an old record, use the e2e journey: `npm run e2e -- e2e/card-back-setting.spec.ts`
- New tests (path → SPEC ids):
  - `tests/storage/settings-card-back.test.ts` → SPEC-01, SPEC-04, SPEC-05
  - `tests/table/settings.test.ts` (edited + new test) → SPEC-02, SPEC-03
  - `tests/ui/card-back-setting.acceptance.test.tsx` → SPEC-06, SPEC-07, SPEC-08
  - `e2e/card-back-setting.spec.ts` → SPEC-09, SPEC-10
  - Fixture edits listed in §5 keep the existing suite green and add no new behaviour.
- E2E scenario for the Judge: `npm run e2e -- e2e/card-back-setting.spec.ts e2e/deck-colours.spec.ts e2e/reset-data.spec.ts e2e/cards.visual.spec.ts`
  (the new journey, a settings round-trip that now stores `cardBack`, Reset data, and the unchanged logo/Blue
  baselines).

## 11. Open questions
- (Q-1: auto-accepted recommended, see qa.md)

## 12. Clarifications log
See `doit/TASK-14.3/qa.md`.
