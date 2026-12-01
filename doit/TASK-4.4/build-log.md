## BUILD (TASK-4.4)

- Added theme tokens, `chipStack`, `SeatView.chips`, `TableArt` (chips + SVG dealer button), felt texture and chip CSS; wired into `SeatMarkers`.
- New tests per spec §10; `preflop-raise` scene; pixel helpers; table visual spec with the cards platform guard.
- Judgment call (SPEC-03): the top-centre seat box overlaps the rail at the spec's 4 x 4 sample point (R off by 10 = seat background #1a1d22), so the rail test hides `.table-seats` (as A-4 does for the felt) before the clip. The sample point is unchanged.
- Judgment call (SPEC-07): chai truncates long arrays in assertion messages, so the image-asset test sets `chai.config.truncateThreshold = 0` (file-local) so the failure message names every stray file.
- `tests/ci/visual-workflow.test.ts` checks only the two macOS table baselines for now; the orchestrator should add the `-linux` table baselines to that check when committing them (they don't exist yet, so checking them now would fail `npm test`).
- Baselines: `npx playwright test e2e/table.visual.spec.ts --update-snapshots=missing` wrote the two `-darwin` PNGs (2 passed). Linux baselines are left to the Visual workflow.
- `npm run lint`: pass. `npm run typecheck`: pass.
- `npm test`: 405 files passed / 11 skipped; 1699 tests passed / 62 skipped.
- `npm run e2e`: 557 passed, 21 skipped (1.8 m).
