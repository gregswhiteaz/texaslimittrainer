---
id: doc-245
title: 'TASK-5.6: See the level on Home''s Resume entry for a paused sit-and-go'
type: other
created_date: '2026-11-30T16:05:00Z'
updated_date: '2026-11-30T16:05:00Z'
---
# TASK-5.6: See the level on Home's Resume entry for a paused sit-and-go

Status: Done · Completed: 2026-11-30 · Epic: TASK-5 · Milestone: m-2 · Requirements: REQ-002 (REQ-002.4, REQ-002.6) · Branch: doit/TASK-5.6

## What was asked
Home's Resume session entry for a paused sit-and-go should show the level instead of the stake, for example
`Sit-and-go · 6 players · Level 3 · 24 hands · paused`. After hand 95 it should read `Level 10`. Cash subtitles stay as they were. Spec: doit/TASK-5.6/spec.md.

## Assumptions made without asking — please review
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| Q-1 | The level replaces the limits (no `40/80` alongside). Auto-accepted. | yes | REQ-002.6 says "instead of the stake"; TASK-5.4 planned for this. | Add the limits back in `resumeSummary`. |
| Q-2 | Last level reads plain `Level 10`, not `Level 10 (final)`. Auto-accepted. | yes | AC#2 wording; the Resume entry has no countdown to explain. | Append ` (final)` for level 10. |
| Q-3 | Two locked tests re-pinned (expected string only): `tests/table/resume.acceptance.test.ts` (TASK-2.6) and `tests/table/sit-and-go-levels.acceptance.test.ts` (TASK-5.4). Auto-accepted. | yes | They pinned the old limits subtitle. | Revert the one-line edits. |
| A-1 | Level shown is `sitAndGoLevel(handsPlayed + 1)`, the level of the next hand. The stored `record.level` is not read. | yes | Matches what `restoreSession` resumes at, so Resume and the resumed header agree. After hand 30 it reads Level 4. | Read `record.level`, or use the last completed hand's level. |
| A-2 | Trailing `· paused` is kept, as on the cash subtitle. | yes | One format for both game types. | Drop it for sit-and-go. |
| A-3 | The New-game confirm dialog shows the same text (same function), with no separate test. | yes | One summary everywhere. | Give the dialog its own format. |
| A-4 | No new layout check. The new subtitle is never longer than the old one. | yes | `Level 10` (8 chars) replaces 5-9 char limits. | Add a wide-font Playwright fit check. |

## Clarifications and decisions
Q-1 to Q-3 were auto-accepted at the recommended option (autopilot); see the table. Decisions: D-1 level replaces limits; D-2 plain `Level 10`; D-3 level derived from `handsPlayed`, not the stored field.

## What was built
- `src/table/table-view.ts` → `resumeSummary`: for a sit-and-go the third segment is `Level ${sitAndGoLevel(handsPlayed + 1)}`; cash still uses `limitsText`. Signature unchanged; doc comment updated. No storage or format change.
- `tests/table/resume-level.acceptance.test.ts` (new): SPEC-01..04.
- `e2e/sit-and-go-resume-level.spec.ts` (new): SPEC-05, Chromium and WebKit.
- `tests/table/resume.acceptance.test.ts`, `tests/table/sit-and-go-levels.acceptance.test.ts`: one expected string each re-pinned.
- `docs/storage/sessions.md:153`: now says a sit-and-go shows the level of the next hand instead of the limits (judge J-1-01).
- Changed lines: 149 of a 220 budget, 5 files.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01 | AC#1: Level 3, 24 hands, no stake | acceptance unit test | pass | resume-level.acceptance.test.ts |
| SPEC-02 | AC#2: Level 10 at hand 95, no `(final)` | acceptance unit test | pass | same file |
| SPEC-03 | Boundaries 0..150, stored `level` ignored | acceptance unit test | pass | same file |
| SPEC-04 | Cash unchanged | acceptance unit test | pass | same file |
| SPEC-05 | Home, resume and header agree in browser | Playwright, Chromium + WebKit | pass | e2e/sit-and-go-resume-level.spec.ts |
| SPEC-06 | Re-pins, lint, typecheck, tests, coverage, playtest | build gate | pass | gates/build-1.json |
| SPEC-07 | Docs | doc published, sessions.md updated | pass | this doc |

- Gate: `npm test`, `npm run lint`, `npm run typecheck` all exit 0. Coverage 90.74% statements, 91.86% branches, 91.09% lines overall.
- Judge round 1: PASS 7/7. The judge played real 2-player sit-and-gos in Chromium and WebKit to hand 12. Resume read `Sit-and-go · 2 players · Level 2 · 11 hands · paused`, the New-game confirm dialog showed the same text, and the resumed header matched.
- Judge finding J-1-01 (docs phase): `docs/storage/sessions.md:153` still said "plain chips". Fixed in this docs step.

## Review
One round (code and security), no blocking findings. Security: only `handsPlayed` (validated whole number) reaches the text via `sitAndGoLevel`; no new surface.

### Non-blocking review notes (deliberately not fixed)
- NIT `live-clock-header-race-margin` (`e2e/sit-and-go-resume-level.spec.ts:55`): step (c) runs on the real clock and relies on Hand #96 being on screen before the 1.5 s next-deal delay. Reviewer ran it 5x per browser, 10/10 passed. If it flakes, install the paused clock just before the resume click.

## How to try it
- `npx vitest run tests/table/resume-level.acceptance.test.ts`
- `npx playwright test e2e/sit-and-go-resume-level.spec.ts`
- Manually: start a sit-and-go, play past hand 10, go to Home via the menu, and read the Resume entry.

## Run metrics
Questions 3 (auto-accepted) · assumptions 4 (A-1..A-4) · review rounds 1 · judge rounds 1 · gate runs 1 · escalations 0 · changed lines 149.

## Known limitations and follow-ups
- No countdown ("n hands to next level") on the Resume entry (out of scope).
- No new follow-ups.

Not tracked: NIT `live-clock-header-race-margin` (passed 10/10; below the value bar).

## Lessons for the factory (proposals — not applied)
- The spec deferred `docs/storage/sessions.md` to the docs phase but the judge still flagged it. Proposal: have the build phase list docs lines that need editing in `changes.md` so the judge expects them.
