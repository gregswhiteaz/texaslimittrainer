# Fix brief: TASK-3.16, CI on Linux (orchestrator)

## 1 [MAJOR] SPEC-01 / AC#1 / AC#8: on Linux CI, seats 4 and 5 overlap at a 10-player 1280x720 table
- **Failing CI:** run 46258166698 on build commit ef751d71, in both `E2E (chromium, shard 1 of 2)` and `E2E (webkit, shard 1 of 2)`.
- **Failing test:** `e2e/branded-table.spec.ts:101` "a 10-player table fits 1280 x 720 on every street" fails with `seats 4 and 5 overlap`, at `e2e/support/table-locators.ts:91` (`expectSeatsFit`, called from `expectTenSeatTableFits` at branded-table.spec.ts:85/113).
- **Local result:** the test passes on macOS. The Linux runner's fonts and text metrics differ, so the seat boxes come out wider or taller there.
- **What to fix:** this is a real layout failure on a supported environment, so fix the product layout. Do not loosen the test. Seats must not overlap at 10 players, 1280x720, in Chromium and WebKit on Linux. Options:
  - give the seats more room;
  - cap or ellipsise the seat width;
  - use a font stack that measures the same on both platforms.
  
  Work out the worst-case seat box size for the longest name, stack and label text, and make the layout hold with some margin. Don't tune it to macOS metrics only.
- **How to verify:** do at least one of these:
  - reproduce Linux-like metrics locally, for example by forcing a wider fallback font in a temporary test run;
  - give the layout explicit margins so overlap can't happen even with wider glyphs, and show those margins hold;
  - push and check CI (the orchestrator will push).

  The other SPEC items (side pots, review open, every street) must stay green.
