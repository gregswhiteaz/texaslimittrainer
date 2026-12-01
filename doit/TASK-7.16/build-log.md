
## BUILD (stopped, blocked)
- Implemented `src/advice/recommend.ts` per §5 and fixed the `tests/table/hint.test.ts` helper.
- `npm run typecheck`: 1 error, in locked `tests/ui/review-numbers.acceptance.test.tsx:217` (PreflopRecommendation passed to hintCard, missing `approximateLabel`). Wrote `blocked.json` and stopped before writing the new tests.

## FIX r1 (stopped, blocked again)
- Item 1: fixed. Changed the cast in `tests/ui/review-numbers.acceptance.test.tsx` (it is on line 215, not 216) to `as Recommendation & PreflopRecommendation`. The import already existed. Done before any test run.
- Item 2: fixed. blocked.json was already gone; `rm -f` run anyway.
- Item 3: partly done. Wrote both new test files; `npx vitest run tests/advice/approximate-label tests/ui/review-numbers` 3 files / 11 tests pass. Added an integer check to `approximateLabel()`, because `referenceSizeOf(4.5)` doesn't throw and SPEC-05 needs a RangeError.
- `npm run format` ok, `npm run lint` ok, `npm run typecheck` ok.
- `npm test`: 2 failed / 1778 passed / 66 skipped (441 files: 2 failed, 428 passed, 11 skipped). Both failures are existing tests in the integrity registry that compare `recommend()` to the leaf: `tests/advice/table-sizes.acceptance.test.ts:219` (`toEqual`) and `tests/advice/postflop.test.ts:567` (`toStrictEqual`). Nothing in the golden suite failed. Wrote blocked.json.
- Playtest `npm run -s playtest -- --hands 10000 --seed 42 --size 5 --check-advice | grep -x "Invariant violations: 0"`: matched, exit 0 (about 5.5 min).

## FIX (fix brief 2)
- Item 1: fixed. `tests/advice/table-sizes.acceptance.test.ts:219` and `tests/advice/postflop.test.ts:567,570` now expect `{ ...leaf, approximateLabel: approximateLabel(<view>.players.length) }`; `toEqual`/`toStrictEqual` unchanged; `approximateLabel` imported from src/advice/recommend.ts. Edited before any test run.
- Item 2: fixed. blocked.json was already absent; `rm -f` run.
- Item 3: fixed. `npm test`: 430 files passed / 11 skipped; 1780 tests passed / 66 skipped, 0 failed. `npm run typecheck` clean, `npm run lint` clean, prettier unchanged.
