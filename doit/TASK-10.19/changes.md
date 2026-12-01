# Changes: TASK-10.19

- `src/table/session-report.ts` — `signedDollars` via `dollars`; `signedTenths` groups its integer part; `reportView` limits via `amountText` in the report's unit, hand count and Rebuys via `groupDigits`; `rateTiles`, `hintTile`, `timeTiles` counts via `groupDigits`.
- `src/stats/leaks.ts` — `leakEvidence` groups both counts via `groupDigits`.
- `src/ui/config/GameConfigScreen.tsx` — stake option text and Buy-in amount via `dollars`.
- `tests/table/session-report-grouping.test.ts` — new unit test (SPEC-05), incl. German-locale stub.
- `tests/ui/report-money.acceptance.test.tsx` — new acceptance (SPEC-01, SPEC-02).
- `tests/ui/game-config-money.acceptance.test.tsx` — new acceptance (SPEC-03), `vi.mock` adds a $600/$1,200 stake.
- `tests/ui/statistics-money.acceptance.test.tsx` — new acceptance (SPEC-04).
- `e2e/report-money.spec.ts` — new Playwright spec (SPEC-06, SPEC-07).
- `e2e/report-time.spec.ts` — re-pin line 168 pace `'1000'` → `'1,000'` (locked, unlocked under TASK-10.11 Q-1).
- `tests/table/session-report-errors.test.ts` — re-pin line 76 Hands played `'1500'` → `'1,500'`.
- `docs/storage/reports.md` — Display rules: Hands played / Hands per hour grouped, new Thousands rule.
- `docs/stats/leaks.md` — evidence counts are grouped.

No new dependencies.
