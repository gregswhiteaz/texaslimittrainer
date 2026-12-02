# Build log: TASK-13.10

## BUILD (2026-12-02)

What I did:
- Added the pure helpers `tests/support/screen-scale.ts`: `screenScaleLayout`, `scaleReports`, `scaleReport`,
  `slowScale`, `uncontendedBots`, `longFrames`, plus the constants.
- Added their unit tests in `tests/support/screen-scale.test.ts` (9 tests, SPEC-05). The `scaleReports` test uses
  one played hand per pool key. With the full `scalePools()` it took 43 s under coverage, too slow for every push.
- Added `e2e/support/scale-play.ts`, with `playTurn`, `handCounter`, `playReviewedHand` and `handsEnded` copied
  unchanged from the locked hint/review speed specs.
- Added `e2e/screen-scale.spec.ts`:
  - SPEC-01: the 1,000-hand wiring walk, on every push.
  - SPEC-02, 03 and 04: opt-in, `TLH_SLOW_TESTS=1`.
- Store reads in the spec use only `count()`, `get(key)` or a session key-range `getAll`. None of them scans all
  the hands.
- The spec records frame timestamps (`watchFrames`) and long tasks itself. It also logs the longest frame gap
  inside the advice windows, which the docs table needs.
- Appended the new spec to `e2e:slow` and added the docs section to `docs/storage/hand-records.md`.
- No `src/` change. No locked test was edited.

A-10 measured first (review/bot/frames at 100,000 hands):
- Chromium alone: review p95 29.00 ms, bot p95 0.90 ms, all checks passed (1.4 min).
- Full opt-in run, `TLH_SLOW_TESTS=1 npx playwright test e2e/screen-scale.spec.ts --workers=1`: 8 passed (7.0 min).

Results of the full opt-in run (this Mac, Apple silicon, 2026-12-02, 100,000 hands):

| Check | Limit | Chromium | WebKit | Meets? |
|---|---|---|---|---|
| Hint card p95 (200 hints, cellQuotas) | 1000 ms | 30.90 ms | 32.00 ms | yes |
| Longest frame gap in hint windows | 100 ms | 33.3 ms (no long task > 100 ms) | 19.0 ms | yes |
| Review panel p95 (200 hands, reviewQuotas) | 1000 ms | 29.00 ms | 13.00 ms | yes |
| Bot decision p95 (200 uncontended round trips) | 100 ms | 1.20 ms | 12.00 ms | yes |
| Longest frame gap during advice requests | 100 ms | 33.4 ms (no long task > 100 ms) | 20.0 ms | yes |
| Screen walk at 100,000 hands (incl. seeding) | opens, no errors | passed, 12.7 s | passed, 13.4 s | yes |
| Wiring walk at 1,000 hands (every push) | opens, no errors | passed, 10.6 s | passed, 7.4 s | yes |

D-1 (no app change) stands: no bound was missed.

Commands run:
- `npx playwright test e2e/screen-scale.spec.ts`: 2 passed, 6 skipped.
- `npm run lint`: passed.
- `npm run typecheck`: passed.
- `npm test`: 514 files passed, 12 skipped; 2033 tests passed, 69 skipped.
- `npm run e2e`: 822 passed, 44 skipped (2.9 min).
- `TLH_SLOW_TESTS=1 npx playwright test e2e/realistic-pace.spec.ts e2e/speed-choice.spec.ts e2e/table-speed.spec.ts`
  (both browsers): 25 passed, 1 skipped (7.7 min).

## Fix round 1

- MAJOR uncontended-null-reply-not-isolated: fixed. New unit case in `tests/support/screen-scale.test.ts`:
  `uncontendedBots([grade 0→10, bot 20→null])` is `[]`, and `[grade 0→10, bot 20→30, bot 40→null]` keeps only the
  answered bot. Mutation check: with `bot.replyAt !== null &&` replaced by `true &&` in
  `tests/support/screen-scale.ts`, the new case fails (1 failed | 9 passed); restored, 10 passed.
- MINOR review-run-store-write-unchecked: fixed. The review test now ends with the same `countStore(check, 'hands')`
  > 500 × 200 check the hint test uses.
- MINOR slow-flag-inverted-name: fixed. `SLOW` renamed to `SKIP_SLOW` (definition and its 3 uses).

Commands run (one at a time):
- `npm run test:unit`: 160 files passed; 629 tests passed, 1 skipped.
- `npx playwright test e2e/screen-scale.spec.ts`: 2 passed, 6 skipped.
- `TLH_SLOW_TESTS=1 npx playwright test e2e/screen-scale.spec.ts` (both browsers): 8 passed (2.3 min). Hint p95
  31.00 ms (chromium) / 32.00 ms (webkit); review panel p95 15.00 ms and bot decision p95 12.00 ms (webkit).
- `npm test`: 514 files passed, 12 skipped; 2034 tests passed, 69 skipped.
- `npm run lint`: passed. `npm run typecheck`: passed.
- Earlier gate runs 7 and 8 failed because they overlapped my own runs (a banter `beforeAll` timeout under CPU load,
  then a coverage directory lock). Neither was a code failure.

## FIX (judge round 1)
- SPEC-07 / J-1-01 HIGH (CI unit timeout): fixed. Under coverage, the `scaleReports` case spent about 2.5 s of its
  2.6 s playing 12 bot hands, one per pool key, at 100–340 ms each. Every key of a table size now shares one played cash
  hand, so the case plays 3 hands. `sessionReport` reads only each hand's `hand` and `userSeat` for style counts, so
  the reports stay representative. Every assertion is unchanged, no per-test timeout was added, and nothing under
  `src/` changed.

Commands run (one at a time):
- `npx vitest run --coverage tests/support/screen-scale.test.ts`: 10 passed. The `scaleReports` case took 681 ms
  (it was 2.6 s locally and 6.4 s on CI before the fix).
- `npm test`: exit 0; 514 files passed, 12 skipped; 2034 tests passed, 69 skipped (the case took 944 ms under full-suite load).
- `npm run lint`: passed. `npm run typecheck`: passed.
