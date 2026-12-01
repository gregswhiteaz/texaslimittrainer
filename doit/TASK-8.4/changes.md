# TASK-8.4 changes

- `src/table/hint.ts`: `HintCardView` gains the optional `approximateLabel` and `shortStackNote`. `hintCard` copies each from the recommendation only when it is present (D-1, A-2).
- `src/ui/table/HintCard.tsx`: renders `hint-approximate` under the action and `hint-short-stack` after the explanation (D-2).
- `src/ui/styles.css`: styles for the two new parts (D-2).
- `tests/support/table-scenarios.ts`: new `userTurnAt(players)` and `sitAndGoUserAt(bigBets)` fixtures.
- `tests/table/hint.test.ts`: one added `it` for SPEC-05. Existing cases are unchanged.
- `tests/ui/hint-labels.acceptance.test.tsx`: new acceptance test for SPEC-01 to SPEC-04.
- `e2e/support/table-scenes.tsx`: scenes `six-seat-hint`, `seven-seat-hint`, `eight-seat-hint` and `short-stack-hint`, with each card worked out in the page.
- `e2e/support/table-harness-bundle.ts`: the four scene names added to `TableScene`.
- `e2e/hint-labels.spec.ts`: new Playwright spec for SPEC-06 and SPEC-07 (SPEC-07 at 1280x720 only, per qa.md D-build-1).

No new dependencies.
