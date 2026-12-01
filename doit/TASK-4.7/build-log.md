## BUILD (2026-12-01)
- Added the seat badge palette (`theme.ts`), `AvatarBadge.tsx`, the bot seat name row in `Table.tsx`, and the badge CSS.
- Added the `avatar` copy entry and `{initials}` placeholder (`tests/ui/table-copy.ts`), harness scenes `players-2..10`, the shared `tests/support/contrast.ts`, Vitest acceptance and unit tests, and `e2e/avatar-badge.spec.ts`.
- SPEC-02 note: p = 17…34 gives "Jay 2" … "Zed 2" and then "Jay 3" (18 names). The spec's "… Zed 2" label is off by one, so the test covers all 18 positions and asserts the last two are "Zed 2" and "Jay 3".
- `npx vitest run tests/ui/avatar-badge*`: 6 passed. Related locked UI tests (english-copy, table-display, table, seat-stats-target, opponent-styles, sit-and-go-empty-seat): all pass, no edits.
- `npx playwright test e2e/table.visual.spec.ts --update-snapshots`: regenerated the 2 darwin PNGs. The 2 linux PNGs are left for the orchestrator (Visual workflow).
- Ran 14 e2e specs (avatar-badge, table.visual, table-display, branded-table, seat-chips, banter, table-controls, opponent-stats, sit-and-go-empty-seat, opponent-styles, lineup-choice, table, money-format, table-art): 110 passed (Chromium and WebKit).
- `npm run format`; `npm run lint`: clean; `npm run typecheck`: clean; `npm test`: 472 files passed (12 skipped), 1919 tests passed (69 skipped), coverage thresholds held.
