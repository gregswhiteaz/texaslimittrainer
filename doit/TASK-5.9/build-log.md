## BUILD

- Added the `finish` tile to `homeSnapshot` (src/table/home-snapshot.ts) per spec §5; no UI/CSS change.
- Wrote tests/table/home-snapshot-finish.test.ts (SPEC-04, SPEC-05), tests/ui/home-snapshot-finish.acceptance.test.tsx (SPEC-01, SPEC-03), e2e/home-snapshot-finish.spec.ts (SPEC-02, SPEC-06).
- Commands (run one at a time):
  - `npm run format`, `npm run lint` — clean; `npm run typecheck` — exit 0 (fixed a `LeakCategoryId` literal typing in the e2e fixture with `as const`).
  - `npm test` — 423 files passed, 11 skipped; 1762 tests passed, 66 skipped; coverage thresholds held.
  - `npx vitest run tests/golden` — 7 files, 300 tests passed.
  - `npx playwright test` — 603 passed, 21 skipped (Chromium and WebKit), including locked TASK-2.16, TASK-10.12, TASK-5.7, TASK-5.8 specs.
- No locked test edited; no blocked.json.
