# Changes — TASK-16.10

- `src/playtest/bluff-audit.ts` — new: `AUDIT_CONDITIONS`, `auditBluff` (one bluff record against its hand log), `auditViolationText`, `MAX_LISTED_AUDIT_VIOLATIONS`, `BluffAudit` (onBet / add, skips violating hands, A-1) and `bluffAuditLines` (summary, capped violation lines, A-7).
- `src/playtest/cli.ts` — every `--check-styles` run feeds a `BluffAudit`; its summary goes after the `Bluff limits:` lines (`extraLines`) and its violation lines into `extraOutside` (exit 1); help-line clause (§5).
- `src/playtest/runner.ts` — `playHand` also records a traced decision with a non-null bluff whose action is not a bet or raise (A-5); seam doc comment.
- `src/playtest/bet-record.ts` — `betRecord` throws only for a non-bet/raise action without a bluff; doc comments.
- `src/playtest/bluff-check.ts` — `BluffCheck.add` skips records whose action is not a bet or raise (tallies unchanged).
- `src/bots/bluff.ts` — `TIE_EPSILON` exported (no behaviour change).
- `tests/playtest/bluff-audit.acceptance.test.ts` — new: SPEC-01, SPEC-03..SPEC-08.
- `tests/playtest/bluff-audit.test.ts` — new unit: SPEC-09, SPEC-10.
- `tests/playtest/bet-record.test.ts` — unit: SPEC-11.
- `tests/playtest/cli.test.ts` — help-line strings (SPEC-12).
- `docs/stats/style-stats.md` — "Bluff audit (TASK-16.10, REQ-110)" paragraph (SPEC-14).
- `doit/TASK-16.10/changes.md`, `doit/TASK-16.10/build-log.md` — work records.
- No new dependencies.
