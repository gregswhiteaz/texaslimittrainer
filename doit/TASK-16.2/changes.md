# Changes — TASK-16.2

- `src/bots/bluff.ts` — `BluffReason`, `BLUFF_REASON`, `BluffTrace`, `StyleDecision`, `riverBluffTrace`; `riverBluff` = its `.action`.
- `src/bots/tag.ts` — `decideTagTraced`; `decideTag` = its `.action`.
- `src/bots/decide.ts` — `decideStyleTraced`; `decideStyle` = its `.action`.
- `src/playtest/bet-record.ts` — new: `BET_REASONS`, `BetReason`, `BetRecord`, `DecisionTrace`, `DecisionSink`, `betRecord`.
- `src/playtest/policy.ts` — optional sink on `seededTagPolicy` and bot seats of `seatStylesPolicyFactory`.
- `src/playtest/runner.ts` — `PolicyFactory` sink param, `PlaytestSeams.onBet`, record emission in `playHand`, `allTag` forwards the sink.
- `tests/playtest/bet-record.acceptance.test.ts` — new: AC#1–AC#5 (SPEC-01..05; SPEC-08 replay inside AC#2).
- `tests/playtest/bet-record.test.ts` — new: SPEC-07 betRecord field rules and sink plumbing; SPEC-08 traced = action-only decisions and draws.
- `tests/playtest/style-bots.acceptance.test.ts` — locked TASK-6.19 seam inventory pin: adds `onBet: true` and expects 4 keys (qa.md Q-1, option 1); no other change.

No new dependency.
