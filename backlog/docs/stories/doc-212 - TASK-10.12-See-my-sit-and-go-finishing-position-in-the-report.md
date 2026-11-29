---
id: doc-212
title: 'TASK-10.12: See my sit-and-go finishing position in the report'
type: other
created_date: '2026-11-29T06:14:00Z'
updated_date: '2026-11-29T06:14:00Z'
---
# TASK-10.12: See my sit-and-go finishing position in the report

Status: Done · Completed: 2026-11-28 · Epic: TASK-10 — Read the session report · Milestone: m-2 · Requirements: REQ-044.1 · Branch: doit/TASK-10.12

## What was asked
A finished sit-and-go session's report should show where the user placed, such as "3rd of 6" or "1st of 9". It should show no $ result, BB/100 or rebuys. Spec: doit/TASK-10.12/spec.md.

## Assumptions made without asking — please review
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| A-1 | A sit-and-go report with no `finishingPosition` (stored before E05 writes it) shows no result tile, as today. | yes | Locked tests already require empty tiles for such a report. A made-up position would be wrong. | Show "—" as the result |
| A-2 | `parseSessionRecord` accepts `finishingPosition` whether or not `endedAt` is set. | yes | E05 (TASK-5.7) may store the position with the final hand and end the session later. | Require `endedAt` when present |
| A-3 | Ordinals use English suffix rules (1st, 2nd, 3rd, 4th...; 11th-13th take "th"). Tables are 2-10 seats, so only 1st-10th occur. | yes | Matches the AC texts. | Spell out ("third of six") |
| Q-1 (autopilot, auto-accepted) | Add an optional `finishingPosition` to the stored session record and report. This changes the persisted format. | yes | The position had to come from somewhere, and E05 will write it. The field is optional, so existing data stays valid. | Remove the field and derive the position elsewhere |
| Q-2 (autopilot, auto-accepted) | The tile is labelled "Result" with the value "3rd of 6". | yes | Matches the AC wording and the existing cash "Result" tile. | Change the label text in `reportView` |

## Clarifications and decisions
No questions went to the user. Q-1 and Q-2 were taken at the recommended option under autopilot (see the table).

## What was built
`SessionRecord` and `SessionReport` each gain an optional `finishingPosition`. It is valid only on sit-and-go data and must be a whole number from 1 to the player count.
- `src/table/session-record.ts`: `parseSessionRecord` rejects the field on cash records or outside 1..`config.players`.
- `src/table/session-report.ts`:
  - `sessionReport` copies the field for a sit-and-go.
  - `parseSessionReport` validates it.
  - New helpers `ordinal` and `finishingPositionText`.
  - `reportView` adds a `finish` tile (`Result` / `3rd of 6`) in place of the cash tiles.
- Tests: `tests/table/session-report-finish.acceptance.test.ts`, `tests/table/session-report-finish.test.ts`, `tests/ui/report-finish.acceptance.test.tsx`, `e2e/report-finish.spec.ts`.
- Docs: `docs/storage/reports.md` and `docs/storage/sessions.md` describe the field and its validation.
- No new dependencies, and nothing changed in engine, bots, advice or stats.
- Nothing writes the field yet. The sit-and-go flow (E05, TASK-5.7) will do that.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01, 02 | AC#1, AC#2 | Acceptance tests: 3rd of 6 and 1st of 9 | Pass | session-report-finish.acceptance.test.ts |
| SPEC-03 | AC#1, AC#2 | Report screen markup test | Pass | report-finish.acceptance.test.tsx |
| SPEC-04 | Ordinals | Unit test | Pass | session-report-finish.test.ts |
| SPEC-05, 06 | Validation | Unit tests: bad positions rejected, absent field unchanged | Pass | session-report-finish.test.ts |
| SPEC-07 | AC#1 | Playwright, Chromium and WebKit, axe, origin check | Pass | e2e/report-finish.spec.ts |
| SPEC-08 to 10 | DoD | Lint, typecheck, test and coverage gates, CI, docs | Pass | gates/build-1.json, gates/fix-2.json |

- Full e2e: 445 passed.
- CI run 46231991627 and Visual run 46231991579, both green on ca02ed20.
- Judge round 1: PASS, with no unproven AC or DoD items.
- Locked acceptance tests are the three `*finish*` acceptance files listed above.

## Review
Round 1: no blocking findings from the code or security reviewers. The security reviewer found nothing. Stored values are validated, the tile is rendered as React text, and there are no new dependencies or network calls.

### Non-blocking review notes (deliberately not fixed)
- NIT: `docs/storage/reports.md` around line 119 has an inline code span, `ordinal(position) of players`, wrapped across two lines. It renders correctly.

## How to try it
`npm test`, then `npm run e2e -- e2e/report-finish.spec.ts`. The e2e test seeds a stored sit-and-go report and opens it from Home through "Open session report".

## Run metrics
Questions asked: 0 · assumptions logged: 3 (plus Q-1 and Q-2 autopilot decisions) · review rounds: 1 · judge rounds: 1 · gate runs: 2 · escalations: 0 · changed lines: about 24 files, +4250/-54 (includes doit work artifacts).

## Known limitations and follow-ups
- `parseSessionRecord` still rejects sit-and-go records with 0-chip seats. That is already planned in TASK-5.7, which will also write `finishingPosition`. No new task is needed.
- Follow-ups: none.
- Not tracked (infra, below the value bar): none.

## Lessons for the factory (proposals — not applied)
None. The run had no send-backs or failures.
