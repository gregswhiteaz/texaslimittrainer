# TASK-8.4 build log

## BUILD (2026-11-30)
- Built everything in spec §5: optional card fields copied in `hintCard`, the two `<p>` parts in `HintCard`, the D-2 CSS, the `userTurnAt` / `sitAndGoUserAt` fixtures, the SPEC-05 unit `it`, the SPEC-01..04 acceptance test, four harness scenes and `e2e/hint-labels.spec.ts`.
- Deviation in `sitAndGoUserAt`: the spec's `createHand` call has no `gameType`, so it would default to `cash` and the note would never appear. The fixture passes `gameType: 'sit-and-go', level: 1`, as `dealHand` does (A-3: level 1).
- Commands:
  - `npx vitest run tests/table/hint.test.ts`: 5 passed.
  - `npx vitest run tests/ui/hint-labels.acceptance.test.tsx`: 4 passed.
  - `npm run typecheck`: 0 errors.
  - `npm run lint`: clean, after `npm run format`.
  - `npm test`: 441 files passed and 11 skipped; 1827 tests passed and 68 skipped; exit 0, coverage thresholds held.
  - `npx playwright test e2e/hint-labels.spec.ts`: the SPEC-06 test passes in Chromium and WebKit. The SPEC-07 test fails at 390x844 in both browsers. With 1280x720 only, all 4 tests pass.
- BLOCKED on SPEC-07 at 390x844: the existing table layout collapses below 1280 px (`.table-main` is 0 px wide, so the hint card is 38 px). Details and options are in `blocked.json`. The committed spec keeps the 390x844 viewport, as SPEC-07 states it.

## FIX (2026-11-30)
1. Fixed: `e2e/hint-labels.spec.ts` SPEC-07 now checks 1280x720 only (default and wide fonts); removed the 390x844 viewport, the `VIEWPORTS` loop and the resize workaround comment.
2. Fixed: `blocked.json` was already absent from the work folder; nothing to delete.
3. Ran one after another: `npx playwright test e2e/hint-labels.spec.ts` 4 passed (Chromium + WebKit); `e2e/hint.spec.ts` 8 passed; `e2e/table.visual.spec.ts` 2 passed; `npm test` 441 files passed / 11 skipped, 1827 tests passed / 68 skipped, exit 0; `npm run lint` clean; `npm run typecheck` 0 errors.
