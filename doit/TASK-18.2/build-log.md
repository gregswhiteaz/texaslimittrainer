## Build 1 (BUILD)
- Added `bluffHand`/`DrawKind`/`BluffHand` in `src/advice/ranges.ts` (`missedDrawKind` via `bluffHand`); `bluffLabels` walks flop/turn/river and names the latest Air/Draw bet/raise street.
- Added scene `REVIEW_BEN_AIR_FLOP`, e2e scene `'review-air-bluff'`, additive sweep test, new acceptance tests (SPEC-01..09, SPEC-11), `bluffHand` unit test (SPEC-10), docs section.
- `npm run format`, `npm run lint`, `npm run typecheck`: pass.
- `npm test`: 558 files passed / 12 skipped; 2228 tests passed / 69 skipped.
- `npm run e2e -- e2e/a11y-sweep.spec.ts e2e/review-bluff.spec.ts`: 18 passed (Chromium + WebKit).
- `npm run e2e`: 906 passed, 48 skipped.
- First stop-hook gate failed only because it started `npm test` while my own coverage run still held the coverage directory lock; not a code failure.
- SPEC-15 diff check: empty. No re-pins of locked tests. Slow suite not run (no bot change).
