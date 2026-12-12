# Spec: TASK-14.5 — Green and Red cross-hatch backs stay readable on the felt

Status: READY (approved 2026-12-12, autopilot; Q-1, Q-2 auto-accepted)
Task: TASK-14.5 · Parent/epic: TASK-14 · Requirements: REQ-102.1, REQ-102.2, REQ-102.3, REQ-102.7, REQ-102.8 (covers REQ-102) · Dream: tlh-fixes-and-prefs

## 1. Summary
The stored card back can now be Green or Red as well as Logo and Blue. Green and Red reuse the Blue lattice
exactly: the same white border, field inset, 10 x 10 diamond path and stroke. Only the field and line colours
change. `parseSettings` accepts `'green'` and `'red'`, so a stored Green or Red choice reaches every face-down
card through the existing `CardBackContext`. There is still no Settings control (TASK-14.2).

## 2. Scope
- In scope:
  - `src/ui/cards/card-art.ts`: `LatticeBack` gains `'green' | 'red'`; `LATTICE_COLOURS` gains their two
    colour sets.
  - `src/table/settings.ts`: `CardBackSetting` gains `'green' | 'red'`; `parseSettings` accepts them.
  - `tests/table/settings.test.ts`: drop `'green'`/`'red'` from the rejected values and assert that they are
    accepted.
  - New component acceptance test for Green and Red (AC#1 to AC#5) and one e2e journey (stored Green, table
    dealt, no image request, axe).
  - Card gallery gains `card-back-green` and `card-back-red` sections; `e2e/cards.visual.spec.ts` snapshots
    them (new baselines, §9).
  - `docs/storage/settings.md`: the four `cardBack` values.
- Not doing:
  - No Settings picker, swatches or labels (TASK-14.2, TASK-14.4).
  - No change to the Blue or Logo art, the lattice geometry, `BACK_BORDER`, card sizes, the felt or seat colours.
  - No change to `CardBack`/`PlayingCard.tsx` rendering logic: it already looks up `LATTICE_COLOURS[choice]`
    (`src/ui/cards/PlayingCard.tsx:169-185`).
  - No IndexedDB version bump or migration (D-3 of TASK-14.3 still holds: no new field).
  - No edit to any acceptance test locked by TASK-14.1 or TASK-14.3.
  - No new package, script or slow test.
- Scope budget: files=16, lines=360   (8 source/test/doc files ≈ 360 lines: new acceptance test ≈ 190, new e2e
  ≈ 80, rest ≈ 90; plus 8 PNG baselines: 4 darwin from the builder, 4 linux added later by the orchestrator)

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | The stored values are lowercase `'green'` and `'red'`, like `'logo'`/`'blue'`, and `data-back` shows the same string. | yes | `src/table/settings.ts:8` already says "TASK-14.5 adds 'green' and 'red'". `docs/storage/settings.md:38-39` says the same. | `'Green'`/`'Red'` (breaks the existing convention) |
| A-2 | The one e2e journey uses Green only (the hard case on green felt). Red is covered in the component acceptance test, which renders the real `TableView` the same way. | yes | Lean CI rule: at most one e2e journey; the rendering path is identical for both colours. | Parametrise the e2e over Green and Red (doubles e2e time) |
| A-3 | The card gallery gets two new sections, `card-back-green` and `card-back-red`, each with a standard and a small back on the felt colour, exactly like `card-back-blue` (`e2e/support/card-gallery.tsx:57-64`). | yes | Matches the TASK-14.1 pattern, so both new arts get visual baselines. | One combined section (one baseline pair, but a colour change fails both) |
| A-4 | Linux baselines: the builder commits only the 4 new `*-darwin.png` files. After the build gate the orchestrator dispatches the Visual workflow with `update: true` on `doit/TASK-14.5` and commits the 4 `*-linux.png` files (TASK-14.1 A-5). | yes | Linux pixels can't be made on macOS; this is the established path. | none |
| A-5 | A Green or Red record read by an older build (TASK-14.3 or earlier) is invalid there. This is accepted and not handled. | yes | The app ships as one GitHub Pages build; nothing serves an older build to a user with a newer record. | Store an alias field (complexity for no real case) |

## 3. Current system
- `src/ui/cards/card-art.ts:14-25`: `LatticeBack = 'blue'`, `CardBackChoice = 'logo' | LatticeBack`,
  `BACK_BORDER = '#FFFFFF'`, `BACK_FIELD_INSET = 4`, `LATTICE = { columns: 10, rows: 10 }`,
  `LATTICE_STROKE_WIDTH = 1.2`, `LATTICE_COLOURS: Record<LatticeBack, { field; line }>` with
  `blue: { field: '#1F4E9C', line: '#8EB0E6' }`.
- `src/ui/cards/PlayingCard.tsx:143-188`: `CardBack` reads `back ?? useContext(CardBackContext)`. If the choice is
  `'logo'` it draws `LogoBackArt`; otherwise it draws border rect, field rect (`fill=LATTICE_COLOURS[choice].field`)
  and lattice path (`stroke=LATTICE_COLOURS[choice].line`), with `data-back={choice}`. It already handles any
  `LatticeBack` key, so adding keys is all the rendering change needed.
- `src/table/settings.ts:8-9`: `CardBackSetting = 'logo' | 'blue'`. `:65-68`: `parseSettings` defaults a
  missing `cardBack` to `'blue'` and rejects anything other than `'logo'`/`'blue'`.
- `src/ui/settings/SettingsScreen.tsx:73-75`: `cardBackOf(settings)` returns `settings.cardBack` typed as
  `CardBackChoice`, so tsc forces the two unions to grow together (TASK-14.3 D-3).
- `src/ui/App.tsx:708`: the App root provides `CardBackContext` from `cardBackOf(settings)`.
- Felt `#2f6b4f` and rail `#24543e` (`src/ui/styles.css:782,786`); seat box `#1a1d22` with border `#343a43`
  (`src/ui/styles.css:866-867`). Seat backs sit inside the seat box (`src/ui/styles.css:920-925`).
- `tests/table/settings.test.ts:44-47` lists `'green'` and `'red'` among rejected `cardBack` values. This is a
  unit test and is not locked by any task (locks: TASK-14.3 locks only `e2e/card-back-setting.spec.ts`,
  `tests/storage/settings-card-back.test.ts` and `tests/ui/card-back-setting.acceptance.test.tsx`; none asserts
  that green/red are rejected). It must change in this story.
- `e2e/cards.visual.spec.ts:20` loops over gallery sections; it runs on macOS and in the Linux Visual workflow
  (`:6-12`). Existing baselines `card-back-*` (logo) and `card-back-blue-*` must stay unchanged.
- Tests: Vitest (`npm test`, coverage) and Playwright (`npm run e2e`) in the Chromium and WebKit projects
  (`playwright.config.ts:16-18`).
- Existing code to reuse:
  - `tests/support/contrast.ts` → `contrastRatio(a, b)` (WCAG) for AC#4.
  - `tests/ui/card-back.acceptance.test.tsx:27-82` → pattern for `attr`, `backs`, `partTag`, `latticeOf`,
    `diamondsAcross`, `segmentKey` (copy into the new test; that file is locked and its helpers are not exported).
  - `tests/support/table-scenarios.ts` → `PREFLOP`, `FLOP_BET`, `TEN_SEAT_FLOP`, `SHOWDOWN` table states.
  - `src/ui/settings/SettingsScreen.tsx` `cardBackOf` + `CardBackContext.Provider` → render with a stored
    setting, as in `tests/ui/card-back-setting.acceptance.test.tsx:29-34`.
  - `e2e/card-back-setting.spec.ts` → e2e pattern: `installPausedClock`, `seedStoredEntries`, `advanceToHand`,
    `seatItems`, `axeWithPausedClock`, request recording.
  - `e2e/table-art.spec.ts:136-188` → image-request filter (`resourceType() === 'image'`; only the home logo
    `/assets/tlh-logo-*.jpg` is allowed).

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | Green colours: field and line hex values (answered in qa.md: recommended colours auto-accepted) | `#0F5132`/`#8FD3A8` (darker); a teal green | User-visible colour. The recommended field is darker and bluer than the felt `#2f6b4f`, the line/field contrast is 4.70:1 (Blue's is 3.62:1), and the white border to field is 9.11:1, so the edge stays crisp on green felt. | yes | pending (Q-1) |
| D-2 | Red colours: field and line hex values (answered in qa.md: recommended colours auto-accepted) | `#A3222B`/`#F0A0A5` (slightly brighter); a burgundy `#7A1220` | User-visible colour. The recommended pair matches Blue's lattice weight (line/field 3.70:1 against Blue's 3.62:1) and the white border to field is 7.97:1. It is a classic card-room red, distinct from the `#D7262E` logo frame. | yes | pending (Q-2) |
| D-3 | `parseSettings` checks `cardBack` against a module constant `CARD_BACKS = ['logo', 'blue', 'green', 'red'] as const` (with `CardBackSetting = (typeof CARD_BACKS)[number]`) instead of chained `!==` tests. | Four `!==` comparisons | One list for the type and the check; TASK-14.2 can reuse it for the picker order. | no | n/a |
| D-4 | AC#2 is checked by rendering Blue, Green and Red at the same size and asserting that the markup is identical once the colour values and `data-back` are replaced with placeholders. | Compare only the `d` attribute | This proves "only the colours differ" for every attribute, not only the path. | no | n/a |

## 5. Design

### Files to create / modify
- `src/ui/cards/card-art.ts` — `LatticeBack = 'blue' | 'green' | 'red'`; add `green` and `red` entries to `LATTICE_COLOURS`.
- `src/table/settings.ts` — `CARD_BACKS` constant, `CardBackSetting` derived from it, `parseSettings` accepts all four; update the `:8` comment.
- `tests/table/settings.test.ts` — remove `'green'`, `'red'` from the rejected list (`:44`), add `'GREEN'`, `'purple'` in their place, and assert that `parseSettings({ ...d, cardBack: 'green' | 'red' })` keeps the value.
- `tests/ui/card-back-colours.acceptance.test.tsx` — new: SPEC-01 to SPEC-05.
- `e2e/card-back-colours.spec.ts` — new: the one e2e journey (SPEC-06).
- `e2e/support/card-gallery.tsx` — add `card-back-green` and `card-back-red` sections (A-3).
- `e2e/cards.visual.spec.ts` — add `'card-back-green'`, `'card-back-red'` to the section list (`:20`).
- `docs/storage/settings.md` — `cardBack` type row `'logo' | 'blue' | 'green' | 'red'` (`:36`); replace the "TASK-14.5 adds" sentence (`:38-39`) and the `'green'` invalid example (`:49`).
- `e2e/cards.visual.spec.ts-snapshots/card-back-green-{chromium,webkit}-darwin.png`, `card-back-red-{chromium,webkit}-darwin.png` — 4 new baselines from the builder (macOS).
- `e2e/cards.visual.spec.ts-snapshots/card-back-green-{chromium,webkit}-linux.png`, `card-back-red-{chromium,webkit}-linux.png` — 4 new baselines committed later by the orchestrator (A-4); the builder does not create them.

### Components, interfaces and data
- `src/ui/cards/card-art.ts`
  - `export type LatticeBack = 'blue' | 'green' | 'red';` (`CardBackChoice` follows automatically.)
  - `LATTICE_COLOURS = { blue: {...unchanged}, green: { field: <Q-1 field>, line: <Q-1 line> }, red: { field: <Q-2 field>, line: <Q-2 line> } }`.
    Hex strings are uppercase `#RRGGBB`, like Blue.
- `src/table/settings.ts`
  - `export const CARD_BACKS = ['logo', 'blue', 'green', 'red'] as const;`
  - `export type CardBackSetting = (typeof CARD_BACKS)[number];`
  - `parseSettings`: `const { cardBack = 'blue' } = record; if (!(CARD_BACKS as readonly unknown[]).includes(cardBack)) throw new RangeError('Invalid settings: cardBack');`
    The return is typed by a cast or a type guard. Order of field checks and error messages are unchanged.
- Stored record: unchanged shape (6 fields). `cardBack` may now also be `'green'` or `'red'`.

### Rules and algorithms
- Invariants for every lattice colour set `c` (checked in SPEC-02 and SPEC-04):
  - `luminance(c.line) > luminance(c.field)` (lighter lines, REQ-102.1).
  - `contrastRatio(BACK_BORDER, c.field) >= 3` (the white border is visibly distinct from the field).
  - The three field colours are pairwise different, and the Green field differs from the felt `#2f6b4f`.
- Border vs surroundings (REQ-102.7): `contrastRatio('#FFFFFF', x) >= 3` for x in felt `#2f6b4f` (6.29),
  rail `#24543e` (8.70) and seat box `#1a1d22` (16.90). The border is the same `BACK_BORDER` for all colours, so
  this holds for Green and Red by construction. The test asserts it against each rendered back's `border` fill.

### Error handling and configuration
- An invalid `cardBack` (e.g. `'GREEN'`, `'purple'`, `null`, `1`) still throws `RangeError('Invalid settings: cardBack')`.
- A missing `cardBack` still reads as `'blue'`.

## 6. Behaviour specification

### SPEC-01: Green and Red backs on every opponent's face-down card
- Verifies: AC#1, DoD#1
- Behaviour: Given `CardBackContext` is provided from `cardBackOf({ ...DEFAULT_SETTINGS, cardBack: 'green' })`
  (then `'red'`), When `TableView` renders `PREFLOP`, `FLOP_BET` and `TEN_SEAT_FLOP`, Then there is at least one
  face-down card. Every face-down card has `data-back="green"` (then `"red"`) and a `border` rect at x=0, y=0,
  60 x 84 with fill `#FFFFFF`. Its `field` rect is at [4, 4, 52, 76] with fill `LATTICE_COLOURS.green.field`
  (then red), equal to the approved Q-1 (Q-2) hex. Its `lattice` path has stroke `LATTICE_COLOURS.green.line`
  (then red), whose luminance is greater than the field's. No `data-part="logo"` or `<image` appears.
- Verification: acceptance `tests/ui/card-back-colours.acceptance.test.tsx::green and red backs are white-bordered lattices on every face-down card`

### SPEC-02: Same lattice for all three colours, 8 to 12 diamonds across
- Verifies: AC#2
- Behaviour: Given `<CardBack back={c} />` and `<CardBack size="small" back={c} />` for c in blue, green, red,
  When each markup has `data-back="c"` and its own field and line hex replaced with fixed placeholders, Then the
  three markups are identical at each size. The lattice of each counts 10 diamonds across at y=42 (within 8 to
  12), and every segment lies inside the field (x in [4, 56], y in [4, 80], tolerance 0.01). The three field
  colours are pairwise different, and so are the three line colours.
- Verification: acceptance `tests/ui/card-back-colours.acceptance.test.tsx::blue green and red share one lattice and differ only in colour`

### SPEC-03: Green and Red are mirror symmetric
- Verifies: AC#3
- Behaviour: Given `<CardBack back="green" />` and `<CardBack back="red" />`, When the lattice segments are
  mirrored left-right (x → 60 − x) and top-bottom (y → 84 − y), Then each sorted segment set equals the original.
  The border and field rects are centred on (30, 42) within 0.01.
- Verification: acceptance `tests/ui/card-back-colours.acceptance.test.tsx::green and red backs are mirror symmetric`

### SPEC-04: White border keeps 3:1 against the felt, including Green on green felt
- Verifies: AC#4
- Behaviour: Given the `.table-felt` `background-color` read from `src/ui/styles.css` (asserted `#2f6b4f`), the
  rail `#24543e` and the seat box `#1a1d22`, When the border fill of the rendered Green and Red backs (standard
  and small) is compared with each, Then `contrastRatio >= 3` for every pair. For each of the green and red
  field colours, `contrastRatio(border, field) >= 3`, and the green field is not `#2f6b4f`.
- Verification: acceptance `tests/ui/card-back-colours.acceptance.test.tsx::the white border contrasts 3 to 1 with the felt for green and red`

### SPEC-05: Green and Red backs are inline vector art with no image
- Verifies: AC#5, DoD#5
- Behaviour: Given `<CardBack back={c} size={s} />` for c in green, red and s in standard, small, When rendered,
  Then the root `<svg>` has `role="img"`, `aria-label="Face-down card"` and `data-back=c`. The markup contains
  none of `<image`, `href`, `url(`, `<text`, `<title`, `<desc`, and has no text content.
- Verification: acceptance `tests/ui/card-back-colours.acceptance.test.tsx::green and red backs load no image and keep the face-down name`

### SPEC-06: A stored Green back shows at the table with no image request (one e2e journey)
- Verifies: AC#1, AC#5, DoD#4, DoD#5
- Behaviour: Given a paused clock, the app launched, and the stored settings seeded as
  `{ ...defaults, cardBack: 'green' }` (all six fields) and the page reloaded, When the user starts a game with
  New game → Start game and hand 1 is dealt (`advanceToHand(page, 1, …)`), Then every `svg[data-card="back"]`
  in the seats has `data-back="green"` (count > 0). Each one's `[data-part="field"]` has fill
  `LATTICE_COLOURS.green.field` and its `[data-part="border"]` has fill `#FFFFFF`. None has an `image`
  descendant. `axeWithPausedClock` reports no serious or critical violations. Every recorded request has origin
  `http://localhost:4173`. Every request with `resourceType() === 'image'` has a pathname matching
  `^/assets/tlh-logo-[\w-]+\.jpg$` (the home-screen logo only). The stored settings still equal the seeded record.
  This runs in Chromium and WebKit.
- Verification: acceptance `e2e/card-back-colours.spec.ts::a stored Green card back draws on every opponent and loads no image`

### SPEC-07: parseSettings accepts Green and Red and still rejects other values
- Verifies: AC#1
- Behaviour: Given `parseSettings`, When it is given `{ ...DEFAULT_SETTINGS, cardBack: 'green' }` (then `'red'`),
  Then it returns the record with that `cardBack`. When it is given `cardBack` `'GREEN'`, `'purple'`, `'Blue'`,
  `''`, `null`, `1` or `true`, Then it throws `RangeError('Invalid settings: cardBack')`. A missing `cardBack`
  still reads as `'blue'` (existing test unchanged).
- Verification: unit `tests/table/settings.test.ts::parseSettings accepts valid settings and names the first bad field`

### SPEC-08: Visual baselines for Green and Red
- Verifies: AC#2, AC#3
- Behaviour: Given the gallery's new `card-back-green` and `card-back-red` sections, When
  `e2e/cards.visual.spec.ts` runs on macOS, Then they match the new darwin baselines, and the `faces-*`,
  `card-back` (logo) and `card-back-blue` baselines are unchanged. The Linux baselines are added later by the
  orchestrator (A-4); the build gate checks only darwin.
- Verification: command `npm run e2e -- e2e/cards.visual.spec.ts` (macOS, darwin baselines)

### SPEC-09: Lint, typecheck, tests and coverage
- Verifies: DoD#2, DoD#3
- Behaviour: Given the change, When the commands run, Then each exits 0 with zero errors and warnings, and the
  coverage thresholds in `vite.config.ts` hold.
- Verification: command `npm run lint && npm run typecheck && npm test`

### SPEC-10: Slow checks stay opt-in
- Verifies: DoD#6
- Behaviour: Given the diff, When reviewed, Then `package.json` is unchanged and the new e2e test has no
  `TLH_SLOW_TESTS` gate. It is a single short journey (under 30 s per browser).
- Verification: command `git diff --stat main -- package.json` (empty output)

### SPEC-11: CI green and story documentation published
- Verifies: DoD#7, DoD#8
- Behaviour: Given the branch `doit/TASK-14.5` with the 4 Linux baselines committed (A-4), When CI and Visual
  run, Then both pass. The orchestrator publishes the story documentation to Backlog.md after the judge.
- Verification: manual `gh run list --branch doit/TASK-14.5 --limit 5` shows the latest CI and Visual runs as success; `backlog doc list --plain` lists the TASK-14.5 story doc

## 7. Edge cases
- Small (seat) size vs standard: SPEC-02, SPEC-04, SPEC-05 cover both.
- Invalid or wrong-case value (`'GREEN'`, `'purple'`): SPEC-07.
- Missing `cardBack`: unchanged, still Blue (existing tests).
- Explicit `back` prop overriding context: unchanged behaviour (`tests/ui/card-back-setting.acceptance.test.tsx`).
- A Green/Red record opened by an older build: A-5 (accepted, N/A).
- Concurrency, permissions, dependency failure: N/A (pure render and validation change).

## 8. Security considerations
- Trust boundary: the stored IndexedDB record. `parseSettings` validates it against the closed `CARD_BACKS`
  list (SPEC-07). Only known keys index `LATTICE_COLOURS`.
- No new dependency, network request (SPEC-05, SPEC-06), secret, injection surface or randomness.

## 9. Non-functional
- No new network requests and no image download (REQ-102.8): SPEC-05, SPEC-06.
- Render cost unchanged (same path, different colour strings).
- Visual baselines: **4 new darwin** (`card-back-green-{chromium,webkit}-darwin.png`,
  `card-back-red-{chromium,webkit}-darwin.png`, builder) and **4 new linux** (same names `-linux.png`,
  orchestrator through the Visual workflow). No existing baseline changes: the table scenes default to Blue and the
  `card-back` section keeps `back="logo"`. A diff in any existing baseline is a defect.

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run e2e -- e2e/card-back-colours.spec.ts` (no Settings control exists yet, so the e2e
  journey seeds a stored Green record. Manually: `npm run dev`, set `cardBack: 'green'` in the IndexedDB
  `settings` record via devtools, reload and start a game.)
- New tests (path → SPEC ids):
  - `tests/ui/card-back-colours.acceptance.test.tsx` → SPEC-01, SPEC-02, SPEC-03, SPEC-04, SPEC-05
  - `e2e/card-back-colours.spec.ts` → SPEC-06
  - `tests/table/settings.test.ts` (edited) → SPEC-07
  - `e2e/cards.visual.spec.ts` + 4 darwin baselines → SPEC-08
  - Builder: `npm run e2e -- e2e/cards.visual.spec.ts --update-snapshots=all` on macOS, then confirm via
    `git status` that only the 4 new darwin PNGs were added and no existing PNG changed.
- E2E scenario for the Judge: `npm run e2e -- e2e/card-back-colours.spec.ts e2e/card-back-setting.spec.ts e2e/cards.visual.spec.ts`
  (the new Green journey, the unchanged Blue/old-record journey, and the visual baselines).

## 11. Open questions
- (answered in qa.md: recommended colours auto-accepted)
- (answered in qa.md: recommended colours auto-accepted)

## 12. Clarifications log
See `doit/TASK-14.5/qa.md`.
