## BUILD (2026-11-29)
- Shared the TEN_SEAT_SHOWDOWN check/call loop as `checkDown`; added `checkdownTable` (asserts row counts) and scenes TEN_SEAT_NINE_ROWS (1 W + 8 S), NINE_SEAT_EIGHT_ROWS (1 W + 7 S), TEN_SEAT_SIDE_POT (2 pots, 2 W, 1 S); registered them as held scenes.
- `data-crowded` on `.table-ring` (≥ 9 seats) and `tabIndex=0` on the result when crowded and rows ≥ 4; crowded CSS per spec §5.
- New `e2e/crowded-result.spec.ts` (5 tests × 2 browsers). Spot-check on main's CSS: 8 of 10 fail (band off the felt at 9 rows, board over seat 1 at 10 seats); with the fix all 10 pass under default, Verdana and mono fonts.
- `npm run lint` ok, `npm run typecheck` ok, `npm test` 396 files / 1678 tests passed (62 skipped), `npm run e2e` 529 passed / 21 skipped. Locked SPEC-05 files byte-identical to main (`git diff --quiet main -- ...` rc 0).
