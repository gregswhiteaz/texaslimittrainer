# Spec: TASK-14.4 — Card back swatches work by keyboard and touch and mark the choice without colour

Status: READY (approved 2026-12-12, autopilot; Q-1 auto-accepted)
Task: TASK-14.4 · Parent/epic: TASK-14 · Requirements: REQ-101.3 (outline + check mark), REQ-101.8, REQ-101.10 · Dream: tlh-fixes-and-prefs

## 1. Summary
The Card back radio group from TASK-14.2 shows which swatch is chosen only through the small native radio dot.
This story marks the selected swatch with an outline around its card art and a check mark badge on it, so the
choice is visible without colour. It also proves, in Chromium and WebKit, that every swatch's touch target is at
least 44 x 44 CSS px on desktop and phone widths, and that the group works by keyboard alone (Tab in, Right Arrow,
Space, saved). The native radios, their names, their order, their saving path and the Tab order stay as they are.

## 2. Scope
- In scope:
  - `src/ui/cards/PlayingCard.tsx`: `CardBackSwatch` takes a `selected` prop. It wraps the unchanged
    `<span class="card-back-swatch" aria-hidden="true">` in a positioned preview span and, only when `selected`,
    adds an `aria-hidden` check mark badge.
  - `src/ui/settings/SettingsScreen.tsx`: pass `selected={cardBackOf(settings) === value}` to `CardBackSwatch`.
  - `src/ui/styles.css`: the outline on the checked radio's swatch, the badge look and position.
  - One new component acceptance test, one new e2e journey (Chromium + WebKit).
  - `docs/ui/navigation.md`: replace the "come with TASK-14.4" sentence with the marking, and list the new tests.
- Not doing:
  - No change to the radios themselves: still native `<input type="radio" name="card-back">`, still visible,
    still 44 x 44 px (`src/ui/styles.css:2280-2286`), same names, order, `disabled` and `onChange`.
  - No change to the swatch art or to the `<span class="card-back-swatch" aria-hidden="true"><svg …/></span>`
    markup (the locked regex in `tests/ui/card-back-picker.acceptance.test.tsx:179` needs it byte-for-byte).
  - No new focusable element, input, text, Tab stop or accessible-name change. No custom keyboard handling: arrow
    keys and Space are the browser's native radio-group behaviour.
  - No marking for the other Settings radio groups (Default speed, Deck colours).
  - No change to settings storage, `package.json`, dependencies, visual baselines or `e2e/support/screen-list.ts`.
  - No edit to any locked test (none is expected to fail; see §3 "Locked tests checked").
- Scope budget: files=6, lines=360   (PlayingCard ≈ 25, SettingsScreen ≈ 2, styles ≈ 35, navigation.md ≈ 10, new
  acceptance test ≈ 120, new e2e ≈ 165)

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | "Phone layout" is measured at 375 x 800 and 320 x 800 CSS px; "desktop" is the default 1280 x 720 viewport. | yes | Same phone widths as `e2e/config-phone-width.spec.ts:4`; 1280 x 720 is `playwright.config.ts:3`. | Use Playwright device presets (iPhone) |
| A-2 | A swatch's "touch target" is both its `<label>` (the whole row is clickable) and its radio input; each is measured with `boundingBox()` and must be >= 44 x 44. | yes | The label is what a finger hits; the input is the control axe and keyboard use. Measuring both cannot pass by accident. | Measure only the input (already done in `e2e/settings.spec.ts:108-114`) |
| A-3 | "Viewed with colour removed" is tested by adding `html { filter: grayscale(1) }` with `page.addStyleTag` (allowed on the CSP-free build at port 4173, `playwright.config.ts:21-25`) and checking that the outline and check mark are present and have at least 3:1 greyscale contrast against what is behind them. | yes | A computed-style check alone would not prove visibility without colour; a 3:1 greyscale contrast check (WCAG 1.4.11 non-text contrast) does, without a pixel baseline. | A new visual baseline of the group in greyscale (adds a snapshot to maintain) |
| A-4 | The check mark is rendered by React only for the selected choice; the outline comes from CSS on `input:checked + .card-back-preview .card-back-swatch`. Both follow the same controlled `checked` value. | yes | React rendering lets the happy-dom test check "selected alone" cheaply; `:checked +` needs no extra class on the locked swatch span. | Both by CSS (then only e2e can see the check mark) |
| A-5 | The keyboard journey starts from focus on the Deck colours radio that is checked (`Two-colour` on a fresh install), so one plain Tab lands in the Card back group. | yes | That is the Tab stop just before Card back in the locked Tab order (`e2e/settings.spec.ts:96-104`). Radios are reached by plain Tab in WebKit too; `buttonTabKey` is only needed for buttons. | Walk Tab from the heading |
| A-6 | Native radio groups check the radio when Right Arrow moves to it, so Green is already checked before Space; Space on the focused checked radio keeps it checked. The test asserts the state after Right Arrow + Space, as the AC states, and that the save is `'green'`. | yes | Browser behaviour for native radios in Chromium and WebKit; the AC outcome is the same. | Assert Green is unchecked after the arrow (wrong for native radios) |

## 3. Current system
- Picker markup: `SettingsContent` renders `<fieldset class="settings-choice card-back-choice">` with
  `<legend>Card back</legend>` and, for each of `CARD_BACKS`, `<label><input type="radio" name="card-back" …/>
  <CardBackSwatch back={value} />{CARD_BACK_LABELS[value]}</label>` (`src/ui/settings/SettingsScreen.tsx:209-228`).
  It is shared by the Settings screen and the in-session overlay (TASK-14.2 story doc).
- `CardBackSwatch` = `<span className="card-back-swatch" aria-hidden="true"><CardBack size="small" back={back} /></span>`
  (`src/ui/cards/PlayingCard.tsx:192-199`); the small back is 30 x 42 px.
- CSS: `.settings-choice` flex wrap gap 8px 24px; label flex, gap 12px, min-height 44px; input 44 x 44 px
  (`src/ui/styles.css:2254-2286`); `.card-back-swatch` inline-flex (`:2288-2297`). Settings section background
  `#1a1d22` (`:2182-2187`), page `#0e0f12`, text `#f2f3f5` (`:1-6`). Phone breakpoint `max-width: 759px`
  (`:2103`).
- App style for a strong ring: `outline: 3px solid #f2f3f5; outline-offset: 2px` (`src/ui/styles.css:1216-1219`).
  Check mark art: `CheckPanel` draws path `M5 12.5 L10 17.5 L19 7`, stroke `#34c759`, width 3, round caps, on a
  black panel (`src/ui/table/CheckPanel.tsx:3-17`).
- Keyboard and size today: `e2e/settings.spec.ts:62-125` already checks every Settings control is native, in the
  Tab order (Card back's stop is the checked radio, `Blue`) and has a >= 44 x 44 box, at 1280 x 720 only. It does
  not check arrow keys, Space, saving, phone widths or the label box.
- Tests: Vitest (`npm test` = `vitest run --coverage`), happy-dom + `createRoot` or `renderToStaticMarkup`
  (`tests/ui/card-back-picker.acceptance.test.tsx:1-75`). Playwright Chromium + WebKit (`playwright.config.ts:16-19`).
  axe helper `expectNoSeriousAxeViolations` (`e2e/support/axe.ts:10`); store reader `readStore`
  (`e2e/support/hand-records.ts:8`).
- Locked tests checked (could they fail?):
  - `tests/ui/card-back-picker.acceptance.test.tsx:179` regex needs `<span class="card-back-swatch" aria-hidden="true"><svg…></svg></span>`
    unchanged with nothing else inside the span → the badge goes outside that span, in the new wrapper. `:113`,
    `:117`, `:167` select `.card-back-swatch` by class token → the wrapper uses another class
    (`card-back-preview`), the badge svg has no `data-card`. `:161` names labels by text minus `aria-hidden` →
    badge is `aria-hidden` and has no text. Not affected.
  - `tests/ui/settings-overlay.acceptance.test.tsx:162-163` counts 11 `<input>` while loading → no new input. Not
    affected.
  - `e2e/settings.spec.ts:66-125` control list, Tab order (label `textContent`) and 44 x 44 loop → no new focusable
    element and no text in the badge. Not affected.
  - Visual baselines: only `e2e/cards.visual.spec.ts` and `e2e/table.visual.spec.ts` use `toHaveScreenshot`;
    neither opens Settings or the overlay (grep "settings" in both: no match). Not affected.
  - Planned re-pins: none.
- Existing code to reuse (path → what to reuse instead of writing new):
  - `src/ui/table/CheckPanel.tsx` → the check path `M5 12.5 L10 17.5 L19 7`, stroke `#34c759`, width 3, round
    caps/joins, `viewBox="0 0 24 24"`, `focusable="false"` (copy the path or export a shared constant).
  - `src/ui/settings/SettingsScreen.tsx` → `cardBackOf` for `selected`.
  - `e2e/settings.spec.ts:20-25` → the `openSettings` steps (copy; it is not exported).
  - `e2e/card-back-picker.spec.ts:14-21` → `cardBackGroup`, `cardBackRadio`, `storedCardBack` pattern.
  - `e2e/support/axe.ts` → `expectNoSeriousAxeViolations`; `e2e/support/hand-records.ts` → `readStore`.
  - `tests/ui/card-back-picker.acceptance.test.tsx` → render helpers pattern (`screenMarkup`, `dialogMarkup`,
    `parse`, `mount`).

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | Keep the native radio visible next to each swatch; add marking around the swatch, do not replace the radio. | Hide the radio and make the swatch the control | Keeps 44 x 44, Tab order, arrow keys, axe and every locked test as they are. | no | n/a |
| D-2 | Look of the outline and the check mark (see Q-1). | see Q-1 | Q-1 answered in qa.md: recommended option A auto-accepted. | yes | pending |
| D-3 | The badge lives in a new `span.card-back-preview` wrapper (position: relative) around the unchanged swatch span. | Put the badge inside `.card-back-swatch` | The locked regex (`tests/ui/card-back-picker.acceptance.test.tsx:179`) forbids anything else inside the swatch span. | no | n/a |
| D-4 | One new e2e journey file holds greyscale marking, touch sizes at three widths, and the keyboard flow. | Extend `e2e/settings.spec.ts` (locked) | Lean CI (one journey) and no locked-test edit. | no | n/a |

## 5. Design

### Files to create / modify
- `src/ui/cards/PlayingCard.tsx` — `CardBackSwatch({ back, selected })`: wrapper, unchanged swatch span, badge when selected.
- `src/ui/settings/SettingsScreen.tsx` — pass `selected={cardBackOf(settings) === value}`.
- `src/ui/styles.css` — `.card-back-preview`, outline on `input:checked + .card-back-preview .card-back-swatch`, `.card-back-check`.
- `tests/ui/card-back-marking.acceptance.test.tsx` — new component acceptance test (SPEC-01, SPEC-02).
- `e2e/card-back-marking.spec.ts` — new e2e journey (SPEC-03).
- `docs/ui/navigation.md` — Card back paragraph (line 71-79) and tests list (near line 348).

### Components, interfaces and data
- `export function CardBackSwatch({ back, selected }: { back: CardBackChoice; selected: boolean }): React.JSX.Element`
  renders exactly:
  ```
  <span class="card-back-preview">
    <span class="card-back-swatch" aria-hidden="true"><svg …CardBack small…/></span>
    {selected && <span class="card-back-check" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path d="M5 12.5 L10 17.5 L19 7" …/></svg></span>}
  </span>
  ```
  The wrapper is the input's next sibling (so `input:checked + .card-back-preview` matches). No `data-card`,
  `role`, `aria-label`, `tabindex` or text on the wrapper or the badge.
- `SettingsScreen.tsx` passes `selected={cardBackOf(settings) === value}`, the same expression as `checked`.

### Rules and algorithms
- Outline (shown on the checked radio's swatch only): per Q-1. Recommended: `outline: 3px solid #f2f3f5;
  outline-offset: 2px` on `.card-back-swatch`, plus `border-radius` matching the card art.
  Unchecked swatches: no outline (`outline-style: none`).
- Check mark badge: per Q-1. Recommended: an 18 x 18 px black (`#000`) circle with a 1px `#f2f3f5` ring,
  absolutely positioned over the swatch's top-right corner (top: -7px; right: -7px of `.card-back-preview`),
  containing the CheckPanel green check (`#34c759`). `pointer-events: none` so clicks reach the label.
- Contrast (used by the e2e test): grey(c) = 0.2126 R + 0.7152 G + 0.0722 B on 0–255 sRGB values (the CSS
  `grayscale(1)` matrix); relative luminance L of grey(c) per WCAG; contrast = (L1 + 0.05) / (L2 + 0.05). The
  outline colour is compared with the first non-transparent `background-color` walking up from the swatch
  (`#1a1d22` on the screen; the overlay's box colour in the dialog). Worked example: `#f2f3f5` → grey ≈ 242.9 →
  L ≈ 0.89; `#1a1d22` → grey ≈ 28.7 → L ≈ 0.012; contrast ≈ 15.0 ≥ 3. The check stroke `#34c759` → grey ≈
  159.8 → L ≈ 0.35 against the badge `#000` (L = 0) → contrast ≈ 8.0 ≥ 3.

### Error handling and configuration
- None new. Loading state: radios disabled, Blue checked → Blue shows the outline and badge (same `checked`).

## 6. Behaviour specification

### SPEC-01: Only the selected swatch carries the check mark, on the screen, the overlay and while loading
- Verifies: AC#1, DoD#1
- Behaviour: Given the Settings screen and the Settings overlay rendered with `cardBack` set to each of logo,
  blue, green, red, and with settings `undefined` (loading), When the Card back group is inspected, Then exactly
  one `.card-back-check` exists in the group, it is inside the label of the checked radio (the chosen back; Blue
  while loading), it is inside a `.card-back-preview` that is the radio's next element sibling, and the
  `.card-back-swatch` span markup is unchanged (`aria-hidden="true"`, one svg child with `data-back` = that
  label's value). After clicking Green in a mounted `SettingsContent` with state (happy-dom), the badge moves to
  Green's label and no other label has one.
- Verification: acceptance `tests/ui/card-back-marking.acceptance.test.tsx::only the selected swatch has a check mark`

### SPEC-02: The check mark adds nothing for assistive tech or the keyboard
- Verifies: AC#1, AC#3
- Behaviour: Given the Settings screen with Green chosen, When the group is inspected, Then the badge has
  `aria-hidden="true"`, its svg has `focusable="false"`, neither has `tabindex`, `role` or text; the group has
  exactly 4 inputs; each label's text minus `aria-hidden` content is still `Logo`, `Blue`, `Green`, `Red`.
- Verification: acceptance `tests/ui/card-back-marking.acceptance.test.tsx::the check mark adds no name, text or Tab stop`

### SPEC-03: Journey — greyscale marking, 44 x 44 on desktop and phone, keyboard-only select and save (Chromium and WebKit)
- Verifies: AC#1, AC#2, AC#3, DoD#1, DoD#4, DoD#5
- Behaviour: Given a fresh profile at 1280 x 720 on the Settings screen with Blue checked and
  `html { filter: grayscale(1) }` added,
  When each of Logo, Green, Red, Blue is clicked in turn, Then after each click the clicked swatch alone has
  `outline-style` `solid`, `outline-width` >= 2px and a greyscale outline contrast >= 3:1 (§5 rule) and alone
  contains a visible `.card-back-check` whose box is >= 12 x 12 px and overlaps the swatch's box; the other three
  have `outline-style` `none` and no `.card-back-check`.
  And When each of the four labels and radios is measured with `boundingBox()` at 1280 x 720, 375 x 800 and
  320 x 800, Then every width and height is >= 44.
  And Given back at 1280 x 720 with Blue checked and focus on the checked Deck colours radio (`Two-colour`), When
  Tab is pressed, Then the Blue radio is focused; When Right Arrow then Space are pressed, Then the Green radio is
  focused and checked, Blue is not checked, Green's swatch has the outline and the check mark, and the stored
  settings record's `cardBack` becomes `'green'` (polled via `readStore('settings')`); after `page.reload()` and
  reopening Settings, Green is checked.
  And axe reports no serious or critical violation on the Settings screen, and every request during the test is
  to `http://localhost:4173`.
- Verification: acceptance `e2e/card-back-marking.spec.ts::card back swatches are marked without colour, are 44x44 on desktop and phone, and work by keyboard`

### SPEC-04: Lint, types, tests and coverage
- Verifies: DoD#2, DoD#3
- Behaviour: Given the change, When the commands run, Then all pass with zero errors and the Vitest coverage
  thresholds still hold.
- Verification: command `npm run lint && npm run typecheck && npm test`

### SPEC-05: Existing Settings checks and the accessibility sweep still pass
- Verifies: DoD#4
- Behaviour: Given the change, When the existing picker, Settings and sweep e2e specs run in Chromium and WebKit
  (after `npm test` has finished, not in parallel), Then all pass with no edits to them.
- Verification: command `npm run e2e -- e2e/settings.spec.ts e2e/card-back-picker.spec.ts e2e/a11y-sweep.spec.ts e2e/card-back-marking.spec.ts`

### SPEC-06: No package change, no slow test
- Verifies: DoD#5, DoD#6
- Behaviour: Given the branch, When `package.json` is diffed against `main`, Then there is no change, and no
  timing test is added to every-push runs.
- Verification: command `git diff --stat main -- package.json` (empty output)

### SPEC-07: CI green and story doc published
- Verifies: DoD#7, DoD#8
- Behaviour: Given the pushed branch, When CI runs, Then the latest CI run on `doit/TASK-14.4` is success, and
  the TASK-14.4 story doc is listed in Backlog docs.
- Verification: manual `gh run list --branch doit/TASK-14.4 --limit 5` shows the latest CI run as success; `backlog doc list --plain` lists the TASK-14.4 story doc

## 7. Edge cases
- Settings loading: Blue checked and disabled shows the marking — SPEC-01.
- Selection changes: marking moves with the choice, never on two swatches — SPEC-01, SPEC-03.
- Phone widths: labels wrap to two rows; each still >= 44 x 44; the badge (-7px offset) stays inside the 12px
  label gap and does not overlap the radio — SPEC-03 measures sizes; overlap is a design rule.
- Overlay: same `SettingsContent`, covered by SPEC-01 (dialog markup).
- Save fails: existing revert path (`tests/ui/settings-save-failed.acceptance.test.tsx`) reverts `checked`, so the
  marking reverts with it. N/A for new tests.
- Right Arrow on Red wraps to Logo: native behaviour, not in the AC. N/A.
- Forced colours / high contrast mode: outline survives (`outline` is kept in forced colours); not in the AC. N/A.

## 8. Security considerations
- No new input surface, storage, network, dependency, secret or randomness. The badge is static inline SVG.
  SPEC-03 checks no outside requests.

## 9. Non-functional
- Accessibility: REQ-101.3 non-colour marking (greyscale contrast >= 3:1, SPEC-03); REQ-101.8 44 x 44 at three
  widths (SPEC-03); REQ-101.10 keyboard (SPEC-03); axe zero serious/critical (SPEC-03, SPEC-05).
- CI time: one new e2e test (two browsers), no slow test.

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run dev`, open Settings, Display, pick a Card back with the mouse and with Tab / Right Arrow / Space (or `npm run e2e -- e2e/card-back-marking.spec.ts`)
- New tests:
  - `tests/ui/card-back-marking.acceptance.test.tsx` → SPEC-01, SPEC-02
  - `e2e/card-back-marking.spec.ts` → SPEC-03
- Run `npm test` and the e2e command one after the other, never at the same time.
- Judge scenario: open Settings, turn on a greyscale filter (DevTools rendering: emulate achromatopsia, or the
  e2e style tag), confirm only the chosen swatch has the outline and check; Tab from Two-colour into Card back,
  Right Arrow, Space → Green chosen, reload → still Green; resize to 375 px and check the rows.

## 11. Open questions
- Q-1 answered in qa.md: recommended option A auto-accepted.

## 12. Clarifications log
See `doit/TASK-14.4/qa.md`.
