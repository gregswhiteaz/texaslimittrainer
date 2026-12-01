---
id: doc-214
title: 'TASK-2.11: Choose Rapid or Realistic speed for the session'
type: other
created_date: '2026-11-29T07:29:00Z'
updated_date: '2026-11-29T07:29:00Z'
---
# TASK-2.11: Choose Rapid or Realistic speed for the session

Status: Done · Completed: 2026-11-29 · Epic: TASK-2 — Launch and set up a session · Milestone: m-2 · Requirements: REQ-011, REQ-012 · Branch: doit/TASK-2.11

## What was asked
As a learner, I want to choose the bot speed before the session starts. Game Config offers Rapid and Realistic. The field is always pre-filled from the Settings default speed (default Rapid), never from the last started session (REQ-012.3). The chosen speed reaches the table and is stored with the session. AC#7 (added from TASK-3.18): leaving mid-hand at Realistic finishes the hand without bot delay; this is now covered. Pacing itself belongs to TASK-3.13 and TASK-3.18. Spec: doit/TASK-2.11/spec.md.

## Assumptions made without asking — please review
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| D-1 / Q-1 | Speed is a two-option radio group (Rapid, Realistic) labelled "Speed", styled like Game type. This is user-visible UI. | yes | Matches the storyboard (Config.dc.html:51-56). | Change the markup in GameConfigScreen.tsx |
| D-2 / Q-2 | Five locked tests from earlier stories were amended (expected values only, no assertion dropped): TASK-2.1 home.acceptance, TASK-2.4 game-config-game-type, TASK-2.3 game-config-stake, TASK-2.10 game-config-prefill and e2e/last-config.spec.ts (the last also gained one `speed` locator helper line). | yes | The old read-only Speed row became radios, so the old expected values were stale. | git revert of those edits |
| A-1 | Game Config mounts only after both the settings and last-config launch reads have settled. Until then New game shows the existing empty busy screen. | yes | The screen reads its initial state once on mount. | Re-key the screen when settings land |
| A-2 | A failed or invalid settings read gives Rapid (App already falls back to DEFAULT_SETTINGS and logs). No new message. | yes | Existing behaviour. | Show an error |
| A-3 | The speed choice is kept nowhere except the started session. Cancel or Home discards it. | yes | REQ-012.3. | Keep it for the page load |
| A-4 | AC#4 and AC#5 are checked on every push with a paused clock over the first 10 bot actions. No wall-clock run. | yes | Same method as TASK-3.13 and TASK-3.18; speed checks are opt-in. | Add an opt-in real-time run |
| A-5 | Tests pick the non-default speed so they only pass if the clicked value reaches the session. | yes | Defaults alone would not prove it. | Use defaults only |
| A-6 | AC#7 is shown by the Session report appearing within 700 ms of fake time after Confirm (below the 800 ms Realistic minimum), with at least one bot action after the user's fold in the stored hand. "Before Home opens" is read as "before the session ends". | yes | Leaving the first hand shows the report, not Home. | Count each bot delay separately |

## Clarifications and decisions
No questions were put to the user (questions: 0). Q-1 and Q-2 above were auto-accepted under autopilot. Decisions D-3: `gameConfigDefaults(settings)` supplies the session defaults at the Settings default speed. D-4: Start game passes `{ ...config, speed }`.

## What was built
- `src/ui/config/GameConfigScreen.tsx`: Speed radio group (Rapid, Realistic, `name="speed"`) with its own state from `config.speed`. Start game passes the chosen speed.
- `src/table/settings.ts`: `gameConfigDefaults(settings)` returns the session defaults at the Settings default speed. It imports only `./session`.
- `src/ui/App.tsx`: mounts Game Config after both launch reads settle and passes `gameConfigDefaults(settings)`.
- Docs: `docs/storage/last-config.md` (Game Config starts at the Settings default, never the last record) and `docs/storage/settings.md` (read each time it opens; TASK-12.5 adds the control).
- `e2e/support/realistic-harness.tsx`: stale comment updated.
- Last config never held speed, so REQ-012.3 holds structurally. No new dependencies.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01, 02 | Only Rapid and Realistic offered; Rapid on first use; speed comes from config | tests/ui/game-config-speed.acceptance.test.tsx (2), e2e/speed-choice.spec.ts | Pass | Judge round 1 |
| SPEC-03 | Settings default beats last session | e2e/speed-choice.spec.ts | Pass | Judge round 1 |
| SPEC-04, 05 | Chosen speed reaches the table (first 10 bot actions metered, paused clock) | e2e/speed-choice.spec.ts | Pass | Mutation check: dropping `speed` from Start game failed 4 of 7 new e2e tests |
| SPEC-06 | New session's speed from `readSettings().defaultSpeed` | tests/table/game-config-defaults.test.ts | Pass | Judge round 1 |
| SPEC-07 | Leave at Realistic finishes with no delay (AC#7) | e2e/speed-choice.spec.ts | Pass | Judge round 1 |
| SPEC-08 | Unreadable settings give Rapid | e2e/speed-choice.spec.ts | Pass | Judge round 1 |
| SPEC-09 | Earlier tests pass with only Q-2 amendments | Full suites | Pass | Judge round 1 |
| SPEC-10 | Lint, typecheck, tests, coverage | `npm run lint`, `typecheck`, `npm test` | Pass | 1645 tests passed, 62 skipped; coverage held |
| SPEC-11 | CI green | GitHub Actions runs 46237480129 and 46237480123 on 7b36f68d | Pass | CI |
| SPEC-12 | Not-applicable DoD items | Judge | Pass | Judge round 1 |

- Full e2e: 461 passed, 21 skipped (opt-in slow group), Chromium and WebKit.
- Judge round 1: PASS, 12/12, no failed items, no blocking findings.
- Gates: build-1 and fix-2.

## Review
Round 1: no findings at any severity.

### Non-blocking review notes (deliberately not fixed)
None.

## How to try it
`npm run dev`, open New game, pick Rapid or Realistic under Speed and press Start game. Tests: `npm test`, `npx playwright test e2e/speed-choice.spec.ts`.

## Run metrics
Questions 0 · assumptions logged 6 (A-1 to A-6) plus 2 autopilot decisions (Q-1, Q-2) · review rounds 1 · judge rounds 1 · gate runs 2 · escalations 0 · changed lines about 4310 added, 29 removed (including doit artifacts; about 700 in source and tests).

## Known limitations and follow-ups
- No Settings control writes `defaultSpeed` yet; TASK-12.5 owns it. No new task needed.
- No wall-clock Rapid/Realistic run through Game Config (A-4, by design).
- No follow-ups to create.

## Lessons for the factory (proposals — not applied)
None. The run went through with no send-backs.
