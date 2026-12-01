# TASK-3.30 changes

- `e2e/rapid-pace.spec.ts` — modified (test only). New `rebuyButton` locator (Rebuy in the `Out of chips` dialog); `toNextHand` also races the Rebuy button, waits `holdMs` and clicks it only when the next hand's header is not yet visible (fix brief: avoids rebuying past an auto-dealt bust hand), and returns whether it rebought; the 200-hand test counts rebuys into its `hands-per-hour` annotation. No assertion, constant or timeout changed; `expect` count stays 27.

No new dependencies.
