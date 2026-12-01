# TASK-12.6 changes

- `src/ui/settings/SettingsScreen.tsx` — `withAutoOpenReview` and the Play-section checkbox "Open the hand review panel after every hand" (D-1, D-2).
- `src/ui/App.tsx` — passes `autoOpenReview` from settings to `TableScreen` (D-3).
- `src/ui/table/TableScreen.tsx` — accepts and forwards `autoOpenReview` to `Table` (D-3).
- `src/ui/table/Table.tsx` — exports `BadgeState`, `HandScoped`, `scopeToHand`, `reviewFromBadge`; the render-time hand-number block drops a held review as well as the badge; `openReview` uses `reviewFromBadge` (D-4).
- `tests/ui/auto-open-review.acceptance.test.tsx` — new, SPEC-01, SPEC-02.
- `tests/ui/review-hand-scope.acceptance.test.ts` — new, SPEC-07.
- `e2e/auto-open-review.spec.ts` — new, SPEC-03, SPEC-04, SPEC-05, SPEC-06, SPEC-08, SPEC-11.
- `docs/ui/navigation.md` — the Play auto-open checkbox, the overlay's next-hand-end rule, the new tests (SPEC-12).
- `docs/ui/review.md` — auto-open now comes from the saved setting; a held review or badge never outlives its hand number (SPEC-12).
- `e2e/settings.spec.ts` — locked edit D-5 (1): control list and Tab order include the new checkbox.
- `tests/ui/settings-events.acceptance.test.tsx` — locked edit D-5 (2): checkbox selector scoped to the Display section.
- `tests/ui/opponent-styles.acceptance.test.tsx` — locked edit D-5 (3): one checkbox within the Display section.
- `tests/ui/settings-overlay.acceptance.test.tsx` — recorded deviation (qa.md Q-2, approved): the loading overlay's input count re-pinned 3 -> 4 (line 163 only); this file is therefore no longer in SPEC-10's `git diff --quiet` list.

No new dependencies.
