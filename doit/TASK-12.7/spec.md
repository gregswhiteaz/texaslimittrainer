# Spec: TASK-12.7 — Switch to a four-colour deck

Status: READY (approved 2026-12-01)
Task: TASK-12.7 · Parent/epic: TASK-12 · Requirements: REQ-050 (050.4, 050.5) · Dream: limit-holdem-trainer

## 1. Summary
The Settings Display section gets a `Deck colours` group of two native radios, `Two-colour` (default) and
`Four-colour`. It writes the existing `fourColourDeck` field of the stored settings record, so the choice is saved
at once and kept across launches. App wraps every screen in `DeckColoursContext.Provider` with the saved choice, so
every `PlayingCard` (table seats, board, result lines and the Hand Review panel) draws in that mode. The control is
part of the shared `SettingsContent`, so it also appears in the Table's Settings overlay, and a change made there
redraws the cards of the hand in progress.

## 2. Scope
- In scope:
  - `SettingsScreen.tsx`: `withDeckColours` and `deckColoursOf` helpers, and the `Deck colours` fieldset as the
    first control of the Display section, before the styles checkbox. The overlay shows it through
    `SettingsContent`.
  - `App.tsx`: wrap the rendered screen in `<DeckColoursContext.Provider value={deckColoursOf(settings)}>`.
  - Tests, three locked-test edits (D-5), and docs.
- Not doing:
  - Any storage change. `fourColourDeck` is already in the record, the default record and `parseSettings`
    (`src/table/settings.ts:16,25,42,63`; `docs/storage/settings.md:34`). There is no DB version bump, no migration
    and no new field.
  - Changing card art, colours or `SUIT_COLOURS` (`src/ui/cards/card-art.ts:60-63`, TASK-3.5), `PlayingCard`'s
    `deck` prop, or the card gallery and its visual baselines (`e2e/support/card-gallery.tsx`, `e2e/cards.visual.spec.ts`).
  - Passing a `deck` prop at any call site. Every call site reads the context.
  - Other Settings controls (`Show amounts as`, reset TASK-12.4, banter).
  - New CSS. The fieldset reuses `.settings-choice` (`src/ui/styles.css:2175-2210`).
  - New timers on the Table, and engine, bots, advice, stats, storage or playtest changes.
- Scope budget: files=8, lines=560

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | While the launch read of settings is pending (and if it fails, `App.tsx:127-129`), cards draw two-colour (`DEFAULT_SETTINGS.fourColourDeck = false`). | yes | Same rule as `showOpponentStyles` / `autoOpenReview` (`App.tsx:518-519`). No card is on screen before settings load in practice. | Hold rendering until settings load. |
| A-2 | The provider sits in `App`, around the `switch` output, not in `AppRoot`. | yes | Settings state lives in `App` (`App.tsx:100`). `AppRoot` only shows splash, error and migration screens, which draw no cards. `App` is the root of every screen that draws cards. | Lift settings into `AppRoot`. |
| A-3 | A change in the overlay redraws the cards behind it at once (while it is still open), not only after Close. AC#4 is checked after Close. | yes | Context update re-renders every `PlayingCard`. Holding the old mode until Close would need extra state. | Defer the redraw until the overlay closes. |
| A-4 | AC#2 ("a club and a diamond on the table and in the Hand Review panel") is verified exactly with a rendered storyboard showdown (board K♠ 9♦ 4♣ 2♥ 7♣, `tests/support/table-scenarios.ts:54`) under the App's provider value. The browser test checks that every face drawn in the table and the review panel uses the four-colour paint for its own suit, and fails if no club or no diamond was seen in the hands it plays (pinned replay words make this deterministic). | yes | The real game's cards depend on the replay code. The fixture guarantees both suits. | Seed a stored hand with fixed cards (bigger fixture). |

## 3. Current system
- **Settings record.** `Settings.fourColourDeck: boolean` (REQ-050.4), default `false`, validated by
  `parseSettings` (`src/table/settings.ts:15-16, 25, 39-66`). **Codebase answer: no DB change is needed.**
- **Card rendering.** `PlayingCard` reads `DeckColoursContext` (default `'two-colour'`) unless a `deck` prop
  overrides it, and writes `data-deck={mode}` on the `<svg>`. The suit `<g data-part="suit">` has `fill` and the
  rank `<g data-part="rank">` has `stroke` set to `SUIT_COLOURS[mode][suit]` (`src/ui/cards/PlayingCard.tsx:29-62, 73-92`).
  Four-colour: clubs `#1D6B35`, diamonds `#1D4ED8`, hearts `#B42318`, spades `#111111`. Two-colour: hearts and
  diamonds `#B42318`, clubs and spades `#111111` (`src/ui/cards/card-art.ts:56-63`). The comment at
  `PlayingCard.tsx:29` names TASK-12.7 as the provider of the setting. **Codebase answer: "E03-S05 already renders
  both modes" holds; no art change.**
- **Every place cards are drawn** (grepped `PlayingCard` in `src`): `Table.tsx:261-262` (user's seat, group
  `Your cards`), `Table.tsx:341-342, 360-361` (result / shown cards), `Table.tsx:582` (group `Board`),
  `ReviewPanel.tsx:37` (`Your hole cards`), `:62-63` (shown cards), `:79` (`Community cards`). None passes `deck`.
  Only `e2e/support/card-gallery.tsx` and tests use the prop or their own provider.
- **App.** Holds `settings` (`App.tsx:100`), `changeSettings` shows a change at once, saves it and reverts on
  failure (`App.tsx:442-456`). The body is a `switch (screen.name)` with one `return` per screen
  (`App.tsx:457-575`). Table and the overlay get settings at `App.tsx:513-530`. The overlay freezes play while open
  (TASK-12.3), so the hand number cannot change between opening and closing it.
- **Settings UI.** `SettingsContent` renders Play (Default speed fieldset, auto-open checkbox), Display (styles
  checkbox) and Your data; both the screen and the overlay use it (`src/ui/settings/SettingsScreen.tsx:55-124`).
  Controls are disabled while `settings === undefined || onSettingsChange === undefined`. `withDefaultSpeed`
  (`:38-43`) and the Default speed fieldset (`:67-85`) are the pattern for a radio group.
- **Placement and copy (codebase answer).** The storyboard Settings screen
  (`dreams/limit-holdem-trainer/storyboards/Settings.dc.html:36-43`) shows the Display section starting with a
  fieldset, legend `Deck colours`, radios `Two-colour` (checked) and `Four-colour`. The task description uses the
  same words. The styles checkbox (TASK-12.2) is not in the storyboard; it stays after the new fieldset.
- **Tests run:** `npm test` (vitest + coverage; DOM tests opt in with `// @vitest-environment happy-dom`, e.g.
  `tests/ui/settings-events.acceptance.test.tsx:1`). `npx playwright test` runs Chromium and WebKit against the
  preview build.
- **Locked tests swept** (locked lists from `doit/*/state.json`; each file opened):
  | File | Owner | Pins | Effect of a `Deck colours` radio group first in Display |
  |---|---|---|---|
  | `e2e/settings.spec.ts` | TASK-12.1 (ext. 12.2, 12.5, 12.10, 11.15) | exact control list `:77-83` and Tab order `:88-93` | **breaks** → D-5 (1) |
  | `tests/ui/default-speed.acceptance.test.tsx` | TASK-12.5 | `occurrences(markup, '<input type="radio"')` = 2 on the whole screen `:42` | **breaks** (4 radios) → D-5 (2) |
  | `tests/ui/settings-events.acceptance.test.tsx` | TASK-12.5 | `input[type="radio"][value="realistic"]`, Display `input[type="checkbox"]` `:55-68` | unaffected (new values are `two-colour`/`four-colour`; Display still has one checkbox) |
  | `tests/ui/opponent-styles.acceptance.test.tsx` | TASK-12.2 | one checkbox in Display, toggle after Display heading `:80-89` | unaffected (radios, not checkboxes) |
  | `tests/ui/auto-open-review.acceptance.test.tsx` | TASK-12.6 | Play slice only | unaffected |
  | `tests/ui/settings-overlay.acceptance.test.tsx` | TASK-12.3 | section headings, default-speed radios, styles checkbox via unanchored `toMatch`, no `disabled` `:101-125`; loading overlay has exactly 4 `<input` elements, all disabled `:162-164` | **breaks** (6 inputs) → D-5 (3); `:101-125` unaffected |
  | `e2e/settings-overlay.spec.ts` | TASK-12.3 | Tab wrap ⊇ {close, radio:rapid, checkbox} and pair `checkbox>settings-dialog-close` `:240-267`; 44 px and dialog ≤ 1280×720 `:420-455` | unaffected (styles checkbox stays last; dialog scrolls, `max-height: calc(100vh - 32px)`, `styles.css:2220-2221`) |
  | `e2e/default-speed.spec.ts` | TASK-12.5 | radios inside group `Default speed`, Play region layout at 1280×720 `:116-240` | unaffected (new group has its own name, in Display) |
  | `e2e/auto-open-review.spec.ts`, `e2e/opponent-styles.spec.ts`, `e2e/settings-save-failed.spec.ts`, `e2e/settings-save-held.spec.ts`, `tests/ui/settings-save-failed.acceptance.test.tsx` | 12.6, 12.2, 12.11, 12.12, 12.11 | controls by accessible name; stored record `{ ...DEFAULTS, … }` | unaffected |
  | `tests/ui/settings.acceptance.test.tsx`, `tests/ui/home-settings.acceptance.test.tsx` | TASK-12.1 | section markup via `toContain` | unaffected |
  | `tests/ui/playing-card.acceptance.test.tsx`, `tests/ui/card-art.test.ts`, `e2e/cards.spec.ts`, `e2e/cards.visual.spec.ts` | TASK-3.5 (+3.20, 3.23, 3.25) | card art, prop/context precedence, gallery snapshots | unaffected (gallery sets its own provider/prop) |
  | `e2e/table.visual.spec.ts` | TASK-4.4 | table snapshot at default settings | unaffected (default stays two-colour) |
  | `tests/ui/screen-list.acceptance.test.ts`, `tests/ui/english-copy.acceptance.test.tsx` | TASK-2.15 / 3.19 | screens list, Table copy | unaffected (no new screen, no Table copy) |
  | Realistic-pace / speed-choice / table-speed tests | TASK-3.18 / 2.11 / 3.15 | Table timers | unaffected (no new timer) |
- Existing code to reuse:
  - `src/ui/settings/SettingsScreen.tsx` `withDefaultSpeed` and the Default speed fieldset → the pattern for
    `withDeckColours` and the `Deck colours` fieldset (same `.settings-choice` markup and CSS).
  - `src/ui/cards/PlayingCard.tsx` `DeckColoursContext`, `DeckColours` type → used as is.
  - `src/ui/cards/card-art.ts` `SUIT_COLOURS`, `SUIT_NAMES` → expected colours in the unit test.
  - `tests/support/table-scenarios.ts` `SHOWDOWN` and the `openReview` pattern of
    `tests/ui/review-shown.acceptance.test.tsx:29-38` → a table plus open review panel to render.
  - e2e: `installPausedClock`, `runUntil`, `runUntilMyTurn`, `axeWithPausedClock` (`e2e/support/paused-clock.ts`),
    `stubReplayWords` (`e2e/support/table-harness-bundle.ts`), `readStore`, `advanceToHand`, `headerHand`
    (`e2e/support/hand-records.ts`), `checkOrCall`, `enabledActions`, `handOver`, `header`, `box`
    (`e2e/support/table-locators.ts`), and the `launch` / `openSettings` / `startGame` / `nextTurnOrResult` /
    `playToDecidedHand` patterns and `FONTS` from `e2e/auto-open-review.spec.ts:44-104`.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | The control is `<fieldset class="settings-choice"><legend>Deck colours</legend>` with two native radios `name="deck-colours"`, values `two-colour` and `four-colour`, labels exactly `Two-colour` and `Four-colour`, as the first control in Display, before the styles checkbox. | A checkbox "Four-colour deck"; after the styles checkbox. | Task text and storyboard give the copy, control type and place (§3). Before the styles checkbox keeps the overlay's last Tab stop unchanged. | no | n/a (copy from task/storyboard) |
| D-2 | Storage stays the boolean `fourColourDeck`. `deckColoursOf(settings)` maps `(settings ?? DEFAULT_SETTINGS).fourColourDeck` to `'four-colour'` / `'two-colour'`. `withDeckColours(settings, deck)` returns `settings && { ...settings, fourColourDeck: deck === 'four-colour' }`. | Store a `deckColours` string (DB/record change). | No persisted format change. Same tested pattern as `withDefaultSpeed`. | no | n/a |
| D-3 | App returns `<DeckColoursContext.Provider value={deckColoursOf(settings)}>{screen element}</DeckColoursContext.Provider>` for every screen. The existing `switch` moves into a local function or expression; its cases are unchanged. | Provider only around `TableScreen`; `deck` prop threaded to Table and ReviewPanel. | AC#5 asks for the context at the app root. Context propagation reaches every card, including the review panel, with no prop threading, and redraws the current hand when settings change. | no | n/a |
| D-4 | No call site passes `deck`. A unit test scans `src/ui/**/*.tsx` (except `src/ui/cards/`) and fails if a `<PlayingCard` element has a `deck=` attribute. | No guard. | Keeps "every PlayingCard reads the saved choice" (AC#5) true for future call sites. | no | n/a |
| D-5 | Locked tests from earlier tasks that the build must edit, and no others (§3 table): **(1)** `e2e/settings.spec.ts` (owner TASK-12.1): the expected control list at lines 77-83 becomes `['← Home', 'Rapid', 'Realistic', 'Open the hand review panel after every hand', 'Two-colour', 'Four-colour', 'Show opponent styles at the table']`, and the Tab order at lines 88-93 becomes `['← Home', 'Rapid', 'Open the hand review panel after every hand', 'Two-colour', 'Show opponent styles at the table']`. **(2)** `tests/ui/default-speed.acceptance.test.tsx` (owner TASK-12.5): line 42 `expect(occurrences(markup, '<input type="radio"')).toBe(2);` becomes `expect(occurrences(markup, '<input type="radio" name="default-speed"')).toBe(2);`. **(3)** `tests/ui/settings-overlay.acceptance.test.tsx` (owner TASK-12.3): line 163 `expect(inputs).toHaveLength(4);` becomes `expect(inputs).toHaveLength(6);` (the two Deck colours radios); the check that every input has `disabled=""` (line 164) is unchanged. No assertion is removed. | Make the deck control a `<select>` (still breaks (1) and (3), contradicts storyboard). | Each edit keeps the original intent (every control and the Tab order of the screen; exactly two Default speed radios; every overlay input disabled while loading) and adds the new control. | yes | user (Q-1, auto-accepted) |

## 5. Design

### Files to create / modify
- `src/ui/settings/SettingsScreen.tsx` — `withDeckColours`, `deckColoursOf`, and the `Deck colours` fieldset first in Display (D-1, D-2).
- `src/ui/App.tsx` — wrap every screen in `DeckColoursContext.Provider` (D-3).
- `tests/ui/deck-colours.acceptance.test.tsx` — new, happy-dom (SPEC-01, SPEC-02, SPEC-03, SPEC-04).
- `e2e/deck-colours.spec.ts` — new (SPEC-05 … SPEC-08).
- `e2e/settings.spec.ts` — locked edit D-5 (1).
- `tests/ui/default-speed.acceptance.test.tsx` — locked edit D-5 (2).
- `tests/ui/settings-overlay.acceptance.test.tsx` — locked edit D-5 (3).
- `docs/ui/navigation.md` — a new paragraph "Display: Deck colours (TASK-12.7)" before the "Display: Show opponent
  styles" paragraph (line 45); the TASK-12.2 paragraph's "The Display section has one native checkbox" stays true
  (it has one checkbox) but gains "after the Deck colours group". The test list at the end of the file gains the new tests.

### Components, interfaces and data
```ts
// src/ui/settings/SettingsScreen.tsx
import type { DeckColours } from '../cards/card-art';
/** The deck mode the saved settings ask for; two-colour while settings are still loading. */
export function deckColoursOf(settings: Settings | undefined): DeckColours;
// (settings ?? DEFAULT_SETTINGS).fourColourDeck ? 'four-colour' : 'two-colour'

/** The record after Deck colours changes; undefined (no change) while settings are still loading. */
export function withDeckColours(settings: Settings | undefined, deck: DeckColours): Settings | undefined;
// settings && { ...settings, fourColourDeck: deck === 'four-colour' }
```
Display section markup, right after the Display heading and before the styles `<label class="settings-toggle">`:
```html
<fieldset class="settings-choice"><legend>Deck colours</legend>
  <label><input type="radio" name="deck-colours" [disabled=""] [checked=""] value="two-colour"/>Two-colour</label>
  <label><input type="radio" name="deck-colours" [disabled=""] [checked=""] value="four-colour"/>Four-colour</label>
</fieldset>
```
`checked` = `deckColoursOf(settings) === value`. `disabled` = `settings === undefined || onSettingsChange === undefined`.
`onChange` → `withDeckColours(settings, value)`, then `onSettingsChange` if defined. The values and labels come
from one `const DECK_COLOURS = [['two-colour', 'Two-colour'], ['four-colour', 'Four-colour']] as const` mapped like `SPEEDS`.

```tsx
// src/ui/App.tsx — every screen
return (
  <DeckColoursContext.Provider value={deckColoursOf(settings)}>{content}</DeckColoursContext.Provider>
);
```

### Rules and algorithms
- `fourColourDeck: false` ↔ `Two-colour` checked ↔ provider `'two-colour'`. `true` ↔ `Four-colour` ↔ `'four-colour'`.
- Worked example (AC#4): hand 3, user to act on the flop, hole cards `Ah 9s`, board `Ks 9d 4c`, all `data-deck="two-colour"`.
  The user opens the overlay, picks Four-colour: `changeSettings({ ...S, fourColourDeck: true })` → `setSettings` →
  App re-renders → provider `'four-colour'` → every `PlayingCard` re-renders: `9d` suit fill `#1D4ED8`, `4c` `#1D6B35`.
  Close: header still `Hand #3`, the same five cards, all `data-deck="four-colour"`. The save runs in the background.
- A failed save reverts `settings` (TASK-12.11), so the provider and the cards go back to the stored mode.

### Error handling and configuration
- Save failure: the existing revert and alert (`App.tsx:442-456`). Nothing new.
- Default two-colour (`DEFAULT_SETTINGS.fourColourDeck = false`). Stored records from earlier builds already have
  the field (hand-store migration seeds a copy of `DEFAULT_SETTINGS`).
- No new dependency, configuration, storage or network request.

## 6. Behaviour specification

### SPEC-01: The Deck colours group's markup and default
- Verifies: AC#1, DoD#1
- Behaviour: Given `SettingsScreen` rendered (`renderToString`) with `DEFAULT_SETTINGS` and a handler, Then the
  Display section (between `<h2 id="settings-display">Display</h2>` and `<h2 id="settings-data">`) contains exactly
  one `<fieldset class="settings-choice"><legend>Deck colours</legend>`, placed before the
  `Show opponent styles at the table` label, with exactly two radios in order: `name="deck-colours"`
  `value="two-colour"` with `checked=""` and label `Two-colour`; `value="four-colour"` without `checked` and label
  `Four-colour`. With `{ ...DEFAULT_SETTINGS, fourColourDeck: true }` only `four-colour` is checked. With `settings`
  undefined both radios have `disabled=""` and `two-colour` is checked. `SettingsDialog` with `DEFAULT_SETTINGS`
  contains the same fieldset inside the `h3` Display section. `DEFAULT_SETTINGS.fourColourDeck` is `false` and
  `deckColoursOf(undefined)` is `'two-colour'`.
- Verification: acceptance `tests/ui/deck-colours.acceptance.test.tsx::Display offers Deck colours with Two-colour selected by default on the screen and in the overlay`

### SPEC-02: Choosing a deck sends the merged record, never while loading
- Verifies: AC#3, DoD#1
- Behaviour: Given `SettingsScreen` mounted in happy-dom with settings `S` (`defaultSpeed: 'realistic'`,
  `autoOpenReview: false`, `showOpponentStyles: false`, `fourColourDeck: false`, `botBanter: false`) and a spy,
  When the `four-colour` radio is clicked, Then the spy is called once with `{ ...S, fourColourDeck: true }`. Given
  `{ ...S, fourColourDeck: true }`, clicking `two-colour` → `{ ...S, fourColourDeck: false }`. Given settings
  undefined, clicking either radio calls nothing. `withDeckColours(undefined, 'four-colour')` is `undefined`, and
  `withDeckColours(S, 'four-colour')` is a new object, leaving `S` unchanged.
  `deckColoursOf({ ...S, fourColourDeck: true })` is `'four-colour'`.
- Verification: acceptance `tests/ui/deck-colours.acceptance.test.tsx::choosing a deck sends the whole record with only fourColourDeck changed and nothing while loading`

### SPEC-03: The provider value colours the table and the review panel
- Verifies: AC#2, AC#5, DoD#1
- Behaviour: Given the storyboard `SHOWDOWN` table with its review open (`TableView` with
  `review = { entries: storedReviewEntries(hand, …), open: true }`, as in `tests/ui/review-shown.acceptance.test.tsx`),
  rendered inside `<DeckColoursContext.Provider value={deckColoursOf({ ...DEFAULT_SETTINGS, fourColourDeck: true })}>`,
  Then every face `<svg … data-card="xx">` (not `back`) has `data-deck="four-colour"`; in the `Board` group and in
  the review panel `<aside>`, a club (`data-suit="clubs"`, e.g. `4c`) has suit `fill="#1D6B35"` and a diamond
  (`data-suit="diamonds"`, e.g. `9d`) has `fill="#1D4ED8"`, and every face's suit fill equals
  `SUIT_COLOURS['four-colour'][suit]`. Rendered with `deckColoursOf(DEFAULT_SETTINGS)`, every face has
  `data-deck="two-colour"` and the club fill is `#111111`, the diamond `#B42318`.
- Verification: acceptance `tests/ui/deck-colours.acceptance.test.tsx::the saved deck colours every card on the table and in the review panel`

### SPEC-04: No card call site overrides the context
- Verifies: AC#5, DoD#1
- Behaviour: Given every `.tsx` file under `src/ui` except `src/ui/cards/`, When each `<PlayingCard` element's
  attributes (up to its closing `/>` or `>`) are read, Then none contains `deck=`, and at least 11 `<PlayingCard`
  elements are found (Table and ReviewPanel). `src/ui/App.tsx` contains `<DeckColoursContext.Provider value={deckColoursOf(settings)}>`.
- Verification: acceptance `tests/ui/deck-colours.acceptance.test.tsx::every PlayingCard in the app reads the deck from the App root context`

### SPEC-05: Fresh install shows Two-colour, keyboard-operable and 44 px
- Verifies: AC#1, DoD#7, DoD#8
- Behaviour: Given a fresh profile, When Settings is opened from Home, Then the `Display` region contains group
  `Deck colours` with radios named `Two-colour` (checked, enabled) and `Four-colour` (not checked); the stored
  settings are `[DEFAULTS]` with `fourColourDeck: false`. ArrowRight on the focused `Two-colour` checks and
  focuses `Four-colour` and the stored record polls to `{ ...DEFAULTS, fourColourDeck: true }`. At 1280×720 with
  the default fonts and the wide-font stand-in (`* { font-family: Verdana, "DejaVu Sans", sans-serif !important; }`)
  each radio is ≥ 44 × 44 CSS px, both labels lie inside the Display region, and the Display region has no
  horizontal overflow. axe reports no serious or critical violations. Every request goes to the app's own origin.
  Chromium and WebKit.
- Verification: acceptance `e2e/deck-colours.spec.ts::a fresh install shows Two-colour selected in the Display section`

### SPEC-06: Four-colour in Settings colours the table and the review panel
- Verifies: AC#2, AC#5, DoD#7
- Behaviour: Given a fresh profile, a paused clock and pinned replay words `[0x9e3779b9, 1, 2, 3]`, When the user
  checks `Four-colour` on the Settings screen (stored record polls to `{ ...DEFAULTS, fourColourDeck: true }`), goes
  ← Home, starts a New game with defaults and plays check-or-call until a hand with a user decision ends (auto-open
  on, so `complementary` `Hand #n review` opens; at most 5 hands), Then every face card (`svg[data-card]:not([data-card="back"])`)
  in the `Table` region and in the review panel has `data-deck="four-colour"`, and each one's computed suit fill
  (`getComputedStyle(g[data-part="suit"]).fill`) is `rgb(29, 107, 53)` for clubs, `rgb(29, 78, 216)` for diamonds,
  `rgb(180, 35, 24)` for hearts and `rgb(17, 17, 17)` for spades. Across the faces checked in the hands played, at
  least one club and one diamond were seen (keep playing decided hands, up to 5, until both are seen). axe on the
  table with the panel open reports no serious or critical violations.
- Verification: acceptance `e2e/deck-colours.spec.ts::with Four-colour chosen in settings the table and the review panel draw four colours`

### SPEC-07: The choice is kept after relaunch
- Verifies: AC#3
- Behaviour: Given `Four-colour` was chosen on the Settings screen and the stored record shows
  `fourColourDeck: true`, When the page is reloaded and Settings is opened, Then `Four-colour` is checked and enabled
  and the stored record still equals `{ ...DEFAULTS, fourColourDeck: true }`; and When a New game is started and the
  user is to act, Then both cards in the `Your cards` group have `data-deck="four-colour"` with the four-colour
  computed fill for their suits.
- Verification: acceptance `e2e/deck-colours.spec.ts::Four-colour is kept after a relaunch and the next game draws four colours`

### SPEC-08: Four-colour in the overlay mid-hand redraws the same hand
- Verifies: AC#4, AC#5
- Behaviour: Given a fresh profile (two-colour), a paused clock and the pinned replay words, a New game with
  defaults, and play by check-or-call until it is the user's turn with at least 3 cards in the `Board` group (at most
  5 hands), with hand number `n` read from the header and the `data-card` lists of `Your cards` and `Board` recorded,
  all `data-deck="two-colour"`, When the user opens the header Settings control, checks `Four-colour` in the
  `dialog` named `Settings` and closes it with `Close`, Then the header still shows `Hand #n`, the `Your cards` and
  `Board` groups show the same `data-card` lists, every one of those cards has `data-deck="four-colour"` and the
  four-colour computed fill for its suit, and the stored record equals `{ ...DEFAULTS, fourColourDeck: true }`.
- Verification: acceptance `e2e/deck-colours.spec.ts::choosing Four-colour in the overlay during a hand redraws that hand's cards`

### SPEC-09: Existing Settings and card tests still pass
- Verifies: AC#1, DoD#1, DoD#2
- Behaviour: Every Settings and card test listed in §3 passes, with only the D-5 edits.
- Verification: command `npx playwright test e2e/settings.spec.ts e2e/settings-overlay.spec.ts e2e/default-speed.spec.ts e2e/opponent-styles.spec.ts e2e/auto-open-review.spec.ts e2e/cards.spec.ts && npx vitest run tests/ui/settings-events.acceptance.test.tsx tests/ui/opponent-styles.acceptance.test.tsx tests/ui/default-speed.acceptance.test.tsx tests/ui/settings-overlay.acceptance.test.tsx tests/ui/settings.acceptance.test.tsx tests/ui/auto-open-review.acceptance.test.tsx tests/ui/playing-card.acceptance.test.tsx tests/ui/card-art.test.ts`

### SPEC-10: Project checks
- Verifies: DoD#2, DoD#3, DoD#4, DoD#5, DoD#6, DoD#10
- Behaviour: `npm run lint`, `npm run typecheck` and `npm test` pass with zero errors and coverage thresholds hold.
  The golden-spot suite passes 100%. No file under `src/engine`, `src/bots`, `src/advice`, `src/stats`,
  `src/playtest`, `src/storage` or `src/table` changes, so layering (DoD#5) and the playtest (DoD#6) are unchanged
  by construction and there is no DB version change. Card art and the unaffected locked tests are untouched. CI is
  green on the branch.
- Verification: command `npm run lint && npm run typecheck && npm test && git diff --quiet main -- src/engine src/bots src/advice src/stats src/playtest src/storage src/table src/ui/cards e2e/settings-overlay.spec.ts tests/ui/settings-events.acceptance.test.tsx tests/ui/opponent-styles.acceptance.test.tsx e2e/cards.visual.spec.ts e2e/table.visual.spec.ts`

### SPEC-11: No new network requests, not strategy content, no new screen
- Verifies: DoD#8, DoD#9, DoD#12
- Behaviour: SPEC-05 asserts all requests are same-origin (DoD#8). No chart, range or golden spot is added
  (DoD#9 N/A). No screen or dialog is added (DoD#12 N/A).
- Verification: acceptance `e2e/deck-colours.spec.ts::a fresh install shows Two-colour selected in the Display section`

### SPEC-12: Story documentation
- Verifies: DoD#11
- Behaviour: `docs/ui/navigation.md` is updated as in §5 and the story doc is published to Backlog.md in the docs stage.
- Verification: manual `grep -n "Deck colours" docs/ui/navigation.md` finds the new paragraph; `backlog doc list --plain` shows the TASK-12.7 doc.

## 7. Edge cases
- Settings still loading at launch: radios disabled (SPEC-01, SPEC-02); cards two-colour (A-1).
- Save failure: existing revert and alert (TASK-12.11); provider follows the reverted record. Nothing new.
- Change while the overlay is open: cards behind redraw at once (A-3); play is frozen, so the hand cannot change (SPEC-08).
- Change on the Settings screen with a paused session: the next Table shown reads the context (SPEC-07 covers a new game; resume uses the same render path).
- Card backs: no suit colour; unchanged.
- Concurrency of saves: existing `createSettingsSaver` serialisation. N/A.

## 8. Security considerations
No new trust boundary. The only input is a choice between two fixed radio values, stored as a boolean validated by
`parseSettings`. No secrets, injection, sensitive logs, dependencies or randomness. N/A.

## 9. Non-functional
- Accessibility: native radio group with a legend, ≥ 44 × 44 px, one Tab stop, arrow keys change it, axe clean
  (SPEC-05). Colour is never the only suit signal: the suit symbol and `aria-label` (`… of clubs`) stay.
- Layout: fits 1280×720 with the wide-font stand-in (SPEC-05, REQ-060); the overlay already scrolls.
- Performance: a settings change re-renders cards once; no timers, no per-hand work. No speed checks, so nothing in the slow group.

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run dev`, then Home → Settings → Deck colours: Four-colour → ← Home → New game → Start game.
- New tests:
  - `tests/ui/deck-colours.acceptance.test.tsx` → SPEC-01, SPEC-02, SPEC-03, SPEC-04
  - `e2e/deck-colours.spec.ts` → SPEC-05, SPEC-06, SPEC-07, SPEC-08, SPEC-11
- Judge end-to-end scenario: on a fresh profile open Settings from Home: Deck colours shows Two-colour. Start a game
  and play to the flop: clubs and spades black, diamonds and hearts red. Open the header gear, choose Four-colour,
  close: the same hole cards and board now show clubs green and diamonds blue. Finish the hand: the review panel
  cards are four-colour too. Reload, open Settings: Four-colour is selected; start a game: cards are four-colour.
  Repeat in WebKit.

## 11. Open questions
- None. Q-1 (three locked-test edits, D-5) auto-accepted as recommended, including edit (3) added by the Spec Detective (qa.md).

## 12. Clarifications log
See `doit/TASK-12.7/qa.md`.
