# Q&A — TASK-15.2 (autopilot)

No ask items. The detective reviewed A-1..A-7 and accepts them:
- A-4 (narrowing one assertion in e2e/offline.spec.ts) changes a test whose expectation encoded the pre-REQ-104 rule. The file is not a locked acceptance test of any task (checked the doit state.json files), so no unlock is needed. The check count is kept: the assertion is narrowed, not dropped.
- A-1: the AC#7 fixture is captured at commit 6168bccf, the last v1.0.0-equivalent commit before this dream's code.
- Detective addition: the builder must run the full `npm run e2e` (the spec writer couldn't verify every fold-else-check loop).
