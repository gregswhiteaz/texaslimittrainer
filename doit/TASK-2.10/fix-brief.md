# Fix brief — TASK-2.10 (review round 1)

Fix exactly these items. Nothing else: no MINOR/NIT changes, no refactors, no new features.
Acceptance tests and the spec are locked. If an item is wrong or impossible, write blocked.json and stop.

## 1. [MAJOR] src/table/last-config.ts:sparse-styles-bypass-validation (security review)
- Where: src/table/last-config.ts:82
- Problem: parseLastConfig validates `styles` with Array.prototype.every, which skips holes in a sparse array. A stored record whose styles is a sparse array of the right length (e.g. new Array(5) for 6 players) passes validation, and the spread `[...styles]` turns the holes into undefined entries. Spec section 8 says the record is fully validated, but here it is not.
- Evidence: Untrusted input: the meta/'lastConfig' record in IndexedDB, which the user, devtools or another build can write. Structured clone keeps sparse arrays (checked: structuredClone(new Array(5)).every(() => false) === true). Path: App launch readLastConfig() -> parseLastConfig accepts {gameType:'cash',players:6,preset:'Mixed',styles:new Array(5)} -> configPrefill sets edits[seat] = undefined for every bot (undefined !== bot.style) -> GameConfigScreen render -> configWithSeatStyles -> configWithSeatStyle throws RangeError('Unknown bot style: undefined') -> AppRoot error screen. Every New game hits the same error until Reset all data, so New game cannot be used. It fails closed: no bad style reaches the Table. The impact is a lasting denial of the Game Config screen, not code execution.
- Expected fix: Check every index instead of relying on every(), e.g. `Array.from(styles).every(...)` or `styles.every(...) && Object.keys(styles).length === styles.length`, or a plain for-loop over 0..length-1. Add a unit case to tests/table/last-config.test.ts with a sparse styles array that expects RangeError('Invalid last configuration: styles'). With that change the App's read-failure path logs the error and falls back to first-use defaults.

