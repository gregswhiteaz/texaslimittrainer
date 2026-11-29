# TASK-4.4 changes

- `src/ui/theme.ts` — new: `BRAND` (the five REQ-067.4 colours) and `CHIP_ART` (fill/edge per chip colour) (A-1, A-6).
- `src/table/chips.ts` — new: `ChipColour`, `CHIP_COLOURS`, `MAX_STACK`, `chipStack(amount, smallBet, bigBet)` (D-1).
- `src/table/table-view.ts` — `SeatView.chips` from `chipStack(streetAmount, stakes.smallBet, stakes.bigBet)`.
- `src/ui/table/TableArt.tsx` — new: `Chip`, `ChipStack` (aria-hidden CSS chips), `DealerButton` (inline SVG + "Dealer button" visually hidden text) (A-5, A-6).
- `src/ui/table/Table.tsx` — `SeatMarkers` wraps the street line in `span.seat-street` with a `ChipStack` and uses `DealerButton`.
- `src/ui/styles.css` — felt crosshatch texture (A-2), `.seat-street`, `.chip-stack`, `.chip`, dealer-button SVG sizing; street ellipsis rule moved to `.seat-street > [data-part='street']`.
- `e2e/support/table-scenes.tsx` — scene `'preflop-raise'` = storyboard `PREFLOP` (D-3).
- `e2e/support/table-harness-bundle.ts` — `'preflop-raise'` added to `TableScene`.
- `e2e/support/pixels.ts` — new: `clipPixels` (screenshot clip at `scale: 'css'`, decoded on an in-page canvas) and `channelStats`.
- `e2e/table-art.spec.ts` — new Playwright acceptance (Chromium and WebKit): SPEC-01, 02, 03, 04, 05, 08, 10.
- `e2e/table.visual.spec.ts` — new visual acceptance with the cards spec's platform guard: SPEC-09.
- `e2e/table.visual.spec.ts-snapshots/table-preflop-chromium-darwin.png` — new macOS baseline (awaiting the user's review, D-2).
- `e2e/table.visual.spec.ts-snapshots/table-preflop-webkit-darwin.png` — new macOS baseline (awaiting the user's review, D-2).
- `tests/table/chips.test.ts` — new unit test: SPEC-12.
- `tests/ui/table-art.acceptance.test.tsx` — new acceptance: SPEC-04 (unit part), SPEC-08, SPEC-11.
- `tests/support/image-assets.ts` — new: `IMAGE_EXTENSIONS`, `ALLOWED_IMAGES`, `isImageFile`, `listFiles`, `findStrayImages`.
- `tests/ui/image-assets.acceptance.test.ts` — new acceptance (sweeps group): SPEC-07.
- `tests/toolchain/build-images.acceptance.test.ts` — new acceptance (tooling group, spawns `vite build`): SPEC-06.
- `.github/workflows/visual.yml` — job renamed; runs/regenerates `e2e/cards.visual.spec.ts e2e/table.visual.spec.ts`; artifact path `e2e/*.visual.spec.ts-snapshots/*-linux.png` (A-9).
- `tests/ci/visual-workflow.test.ts` — commands list and artifact path updated; new check for the table's macOS baselines.
- `README.md` — "Card visual baselines" section names the table spec and its snapshots folder.
- `tools/ci/tooling-changed.js` — `'e2e/table.visual.spec.ts-snapshots/'` added to `TOOLING_DIRS`.

No new dependencies.

- e2e/table.visual.spec.ts-snapshots/table-preflop-{chromium,webkit}-linux.png — Linux baselines committed unchanged by the orchestrator from Visual run 46299892050 artifact (D-2).
- tests/ci/visual-workflow.test.ts — orchestrator: table baseline presence check now covers -linux too (reviewer MINOR).
