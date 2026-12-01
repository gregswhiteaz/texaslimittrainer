## BUILD (2026-11-29)
- Implemented `opponentStats`, D-4 record fields, D-2 `observed` render state, seat stats panel (hover/tap, A-3/A-4) and styles; stats scenes for e2e.
- Amended locked `e2e/observed-resume.spec.ts` expected-entries helper only (Q-1), and `tests/table/observed-record.test.ts` expectations.
- SPEC-01: code family `[n, 86, 86, 86]` — no bot busts in 20 hands (asserted).
- e2e note: Chromium sends no pointerleave after `setContent` replaces the document under the pointer, so the hover test opens each further scene in a fresh page.
- `npm run format`; `npm run lint` clean; `npm run typecheck` clean.
- `npm test`: 388 files passed / 11 skipped; 1662 tests passed / 62 skipped; coverage thresholds hold.
- `npm run e2e`: 481 passed, 21 skipped (Chromium + WebKit). New spec also passed `--repeat-each=3` (18/18).

## FIX r1 (2026-11-29)
- Item 1 (touch-pointerleave-check-cannot-fail): fixed — touch test now taps pinned seat 2 again, waits 300 ms, asserts 0 panels, then retaps to reopen before the board tap. With the A-4 touch filter removed it fails at e2e/opponent-stats.spec.ts:122 (Expected 0, Received 1) in Chromium and WebKit; filter restored.
- `npx playwright test e2e/opponent-stats.spec.ts`: 6 passed; touch test `--repeat-each=3`: 6/6 passed. Lint clean.
