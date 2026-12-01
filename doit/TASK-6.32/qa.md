# TASK-6.32 Q&A (2026-11-30)

## Q-1 (AC#5) TAG can't beat five Maniacs with the current advice — which way?
Recommended B: keep the advice unchanged; revise REQ-030.2 to "measured and reported, no pass bar"; `--strength` reports the five-Maniac table without failing on it. Alternatives: A (advice range change: passes AC#1 but breaks 13 golden spots, loosens the user's advice, all-TAG WTSD 63.5%), B2 (lowered arbitrary bar), C (Maniac retune — measured not viable).
**Answer: B — chosen by the user** (2026-11-30). AC#1 cannot be met under B; it stays unticked and the decision is recorded under AC#5.

## Consequence of Q-1 = B: locked-test re-pin (owner TASK-6.12)
`tests/playtest/million-strength.acceptance.test.ts`: the Maniac verdict's expected `PASS`/`FAIL` becomes `REPORTED (REQ-030.2: no pass bar)` (:103, :140-152, :162-164). A crashed shard still gives `Result: FAIL`, exit 1. No assertion removed; expected values re-pinned to the user's decision.
