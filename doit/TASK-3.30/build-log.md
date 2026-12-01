## BUILD (builder)
- Edited `e2e/rapid-pace.spec.ts` per spec §5: `rebuyButton` locator, `toNextHand` races Rebuy and returns whether it rebought, 200-hand test counts `rebuys` into the `hands-per-hour` annotation. `expect` count 27 (grep). Diff 23+/6-.
- `npm run lint`: clean. `npm run typecheck`: clean. `npm test`: 408 files passed / 11 skipped; 1716 tests passed / 62 skipped.
- Slow proof run 1 (3x, chromium, workers=1): 3 passed in 18.6 min. Annotations: elapsedMs 369650 / 371421 / 372541, handsPerHour 1947.8 / 1938.5 / 1932.7, rebuys 0 / 0 / 0, so A-3 was not met.
- Slow proof run 2 (repeat per A-3): 3 failed. Each failed at toNextHand's final wait (Hand #201 / #175 / #190) with the header one hand ahead. Cause: the spec's rule-3 Rebuy branch races the auto-deal when a blind all-in in hand n+1 busts the user before the race resolves, so Rebuy dealt n+2. The fix (guard Rebuy with `!(await next.isVisible())`) was blocked because the file is locked again. Wrote `blocked.json`.
- SPEC-03 every-push run not run, because the build is blocked.

## FIX (builder)
- Brief item (rule-3 Rebuy race): fixed. In `toNextHand`, the Rebuy branch is now `else if (!(await next.isVisible()) && (await rebuyButton(page).isVisible()))`, so if `Hand #n+1` is already showing it returns and the next call handles that hand's bust. No assertion, constant or timeout changed. Prettier: clean.
- Slow proof (3x, chromium, workers=1): 3 passed in 18.7 min. Annotations: elapsedMs 371332 / 373124 / 373035, handsPerHour 1939.0 / 1929.7 / 1930.1, rebuys 0 / 1 / 1. A-3 met.
- Normal file run (`npx playwright test` on the spec file): 4 passed, 6 skipped (slow tests are opt-in).
