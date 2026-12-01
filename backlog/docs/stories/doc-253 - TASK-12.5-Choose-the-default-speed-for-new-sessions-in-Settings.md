---
id: doc-253
title: 'TASK-12.5: Choose the default speed for new sessions in Settings'
type: other
created_date: '2026-11-30T23:06:00Z'
updated_date: '2026-11-30T23:06:00Z'
---
# TASK-12.5: Choose the default speed for new sessions in Settings

Status: Done · Completed: 2026-11-30 · Epic: TASK-12 — Tune the trainer · Milestone: m-2 · Requirements: REQ-050.1, REQ-050.5, REQ-012.3 · Branch: doit/TASK-12.5

## What was asked
The Settings screen's Play section gets a "Default speed" choice, Rapid or Realistic (Rapid on a fresh install). A change is saved at once and read back at launch. New games open Game Config at that speed. A running or paused session keeps its own speed. The story also asks for the first component test that fires real change events on the Settings controls (the TASK-12.2 follow-up). Spec: doit/TASK-12.5/spec.md.

## Assumptions made without asking — please review
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| Q-1 | **New dev dependency** `happy-dom` 21.0.4, exact-pinned, MIT, published 2026-10-20, dev-only. One test file uses it. The security review found 6 transitive dev packages, no install scripts, no reach into `src`. | yes | The event test needs a DOM environment, and happy-dom is already an optional peer of Vitest 5.1.0. | Remove it and rewrite the event test (e.g. with `jsdom`). |
| Q-2 | Control layout: a "Default speed" fieldset with Rapid / Realistic radios, side by side, each input 44x44, first in Play. | yes | Matches the storyboard. | Change `SettingsScreen.tsx` and `.settings-choice` CSS. |
| Q-3 | AC#4 is verified through Home, Settings and Resume, because the in-table Settings overlay doesn't exist yet (TASK-12.3). | yes | The overlay is not a dependency. The overlay path was added as an AC on TASK-12.3. | Re-check once TASK-12.3 ships. |
| Q-4 | Locked tests re-pinned: `e2e/settings.spec.ts` (TASK-12.1, 12.2, 12.10) and `tests/ui/opponent-styles.acceptance.test.tsx` (TASK-12.2). | no (done) | Control list and Tab walk gain the radios. The checkbox test counts `<input type="checkbox"`. The 44x44, native-element and keyboard checks are unchanged. | Revert those lines. |
| A-1 | While settings load, or without `onSettingsChange`, both radios are disabled and show Rapid. `withDefaultSpeed(undefined, …)` returns `undefined`. | yes | Same guard as the checkbox. It stops defaults from overwriting the stored record. | Hide the radios until loaded. |
| A-2 | Radio group name `default-speed`, values `rapid` / `realistic`. | yes | Avoids clashing with Game Config (`speed`) and the table header (`table-speed`). | Rename. |
| A-3 | In e2e, "relaunch" means a new page in the same browser context (same IndexedDB). | yes | Closer to a relaunch than `reload()`. | Use `page.reload()`. |
| A-4 | The "validated write API" is the existing `writeSettings`. No new write API. A new unit test pins the round trip and the rejection. | yes | TASK-12.2 already added it. | Add `writeDefaultSpeed`. |
| A-5 | A failed save of the speed uses the existing revert-and-message path, with no speed-specific test. | yes | The saver is field-agnostic and covered by `e2e/settings-save-failed.spec.ts`. | Add a speed-specific e2e. |
| A-6 | Only the new event test runs in happy-dom (per-file docblock). `vite.config.ts` stays on `node`. | yes | The 1400+ other tests stay unchanged and fast. | Global switch. |
| A-7 | Layout check at 1280x720, default fonts and a wide-font stand-in: both labels on one row, no overflow. | yes | Standing rule, copied from `hint-labels`. | Default fonts only. |

## Clarifications and decisions
Q-1 to Q-4 were auto-accepted at the recommended option (autopilot). Decisions from the spec:
- D-1/D-2: native radios in a `<fieldset>` with legend "Default speed", directly after the Play h2, no helper text, no pill border.
- D-3: happy-dom over jsdom (lighter).
- D-4: the locked-test edits above. A native radio group is one Tab stop, so the Tab walk is `['← Home', 'Rapid', 'Show opponent styles at the table']`.
- D-5: AC#4 is verified through the existing Home, Settings and Resume path.

## What was built
Game Config already opened at `settings.defaultSpeed` (TASK-2.11), and no stored-record, `App.tsx` or Game Config change was needed. Only the control and its tests were added.
- `src/ui/settings/SettingsScreen.tsx` — exported `withDefaultSpeed(settings, speed)` helper and the Default speed fieldset.
- `src/ui/styles.css` — `.settings-choice` rules.
- `package.json`, `package-lock.json` — `happy-dom` 21.0.4 dev dependency.
- `tests/ui/default-speed.acceptance.test.tsx` — markup, defaults, loading state, helper.
- `tests/ui/settings-events.acceptance.test.tsx` — real click events through `createRoot` + `act` in happy-dom.
- `tests/storage/settings-default-speed.test.ts` — `defaultSpeed` round trip and rejection via `writeSettings`.
- `e2e/default-speed.spec.ts` — fresh install, axe, origins, Game Config default vs last session, relaunch, paused session, keyboard, layout.
- `e2e/settings.spec.ts`, `tests/ui/opponent-styles.acceptance.test.tsx` — locked re-pins (Q-4).
- `docs/storage/settings.md`, `docs/ui/navigation.md` — docs.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01..13 | All 7 ACs and 12 DoD items | Unit, component and e2e tests (Chromium and WebKit), plus the judge run in the built app | 13/13 pass | `judge/verdict-1.json` (PASS, nothing unproven) |
- Judge exercised in the built app, in Chromium and WebKit: a fresh install shows Rapid; Realistic survives a relaunch; New game uses the default; a paused session keeps its own speed in both directions; tampered stored values fall back to the defaults.
- Full e2e run: 643 passed.
- Gates: build run 1 failed only because it ran at the same time as the builder's full e2e run. The rerun on its own (build-2) passed.
- The builder checked four mutations (no `disabled`, defaults fallback, `DEFAULT_SETTINGS` base, constant `checked`). Each made a test fail.
- Judge rounds: 1, passed first time.

## Review
One round (code and security), no findings at any severity. Review confirmed the locked edits match spec §5 exactly, and that happy-dom is only referenced by the one test docblock.

### Non-blocking review notes (deliberately not fixed)
None.

## How to try it
- `npm test` for unit and component tests.
- `npx playwright test e2e/default-speed.spec.ts e2e/settings.spec.ts` for the e2e specs.
- In the app: Home → Settings → Play → Default speed, then start a New game.

## Run metrics
Questions 4 (auto-accepted) · assumptions logged 7 (A-1 to A-7) · review rounds 1 · judge rounds 1 · gate runs 2 (1 fail from concurrency, 1 pass) · escalations 0 · changed lines 633 at gate 1 (budget 750).

## Known limitations and follow-ups
- AC#4 is not yet verified through the in-table Settings overlay. TASK-12.3 now has the AC for it.
- No other follow-ups.

## Lessons for the factory (proposals — not applied)
- [infra] The gate ran while the builder's full e2e run was still going, and failed on the shared load. It would plausibly cause real failures again. Proposal: the build gate should refuse to start, or wait, while another e2e run for the same task is active. The build agent should not run the gate concurrently.
