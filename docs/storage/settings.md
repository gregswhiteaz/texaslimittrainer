# Settings record (REQ-050)

The trainer's settings are one record in IndexedDB. TASK-12.1 creates the store and its default record.
TASK-12.2 adds the writer and the app's reader (App state) with the first control, `showOpponentStyles`; the
other Settings controls come with later stories (TASK-12.4-12.9, TASK-2.11).

- `src/table/settings.ts` (headless): the `Settings` type, `DEFAULT_SETTINGS`, the `parseSettings(…)` validator
  and the `SettingsReader` / `SettingsWriter` interfaces.
- `src/storage/hand-store.ts` (browser): `SETTINGS_STORE`, `SETTINGS_KEY`, the version 4 migration step (registered in `migrations.ts`) and
  `readSettings()` / `writeSettings(…)` on `openHandStore` / `sharedHandStore`.

## Database

| Item         | Value                                                                    |
| ------------ | ------------------------------------------------------------------------ |
| Database     | `tlh-trainer`, version `6` (version 4 adds `settings`, version 5 `meta`) |
| Object store | `settings` (next to `hands`, `sessions` and `reports`)                   |
| Key          | out-of-line keys (no `keyPath`); the one record has the key `'settings'` |
| Indexes      | none                                                                     |

The migration step 3 → 4 (run in order by `onupgradeneeded`, see [migrations.md](migrations.md)) creates the store and puts a copy of `DEFAULT_SETTINGS`
under `'settings'`. It runs on a first launch and when an existing version 1-3 database is upgraded; the
`hands`, `sessions` and `reports` stores and their records are untouched. The later step 4 → 5
adds the `meta` store for the persistent-storage record (TASK-13.2, see `persistent-storage.md`); the
`settings` store gains no other record.

## Fields

| Field                | Type                                         | Default   | Requirement |
| -------------------- | -------------------------------------------- | --------- | ----------- |
| `defaultSpeed`       | `'rapid'` \| `'realistic'`                   | `'rapid'` | REQ-050.1   |
| `autoOpenReview`     | boolean                                      | `true`    | REQ-050.2   |
| `showOpponentStyles` | boolean                                      | `true`    | REQ-050.3   |
| `fourColourDeck`     | boolean                                      | `false`   | REQ-050.4   |
| `botBanter`          | boolean                                      | `true`    | E12-S07     |
| `cardBack`           | `'logo'` \| `'blue'` \| `'green'` \| `'red'` | `'blue'`  | REQ-101.5   |

`DEFAULT_SETTINGS` is frozen. `cardBack` (TASK-14.3) is the face-down card back; `'green'` and `'red'` (TASK-14.5)
draw the Blue lattice in their own colours. `CARD_BACKS` lists the four values.

## Reading

`readSettings()` reads the key `'settings'` in a read-only transaction:

- No record: resolves `DEFAULT_SETTINGS`.
- A record: resolves `parseSettings(record)`. The record must be a non-null, non-array object with every
  field of the right type, except that a missing `cardBack` (absent or `undefined`, as in a record saved before
  TASK-14.3) reads as `'blue'` and every other value is kept (REQ-101.6). Any other `cardBack` value (`null`,
  `'Blue'`, `'GREEN'`, `'purple'` …) is invalid. Reading never writes: such a record stays as stored until the next
  `writeSettings`, which stores all six fields. There is no DB version bump for `cardBack`. Extra fields are
  ignored and left out of the result. Otherwise it rejects with `RangeError('Invalid settings: <field>')`, naming
  the first bad or missing field in the table's order (`settings` when the record is not an object). There is no
  silent fallback; callers decide.
- If the database cannot be opened (for example `VersionError`), it rejects with that error, like every other
  store call.

## Writing

`writeSettings(settings)` replaces the whole record:

- It first validates and copies `settings` with `parseSettings`, so an invalid value rejects with
  `RangeError('Invalid settings: <field>')` before any transaction and the stored record is unchanged. Extra
  fields are not stored.
- It puts the copy under `'settings'` in a `readwrite` transaction with `durability: 'strict'` and resolves when
  the transaction completes. A database or transaction error rejects with that error.
- Writes started back to back need no queue: each one waits for the same opened database, so their transactions
  are created in call order and the last one wins.

## The App reader

`src/ui/App.tsx` holds the settings as state (`Settings | undefined`):

- At launch a mount effect calls `readSettings()` once. Until it settles the state is `undefined`: the Settings
  controls are disabled and the Table uses `DEFAULT_SETTINGS`. If the read rejects (database error or an
  invalid record), App logs `Settings could not be read` and uses `DEFAULT_SETTINGS`; the next change then
  overwrites the bad record with a valid one.
- A Settings control calls `changeSettings(next)` with the whole new record. App updates the state first (the
  change shows on the next render of any mounted screen) and then calls `writeSettings(next)` through
  `createSettingsSaver` (`src/ui/settings/settings-save.ts`, TASK-12.11). Every failed save is logged
  (`Settings could not be saved`). Only the latest change's outcome drives the screen: if it fails, the state
  goes back to the last saved value (the launch read, `DEFAULT_SETTINGS` if that failed, or the last write that
  succeeded) and Settings shows `Your change could not be saved, so the setting is unchanged.`; the stored
  record is unchanged. A failure of an older write while a newer one is pending is only logged. The message
  clears on the next change and when Settings is opened again; a save that fails after leaving Settings reverts
  the value without a message.
- Consumers get values from this state: `SettingsScreen` receives `settings` and `onSettingsChange`, the
  Table receives `showOpponentStyles` (REQ-050.3: bot seats show no style label when it is `false`), and Game
  Config reads `defaultSpeed` each time it opens (TASK-2.11): App passes `gameConfigDefaults(settings)`, so the
  Speed choice starts there and Game Config mounts only after the launch read settles. The Default speed
  radios in the Settings Play section (Rapid, Realistic; TASK-12.5) write `defaultSpeed`. The Card back radios in the
  Settings Display section (Logo, Blue, Green, Red; TASK-14.2) write `cardBack`. A running or paused
  session keeps the speed in its own config.
- App wraps every screen in `DeckColoursContext.Provider value={deckColoursOf(settings)}` and
  `CardBackContext.Provider value={cardBackOf(settings)}` (`src/ui/cards/PlayingCard.tsx`). Every `CardBack`
  without a `back` prop draws the stored card back; while the launch read is pending, and after Reset data, it
  is `'blue'` (`DEFAULT_SETTINGS`). The card gallery passes `back="logo"` explicitly.

## Reset all data (TASK-12.4)

`deleteAllData()` on the store clears every object store (`Array.from(db.objectStoreNames)`: today `hands`,
`sessions`, `reports`, `settings` and `meta`) with `clear()` in **one** readwrite transaction with strict
durability. A failure or a crash aborts that transaction, so nothing is deleted; the call then rejects with the
failed request's error, else the transaction's (an `AbortError` when neither is set). The database is not
deleted or recreated and its version stays 6. The settings store is left empty, so `readSettings()` returns
`DEFAULT_SETTINGS`; `readLastConfig()`, `readActionLogCollapsed()` and `readPersistentStorage()` return `null`.

App's `resetAllData()` first awaits `tableWritesSettled()`: IndexedDB runs overlapping readwrite transactions in
creation order, so a hand or settings write already started commits first and is then cleared. With `meta`
empty, the next launch asks for persistent storage again (`requestPersistenceOnce`); the same page load does
not ask, and Settings shows the storage warning until then. Other open tabs are not told; a tab still playing
may write its session again.

## Tests

- `tests/table/settings.test.ts`: `parseSettings` and the defaults, including a missing or invalid `cardBack`.
- `tests/storage/settings-card-back.test.ts`: a fresh install stores `cardBack: 'blue'`, an old record without it
  loads as Blue and is left unchanged on disk, and Reset data turns Logo back into Blue.
- `tests/ui/card-back-setting.acceptance.test.tsx`: every face-down card follows `CardBackContext`, the Logo
  choice draws the v1.0.0 logo back unchanged, and App provides the context.
- `e2e/card-back-setting.spec.ts`: an old record loads with every value kept and Blue face-down cards (Chromium
  and WebKit, axe, same-origin).
- `tests/storage/settings-store.test.ts` (Vitest with `fake-indexeddb`): a new database stores the defaults, a
  missing or invalid record, and an upgrade from a version 3 database with data.
- `tests/storage/settings-write.test.ts`: `writeSettings` replaces, validates, strips extra fields and keeps the
  last of two back-to-back writes.
- `e2e/opponent-styles.spec.ts`: the toggle's save, its reload, and the defaults shown for an invalid record.
- `tests/storage/settings-default-speed.test.ts`: `defaultSpeed` is written, read at the next launch, and an
  unknown speed is rejected.
- `tests/ui/default-speed.acceptance.test.tsx`, `tests/ui/settings-events.acceptance.test.tsx` (happy-dom, real
  click events): the Default speed radios, `withDefaultSpeed`, and both Settings controls calling the handler
  with the merged record and never while the settings load.
- `e2e/default-speed.spec.ts`: Default speed on a fresh install, after a relaunch, in the next Game Config, and
  not applied to a paused session; keyboard and 1280x720 layout with wide fonts.
- `e2e/support/hand-records.ts` opens the database at version 6 and mirrors the version 4 and 5 steps.
- `tests/storage/reset-data.test.ts`: `deleteAllData` empties every store in one strict transaction and a failure
  part-way through deletes nothing.
- `tests/ui/reset-data.acceptance.test.tsx`: the `Reset all data…` button's place in Your data and the dialog
  markup (open, deleting, failed).
- `e2e/reset-data.spec.ts`: the confirmation (focus, axe, same-origin), Cancel/Enter/Escape change nothing,
  Delete everything from Settings and from the overlay over the Table, a held hand write, a failed delete, the
  next launch's persistence request, and 100,000 hands (Chromium, every push).
