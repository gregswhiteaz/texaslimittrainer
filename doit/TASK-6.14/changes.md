# TASK-6.14 changes

- `src/bots/style.ts` — modified. `parseStyle` returns deeply frozen data: every plain object and array is `Object.freeze`d; the `mixedSpots` Map and each `RangeSpot.hands` Set get non-enumerable throwing `set`/`add`/`delete`/`clear` own properties (`freezeCollection`, `refuseWrite`) and are frozen. Doc line on `BotStyleData`. Values, validation and signatures unchanged.
- `tests/bots/fixed-styles.acceptance.test.ts` — new. SPEC-01 (opposite user strategies, 300-hand runs), SPEC-02 (hand 1–3 decision points re-evaluated after a 500-hand, or 5,000 with `TLH_SLOW_TESTS=1`, always-raise run through the playtest policy and `handleAdviceRequest`), SPEC-03 (test:slow listing).
- `tests/bots/style-frozen.test.ts` — new. SPEC-04 (deep freeze, every write throws) and SPEC-05 (values and reads unchanged).
- `package.json` — modified. Appended `tests/bots/fixed-styles.acceptance.test.ts` to the end of `test:slow` only.

No new dependencies.
