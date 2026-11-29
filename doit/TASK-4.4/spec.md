# Spec: TASK-4.4 — Play on a table, rail, chips and dealer button drawn in code

Status: READY (approved 2026-11-29, autopilot)
Task: TASK-4.4 · Parent/epic: TASK-4 · Requirements: REQ-067 (.1–.4), REQ-057.1, REQ-058.1, REQ-059 · Dream: limit-holdem-trainer

## 1. Summary
The table gets brand art drawn in code. The felt is #2F6B4F with a subtle CSS texture. The rail is the flat
#24543E border. A CSS chip set comes in three colours (red, navy, silver), and a small stack of it shows next to
each seat's "This street $X" line. An SVG dealer button replaces the TASK-3.3 CSS "D" disc. Two checks keep the
TLH logo as the app's only image file: one scans the source tree in `npm test`, the other scans the build output.
Approved Chromium and WebKit baselines of a 6-max table mid-hand are committed, for macOS and for Linux.

## 2. Scope
- In scope:
  - `src/ui/theme.ts` (new): the five REQ-067.4 colours, plus each chip colour's fill and edge.
  - `src/table/chips.ts` (new): `chipStack(amount, smallBet, bigBet)`, which picks the chips for a street amount
    (D-1, Q-1).
  - `SeatView.chips` in `src/table/table-view.ts`.
  - `src/ui/table/TableArt.tsx` (new): `Chip`, `ChipStack` and `DealerButton`. `Table.tsx` uses them.
  - `src/ui/styles.css`: felt texture, chip, chip-stack and dealer-button styles.
  - A test scene `preflop-raise`, pixel helpers, new acceptance and unit tests, and the table visual spec with
    4 baselines.
  - The Visual workflow also runs the table visual spec. Its test, the README section and the tooling path list
    are updated to match.
- Not doing:
  - No chips in front of the seat, no amount label on a stack, and no chip movement into the pot or to a winner.
    These belong to TASK-4.5. No animation (TASK-4.6). No chips in the pot area.
  - No change to card faces or backs, or to the colours of seats, header or buttons.
  - No app icons (E13 / TASK-13.12 adds them and extends the allowlist).
  - The "This street $X" text stays (TASK-4.5 AC#8 decides its future).
  - The Visual check does not become a required check for merging (TASK-3.20 A-2 stands).
- Scope budget: files=24, lines=850   (TableArt ~60, chips ~30, theme ~20, table-view ~10, Table ~20, styles ~60,
  e2e/table-art.spec ~200, pixels ~40, table.visual ~30, table-art.acceptance ~90, chips.test ~50,
  image-assets support ~40 + test ~60, build-images ~50, scenes/bundle ~5, visual.yml ~8, visual-workflow test ~15,
  README ~10, tooling-changed 1, plus 4 binary PNG baselines)

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | `src/ui/theme.ts` exports `BRAND` (felt, rail, chipRed, chipNavy, chipSilver as upper-case `#RRGGBB`) and `CHIP_ART`. Tests read these values. One unit test pins `BRAND` to the five REQ-067.4 literals, and another checks that the felt and rail values in `styles.css` equal `BRAND`. | yes | No theme-token file exists yet: TASK-3.16 put the hex values straight into `styles.css` (`:723-737`). The task note asks for one source that tests read. CSS can't import TS, so the sync test covers the CSS copy. | CSS custom properties set from TS at runtime; literals in every test |
| A-2 | The felt texture is two `repeating-linear-gradient` layers in `background-image`: ±45°, 1 px lines, white at alpha 0.035 every 4 px and black at alpha 0.07 every 5 px. `background-color` stays `#2f6b4f`. The builder may tune the recipe as long as SPEC-01/02 pass. | yes | Probed outside the repo in Chromium and WebKit at 1280 x 720: mean within 1.3 of #2F6B4F per channel, SD 3.3–4.2, max deviation 8. That leaves margin on every bound. Keeping `background-color` means the locked `e2e/branded-table.spec.ts:127` check needs no edit. | SVG `feTurbulence` noise (renders differently per engine); a data-URI image (counts as an image) |
| A-3 | The rail is the existing 14 px solid `#24543e` border of `.table-felt`, flat with no texture. | yes | `src/ui/styles.css:723-737` already draws it, and AC#3 needs an exact colour. | A separate rail element with a highlight |
| A-4 | Felt sample method: the test hides everything except the felt's own paint by injecting `.table-felt > *, .table-seats { visibility: hidden !important }`. It then captures a 200 x 100 CSS px clip at the felt's centre with `page.screenshot({ clip, scale: 'css' })` and decodes it on an in-page canvas. | yes | "No cards, chips or text" holds for every scene and seat count. `scale: 'css'` gives 200 x 100 pixels on WebKit too, where `Desktop Safari` has deviceScaleFactor 2 (probed). The decode needs no new dependency (pattern from `e2e/home.spec.ts:104-118`). | Search for an empty region (layout-fragile); add `pngjs` (new dependency) |
| A-5 | Dealer button look: a 22 x 22 inline SVG with an `#FAFAF7` disc, a 2 px `#C9CED6` (silver) ring, a thin inner ring and a bold "D" (`#111111`) as SVG `<text>`. It keeps today's position (top −10 px, right −10 px of the seat). The SVG is `aria-hidden="true"`, and the visually hidden "Dealer button" span stays. | yes | Same size and place, so no layout test moves. The SVG "D" still satisfies the English copy list's `dealer-mark` entry (`tests/ui/table-copy.ts:30`, which the locked `english-copy.acceptance.test.tsx` checks), and `aria-hidden` keeps the user seat's `getByRole('img')` count at 2 (`e2e/table-display.spec.ts:71`). The user reviews the look in the snapshot (Q-2). | Brand-red button; text "DEALER" |
| A-6 | Chips are CSS `<span class="chip">` elements, 12 x 12 px, `border-radius: 50%`, with the fill as an inline `background-color` and the edge as a 2 px dashed border in an inline `border-color`. Chips in a stack overlap, each shown 5 px to the right of the one before. Each chip's fill and edge are different colours (`CHIP_ART`: red → fill red / edge silver; navy → fill navy / edge silver; silver → fill silver / edge navy). | yes | CSS spans add no `<svg>` tags. The locked `tests/ui/table-display.acceptance.test.tsx:152` requires that the user seat's only `<svg>` tags are its two cards. Inline styles from `CHIP_ART` keep one colour source (A-1). | SVG chips |
| A-7 | The table visual test runs under `npm run e2e` (Playwright), as the card visual test does. `npm test` is Vitest (`package.json` `test`), which can't take screenshots. Like `e2e/cards.visual.spec.ts:6-12`, it runs on macOS, and on Linux only with `TLH_VISUAL_LINUX=1` (the Visual workflow). | yes | This repeats the TASK-3.20 pattern. The bare-runner CI e2e job skips it. | A Vitest wrapper that spawns Playwright |
| A-8 | The source-tree image check scans `src/` and `public/` (whatever exists) recursively. It matches the extensions png, jpg, jpeg, gif, webp, svg, ico and avif, ignoring case. The allowlist is exactly `src/assets/tlh-logo.jpg`. The check lives in `tests/ui/image-assets.acceptance.test.ts` (sweeps group, which runs on every CI push). The build-output scan spawns `vite build`, so it lives in `tests/toolchain/` (tooling group). | yes | These are the only inputs that end up in the build (`index.html` references only `/src/main.tsx`). The tooling group runs in CI only when tooling paths change (`tools/ci/tooling-changed.js:15-38`), so the always-run sweep has to hold the AC#7 guard. Inline `data:image/svg+xml` in CSS (`styles.css:484`, the select chevron) is SVG drawn in code, not an image file, so it is not flagged. | Scan every git-tracked file (would flag the committed `doit/*.png` evidence and the snapshot baselines) |
| A-9 | The Visual workflow keeps its single `cards` job, renamed "Card and table visual snapshots (Linux, Playwright Docker image)". It runs `npm run e2e -- e2e/cards.visual.spec.ts e2e/table.visual.spec.ts` (with `--update-snapshots=all` when `update` is set). The artifact path becomes `e2e/*.visual.spec.ts-snapshots/*-linux.png`. | yes | The job count stays at 2, which the timeout count in locked `tests/ci/ci-jobs.acceptance.test.ts` expects. `tests/ci/visual-workflow.test.ts` is not locked (no `locked_tests` entry). | A second job (changes the locked job count) |
| A-10 | `chipStack` returns at most 5 chips, largest first. Chips are shown whenever the seat's "This street" line is shown (`streetAmount > 0`), including after the hand ends. | yes | The stack sits in the seat box, so it can't overlap the result band (TASK-3.16 SPEC-04 already keeps seats clear of it). Five chips fit a 190 px seat with "This street $1,000". | Hide the stacks when the hand is over |

## 3. Current system
- The table markup is in `src/ui/table/Table.tsx`. `SeatMarkers` renders the street line, action, to-act and the
  dealer disc (`:139-162`). The felt is `<div className="table-felt">` holding the Board group, the pot line and
  the result (`:426-455`). The seat list follows it (`:456+`).
- Styles: `.table-felt` sets background `#2f6b4f`, `border: 14px solid #24543e` and radius 200 px
  (`src/ui/styles.css:723-737`). `.seat > .dealer-button` is a 22 px `#fafaf7` CSS disc (`:907-921`). The rule
  `.seat-user > [aria-hidden='true'] { display: none }` (`:862`) hides any aria-hidden **direct** child of the
  user seat, so the chip stack must not be one. The ellipsis rule for `.seat > [data-part='street']` is at `:796`.
- The view model: `SeatView` has `streetAmount` and `isButton` (`src/table/table-view.ts:14-36`), built in
  `tableView` (`:217-270`). Stakes come from `TableState.stakes` (`src/table/session.ts:430`).
- No chips are drawn anywhere today (grep "chip" in `src/ui` finds only the "Out of chips" dialog title).
- The only image asset is `src/assets/tlh-logo.jpg`. Home, Splash and the card back import it
  (`HomeScreen.tsx:1`, `SplashScreen.tsx:2`, `PlayingCard.tsx:2,125-133`). The build emits
  `dist/assets/tlh-logo-<hash>.jpg` as its only image. There is no `public/` directory.
- Playwright: Chromium and WebKit at 1280 x 720 (`playwright.config.ts:3-15`). `Desktop Safari` has
  deviceScaleFactor 2. Table scenes are built by `buildTableScenes` / `openTableScene`
  (`e2e/support/table-harness-bundle.ts:293-329`, scenes map `e2e/support/table-scenes.tsx:48-70`). The storyboard
  `PREFLOP` state (`tests/support/table-scenarios.ts:103`, exported `:150`): 3 and 4 fold, the user (seat 5)
  raises to $8, button at seat 6. Street amounts are seat 1 $2, seat 2 $4, seat 5 $8.
- The visual pattern: `e2e/cards.visual.spec.ts` with darwin and Linux baselines. Linux baselines are made in
  `.github/workflows/visual.yml` (Playwright Docker image). On the first run a missing baseline is written, the run
  fails, and the artifact is uploaded. Or `gh workflow run visual.yml --ref <branch> -f update=true` (README
  "Card visual baselines", `README.md:159-182`). Docker is not installed locally.
- Locked tests the new markup must satisfy unchanged (checked, **no locked-test edits are needed**):
  - `e2e/branded-table.spec.ts:127` (TASK-3.16): `.table-felt` `background-color` is `rgb(47, 107, 79)`. This holds
    under A-2.
  - `tests/ui/table-display.acceptance.test.tsx` (TASK-3.3): `data-part="dealer"` appears exactly once, at the
    button (`:174-198`). The `seatItems` regex `<li…>(.*?)</li>` (`:42-49`) means no nested `<li>` inside a seat.
    The user seat's `<svg>` tags in `FLOP_BET` are exactly Ah and 9s (`:152`); there the dealer is at seat 6.
  - `e2e/table-display.spec.ts:71` (TASK-3.3, TASK-10.2): the user seat has exactly 2 `img` roles.
  - `tests/ui/money-format.acceptance.test.tsx:23-24` (TASK-3.19): it parses `<span data-part="street">([^<]*)</span>`.
    The street span keeps no attributes and no child elements, so chips go in a wrapper beside it.
  - `tests/ui/english-copy.acceptance.test.tsx` (TASK-3.19): every text run must be in `tests/ui/table-copy.ts`.
    Chips add no text, and the dealer SVG text is "D" (`dealer-mark`).
  - `tests/ui/opponent-styles.acceptance.test.tsx:130-135`: the exact `seat-line` markup is unchanged, and `<svg`
    counts are equal with styles on and off.
- Unlocked tests to keep passing: `tests/ui/felt-result.test.tsx:12` matches `<div class="table-felt">` exactly,
  and the felt's children must stay Board, pot, result, so there is no texture element inside the felt.
  `tests/ci/visual-workflow.test.ts:39-46,62-67` pins the Visual commands and the card baselines, and is edited
  here (A-9).
- Existing code to reuse:
  - `e2e/support/table-harness-bundle.ts` → `buildTableScenes`, `openTableScene` for the snapshot and the chip scene.
  - `e2e/support/paused-clock.ts` → `installPausedClock`, `axeWithPausedClock`, `runUntil`. `e2e/support/table-locators.ts` → `box`, `nextTurnPaused`, `seatItems`.
  - `e2e/branded-table.spec.ts:206-239` → the request-origin check pattern for the live app.
  - `e2e/home.spec.ts:104-118` → decoding images on an in-page canvas.
  - `tests/toolchain/build.test.ts` → `vite build` into a temp `--outDir` with `TOOLCHAIN_TIMEOUT_MS`.
  - `tests/support/sandbox.ts` → `REPO_ROOT`.
  - `e2e/cards.visual.spec.ts:6-12` → the platform skip predicate (copy it verbatim).

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | Chips drawn in this story: a three-colour CSS chip set with no text (navy = one big bet, red = one small bet, silver = any remainder; at $4/$8: SB $2 silver, BB $4 red, $8 navy, $12 navy + red). Each seat with a street amount shows a stack of at most 5 overlapping `aria-hidden` chips just left of its "This street $X" line, inside the seat box. TASK-4.5 later moves the stacks in front of the seats and adds amounts and movement. | Chips in front of seats now; denomination chips with values | DoD#1 wants "chips in front of seats", but placing chips in front of seats and moving them is TASK-4.5's scope | yes | Q-1 (autopilot, 2026-11-29) |
| D-2 | Baselines and their approval: the builder makes and commits the 2 macOS baselines locally. The 2 Linux baselines come from the Visual workflow on the pushed branch and are committed unchanged (flow in section 10, "Baseline flow"). Autopilot accepts them; the final report and story doc list the four `e2e/table.visual.spec.ts-snapshots/table-preflop-*.png` paths as **awaiting the user's review**. If the user rejects the look, a follow-up story changes the art and makes new baselines. Only normal per-story CI minutes are used. | Wait for the user before committing baselines; macOS only | DoD#1 requires the user's review. Linux pixels differ from macOS, and Linux baselines can only be made in the Docker image on CI | yes | Q-2 (autopilot, 2026-11-29) |
| D-3 | The snapshot scene is a new harness scene `preflop-raise` = storyboard `PREFLOP`: 6-max, mid-hand, chips at three seats and the dealer button at seat 6. The shot is the full 1280 x 720 viewport, `animations: 'disabled'`, `scale: 'css'`, with Playwright's default threshold. | The live app with stubbed randomness | Deterministic, no worker timing. Under D-1 (Q-1) it shows all three chip colours. | no | n/a |
| D-4 | The felt, rail, chip and dealer checks run on the live app (`/` → New game → Start game, paused clock, stubbed replay words as in `branded-table.spec.ts:21-23`) at the user's first decision. Chip colours are also checked on `preflop-raise`. | Harness only | AC#1/#3/#5 say "the Table screen", and the network check needs the real app. | no | n/a |

## 5. Design

### Files to create / modify
- `src/ui/theme.ts` — new: `BRAND`, `CHIP_ART` (A-1, A-6)
- `src/table/chips.ts` — new: `ChipColour`, `CHIP_COLOURS`, `chipStack` (Q-1)
- `src/table/table-view.ts` — modify: `SeatView.chips` from `chipStack(streetAmount, stakes.smallBet, stakes.bigBet)`
- `src/ui/table/TableArt.tsx` — new: `Chip`, `ChipStack`, `DealerButton`
- `src/ui/table/Table.tsx` — modify: `SeatMarkers` uses `DealerButton` and wraps the street line with `ChipStack`
- `src/ui/styles.css` — modify: felt texture (A-2), `.seat-street`, `.chip-stack`, `.chip`, the dealer-button SVG
  sizing, the street ellipsis rule moved to the wrapper
- `e2e/support/table-scenes.tsx` — modify: scene `'preflop-raise': PREFLOP`
- `e2e/support/table-harness-bundle.ts` — modify: add `'preflop-raise'` to `TableScene`
- `e2e/support/pixels.ts` — new: `clipPixels(page, clip)` → RGBA bytes; `channelStats(pixels, base)`
- `e2e/table-art.spec.ts` — new acceptance: SPEC-01..05, SPEC-08 (e2e part), SPEC-10
- `e2e/table.visual.spec.ts` — new acceptance: SPEC-09
- `e2e/table.visual.spec.ts-snapshots/table-preflop-chromium-darwin.png` — new baseline (local macOS)
- `e2e/table.visual.spec.ts-snapshots/table-preflop-webkit-darwin.png` — new baseline (local macOS)
- `e2e/table.visual.spec.ts-snapshots/table-preflop-chromium-linux.png` — new baseline (Visual workflow artifact)
- `e2e/table.visual.spec.ts-snapshots/table-preflop-webkit-linux.png` — new baseline (Visual workflow artifact)
- `tests/table/chips.test.ts` — new unit: SPEC-12
- `tests/ui/table-art.acceptance.test.tsx` — new acceptance: SPEC-04 (unit part), SPEC-08, SPEC-11
- `tests/support/image-assets.ts` — new: `IMAGE_EXTENSIONS`, `ALLOWED_IMAGES`, `findStrayImages(root)`
- `tests/ui/image-assets.acceptance.test.ts` — new acceptance: SPEC-07
- `tests/toolchain/build-images.acceptance.test.ts` — new acceptance: SPEC-06
- `.github/workflows/visual.yml` — modify (A-9)
- `tests/ci/visual-workflow.test.ts` — modify: the commands list and the table baseline presence (A-9)
- `README.md` — modify: the "Card visual baselines" section also names the table spec and the new artifact layout
  (keep the heading and the strings the test checks)
- `tools/ci/tooling-changed.js` — modify: add `'e2e/table.visual.spec.ts-snapshots/'` to `TOOLING_DIRS`

### Components, interfaces and data
- `src/ui/theme.ts`
  ```ts
  export const BRAND = { felt: '#2F6B4F', rail: '#24543E', chipRed: '#D7262E', chipNavy: '#1F3A6E', chipSilver: '#C9CED6' } as const;
  export const CHIP_ART: Record<ChipColour, { readonly fill: string; readonly edge: string }>;
  ```
- `src/table/chips.ts` (no imports from UI; 90% coverage group)
  ```ts
  export type ChipColour = 'navy' | 'red' | 'silver';
  export const CHIP_COLOURS: readonly ChipColour[] = ['navy', 'red', 'silver'];
  export const MAX_STACK = 5;
  export function chipStack(amount: number, smallBet: number, bigBet: number): ChipColour[];
  ```
- `SeatView.chips: readonly ChipColour[]` ([] when `streetAmount` is 0).
- `TableArt.tsx`
  - `Chip({ colour })` → `<span class="chip" data-chip={colour} style={{ backgroundColor: fill, borderColor: edge }} />`.
  - `ChipStack({ chips })` → `<span class="chip-stack" data-part="chips" aria-hidden="true">…Chip…</span>`, or
    null when `chips` is empty.
  - `DealerButton()` → `<span data-part="dealer" class="dealer-button"><svg aria-hidden="true" focusable="false"
    width="22" height="22" viewBox="0 0 22 22" data-art="dealer">…<text>D</text></svg><span
    class="visually-hidden">Dealer button</span></span>`.
- The street line in `SeatMarkers`: `<span class="seat-street"><ChipStack/><span data-part="street">This street
  $X</span></span>`. The street span itself is unchanged. `.seat > .seat-street` (specificity above
  `.seat-user > span`) is `display: flex; align-items: center; gap: 4px; overflow: hidden`, and the inner street
  span gets the ellipsis.

### Rules and algorithms
- `chipStack(amount, smallBet, bigBet)` (D-1, approved by Q-1): amount ≤ 0 → `[]`. `navy = floor(amount /
  bigBet)`. `rest = amount − navy·bigBet`. `red = floor(rest / smallBet)`. `silver = rest − red·smallBet > 0 ? 1 :
  0`. The result is navy×n, then red×n, then silver, cut to the first 5.
  Examples at $4/$8: 2 → [silver]; 4 → [red]; 8 → [navy]; 12 → [navy, red]; 14 → [navy, red, silver];
  32 → [navy×4]; 56 → [navy×5]. At $3/$6: 1 → [silver]; 3 → [red]. Sit-and-go 20/40: 10 → [silver]; 20 → [red].
- Relative luminance (WCAG 2.x): for each sRGB channel `c = v/255`, `c ≤ 0.04045 ? c/12.92 : ((c+0.055)/1.055)^2.4`.
  `L = 0.2126R + 0.7152G + 0.0722B`. For #24543E, L ≈ 0.0754; for #2F6B4F, L ≈ 0.117.
- Felt sample statistics: over the 200 × 100 = 20,000 pixels, for each of R, G and B, compute the mean, the
  population SD and the max |v − base|, where base = (47, 107, 79).

### Error handling and configuration
- `chipStack` throws `RangeError('Invalid stakes')` if `smallBet ≤ 0` or `bigBet ≤ 0`. The engine never produces
  these.
- `findStrayImages` skips root directories that don't exist. It returns sorted posix paths relative to `root`.

## 6. Behaviour specification

### SPEC-01: Felt mean colour
- Verifies: AC#1
- Behaviour: Given the live Table screen at 1280 × 720 in Chromium and WebKit at the user's first decision, When
  the felt's content and the seats are hidden (A-4) and a 200 × 100 CSS px clip centred on the `.table-felt` box
  is captured at `scale: 'css'`, Then the clip has 200 × 100 pixels and its mean R, G and B are each within 6 of
  47, 107 and 79.
- Verification: acceptance `e2e/table-art.spec.ts::the felt sample averages #2F6B4F`

### SPEC-02: Felt texture is subtle
- Verifies: AC#2
- Behaviour: Given the same clip, When its pixels are measured, Then for each RGB channel 1 ≤ SD ≤ 8, and no
  pixel differs from (47, 107, 79) by more than 24 on any channel.
- Verification: acceptance `e2e/table-art.spec.ts::the felt sample has a subtle texture`

### SPEC-03: Rail colour and darkness
- Verifies: AC#3
- Behaviour: Given the live Table screen, When the rail is read, Then `.table-felt`'s computed
  `border-top-color`, `border-right-color`, `border-bottom-color` and `border-left-color` are each
  `rgb(36, 84, 62)` (= `BRAND.rail`). A 4 × 4 CSS px pixel clip in the middle of the top border (x = felt centre −
  2, y = felt top + 5) has every pixel within 2 of (36, 84, 62) on each channel. The rail's relative luminance is
  ≤ 0.08 and lower than the luminance of the felt's computed `background-color`.
- Verification: acceptance `e2e/table-art.spec.ts::the rail is #24543E and darker than the felt`

### SPEC-04: Every chip uses the logo colours
- Verifies: AC#4
- Behaviour: Given each `ChipColour` in `CHIP_COLOURS` rendered with `renderToString(<Chip colour=…/>)`, When its
  inline `background-color` (fill) and `border-color` (edge) are read, Then each is one of `#D7262E`, `#1F3A6E`
  or `#C9CED6`, ignoring case. Each chip's fill differs from its edge. The fills and edges together cover all
  three colours. Also: given the `preflop-raise` scene in Chromium and WebKit, When every `.chip` element's
  computed `background-color` and `border-top-color` are read, Then each is `rgb(215, 38, 46)`,
  `rgb(31, 58, 110)` or `rgb(201, 206, 214)`, and the fills seen at the table include all three.
- Verification: acceptance `tests/ui/table-art.acceptance.test.tsx::every chip denomination is drawn in red, navy and silver`; acceptance `e2e/table-art.spec.ts::every chip at the table is red, navy or silver and all three appear`

### SPEC-05: Table art loads no image file
- Verifies: AC#5, DoD#9
- Behaviour: Given the live app from `/` to the user's first decision, with every request recorded, When the
  table is inspected, Then:
  - for `.table-felt` and each `.chip`, `.chip-stack` and `[data-part="dealer"]` element and all its
    descendants, the computed `background-image`, `border-image-source`, `mask-image`, `list-style-image` and
    `content` contain no `url(`;
  - none of those subtrees contains an `img`, `image`, `picture`, `object`, `embed` or `iframe` element;
  - `[data-part="dealer"]` contains exactly one `svg`, and at least one `.chip` exists;
  - every request with `resourceType() === 'image'` has a path matching `^/assets/tlh-logo-[\w-]+\.jpg$`;
  - every request's origin is `http://localhost:4173`.
- Verification: acceptance `e2e/table-art.spec.ts::felt, rail, chips and dealer button are drawn in code and load no image`

### SPEC-06: Build output holds only the logo image
- Verifies: AC#6
- Behaviour: Given `npm run build -- --outDir <tmp> --emptyOutDir`, When every file under `<tmp>` is listed
  recursively and filtered by the extensions png, jpg, jpeg, gif, webp, svg, ico and avif (ignoring case), Then
  exactly one file remains and its relative path matches `^assets/tlh-logo-[\w-]+\.jpg$`.
- Verification: acceptance `tests/toolchain/build-images.acceptance.test.ts::the build output's only image is the TLH logo`

### SPEC-07: Source-tree image check names a stray file
- Verifies: AC#7
- Behaviour: Given the repository, When `findStrayImages(REPO_ROOT)` runs, Then it returns `[]` (the assertion
  message is "Image files other than the TLH logo"). Given a temp root with `src/assets/tlh-logo.jpg`,
  `src/ui/felt.png`, `src/ui/Chip.SVG` and `public/icon.ico`, When it runs, Then it returns exactly
  `['public/icon.ico', 'src/ui/Chip.SVG', 'src/ui/felt.png']`, and an
  `expect(found, 'Image files other than the TLH logo').toEqual([])` on that result fails with a message that
  contains `src/ui/felt.png`. Given a temp root with only `src/assets/tlh-logo.jpg` and `src/main.tsx`, Then it
  returns `[]`.
- Verification: acceptance `tests/ui/image-assets.acceptance.test.ts::npm test fails naming any image file other than the TLH logo`

### SPEC-08: Drawn dealer button keeps its part and name
- Verifies: AC#8
- Behaviour: Given `TableView` rendered for the storyboard `FLOP_BET` (button at seat 6), When the seat 6 markup is
  read, Then it contains exactly one `data-part="dealer"` element. That element contains an `<svg` with
  `aria-hidden="true"` and a `<span class="visually-hidden">Dealer button</span>`. The old `<span
  aria-hidden="true">D</span>` CSS disc markup is gone. No other seat contains `data-part="dealer"`. In the live
  app, `page.locator('[data-part="dealer"]')` has count 1 and has the text `Dealer button`.
- Verification: acceptance `tests/ui/table-art.acceptance.test.tsx::the drawn dealer button keeps data-part dealer and its accessible text`; acceptance `e2e/table-art.spec.ts::the dealer button is drawn in SVG and named Dealer button`

### SPEC-09: Approved table snapshot
- Verifies: DoD#1
- Behaviour: Given the `preflop-raise` scene at 1280 × 720 on macOS (or Linux with `TLH_VISUAL_LINUX=1`) in
  Chromium and WebKit, When the viewport is screenshotted (`animations: 'disabled'`, `scale: 'css'`), Then it
  matches `table-preflop.png` (the committed `-chromium-darwin`, `-webkit-darwin`, `-chromium-linux` and
  `-webkit-linux` baselines, approved per D-2 / Q-2; they await the user's later review). On other platforms the test is skipped with the cards spec's
  reason text adapted to "table baselines". The `Visual` workflow run on the branch is green.
- Verification: acceptance `e2e/table.visual.spec.ts::the table matches its approved visual snapshot`

### SPEC-10: Screen flow and accessibility
- Verifies: DoD#8, DoD#2
- Behaviour: Given the live Table screen in Chromium and WebKit with chips and the dealer button shown, When
  `axeWithPausedClock` runs, Then it reports zero serious or critical violations. The user seat still has exactly
  2 `img` roles.
- Verification: acceptance `e2e/table-art.spec.ts::the table with drawn art has no serious axe violations`

### SPEC-11: Brand tokens are the single source
- Verifies: AC#3, AC#4
- Behaviour: Given `src/ui/theme.ts`, Then `BRAND` equals `{ felt: '#2F6B4F', rail: '#24543E', chipRed:
  '#D7262E', chipNavy: '#1F3A6E', chipSilver: '#C9CED6' }`. In `src/ui/styles.css`, the `.table-felt` rule's
  `background-color` and its border colour equal `BRAND.felt` and `BRAND.rail`, ignoring case.
- Verification: acceptance `tests/ui/table-art.acceptance.test.tsx::brand tokens match REQ-067.4 and the felt CSS`

### SPEC-12: Chip stack rule
- Verifies: AC#4, DoD#5
- Behaviour: `chipStack` returns the §5 examples exactly. 0 and negative amounts → `[]`. A stack is never longer
  than 5. Non-positive stakes throw `RangeError('Invalid stakes')`. `tableView(PREFLOP).seats` gives seat 1
  `['silver']`, seat 2 `['red']`, seat 5 `['navy']`, and `[]` for seats 3, 4 and 6.
- Verification: unit `tests/table/chips.test.ts::chipStack picks navy, red and silver chips for a street amount`

### SPEC-13: Project checks and story wrap-up
- Verifies: DoD#2, DoD#3, DoD#4, DoD#5, DoD#6, DoD#7, DoD#10, DoD#11, DoD#12, DoD#13
- Behaviour: `npm run lint`, `npm run typecheck`, `npm test` (including the golden-spot suite and the coverage
  thresholds) and `npm run e2e` pass. `src/table/chips.ts` imports nothing from `src/ui` (headless boundary
  lint). DoD#7 (no engine, bot or advice change), DoD#10 (no strategy content) and DoD#13 (no service worker yet,
  TASK-13.4 is open) are N/A. CI and Visual are green on `doit/TASK-4.4`. A Backlog story doc for TASK-4.4 is
  published.
- Verification: command `npm run lint && npm run typecheck && npm test && npm run e2e`

## 7. Edge cases
- Street amount 0: no wrapper and no chips (SPEC-12). The street line is absent, as today.
- Odd amounts (all-in, a $1 small blind at $3/$6): the remainder shows as one silver chip (SPEC-12).
- Big amounts: at most 5 chips (SPEC-12). The seat width stays within the 190 px cap. The existing 10-seat fit
  tests (`e2e/branded-table.spec.ts` "a 10-player table fits…") must still pass.
- Dealer at the user seat: the dealer SVG is aria-hidden, so the `img` count rule holds (SPEC-10). The chip stack
  is not a direct aria-hidden child of `.seat-user` (§3), so `:862` doesn't hide it.
- HiDPI (WebKit DPR 2): `scale: 'css'` (SPEC-01/09).
- Linux rendering differs: per-platform baselines (SPEC-09). Pixel thresholds have margin (A-2).
- A missing `public/` directory: skipped (§5).
- Concurrency, permissions and persistence: N/A (no state or storage change).

## 8. Security considerations
- No untrusted input. Chip counts come from engine numbers. No new dependency. No network requests beyond the
  app's own files (SPEC-05). Inline styles are fixed constants, not user data. No randomness. N/A otherwise.

## 9. Non-functional
- No layout shift: seat boxes stay within their 132–190 px width and 58 px minimum height, and the existing layout
  acceptance tests stay green.
- The source-tree image check runs in well under 1 s (fs walk of `src/`). The build scan reuses one `vite build`
  (≤ `TOOLCHAIN_TIMEOUT_MS`).

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run build && npm run preview -- --port 4173` then open http://localhost:4173 → New game →
  Start game
- New tests:
  - `e2e/table-art.spec.ts` → SPEC-01, 02, 03, 04, 05, 08, 10
  - `e2e/table.visual.spec.ts` (+ 4 baselines) → SPEC-09
  - `tests/ui/table-art.acceptance.test.tsx` → SPEC-04, 08, 11
  - `tests/ui/image-assets.acceptance.test.ts` → SPEC-07
  - `tests/toolchain/build-images.acceptance.test.ts` → SPEC-06
  - `tests/table/chips.test.ts` → SPEC-12
- Baseline flow (D-2, Q-2):
  1. Builder (local macOS): writes `e2e/table.visual.spec.ts` with the same platform guard as
     `e2e/cards.visual.spec.ts:7-9` (darwin, or Linux with `TLH_VISUAL_LINUX=1`, else skip). Runs
     `npx playwright test e2e/table.visual.spec.ts --update-snapshots=missing` and commits the two `-darwin`
     baselines. The builder does not make Linux baselines (no Docker locally). The builder also extends
     `visual.yml` (run, regenerate and upload steps cover the table spec and its `*-linux.png`).
  2. Orchestrator, after the branch is pushed: the push-triggered Visual run fails on the two missing Linux
     baselines and uploads them; or it dispatches `gh workflow run visual.yml --ref doit/TASK-4.4 -f update=true`.
     It downloads the artifact, commits `table-preflop-chromium-linux.png` and `table-preflop-webkit-linux.png`
     unchanged, pushes, and confirms the next Visual run on the branch is green (SPEC-09). A red Visual run
     before this step is expected and is not a build failure.
  3. The final report and story doc list the four baseline paths as awaiting the user's review.
- Judge end-to-end: run the Run command at 1280 × 720 and start a 6-max game. Check the textured green felt, the
  dark rail, the red, navy and silver chips beside the blinds' "This street" lines and the drawn dealer button.
  Open the four `table-preflop-*.png` baselines. Run `npm run e2e -- e2e/table-art.spec.ts e2e/table.visual.spec.ts`.

## 11. Open questions
None. Q-1 and Q-2 are answered in `doit/TASK-4.4/qa.md` (D-1, D-2).

## 12. Clarifications log
See `doit/TASK-4.4/qa.md`.
