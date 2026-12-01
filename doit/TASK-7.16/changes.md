# TASK-7.16 changes

- `src/advice/recommend.ts` — `ApproximateLabel` type, `APPROXIMATE_LABELS`, `approximateLabel()` (also rejects non-integers, because `referenceSizeOf(4.5)` returns '6-max' and SPEC-05 needs a RangeError), widened `Recommendation`, `recommend()` attaches `approximateLabel`.
- `tests/table/hint.test.ts` — `postflop()` helper returns a `Recommendation` with `approximateLabel: null`; dropped the now-unused `PostflopRecommendation` import.
- `tests/ui/review-numbers.acceptance.test.tsx` — fix-brief item 1 (qa.md Q-1): cast changed to `as Recommendation & PreflopRecommendation` (the brief said line 216; the cast is on line 215). The `Recommendation` import already existed.
- `tests/advice/approximate-label.acceptance.test.ts` — new; SPEC-01..SPEC-04.
- `tests/advice/approximate-label.test.ts` — new; SPEC-05.
- `tests/advice/table-sizes.acceptance.test.ts` — fix brief 2 (qa.md Q-2): line 219 expects `{ ...rec, approximateLabel: approximateLabel(view.players.length) }` (still `toEqual`); imports `approximateLabel`.
- `tests/advice/postflop.test.ts` — fix brief 2 (qa.md Q-2): lines 567/570 expect the leaf result spread plus `approximateLabel(<view>.players.length)` (still `toStrictEqual`); imports `approximateLabel`.

No new dependencies.
