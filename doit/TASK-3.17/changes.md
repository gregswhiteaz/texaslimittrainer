# Changes: TASK-3.17

- `src/ui/table/Table.tsx` — D-1/D-2: each bot seat starts with a native `<button class="seat-stats-target" aria-expanded>` named "<Name>'s stats" (visually hidden text); Escape on it closes that seat's panel (`preventDefault`), blur closes it; `SeatStatsHandlers.onMouseDown` prevents focus moves on pointer presses (A-3); `closeStats` uses the functional `setOpen` form.
- `src/ui/styles.css` — `.seat-stats-target` overlay covering the seat's border box (`inset: -1px`, `z-index: 1`, transparent, `border-radius: inherit`), its `:focus-visible` outline, and `.seat-stats` `z-index: 2`.
- `e2e/table-controls.spec.ts` — new acceptance spec (SPEC-01..06).
- `tests/ui/seat-stats-target.test.tsx` — new unit test (SPEC-07).
- `tests/table/opponent-stats.test.ts` — unit edit (D-3): seats hold exactly 5 `seat-stats-target` buttons, all `aria-expanded="false"`, no tabindex.
- `tests/ui/table.acceptance.test.tsx` — locked edit (D-3, Q-3): button count 1 → 6; the stats buttons (exactly 5) are stripped before the "no other control" check.
- `tests/ui/table-home.acceptance.test.tsx` — locked edit (D-3, Q-3): plain table button count 1 → 6.
- `e2e/table.spec.ts` — locked edit (D-3, Q-3): `BUTTON_NAME` allows `[A-Z][a-z]+'s stats`.

No new dependencies.
