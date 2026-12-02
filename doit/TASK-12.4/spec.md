# Spec: TASK-12.4 — Delete all my data after confirming

Status: READY (approved 2026-12-01)
Task: TASK-12.4 · Parent/epic: TASK-12 · Requirements: REQ-051 (051.1–051.4), REQ-053 (053.1), REQ-057 (057.1), REQ-052.6 · Dream: limit-holdem-trainer

## 1. Summary
Settings' Your data section gets a `Reset all data…` button (screen and Table overlay). It opens a confirmation
dialog that says all history will be permanently deleted and there is no backup. The dialog has Cancel (focused)
and `Delete everything`. Delete everything waits for any table write still in progress. It then clears every IndexedDB
object store in **one** readwrite transaction (hands, sessions, reports, settings, meta), so a crash or failure
never leaves the data half deleted. App then resets its in-memory copies (settings, last configuration, action-log
preference, persistent-storage answer) and opens Home in its first-use state. From the Table overlay the active
session is deleted too, and no report is written.

## 2. Scope
- In scope:
  - `src/storage/hand-store.ts`: `deleteAllData()` on the store (one transaction over `db.objectStoreNames`, every store `clear()`ed, strict durability).
  - `src/ui/settings/ResetDataDialog.tsx` (new): the confirmation dialog.
  - `src/ui/settings/SettingsScreen.tsx`: the button in Your data, the dialog's open/deleting/failed state, optional `onResetAll` prop on `SettingsContent` and `SettingsScreen`.
  - `src/ui/settings/SettingsDialog.tsx`, `src/ui/table/Table.tsx`: pass an optional `onResetAll` through the overlay (one property each; no state, effect or timer in the Table).
  - `src/ui/App.tsx`: `resetAllData()`: wait for `tableWritesSettled()`, call `deleteAllData()`, reset App state, close the Table entry if one is open, show Home.
  - `src/ui/styles.css`: `.settings-reset` and `.reset-data-*` rules (the reset dialog reuses the shared dialog rules at `styles.css:1810-1899`).
  - `e2e/support/screen-list.ts`: register the new dialog. `e2e/support/hand-records.ts`: helpers to read every store as `[key, value]` pairs and to seed settings/meta entries.
  - Docs: `docs/ui/navigation.md`, `docs/storage/settings.md`.
  - Tests: one storage unit file, one markup acceptance file, one Playwright file. Edits to the locked tests listed in §3 (each is an `ask` item).
- Not doing:
  - No other deletion path: no per-session delete, no auto-expiry (REQ-052.6). No export/backup, no undo.
  - No `indexedDB.deleteDatabase` and no DB version change, new store or new key. The schema stays at v6.
  - No change to `requestPersistenceOnce` or `main.tsx`. Persistent storage is asked for again only at the next launch (AC#9, Q-3).
  - No handling of other open tabs. A second tab still playing keeps its in-memory session and may write it again (A-4).
  - No new App route/screen (no `resetting` screen). The dialog shows the deleting state itself.
  - No new timers anywhere, and none on the Table.
  - No change to the engine, bots, advice, stats, playtest or `src/table` code.
- Scope budget: files=19, lines=1250

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | Clear the stores in one readwrite transaction over `Array.from(db.objectStoreNames)` (today: hands, sessions, reports, settings, meta), each with `clear()`, `durability: 'strict'`. Do not delete and recreate the database. | yes | One transaction is atomic: a failure or crash rolls back every clear. `deleteDatabase` is blocked while any connection is open (the app's own shared connection at `hand-store.ts:647-653`, other tabs), and delete + recreate is two steps. `objectStoreNames` covers any store a later schema adds. Measured clear of 100,000 hands: 139 ms Chromium, 76 ms WebKit. | delete + recreate the DB; a fixed store list. |
| A-2 | The settings store is left **empty** (no default record put back). `readSettings()` already returns `DEFAULT_SETTINGS` when the record is missing (`hand-store.ts:589-592`). | yes | AC#4 says IndexedDB holds no settings record. | Put `DEFAULT_SETTINGS` back in the same transaction. |
| A-3 | While deleting, both dialog buttons are disabled and Escape is ignored (same as `EndSessionDialog`, `src/ui/config/EndSessionDialog.tsx:35-41,57,62`). After Cancel, Escape or a failure, focus goes back to the `Reset all data…` button (set in code: WebKit does not focus a clicked button, `Table.tsx:913-914`). | yes | Matches the existing confirm dialogs. | Leave focus wherever the browser puts it. |
| A-4 | Other tabs are not coordinated. The clear does not block on their connections. | yes | Story scope is this app instance. Multi-tab is rare. | BroadcastChannel notification. |
| A-5 | "Byte-identical" (AC#3) is checked as deep equality of every store's `[key, value]` pairs, read with a cursor before and after, plus equal counts. | yes | Records are structured-clone values. Deep equality of keys and values is the observable equivalent. | Compare `JSON.stringify`. |
| A-6 | The `Reset all data…` button looks like a neutral outlined button (like `.settings-dialog-close`, `styles.css:2263-2274`: 44 px min, `#f2f3f5` on `#1a1d22`). `Delete everything` uses the red confirm style of the other dialogs (`#d7262e`, white text, `styles.css:1855-1869`). | yes | Matches existing styles. Contrast passes AA. | A red reset button. |
| A-7 | AC#8 (100,000 hands / 500 sessions) runs on **every push** in **Chromium only**, not in the slow group. Measured (scratch Playwright run, 100,000 realistic 4.1 KB records, 500 transactions): seeding took 4.0 s and the clear 0.14 s in Chromium; in WebKit seeding took 6.8 s and the clear 0.08 s. The whole tests took 5.8 s and 8.7 s. That is well under the ~30 s slow-group threshold. | yes | The standing rule: only checks that are really slow (>30 s) go in the slow group. Chromium-only keeps CI time low. The storage behaviour is also covered in WebKit by SPEC-04/07 at normal scale. | Both browsers; slow group. |
| A-8 | If `onResetAll` is not passed (components rendered alone), the button is still shown and enabled. `Delete everything` then only closes the dialog. | yes | Keeps the locked SSR test `tests/ui/settings-overlay.acceptance.test.tsx:153` (`not.toContain('disabled')`) green without edits. | Hide the button when there is no handler. |

## 3. Current system
- Storage (all persisted data is IndexedDB `tlh-trainer` v6. **No `localStorage`, `sessionStorage`, Cache API or cookie use in `src/`**: `grep -rn "localStorage\|sessionStorage\|caches\.\|document.cookie" src` finds nothing):
  - Stores: `src/storage/migrations.ts:7-14` `hands`, `sessions`, `reports`, `settings` (record under key `'settings'`), `meta`. `APP_SCHEMA` v6 at `migrations.ts:160-218`. The settings store is created with the default record (`:186-191`).
  - `meta` keys: `'persistentStorage'` `{granted}` (`hand-store.ts:73`), `'lastConfig'` (`LAST_CONFIG_KEY`, `src/table/last-config.ts`, `hand-store.ts:75`), `'actionLog'` `{collapsed}` (`src/storage/action-log-preference.ts:4`), and trend-summary chunks under array keys (`hand-store.ts:292-310`, `summaryKey`).
  - Readers fall back to defaults when a record is missing: `readSettings` → `DEFAULT_SETTINGS` (`hand-store.ts:589-592`), `readLastConfig` → `null` (`:618-621`), `readActionLogCollapsed` → `null` (`:632-635`), `readPersistentStorage` → `null` (`:603-608`).
  - Helpers: `completed(transaction, request)` (`hand-store.ts:171-179`), the `database()` opener (`:434-462`), `AppStore` type (`:397-413`).
- Launch: `src/main.tsx:23-24` runs `requestPersistenceOnce` after the first render. It asks only when `meta` has no `'persistentStorage'` record (`src/storage/persistent-storage.ts:33-60`). Clearing `meta` therefore makes the next launch ask again (AC#9).
- App (`src/ui/App.tsx`): settings state and saver (`:100-138`), lastConfig (`:106,140-157`), action-log preference (`:159-186`), persistent-storage answer (`:104-105,485-492`). Home reads the paused session (`:188-209`) and the latest report / first-use flag (`:213-253`) after `tableWritesSettled()`. These reads run again for each new Home screen object. `closeTable()` (`:349-353`) steps back off the Table history entry. The Settings screen is rendered at `:609-618`, and the overlay options at `:562-571`.
- Table writes: `src/ui/table/useTableSession.ts:131-140` `track()` / `tableWritesSettled()` cover the start record (`:241-252`) and every hand write (`:274-298`). The overlay freezes deal and bot timers (`Table.tsx:828`, `useTableSession.ts:307`), so no new hand completes while it is open.
- Settings UI: `src/ui/settings/SettingsScreen.tsx:94-199` `SettingsContent` (Your data at `:184-195`), `SettingsScreen` `:201-231`. `src/ui/settings/SettingsDialog.tsx`: `SettingsOverlayOptions` `:6-14`, `wrapTab` `:27-41` (tabbables = `button:not(:disabled), input:not(:disabled)`), modal `<dialog>` with `onClose` `:61-67`. `Table.tsx:918-939` builds the dialog props from `settingsOverlay`.
- Confirm-dialog pattern to copy: `src/ui/table/LeaveDialog.tsx` and `src/ui/config/EndSessionDialog.tsx` (showModal in `useLayoutEffect`, Cancel focused, Escape = Cancel, disabled while busy).
- Home first-use: `FIRST_USE_MESSAGE` (`src/ui/home/HomeScreen.tsx:24`), shown when `isFirstUse` (`src/table/home-snapshot.ts:63-65`). Game Config defaults: `DEFAULT_SESSION_CONFIG` (`src/table/session.ts:121-130`) via `gameConfigDefaults` (`src/table/settings.ts:69-71`). With `last === null` the screen shows Cash / 6 / $4/$8 / Mixed / Rapid (locked `e2e/last-config.spec.ts:147-152`).
- Storyboard (`dreams/limit-holdem-trainer/storyboards/Settings.dc.html`): Your data = the data paragraph, then `Reset all data…`.
- Tests: `npm test` (Vitest + v8 coverage, fake-indexeddb), `npm run e2e` (Playwright, Chromium + WebKit, 1280×720, built preview on :4173).
- Existing code to reuse (path → what to reuse instead of writing new):
  - `src/ui/config/EndSessionDialog.tsx` → dialog structure, busy-state Escape handling.
  - `src/ui/table/useTableSession.ts:138` → `tableWritesSettled()` before deleting.
  - `src/storage/hand-store.ts:171` → the `completed()` pattern (oncomplete / onerror / onabort).
  - `e2e/support/hand-records.ts:8,45,84,123` → `readStore`, `seedStoredRecords`, `seedStoredSessions`, `seedStoredReports`.
  - `tests/support/stat-records.ts:81` `statRecords`, `tests/support/statistics-speed.ts:77,91` `scalePools`, `scaleSessionRecord` → seed data. `src/table/session-report.ts` `sessionReport` → seed reports.
  - `e2e/statistics-speed.spec.ts:86-117` → copy `seedScaleHands` (100k raw seeding).
  - `e2e/persistent-storage.spec.ts:16-44,50-85` → copy `stubPersist`, `persistCalls`, `storedRecord`.
  - `e2e/support/hold-writes.ts` → `holdSessionsWrite`, `armSessionsHold`, `releaseSessionsHold` (hold the hand write).
  - `e2e/support/axe.ts:10`, `e2e/support/paused-clock.ts` (`installPausedClock`, `runUntilMyTurn`, `axeWithPausedClock`), `e2e/support/keyboard.ts` `buttonTabKey`.

### Locked-test sweep (registry: `locked_tests` in every `doit/*/state.json`, 484 files; every Settings/Home/dialog/storage test was opened)
| Test (owners) | What it pins | Effect | Action |
|---|---|---|---|
| `e2e/settings.spec.ts` (12.1, 12.2, 12.5, 12.10, 11.15) | full control list `:77-86` and Tab order `:91-98` of Settings | **Breaks**: the new button is a new control and Tab stop | D-7 (1) |
| `e2e/settings-overlay.spec.ts` (12.3, 1.59) | Tab-wrap pair `checkbox>settings-dialog-close` `:262-265` | **Breaks**: the last tabbable becomes `settings-reset` | D-7 (2) |
| `tests/ui/storage-warning.acceptance.test.tsx` (12.9) | warning is the **last** child of Your data (`:57`, `:67`) | **Breaks if** the button follows the warning | D-7 (3) |
| `tests/ui/screen-list.acceptance.test.ts` (2.15, 11.1, 12.1) | exact dialog list `:21-27` | **Breaks**: `ResetDataDialog` is a new `<dialog>` component | D-7 (4) |
| `e2e/play-money.spec.ts` (2.15, 10.2, 11.1, 12.1, 12.3) | every `SCREEN_LIST` id is visited `:182-183` | **Breaks** once `reset-data-dialog` is listed | D-7 (5) |
| `tests/ui/settings-overlay.acceptance.test.tsx` (12.3) | `not.toContain('disabled')` `:153`; one `<h2` `:113`; 7 inputs `:163` | Safe: button enabled (A-8), dialog not rendered while closed, a button is not an input | none |
| `tests/ui/settings.acceptance.test.tsx` (12.1) | header, section openings, data paragraph | Safe | none |
| `e2e/storage-warning.spec.ts` (12.9) | warning one line, inside Your data | Safe | none |
| `tests/ui/{deck-colours,bot-banter,auto-open-review,opponent-styles,default-speed,settings-events,settings-save-failed,home-settings}.acceptance.test.tsx`, `e2e/{deck-colours,bot-banter,default-speed,opponent-styles,auto-open-review,back-focus,settings-save-failed,settings-save-held,home-first-use,last-config,persistent-storage}.spec.ts` | Play/Display markup up to the `settings-data` heading; h2 list on Settings (dialog closed); Home subtitle `Speed, display, reset data` already present | Safe | none |
| `tests/ui/dialog-detector.acceptance.test.ts`, `tests/ui/english-copy.acceptance.test.tsx`, `tests/ui/launch.acceptance.test.ts`, storage migration tests | fixtures only / Table copy / launch | Safe | none |

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | Dialog copy: heading `Delete all your data?`; text `Every session, hand, report, statistic and setting stored in this browser will be permanently deleted. There is no backup, so this cannot be undone.`; buttons `Cancel`, `Delete everything`. | shorter "All history will be permanently deleted. There is no backup." | AC#1 wording; plain English | yes | Approved by user (Q-1; auto-accepted 2026-12-01) |
| D-2 | Button order in Your data: paragraph → storage warning (when shown) → `Reset all data…` (last). | between paragraph and warning (no locked edit) | Storyboard puts the button after the text; the action comes last | yes | Approved by user (Q-2; auto-accepted 2026-12-01) |
| D-3 | A failed delete keeps the dialog open, re-enables the buttons and shows `<p role="alert" class="reset-data-error">Your data could not be deleted, so nothing was changed.</p>`. | close the dialog and show the message in Settings; error screen | The single transaction rolls back, so "nothing was changed" is true | yes | Approved by user (Q-3a; auto-accepted 2026-12-01) |
| D-4 | A reset does not ask for persistent storage again in the same page load. The next launch asks (AC#9). Until then, Settings shows the amber storage warning, because the answer is now unknown (TASK-12.9 A-1). | ask again right after the reset | Follows AC#9 literally | yes | Approved by user (Q-3; auto-accepted 2026-12-01) |
| D-7 | Locked-test edits (approved Q-4…Q-8; only these changes, nothing else in each file): (1) `e2e/settings.spec.ts` — owners TASK-12.1, TASK-12.2, TASK-12.5, TASK-12.10, TASK-11.15 — control list `:77-86`: old ends `'Show opponent styles at the table', 'Bot banter',` → new ends `'Show opponent styles at the table', 'Bot banter', 'Reset all data…',`; Tab order `:91-98`: same append, old last `'Bot banter',` → new `'Bot banter', 'Reset all data…',`. (2) `e2e/settings-overlay.spec.ts` — owners TASK-12.3, TASK-1.59 — `:265-266`: old `press === key ? 'checkbox>settings-dialog-close' : 'settings-dialog-close>checkbox'` → new `press === key ? 'settings-reset>settings-dialog-close' : 'settings-dialog-close>settings-reset'`. (3) `tests/ui/storage-warning.acceptance.test.tsx` — owner TASK-12.9 — `:57`: old `expect(sectionEnd).toBe(warning + W.length);` → new `expect(sectionEnd).toBe(warning + W.length + RESET.length);` with `const RESET = '<button type="button" class="settings-reset">Reset all data…</button>';`; `:67`: old `.toBe(overlayWarning + W.length)` → new `.toBe(overlayWarning + W.length + RESET.length)`. (4) `tests/ui/screen-list.acceptance.test.ts` — owners TASK-2.15, TASK-11.1, TASK-12.1 — `:21-27` dialogs: old `'LeaveDialog', 'SaveFailedDialog', 'SettingsDialog'` → new `'LeaveDialog', 'ResetDataDialog', 'SaveFailedDialog', 'SettingsDialog'`. (5) `e2e/play-money.spec.ts` — owners TASK-2.15, TASK-10.2, TASK-11.1, TASK-12.1, TASK-12.3 — after `await checkPlayMoney(page, 'settings');` (`:118`) insert: click `Reset all data…`; expect dialog `Delete all your data?` visible; `await checkPlayMoney(page, 'reset-data-dialog');`; click its `Cancel`; expect it hidden (then the existing `← Home` click). | leave tests unchanged (impossible: each breaks) | Each edit only adds the new button/dialog to an existing list or position | yes | Approved by user (Q-4, Q-5, Q-6, Q-7, Q-8; auto-accepted 2026-12-01) |
| D-5 | No new App route. The dialog shows the deleting state. On success App navigates Home and unmounts everything. | `resetting` route like `ending` | A new route breaks the locked route list in `screen-list.acceptance.test.ts:20` and needs a play-money visit | no | n/a |
| D-6 | The reset dialog is rendered inside `SettingsContent`'s Your data section (so it is nested in the overlay's `<dialog>`). Its `onClose`, `onCancel` and `onKeyDown` call `event.stopPropagation()`, so React does not pass them on to `SettingsDialog`'s `onClose` / `wrapTab`. | render it beside the overlay in Table | One component serves both the screen and the overlay. Stopping propagation keeps the overlay open on Cancel (SPEC-05). | no | n/a |

## 5. Design

### Files to create / modify
- `src/storage/hand-store.ts` — `deleteAllData(): Promise<void>` on the returned store and the `AppStore` type.
- `src/ui/settings/ResetDataDialog.tsx` — new confirmation dialog component.
- `src/ui/settings/SettingsScreen.tsx` — `onResetAll` prop; button; dialog state.
- `src/ui/settings/SettingsDialog.tsx` — optional `onResetAll` on `SettingsOverlayOptions` and `SettingsDialogProps`, passed to `SettingsContent`.
- `src/ui/table/Table.tsx` — `onResetAll: settingsOverlay.onResetAll` in the `settingsDialog` object.
- `src/ui/App.tsx` — `resetAllData()`; pass it to `SettingsScreen` and `settingsOverlay`.
- `src/ui/styles.css` — `.settings-reset`, `.reset-data-dialog` (join the shared dialog selectors), `.reset-data-actions`, `.reset-data-cancel`, `.reset-data-confirm`, `.reset-data-error`.
- `e2e/support/screen-list.ts` — `{ id: 'reset-data-dialog', kind: 'dialog', component: 'ResetDataDialog' }`.
- `e2e/support/hand-records.ts` — `readAllStores()` (every store → `[key, value][]` via cursor) and `seedStoredEntries(entries: [store, key | null, value][])`.
- `docs/ui/navigation.md` — Reset all data paragraph (screen + overlay; Home first-use afterwards).
- `docs/storage/settings.md` — "Reset all data" section: one transaction, every store, the next launch asks for persistence again.
- `tests/storage/reset-data.test.ts` — new unit tests (SPEC-09, SPEC-10).
- `tests/ui/reset-data.acceptance.test.tsx` — new markup acceptance (SPEC-08).
- `e2e/reset-data.spec.ts` — new Playwright tests (SPEC-01…SPEC-07, SPEC-11).
- Locked edits (D-7): `e2e/settings.spec.ts`, `e2e/settings-overlay.spec.ts`, `tests/ui/storage-warning.acceptance.test.tsx`, `tests/ui/screen-list.acceptance.test.ts`, `e2e/play-money.spec.ts`.

### Components, interfaces and data
```ts
// src/storage/hand-store.ts (on AppStore)
/** Clears every object store in one readwrite transaction (strict durability). Resolves on commit; on any
 *  failure the transaction aborts, nothing is deleted, and it rejects with the request or transaction error. */
deleteAllData(): Promise<void>;

// src/ui/settings/ResetDataDialog.tsx
export interface ResetDataDialogProps {
  /** True while the deletion runs: both buttons disabled, Escape ignored. */
  readonly deleting: boolean;
  /** True after a failed deletion: shows the failure alert. */
  readonly failed: boolean;
  readonly onConfirm: () => void;
  /** Cancel button, Escape and any close. */
  readonly onCancel: () => void;
}
export function ResetDataDialog(props: ResetDataDialogProps): React.JSX.Element;

// SettingsContentProps / SettingsScreenProps / SettingsDialogProps / SettingsOverlayOptions
/** TASK-12.4: deletes all stored data; resolves once done (App then shows Home), rejects on failure. */
readonly onResetAll?: () => Promise<void>;
```
- Exact SSR markup (dry-run with React 19 `renderToString`):
  - Button: `<button type="button" class="settings-reset">Reset all data…</button>` (U+2026). It is the last child of the Your data `<section>`, after the data paragraph and after the storage warning when one is shown (D-2).
  - Dialog (`deleting=false, failed=false`):
    `<dialog class="reset-data-dialog" aria-labelledby="reset-data-heading" aria-describedby="reset-data-text"><h2 id="reset-data-heading">Delete all your data?</h2><p id="reset-data-text">Every session, hand, report, statistic and setting stored in this browser will be permanently deleted. There is no backup, so this cannot be undone.</p><div class="reset-data-actions"><button type="button" class="reset-data-cancel">Cancel</button><button type="button" class="reset-data-confirm">Delete everything</button></div></dialog>`
  - `deleting=true`: both buttons render `class="…" disabled=""` (React writes `disabled` after `class`).
  - `failed=true`: `<p role="alert" class="reset-data-error">Your data could not be deleted, so nothing was changed.</p>` between the text and the actions.
- `SettingsContent` state: `'closed' | 'open' | 'deleting' | 'failed'`. The dialog renders only when the state is not `'closed'`. Delete everything → `'deleting'` → `onResetAll()`. On reject → `'failed'`. On resolve, or when there is no handler → `'closed'`.
- `App.resetAllData = async () => { await tableWritesSettled(); try { await sharedHandStore().deleteAllData(); } catch (e) { console.error('Data could not be deleted', e); throw e; } … }`. On success, in this order:
  1. `startRequest.current++`, `setEndPrompt(null)`.
  2. `saver.current.setSaved(DEFAULT_SETTINGS)`, `setSettings(DEFAULT_SETTINGS)`, `setSettingsSaveFailed(false)`.
  3. `setLastConfig(null)`, `logTouched.current = false`, `setLogCollapsed(false)`, `setPersistentStorage(undefined)`.
  4. If `tableKey.current !== null`, `closeTable()`.
  5. `setPaused(undefined)`, `setScreen({ name: 'home', returned: true })`.

### Rules and algorithms
- Ordering: IndexedDB runs readwrite transactions with overlapping scopes in creation order. Any table write created before the clear commits first and is then cleared. `tableWritesSettled()` also waits for writes that have not created their transaction yet (a hand waiting on grading). With the overlay open the Table is frozen, so no later hand write is created. The Table unmounts after the delete and writes nothing on unmount.
- Worked example (AC#7): a resumed session at hand 30 has 29 hands stored. The overlay is open → Delete everything → wait for writes (none) → one transaction clears 5 stores → Home shows `No sessions yet — start a new game to begin training.`, with no Last session panel and no Resume session. `reports` stays empty; no `endSession` is ever called.

### Error handling and configuration
- `deleteAllData` failure: logged `Data could not be deleted`; the dialog shows D-3's alert; every store is unchanged (the transaction was aborted).
- Database cannot open: `database()` rejects → same path.

## 6. Behaviour specification

### SPEC-01: Reset all data opens the confirmation dialog with Cancel focused
- Verifies: AC#1, AC#2, DoD#1, DoD#2, DoD#8
- Behaviour: Given Settings opened from Home, When the user activates `Reset all data…`, Then a dialog named `Delete all your data?` is shown. Its description contains `permanently deleted` and `There is no backup`. It has exactly two buttons, `Cancel` then `Delete everything`, and `Cancel` is focused. Axe reports no serious or critical violations with it open. All requests are same-origin. Runs in Chromium and WebKit.
- Verification: acceptance `e2e/reset-data.spec.ts::Reset all data opens a confirmation with Cancel focused`

### SPEC-02: Cancel and Enter delete nothing
- Verifies: AC#3, DoD#2
- Behaviour: Given seeded storage (3 ended sessions with 3 reports, a paused session; 500 hands in total; settings changed to Realistic / auto-open off / styles off / four-colour on / banter off; `lastConfig` and `actionLog` meta records; the launch `persistentStorage` record already stored) and a snapshot from `readAllStores()`, When the user opens the dialog and clicks Cancel, Then the dialog closes, focus is on `Reset all data…`, and `readAllStores()` deep-equals the snapshot (A-5). When the user opens it again and presses Enter (Cancel has focus), and also when the user presses Escape, Then the same holds.
- Verification: acceptance `e2e/reset-data.spec.ts::Cancel, Enter and Escape leave every stored record unchanged`

### SPEC-03: Delete everything empties every store and shows first-use Home and defaults
- Verifies: AC#4, AC#5, AC#6, AC#9, DoD#2
- Behaviour: Given the same seeded storage, When the user confirms `Delete everything`, Then the `TLH Trainer` heading is focused, `.home-first-use` reads `No sessions yet — start a new game to begin training.`, there is no `Last session` region and no `Resume session` button. `readAllStores()` gives empty arrays for hands, sessions, reports, settings and meta. Settings then shows Rapid checked, auto-open checked, opponent styles checked, Two-colour checked and Bot banter checked, with no save-failed alert. Game Config shows Cash game, 6 players, $4/$8, Mixed and Rapid. All of this also holds after a page reload.
- Verification: acceptance `e2e/reset-data.spec.ts::Delete everything clears every store and opens first-use Home with default settings`

### SPEC-04: The next launch asks for persistent storage again
- Verifies: AC#9, DoD#2
- Behaviour: Given `persist` is stubbed to answer `true` and counted (copy `stubPersist`), the first launch stores `{granted: true}`, and the count is 1, When the user resets and then reloads the page, Then `persist` is called again (count 2), and `meta` holds `{granted: true}` under `persistentStorage` again. Before the reload, `meta` holds no `persistentStorage` record.
- Verification: acceptance `e2e/reset-data.spec.ts::after a reset the next launch asks for persistent storage again`

### SPEC-05: Reset from the Settings overlay deletes the active session without a report
- Verifies: AC#7, DoD#1, DoD#2, DoD#8
- Behaviour: Given a paused clock and a seeded session at hand 30 (`handsPlayed` 29, 29 stored hands), resumed so the header shows `Hand #30`, When the user opens the header `Settings` control, activates `Reset all data…`, presses Escape, Then the reset dialog closes and the Settings overlay is still open with `Reset all data…` focused (D-6). When the user activates it again, axe passes (`axeWithPausedClock`), and the user confirms `Delete everything`, Then Home opens in the first-use state (as SPEC-03). The `sessions`, `hands` and `reports` stores are empty. After the clock runs 5 s they are still empty, and no report was ever written.
- Verification: acceptance `e2e/reset-data.spec.ts::reset from the table overlay deletes the active session and writes no report`

### SPEC-06: A hand write still in progress is waited for, then cleared
- Verifies: AC#4, AC#7, DoD#2
- Behaviour: Given a new game where the next hand write (scope hands+meta+sessions) is held with `holdSessionsWrite`, When the hand completes (hold state `held`), the user opens the overlay and confirms `Delete everything`, Then the dialog stays shown with both buttons disabled. When the hold is released, Then Home opens in the first-use state and every store is empty.
- Verification: acceptance `e2e/reset-data.spec.ts::a held hand write finishes before the reset clears it`

### SPEC-07: A failed delete changes nothing and says so
- Verifies: AC#3, AC#4, DoD#2
- Behaviour: Given the seeded storage and an init script that aborts the transaction on `IDBObjectStore.prototype.clear` of `meta` once, When the user confirms `Delete everything`, Then the dialog stays open with the alert `Your data could not be deleted, so nothing was changed.`, both buttons enabled, and `readAllStores()` deep-equals the snapshot. When the user then confirms again (no fault), Then the stores are empty and Home opens.
- Verification: acceptance `e2e/reset-data.spec.ts::a failed reset changes nothing and shows an alert`

### SPEC-08: Settings and dialog markup
- Verifies: AC#1, AC#2, DoD#2
- Behaviour: In `renderToString(<SettingsScreen …/>)` and `<SettingsDialog …/>`, the button markup from §5 occurs exactly once, after `there is no backup in this version.</p>`, and is immediately followed by `</section>`. With `storageWarning` the warning is placed before the button. No `<dialog class="reset-data-dialog"` appears while closed. `renderToString(<ResetDataDialog …/>)` equals the three §5 strings for (false,false), (true,false) and (false,true). There are exactly 2 `<button` elements, Cancel first.
- Verification: acceptance `tests/ui/reset-data.acceptance.test.tsx::the reset button and dialog markup`

### SPEC-09: deleteAllData clears every store in one transaction
- Verifies: AC#4, AC#9, DoD#2
- Behaviour: Given a fake-indexeddb store seeded with hands, sessions (one paused), a report, settings (non-default), and meta `persistentStorage`, `lastConfig`, `actionLog` and a trend-summary chunk, When `deleteAllData()` resolves, Then every store has count 0. `readSettings()` equals `DEFAULT_SETTINGS`. `readLastConfig()`, `readActionLogCollapsed()` and `readPersistentStorage()` are `null`. `pausedSession().session` and `latestReport().report` are `null`. `count()` is 0. A spy on `IDBDatabase.prototype.transaction` sees exactly one readwrite call whose scope holds all five stores.
- Verification: unit `tests/storage/reset-data.test.ts::deleteAllData empties every store in one transaction`

### SPEC-10: deleteAllData is all-or-nothing
- Verifies: AC#3, AC#4, DoD#2
- Behaviour: Given the same seed and `clear` patched to abort the transaction when called on `meta`, When `deleteAllData()` is called, Then it rejects, and every store's `[key, value]` pairs equal those before the call.
- Verification: unit `tests/storage/reset-data.test.ts::a failure part-way through deletes nothing`

### SPEC-11: 100,000 hands open Settings and reset
- Verifies: AC#8, DoD#2
- Behaviour: Given 500 ended sessions (`scaleSessionRecord`) and 100,000 hands (200 per session, cloned from `scalePools()`, raw-seeded like `e2e/statistics-speed.spec.ts:86-117`) and a reload, When the user opens Settings, Then the controls are enabled and no page error is logged. When the user confirms `Delete everything`, Then the `hands` count is 0 and Home is first-use. Runs on every push, Chromium only (A-7; measured ~6 s).
- Verification: acceptance `e2e/reset-data.spec.ts::with 100,000 stored hands Settings opens and Delete everything empties storage`

### SPEC-12: Edited locked tests still state the old behaviour plus the button
- Verifies: AC#1, AC#2, DoD#8
- Behaviour: After the D-7 edits, these pass: the Settings control list / Tab order (with `Reset all data…` last), the overlay Tab wrap, the storage warning markup, the screen list and play-money (visits `reset-data-dialog`).
- Verification: command `npx playwright test e2e/settings.spec.ts e2e/settings-overlay.spec.ts e2e/storage-warning.spec.ts e2e/play-money.spec.ts && npx vitest run tests/ui/settings.acceptance.test.tsx tests/ui/settings-overlay.acceptance.test.tsx tests/ui/storage-warning.acceptance.test.tsx tests/ui/screen-list.acceptance.test.ts`

### SPEC-13: Project checks and untouched layers
- Verifies: DoD#3, DoD#4, DoD#5, DoD#6, DoD#7, DoD#9, DoD#10, DoD#11, DoD#13
- Behaviour: `npm run lint`, `npm run typecheck` and `npm test` pass; coverage holds; golden spots pass. No file under `src/engine`, `src/bots`, `src/advice`, `src/stats`, `src/playtest`, `src/table` or `src/main.tsx` changes (DoD#6/#7 by construction). No strategy content (DoD#10 N/A). There is no service worker yet (DoD#13 N/A). The e2e checks same-origin requests (SPEC-01). CI is green on `doit/TASK-12.4`.
- Verification: command `npm run lint && npm run typecheck && npm test && git diff --quiet main -- src/engine src/bots src/advice src/stats src/playtest src/table src/main.tsx`

### SPEC-14: Story documentation
- Verifies: DoD#12
- Behaviour: `docs/ui/navigation.md` and `docs/storage/settings.md` describe Reset all data (dialog, one-transaction clear, first-use Home, overlay path, next-launch persistence request). The story doc is published to Backlog.md.
- Verification: manual `grep -n "Reset all data" docs/ui/navigation.md docs/storage/settings.md`; `backlog doc list --plain` shows the TASK-12.4 doc.

## 7. Edge cases
- Hand write pending at reset: SPEC-06. Settings/lastConfig/actionLog write in flight: its transaction was created first, commits first and is cleared (rule in §5). App state is reset afterwards.
- Failure / crash mid-delete: one transaction rolls back (SPEC-07, SPEC-10).
- Double click on Delete everything: buttons are disabled while deleting (A-3, SPEC-06).
- Escape while deleting: ignored (A-3).
- Nested dialog events reaching the overlay: SPEC-05 (Escape keeps the overlay open).
- Empty storage reset: clears nothing and still shows first-use Home (covered by SPEC-03 when run a second time; no separate test).
- Other tabs: A-4, N/A.
- Reset while settings are still loading: the button is enabled and the reset does not depend on settings (A-8).

## 8. Security considerations
- No untrusted input; fixed strings only. No new dependency, no network (SPEC-01 same-origin), no randomness.
- Destructive action requires an explicit confirm with the safe default focused (REQ-051.2).
- Test hooks (fault, hold, persist stub) live in e2e init scripts only. Nothing is added to `src/` for tests.

## 9. Non-functional
- Accessibility: native modal `<dialog>` labelled and described; 44 px targets; AA contrast; axe clean in Chromium and WebKit on the screen (SPEC-01) and overlay (SPEC-05).
- Performance: clear of 100,000 hands measured 139 ms Chromium / 76 ms WebKit; AC#8 test ~6 s in Chromium (A-7).
- No new timers.

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run build && npm run preview`, open http://localhost:4173, play a hand, then Settings → `Reset all data…` → `Delete everything`. Also from the table header Settings control.
- New tests: `tests/storage/reset-data.test.ts` → SPEC-09, SPEC-10; `tests/ui/reset-data.acceptance.test.tsx` → SPEC-08; `e2e/reset-data.spec.ts` → SPEC-01…07, SPEC-11.
- Judge end-to-end: play two hands, leave (report saved), change every setting, collapse the action log, start another game and play a hand. Open the header Settings → Reset all data… → Cancel (still at the table, data intact) → Reset again → Delete everything. Home shows the first-use message without Resume. Settings and Game Config show the defaults, and devtools shows every `tlh-trainer` store empty. Reload: persistence is requested again (`meta.persistentStorage` reappears).

## 11. Open questions
- None. Q-1…Q-8 and Q-3a auto-accepted with the recommended options (2026-12-01): see D-1…D-4, D-7 and `doit/TASK-12.4/qa.md`.

## 12. Clarifications log
See `doit/TASK-12.4/qa.md`.
