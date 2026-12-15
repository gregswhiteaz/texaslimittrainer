# Fix brief — TASK-18.1 (from review round 1, strengthening only)

Review MINOR, taken on by the orchestrator because it is a test that cannot fail for behaviour it claims (REQ-115: only a bot that bet or raised the river gets a label):

1. In `tests/table/bluff-labels.acceptance.test.ts` (unlocked for this, strengthen only), add one case: a bot whose shown hand is a true missed draw (e.g. Q♥9♥ on K♥7♥2♣4♦J♠) but who only **checked** the river, and one who only **called** a river bet. Expected: `bluffLabels(hand)` returns no label for that seat. Confirm the case fails if the river bet/raise condition in `bluffLabels` is removed (then restore it).
2. Do not change product code unless the new case fails. Do not remove or loosen any existing assertion.
3. Optional NIT: if `src/advice/ranges.ts` already has a made-flush helper, reuse it in `missedDrawKind`; otherwise leave it.

Run `npm test` alone (no other test process running). e2e need not be rerun unless product code changes.
