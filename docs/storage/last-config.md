# Last-configuration record (REQ-012, TASK-2.10)

Game Config opens pre-filled with the choices of the most recently started session, so a similar session needs
fewer clicks. Speed is not remembered: Game Config starts at the Settings default speed (`defaultSpeed`,
TASK-2.11), never at this record or the last session's speed.

- `src/table/last-config.ts` (headless): the `LastConfig` type, `lastConfigOf(config, preset)`,
  `parseLastConfig(value)`, `configPrefill(config, last)`, `LAST_CONFIG_KEY` and the
  `LastConfigReader` / `LastConfigWriter` interfaces.
- `src/storage/hand-store.ts`: `readLastConfig()` / `writeLastConfig(…)` on `openHandStore` / `sharedHandStore`.
- `src/ui/config/GameConfigScreen.tsx`: the optional `last` prop seeds the initial state once on mount;
  `onStart(config, preset)` also hands over the chosen preset.
- `src/ui/App.tsx`: reads the record at launch, passes it to Game Config and saves it when a new Table opens.

## Record

| Item         | Value                                                                                |
| ------------ | ------------------------------------------------------------------------------------ |
| Database     | `tlh-trainer`, version `5` (no upgrade step; the `meta` store already exists)        |
| Object store | `meta`                                                                               |
| Key          | `'lastConfig'` (out-of-line)                                                         |
| Value        | `{ gameType, players, stake?, preset, styles }`, written with `durability: 'strict'` |

| Field      | Meaning                                                                                    |
| ---------- | ------------------------------------------------------------------------------------------ |
| `gameType` | `'cash'` or `'sit-and-go'`                                                                 |
| `players`  | 2 to 10, including the user                                                                |
| `stake`    | `{ smallBet, bigBet }`, cash only; a sit-and-go record has none                            |
| `preset`   | `'Mixed'`, `'Tough'` or `'Soft'` (the preset chosen on screen, even when rows were edited) |
| `styles`   | one bot style per Opponents row, `players - 1` entries, clockwise from the user            |

There is no version field yet; TASK-13.6 adds schema versions to every store.

Example (Cash, 9 players, $10/$20, Tough, Fay changed to Rock):

```json
{
  "gameType": "cash",
  "players": 9,
  "stake": { "smallBet": 10, "bigBet": 20 },
  "preset": "Tough",
  "styles": ["Maniac", "TAG", "TAG", "TAG", "TAG", "Rock", "TAG", "TAG"]
}
```

## When it is written

Only when a new Table opens: Start game with no paused session, Start game after the paused-session read fails,
and End session and start after the paused session ended. Nothing is written when Game Config opens, on Cancel
or ← Home, on a cancelled or failed end-session dialog, or on Resume session. A failed save logs
`Last configuration could not be saved` and does not delay the Table; the app keeps the new value in memory for
the rest of the page load.

## Validation and fallbacks

`parseLastConfig` validates the record when it is read (and before it is written); extra fields are dropped.

- A cash stake that is missing, malformed or not one of the six `CASH_STAKES` becomes $4/$8, and the rest of
  the record is kept. No unlisted stake reaches the screen or the Table.
- Any other bad field throws `RangeError('Invalid last configuration: <field>')`, checked in the order
  `lastConfig` (not an object), `gameType`, `players`, `preset`, `styles` (wrong length or an unknown style).
  The app logs `Last configuration could not be read` and Game Config shows the first-use defaults. The next
  start overwrites the record.
- No record, or a failed read: the first-use defaults Cash game, 6 players, $4/$8, Mixed, Rapid.

While the launch read is still pending, New game shows an empty busy screen and Game Config mounts once the read
settles.

## Reset all data

Reset all data (TASK-12.4) clears the `meta` store, and with it this record; Game Config then shows the first-use
defaults.

## Tests

- `tests/table/last-config.test.ts`: building, parsing and the pre-fill for every size, preset and game type.
- `tests/storage/last-config-store.test.ts` (`fake-indexeddb`): reading and writing the `meta` record.
- `tests/ui/game-config-prefill.acceptance.test.tsx`: the rendered pre-fill, the defaults and the stake fallback.
- `e2e/last-config.spec.ts` (Chromium and WebKit): start, reload, Resume, Cancel, ← Home, the end-session dialog,
  stored sit-and-go and unlisted stake fixtures, and an invalid record.
