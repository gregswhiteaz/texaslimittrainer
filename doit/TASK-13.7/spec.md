# Spec: TASK-13.7 — Keep my old data intact when a migration fails

Status: READY (approved 2026-11-30)
Task: TASK-13.7 · Parent/epic: TASK-13 · Requirements: REQ-054 (REQ-054.3) · Dream: limit-holdem-trainer

## 1. Summary
TASK-13.6 made a failing migration step roll back the whole upgrade, but the failure surfaces only as a generic
`AbortError`, is logged as "Stored data could not be opened", and launch still goes on to Home (13.6 A-3). This task
turns every migration failure into a `MigrationError` that carries the failing step (from → to) and the step's own
error. Launch logs that step and error, and instead of Home the app shows a migration error screen that names the
step and has no controls, so nothing can start a session or write to the old data. The old data stays at its old
version, byte for byte, and a later build with a working step migrates it normally.

## 2. Scope
- In scope:
  - `src/storage/migrations.ts`: `MigrationError`, `failMigration(transaction, error)`, `migrationFailure(transaction)`.
    `runMigrations` and `rewriteRecords` report the error they catch through `failMigration` instead of a bare
    `abort()` (the swallowing `catch {}` at `migrations.ts:75` and `:103`).
  - `src/storage/hand-store.ts` `opened()`: an open that ran an upgrade and then fails rejects with a
    `MigrationError` (step + cause) instead of the bare request error; the "did not finish" rejection becomes a
    `MigrationError` with its existing message.
  - `src/ui/splash/launch.ts`: a `MigrationError` from storage is logged with its step and cause and rejects launch.
  - `src/ui/AppRoot.tsx`: a launch rejected with `MigrationError` renders the new screen, never Home or the splash.
  - `src/ui/error/MigrationErrorScreen.tsx` (new): heading and text naming the step; no controls.
  - Tests: one Vitest storage acceptance file, one happy-dom UI acceptance file, unit additions to
    `tests/storage/migrations.test.ts`, fixture helpers in `tests/support/schema-fixture.ts`, one Playwright spec.
  - Docs: `docs/storage/migrations.md` (failure section), `docs/ui/splash.md` (one paragraph).
- Not doing:
  - Any change to the other storage-open failures at launch (`UpgradeBlockedError`, open timeout, `VersionError` on
    a downgrade, a generic open error). They keep 13.6 A-3: logged as `Stored data could not be opened`, Home opens.
  - Any retry, "Try again", reload, export or delete control on the migration error screen (Q-3 = A: none).
  - Showing the underlying error text to the user (Q-2 = A: console only).
  - Any change to `APP_SCHEMA`, `DB_VERSION` (stays 6) or any stored format. No version re-pins in tests.
  - Storing a "last failed migration" record. The failure is recomputed on each launch (the next launch tries
    again from the old version, as 13.6 documents).
  - Service-worker or update behaviour (TASK-13.8 / TASK-13.4).
  - Any test hook in `src/` or `dist/`: tests inject a failing schema through `openHandStore`'s existing 4th
    parameter (Vitest) or patch `IDBCursor.prototype.update` from a Playwright init script (e2e).
  - Changing the generic `ErrorScreen` (TASK-13.1) or the splash (TASK-2.12).
- Scope budget: files=13, lines=750

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | The failing step is the runner's current step (`runMigrations`' returned reader, `migrations.ts:82`) when the open fails. If every step had already called `done()` (the failure is in the commit itself, e.g. quota), the step reported is the last one: `from = schema.version − 1`. | yes | The reader already tracks the step not yet done. A commit failure is a failure of the upgrade to the current version. | Report "unknown step" |
| A-2 | The cause is, in order: the error recorded by `failMigration` (a throw in a step or a `rewriteRecords` change, by identity), else `transaction.error` (a failed request, e.g. `ConstraintError`), else the open request's error (`AbortError`). | yes | Gives the most specific error available for each failure kind (AC#5). | Always the open's `AbortError` (what 13.6 does, swallowed) |
| A-3 | `failMigration` records only the first error per transaction (module `WeakMap`) and calls `transaction.abort()` at most once, ignoring an `InvalidStateError` from an already-finished transaction. It replaces the `aborted` flag at `migrations.ts:61,77-78`. | yes | A throw after a step's `done()` can follow a later step's abort; the first error is the root cause. | Record the last error |
| A-4 | A step that never calls `done()` ("did not finish", `hand-store.ts:134-139`) also rejects with a `MigrationError` (`from` = the unfinished step, no cause) whose message stays `Migration did not finish: step N→N+1`, so launch shows the same screen. | yes | Home must not open over half-migrated data; the message is pinned by `tests/storage/migrations.test.ts:143` (unit, not locked), and `toThrow(new Error(msg))` compares the message only. | Keep a plain `Error` and open Home |
| A-5 | `launchReady` logs a migration failure once as `console.error(error.message, error.cause)`, e.g. `('Migration failed: step 2→3', <the step's Error>)`, does not log `Stored data could not be opened`, and rejects with the `MigrationError` even when the strategy load also failed (migration wins). `AppRoot` logs nothing more for it. | yes | AC#5 asks for the step and its error in the log; one line per failure. Retry of the strategy splash could not help while the data cannot be opened. The log text is developer-facing (console only). | Log in `hand-store.ts` at the failure |
| A-6 | `AppRoot` renders the migration screen ahead of the generic error screen: once launch has failed with a migration error, no later error can lead to Home (Return Home would only re-show it). | yes | AC#1/#4: Home is not shown and nothing can start a session. | Generic error screen first |
| A-7 | The Vitest UI test mounts `AppRoot` in happy-dom (as `tests/ui/settings-events.acceptance.test.tsx:1` does) and uses `vi.mock` for `src/ui/splash/launch` (the real `launchReady` with a fixture store injected) and for `src/ui/App` (a stub rendering `<h1>TLH Trainer</h1>`). | yes | No test hook or new prop in `src/`; App needs a Worker and the real `indexedDB`, which happy-dom lacks. The real Home is checked in Playwright. | Add a `launch` prop to `AppRoot` |
| A-8 | The e2e "test build whose step throws" is the real built app (step 5→6) with `IDBCursor.prototype.update` patched by a page-level init script to throw `Error('Injected migration failure')`; the seeded v5 data holds one legacy hand so step 5→6 calls `cursor.update`. The fixed build is a second page in the same browser context without the patch. | yes | The production bundle cannot carry the fixture v1→v3 schema without a test hook (13.6 A-7). Vitest covers the literal 2→3 test build. | A separate Vite test build |
| A-9 | The screen reuses the existing `.screen.error-screen` / `.error-message` styles (`styles.css:318-326`); no CSS change. | yes | Same look as the TASK-13.1 error screen; fits 1280×720. | New styles |

## 3. Current system
- Runner: `src/storage/migrations.ts:54-83` `runMigrations` runs `steps[oldVersion..]`, chaining through `done()`.
  A synchronous throw is caught at `:75` and the error is dropped (`catch {}`), then `transaction.abort()`.
  `rewriteRecords` (`:88-109`) catches a throwing `change` at `:103` and drops the error the same way. The runner
  returns a reader of the current step (`:82`).
- Open: `src/storage/hand-store.ts:96-149` `opened()`. `onupgradeneeded` (`:118-124`) captures
  `request.transaction` and calls `runMigrations`. `onsuccess` (`:125-142`) rejects an unfinished upgrade with
  `Error('Migration did not finish: step N→N+1')` (`:134-139`). `onerror` (`:143-147`) rejects with
  `request.error` (the `AbortError` after an abort). `openHandStore` (`:411`) keeps a non-blocked rejection as the
  cached `db` promise (`:444-446`), so every later store call rejects with the same error and nothing can write.
- fake-indexeddb sets `transaction.error` to a DOMException named after a failed request's error
  (`node_modules/fake-indexeddb/build/esm/FDBTransaction.js:219`, `_abort` at `:42-48`), and an exception thrown
  in a request callback aborts with `AbortError` (`:222-227`).
- Launch: `src/ui/splash/launch.ts:7-16` `launchReady(strategy, storage)` waits for both; a storage rejection is
  logged `Stored data could not be opened` and ignored (13.6 A-3); a strategy rejection rejects.
  `src/ui/AppRoot.tsx:68-82` `#load` maps resolve → `launch: 'ready'` (renders `App`, i.e. Home) and reject →
  logs `Strategy data could not be loaded` and `launch: 'failed'` (failed splash with Retry). `render` at
  `:98-103`: error screen, then App, then splash.
- `src/main.tsx:24` starts `requestPersistenceOnce(sharedHandStore(), …)`; on a failed read it logs and returns
  without writing (`src/storage/persistent-storage.ts:38-43`), so a failed open writes nothing.
- Generic error screen: `src/ui/error/ErrorScreen.tsx:9-20` (`main.screen.error-screen`, `h1` focused by
  `useHeadingFocus(true)` from `src/ui/useHeadingFocus.ts`, `p.error-message`, one button).
- Tests: `npm test` runs Vitest with coverage (environment `node`; per-file `// @vitest-environment happy-dom`,
  e.g. `tests/ui/settings-events.acceptance.test.tsx:1`). Playwright runs Chromium and WebKit at 1280×720
  (`playwright.config.ts:3,14-15`) against the built preview on `http://localhost:4173`. Axe:
  `e2e/support/axe.ts` `expectNoSeriousAxeViolations`. Wide-font stand-in: the CSS
  `* { font-family: Verdana, "DejaVu Sans", sans-serif !important; }` (`e2e/save-failed.spec.ts:25-29`).
- Existing code to reuse:
  - `tests/support/schema-fixture.ts` → `v1Fixture`, `seedV1`, `testSchema` (v1→v3 test build), `withRawDb`,
    `request`, `rawContents`.
  - `tests/storage/migrations.test.ts:26-32` `failingAt2` pattern → the broken 2→3 test build (move it into
    `schema-fixture.ts` as an export so both test files share it).
  - `e2e/schema-migration.spec.ts:52-110` (locked; copy, do not import) → the v5 seed before load (`seedV5`,
    `seedBeforeLoad`, `BLANK` route) and `databaseShape`; `:113-124` `threeHands` via `statRecords`.
  - `e2e/support/axe.ts` → axe check. `e2e/splash.spec.ts:65-76` → own-origin request check pattern.
  - `src/ui/useHeadingFocus.ts` → focus the heading on mount.

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | Migration failures reject the open with `MigrationError { name: 'MigrationError', from, to, cause }`, message `Migration failed: step <from>→<to>` | Keep `AbortError`; a result object | AC#5: step and error available to the screen; an `Error` subclass keeps every existing `rejects` check working | no (internal) | n/a |
| D-2 | `launchReady` keeps `Promise<void>` and rejects with the `MigrationError`; `AppRoot` branches on `instanceof MigrationError` | Return a launch result value | The locked `tests/ui/launch.acceptance.test.ts:85-90` pins `.resolves.toBeUndefined()` for a generic storage error; rejecting needs no locked-test change | no | n/a |
| D-3 | Screen text: `<h1>` `Your data could not be updated`; `p.error-message` `Could not update your data from version {from} to {to}.`; `p.error-message` `Nothing was changed: your hands, sessions and settings are kept as they were. A later version of TLH Trainer will update them.` | (B) heading + line 1 only; (C) `Update problem` + close-and-reopen line | Recommended option; states the step (AC#1) and reassures that nothing was lost | yes (user-visible text) | Q-1 (qa.md, recommended option auto-accepted, listed for user review) |
| D-4 | The step's underlying error is not shown on screen; it is only logged to the console (A-5) | (B) a secondary line with the error name and message | Recommended option; matches TASK-13.1 D-1 and keeps stored content off the screen | yes (user-visible) | Q-2 (qa.md, recommended option auto-accepted, listed for user review) |
| D-5 | The screen has no controls at all | (B) a `Try again` button that reloads the page | Recommended option; strictest reading of AC#4, a reload would fail again until a fixed build | yes (user-visible UX) | Q-3 (qa.md, recommended option auto-accepted, listed for user review) |

## 5. Design

### Files to create / modify
- `src/storage/migrations.ts` — `MigrationError`, `failMigration`, `migrationFailure`; `runMigrations` (`:75-79`)
  and `rewriteRecords` (`:103-106`) call `failMigration(transaction, error)` in their `catch (error)`.
- `src/storage/hand-store.ts` — `opened()`: `onerror` wraps when an upgrade ran; "did not finish" uses
  `MigrationError` (A-4). Doc comment at `:92-95` updated.
- `src/ui/splash/launch.ts` — `MigrationError` branch (A-5). Doc comment updated.
- `src/ui/AppRoot.tsx` — state for the migration failure; render order (A-6); `#load` reject branch.
- `src/ui/error/MigrationErrorScreen.tsx` — new screen and its text constants.
- `tests/support/schema-fixture.ts` — add exports `failingAt2(run, log?)` (moved from `migrations.test.ts`),
  `throwingAt2(error)` (step 2→3 throws `error` synchronously), and `rawStores(factory, name)` (version plus,
  for every object store in name order, `getAllKeys()` and `getAll()`). Not locked.
- `tests/storage/migration-failure.acceptance.test.ts` — new. SPEC-02, SPEC-03, SPEC-05.
- `tests/ui/migration-error.acceptance.test.tsx` — new (happy-dom). SPEC-01, SPEC-04, SPEC-06.
- `tests/storage/migrations.test.ts` — import `failingAt2` from the fixture; add `describe` cases for SPEC-07.
  Not locked (only in 13.6 `test_snapshot`).
- `e2e/migration-failure.spec.ts` — new. SPEC-08, SPEC-09.
- `docs/storage/migrations.md` — replace `:12-14` and the "(The error screen for this is TASK-13.7.)" note at
  `:42` with a "When a migration fails" section; the "did not finish" rule at `:45-46` names `MigrationError`.
- `docs/ui/splash.md` — one paragraph: a migration failure replaces the splash with the migration error screen.

Locked tests checked and NOT changed (each still passes as written):
- `tests/ui/launch.acceptance.test.ts` (TASK-13.6): a generic `Error('x')` from storage still resolves and logs
  `Stored data could not be opened` once (`:82-93`); strategy rejection with storage resolving still rejects with
  the strategy error (`:69-79`); the fixture success path is unchanged.
- `tests/storage/schema-migration.acceptance.test.ts` (TASK-13.6): only successful upgrades; `launchReady` resolves
  (`:132-137`).
- `e2e/schema-migration.spec.ts` (TASK-13.6): successful 5→6 upgrades only.
- `tests/ui/splash.acceptance.test.tsx` (TASK-2.12): `renderToString(<AppRoot />)` is still the loading splash
  (initial state unchanged). `e2e/splash.spec.ts` (TASK-2.12): strategy failure with a healthy database still shows
  the failed splash and Retry.
- `tests/ui/error-screen.acceptance.test.tsx` (TASK-13.1), `e2e/error-recovery.spec.ts` (TASK-13.1, TASK-11.15),
  `e2e/error-recovery-history.spec.ts` (TASK-13.13): `ErrorScreen` and the generic error path are unchanged.
- `tests/storage/upgrade-blocked.test.ts` (TASK-12.12): a blocked/timed-out open has already rejected with
  `UpgradeBlockedError` before any upgrade error; `settle?.()` in `onerror` is kept first, so nothing changes.
- `tests/ui/screen-list.acceptance.test.ts` (TASK-2.15, 11.1, 12.1): scans `App.tsx` routes and files matching
  `<dialog`/`role="dialog"`/`role="alertdialog"` (`e2e/support/play-money.ts:55`). The new screen is rendered by
  `AppRoot`, not `App`, and must not use `<dialog>` or a dialog role, so the expected lists are unchanged.
- `e2e/persistent-storage.spec.ts` (TASK-13.2): healthy databases only.
- `tests/storage/hand-store.test.ts` (unlocked): `VersionError` on a downgrade fires no `upgradeneeded`, so it is
  not wrapped.
- No unlock command is needed.

### Components, interfaces and data
```ts
// src/storage/migrations.ts
export class MigrationError extends Error {
  override name = 'MigrationError';
  readonly from: number;          // the failing step's old version
  readonly to: number;            // from + 1
  // message defaults to `Migration failed: step ${from}→${from + 1}`; cause via ES2022 { cause }
  constructor(from: number, cause?: unknown, message?: string);
}
/** Records `error` as the upgrade's failure cause (first call per transaction wins) and aborts it once (A-3). */
export function failMigration(transaction: IDBTransaction, error: unknown): void;
/** The error recorded by failMigration for `transaction`, or undefined. */
export function migrationFailure(transaction: IDBTransaction): unknown;
```
- `hand-store.ts` `opened()`: keep the `IDBTransaction` captured in `onupgradeneeded`. In `onerror`, after
  `clearTimeout` and `settle?.()`: if an upgrade ran (`unfinished !== null`), reject with
  `new MigrationError(from, cause)` where `from = finished ? schema.version − 1 : unfinished()` (A-1) and
  `cause = migrationFailure(tx) ?? tx.error ?? request.error` (A-2). Otherwise reject with `request.error` as
  today. In `onsuccess`, the unfinished case rejects with
  `new MigrationError(from, undefined, \`Migration did not finish: step ${from}→${from + 1}\`)` (A-4).
- `launch.ts` `launchReady(strategy, storage)`: after both settle, if storage rejected with a `MigrationError`:
  `console.error(error.message, error.cause)` and throw it (A-5). Otherwise unchanged.
- `AppRoot.tsx`: state gains the failure, e.g. `launch: 'loading' | 'failed' | 'ready' | 'migration-failed'` plus
  `migration: { from: number; to: number } | null` (builder's choice of shape). `#load`'s reject handler: a
  `MigrationError` sets the migration state (no further log); any other error keeps
  `console.error('Strategy data could not be loaded', error)` and `'failed'`. `render`: migration screen first,
  then the generic error screen, then App when ready, else the splash.
- `MigrationErrorScreen({ from, to }: { readonly from: number; readonly to: number })`: renders
  `<main className="screen error-screen">` with an `<h1>` focused on mount (`useHeadingFocus(true)`) and the
  two `p.error-message` lines of D-3 (Q-1). No `button`, `a`, `input`, `select`, `textarea`, `form`, `dialog`, no element
  with `tabindex >= 0`, no `role="dialog"`/`"alertdialog"` (D-5). Text constants are exported:
  `MIGRATION_HEADING = 'Your data could not be updated'`, `migrationMessage(from, to)` →
  `` `Could not update your data from version ${from} to ${to}.` ``, and `MIGRATION_KEPT = 'Nothing was changed: your
  hands, sessions and settings are kept as they were. A later version of TLH Trainer will update them.'` (one line in
  code). No error detail is rendered (D-4).

### Rules and algorithms
- Failure → step mapping, worked examples (test build v3 over v1 data):
  - Step 2→3 throws `E` synchronously → runner current = 2 → `MigrationError(2, E)`, message
    `Migration failed: step 2→3`; screen names "from version 2 to 3".
  - Step 1→2's `rewriteRecords` change throws `E` on a record → current = 1 → `MigrationError(1, E)`.
  - Step 2→3's `add` hits an existing key → request fails → `transaction.error` is a `ConstraintError` DOMException
    → `MigrationError(2, <ConstraintError>)`.
  - Real app over v5 data, `cursor.update` throws in step 5→6 → `MigrationError(5, E)` → "from version 5 to 6".
- Atomicity is unchanged from 13.6: every failure aborts the one versionchange transaction, so every store and the
  version stay as before the launch. The cached rejected `db` promise (`hand-store.ts:444-446`) makes every store
  call reject, so no write can happen in that page load.
- The next launch opens again from the old version; a build whose step works migrates it normally (13.6 rules).

### Error handling and configuration
- `MigrationError` (`name` `'MigrationError'`), messages `Migration failed: step N→N+1` and
  `Migration did not finish: step N→N+1`.
- Console: `console.error('Migration failed: step N→N+1', cause)` once per failed launch (A-5).
- No configuration; `OPEN_TIMEOUT_MS` unchanged.

## 6. Behaviour specification

### SPEC-01: A failing step 2→3 shows the migration error naming the step, not Home
- Verifies: AC#1, DoD#7
- Behaviour: Given version-1 fixture data (`seedV1`) and a test build `throwingAt2(new Error('step 2→3 failed'))`
  (v3; step 1→2 rewrites every hand, step 2→3 throws), When `AppRoot` mounts in happy-dom with `launchReady` bound
  to that store, Then once launch settles the container holds exactly one `h1` with `MIGRATION_HEADING`, the text
  `Could not update your data from version 2 to 3.` and `MIGRATION_KEPT`, no `h1` "TLH Trainer" (the
  App stub is never rendered), no splash (`.splash-screen` absent) and the `h1` is `document.activeElement`. Also
  `renderToString(<MigrationErrorScreen from={2} to={3} />)` equals exactly
  `<main class="screen error-screen"><h1>Your data could not be updated</h1><p class="error-message">Could not update your data from version 2 to 3.</p><p class="error-message">Nothing was changed: your hands, sessions and settings are kept as they were. A later version of TLH Trainer will update them.</p></main>`
  (D-3, D-4, D-5).
- Verification: acceptance `tests/ui/migration-error.acceptance.test.tsx::a failing step shows the migration error naming the step instead of Home`

### SPEC-02: After the failed launch every store is byte-identical and still at version 1
- Verifies: AC#2
- Behaviour: Given `seedV1` data plus a settings record (`{ ...DEFAULT_SETTINGS }` under `'settings'`) and a meta
  record (`{ granted: true }` under `'persistentStorage'`), and a snapshot `before = rawStores(factory, 'fixture')`,
  When `launchReady(() => Promise.resolve(), () => store.ready())` is run with the `throwingAt2` store and rejects,
  Then `rawStores` afterwards has `version` 1, the same store names
  `['hands','meta','reports','sessions','settings']`, and `v8.serialize(after)` equals `v8.serialize(before)` byte
  for byte (every key and value of every store), with no hand carrying `fixtureV2`. `store.count()` and
  `store.readSettings()` also reject with the same `MigrationError`.
- Verification: acceptance `tests/storage/migration-failure.acceptance.test.ts::a failed migration leaves every store byte-identical at version 1`

### SPEC-03: The same data migrates normally with a working build
- Verifies: AC#3
- Behaviour: Given the data left by SPEC-02's failed launch, When a new store with the working `testSchema(log)`
  is launched with `launchReady(() => Promise.resolve(), () => store.ready())`, Then it resolves (undefined), the
  log is exactly `['1→2','2→3']`, `schemaVersions()` gives 3 for every key, raw `version` is 3, and the hands,
  sessions and reports deep-equal the v1 fixture.
- Verification: acceptance `tests/storage/migration-failure.acceptance.test.ts::a working build migrates the same data after a failed launch`

### SPEC-04: After a failed launch, a working build opens Home
- Verifies: AC#3
- Behaviour: Given SPEC-01's failed launch on a fake-indexeddb factory, When a new `AppRoot` mounts with
  `launchReady` bound to a `testSchema` store on the same factory, Then the App stub's `h1` "TLH Trainer" is shown
  and no migration heading is present.
- Verification: acceptance `tests/ui/migration-error.acceptance.test.tsx::a working build opens Home over the same data`

### SPEC-05: The failing step and its error are logged and carried by the rejection
- Verifies: AC#5
- Behaviour: Given v1 data and each failing test build, When `store.ready()` and then `launchReady(() =>
  Promise.resolve(), () => store.ready())` are awaited (with `console.error` spied), Then: (a) `throwingAt2(E)`:
  `ready()` rejects with an instance of `MigrationError` with `name` `'MigrationError'`, `from` 2, `to` 3, message
  `Migration failed: step 2→3` and `cause` identical to `E`; (b) a step 1→2 whose `rewriteRecords` change throws
  `E2`: `from` 1, `to` 2, `cause` identical to `E2`; (c) a step 2→3 whose `add` of an existing record fails:
  `from` 2, `cause.name` `'ConstraintError'`. In each case the rejection is not a bare `AbortError`, `launchReady`
  rejects with that same `MigrationError`, and `console.error` was called exactly once, with
  `(error.message, error.cause)` (e.g. `('Migration failed: step 2→3', E)`). When the strategy also rejects,
  `launchReady` still rejects with the `MigrationError`.
- Verification: acceptance `tests/storage/migration-failure.acceptance.test.ts::the failing step and its error are logged and not swallowed`

### SPEC-06: The migration error screen offers no control that starts a session or writes data
- Verifies: AC#4
- Behaviour: Given SPEC-01's rendered migration screen, When it is checked, Then the container has 0 elements
  matching `button, a, input, select, textarea, form, dialog, [role="button"], [role="link"], [role="dialog"],
  [role="alertdialog"], [tabindex]:not([tabindex="-1"])` (D-5), and after a further 50 ms the raw stores
  still serialize byte-identically to the pre-launch snapshot (nothing wrote).
- Verification: acceptance `tests/ui/migration-error.acceptance.test.tsx::the migration error screen has no control that starts a session or writes`

### SPEC-07: Runner and open error plumbing
- Verifies: AC#5
- Behaviour: `failMigration(tx, e1)` then `failMigration(tx, e2)` aborts once and `migrationFailure(tx)` is `e1`;
  `migrationFailure` of an untouched transaction is `undefined`. `new MigrationError(4, c)` has `from` 4, `to` 5,
  `cause` c, message `Migration failed: step 4→5`, and is an `Error`. The four 13.6 failure cases
  (`migrations.test.ts:48-63`) now reject with `MigrationError` (`throws` and `put violating the key path` from 2,
  `failed request` from 2, `change that throws` from 2 with the fixture's
  `Error('Hand record not migrated to v2')`). The "did not finish" case rejects with a `MigrationError` with `from`
  1 and message `Migration did not finish: step 1→2`. A generic open error with no upgrade (a `VersionError` from a
  newer database) is not wrapped.
- Verification: unit `tests/storage/migrations.test.ts::migration failures carry their step and cause`

### SPEC-08: In the built app a failing 5→6 upgrade shows the error, keeps the data, and a working build migrates it
- Verifies: AC#1, AC#2, AC#3, AC#4, DoD#7, DoD#8
- Behaviour: Given (Chromium and WebKit, 1280×720) a v5 `tlh-trainer` seeded before load with a settings record and
  three hands of one session where hand 2 has `decisions` deleted (copied `seedV5` pattern), a versionless dump
  `before` of every store's keys and values, and a page whose init script makes `IDBCursor.prototype.update` throw
  `Error('Injected migration failure')`, When `/` is loaded, Then the migration heading is visible, the text names
  `Could not update your data from version 5 to 6.` (D-3), there is no `h1` "TLH Trainer", no "Main menu" navigation and no splash
  progress bar, `getByRole('button')`, `getByRole('link')` and `getByRole('textbox')` have count 0, pressing Tab 3
  times leaves focus on the heading or the body, axe reports no serious or critical violations, and every request
  is to the app's own origin or `blob:`. A versionless dump after 1 s equals `before` and its version is 5. Then a
  second page in the same context without the init script loads `/`: Home's `h1` "TLH Trainer" is visible, the
  database is version 6, hand 2 has `decisions: []` and `unreviewable: true`, and hands 1 and 3 are unchanged. Raw
  reads open without a version (never via `readStore`, which opens at 6 and would upgrade).
- Verification: acceptance `e2e/migration-failure.spec.ts::a failed upgrade shows the step and keeps the data until a working build migrates it`

### SPEC-09: The migration error screen fits 1280×720 with the wide-font stand-in
- Verifies: DoD#7
- Behaviour: Given SPEC-08's migration error screen at 1280×720, When checked with default fonts and then with the
  stand-in CSS `* { font-family: Verdana, "DejaVu Sans", sans-serif !important; }`, Then for each, the `main` box
  lies within x 0..1280 and `document.documentElement.scrollWidth` ≤ 1280 (no horizontal scroll, REQ-060.1), and
  the heading and message are visible.
- Verification: acceptance `e2e/migration-failure.spec.ts::the migration error fits 1280x720 with wide fonts`

### SPEC-10: Repository checks pass
- Verifies: DoD#1, DoD#2, DoD#3, DoD#4, DoD#5
- Behaviour: `npm run lint`, `npm run typecheck` and `npm test` (coverage thresholds, golden-spot suite,
  import-boundary test) exit 0. No engine, bots, advice or statistics file changes.
- Verification: command `npm run lint && npm run typecheck && npm test`

### SPEC-11: Playtest unchanged
- Verifies: DoD#6
- Behaviour: No engine, bot or advice code changes; a 10,000-hand playtest reports 0 invariant violations.
- Verification: command `npm run -s playtest -- --hands 10000 --seed 42`

### SPEC-12: Not-applicable DoD items, documentation and CI
- Verifies: DoD#9, DoD#10, DoD#11, DoD#12
- Behaviour: DoD#9 N/A (no strategy content). DoD#12 N/A (no service worker exists yet; TASK-13.4 is To Do).
  `docs/storage/migrations.md` has a "When a migration fails" section (MigrationError, rollback, log line, the
  screen, retry by a later build) and no longer says Home opens on a migration failure. The story doc is published
  to Backlog. CI is green on `doit/TASK-13.7`.
- Verification: manual `gh run list --branch doit/TASK-13.7 --limit 1` shows success; `docs/storage/migrations.md` has the failure section

## 7. Edge cases
- Failure in the first step of a fresh install (oldVersion 0): same path; screen says "from version 0 to 1". Rolled
  back to no database. Covered by the general rule; not separately tested (fresh installs run steps that only
  create stores).
- Throw in a step, in a `rewriteRecords` change, or a failed request: SPEC-05, SPEC-07.
- A step that never calls `done()`: `MigrationError` with the "did not finish" message (A-4), SPEC-07.
- Failure in the commit after every step finished (e.g. quota): reported as the last step (A-1). Not reproducible
  in fake-indexeddb; the rule is covered by code review.
- Strategy load and migration both fail: migration screen wins (A-5), SPEC-05.
- Throws after a step's `done()` (double failure): first error wins, abort once (A-3), SPEC-07.
- Concurrency: `requestPersistenceOnce` (`main.tsx:24`) reads first, gets the rejection and writes nothing
  (`persistent-storage.ts:38-43`); SPEC-02/SPEC-08 prove the bytes are unchanged.
- StrictMode / repeated `#load`: `sharedHandStore()` caches the rejected open, so each attempt gets the same
  `MigrationError`; only the latest token sets state (`AppRoot.tsx:69-77`).
- Blocked upgrade, timeout, downgrade: unchanged (Not doing).
- Interruption (tab closed mid-migration): IndexedDB aborts the uncommitted transaction; next launch retries. Same
  rollback as SPEC-02.

## 8. Security considerations
- Trust boundary: stored IndexedDB values (untrusted) only reach migration steps, as in 13.6. The screen shows only
  two integers derived from the schema (`from`, `from + 1`), never stored content (D-4).
- The console log includes the step's error object; step errors carry no record content in this codebase
  (`legacyHandRecord` never throws with values; fixture errors are constant strings). No network, no secrets, no
  new dependency, no randomness.

## 9. Non-functional
- No change to launch time when no migration fails (one `instanceof` check).
- The 1,000-hand fixture runs are correctness checks with no timing assertion, in the normal `npm test` (same
  fixture size as 13.6). No speed or scale test is added; any would go only in the opt-in slow group
  (`TLH_SLOW_TESTS=1`).
- Layout: 1280×720 with default and wide-font stand-in (SPEC-09).

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run build && npx playwright test e2e/migration-failure.spec.ts`
- New tests (path → SPEC ids):
  - `tests/ui/migration-error.acceptance.test.tsx` → SPEC-01, SPEC-04, SPEC-06
  - `tests/storage/migration-failure.acceptance.test.ts` → SPEC-02, SPEC-03, SPEC-05
  - `tests/storage/migrations.test.ts` (added cases) → SPEC-07
  - `e2e/migration-failure.spec.ts` → SPEC-08, SPEC-09
- End-to-end scenario for the Judge, run as a user would:
  1. `npm run build && npx playwright test e2e/migration-failure.spec.ts --headed --project=chromium` and watch:
     a v5 database with a legacy hand is seeded, the app loads with the injected `cursor.update` failure, and the
     migration error naming "version 5 to 6" shows with no Home and nothing to press.
  2. In the same run, the second page (no injection) opens Home and the database reaches version 6.
  3. Optionally, `npm run preview`, seed a v5 database from the console on the app origin (SPEC-08's `seedV5`),
     set a DevTools breakpoint-free failure by running `IDBCursor.prototype.update = () => { throw new Error('x') }`
     from a DevTools Local Override of the entry script, reload, and check the console line
     `Migration failed: step 5→6` and the database still at version 5 in the Application panel.

## 11. Open questions
None. All three were answered on 2026-11-30 (`doit/TASK-13.7/qa.md`), recommended options auto-accepted and
listed for the user's review:
- Q-1 (screen text): option A → D-3.
- Q-2 (underlying error on screen): option A, console only → D-4.
- Q-3 (controls): option A, none → D-5.

## 12. Clarifications log
See `doit/TASK-13.7/qa.md`.
