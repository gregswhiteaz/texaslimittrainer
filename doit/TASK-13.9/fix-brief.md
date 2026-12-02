# Fix brief — TASK-13.9 (resolve BUILD blocked.json)

Recorded deviation (qa.md Q-1, auto-accepted): in the 100,000-hand seed used by e2e/launch-speed.spec.ts, session 399 is a PAUSED CASH session (no finishingPosition / sit-and-go fields); still 400 × 250 = 100,000 hands. Do this in the new launch-speed spec or a new helper — do not change TASK-11.12's locked statistics-speed behaviour.

## Then finish the BUILD
1. Make SPEC-03 pass as written (`data-paused` = `shown` every launch; assert the store is unchanged across timed launches if cheap).
2. docs/ui/splash.md section (SPEC-08).
3. Run the slow launch-speed spec once in both browsers and record the p95 lines (empty and 100,000) in build-log.md (DoD#1).
4. Full `npm test`, `npm run e2e`, `TLH_SLOW_TESTS=1` realistic-pace/speed-choice/table-speed both browsers, lint, typecheck, format.
