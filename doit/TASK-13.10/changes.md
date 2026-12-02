# Changes: TASK-13.10

- `e2e/screen-scale.spec.ts` — new: SPEC-01 every-push 1,000-hand wiring walk; SPEC-02 100,000-hand screen walk,
  SPEC-03 hint card + frames, SPEC-04 review panel + bot decision + frames (opt-in, `TLH_SLOW_TESTS=1`).
- `e2e/support/scale-play.ts` — new: `playTurn`, `handCounter`, `playReviewedHand`, `handsEnded`, copied unchanged
  from the locked `e2e/hint-speed.spec.ts` and `e2e/review-speed.spec.ts`.
- `tests/support/screen-scale.ts` — new: pure helpers (`screenScaleLayout`, `scaleReports`, `scaleReport`,
  `slowScale`, `uncontendedBots`, `longFrames`, constants).
- `tests/support/screen-scale.test.ts` — new: unit tests for the helpers (SPEC-05).
- `package.json` — `e2e:slow` lists `e2e/screen-scale.spec.ts`.
- `docs/storage/hand-records.md` — new "100,000 stored hands (TASK-13.10, REQ-053.1)" section with the measured numbers.

- `doit/TASK-13.10/build-log.md` — build log with the measured numbers.

No new dependency. Nothing under `src/` changed.

Fix round 1: `tests/support/screen-scale.test.ts` gains the uncontended null-reply case; `e2e/screen-scale.spec.ts`
renames `SLOW` to `SKIP_SLOW` and ends the review test with the stored-hands count check.

Judge fix round 1: `tests/support/screen-scale.test.ts` builds the `scaleReports` case's pools from one played hand
per table size (3 hands) instead of one per pool key (12), so the case runs well under vitest's 5 s timeout on CI.
