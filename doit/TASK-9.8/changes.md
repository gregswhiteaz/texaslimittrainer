# TASK-9.8 changes

- `tests/support/review-speed.ts` — new. Pure helpers: `REVIEW_PANEL_LIMIT_MS`, `GRADE_QUEUE_LIMIT_MS`, `REVIEW_SAMPLES`, `reviewLimitMs` (env override validation), `reviewQuotas`, `reviewReport`, `slowReviews`, `lateReviews`, `gradeQueueDelays` (A-10 wait), `delayedBots`; imports `p95` and `BOT_SPEED_SIZES` from `./bot-speed`.
- `tests/support/review-speed.test.ts` — new. Every-push unit tests (SPEC-03, SPEC-04, SPEC-05).
- `e2e/support/review-speed-harness.tsx` — new. Test-only page: the real `Table` at `#root[data-players]` seats, review auto-open on (default), production advice worker wrapped to stamp each request's post and reply times, `onHandComplete` stamping the hand end.
- `e2e/support/table-harness-bundle.ts` — modified (additive only). Added `REVIEW_SPEED_ENTRY`, `ReviewSpeedHand`, `AdviceRequestStamp`, `ReviewSpeedRecord` (`window.__tlhReviewSpeed`), `buildReviewSpeedHarness`, `instrumentReviewSpeed` (painted-panel frame) and `openReviewSpeedHarness`.
- `e2e/review-speed.spec.ts` — new. Two opt-in (TLH_SLOW_TESTS=1), Chromium-only tests (SPEC-01, SPEC-02, SPEC-06, SPEC-07, SPEC-09 origin check).
- `package.json` — modified. Appended `e2e/review-speed.spec.ts` to the `e2e:slow` script only.
- `README.md` — modified. "Review panel" bullet in the performance list after "Hint card".

No new dependencies. No `src/` changes.
