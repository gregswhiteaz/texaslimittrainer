# Build log: TASK-3.17

## BUILD
- Implemented D-1/D-2/A-3/A-5 in `src/ui/table/Table.tsx` (stats button per bot seat, Escape/blur close, `onMouseDown` preventDefault on the bot `<li>`) and the overlay CSS in `src/ui/styles.css`. The overlay uses `inset: -1px` so the button's box equals the seat's border box (with `inset: 0` it was 2 px smaller, failing SPEC-05's 1 px equality).
- Locked edits made exactly as spec §5 (unlocked by the orchestrator): `tests/ui/table.acceptance.test.tsx` (1 → 6, stats buttons stripped, exactly 5), `tests/ui/table-home.acceptance.test.tsx` (1 → 6), `e2e/table.spec.ts` (`BUTTON_NAME` + `[A-Z][a-z]+'s stats`). Unit edit to `tests/table/opponent-stats.test.ts`. No other assertion changed.
- New: `e2e/table-controls.spec.ts` (SPEC-01..06), `tests/ui/seat-stats-target.test.tsx` (SPEC-07).
- SPEC-04 note: `rebuys` is persisted with the session save after a hand, so the test plays hand 14 to its result (as `e2e/rebuy.spec.ts` does) before reading `rebuys === 1`.
- 44 px checks: stats targets rely on the seat box CSS minimums (132 x 58), not text metrics.
- What would make each new interaction test fail:
  - SPEC-01: removing the stats button (or giving it `tabindex="-1"`) drops "<Name>'s stats" from the focused set; a positive tabindex fails the tabindex check.
  - SPEC-02 / SPEC-03: a key handler that swallows Enter/Space on action buttons, or a non-button action control.
  - SPEC-04: a Rebuy not focusable/activatable by keyboard, or tab order changed in the dialog.
  - SPEC-05: shrinking a target below 44 px; `inset: 0` on the overlay — **spot-checked: fails** ("width Expected <= 1 Received 2").
  - SPEC-06: removing `onBlur` — **spot-checked: fails** at the Tab step (panel count 1, expected 0). Removing the Escape handler would fail the Escape step (not spot-checked).
  Both mutations were reverted.
- Commands: `npx playwright test e2e/table-controls.spec.ts` → 12 passed (Chromium + WebKit); `npm run format`; `npm run lint` → clean; `npm run typecheck` → clean; `npm test` → 393 files passed, 11 skipped (coverage thresholds hold); `npm run e2e` → 511 passed, 21 skipped.
