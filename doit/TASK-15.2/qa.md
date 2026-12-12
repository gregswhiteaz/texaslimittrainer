# Q&A — TASK-15.2 (autopilot)

No ask items. The detective reviewed A-1..A-7 and accepts them:
- A-4 (narrowing one assertion in e2e/offline.spec.ts) changes a test whose expectation encoded the pre-REQ-104 rule. The file is not a locked acceptance test of any task (checked the doit state.json files), so no unlock is needed. The check count is kept: the assertion is narrowed, not dropped.
- A-1: the AC#7 fixture is captured at commit 6168bccf, the last v1.0.0-equivalent commit before this dream's code.
- Detective addition: the builder must run the full `npm run e2e` (the spec writer couldn't verify every fold-else-check loop).

## Mid-build — blocked-1 (SPEC-11: locked e2e/save-failed.spec.ts fails at hand 5)
Options: (a) a 3-line edit to the unlocked shared helper advanceToHand that clicks Deal next hand when it is shown (Recommended: no locked test changes; fixes save-failed and the two opt-in kill specs); (b) unlock save-failed and edit its loop; (c) re-pin the replay words in three locked specs.
**Answer: auto-accepted (recommended)**: (a). Recorded as a deviation in fix-brief.md.
