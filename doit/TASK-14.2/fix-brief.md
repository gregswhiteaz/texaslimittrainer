# Fix brief 2 — TASK-14.2 (resolves blocked-2)

**Recorded deviation (orchestrator, autopilot; judge on substance):** `e2e/settings.spec.ts` is unlocked under its owners.

1. Re-pin the `expected` control list: add 'Logo', 'Blue', 'Green', 'Red' at the position the app renders them, after the Deck colours radios. Re-pin the Tab `order`: add the single tab stop of the Card back group, which is the **checked** radio. On a fresh install that is **Blue** (the default, REQ-101.5), not Logo. Change nothing else, and remove no assertion. List the file in changes.md.
2. Run `npm test`, wait for it to finish, then run the full `npm run e2e`. Both must be green, including the 44 × 44 loop over the new radios. If the 44 × 44 check fails for the new radios, fix the CSS (not the test).
