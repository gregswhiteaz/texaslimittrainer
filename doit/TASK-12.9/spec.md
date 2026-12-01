# Spec: TASK-12.9 — Warn me in Settings when the browser can clear my history

Status: READY (approved 2026-12-01, autopilot)
Task: TASK-12.9 · Parent/epic: TASK-12 · Requirements: REQ-053 (REQ-053.3), REQ-057 (REQ-057.1) · Dream: limit-holdem-trainer

## 1. Summary
TASK-13.2 already asks the browser for persistent storage on first launch and stores the answer in the
IndexedDB `meta` store (`{ granted }` under `'persistentStorage'`). Nothing reads it yet. This task reads that
record each time Settings opens (the Settings screen from Home and the Settings overlay over the Table). When
the answer is not granted, or nothing valid is recorded, the Your data section shows one line of text: the
browser can clear the history when it runs low on storage. When it is granted, no warning is shown.

## 2. Scope
- In scope:
  - `src/ui/settings/SettingsScreen.tsx`: a pure `showsStorageWarning(recorded)` helper, and a `storageWarning`
    prop on `SettingsContent` and `SettingsScreen` that renders the warning paragraph in Your data.
  - `src/ui/settings/SettingsDialog.tsx`: an optional `storageWarning` on `SettingsOverlayOptions` and
    `SettingsDialogProps`, passed to `SettingsContent`.
  - `src/ui/table/Table.tsx`: pass `settingsOverlay.storageWarning` into the dialog props (one line, no timer).
  - `src/ui/App.tsx`: hold the read result; read it through `sharedHandStore().readPersistentStorage()` each
    time Settings or the overlay opens.
  - `src/ui/styles.css`: one `.settings-storage-warning` rule.
  - Docs: `docs/ui/navigation.md`, `docs/storage/persistent-storage.md`.
  - Tests: one unit file, one markup acceptance file, one Playwright file.
- Not doing:
  - No change to `requestPersistenceOnce`, `browserPersist`, `readPersistentStorage`, the `meta` record format or
    the DB version (TASK-13.2 owns them). No new store, no new key.
  - No second call to `navigator.storage.persist()` and no "Ask again" / "Request persistent storage" control.
  - No advice on how to get persistent storage (install, bookmark, browser settings), no link, no icon.
  - No warning on Home, the Table itself, or any screen other than Settings and its overlay.
  - No Reset all data (E12 story) and no export/backup (later stories).
  - No new timer anywhere; nothing on the Table changes apart from passing one prop to the overlay.
  - No edit to any existing locked test (sweep in §3: none needs one).
- Scope budget: files=10, lines=420

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | `null` from `readPersistentStorage()` (nothing asked yet, the write failed, an invalid record) shows the warning, like `false`. A rejected read is logged (`Persistent storage could not be checked`) and also shows it. | yes | Recommended by TASK-13.2 (task Implementation Notes; `docs/storage/persistent-storage.md:51-56`); the story says "not granted (including when the API is unavailable)". Unknown protection is not protection. | Hide the warning for `null` / a failed read. |
| A-2 | The record is read each time Settings opens (Home → Settings, and the overlay's `onOpen`), not once at launch. Until the first read settles nothing is shown; on later opens the previous result stays shown until the new read settles. | yes | `main.tsx:24` starts the first-launch request after the first render, unawaited, so a launch read can race it and see `null`. Reading at open is one IndexedDB `get` and always reflects the latest record. Keeping the previous value avoids a flicker. | Read once at launch; reset to "unknown" on each open. |
| A-3 | The warning is a plain `<p class="settings-storage-warning">` after the existing Your data paragraph: no `role` (not `alert`, not `status`), not focusable, no icon. | yes | It describes a standing condition, not an event; `role="alert"` and `.settings-error` are already pinned to the save-failed message by `tests/ui/settings-save-failed.acceptance.test.tsx:43-44`. A non-focusable `<p>` leaves the locked Tab-order tests unchanged. | `role="status"`; place it before the Play section. |
| A-4 | The read result lives in App state, not in the `Settings` record: it is not a user setting and is never written by this task. | yes | "read it through one settings/meta accessor" (task Notes) — `readPersistentStorage()` (`src/storage/hand-store.ts:565-570`) is that accessor. | Add it to `Settings`. |
| A-5 | The e2e sets the flag directly: it waits until TASK-13.2's launch request has stored its record, then puts `{ granted: false }` / `{ granted: true }` under `'persistentStorage'` in `meta`, then opens Settings. | yes | The story says "Tests set the recorded flag directly"; the record exists by then, so the launch request never overwrites it (`src/storage/persistent-storage.ts:39-44`). Same put pattern as `e2e/action-log-toggle.spec.ts:90-106`. | Stub `StorageManager.prototype.persist` as `e2e/persistent-storage.spec.ts:16-44` does. |
| A-6 | "One line" is checked as: the warning's text line boxes (a `Range` over its contents, distinct rounded `top` values of `getClientRects()`) number exactly 1, the paragraph has no horizontal overflow, and it lies inside its section. Checked on the screen (AC#4) and in the overlay (AC#3, "the same one-line warning"), with default and the wide-font stand-in. | yes | Dry-run in Chromium and WebKit: the recommended text gives 1 line at 462 px and 2-3 lines at 300/200 px with the wide font. A `white-space: nowrap` cheat fails the overflow check. | Compare the height to a one-line reference element. |

## 3. Current system
- The persistent-storage record (TASK-13.2, same wave, no dependency edge) **is already recorded today**:
  - `src/main.tsx:23-24` starts `requestPersistenceOnce(sharedHandStore(), browserPersist(navigator))` after the
    first render, not awaited.
  - `src/storage/persistent-storage.ts:33-60` reads the record; if none, calls `persist` once and writes
    `{ granted }` (missing API / rejection → `false`). It never rejects.
  - `src/storage/hand-store.ts:73` `PERSISTENT_STORAGE_KEY = 'persistentStorage'`; `hand-store.ts:565-570`
    `readPersistentStorage()` → `parsePersistentStorage` → `true | false | null`
    (`persistent-storage.ts:14-18`).
  - `docs/storage/persistent-storage.md:51-56` "Reading the result (TASK-12.9)" documents the reader and
    recommends showing the warning for `false` and `null`.
  - Nothing in `src/ui` reads it yet (`grep readPersistentStorage src/ui` → no hits).
- Settings UI:
  - `src/ui/settings/SettingsScreen.tsx:64-72` `SettingsContentProps`; `:152-158` the Your data section
    (`<section class="settings-section" aria-labelledby="settings-data">`, heading, one paragraph); `:159` the
    version line. `SettingsScreen` (`:164-188`) renders `SettingsContent` after the header and the save-failed
    alert.
  - `src/ui/settings/SettingsDialog.tsx:6-12` `SettingsOverlayOptions` (`settings`, `saveFailed`,
    `onSettingsChange`, `onOpen`); `:14-21` `SettingsDialogProps`; `:85-90` renders `SettingsContent` with
    `headingLevel={3}`.
  - `src/ui/table/Table.tsx:917-935`: `openSettings` calls `settingsOverlay.onOpen()`; `settingsDialog` copies
    `settings`, `saveFailed`, `onSettingsChange` from `settingsOverlay`.
  - `src/ui/App.tsx:470-475` Home's `onSettings` handler; `:524-529` the `settingsOverlay` object with
    `onOpen: () => setSettingsSaveFailed(false)`; `:567-574` renders `SettingsScreen`.
  - CSS: `src/ui/styles.css:2138-2155` `.settings-section` (`#1a1d22` background, 24 px padding) and
    `.settings-section p` (14 px, margin-top 14 px); `:2216-2227` `.settings-dialog` (width `min(560px, …)`,
    `max-height: calc(100vh - 32px)`, `overflow-y: auto`). Amber `#ffb44c` is already used for warning-like
    text (`styles.css:294-297`, `:321-323`).
  - The overlay's Your data paragraph box is 560 − 2×24 − 2×(24+1) = 462 px wide; the screen's is ~974 px
    (`.screen` max-width 1040 px, `styles.css:22-30`).
- Tests: `npm test` (Vitest + coverage), `npm run e2e` (Playwright, Chromium and WebKit, 1280×720,
  `playwright.config.ts`). Markup tests use `renderToString` (`tests/ui/settings-save-failed.acceptance.test.tsx`).
  The wide-font stand-in is the `FONTS` constant copied between specs (e.g. `e2e/settings-overlay.spec.ts:45-49`).
- Existing code to reuse (path → what to reuse instead of writing new):
  - `src/storage/hand-store.ts:565` → `readPersistentStorage()` via `sharedHandStore()` (the one accessor).
  - `e2e/persistent-storage.spec.ts:50-85` → copy `storedRecord` and `awaitRecord` (wait for the launch record).
  - `e2e/action-log-toggle.spec.ts:90-106` → copy `putMeta([key, value])`.
  - `e2e/settings.spec.ts:14-25` → `menu`, `settingsButton`, `openSettings` patterns (copy; file is locked).
  - `e2e/settings-overlay.spec.ts:45-103,153-156` → `FONTS`, `launch`, `startGame`, `openOverlay`, the
    `beforeEach` with `installPausedClock` + `stubReplayWords(WORDS)` (copy; file is locked).
  - `e2e/support/axe.ts:10` `expectNoSeriousAxeViolations`; `e2e/support/paused-clock.ts:154`
    `axeWithPausedClock`; `e2e/support/table-locators.ts` `box`, `header`.

### Locked-test sweep (things this story could change)
Each was opened; **none needs an edit**, given the constraints in §5 (optional props, plain `<p>`, no role, no
new class reuse).
| Test (owner) | What it pins | Effect of this story |
|---|---|---|
| `e2e/settings.spec.ts` (TASK-12.1; lists extended by 12.5/12.6/12.7/12.10) | control list `:77-85`, Tab order `:90-96`, h2 list `:125-129`, axe, same-origin requests | Warning is a non-focusable `<p>`, no heading → lists unchanged. Axe may now run with the warning shown (real `persist()` answer in headless browsers) → the CSS must pass contrast (SPEC-01 checks it). |
| `e2e/settings-overlay.spec.ts` (TASK-12.3) | Tab wrap pairs `:232-280`; overlay fits 1280×720, 44 px targets, no page overflow `:419-460` | No new tabbable; dialog already scrolls (`max-height`, `overflow-y: auto`), so its box still fits; the 462 px paragraph wraps no wider than the dialog. |
| `tests/ui/settings-overlay.acceptance.test.tsx` (TASK-12.3) | `OVERLAY: SettingsOverlayOptions` literal `:17-22`; dialog markup prefix, h2/h3 counts, input count 6 `:163` | New field must be **optional** or the literal fails typecheck. Prop absent → no warning → markup unchanged. |
| `tests/ui/settings.acceptance.test.tsx` (TASK-12.1) | header, section openings, the data paragraph text `:39-41` | Data paragraph unchanged; warning only when the prop is true. |
| `tests/ui/settings-save-failed.acceptance.test.tsx` (TASK-12.11) | exactly one `role="alert"`; no `settings-error` when not failed | Warning must not use `role="alert"` or `.settings-error` (A-3). |
| `tests/ui/deck-colours.acceptance.test.tsx`, `tests/ui/opponent-styles.acceptance.test.tsx`, `tests/ui/default-speed.acceptance.test.tsx`, `tests/ui/auto-open-review.acceptance.test.tsx`, `tests/ui/settings-events.acceptance.test.tsx` (12.7, 12.2, 12.5, 12.6, 12.5) | markup up to the `settings-data` heading; events | They render without the new prop → unchanged. |
| `e2e/default-speed.spec.ts`, `e2e/deck-colours.spec.ts`, `e2e/auto-open-review.spec.ts`, `e2e/opponent-styles.spec.ts`, `e2e/settings-save-failed.spec.ts`, `e2e/settings-save-held.spec.ts` | per-section horizontal overflow (Play/Display), axe on Settings | No vertical-fit assertion on the screen; Your data is not checked for overflow; axe passes if the CSS contrast does. |
| `e2e/support/screen-list.ts` + `tests/ui/screen-list.acceptance.test.ts`, `tests/ui/play-money.test.ts` (TASK-2.15) | registry of screens/dialogs | No new screen or dialog → unchanged. Warning text has no real-money word. |
| `tests/ui/english-copy.acceptance.test.tsx` + `tests/ui/table-copy.ts` | copy on the Table SSR (overlay closed) | Overlay is not rendered closed → unchanged. |
| `e2e/*.visual.spec.ts` snapshots | `cards.visual` and `table-preflop` only | No Settings baseline exists → unchanged. |
| `e2e/persistent-storage.spec.ts`, `tests/storage/persistent-storage.test.ts`, `tests/storage/migration-failure.acceptance.test.ts`, `e2e/home-control.spec.ts:107-120` (13.2, 13.7, 12.1) | record format, launch rule, DB stores | No storage change → unchanged. |

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | Warning text and look: `This browser can clear your history if it runs low on storage.` in amber `#ffb44c`, 14 px like the other Your data text. | Q-1 alternatives: (a) `Your browser may clear this history if storage runs low.`, (b) the story's `…under storage pressure.`, (c) the default text colour. | Plain words, no jargon; 425 px with the wide font fits the overlay's 462 px; amber is about 9.6:1 on `#1a1d22` and already used for warning-like text. | yes | user (Q-1, autopilot) |
| D-2 | Decision logic is a pure `showsStorageWarning(recorded: boolean \| null \| undefined): boolean` (`undefined` = not read yet → `false`; `true` → `false`; `false`/`null` → `true`), unit-tested; App only maps the read into it. | Inline ternaries in App | App cannot be event-tested under `renderToString`; a pure function is mutation-checkable. | no | n/a |
| D-3 | The new props are optional booleans defaulting to `false` (`storageWarning?: boolean`) on `SettingsContentProps`, `SettingsScreenProps`, `SettingsDialogProps` and `SettingsOverlayOptions`. | Required props; pass the raw `boolean \| null` down | Keeps every locked markup test and the typed `OVERLAY` literal valid; components stay presentational. | no | n/a |
| D-4 | The warning is placed inside the Your data section, directly after the existing data paragraph and before `</section>`. | Before the Play section; under the version line | The story names the Your data section; it reads as the continuation of "stored only in this browser". | no | n/a |

## 5. Design

### Files to create / modify
- `src/ui/settings/SettingsScreen.tsx` — `showsStorageWarning`; `storageWarning` prop on `SettingsContent` and `SettingsScreen`; render the paragraph.
- `src/ui/settings/SettingsDialog.tsx` — optional `storageWarning` on `SettingsOverlayOptions` and `SettingsDialogProps`; pass to `SettingsContent`.
- `src/ui/table/Table.tsx` — add `storageWarning: settingsOverlay.storageWarning` to the `settingsDialog` object (`:924-934`).
- `src/ui/App.tsx` — `persistentStorage` state, `checkPersistentStorage()` on both opens, pass `storageWarning`.
- `src/ui/styles.css` — `.settings-storage-warning`.
- `docs/ui/navigation.md` — one sentence in the Settings (TASK-12.1) paragraph and the overlay paragraph.
- `docs/storage/persistent-storage.md` — replace "The recommended Settings handling is…" with what Settings now does.
- `tests/ui/storage-warning.test.ts` — new unit test (SPEC-06).
- `tests/ui/storage-warning.acceptance.test.tsx` — new markup acceptance test (SPEC-05).
- `e2e/storage-warning.spec.ts` — new Playwright tests (SPEC-01 to SPEC-04).

### Components, interfaces and data
```ts
// src/ui/settings/SettingsScreen.tsx
/** TASK-12.9: whether Settings warns that the browser can clear history. `recorded` is the
 *  readPersistentStorage() result: undefined = not read yet (no warning), true = granted (no warning),
 *  false = not granted, null = nothing valid recorded or the read failed (warning, A-1). */
export function showsStorageWarning(recorded: boolean | null | undefined): boolean;

export interface SettingsContentProps { /* existing … */ readonly storageWarning?: boolean } // default false
export interface SettingsScreenProps  { /* existing … */ readonly storageWarning?: boolean } // passed through

// src/ui/settings/SettingsDialog.tsx
export interface SettingsOverlayOptions { /* existing … */ readonly storageWarning?: boolean }
export interface SettingsDialogProps    { /* existing … */ readonly storageWarning?: boolean }
```
- `SettingsContent` with `storageWarning === true` renders, as the last child of the Your data section (after
  the existing `<p>`), exactly:
  `<p class="settings-storage-warning">This browser can clear your history if it runs low on storage.</p>`
  (text per D-1, approved by Q-1; one attribute, so React SSR attribute order cannot vary — dry-run confirmed this exact
  string from `renderToString`). With `false`/absent, nothing is rendered in its place.
- App:
  ```ts
  // undefined until the first read settles (A-2); then the last read result, null if the read failed (A-1).
  const [persistentStorage, setPersistentStorage] = useState<boolean | null | undefined>(undefined);
  const checkPersistentStorage = (): void => {
    sharedHandStore().readPersistentStorage().then(setPersistentStorage, (error: unknown) => {
      console.error('Persistent storage could not be checked', error);
      setPersistentStorage(null);
    });
  };
  ```
  Home's `onSettings` calls `checkPersistentStorage()`; the overlay's `onOpen` becomes
  `() => { setSettingsSaveFailed(false); checkPersistentStorage(); }`; both `SettingsScreen` and
  `settingsOverlay` get `storageWarning={showsStorageWarning(persistentStorage)}`.
- `src/ui/table/Table.tsx`: only the added property in `settingsDialog`. No state, effect or timer.

### Rules and algorithms
| Stored record | `readPersistentStorage()` | Warning |
|---|---|---|
| (read not settled yet, first open) | — (`undefined`) | no |
| `{ granted: true }` | `true` | no |
| `{ granted: false }` (refused, API missing, persist rejected) | `false` | yes |
| none / invalid / write failed | `null` | yes (A-1) |
| read rejects | logged, `null` | yes (A-1) |
- Worked example: first launch, Chromium answers `false`; the user opens Settings → the read returns `false` →
  the warning shows. The user goes Home; the record is changed to `{ granted: true }`; the user opens Settings →
  the warning shows (previous value) until the read settles, then disappears (A-2).

### Error handling and configuration
- Read failure: `console.error('Persistent storage could not be checked', error)` (same text as
  `persistent-storage.ts:41`), warning shown. Never reaches the error screen.
- `.settings-storage-warning`: `color: #ffb44c` (contrast on `#1a1d22` ≈ 10:1, AA), inherits 14 px and the
  14 px top margin from `.settings-section p`; no `white-space: nowrap`, no `overflow: hidden`, no ellipsis.

## 6. Behaviour specification

### SPEC-01: Not granted shows the warning in Your data on the Settings screen
- Verifies: AC#1, DoD#1, DoD#2, DoD#8, DoD#9
- Behaviour: Given the app has launched and stored its persistent-storage record, and the test then puts
  `{ granted: false }` under `'persistentStorage'` in `meta`, When the user opens Settings from Home, Then the
  region named `Your data` contains exactly one element with text
  `This browser can clear your history if it runs low on storage.`, the page contains that text exactly once,
  axe reports no serious or critical violations, and every request is to `http://localhost:4173`. Then, after
  the test deletes the `'persistentStorage'` record and the user goes `← Home` and opens Settings again, the
  warning is still shown (the `null` case). Runs in Chromium and WebKit.
- Verification: acceptance `e2e/storage-warning.spec.ts::Settings warns in Your data when persistent storage is not granted`

### SPEC-02: Granted shows no warning
- Verifies: AC#2, DoD#2
- Behaviour: Given the record is `{ granted: false }` and Settings shows the warning, When the user goes
  `← Home`, the test puts `{ granted: true }`, and the user opens Settings again, Then the warning text is not
  on the page (count 0, waited for with auto-retry), the Your data paragraph
  `Hands, sessions and statistics are stored only in this browser.…` is still shown, and after a further 500 ms
  the warning is still absent. Given a fresh context where the record is set to `{ granted: true }` before the
  first open, When Settings opens and its controls are enabled, Then the warning count is 0.
- Verification: acceptance `e2e/storage-warning.spec.ts::Settings shows no storage warning when persistent storage is granted`

### SPEC-03: The overlay from the table shows the same one-line warning
- Verifies: AC#3, DoD#1, DoD#2, DoD#8
- Behaviour: Given a paused clock and pinned replay words (as `e2e/settings-overlay.spec.ts:153-156`), the
  record set to `{ granted: false }` after launch, and a default game started, When the user selects the Table
  header's `Settings` control, Then the dialog named `Settings` contains, inside its region `Your data`, exactly
  one element with the same text as SPEC-01; `axeWithPausedClock` reports no serious or critical violations;
  and at 1280×720 with the default fonts and then the wide-font stand-in
  (`* { font-family: Verdana, "DejaVu Sans", sans-serif !important; }`, after `document.fonts.ready`) the
  warning is one line by A-6 (1 distinct line top), its `scrollWidth - clientWidth <= 0`, and its box lies
  within the Your data section's box.
- Verification: acceptance `e2e/storage-warning.spec.ts::the Settings overlay over the table shows the same one-line warning`

### SPEC-04: The warning is one line on the Settings screen at 1280 x 720
- Verifies: AC#4, DoD#2
- Behaviour: Given the viewport 1280×720 and the record `{ granted: false }`, When Settings opens and the
  warning is visible, Then for the default fonts and for the wide-font stand-in (same CSS as SPEC-03, after
  `document.fonts.ready`) the warning's text line boxes have exactly 1 distinct rounded `top`, the warning's
  `scrollWidth - clientWidth <= 0`, the warning box lies within the `Your data` region's box, and the region's
  `scrollWidth - clientWidth <= 0`.
- Verification: acceptance `e2e/storage-warning.spec.ts::the storage warning is one line at 1280x720 with default and wide fonts`

### SPEC-05: Warning markup on the screen and in the overlay
- Verifies: AC#1, AC#2, AC#3, DoD#2
- Behaviour: Let `W = '<p class="settings-storage-warning">This browser can clear your history if it runs low on storage.</p>'`.
  Given `renderToString(<SettingsScreen onHome={noop} settings={DEFAULT_SETTINGS} storageWarning={true} />)`,
  Then `W` occurs exactly once, after `<h2 id="settings-data">Your data</h2>` and after the text
  `there is no backup in this version.</p>`, before the next `</section>`, and before
  `<p class="settings-version">`; the markup contains no `role="alert"`. Given `SettingsDialog` with
  `storageWarning={true}` (other props as `tests/ui/settings-overlay.acceptance.test.tsx:92-100`), Then `W`
  occurs exactly once, after `<h3 id="settings-data">Your data</h3>` and before the next `</section>`. Given
  `storageWarning={false}` or the prop absent, for both components, Then the markup contains neither
  `settings-storage-warning` nor `This browser can clear your history`.
- Verification: acceptance `tests/ui/storage-warning.acceptance.test.tsx::the storage warning renders in Your data only when storageWarning is set, on the screen and in the overlay`

### SPEC-06: Which recorded values show the warning
- Verifies: AC#1, AC#2, DoD#2
- Behaviour: `showsStorageWarning(undefined) === false`, `showsStorageWarning(true) === false`,
  `showsStorageWarning(false) === true`, `showsStorageWarning(null) === true`.
- Verification: unit `tests/ui/storage-warning.test.ts::shows the warning for false and null, not for true or before the read`

### SPEC-07: Existing Settings tests still pass unchanged
- Verifies: AC#1, AC#3, DoD#1, DoD#8
- Behaviour: Every locked test in the §3 sweep passes with no edit.
- Verification: command `npx playwright test e2e/settings.spec.ts e2e/settings-overlay.spec.ts e2e/default-speed.spec.ts e2e/deck-colours.spec.ts e2e/auto-open-review.spec.ts e2e/opponent-styles.spec.ts e2e/settings-save-failed.spec.ts e2e/persistent-storage.spec.ts && npx vitest run tests/ui/settings.acceptance.test.tsx tests/ui/settings-overlay.acceptance.test.tsx tests/ui/settings-save-failed.acceptance.test.tsx tests/ui/deck-colours.acceptance.test.tsx tests/ui/opponent-styles.acceptance.test.tsx tests/ui/default-speed.acceptance.test.tsx tests/ui/auto-open-review.acceptance.test.tsx tests/ui/settings-events.acceptance.test.tsx tests/ui/screen-list.acceptance.test.ts tests/ui/english-copy.acceptance.test.tsx`

### SPEC-08: Project checks and untouched layers
- Verifies: DoD#3, DoD#4, DoD#5, DoD#6, DoD#7, DoD#10, DoD#11, DoD#13
- Behaviour: `npm run lint`, `npm run typecheck` and `npm test` pass with zero errors; coverage thresholds hold;
  the golden-spot suite (part of `npm test`) passes 100%. No file under `src/engine`, `src/bots`, `src/advice`,
  `src/stats`, `src/playtest`, `src/storage`, `src/table` or `src/main.tsx` changes, so layering (DoD#6) and the
  playtest (DoD#7) are unchanged by construction, and no locked test file changes. No strategy content (DoD#10
  N/A). No screen or dialog is added and no service worker exists yet (TASK-13.4 is To Do), so DoD#13 is N/A. CI
  is green on `doit/TASK-12.9` (DoD#11).
- Verification: command `npm run lint && npm run typecheck && npm test && git diff --quiet main -- src/engine src/bots src/advice src/stats src/playtest src/storage src/table src/main.tsx e2e/settings.spec.ts e2e/settings-overlay.spec.ts tests/ui/settings.acceptance.test.tsx tests/ui/settings-overlay.acceptance.test.tsx tests/ui/settings-save-failed.acceptance.test.tsx e2e/support/screen-list.ts`

### SPEC-09: Story documentation
- Verifies: DoD#12
- Behaviour: `docs/ui/navigation.md` says Your data shows the storage warning when persistent storage is not
  granted or unknown (screen and overlay); `docs/storage/persistent-storage.md` "Reading the result" says Settings
  reads the record on each open and shows the warning for `false`, `null` and a failed read. The story doc is
  published to Backlog.md in the docs stage.
- Verification: manual `grep -n "settings-storage-warning\|can clear your history" docs/ui/navigation.md docs/storage/persistent-storage.md` finds both updates; `backlog doc list --plain` shows the TASK-12.9 doc.

## 7. Edge cases
- First launch, Settings opened before TASK-13.2's write lands: read gives `null` → warning (A-1); the next open
  shows the stored answer (A-2). Covered by SPEC-06 (`null`) and SPEC-01's deleted-record step.
- Read not settled yet: no warning (SPEC-06 `undefined`); no flicker on re-open (A-2, SPEC-02).
- Read rejects (database cannot open): logged, warning shown (A-1). Not separately e2e-tested: the mapping is
  `null`, covered by SPEC-06; an injected open failure would take the whole app to the migration error screen.
- Invalid record: `parsePersistentStorage` → `null` (TASK-13.2 tests) → warning; covered via SPEC-06.
- Overlay opened while leaving: control is disabled (TASK-12.3), so no read; N/A.
- Two opens in quick succession: both reads return the same stored value; last settle wins; harmless. N/A.
- Narrow widths: the text may wrap below ~430 px; AC#4 is fixed at 1280×720; phone width is not in scope.
- Empty / max input, permissions, duplicates: N/A — there is no user input.

## 8. Security considerations
- Trust boundaries: the stored record is parsed by the existing `parsePersistentStorage` (only a boolean gets
  through). The warning is a fixed string; nothing from storage is rendered.
- No secrets, no new dependency, no network request (SPEC-01 checks same-origin), no randomness.
- Test-only seeding lives in the e2e file; nothing is added to `src/` for tests.

## 9. Non-functional
- Accessibility: plain text warning (the status is the text itself, REQ-057), amber on `#1a1d22` ≥ 4.5:1; axe
  clean on the screen (SPEC-01) and the overlay (SPEC-03) in Chromium and WebKit; no new tab stop.
- Layout: one line at 1280×720 with default and wide fonts on the screen (SPEC-04) and in the overlay (SPEC-03).
  Measured widths of the recommended text at 14 px: 385 px system-ui, 425 px Verdana (overlay box 462 px).
- Performance: one IndexedDB `get` per Settings open; no timers.

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run build && npm run preview`, open http://localhost:4173, then Settings; to force the
  warning, in devtools put `{ granted: false }` under `persistentStorage` in IndexedDB `tlh-trainer` → `meta` and
  reopen Settings (and from a game, the header Settings control).
- New tests:
  - `tests/ui/storage-warning.test.ts` → SPEC-06 (mutation check: swapping the `null` or `undefined` branch must fail).
  - `tests/ui/storage-warning.acceptance.test.tsx` → SPEC-05.
  - `e2e/storage-warning.spec.ts` → SPEC-01, SPEC-02, SPEC-03, SPEC-04 (Chromium and WebKit).
- Judge end-to-end: on a built preview, set the record to `{ granted: false }`, open Settings from Home and see the
  one-line amber warning in Your data; go Home, set `{ granted: true }`, reopen and see it gone; set it back to
  `false`, start a game, open the header Settings control and see the same line in the overlay; delete the record
  and reopen to see the warning again.

## 11. Open questions
- None. Q-1 resolved (recommended option, autopilot): see D-1 and `doit/TASK-12.9/qa.md`.

## 12. Clarifications log
See `doit/TASK-12.9/qa.md`.
