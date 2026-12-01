
## BUILD (2026-12-01)
- Added the cap helpers (`BANTER_QUIET_HANDS`, `BanterLog`, `quietSeats`, `logBanter`, `resumedLog`), `banterLineProblem` and the content check in `parseBanterLines` (after the length/$/digit check, before the repeat check); `tableBanter` takes an optional `log` (default `{}`).
- `useBanter` keeps `log`/`handLog` (A-6) and takes `resumed` (D-2); `Table` passes `options.resume !== undefined`.
- New tests: `tests/table/banter-cap.acceptance.test.ts` (SPEC-01/02/04/05), `tests/table/banter-cap.test.ts` (SPEC-06/07), `tests/ui/banter-cap.acceptance.test.tsx` (SPEC-03).
- SPEC-01 pinned first word 0xba7f works as is: the cap removes bubbles and all four kinds remain; no fallback word needed.
- `npm run format`, `npm run lint`, `npm run typecheck`: exit 0.
- `npm test`: 475 files passed / 12 skipped; 1926 tests passed / 69 skipped; exit 0 (coverage thresholds held).
- TASK-4.2 banter tests untouched and passing. Playwright `e2e/banter.spec.ts` not run here (no markup change).
