# Spec: TASK-4.7 — Recognise each bot by an initials avatar badge

Status: READY (approved 2026-12-01)
Task: TASK-4.7 · Parent/epic: TASK-4 · Requirements: REQ-070 (.1, .2, .3) · Dream: limit-holdem-trainer

## 1. Summary
Every bot seat gets a small avatar badge drawn in code (a CSS span, no image). The badge shows the first two
letters of the bot's display name (Ava → "Av") on a colour that belongs to the seat number, so a replacement bot
keeps its seat's colour and only the letters change. The badge text meets 4.5:1 contrast against the badge
colour at every seat 1–10. The user's seat and empty sit-and-go seats show no badge.

## 2. Scope
- In scope:
  - A seat-indexed badge palette (10 fills + one text colour) in the theme tokens `src/ui/theme.ts`.
  - `src/ui/table/AvatarBadge.tsx`: `avatarInitials(name)` and the `<AvatarBadge>` component.
  - `TableView`'s bot `Seat` renders the badge in a new name row, before the unchanged name span. CSS for the
    row and the badge.
  - The English copy list gets an `avatar` entry (`tests/ui/table-copy.ts`; the file's own maintenance rule).
  - Harness scenes `players-2` … `players-10` (the user's turn at 2–10 seats, no bubbles).
  - A shared WCAG contrast helper for tests, new Vitest and Playwright tests.
  - New `table-preflop-*.png` visual baselines: the badges change the 6-max snapshot (see D-2).
- Not doing:
  - No badge on the user's seat or on empty sit-and-go seats (A-2).
  - No image assets, no fonts, no new dependencies.
  - No `SessionSeat` id field and no change to `SeatView`, `tableView`, the engine, bots, line-up names,
    replacement naming, session or hand records (initials come from the displayed name; TASK-6.8 D-7 note).
  - No badges outside the Table screen (hint card, review panel, action log, statistics, report).
  - No telling apart two seated bots whose names share their first two letters (e.g. "Jay" and "Jay 2"). Their
    seat colours still differ (A-8).
  - No Settings toggle for badges.
  - No edit to any locked test file, and no edit to `e2e/table.visual.spec.ts`. Only its baseline PNGs are
    replaced.
- Scope budget: files=15, lines=460   (src ~95: theme 20, AvatarBadge 30, Table 15, styles 30; tests ~365:
  contrast helper 25, acceptance 120, unit 30, e2e 150, table-copy 8, scenes/bundle 15, plus 4 binary PNG
  baselines)

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | The badge is `aria-hidden="true"`. Screen readers hear the name once ("Ava"), not "Av Ava". | yes | The badge repeats the name that is already there. It is decorative for assistive tech. It is not focusable and has no role, so the TASK-3.17 tab order and the `img`-role counts don't change. | Expose the badge as `role="img"` with label "Ava" (the name would be read twice) |
| A-2 | Only bot seats that have a bot get a badge. The user's seat ("You") and empty sit-and-go seats (`SeatView.empty`) get none. | yes | REQ-070 says "each bot seat". The locked `tests/ui/sit-and-go-empty-seat.acceptance.test.tsx:66` pins the empty seat's body exactly. | Badge for the user too |
| A-3 | Initials are the first two characters of the name as written, case kept: "Ava" → "Av", "Jay 2" → "Ja", "Quin" → "Qu". A one-character name (allowed by `isSeatName`, `src/table/session.ts:337-339`, only in a hand-made record) shows its one character. | yes | This is exactly AC#1/AC#2's wording and examples ("Av", not "AV"). | Upper-case both letters |
| A-4 | The palette lives in `src/ui/theme.ts` as `SEAT_BADGE_FILLS` (10 fills, index = seat − 1) and `SEAT_BADGE_TEXT`. The badge colours are inline `background-color` / `color` styles, the same way chips take theirs from `CHIP_ART` (TASK-4.4 A-6). | yes | Task note: "palette from theme tokens; seat-indexed". There is one colour source and no CSS copy to keep in sync. | CSS classes `.seat-avatar[data-seat-colour="n"]` |
| A-5 | Contrast and axe are checked in Playwright on new harness scenes `players-2` … `players-10` (`userTurnAt(n)`, no bubbles) and on the existing `seat-1` scene. In those scenes the user sits at seat min(5, n), so `seat-1` (user at seat 1) is what covers seat 5. A Vitest test also checks all 10 palette pairs. | yes | The `banter-N` scenes put a bubble over each seat, which axe can report as "incomplete" contrast. Together the scenes give a badge at every seat 1–10. | Reuse `banter-N` scenes |
| A-6 | The WCAG 2.x contrast formula (relative luminance, (L1 + 0.05) / (L2 + 0.05)) lives in one test helper `tests/support/contrast.ts`. Vitest and the e2e spec both import it (e2e already imports from `tests/support`, e.g. `e2e/support/table-scenes.tsx:58`). | yes | One formula, no duplicate code for jscpd. | Inline the formula in each test |
| A-7 | The badge changes the approved 6-max snapshot. New baselines follow TASK-4.4 D-2: the builder makes the 2 `*-darwin.png` locally. The 2 `*-linux.png` come from the `Visual` workflow on the pushed branch and are committed unchanged. Autopilot accepts them, and the final report and story doc list the 4 paths as **awaiting the user's review**. | yes | This is the established baseline flow (`README.md` "Card visual baselines"). Docker isn't available locally. | Wait for the user before committing baselines |
| A-8 | Two seated bots can share initials only after the replacement names wrap ("Jay" and "Jay 2"). Both then show "Ja", and their seat colours tell them apart. Nothing is added to disambiguate. | yes | AC#2 fixes the text as the first two letters. The wrap needs 17+ busts in one session. | Add a digit ("J2") |

## 3. Current system
- Seat rendering: `Seat` in `src/ui/table/Table.tsx:198-280`. A bot seat is `<li data-seat class="seat…">` →
  `<button class="seat-stats-target">` (covers the whole seat, z-index 1, `styles.css:1114-1130`) → `<span
  data-part="name">{name}</span>` → `<span class="seat-line">` (style · stack) → `SeatMarkers` (chips, action,
  To act, dealer) → card back → stats panel (`Table.tsx:250-279`). The user seat is `Table.tsx:231-248`. The
  empty seat is `:224-229`.
- `SeatView` (`src/table/table-view.ts:17-46`) has `seat`, `name`, `isUser`, `empty?`. Names come from
  `TableState.seats` (`table-view.ts:249-268`). It is not changed here, because several tests deep-compare seat
  views.
- Names: `BOT_NAMES` Ava…Ivy and `REPLACEMENT_NAMES` Jay…Zed (`src/bots/lineup.ts:7-35`). `replacementName(p)`
  adds " 2", " 3"… after 17 (`lineup.ts:148-157`). `nextReplacementName` skips seated names (`:160-167`). A cash
  bot on $0 is replaced in `nextHand` with the next replacement name and the same seat
  (`src/table/session.ts:685-736`). Seat 3's Cal busting gives **Jay**, never Gus
  (`tests/table/replace-bot.acceptance.test.ts:27-30`; e2e scene `stats-replaced`,
  `e2e/support/table-scenes.tsx:111-117`). See Q-1.
- Default 6-max table: seats 1 Ava, 2 Ben, 3 Cal, 4 Dee, 5 You, 6 Eli (`configForPlayers`,
  `src/table/session.ts:176-192`; `tests/ui/table.acceptance.test.tsx:27-28`). In the live app the Mixed line-up
  names bots clockwise from the user (`seatLineUp`, `lineup.ts:60-83`): the same five names, on other seats.
- Theme tokens: `BRAND` and `CHIP_ART` in `src/ui/theme.ts:1-17`. The seat box is `#1a1d22` with border
  `#343a43`, 12 px text, padding 6/10, min 132 × 58, max 190 px wide (`src/ui/styles.css:790-812`). The name is
  14 px / 17 px bold (`:838-842`). The name ellipsis rule targets `.seat > [data-part='name']` (`:819-825`). The
  corners and edges are taken: the won-chips pill is top-left (`:985-993`), To act is top-centre (`:916-927`), the
  dealer is top-right (`:929-935`), the card back is right-inside (`:827-836`), and bets are outside each side
  (`:960-983`).
- Tests: `npm test` = Vitest + coverage (`package.json` `test`; UI code is under the 70 % overall threshold,
  `vite.config.ts:18-24`). SSR tests use `renderToString(<TableView …/>)` and regex seat parsing
  (`tests/ui/table-display.acceptance.test.tsx:28-63`). `npm run e2e` runs Playwright in Chromium and WebKit at
  1280 × 720 (`playwright.config.ts`). Harness scenes come from `buildTableScenes` / `openTableScene`
  (`e2e/support/table-harness-bundle.ts:445-504`, scenes in `e2e/support/table-scenes.tsx:63-170`). The axe
  helper is `expectNoSeriousAxeViolations` (`e2e/support/axe.ts`). The wide-font stand-in is
  `* { font-family: Verdana, "DejaVu Sans", sans-serif !important; }` (`e2e/banter.spec.ts:36-40`).
- **Existing tests that pin seat markup, text or layout.** Under D-1 (name-row badge, seat box size unchanged)
  **no locked test needs an edit.** Each must stay green:
  - `tests/ui/english-copy.acceptance.test.tsx` (TASK-3.19, locked): every text run on the table must match the
    copy list. "Av" etc. are new text runs. **Fix:** add the `avatar` entry and `{initials}` placeholder to the
    unlocked `tests/ui/table-copy.ts`, and add `avatar` to `BASE` in `SCENE_COPY` (the file's maintenance
    rule, lines 3-4).
  - `tests/ui/table-display.acceptance.test.tsx` (TASK-3.3, locked): `part(body,'name')` regex
    `<span data-part="name"[^>]*>(.*?)</span>` must still give "Ben". `seatItems` regex forbids nested `<li>`.
    Card-back count per seat. Keep the name span exactly `<span data-part="name">Ben</span>` and outside the
    badge.
  - `tests/ui/table.acceptance.test.tsx` (TASK-3.1/3.15, locked): the name regex `<span data-part="name">([^<]*)</span>`.
    7 `<button` tags. No `data-card=` before a deal. The badge adds no button and no `data-card`.
  - `tests/ui/seat-stats-target.test.tsx` (unlocked): name matches `^[A-Z][a-z]+$`. One button per bot seat. The
    `data-part` list is the same with and without the stats button.
  - `tests/ui/opponent-styles.acceptance.test.tsx` (TASK-12.2, locked): exact `<span class="seat-line"><span
    data-part="stack">$146</span></span>`, no `' · '` in a bot seat's text when styles are off, and equal
    `<svg` counts. The badge doesn't touch `seat-line` and has no SVG.
  - `tests/ui/sit-and-go-empty-seat.acceptance.test.tsx` (TASK-5.2, locked): the empty seat's body is exactly
    `<span class="visually-hidden">Empty seat</span>`. Other seats contain `<span data-part="name">${name}</span>`.
    So no badge on empty seats (A-2).
  - `tests/ui/table-art.acceptance.test.tsx`, `e2e/table-art.spec.ts` (TASK-4.4, locked): dealer once, felt and
    rail pixels with `.table-seats` hidden. Not affected.
  - `tests/ui/seat-chips.acceptance.test.tsx`, `e2e/seat-chips.spec.ts` (TASK-4.5, locked): chip markup, and
    bets/won pills clear of seats, To act, dealer, board, pot, result and header at 6 and 10 seats in both fonts.
    The badge sits inside the name row, so seat boxes don't move.
  - `tests/ui/banter.acceptance.test.tsx`, `e2e/banter.spec.ts` (TASK-4.2, locked): the bubble layer at slot
    centres and its clearance at 2–10 seats in both fonts. Seat sizes are unchanged, so it is not affected.
  - `e2e/table-display.spec.ts` (TASK-3.3/10.2, locked): the user seat has exactly 2 `img` roles, no bot seat
    border is red, and the bot card back is 30 × 42. The badge is `aria-hidden`, not on the user seat, and has
    no border.
  - `e2e/branded-table.spec.ts` (TASK-3.16, locked): at 10 seats every seat is in the window and clear of the
    header, with name and stack visible. `.seat-line` colour is `rgb(201, 206, 214)`. Not affected.
  - `e2e/table-controls.spec.ts` (TASK-3.17, locked): tab order and 44 px targets. The badge is not focusable.
  - `e2e/opponent-stats.spec.ts` (TASK-3.14), `e2e/opponent-styles.spec.ts` (TASK-12.2),
    `e2e/sit-and-go-empty-seat.spec.ts` (TASK-5.2), `e2e/lineup-choice.spec.ts` (TASK-2.5), `e2e/table.spec.ts`
    (TASK-3.1) (all locked): they read `[data-part="name"]` text, which is unchanged.
  - `e2e/responsive-table.spec.ts` (TASK-3.6, locked, slow group): seat fit and overlap. Seat boxes are unchanged.
  - `e2e/money-format.spec.ts`, `tests/ui/money-format.acceptance.test.tsx` (TASK-3.19, locked): no `$` in a
    sit-and-go. The badges have letters only.
  - `e2e/table.visual.spec.ts` (TASK-4.4, locked; **file unchanged**) with
    `e2e/table.visual.spec.ts-snapshots/table-preflop-{chromium,webkit}-{darwin,linux}.png` (unlocked
    baselines, owner TASK-4.4): the `preflop-raise` scene now shows 5 badges, so **all 4 PNGs must be
    regenerated** (A-7). The 2 Linux ones come only from the `Visual` workflow, and **the user must review
    them**. Changing them makes the CI tooling group run (`tools/ci/tooling-changed.js:23`), which is expected.
    `tests/ci/visual-workflow.test.ts:66-75` only checks that the 4 files exist.
- Existing code to reuse:
  - `src/ui/theme.ts` → put the palette beside `BRAND` / `CHIP_ART`.
  - `tests/support/table-scenarios.ts` → `FLOP_BET`, `PREFLOP`, `KINGS_SHOWDOWN`, `withFinalStacks`,
    `SEAT_1_DEALT`, `TEN_SEAT_FLOP`, `userTurnAt`, `SCENARIO_CODE`.
  - `src/table/session.ts` → `nextHand`, `dealHand`, `seatSession`, `configForPlayers`.
  - `src/bots/lineup.ts` → `BOT_NAMES`, `REPLACEMENT_NAMES`, `replacementName`.
  - `tests/ui/table-display.acceptance.test.tsx:28-63` → the `render` / `seatItems` / `part` SSR pattern
    (copy the pattern; don't import from a test file).
  - `e2e/support/table-harness-bundle.ts` → `buildTableScenes`, `openTableScene`, `stubReplayWords`.
    `e2e/support/table-locators.ts` → `seatItems`, `box`, `expectSeatsFit`, `nextTurn`. `e2e/support/axe.ts` →
    `expectNoSeriousAxeViolations`. `e2e/table-display.spec.ts:30-40` → the live-app `openApp` pattern (WORDS
    `[0x9e3779b9, 1, 2, 3]`). `e2e/branded-table.spec.ts:206-239` → the request-origin check.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | Badge look and placement: a rounded pill on the name line, just before the name, 17 px tall (the name's line height), min 24 px wide, padding 0 5px, radius 9px, 11 px bold text centred, 5 px gap to the name. The seat box size and every other seat part stay where they are. | (b) 26 px circle inside the seat's left edge (cuts style labels sooner, widens seats, risks 10-seat layout tests); (c) 24 px circle on the bottom-left corner (pokes toward neighbours) | Readable, conventional, and no seat moves or resizes | yes | user (Q-2, auto-accepted 2026-12-01) |
| D-2 | Badge colours: light fills with dark text `#14171C` (the bubble text colour): seat 1 `#7FB3F5` blue, 2 `#F2A65A` orange, 3 `#8FD694` green, 4 `#E58FD0` pink, 5 `#F5D76E` yellow, 6 `#6ED3CF` teal, 7 `#B9A3F5` lavender, 8 `#F28B82` coral, 9 `#C5E17A` lime, 10 `#9EC1D9` steel blue. Text contrast 7.5–12.7:1; each badge stands out on the dark `#1a1d22` seat by 7:1 or more. | (b) darker fills with white text (5.5–7.6:1, only ~2.2–3:1 against the seat); (c) a user-supplied palette | Highest contrast and visibility on the dark seat | yes | user (Q-3, auto-accepted 2026-12-01) |
| D-3 | AC#4 is verified with the real replacement flow: Cal (seat 3) busts, Jay replaces him, and seat 3's badge reads "Ja" at the next dealt hand in seat 3's colour as before. AC#4's "Gus" can't be a replacement (Gus is `BOT_NAMES[6]`; replacements are Jay…Zed, `src/bots/lineup.ts:18-35`); the story doc notes this. | (b) also a hand-built table with seat 3 renamed "Gus"; (c) change replacement naming (out of scope) | Tests real behaviour, keeps the AC's intent | yes | user (Q-1, auto-accepted 2026-12-01) |
| D-4 | Badge code is UI-only (`src/ui`): initials come from the shown name at render time. `SeatView`, `tableView` and the engine are untouched. | Add `initials` / `colour` to `SeatView` | The name already identifies the bot (TASK-6.8 D-7). Adding a `SeatView` field would break tests that deep-compare seat views. | no | n/a |
| D-5 | The badge colour is keyed on seat number, not on bot or name. So a replacement keeps the seat colour, and a seat has the same colour at every table size. | Key by slot or by bot id | Task note: "keep it seat-indexed so a replacement bot keeps the seat colour". | no | task text |

## 5. Design

### Files to create / modify
- `src/ui/theme.ts` — modify: `SEAT_BADGE_FILLS`, `SEAT_BADGE_TEXT`, `seatBadgeFill(seat)`
- `src/ui/table/AvatarBadge.tsx` — new: `avatarInitials(name)`, `AvatarBadge` component
- `src/ui/table/Table.tsx` — modify: bot `Seat` renders the name row with the badge
- `src/ui/styles.css` — modify: `.seat-name-row`, `.seat-avatar`
- `tests/support/contrast.ts` — new: `contrastRatio(a, b)` for `#RRGGBB` and `rgb(r, g, b)` strings
- `tests/ui/avatar-badge.acceptance.test.tsx` — new acceptance: SPEC-01, SPEC-02, SPEC-03, SPEC-04
- `tests/ui/avatar-badge.test.tsx` — new unit: SPEC-05, SPEC-06
- `tests/ui/table-copy.ts` — modify: `avatar` entry, `{initials}` placeholder, `avatar` in `BASE`
- `e2e/avatar-badge.spec.ts` — new acceptance: SPEC-07, SPEC-08, SPEC-09
- `e2e/support/table-scenes.tsx` — modify: scenes `players-2` … `players-10` (= `userTurnAt(n)`, no bubbles)
- `e2e/support/table-harness-bundle.ts` — modify: add `'players-2'` … `'players-10'` to `TableScene`
- `e2e/table.visual.spec.ts-snapshots/table-preflop-chromium-darwin.png` — regenerated baseline (local macOS)
- `e2e/table.visual.spec.ts-snapshots/table-preflop-webkit-darwin.png` — regenerated baseline (local macOS)
- `e2e/table.visual.spec.ts-snapshots/table-preflop-chromium-linux.png` — regenerated baseline (Visual workflow artifact)
- `e2e/table.visual.spec.ts-snapshots/table-preflop-webkit-linux.png` — regenerated baseline (Visual workflow artifact)

### Components, interfaces and data
- `src/ui/theme.ts`:
  - `export const SEAT_BADGE_FILLS: readonly string[]` has exactly 10 upper-case `#RRGGBB` fills, index =
    seat − 1, all distinct (D-2).
  - `export const SEAT_BADGE_TEXT: string` is the badge text colour (D-2).
  - `export function seatBadgeFill(seat: number): string` returns `SEAT_BADGE_FILLS[seat - 1]`. It throws
    `RangeError('Seat must be a whole number from 1 to 10')` for anything else. Seats are always 1–10 in a
    valid config (`src/table/session.ts:341-345`), so the throw is only a guard.
- `src/ui/table/AvatarBadge.tsx`:
  - `export function avatarInitials(name: string): string` returns `Array.from(name).slice(0, 2).join('')`.
  - `export function AvatarBadge({ seat, name }: { readonly seat: number; readonly name: string }):
    React.JSX.Element` renders exactly
    `<span class="seat-avatar" data-part="avatar" aria-hidden="true" style="background-color:<fill>;color:<text>">Av</span>`
    with React's `style={{ backgroundColor: seatBadgeFill(seat), color: SEAT_BADGE_TEXT }}`.
- `Table.tsx` bot `Seat` (not user, not empty): replace `<span data-part="name">{seat.name}</span>` with
  `<span className="seat-name-row"><AvatarBadge seat={seat.seat} name={seat.name} /><span
  data-part="name">{seat.name}</span></span>`. The name span keeps no attributes. Nothing else in the seat
  changes, and the user and empty seats are untouched.
- CSS (D-1):
  - `.seat-name-row { display: flex; align-items: center; gap: 5px; min-width: 0; }`
  - `.seat-name-row > [data-part='name'] { min-width: 0; overflow: hidden; text-overflow: ellipsis; }`
  - `.seat-avatar { flex-shrink: 0; box-sizing: border-box; min-width: 24px; height: 17px; padding: 0 5px;
    border-radius: 9px; font-size: 11px; font-weight: 700; line-height: 17px; text-align: center; }`
  - The name row's height stays 17 px, so the seat box's height and width are unchanged for every name in
    the lists (the widest, "Quin" / "Jay 2", is far below the content width).

### Rules and algorithms
- Initials: Ava → "Av", Ben → "Be", Cal → "Ca", Dee → "De", Eli → "El", Quin → "Qu", Jay 2 → "Ja", "X" → "X".
- Colour: the seat number alone picks it. Seat 3 is `SEAT_BADGE_FILLS[2]` whether Cal or Jay sits there, at 4 or
  at 10 seats.
- Contrast: WCAG 2.x. For each sRGB channel c/255, use ≤ 0.04045 ? c/12.92 : ((c+0.055)/1.055)^2.4. Then
  L = 0.2126 R + 0.7152 G + 0.0722 B, and the ratio is (Lmax + 0.05)/(Lmin + 0.05). Example: `#F28B82` vs
  `#14171C` = 7.52.

### Error handling and configuration
- `seatBadgeFill` throws `RangeError` outside 1–10 (unreachable in valid state). There is no config and no
  persisted data.

## 6. Behaviour specification

### SPEC-01: A 6-max table shows each bot's initials badge
- Verifies: AC#1, DoD#1
- Behaviour: Given the default 6-max table (`FLOP_BET`: seats 1 Ava, 2 Ben, 3 Cal, 4 Dee, 6 Eli, user at 5),
  When `TableView` is rendered (SSR), Then the bot seats 1, 2, 3, 4 and 6 each contain exactly one
  `data-part="avatar"` span, with text "Av", "Be", "Ca", "De" and "El" in that order. Each span has
  `aria-hidden="true"` and comes before `<span data-part="name">Ava</span>` (etc.) inside a `seat-name-row`
  span. `part(body,'name')` still gives the full name. The user seat (5) has no `data-part="avatar"`.
- Verification: acceptance `tests/ui/avatar-badge.acceptance.test.tsx::a 6-max table shows Av, Be, Ca, De and El badges on the bot seats and none on yours`

### SPEC-02: Every name in the bot name lists renders its first two letters
- Verifies: AC#2, DoD#1
- Behaviour: Given every name in `BOT_NAMES` (9), `REPLACEMENT_NAMES` (17) and `replacementName(p)` for
  p = 17…34 ("Jay 2" … "Zed 2"), When `<AvatarBadge seat={1} name={n} />` is rendered with
  `renderToStaticMarkup`, Then the span's text equals `n.slice(0, 2)` (e.g. "Ivy" → "Iv", "Quin" → "Qu",
  "Jay 2" → "Ja") and is exactly 2 characters.
- Verification: acceptance `tests/ui/avatar-badge.acceptance.test.tsx::every bot and replacement name renders its first two letters`

### SPEC-03: Badge text meets 4.5:1 against the badge colour at every seat 1–10
- Verifies: AC#3, DoD#1
- Behaviour: Given seats 1–10, When `seatBadgeFill(seat)` and `SEAT_BADGE_TEXT` are compared with
  `contrastRatio`, Then every ratio is ≥ 4.5. All 10 fills are distinct `#RRGGBB` values. For tables of 2 to 10
  seats (`userTurnAt(n)` rendered by SSR, plus `SEAT_1_DEALT`), each badge's inline `background-color` equals
  its seat's fill and its `color` equals `SEAT_BADGE_TEXT`.
- Verification: acceptance `tests/ui/avatar-badge.acceptance.test.tsx::badge text has at least 4.5 to 1 contrast on its seat colour at every seat from 2 to 10 players`

### SPEC-04: A replacement bot shows its own initials in the seat's colour
- Verifies: AC#4, DoD#1
- Behaviour: Given `withFinalStacks([160, 222, 0, 160, 96, 165])` (Cal at seat 3 on $0), When `nextHand` runs
  and the next hand is dealt (`dealHand(…, SCENARIO_CODE)`) and `TableView` renders, Then seat 3's name is
  "Jay" and its badge reads "Ja" (D-3). The badge's `background-color` is the same as seat 3's badge before the bust ("Ca"). The other bot
  seats' badges are unchanged ("Av", "Be", "De", "El").
- Verification: acceptance `tests/ui/avatar-badge.acceptance.test.tsx::a busted bot's replacement shows its own initials in the same seat colour at the next hand`

### SPEC-05: Initials edge cases
- Verifies: AC#2
- Behaviour: `avatarInitials('Ava')` = "Av", `('Jay 2')` = "Ja", `('X')` = "X". `seatBadgeFill(1)` =
  `SEAT_BADGE_FILLS[0]`, `seatBadgeFill(10)` = `SEAT_BADGE_FILLS[9]`, and `seatBadgeFill(0)`, `(11)` and `(2.5)`
  throw `RangeError`.
- Verification: unit `tests/ui/avatar-badge.test.tsx::initials take the first two characters and seat colours cover seats 1 to 10 only`

### SPEC-06: No badge on the user's seat or an empty sit-and-go seat, and the copy list covers the badge
- Verifies: AC#1, DoD#2
- Behaviour: Given `SIT_AND_GO_EMPTY_SEAT` (seat 1 empty), When rendered, Then seat 1 has no
  `data-part="avatar"` and the user seat has none, while seats 2, 3, 4 and 6 have "Be", "Ca", "De" and "El". The
  locked `tests/ui/english-copy.acceptance.test.tsx` passes unchanged with the `avatar` copy entry
  (`'{initials}'`, placeholder built from the table's names) in `BASE`.
- Verification: unit `tests/ui/avatar-badge.test.tsx::no badge on the user seat or an empty seat`

### SPEC-07: In the browser, every badge at 2–10 seats has ≥ 4.5:1 contrast and axe finds no colour-contrast violation
- Verifies: AC#3, DoD#7, DoD#1
- Behaviour: In Chromium and WebKit at 1280 × 720, for scenes `players-2` … `players-10` and `seat-1`: every bot
  seat has one visible `[data-part="avatar"]`. Its text equals the first two characters of that seat's
  `[data-part="name"]` text. `contrastRatio(computed color, computed background-color)` is ≥ 4.5. Across the
  scenes, badges appear at seats 1–10. In each scene axe (default rules) reports no violation with id
  `color-contrast` (any impact) and `expectNoSeriousAxeViolations` passes.
- Verification: acceptance `e2e/avatar-badge.spec.ts::every bot badge at 2 to 10 seats has readable contrast and axe finds no colour-contrast violation`

### SPEC-08: Badges sit inside their seat without moving it, in default and wide fonts
- Verifies: AC#1, DoD#7
- Behaviour: At 1280 × 720 in the default font and the wide-font stand-in, for `players-10`, `players-6` and
  `ten-seat-bets`: `expectSeatsFit(page, n)` passes. Each badge's box is inside its seat `li`'s box and doesn't
  intersect that seat's `[data-part="name"]`, `.seat-line`, `[data-part="action"]`, card back, To act, dealer or
  chips boxes. Its height is 17 ± 1 px. Each bot seat's `li` box is within 0.5 px of its size with the badges
  hidden (`.seat-avatar { display: none }` injected), in both width and height.
- Verification: acceptance `e2e/avatar-badge.spec.ts::badges sit inside their seats without moving or resizing them in default and wide fonts`

### SPEC-09: Live app flow: the default game shows a badge per bot, axe clean, no outside requests
- Verifies: AC#1, DoD#7, DoD#8, DoD#12
- Behaviour: Given the live app with replay words stubbed to `[0x9e3779b9, 1, 2, 3]` (`/` → New game → Start
  game, default 6-max Mixed cash), When the user's first turn comes (`nextTurn` = 'user'), Then each of the 5
  bot seats shows a badge equal to the first two letters of its name. The sorted badge texts are
  `["Av", "Be", "Ca", "De", "El"]`, and the user seat has no badge. `expectNoSeriousAxeViolations` passes, and
  every request the page made has the app's own origin. (DoD#12: no service worker exists yet (E13-S07), so
  there is no offline check.)
- Verification: acceptance `e2e/avatar-badge.spec.ts::a new default game shows each bot's initials badge with no outside requests`

### SPEC-10: Visual baseline refreshed with the badges
- Verifies: DoD#7, DoD#10
- Behaviour: The locked `e2e/table.visual.spec.ts` is unchanged and passes against the 4 regenerated
  `table-preflop-*.png` baselines (A-7). The `Visual` workflow on the branch is green. The 4 paths are listed as
  awaiting the user's review.
- Verification: command `npx playwright test e2e/table.visual.spec.ts && git diff --quiet main -- e2e/table.visual.spec.ts`

### SPEC-11: Quality gates; engine, bots, advice and stats untouched
- Verifies: DoD#2, DoD#3, DoD#4, DoD#5, DoD#6, DoD#9, DoD#10, DoD#11
- Behaviour: `npm run lint`, `npm run typecheck` and `npm test` pass with zero errors. Coverage thresholds hold.
  The golden-spot suite passes (inside `npm test`). Nothing under `src/engine`, `src/bots`, `src/advice`,
  `src/stats`, `src/playtest`, `src/storage` or `src/table` changes, so the boundary checks and the playtest are
  unaffected (DoD#5/#6). No strategy content is added (DoD#9 n/a). No locked test file changes. CI is green on
  the branch (DoD#10). The story doc is published to Backlog by the orchestrator (DoD#11).
- Verification: command `npm run lint && npm run typecheck && npm test && git diff --quiet main -- src/engine src/bots src/advice src/stats src/playtest src/storage src/table tests/ui/english-copy.acceptance.test.tsx tests/ui/table-display.acceptance.test.tsx tests/ui/sit-and-go-empty-seat.acceptance.test.tsx tests/ui/opponent-styles.acceptance.test.tsx e2e/table.visual.spec.ts e2e/seat-chips.spec.ts e2e/banter.spec.ts`

## 7. Edge cases
- Heads-up (2 seats): one bot at seat 1, which gets a badge (SPEC-03, SPEC-07).
- 10 seats, the crowded layout: seat boxes are unchanged (SPEC-08), in default and wide fonts.
- User at seat 1, so a badge shows at seat 5: `seat-1` scene / `SEAT_1_DEALT` (SPEC-03, SPEC-07).
- Replacement mid-session keeps the seat colour and changes the letters (SPEC-04).
- Numbered replacement names ("Jay 2") give "Ja" (SPEC-02, SPEC-05). Shared initials with "Jay" (A-8).
- One-character name from a hand-made record shows one character (SPEC-05).
- Empty sit-and-go seat: no badge, and its markup is unchanged (SPEC-06).
- Seat stats panel open / button hover: the badge sits under the transparent stats button, unchanged. N/A for a
  new test.
- Bubbles over a seat: the bubble layer is above (z-index 4). Its placement doesn't depend on the badge. Covered
  by the locked `e2e/banter.spec.ts`.
- Invalid seat number: only a guard (SPEC-05).

## 8. Security considerations
- Trust boundaries: names come from validated configs and records (`isSeatName`, 1–40 chars). They are rendered
  as React text (escaped) and are never HTML. Colours are constants, never user input.
- No authn/authz, secrets, logging, randomness or new dependencies. No network: SPEC-09 checks request origins
  (DoD#8).

## 9. Non-functional
- Layout: seat boxes keep their size in Chromium and WebKit at 1280 × 720 in default and wide fonts (SPEC-08).
- Accessibility: badge text contrast ≥ 4.5:1 (recommended palette ≥ 7.5:1) and axe clean (SPEC-07, SPEC-09).
  No change to the reading or tab order (A-1).
- Performance: one extra span per bot seat. No measurable cost, and no speed test (slow-group rule).

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run dev`, then New game → Start game. Each bot seat shows a coloured initials badge before
  its name. Also try 10 players and 2 players, and bust a bot in a cash game to see the replacement's letters in
  the same colour. E2E: `npx playwright test e2e/avatar-badge.spec.ts e2e/table.visual.spec.ts
  e2e/table-display.spec.ts e2e/branded-table.spec.ts e2e/seat-chips.spec.ts e2e/banter.spec.ts
  e2e/table-controls.spec.ts e2e/opponent-stats.spec.ts e2e/sit-and-go-empty-seat.spec.ts`
- New tests:
  - `tests/ui/avatar-badge.acceptance.test.tsx` → SPEC-01, SPEC-02, SPEC-03, SPEC-04
  - `tests/ui/avatar-badge.test.tsx` → SPEC-05, SPEC-06
  - `e2e/avatar-badge.spec.ts` → SPEC-07, SPEC-08, SPEC-09
  - `tests/support/contrast.ts` → helper for SPEC-03 and SPEC-07 (and a known-value check inside SPEC-05's
    file: `contrastRatio('#FFFFFF', '#000000')` = 21, `('#F28B82', '#14171C')` ≈ 7.52)
- Baseline flow (A-7): run `npx playwright test e2e/table.visual.spec.ts --update-snapshots` on macOS for the 2
  darwin PNGs. Push, then take the 2 Linux PNGs from the failed `Visual` run's `card-visual-baselines`
  artifact (or `gh workflow run visual.yml --ref doit/TASK-4.7 -f update=true`). Commit them unchanged and
  re-run `Visual` until it is green.
- Builder: probes go only in the scratchpad, never in the repo.
- Judge scenario:
  1. Run the new tests and the listed existing e2e specs in both browsers. `npm test`, lint and typecheck.
  2. In `npm run dev`, start a 6-max Mixed cash game: five badges "Av" "Be" "Ca" "De" "El", each before its
     name, each in a different colour, none on your seat. Start a 10-player game: nothing overlaps or moves.
     Start a sit-and-go and play until a bot busts: its empty seat has no badge. In cash, keep playing until a
     bot busts: the replacement ("Jay") shows "Ja" in the same seat colour.
  3. Look at the regenerated `table-preflop-*.png` baselines.

## 11. Open questions
None. Q-1, Q-2 and Q-3 are answered (see §12).

## 12. Clarifications log
See `doit/TASK-4.7/qa.md`.
- Q-1 (2026-12-01, autopilot): (a) verify AC#4 with the real replacement Jay → "Ja" (D-3).
- Q-2 (2026-12-01, autopilot): (a) 17 px pill before the name on the name line (D-1).
- Q-3 (2026-12-01, autopilot): (a) light palette with `#14171C` text (D-2).
