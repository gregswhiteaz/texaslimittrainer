# TASK-4.8 changes

- `src/table/banter.ts` — `BANTER_QUIET_HANDS`, `BanterLog`, `quietSeats`, `logBanter`, `resumedLog`, `banterLineProblem` (card / hand / strategy word rules); content check in `parseBanterLines`; optional `log` on `tableBanter` that leaves quiet bots out.
- `src/ui/table/useBanter.ts` — keeps `log` / `handLog` across hands, passes `handLog` to `tableBanter`, logs shown bubbles; optional `resumed` flag seeds the first hand with `resumedLog`.
- `src/ui/table/Table.tsx` — passes `banterWords` and `options.resume !== undefined` to `useBanter`.
- `tests/table/banter-cap.acceptance.test.ts` — new: SPEC-01, SPEC-02, SPEC-04, SPEC-05.
- `tests/table/banter-cap.test.ts` — new: SPEC-06, SPEC-07.
- `tests/ui/banter-cap.acceptance.test.tsx` — new: SPEC-03.

No new dependencies.
