# Spec: TASK-14.1 — Face-down cards show the Blue cross-hatch back

Status: READY (approved 2026-12-12)
Task: TASK-14.1 · Parent/epic: TASK-14 · Requirements: REQ-102 (REQ-102.1, .2, .3, .5, .6, .7, .8) · Dream: tlh-fixes-and-prefs

## 1. Summary
Every face-down card in the app is drawn with a new Blue cross-hatch back: a white border on all four sides around
a diagonal diamond lattice of lighter lines on a blue field, drawn as inline SVG geometry (no image). The lattice is
built from one colour-parameterised routine so TASK-14.5 only adds Green and Red colours, and `CardBack` takes a
`back` prop so TASK-14.2/14.3 can pass the stored choice. The v1.0.0 logo back stays drawable through
`back="logo"` but is no longer used by any screen.

## 2. Scope
- In scope:
  - A `back` prop on `CardBack` (`'blue' | 'logo'`, default `'blue'`); the Blue lattice art; the logo art kept
    unchanged behind `back="logo"`.
  - Pure lattice geometry + colour table in `src/ui/cards/card-art.ts`.
  - Updating every existing test, gallery and visual baseline that assumed the table's back is the logo.
- Not doing:
  - No Settings control, no stored card-back field, no context provider (TASK-14.2 / TASK-14.3).
  - No Green or Red colours (TASK-14.5) — the colour table has only `blue`.
  - No change to card faces, card sizes, seat layout, `.seat` CSS or the felt.
  - No removal of `src/assets/tlh-logo.jpg` (Home, Splash and the logo back still use it).
  - No new e2e journey; no new slow test.
- Scope budget: files=18, lines=520   (10 source/test files ≈ 520 changed lines; 8 PNG baselines — 4 new
  `card-back-blue-*`, 4 regenerated `table-preflop-*`. The builder commits the 10 source/test files and the 4
  `*-darwin.png`; the 4 `*-linux.png` arrive in a later commit on the same branch made by the orchestrator, see A-5)

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | Lattice is 10 diamonds across × 10 down: field 52 × 76 units, diamond width w = 5.2, height h = 7.6 (changed from 8 × 8 by Q&A review). | yes | In the dream (Q-5) the user chose "White border + fine lattice" over bold diamonds, so the lattice is finer than the minimum; 10 is the middle of REQ-102.2's 8–12 and keeps each diamond 2.6 px wide at the 30 × 42 px seat marker (`src/ui/table/Table.tsx:305`, `src/ui/cards/PlayingCard.tsx:103`). User-visible, listed for review. | 8 (3.25 px, bolder), 12 (finer, blurs at 30 px) |
| A-2 | Colours: border `#FFFFFF`; Blue field `#1F4E9C`; Blue lattice lines `#8EB0E6`, stroke width 1.2 units, square caps. Border width 4 units (field inset 4 on every side). | yes | Classic mid-blue; lines visibly lighter than the field; 4-unit border = 2 px at small size. | Darker navy field; 3-unit border |
| A-3 | The prop is `back?: CardBackChoice` with `CardBackChoice = 'logo' \| 'blue'`, default `'blue'`; no React context yet. | yes | Table is the only caller (`src/ui/table/Table.tsx:305`) and gets Blue with no change; TASK-14.3 can add a context or pass the stored value. | Context now (unused until 14.3) |
| A-4 | The card gallery keeps its `card-back` section as the **logo** back (so the existing `card-back-*.png` baselines, the logo decode checks in `e2e/cards.spec.ts`, `e2e/card-gallery-open.spec.ts`, `e2e/home.spec.ts:133-137` and `openCardGallery`'s logo wait all keep working) and adds a `card-back-blue` section with a standard and a small Blue back. | yes | Keeps the logo back verified (REQ-102.4 for TASK-14.2) and avoids rewriting four logo tests. | Replace the gallery back with Blue and rewrite the logo helpers |
| A-5 | The builder regenerates only the darwin baselines locally and leaves the Linux ones untouched. After the build gate the orchestrator pushes the branch, dispatches the Visual workflow on `doit/TASK-14.1` with `update: true` (`.github/workflows/visual.yml:7-11,60-67`), downloads the artifact and commits the `*-linux.png` files in a later commit on the same branch. The builder runs no `gh workflow` / `gh run` commands; no build-time check requires the Linux PNGs. | yes | That is the workflow's documented update path; Linux pixels can't be produced on macOS. Normal per-story CI use, no extra spend. | Skip Linux visual (not allowed — Visual CI would fail) |
| A-6 | Root `<svg>` of a back carries `data-back="blue"` or `data-back="logo"`; parts are `data-part="border"`, `data-part="field"`, `data-part="lattice"`. | yes | Gives tests and TASK-14.2/14.5 a stable hook, matching the existing `data-card`/`data-deck`/`data-part` convention (`src/ui/cards/PlayingCard.tsx:60-61,74,86`). | Class names |

## 3. Current system
- `CardBack` (`src/ui/cards/PlayingCard.tsx:97-136`): `size` `'standard' | 'small'` (scale 0.5, same viewBox
  `0 0 60 84`), `role="img"`, `aria-label="Face-down card"`, `data-card="back"`; draws a black rect
  (`BACK_FILL`), a red frame (`BACK_FRAME`) and `<image data-part="logo" href={logoUrl}>` (Vite inlines the JPEG,
  `tests/ui/playing-card.acceptance.test.tsx:121`).
- Art constants: `src/ui/cards/card-art.ts:6-12` (`CARD_WIDTH` 60, `CARD_HEIGHT` 84, `CARD_RADIUS` 5,
  `BACK_FILL`, `BACK_FRAME`).
- The only `CardBack` caller in `src/` is the seat marker: `src/ui/table/Table.tsx:305`
  (`{seat.holdsCards && <CardBack size="small" />}`); placed by `src/ui/styles.css:916-925`. Opponents' hole cards at
  showdown are face-up `PlayingCard`s, so the seat marker is every face-down card in the app.
- Backgrounds behind a back: seat box `#1a1d22` (`src/ui/styles.css:866`); felt `#2f6b4f`
  (`src/ui/styles.css:782`); rail `#24543e` (`src/ui/styles.css:786`).
- Tests: Vitest (`npm test` = `vitest run --coverage`, thresholds `vite.config.ts:34-37`: 70 % lines overall);
  Playwright (`npm run e2e`) in Chromium and WebKit; visual baselines in `e2e/*.visual.spec.ts-snapshots/` for
  darwin and linux, run on macOS locally and in the Visual workflow on Linux (`e2e/cards.visual.spec.ts:6-12`,
  `.github/workflows/visual.yml:58`).
- Tests that assert the table's back is the logo and must change:
  - `tests/ui/table-display.acceptance.test.tsx:258-277` ("a bot seat's card back marker is a smaller card back with
    the logo").
  - `e2e/table-display.spec.ts:137-165` ("a bot's card back marker is small, shows the logo and passes axe").
  - `tests/ui/playing-card.acceptance.test.tsx:111-126` renders `<CardBack />` and expects the logo — must render
    `<CardBack back="logo" />` instead.
  - Visual: `e2e/table.visual.spec.ts` baseline `table-preflop-*.png` shows bot seat markers → regenerate.
- Tests unaffected (they use the gallery's logo back or only `data-card="back"`): `e2e/cards.spec.ts:79-98,187-230`,
  `e2e/card-gallery-open.spec.ts`, `e2e/home.spec.ts:133-137`, `e2e/support/card-gallery-bundle.ts:30-45`,
  `e2e/avatar-badge.spec.ts:46`, `e2e/sit-and-go-empty-seat.spec.ts:33,43`,
  `tests/ui/sit-and-go-empty-seat.acceptance.test.tsx:79`, `tests/ui/table-copy.ts:57`.
- Existing code to reuse:
  - `tests/support/contrast.ts:21` → `contrastRatio(a, b)` for the border-vs-felt check.
  - `tests/support/table-scenarios.ts` → `PREFLOP`, `FLOP_BET`, `SHOWDOWN`, `TEN_SEAT_FLOP`, `TEN_SEAT_SHOWDOWN`,
    `SEAT_1_DEALT` table states for render sweeps.
  - `tests/ui/table-display.acceptance.test.tsx:58-69` → `svgTags` / `backs` markup helpers pattern (copy the
    two-line helpers; don't import from a test file).
  - `e2e/table-art.spec.ts:133-175` → existing request recorder + "load no image" test; extend it for AC#7.
  - `e2e/support/card-gallery.tsx` + `card-gallery-bundle.ts` → gallery for the Blue visual baseline.
  - `expectNoSeriousAxeViolations` already used in `e2e/table-display.spec.ts:163`.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | Lattice segments are computed in TypeScript and clipped analytically to the field rectangle, emitted as one `<path>`; no `<pattern>`, `<clipPath>` or `id`. | SVG `<pattern>` fill; `<clipPath>` with `useId` | Several backs share a page; id-free markup avoids duplicate ids, renders identically in Chromium/WebKit, and lets unit tests read exact geometry for counting and symmetry. | no | n/a |
| D-2 | Lattice is a pure function `latticePath(columns, rows)` over a fixed field; colours come from `LATTICE_COLOURS: Record<LatticeBack, {field, line}>` with `LatticeBack = 'blue'`. | Hard-coded blue in JSX | TASK-14.5 then only adds `green`/`red` entries (REQ-102.2: same pattern, only colour changes). | no | n/a |
| D-3 | Logo back markup unchanged except `data-back="logo"`; `BACK_FILL`/`BACK_FRAME` kept. | Delete logo back | REQ-102.4 / TASK-14.2 needs it. | no | n/a |

## 5. Design

### Files to create / modify
- `src/ui/cards/card-art.ts` — add `CardBackChoice`, `LatticeBack`, `BACK_BORDER`, `BACK_FIELD_INSET`,
  `LATTICE`, `LATTICE_COLOURS`, `LATTICE_STROKE_WIDTH`, `latticeSegments()`, `latticePath()`.
- `src/ui/cards/PlayingCard.tsx` — `CardBack` gains `back` prop; draws Blue lattice by default, logo for `'logo'`.
- `tests/ui/card-back.acceptance.test.tsx` — new: AC#1–#7 component/markup tests.
- `tests/ui/card-back-lattice.test.ts` — new unit tests for `latticeSegments` / `latticePath`.
- `tests/ui/playing-card.acceptance.test.tsx` — logo test renders `<CardBack back="logo" />`.
- `tests/ui/table-display.acceptance.test.tsx` — seat marker test expects the Blue back (no `<image>`).
- `e2e/table-display.spec.ts` — seat marker test expects a small Blue back, no image element, axe clean.
- `e2e/table-art.spec.ts` — the "load no image" test also asserts face-down backs contain no image element and no
  image request comes from them.
- `e2e/support/card-gallery.tsx` — `card-back` section renders `<CardBack back="logo" />`; new `card-back-blue`
  section renders `<CardBack />` and `<CardBack size="small" />`.
- `e2e/cards.visual.spec.ts` — add `'card-back-blue'` to the sections list.
- `e2e/cards.visual.spec.ts-snapshots/card-back-blue-{chromium,webkit}-{darwin,linux}.png` — 4 new baselines (builder commits the 2 darwin; orchestrator adds the 2 linux later, A-5).
- `e2e/table.visual.spec.ts-snapshots/table-preflop-{chromium,webkit}-{darwin,linux}.png` — 4 regenerated baselines (builder: 2 darwin; orchestrator: 2 linux later, A-5).

### Components, interfaces and data
- `card-art.ts`:
  - `export type LatticeBack = 'blue';` `export type CardBackChoice = 'logo' | LatticeBack;`
  - `export const BACK_BORDER = '#FFFFFF';` `export const BACK_FIELD_INSET = 4;`
  - `export const LATTICE = { columns: 10, rows: 10 } as const;`
  - `export const LATTICE_STROKE_WIDTH = 1.2;`
  - `export const LATTICE_COLOURS: Readonly<Record<LatticeBack, { field: string; line: string }>> = { blue: { field: '#1F4E9C', line: '#8EB0E6' } };`
  - `export interface Segment { x1: number; y1: number; x2: number; y2: number }`
  - `export function latticeSegments(columns: number, rows: number): Segment[]` — field rect
    `[F, CARD_WIDTH − F] × [F, CARD_HEIGHT − F]` with `F = BACK_FIELD_INSET` (52 × 76). Diamond width
    `w = 52 / columns`, height `h = 76 / rows`, slope `s = h / w`. Family "/" lines: through `(F + k·w, F)` with
    slope `+s`; family "\" lines: through `(F + k·w, F)` with slope `−s`, for every integer k whose line meets the
    field's interior. Each line is clipped to the field rect; segments of zero length (touching only a corner) are
    dropped. Throws `RangeError` if `columns` or `rows` is not a positive integer.
  - `export function latticePath(columns, rows): string` — `M x1 y1 L x2 y2` per segment, numbers rounded to 2
    decimals, joined by spaces.
- `PlayingCard.tsx`:
  - `CardBackProps { size?: 'standard' | 'small'; back?: CardBackChoice }`.
  - Root `<svg>` attributes unchanged (width/height by size, `viewBox="0 0 60 84"`, `role="img"`,
    `aria-label="Face-down card"`, `data-card="back"`) plus `data-back={back}`.
  - `back === 'logo'`: the current three children unchanged.
  - Otherwise (`'blue'`): children, in order:
    1. `<rect data-part="border" width=60 height=84 rx=CARD_RADIUS fill=BACK_BORDER />`
    2. `<rect data-part="field" x=4 y=4 width=52 height=76 rx=2 fill=LATTICE_COLOURS[back].field />`
    3. `<path data-part="lattice" d=latticePath(10, 10) fill="none" stroke=LATTICE_COLOURS[back].line strokeWidth=1.2 strokeLinecap="butt" />`
  - No `<image>`, `href`, `url(` or external reference in the Blue back.

### Rules and algorithms
- Worked example (A-1): w = 5.2, h = 7.6. Lattice vertices lie at `(4 + i·2.6, 4 + j·3.8)` with `i + j` even.
  On the midline y = 42 (j = 10) vertices sit at x = 4, 9.2, 14.4, …, 56 → 11 vertices → **10 diamonds across**.
  Each family has columns + rows − 1 = 19 lines meeting the field interior (the k = −10 line only touches the
  corner (4, 80) and is dropped), so 38 segments in total.
- Symmetry holds because 52/w and 76/h are integers: mirroring x → 60 − x maps family "/" onto family "\" and vice
  versa; mirroring y → 84 − y does the same. Border and field rects are centred on (30, 42).
- Counting rule used by tests: diamonds across = (number of distinct x where a "/" segment and a "\" segment meet on
  y = 42, inside or on the field edge) − 1.

### Error handling and configuration
- `latticeSegments` throws `RangeError('lattice columns and rows must be positive integers')` on bad input (only
  constants are passed in the app).
- No configuration; default back is Blue.

## 6. Behaviour specification

### SPEC-01: Seat face-down cards show the Blue cross-hatch back
- Verifies: AC#1, DoD#2
- Behaviour: Given the table scenes `PREFLOP`, `FLOP_BET` and `TEN_SEAT_FLOP` rendered with `TableView`, When each
  face-down card (`svg[data-card="back"]`) is inspected, Then every one has `data-back="blue"`, a
  `data-part="border"` rect filling the whole 60 × 84 viewBox with fill `#FFFFFF`, a `data-part="field"` rect at
  x=4 y=4 width=52 height=76 (inset 4 on all four sides) with fill `#1F4E9C`, and a `data-part="lattice"` path
  stroked `#8EB0E6` whose relative luminance is higher than the field's; and there is at least one back per scene.
- Verification: acceptance `tests/ui/card-back.acceptance.test.tsx::seat backs are white-bordered blue lattice`

### SPEC-02: 8–12 diamonds across at the smallest table size
- Verifies: AC#2
- Behaviour: Given `<CardBack size="small" />` (30 × 42 px, the seat-marker size), When the `d` of its
  `data-part="lattice"` path is parsed into segments and the counting rule (§5) is applied on y = 42, Then the
  count is between 8 and 12 inclusive (10 with A-1), and every segment endpoint lies within the field rect
  [4, 56] × [4, 80] (± 0.01).
- Verification: acceptance `tests/ui/card-back.acceptance.test.tsx::small back has 8 to 12 diamonds across`

### SPEC-03: Left-right and top-bottom symmetry
- Verifies: AC#3
- Behaviour: Given the Blue back markup, When every lattice segment is mirrored by x → 60 − x (and separately by
  y → 84 − y), Then the mirrored segment set equals the original set (segments compared as unordered endpoint pairs,
  tolerance 0.01), and the border and field rects are each centred at (30, 42).
- Verification: acceptance `tests/ui/card-back.acceptance.test.tsx::blue back is mirror symmetric`

### SPEC-04: No screen draws the old logo back
- Verifies: AC#4, DoD#6
- Behaviour: Given every table state in `STORYBOARD_HISTORY` plus `TEN_SEAT_FLOP`, `TEN_SEAT_SHOWDOWN`,
  `SEAT_1_DEALT` and `SHOWDOWN` rendered with `TableView`, When the markup is searched, Then no
  `svg[data-card="back"]` has `data-back` other than `"blue"`, the markup contains no `data-part="logo"` and no
  `<image`; and a scan of `src/**/*.tsx` finds no `back="logo"` / `back: 'logo'` outside `src/ui/cards/`.
- Verification: acceptance `tests/ui/card-back.acceptance.test.tsx::no table state draws the logo back`

### SPEC-05: Accessible name stays "Face-down card"
- Verifies: AC#5
- Behaviour: Given `CardBack` rendered for each combination of size `standard|small` and back `blue|logo`, When the
  root `<svg>` is read, Then `role="img"` and `aria-label="Face-down card"`, and the Blue back has no `<title>` or
  other text node that would change the name. In the browser, `getByRole('img', { name: 'Face-down card' })`
  finds the seat marker (SPEC-08).
- Verification: acceptance `tests/ui/card-back.acceptance.test.tsx::every back is named Face-down card`

### SPEC-06: White border has at least 3:1 contrast against the felt
- Verifies: AC#6
- Behaviour: Given `BACK_BORDER` and the felt colour parsed from the `.table-felt` `background-color` in
  `src/ui/styles.css` (`#2f6b4f`), plus the rail `#24543e` and the seat box `#1a1d22` the marker actually sits on,
  When `contrastRatio` is computed for the border against each, Then each ratio is ≥ 3 (felt ≈ 6.3).
- Verification: acceptance `tests/ui/card-back.acceptance.test.tsx::white border contrasts 3:1 with the felt`

### SPEC-07: The back is inline vector art with no image request
- Verifies: AC#7, DoD#6
- Behaviour: Given the live table with bot seats holding cards and all requests recorded (existing test), When the
  face-down backs are inspected, Then there is at least one `svg[data-card="back"]`, none contains an
  `img, image, picture, object, embed, iframe` element or a style `url(`; and every image request remains a
  same-origin app asset (existing assertion). In Vitest, the Blue back markup contains no `<image`, `href` or
  `url(`.
- Verification: acceptance `e2e/table-art.spec.ts::felt, rail, chips and dealer button are drawn in code and load no image`

### SPEC-08: Seat marker in the browser is a small Blue back and passes axe
- Verifies: AC#1, AC#5, DoD#5
- Behaviour: Given the `flop-bet` table scene in Chromium and WebKit, When seat 2's `getByRole('img', { name:
  'Face-down card' })` is measured, Then it is 30 × 42 px (± 0.5), has `data-back="blue"`, contains a
  `[data-part="lattice"]` path and no `image` element, the `[data-part="field"]` box lies inside the back's box,
  and `expectNoSeriousAxeViolations` passes.
- Verification: acceptance `e2e/table-display.spec.ts::a bot's card back marker is a small blue cross-hatch back and passes axe`

### SPEC-09: The logo back is still drawable
- Verifies: DoD#2
- Behaviour: Given `<CardBack back="logo" />`, When rendered, Then the markup is today's logo back (60 × 84, one
  `<image data-part="logo" href={logoUrl}>`, no rank/suit parts) with `data-back="logo"`; and `<CardBack />` with
  no `back` prop has `data-back="blue"`.
- Verification: acceptance `tests/ui/playing-card.acceptance.test.tsx::card back shows the TLH logo`

### SPEC-10: Lattice geometry function
- Verifies: AC#2, AC#3
- Behaviour: Given `latticeSegments(10, 10)`, Then it returns exactly 38 non-zero-length segments, all inside
  [4,56]×[4,80], a symmetric set with 10 diamonds across by the counting rule, and `LATTICE` equals
  `{ columns: 10, rows: 10 }`; `latticeSegments(8, 8)` and `(12, 12)` also give symmetric sets with 8 / 12 diamonds
  across; `latticeSegments(0, 10)` and `(10, 2.5)` throw `RangeError`; `latticePath(10, 10)` starts with `M` and
  every number has at most 2 decimals.
- Verification: unit `tests/ui/card-back-lattice.test.ts::lattice segments are clipped, symmetric and counted`

### SPEC-11: Visual baselines show the Blue back
- Verifies: DoD#8
- Behaviour: Given the card gallery `card-back-blue` section and the `table-preflop` scene, When the Visual
  snapshots run on macOS, Then they match the committed darwin baselines (new `card-back-blue-{chromium,webkit}-darwin`
  and regenerated `table-preflop-{chromium,webkit}-darwin`; `card-back-*` logo baselines unchanged). The build gate
  checks only the darwin PNGs. The 4 `*-linux.png` baselines are added afterwards by the orchestrator in a later
  commit on the same branch (A-5), and the green Linux Visual run is checked in SPEC-15.
- Verification: command `npm run e2e -- e2e/cards.visual.spec.ts e2e/table.visual.spec.ts` (macOS, darwin baselines)

### SPEC-12: Original generic artwork
- Verifies: DoD#1
- Behaviour: Given the Blue back source, When reviewed, Then it is two families of straight parallel diagonal lines
  computed from `columns`, `rows` and the field rect, plus two rectangles — no traced paths, no embedded or copied
  artwork, no imported asset.
- Verification: manual Review `src/ui/cards/card-art.ts` `latticeSegments` and `CardBack` in `src/ui/cards/PlayingCard.tsx`; confirm only rects and computed straight lines.

### SPEC-13: Lint, typecheck, tests and coverage pass
- Verifies: DoD#3, DoD#4
- Behaviour: Given the change, When the commands run, Then each exits 0 with zero errors and the coverage
  thresholds in `vite.config.ts:34-37` hold.
- Verification: command `npm run lint && npm run typecheck && npm test`

### SPEC-14: No slow checks in the default runs
- Verifies: DoD#7
- Behaviour: Given the change, When `package.json` is compared to `main`, Then `test`, `test:slow`, `e2e` and
  `e2e:slow` scripts are unchanged and no new test file is timing-based.
- Verification: command `git diff main -- package.json` (empty output)

### SPEC-15: CI green and docs published
- Verifies: DoD#8, DoD#9
- Behaviour: Given the story branch pushed by the orchestrator after the build gate, with the `*-linux.png`
  baselines committed (A-5), When CI and Visual finish, Then both are green; and a Backlog.md doc
  describing the card-back art, the `back` prop and the baseline update is created.
- Verification: command `gh run list --branch doit/TASK-14.1 --limit 4` (CI and Visual both `success`); `backlog doc list --plain` shows the story doc

## 7. Edge cases
- Smallest size (30 × 42 px): SPEC-02, SPEC-08.
- Ten-seat table (most backs at once, duplicate ids would matter): SPEC-04 uses `TEN_SEAT_FLOP`; D-1 avoids ids.
- Seat that has folded / empty Sit & Go seat: no back drawn — unchanged behaviour, still covered by
  `tests/ui/sit-and-go-empty-seat.acceptance.test.tsx:79` and `e2e/sit-and-go-empty-seat.spec.ts:33,43`.
- Showdown: bot cards are face-up `PlayingCard`s; SPEC-04 covers `SHOWDOWN`/`TEN_SEAT_SHOWDOWN`.
- Invalid lattice input: SPEC-10 (`RangeError`).
- Network failure / concurrency / permissions: N/A — inline SVG, no I/O.

## 8. Security considerations
- No untrusted input: the back is drawn from constants. No new dependency, no network request, no secrets, no
  randomness. Inline SVG via React attributes (no `dangerouslySetInnerHTML`).

## 9. Non-functional
- Zero bytes of new image assets: `tests/ui/card-art.test.ts:69` (assets dir still only `tlh-logo.jpg`) keeps
  passing.
- Markup size: one `<path>` per back; 38 segments for 10 × 10 (verified in SPEC-10 by `segments.length === 38`).
- No timing checks added.

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run dev` then open the app, start a cash game, and look at the bot seats' face-down markers
- New tests (path → SPEC ids):
  - `tests/ui/card-back.acceptance.test.tsx` → SPEC-01, 02, 03, 04, 05, 06 (and the Vitest part of SPEC-07)
  - `tests/ui/card-back-lattice.test.ts` → SPEC-10
  - `tests/ui/playing-card.acceptance.test.tsx` (edited) → SPEC-09
  - `tests/ui/table-display.acceptance.test.tsx` (edited seat-marker test) → SPEC-01 support
  - `e2e/table-display.spec.ts` (edited test) → SPEC-08; `e2e/table-art.spec.ts` (extended test) → SPEC-07
  - `e2e/cards.visual.spec.ts` + baselines → SPEC-11
- Baseline procedure (A-5):
  - Builder: `npm run e2e -- e2e/cards.visual.spec.ts e2e/table.visual.spec.ts --update-snapshots=all` on macOS;
    commit only the `*-darwin.png` files (inspect them first). Do not touch the `*-linux.png` files and do not
    run any `gh workflow` / `gh run` command.
  - Orchestrator, after the build gate: push, `gh workflow run Visual --ref doit/TASK-14.1 -f update=true`,
    `gh run download` the artifact, copy the `*-linux.png` files into the two snapshot folders, commit on the same
    branch, push, and confirm Visual passes without `update` (SPEC-15).
- E2E scenario for the Judge: `npm run e2e -- e2e/table-display.spec.ts e2e/table-art.spec.ts e2e/cards.visual.spec.ts`
  (both browsers), then `npm run dev`, start a game, and confirm every bot seat shows a white-bordered blue diamond
  lattice and no logo.

## 11. Open questions
- None. Q&A review (qa.md): A-1 changed to 10 × 10; A-5 split darwin (builder) / Linux (orchestrator); A-2, A-3,
  A-4, A-6 accepted.

## 12. Clarifications log
See `doit/TASK-14.1/qa.md`.
