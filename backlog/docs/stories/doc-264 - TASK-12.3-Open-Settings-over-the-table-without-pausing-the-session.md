---
id: doc-264
title: 'TASK-12.3: Open Settings over the table without pausing the session'
type: other
created_date: '2026-12-01T11:55:00Z'
updated_date: '2026-12-01T11:55:00Z'
---
# TASK-12.3: Open Settings over the table without pausing the session

Status: Done · Completed: 2026-12-01 · Epic: TASK-12 — Tune the trainer · Milestone: m-2 · Requirements: REQ-050 (050.5, 050.7, 050.8), REQ-057 (057.1, 057.2, 057.4), REQ-012.3 · Branch: doit/TASK-12.3

## What was asked
A Settings control on the Table header opens the Settings content (Play, Display, Your data, version) in a modal overlay above the table. The session is not paused or ended and the table stays mounted. While the overlay is open, play is frozen: bots don't act, the next-hand and sit-and-go-end waits are suspended with their remaining time kept, and the session clock stops. Closing resumes from the same point, and changes apply on the next render. Spec: doit/TASK-12.3/spec.md.

## Assumptions made without asking — please review
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| Q-1 | Header control is a 44x44 gear icon (inline SVG) named "Settings" via visually-hidden text, placed between Home and Leave table. (auto-accepted) | yes | A text button leaves 2 px at 1280 px with wide fonts and risks the locked one-row header checks. | Use a text button and rework header widths. |
| Q-2 | Overlay has an "Settings" heading and a "Close" button top right. Escape closes. Backdrop click does nothing. (auto-accepted) | yes | Matches the LeaveDialog pattern. | Close on backdrop click. |
| A-1 | Focus goes to the Close button on open. Escape closes. Backdrop click ignored. | yes | Same as LeaveDialog/EndSessionDialog. | Focus the heading. |
| A-2 | Section headings inside the overlay are h3 under the dialog's h2. The Settings screen keeps h2. | yes | Correct heading order. The screen's markup is pinned by locked tests. | h2 everywhere. |
| A-3 | The freeze also suspends the sit-and-go end wait (1.5 s) with the same remaining-time rule. | yes | Same timer as auto-deal. Firing it would navigate away from under the overlay. | Freeze only the next-hand wait. |
| A-4 | Bot speech bubbles keep their own expiry timers, so a bubble can vanish behind the overlay. | yes | Decoration, not table state. Avoids touching locked banter tests. | Freeze bubble timers. |
| A-5 | A failed settings save shows the same role="alert" inside the overlay. App clears the flag on each open. | yes | Same as the Settings screen (TASK-12.11). | No message. |
| A-6 | Overlay is a scrollable box, max 100vh-32px tall and min(560px, 100vw-32px) wide. At 1280x720 it may scroll a few px (693 vs 686 px). | yes | Later stories add controls, so a fixed non-scrolling height would break. | Tighter padding. |
| A-7 | Header control renders only when the Table gets `settingsOverlay` (App always passes it). Harness and existing renders are unchanged. | yes | Same rule as `onHome`. | Always render it. |

## Clarifications and decisions
- Q-1, Q-2 and the locked-test edits in D-6 were auto-accepted in autopilot (qa.md). The spec shows no user questions.
- D-6: locked TASK-2.15 tests extended, additions only: `tests/ui/screen-list.acceptance.test.ts` (adds `SettingsDialog`) and `e2e/play-money.spec.ts` (walks the overlay).
- D-3/D-4: freeze is a `frozen` option on `useTableSession` plus pure `holdWait`/`resumeDelay` that carry the remaining wait.
- Deviation: the Close button calls `dialog.close()` then `onClose()` directly. Under the paused clock Chromium delivered the `close` event 500 ms late, so play resumed late (a 1.5 s deal after closing). Escape still uses the `close` event. The second `onClose` is idempotent.
- Deviation: the spec (D-6) missed `tests/ui/play-money.test.ts`. 3 tests failed once SCREEN_LIST gained `settings-dialog`. The builder was blocked (blocked-1.json). The orchestrator approved a fixture-only addition (`SettingsDialog` in `UI_FILES` and the two dialog lists).
- Deviation: the harness build defines `__APP_VERSION__` (as vite.config.ts does). Without it 22 harness e2e tests failed to load.

## What was built
- `src/table/frozen-wait.ts` (new): pure `holdWait` / `resumeDelay`.
- `src/ui/settings/SettingsDialog.tsx` (new): modal `<dialog>` with heading, Close, alert, `SettingsContent` (h3) and a Tab wrap.
- `SettingsScreen.tsx`: exports `SettingsContent`. The screen's HTML is byte-identical (checked against HEAD).
- `Table.tsx` / `TableScreen.tsx`: gear control (only with `settingsOverlay`), open state, focus return, `clockTicking`.
- `useTableSession.ts`: `frozen` option. No deal or bot step. Done-step wait held and resumed. Clock paused. `useSessionClock.ts`: `paused` argument.
- `App.tsx`: passes `settingsOverlay`. `styles.css`: `.table-settings`, `.settings-dialog*`.
- Also: `e2e/support/screen-list.ts`, `e2e/support/table-harness-bundle.ts`, `tests/ui/table-copy.ts`, `docs/ui/navigation.md`, `docs/ui/play-money.md`.
- No storage change, no new dependency.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01, 14 | Overlay contents, save-failed alert | `tests/ui/settings-overlay.acceptance.test.tsx` | Pass | judge r1 |
| SPEC-02..10, 13 | Open/close, focus, freeze, resume, clock, Chromium + WebKit | `e2e/settings-overlay.spec.ts` | Pass | 9/9 per browser |
| SPEC-11 | Clock freeze | `tests/ui/session-clock-freeze.acceptance.test.tsx` | Pass | judge r1 |
| SPEC-12 | Remaining-wait rule | `tests/table/frozen-wait.test.ts` | Pass | judge r1 |
| SPEC-15, 16 | Locked tests and existing screens unchanged | `npm test`, full Playwright | Pass | judge r1 |
- `npm test`: 1934 passed, 69 skipped, 0 failed. Lint and typecheck pass. Full Playwright (Chromium + WebKit): 721 passed, 33 skipped, 0 failed.
- Gate build-1: PASS. Warnings: 1294 changed lines vs budget 1250, 21 files vs 20, and `table-harness-bundle.ts` outside the spec.
- Judge r1: PASS 16/16, no findings.

## Review
Round 1: 0 blocking findings. The security reviewer reported nothing.

### Non-blocking review notes (deliberately not fixed)
- NIT `src/ui/table/useTableSession.ts:796`: the sit-and-go end timer and the next-hand timer share one `setTimeout` whose body branches on `end !== null`. Naming the action before the timer would read more clearly.

## How to try it
`npm test`, then `npx playwright test e2e/settings-overlay.spec.ts`. In the app, start a table and use the gear in the header.

## Run metrics
Questions 0 asked (2 auto-accepted) · assumptions 7 (A-1..A-7) · review rounds 1 · judge rounds 1 · gate runs 1 · escalations 0 · blocked 1 · changed lines 1294.

## Known limitations and follow-ups
- Bubble timers keep running behind the overlay (A-4). The overlay may scroll a few px at 1280x720 (A-6).
- TASK-12.6 still has to wire `autoOpenReview`. TASK-12.4/12.6/12.7/12.9 add controls to `SettingsContent`.
- Candidate for Step 6a: none. The NIT is style only.

## Lessons for the factory (proposals — not applied)
- The spec's locked-test inventory (D-6) missed `tests/ui/play-money.test.ts`. The cause was a new entry in a shared registry (SCREEN_LIST) that other tests enumerate. Proposal: the spec step greps for every consumer of any registry it extends, then lists them. The same miss happened in TASK-13.3 (commit bac76b2c).
- The builder's edit to a locked file was refused, which cost a blocked round trip. Proposal: let the spec pre-authorise named fixture-only edits.
- The harness bundle needed a build define that the spec did not predict. Proposal: when a new import enters a harness-bundled module, the spec checks the bundle's defines.
