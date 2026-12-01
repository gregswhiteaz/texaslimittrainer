# Spec: TASK-12.6 — Turn off automatic opening of the Hand Review panel

Status: READY (approved 2026-12-01)
Task: TASK-12.6 · Parent/epic: TASK-12 · Requirements: REQ-050 (050.2, 050.5) · Dream: limit-holdem-trainer

## 1. Summary
The Settings Play section gets a checkbox, `Open the hand review panel after every hand`. It is on by default.
It writes the existing `autoOpenReview` field of the stored settings record, so the value is saved at once and
kept across launches. App passes the value to the Table, which already reads it at each hand end through a ref
(TASK-9.7). When it is off, a reviewed hand shows the grade summary badge instead of the panel. The control is
part of the shared `SettingsContent`, so it also appears in the Table's Settings overlay (TASK-12.3), and a change
made there applies from the next hand end. The story also closes the TASK-9.7 race: a badge click that lands as
the next hand is dealt can no longer leave an earlier hand's review held.

## 2. Scope
- In scope:
  - `SettingsScreen.tsx`: a `withAutoOpenReview` helper and the checkbox in the Play section, after the Default
    speed fieldset. The overlay shows it automatically through `SettingsContent`.
  - `App.tsx` / `TableScreen.tsx`: pass `autoOpenReview` from settings to `Table`, the same way
    `showOpponentStyles` is passed.
  - `Table.tsx`: the pure `scopeToHand` and `reviewFromBadge` helpers. The render-time hand-number block drops a
    held review as well as the badge.
  - Tests, three locked-test edits (D-5), and docs.
- Not doing:
  - Any storage change. `autoOpenReview` is already in the record, the default record and `parseSettings`
    (`src/table/settings.ts:12,23,40,61`). There is no DB version bump, no migration and no new field.
  - Changing the badge's text, look or lifetime (TASK-9.7), or `afterHandReview` (`src/table/review.ts:56-59`).
  - Changing a panel or badge that is already showing when the setting changes. The setting is read only at hand
    end (A-2).
  - Other Settings controls (four-colour deck TASK-12.7, reset TASK-12.4, banter, amounts).
  - New timers on the Table, and engine, bots, advice, stats or playtest changes.
  - The `autoOpen` option of the records harness (`e2e/support/records-harness.tsx:46,90`) stays as it is.
- Scope budget: files=12, lines=600

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | While the launch read of settings is still pending, the Table gets `autoOpenReview = true` (the default), as for `showOpponentStyles` (`App.tsx:518`). | yes | Same rule as the other setting. The read settles within milliseconds of launch. | Hold the first hand's review mode until settings load. |
| A-2 | The setting is read only when a hand ends. A change never closes a panel that is open or held, never opens one, and never removes a badge already shown. It applies from the next hand end. | yes | Task text: "applies from the next hand end". Matches TASK-9.7 A-1 (ref read at hand end, `Table.tsx:763-775`). | Close or open the current hand's panel at once. |
| A-3 | AC#5 is verified with pure acceptance tests of `scopeToHand` / `reviewFromBadge`, which Table uses as is, plus the existing badge-click e2e (`e2e/review-badge.spec.ts`). The race is not reproduced in a browser. | yes | The click must land between the deal's `setTable` (a microtask after the 1.5 s timer, `useTableSession.ts:383-390`) and React's render. Playwright's clock can't place it there reliably. | A happy-dom Table test with a fake worker and store (large new fixture). |
| A-4 | The checkbox reuses `.settings-toggle` (44 × 44 input, `styles.css:2157-2173`). There is no new CSS. | yes | Same look as the styles toggle. The storyboard shows the same row style. | A Play-specific style. |

## 3. Current system
- **Settings record.** `Settings.autoOpenReview: boolean` (REQ-050.2), default `true`, validated by
  `parseSettings` (`src/table/settings.ts:8-27, 39-66`). It is stored as part of the one `settings` record
  (`docs/storage/settings.md:32`). **Codebase answer: no DB change is needed.**
- **Settings UI.** `SettingsContent` renders Play (Default speed fieldset), Display (`Show opponent styles at
  the table` checkbox) and Your data, and both the screen and the overlay use it
  (`src/ui/settings/SettingsScreen.tsx:47-104`, `src/ui/settings/SettingsDialog.tsx:85-90`). Controls are
  disabled while `settings === undefined || onSettingsChange === undefined` (`SettingsScreen.tsx:68,85`).
  `withOpponentStyles` is the pattern for a toggle's record update (`:22-27`).
- **Placement and copy (codebase answer).** The storyboard Settings screen
  (`dreams/limit-holdem-trainer/storyboards/Settings.dc.html`) shows, under **Play**, `Default speed` (Rapid /
  Realistic) and then `Open the hand review panel after every hand`. The task description and AC#1 use the same
  label. REQ-050.2 is "Open the Hand Review panel after every hand". The task and storyboard copy (lower-case
  "hand review panel") is used.
- **App → Table.** `App` renders `TableScreen` with `showOpponentStyles={(settings ?? DEFAULT_SETTINGS).showOpponentStyles}`
  and `settingsOverlay` (`src/ui/App.tsx:512-527`). `changeSettings` shows a change at once, saves it and
  reverts on failure (`App.tsx:442-456`). `TableScreen` forwards props to `Table`
  (`src/ui/table/TableScreen.tsx:8-45`). It does not forward `autoOpenReview` today, so the app always
  auto-opens (`docs/ui/review.md:84-87`).
- **Table auto-open.** `Table` takes `autoOpenReview = true` and copies it into `autoOpenRef` in an effect. The
  stable `onHandComplete` reads it at each hand end: `afterHandReview(hand, autoOpenRef.current)` → `'panel'`
  sets a held review, `'badge'` sets the badge, `'none'` (no decision, or a lone preflop fold) sets nothing
  (`src/ui/table/Table.tsx:752-775`, `src/table/review.ts:50-59`). A held review holds the next hand
  (`holdNextHand: holdNextHand || review !== null`, `Table.tsx:804`). **AC#4 needs no Table change.** While the
  overlay is open, play is frozen (`frozen: settingsOpen`, `Table.tsx:806`), so a hand can't end while it is open.
  After closing, the ref already holds the new value.
- **Badge click race (AC#5).** `openReview` builds a held review from the `badge` in its render closure
  (`Table.tsx:866-870`). The badge is cleared during render when the hand number changes (`Table.tsx:860-865`,
  TASK-9.7 deviation: `react-hooks/set-state-in-effect` forbids an effect). The deal runs `setTable` in a
  promise callback after the 1.5 s timer (`src/ui/table/useTableSession.ts:383-390`). A click task can run before
  React renders that update, so an old closure sets a review for hand n. The next render shows hand n+1 and clears
  the badge but keeps the review. The review then holds hand n+1's end (`Table.tsx:804`) and shows hand n's panel.
  **Codebase note:** the task's suggested `r.hand.handNumber` doesn't exist, because `CompletedHand` has no hand
  number (`src/table/session.ts:853-872`). The hand number a review or badge belongs to is the one tracked by the
  render-time block (`badgeHandNumber`), because both are only created at the end of the hand being shown.
- **Tests run:** `npm test` (vitest, node env; DOM tests opt in with `// @vitest-environment happy-dom`, e.g.
  `tests/ui/settings-events.acceptance.test.tsx:1`). `npx playwright test` runs Chromium and WebKit against the
  preview build (`playwright.config.ts`).
- **Tests that pin what this story extends** (all grepped. Owner = the task whose build created the file):
  | File | Owner | Pins | Effect of a Play-section checkbox |
  |---|---|---|---|
  | `e2e/settings.spec.ts` | TASK-12.1 (extended by 12.2, 12.5) | exact control list `:77` and Tab order `:82` of the Settings screen | **breaks** → D-5 (1) |
  | `tests/ui/settings-events.acceptance.test.tsx` | TASK-12.5 | `input[type="checkbox"]` = first checkbox = styles toggle `:58,64` | **breaks** (first checkbox becomes auto-open) → D-5 (2) |
  | `tests/ui/opponent-styles.acceptance.test.tsx` | TASK-12.2 | exactly one `<input type="checkbox"` on the screen `:82` | **breaks** → D-5 (3) |
  | `tests/ui/default-speed.acceptance.test.tsx` | TASK-12.5 | `PLAY + FIELDSET` adjacent, 2 radios, fieldset before Display `:42,60-61` | unaffected (the checkbox goes after the fieldset) |
  | `e2e/default-speed.spec.ts` | TASK-12.5 | radios inside the Play region at 1280×720, wide fonts `:215-236` | unaffected |
  | `tests/ui/settings.acceptance.test.tsx` | TASK-12.1 | section/heading markup via `toContain` | unaffected |
  | `tests/ui/settings-overlay.acceptance.test.tsx` | TASK-12.3 | overlay markup, unanchored `toMatch` for the styles checkbox `:121`, no `disabled` `:125` | unaffected |
  | `e2e/settings-overlay.spec.ts` | TASK-12.3 | Tab wrap: visited ⊇ {close, radio:rapid, checkbox}, pair `checkbox>settings-dialog-close` `:240-267`; 44 px targets and dialog ≤ 1280×720 `:420-455` | unaffected (the styles checkbox stays last. The overlay scrolls, `max-height` per TASK-12.3 A-6) |
  | `tests/ui/settings-save-failed.acceptance.test.tsx`, `e2e/settings-save-failed.spec.ts`, `e2e/settings-save-held.spec.ts`, `e2e/opponent-styles.spec.ts` | TASK-12.11, 12.11, 12.12, 12.2 | styles checkbox by accessible name. Stored record `{ ...DEFAULTS, … }` | unaffected |
  | `e2e/review-badge.spec.ts`, `tests/ui/review-badge.acceptance.test.tsx`, `tests/table/review-badge.acceptance.test.ts` | TASK-9.7 | badge via the records harness `autoOpen: false`, badge clear on deal, click holds | unaffected (behaviour kept). Must still pass |
  | `tests/table/decision-grades.test.ts` | TASK-9.x | `HeldReview` shape `{ hand, entries, open }` `:193-197` | unaffected (`HeldReview` unchanged) |
  | `tests/ui/screen-list.acceptance.test.ts`, `e2e/support/screen-list.ts`, `tests/ui/play-money.test.ts`, `e2e/play-money.spec.ts` | TASK-2.15 | screens/dialogs list | unaffected (no new screen or `<dialog`) |
  | `tests/ui/english-copy.acceptance.test.tsx`, `tests/ui/table-copy.ts` | TASK-3.x / 12.3 | Table copy only (no Settings content) | unaffected |
  | Locked realistic-pace / speed-choice / table-speed | TASK-3.18 / 3.13 | Table timers | unaffected (no new timer) |
- Existing code to reuse:
  - `src/ui/settings/SettingsScreen.tsx` `withOpponentStyles` → the pattern for `withAutoOpenReview`. Reuse the
    `.settings-toggle` label markup.
  - `src/ui/App.tsx:518` → the same `(settings ?? DEFAULT_SETTINGS).…` expression for `autoOpenReview`.
  - `Table.tsx:860-870` render-time block and `openReview` → rewritten through the pure helpers.
  - e2e: `installPausedClock`, `runUntil`, `runUntilMyTurn`, `axeWithPausedClock` (`e2e/support/paused-clock.ts`).
    `stubReplayWords` (`e2e/support/table-harness-bundle.ts:102`). `readStore` (`e2e/support/hand-records.ts`).
    `tableSection`, `enabledActions`, `handOver`, `header`, `checkOrCall` (`e2e/support/table-locators.ts`).
    `launch` / `startGame` / `openOverlay` patterns from `e2e/settings-overlay.spec.ts:66-107`. `playToDecidedHand`
    pattern from `e2e/review-badge.spec.ts:55-68`.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | The control is a native checkbox labelled exactly `Open the hand review panel after every hand`, in the Play section right after the Default speed fieldset: `<label class="settings-toggle"><input type="checkbox" …/>Open the hand review panel after every hand</label>`. | Display section; REQ casing "Hand Review". | Task text, AC#1 and the storyboard give the copy and place (codebase answer, §3). | no | n/a (copy from task/storyboard) |
| D-2 | `withAutoOpenReview(settings, value)` returns `settings && { ...settings, autoOpenReview: value }`, like `withOpponentStyles`. | Inline spread. | Same tested pattern, so a change while loading produces no record. | no | n/a |
| D-3 | App passes `autoOpenReview={(settings ?? DEFAULT_SETTINGS).autoOpenReview}` to `TableScreen`, and `TableScreen` forwards it to `Table`. The Table's existing ref and hand-end read are unchanged. | Read settings inside Table. | Same path as `showOpponentStyles`. TASK-9.7 A-1 planned exactly this replacement. | no | n/a |
| D-4 | AC#5: `Table` keeps its render-time "hand number changed" block. It now calls the pure `scopeToHand`, which drops **both** the badge and any held review from the earlier hand number. `openReview` uses the pure `reviewFromBadge`. `badgeHandNumber` is renamed `shownHandNumber`. | `HeldReview.handNumber` field (changes a type used by `decision-grades.test.ts`). A `useEffect` (forbidden by `react-hooks/set-state-in-effect`). | A review and a badge are only ever created at the end of the hand being shown, so "differs from the shown hand number" is the same as "belongs to an earlier hand". There is no type change and no new effect. | no | n/a |
| D-5 | Locked tests from earlier tasks that the build must edit, and no others (see §3 table): **(1)** `e2e/settings.spec.ts` (owner TASK-12.1): line 77 expected list becomes `['← Home', 'Rapid', 'Realistic', 'Open the hand review panel after every hand', 'Show opponent styles at the table']`, and line 82 order becomes `['← Home', 'Rapid', 'Open the hand review panel after every hand', 'Show opponent styles at the table']`. **(2)** `tests/ui/settings-events.acceptance.test.tsx` (owner TASK-12.5): the two `'input[type="checkbox"]'` selectors (lines 58 and 64) become `'section[aria-labelledby="settings-display"] input[type="checkbox"]'`. No assertion is removed. **(3)** `tests/ui/opponent-styles.acceptance.test.tsx` (owner TASK-12.2): line 82 `expect(occurrences(on, '<input type="checkbox"')).toBe(1);` becomes a count of 1 within the Display section: `expect(occurrences(on.slice(on.indexOf(DISPLAY), on.indexOf('<h2 id="settings-data">')), '<input type="checkbox"')).toBe(1);` | Put the toggle in Display, after the styles toggle (still breaks (3), and contradicts the storyboard). | Each edit keeps the original intent (the screen's controls and Tab order; the styles toggle's events; exactly one styles checkbox in Display) and adds the new control. | yes | user (Q-1) |

## 5. Design

### Files to create / modify
- `src/ui/settings/SettingsScreen.tsx` — `withAutoOpenReview`, and the checkbox in the Play section (D-1, D-2).
- `src/ui/App.tsx` — pass `autoOpenReview` to `TableScreen` (D-3).
- `src/ui/table/TableScreen.tsx` — accept and forward `autoOpenReview`.
- `src/ui/table/Table.tsx` — export `BadgeState`, `HandScoped`, `scopeToHand`, `reviewFromBadge`. Rewrite the render-time block and `openReview` through them (D-4).
- `tests/ui/auto-open-review.acceptance.test.tsx` — new, happy-dom (SPEC-01, SPEC-02).
- `tests/ui/review-hand-scope.acceptance.test.ts` — new (SPEC-07).
- `e2e/auto-open-review.spec.ts` — new (SPEC-03 … SPEC-06, SPEC-08).
- `e2e/settings.spec.ts` — locked edit D-5 (1).
- `tests/ui/settings-events.acceptance.test.tsx` — locked edit D-5 (2).
- `tests/ui/opponent-styles.acceptance.test.tsx` — locked edit D-5 (3).
- `docs/ui/navigation.md` — a new paragraph after "Play: Default speed (TASK-12.5)" (line 33) describing the checkbox. Line 24 ("the sections Play, Display and Your data") and the overlay paragraph (lines 92-93) gain a sentence: a change applies from the next hand end. Line 274-281 test list gains the new tests.
- `docs/ui/review.md` — "Grade summary badge (auto-open off)" (lines 82-87): replace the "not saved anywhere… TASK-12.6" sentence with the Settings toggle, saved in the settings record, read at each hand end. Add that a held review or badge never outlives its hand number (D-4).

### Components, interfaces and data
```ts
// src/ui/settings/SettingsScreen.tsx
/** The record after the auto-open toggle changes; undefined (no change) while settings are still loading. */
export function withAutoOpenReview(
  settings: Settings | undefined,
  autoOpenReview: boolean,
): Settings | undefined; // settings && { ...settings, autoOpenReview }
```
Play section markup, after `</fieldset>` and before `</section>`:
`<label class="settings-toggle"><input type="checkbox" [disabled=""] [checked=""]/>Open the hand review panel after every hand</label>`.
`checked` = `(settings ?? DEFAULT_SETTINGS).autoOpenReview`. `disabled` = `settings === undefined || onSettingsChange === undefined`.
`onChange` → `withAutoOpenReview(settings, e.currentTarget.checked)`, then `onSettingsChange` if defined.

```ts
// src/ui/table/TableScreen.tsx — new prop, forwarded to <Table autoOpenReview={autoOpenReview} />
/** REQ-050.2: open the review by itself after a reviewed hand (default on). */
readonly autoOpenReview?: boolean;

// src/ui/table/Table.tsx
/** The badge's hand and its stored entries (null until graded). (now exported) */
export interface BadgeState { readonly hand: CompletedHand; readonly entries: readonly StoredReviewEntry[] | null }
/** What Table holds for the hand it shows: `handNumber` is the hand number last rendered. */
export interface HandScoped {
  readonly handNumber: number;
  readonly review: HeldReview | null;
  readonly badge: BadgeState | null;
}
/** TASK-12.6 AC#5: the state once the table shows hand `handNumber`. Same hand: `state` itself (same object).
 *  Another hand: `{ handNumber, review: null, badge: null }`, so a review or badge of an earlier hand is never kept. */
export function scopeToHand(state: HandScoped, handNumber: number): HandScoped;
/** The held review a badge click opens: `{ hand, entries, open: true }`; null when there is no badge or it is not graded yet. */
export function reviewFromBadge(badge: BadgeState | null): HeldReview | null;
```

### Rules and algorithms
- **Render-time block** (replaces `Table.tsx:860-865`). `const [shownHandNumber, setShownHandNumber] = useState(table.handNumber)`.
  If `shownHandNumber !== table.handNumber`, then `next = scopeToHand({ handNumber: shownHandNumber, review, badge }, table.handNumber)`,
  `setShownHandNumber(next.handNumber)`, `setBadge(next.badge)`, `setReview(next.review)`. It is a render-time
  update like today's, with no effect. `holdNextHand: holdNextHand || review !== null` then sees `null` in the
  re-render before commit, so the new hand is not held.
- **openReview** (replaces `Table.tsx:866-870`): `const r = reviewFromBadge(badge); if (r === null) return; setReview(r); setBadge(null);`.
- **Worked example (AC#5).** Auto-open off. Hand 7 ends and the badge shows with grades. At t = result + 1500 ms the
  deal sets hand 8, and in the same gap the user's click runs the old closure, so `review = { hand: hand7, open: true }`.
  The next render sees `shownHandNumber 7 ≠ 8`, and `scopeToHand` → `{ 8, null, null }`. Hand 8 plays, and at its
  end the badge or panel is for hand 8 only, and the deal is not held by hand 7.
- **Auto-open read.** It is unchanged: `afterHandReview(hand, autoOpenRef.current)` at each hand end. Examples (A-2):
  turning it off in the overlay mid-hand 12 → hand 12 ends → badge. Turning it on while hand 12's badge shows →
  the badge stays. Hand 13 ends → panel.

### Error handling and configuration
- A failed save reverts the checkbox and shows the existing alert (TASK-12.11, `App.tsx:442-456`). There is
  nothing new.
- Default on (`DEFAULT_SETTINGS.autoOpenReview = true`). A stored record from earlier builds already has the field
  (`hand-store` migration 3→4 puts a copy of `DEFAULT_SETTINGS`).
- No new dependency, configuration, storage or network request.

## 6. Behaviour specification

### SPEC-01: The Settings toggle's markup and default
- Verifies: AC#1, DoD#1
- Behaviour: Given `SettingsScreen` rendered with `DEFAULT_SETTINGS` and a handler, Then the Play section (between
  `<h2 id="settings-play">` and `<h2 id="settings-display">`) contains, after the Default speed `</fieldset>`,
  exactly one `<label class="settings-toggle"><input type="checkbox" checked=""/>Open the hand review panel after every hand</label>`.
  With `{ ...DEFAULT_SETTINGS, autoOpenReview: false }` it renders without `checked=""`. With `settings`
  undefined it renders `disabled="" checked=""`. `SettingsDialog` with `DEFAULT_SETTINGS` contains the same
  checked label inside the `h3` Play section. `DEFAULT_SETTINGS.autoOpenReview` is `true`.
- Verification: acceptance `tests/ui/auto-open-review.acceptance.test.tsx::the Play section offers the auto-open toggle, on by default, on the screen and in the overlay`

### SPEC-02: Toggling sends the merged record, never while loading
- Verifies: AC#3, DoD#1
- Behaviour: Given `SettingsScreen` in happy-dom with settings `S` (all non-default values, `autoOpenReview: true`)
  and a spy handler, When the auto-open checkbox is clicked, Then the spy is called once with
  `{ ...S, autoOpenReview: false }`. Given `{ ...S, autoOpenReview: false }`, a click → `{ ...S, autoOpenReview: true }`.
  Given settings undefined, a click calls nothing. `withAutoOpenReview(undefined, false)` is `undefined`.
- Verification: acceptance `tests/ui/auto-open-review.acceptance.test.tsx::toggling auto-open sends the whole record with only autoOpenReview changed and nothing while loading`

### SPEC-03: Fresh install shows the toggle on, keyboard-operable and 44 px
- Verifies: AC#1, DoD#7, DoD#8
- Behaviour: Given a fresh profile, When Settings is opened from Home, Then the checkbox
  `Open the hand review panel after every hand` is visible inside the `Play` region, checked and enabled. The
  stored settings are `[DEFAULTS]` with `autoOpenReview: true`. Its box is ≥ 44 × 44 CSS px at 1280×720 with both
  the default and the wide-font stand-in (`* { font-family: Verdana, "DejaVu Sans", sans-serif !important; }`), and
  the Play region has no horizontal overflow. Space on the focused checkbox toggles it. axe reports no serious or
  critical violations. Every request goes to the app's own origin. Chromium and WebKit.
- Verification: acceptance `e2e/auto-open-review.spec.ts::a fresh install shows auto-open on in the Play section`

### SPEC-04: Off in Settings → the badge, not the panel
- Verifies: AC#2, DoD#1, DoD#7
- Behaviour: Given a fresh profile, a paused clock and the pinned replay words `[0x9e3779b9, 1, 2, 3]`, When the
  user unchecks auto-open on the Settings screen (stored record polls to `{ ...DEFAULTS, autoOpenReview: false }`),
  goes ← Home, starts a New game with defaults, and plays check-or-call until a hand with at least one user decision
  ends (at most 5 hands), Then for that hand `Hand over` shows, `button.review-badge` becomes visible with text
  matching `^(All correct|\d+ Major(, \d+ Minor)?|\d+ Minor)$`, and no `complementary` named `Hand #<n> review`
  exists, while the badge is visible or after 1 s more of fake time. axe on the table with the badge shows no
  serious or critical violations.
- Verification: acceptance `e2e/auto-open-review.spec.ts::with auto-open off in settings a decided hand shows the badge and no panel`

### SPEC-05: The choice is kept after relaunch
- Verifies: AC#3
- Behaviour: Given auto-open was unchecked on the Settings screen and the stored record shows
  `autoOpenReview: false`, When the page is reloaded (relaunch) and Settings is opened again, Then the checkbox is
  enabled and not checked, and the stored record still equals `{ ...DEFAULTS, autoOpenReview: false }`.
- Verification: acceptance `e2e/auto-open-review.spec.ts::auto-open off is kept after a relaunch`

### SPEC-06: Off in the overlay mid-hand applies to that hand's end
- Verifies: AC#4
- Behaviour: Given a fresh profile (auto-open on), a paused clock and the pinned replay words, a New game with
  defaults, and the user to act in a hand (`runUntilMyTurn`) whose number `n` is read from the header, When the user
  opens the header Settings control, unchecks `Open the hand review panel after every hand` in the
  `dialog` named `Settings`, closes it with `Close`, and plays check-or-call until hand `n` ends, Then
  `button.review-badge` is visible and no `complementary` named `Hand #n review` exists. The stored record equals
  `{ ...DEFAULTS, autoOpenReview: false }`. The header still shows hand `n` when the badge appears (the same hand).
- Verification: acceptance `e2e/auto-open-review.spec.ts::turning auto-open off in the overlay during a hand shows the badge when that hand ends`

### SPEC-07: A review from an earlier hand is never held
- Verifies: AC#5, DoD#1
- Behaviour: Given a `HandScoped` for hand 7 with a graded badge `{ hand: h7, entries: E }` and no review:
  (a) `reviewFromBadge(badge)` is `{ hand: h7, entries: E, open: true }`, `reviewFromBadge(null)` is null, and a badge with
  `entries: null` gives null. (b) When the click's review is applied (review = that object) and then
  `scopeToHand(state, 8)` runs, the result is `{ handNumber: 8, review: null, badge: null }`, so
  `result.review !== null` (the Table's hold condition) is false and hand 8 is not held. (c) `scopeToHand(state, 7)`
  returns the same object (`toBe`) with the review kept, so a review held for the hand shown still holds the
  next hand. (d) Applied in the other order (hand change first, then a click with the old badge, then the next
  render's `scopeToHand` for 8), the result again has `review: null`.
- Verification: acceptance `tests/ui/review-hand-scope.acceptance.test.ts::a badge click racing the next deal leaves no earlier review held and the next hand is not held`

### SPEC-08: Auto-open on still opens the panel
- Verifies: AC#1, AC#2
- Behaviour: Given a fresh profile (auto-open on) and the same pinned game, When the first hand with a user decision
  ends, Then `complementary` named `Hand #<n> review` is visible and there is no `button.review-badge`. This guards
  against the App wiring defaulting to off.
- Verification: acceptance `e2e/auto-open-review.spec.ts::with auto-open on a decided hand opens the review panel`

### SPEC-09: Existing badge and settings tests still pass
- Verifies: AC#5, DoD#1, DoD#2
- Behaviour: `e2e/review-badge.spec.ts` (click holds the panel until Deal next hand, the 1.5 s deal without a click,
  and lone-fold no badge), and every Settings test listed in §3, pass, with only the D-5 edits.
- Verification: command `npx playwright test e2e/review-badge.spec.ts e2e/settings.spec.ts e2e/settings-overlay.spec.ts e2e/default-speed.spec.ts e2e/opponent-styles.spec.ts && npx vitest run tests/ui/settings-events.acceptance.test.tsx tests/ui/opponent-styles.acceptance.test.tsx tests/ui/default-speed.acceptance.test.tsx tests/ui/settings-overlay.acceptance.test.tsx tests/ui/settings.acceptance.test.tsx tests/ui/review-badge.acceptance.test.tsx tests/table/decision-grades.test.ts`

### SPEC-10: Project checks
- Verifies: DoD#2, DoD#3, DoD#4, DoD#5, DoD#6, DoD#10
- Behaviour: `npm run lint`, `npm run typecheck` and `npm test` pass with zero errors, and coverage thresholds hold
  (enforced by `npm test --coverage`). The golden-spot suite passes 100%. Engine, bots, advice and stats code is not
  touched (no file under `src/engine`, `src/bots`, `src/advice`, `src/stats`, `src/playtest` or `src/storage`
  changes), so the layering lint (DoD#5) and the playtest (DoD#6) are unchanged by construction, and there is no
  DB version change. CI is green on the branch.
- Verification: command `npm run lint && npm run typecheck && npm test && git diff --quiet main -- src/engine src/bots src/advice src/stats src/playtest src/storage e2e/review-badge.spec.ts tests/ui/review-badge.acceptance.test.tsx tests/table/review-badge.acceptance.test.ts tests/ui/default-speed.acceptance.test.tsx e2e/settings-overlay.spec.ts tests/ui/settings-overlay.acceptance.test.tsx`

### SPEC-11: No new network requests, the story is not strategy content, and no offline worker yet
- Verifies: DoD#8, DoD#9, DoD#12
- Behaviour: SPEC-03 asserts all requests are same-origin (DoD#8). No chart, range or golden spot is added
  (DoD#9 N/A). No screen or dialog is added (DoD#12 N/A; the overlay is TASK-12.3's).
- Verification: acceptance `e2e/auto-open-review.spec.ts::a fresh install shows auto-open on in the Play section`

### SPEC-12: Story documentation
- Verifies: DoD#11
- Behaviour: `docs/ui/navigation.md` and `docs/ui/review.md` are updated as in §5, and the story doc is published to
  Backlog.md in the docs stage.
- Verification: manual `backlog doc list --plain` shows the TASK-12.6 doc. `grep -n "after every hand" docs/ui/navigation.md docs/ui/review.md` finds both.

## 7. Edge cases
- Settings still loading at launch: the checkbox is disabled (SPEC-01, SPEC-02), and the Table uses the default
  (A-1).
- Save failure: the existing revert and alert (TASK-12.11) cover it. Nothing new.
- Lone preflop fold, or no user decision, with auto-open off: no badge and no panel (`afterHandReview` `'none'`, covered
  by TASK-9.7 tests, SPEC-09).
- Change while a panel or badge is already showing: no change until the next hand end (A-2).
- Hand ends while the overlay is open: can't happen, because play is frozen (TASK-12.3). N/A.
- Badge click racing the deal: SPEC-07.
- Bust / sit-and-go end with auto-open off: unchanged (TASK-9.7 A-7).
- Concurrency of saves: the existing `createSettingsSaver` serialisation. N/A.

## 8. Security considerations
No new trust boundary. The only input is a boolean from a native checkbox, validated by `parseSettings` before
it is stored. There are no secrets, injection risks, logs of sensitive data, dependencies or randomness. N/A.

## 9. Non-functional
- Accessibility: native checkbox with a visible label, ≥ 44 × 44 px, Tab-reachable, axe clean (SPEC-03, SPEC-04).
- Layout: fits 1280×720 with the wide-font stand-in (SPEC-03, REQ-060). The overlay already scrolls by design
  (TASK-12.3 A-6).
- Performance: no new timers or work per hand. There are no speed checks, so nothing goes in the slow group.

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run dev`, then Home → Settings → uncheck "Open the hand review panel after every hand" → ← Home → New game → Start game, and play a hand with a call.
- New tests:
  - `tests/ui/auto-open-review.acceptance.test.tsx` → SPEC-01, SPEC-02
  - `tests/ui/review-hand-scope.acceptance.test.ts` → SPEC-07
  - `e2e/auto-open-review.spec.ts` → SPEC-03, SPEC-04, SPEC-05, SPEC-06, SPEC-08, SPEC-11
- Judge end-to-end scenario: on a fresh profile, open Settings from Home and confirm the toggle is on. Start a game
  and call a hand: the panel opens. Deal next hand. Open the header gear, uncheck the toggle, close, and call the
  hand to its end: the badge shows and there is no panel. Reload: Settings shows the toggle off. Start again and
  click the badge: the panel opens and holds until Deal next hand. Repeat in WebKit.

## 11. Open questions
- None. Q-1 (locked-test edits D-5) approved as recommended (qa.md).

## 12. Clarifications log
See `doit/TASK-12.6/qa.md`.
