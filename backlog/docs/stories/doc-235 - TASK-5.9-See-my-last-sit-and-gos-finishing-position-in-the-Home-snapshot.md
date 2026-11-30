---
id: doc-235
title: 'TASK-5.9: See my last sit-and-go''s finishing position in the Home snapshot'
type: other
created_date: '2026-11-30T07:42:00Z'
updated_date: '2026-11-30T07:42:00Z'
---
# TASK-5.9: See my last sit-and-go's finishing position in the Home snapshot

Status: Done · Completed: 2026-11-30 · Epic: TASK-5 — Play a sit-and-go · Milestone: m-2 · Requirements: REQ-003 (REQ-003.5) · Branch: doit/TASK-5.9

## What was asked
Home's "Last session" panel (TASK-2.16) already drops the stake and the BB/100 tile for a sit-and-go but showed no result. When the latest stored Session Report is a sit-and-go with a finishing position, the panel now shows it ("3rd of 6"), using the report's own text. Everything else on the panel is unchanged. Spec: doit/TASK-5.9/spec.md.

## Assumptions made without asking — please review
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| A-1 | The value is the report screen's own `finish` tile value (`reportView(report).tiles`), e.g. "3rd of 6". | yes | Same pattern TASK-2.16 uses for BB/100 and Major errors, so the panel equals the report by construction. | Call `finishingPositionText` directly (two call sites to keep in step). |
| A-2 | "Last session" stays "latest stored Session Report". A finished sit-and-go left via Home inside the 1.5 s end window has no report and is not shown; the previous ended session (or no panel) shows. | yes | REQ-003 says "ended"; no report means nothing to reopen. No behaviour change here. | End such sessions on Home load (separate story, see TASK-5.12). |
| A-3 | No CSS change. A long value ("10th of 10") wraps at its spaces in the existing 3-column grid instead of overflowing. | yes | The grid already holds three tiles for cash. | `white-space: nowrap` plus a smaller font for this tile. |
| A-4 | A sit-and-go report without `finishingPosition` shows no tile and no placeholder. | yes | Nothing true to show; matches the report screen. | Show "—". |
| D-1 | Show the position as a tile (key `finish`), not text appended to the line. | | Tiles hold session results; the panel renders tiles generically. | |
| D-2 | Tile order for sit-and-go: Hands, Result, Major errors /100 (the slot BB/100 has for cash). | | Keeps cash and sit-and-go panels parallel. | |

## Clarifications and decisions
- Q-1 (tile label), auto-accepted: "Result", the Session Report's own label for the same value (D-3 in the spec). Alternatives were "Finish" and "Finishing position". The state counters show 0 questions asked; the label is recorded in doit/TASK-5.9/qa.md.

## What was built
- `src/table/home-snapshot.ts` (the only production change, +12/-? lines): `SnapshotTile` gains key `finish` / label `Result`. `homeSnapshot` reads the `finish` tile from `reportView(report).tiles` and, when present, adds it after the BB/100 slot. It exists only for a sit-and-go with a stored position, so cash and position-less reports are unchanged.
- No change to `HomeScreen.tsx`, `App.tsx`, styles, report format, parser, stores or engine code. The panel already maps tiles to `<div data-tile=key><dt>label</dt><dd>value</dd></div>`.
- Tests added: `tests/table/home-snapshot-finish.test.ts` (unit), `tests/ui/home-snapshot-finish.acceptance.test.tsx` (render), `e2e/home-snapshot-finish.spec.ts` (Playwright, Chromium and WebKit, axe, same-origin requests).

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01 | Render shows position, no stake or BB/100 | render acceptance test | pass | judge round 1 |
| SPEC-02 | Browser: panel equals stored report, layout fits, axe, same-origin | Playwright | pass | judge round 1 |
| SPEC-03 | Later cash session replaces the sit-and-go | render test | pass | judge round 1 |
| SPEC-04 | Tile equals the report's own value (1st, 6th of 6, 2nd of 2, 10th of 10, old format) | unit | pass | judge round 1 |
| SPEC-05 | No tile without a position, never on cash | unit | pass | judge round 1 |
| SPEC-06 | Browser: later cash shows stake and BB/100, no finish | Playwright | pass | judge round 1 |
| SPEC-07 | Lint, typecheck, tests, coverage, headless boundary | `npm test` etc. | pass | gates/build-1.json |
| SPEC-08 | Golden spots and all Playwright tests | full run | pass | judge round 1 |
| SPEC-09 | CI green, doc published | CI, this doc | pass | judge verdict |
- Judge round 1: PASS 9/9, including real games in Chromium and WebKit; all 3 ACs and 12 DoD items checked; no blocking findings. One build gate run (PASS).

## Review
One round (code and security). No blocking findings. Security found no reachable issue: the only input is the stored report, already validated by `parseSessionReport`, and the value renders as React text.

### Non-blocking review notes (deliberately not fixed)
- NIT: `tests/table/home-snapshot-finish.test.ts:148` re-derives the top-leak expectation with the same expression the implementation uses; the literal is already pinned elsewhere in the file.
- NIT: SNG/CASH/LEAK_COUNTS fixtures are copied across the three new test files (existing helpers are locked); this is most of the line overage.

## How to try it
- `npm test` (unit and render), then the Playwright spec `e2e/home-snapshot-finish.spec.ts`.
- By hand: finish a sit-and-go, wait for the report, return to Home. The panel shows Hands, Result ("3rd of 6"), Major errors /100.

## Run metrics
Questions asked: 0 (Q-1 auto-accepted) · assumptions logged: 4 (A-1..A-4) plus decisions D-1..D-3 · review rounds: 1 · judge rounds: 1 · gate runs: 1 · escalations: 0 · changed lines: 492 (budget 320; gate warning only, from the copied fixtures) · files: 4.

## Known limitations and follow-ups
- [trainer] A finished sit-and-go left via Home within 1.5 s never gets a report, so it never shows on Home (A-2). Tracked as TASK-5.12 (end a finished sit-and-go that was left before its report opened).

### Not tracked
- NIT: redundant top-leak expectation in the unit test.
- NIT: fixtures copied across three test files (locked helpers; no failure caused).

## Lessons for the factory (proposals — not applied)
- The 320-line budget did not account for fixtures that must be copied when existing helpers are locked; the spec could estimate the budget with that in mind, or the locked-helper rule could allow a shared fixture file.
