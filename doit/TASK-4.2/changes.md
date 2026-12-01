# TASK-4.2 changes

- `src/table/banter.ts` — new: banter event detection from public hand facts, the seeded banter generator and chooser, line-file validation, `BANTER_LINES`, durations, `newlySeated` and `tableBanter`.
- `src/table/banter/tag.json` — new: TAG lines (Q-1).
- `src/table/banter/calling-station.json` — new: Calling station lines (Q-1).
- `src/table/banter/maniac.json` — new: Maniac lines (Q-1).
- `src/table/banter/rock.json` — new: Rock lines (Q-1).
- `src/ui/table/useBanter.ts` — new: hook turning the table's bubbles into timed visible bubbles (sit-down detection, one timer per bubble, replaced-bot drop).
- `src/ui/table/Table.tsx` — optional `bubbles` prop on `TableView` with a `div.banter-layer` inside `.table-ring` (nothing rendered without bubbles); `Table` feeds it from `useBanter`.
- `src/ui/styles.css` — `.banter-layer` and `.banter-bubble` rules (A-8, A-9).
- `e2e/support/table-scenes.tsx` — scenes `banter-2` … `banter-10` with a bubble (longest line) at every bot seat.
- `e2e/support/table-harness-bundle.ts` — the nine scene names added to `TableScene`.
- `tests/ui/table-copy.ts` — additive `'banter-line'` entry listing the 48 approved lines (A-13).
- `tests/table/banter.test.ts` — new: unit tests (SPEC-09, SPEC-10, SPEC-14, line-file validation messages, `newlySeated`).
- `tests/table/banter.acceptance.test.ts` — new: SPEC-01, 02, 03, 04, 05, 08.
- `tests/ui/banter.acceptance.test.tsx` — new: SPEC-06, SPEC-11 and the UI half of SPEC-08 (happy-dom, fake timers, StrictMode).
- `e2e/banter.spec.ts` — new: SPEC-07 and SPEC-12 (Chromium and WebKit).

No new dependencies.
