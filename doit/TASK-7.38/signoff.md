# TASK-7.38 sign-off package

## 1. Base commit
`6089250e` (diff of `src/advice/charts/heads-up.json` and `full-ring.json`, cell by cell and text by text; `six-max.json` byte-identical).

## 2. Applied list (cell diff against 6089250e)
| ID | Spot | Hand | Before -> After | Reason |
|---|---|---|---|---|
| C-1 | heads-up BTN unopened | 94o | F -> C | 94o beats 74o/64o/54o card for card |
| C-1 | heads-up BTN unopened | 84o | F -> C | 84o beats 74o/64o/54o card for card |
| C-1 | heads-up BTN unopened | 63o | F*/C -> F | among the worst offsuit hands left |
| C-1 | heads-up BTN unopened | 53o | C -> F | among the worst offsuit hands left |
| C-1 | heads-up BTN unopened | 43o | C -> F | among the worst offsuit hands left |
| C-2 | heads-up BTN raise | 76o | C -> F | offsuit connector called while higher cards folded |
| C-2 | heads-up BTN raise | 65o | C -> F | same |
| C-2 | heads-up BTN raise | 54o | C -> F | same |
| C-3 | heads-up BTN re-raise | 87o | C -> F | 97o and T7o* fold; text says pair, ace or two high cards |
| C-4 | heads-up BB blind-defence | 94o | F -> C | same shape as C-1 |
| C-4 | heads-up BB blind-defence | 84o | F -> C | same shape as C-1 |
| C-4 | heads-up BB blind-defence | 74o | C*/F -> C | was half a step below 64o |
| C-4 | heads-up BB blind-defence | 53o | C -> F | same shape as C-1 |
| C-4 | heads-up BB blind-defence | 43o | C -> F | same shape as C-1 |
| C-5 | full-ring BTN limpers | QTo | F*/C -> F | KTo and QJo (both better) fold; matches CO limpers |
| C-6 | full-ring SB limpers | AQo | C -> R | every other FR limpers spot and 6-max SB limpers raise AQo |
| C-7 | full-ring UTG+1 raise | AQo | F*/C -> C*/F | UTG+1 must not be narrower than UTG (C*/F) |
| C-8 | full-ring BB blind-defence | 98o | C -> F | removes the 13 inversions (Q-2 A) |
| C-8 | full-ring BB blind-defence | 87o | F*/C -> F | same |

Texts:
- full-ring UTG+1 raise: "...call with tens and nines, and fold the rest." -> "Facing an under-the-gun raise, the tightest range at the table, we need a very strong hand to continue. We re-raise queens or better and ace-king, treat jacks as a close re-raise, call with tens, nines and ace-queen suited, call ace-queen offsuit as a close decision, and fold the rest."
- full-ring SB limpers: "...We raise only premium hands that play well out of position and complete with pairs and suited hands." -> "The small blind completes for half a bet, so many hands are worth seeing a flop, but we act first after it. We raise only premium hands and ace-queen, which play well out of position, and complete with pairs, suited hands and the better offsuit broadway cards."

No other cell or text changed.

## 3. Widths (`npm run chart:print`, before -> after)
| Spot | Raise % | Continue % |
|---|---|---|
| heads-up BTN unopened | 76.5 -> 76.5 | 88.2 -> 88.2 |
| heads-up BTN raise | 6.2 -> 6.2 | 66.5 -> 63.8 |
| heads-up BTN re-raise | 5.7 -> 5.7 | 57.5 -> 56.6 |
| heads-up BB blind-defence | 19.8 -> 19.8 | 88.2 -> 88.2 |
| full-ring BTN limpers | 11.5 -> 11.5 | 19.2 -> 19.2 |
| full-ring SB limpers | 3.8 -> 4.7 | 16.7 -> 16.7 |
| full-ring UTG+1 raise | 3.0 -> 3.0 | 4.2 -> 5.1 |
| full-ring BB blind-defence | 4.2 -> 4.2 | 36.3 -> 35.4 |

## 4. Confirmation
All 19 cells and 2 texts match the approved list (qa.md Q-1 A, Q-2 A).

## 5. Re-pins
none. No locked test, golden spot or seeded example needed a change.

## 6. Test summary
- `npm test`: Test Files 360 passed | 11 skipped (371); Tests 1599 passed | 60 skipped (1659); exit 0
- `npm run test:slow`: Test Files 27 passed (27); Tests 114 passed (114); Duration  1052.23s (tests 100%); exit 0
