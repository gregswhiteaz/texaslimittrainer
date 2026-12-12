# Changes — TASK-15.2

- `src/table/review.ts` — new `isLonePreflopFold` and `afterGradedLoneFold`; doc comments on `opensReview` / `afterHandReview` (behaviour unchanged).
- `src/ui/table/Table.tsx` — `foldWait` hold for a lone preflop fold awaiting its grade; opens the review in `onHandGraded` for a Minor/Major lone fold; cleared on Deal next hand and on a new hand number.
- `tests/table/lone-fold-review.acceptance.test.ts` — new: SPEC-02 (pinned seeds on the worker path) and SPEC-03 (the graded lone-fold rule).
- `tests/table/lone-fold-stats.acceptance.test.ts` — new: SPEC-08 (Session Report numbers equal the v1.0.0 fixture).
- `tests/table/lone-fold-session.v1.0.0.json` — new: AC#7 fixture, captured once at commit 6168bccf (A-1).
- `e2e/lone-fold-review.spec.ts` — new: the parameterised journey (SPEC-01, SPEC-04, SPEC-05, SPEC-06, SPEC-09).
- `e2e/offline.spec.ts` — narrowed the "no Deal next hand" assertion to hands with no user decision (A-4).
- `docs/ui/review.md` — split the lone-fold row and added "Review after a wrong lone preflop fold (TASK-15.2)".
- `e2e/support/hand-records.ts` — `advanceToHand` clicks Deal next hand (exact name) before each slice when it is shown, since a graded lone preflop fold now holds for it (recorded deviation, fix-brief blocked-1).

No new dependencies.
