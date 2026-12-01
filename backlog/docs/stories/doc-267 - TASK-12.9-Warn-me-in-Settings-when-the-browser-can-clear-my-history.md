---
id: doc-267
title: 'TASK-12.9: Warn me in Settings when the browser can clear my history'
type: other
created_date: '2026-12-01T19:44:00Z'
updated_date: '2026-12-01T19:44:00Z'
---
# TASK-12.9: Warn me in Settings when the browser can clear my history

Status: Done · Completed: 2026-12-01 · Epic: TASK-12 — Tune the trainer · Milestone: m-2 · Requirements: REQ-053.3, REQ-057.1 · Branch: doit/TASK-12.9

## What was asked
TASK-13.2 already asks the browser for persistent storage on first launch and records the answer in the IndexedDB `meta` store. Nothing read it. When the record says "not granted" (or nothing valid is recorded), the "Your data" section of Settings must show one line saying the browser can clear the history when storage runs low. When granted, no warning. It appears on the Settings screen (from Home) and in the Settings overlay over the Table. Tests set the recorded flag directly. Spec: doit/TASK-12.9/spec.md.

## Assumptions made without asking — please review
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| A-1 | `null` from `readPersistentStorage()` (nothing asked yet, write failed, invalid record) shows the warning like `false`. A rejected read is logged (`Persistent storage could not be checked`) and also shows it. | yes | Recommended by TASK-13.2; unknown protection is not protection. | Hide the warning for `null` / a failed read. |
| A-2 | The record is read each time Settings opens (Home to Settings, and the overlay's `onOpen`), not once at launch. Nothing shows until the first read settles; later opens keep the previous result until the new read settles. | yes | The launch request is unawaited and can race a launch-time read. One IndexedDB `get` per open is always current and avoids flicker. | Read once at launch; reset to "unknown" on each open. |
| A-3 | Plain `<p class="settings-storage-warning">` after the Your data paragraph: no `role`, not focusable, no icon. | yes | A standing condition, not an event. `role="alert"` and `.settings-error` are pinned to the save-failed message by a locked test, and a non-focusable paragraph leaves locked Tab-order tests unchanged. | `role="status"`; place before Play section. |
| A-4 | The read result lives in App state, not in the `Settings` record. | yes | It is not a user setting and is never written here; `readPersistentStorage()` is the one accessor. | Add it to `Settings`. |
| A-5 | The e2e waits for TASK-13.2's launch request to store its record, then puts `{ granted: false/true }` under `'persistentStorage'` in `meta`, then opens Settings. | yes | Matches "tests set the recorded flag directly"; the launch request never overwrites an existing record. | Stub `StorageManager.prototype.persist`. |
| A-6 | "One line" is measured as exactly 1 distinct line top over a `Range` of the text, no horizontal overflow, and inside its section; on the screen and in the overlay, default and wide-font stand-in. | yes | Dry-run in Chromium and WebKit; a `white-space: nowrap` cheat fails the overflow check. | Compare height to a one-line reference element. |

## Clarifications and decisions
- Q-1 (warning text and colour), auto-accepted under autopilot (recommended option), listed here for review: `This browser can clear your history if it runs low on storage.` in amber `#ffb44c` (about 9.6:1 on `#1a1d22`; 425 px with the wide font, inside the overlay's 462 px). Alternatives not taken: "Your browser may clear this history if storage runs low.", the story's "...under storage pressure.", default text colour.
- D-1 records the text and look above (14 px, like the other Your data text).

## What was built
A pure helper `showsStorageWarning(recorded)` maps `true` and `undefined` to no warning, `false` and `null` to warning. App reads `readPersistentStorage()` on Home to Settings and on the overlay's `onOpen`, keeps the result in state, and passes a `storageWarning` boolean down. A failed read is caught, logged and treated as `null` (warning).
- `src/ui/settings/SettingsScreen.tsx` — helper, optional `storageWarning` prop, renders the paragraph at the end of Your data.
- `src/ui/settings/SettingsDialog.tsx` — optional `storageWarning` on overlay options/props, passed to `SettingsContent`.
- `src/ui/table/Table.tsx` — one-line pass-through of the prop (no state, no timer).
- `src/ui/App.tsx` — `persistentStorage` state and `checkPersistentStorage()`.
- `src/ui/styles.css` — `.settings-storage-warning` (amber).
- `docs/ui/navigation.md`, `docs/storage/persistent-storage.md` — describe the warning and the read.
- New tests: `tests/ui/storage-warning.test.ts` (unit), `tests/ui/storage-warning.acceptance.test.tsx` (markup), `e2e/storage-warning.spec.ts` (Playwright).
No storage, engine or locked-test files changed; no new dependencies.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01 | Warning when not granted/invalid/null/read fails (screen) | e2e, Chromium + WebKit; holdout | PASS | null step starts from a settled no-warning state; invalid record, forced read failure, reload |
| SPEC-02 | No warning when granted | e2e; holdout | PASS | count 0, still 0 after 500 ms, fresh context |
| SPEC-03 | Same warning in the overlay | e2e; holdout | PASS | re-read on each open; none on Table |
| SPEC-04 | One line at 1280x720, default and wide fonts | e2e | PASS | Range line-top count, overflow, containment |
| SPEC-05 | Markup placement, no alert role | vitest acceptance | PASS | exact text once, last in Your data |
| SPEC-06 | Truth table of helper | vitest unit | PASS | all four mappings |
| SPEC-07 | Existing Settings behaviour unchanged | locked Playwright + vitest specs | PASS | none differ from main |
| SPEC-08 | Lint, typecheck, tests, no locked/storage file edits | npm run lint / typecheck / test; CI | PASS | CI run 46728180952 green on 2e10eff9 |
| SPEC-09 | Docs updated | grep | PASS | navigation.md, persistent-storage.md |

- `npm test`: 1943 passed, 0 failed (69 skipped); coverage thresholds held (lines 413/420 scope budget, 10/10 files). Related Playwright (storage-warning plus all locked Settings specs and realistic-pace, speed-choice, table-speed), Chromium and WebKit: 105 passed, 3 pre-existing conditional skips.
- End-to-end on the built preview matched the spec; amber colour computed as rgb(255,180,76).
- Gate runs: build-1 PASS (402 changed lines), fix-2 PASS (413 lines, 10 files). Integrity check clean. Locked-test edits: none (only the new e2e file was unlocked for strengthening in round 1).
- Judge round 1: PASS on all 9 items, no findings.

## Review
Round 1 code review: 1 MAJOR, 1 MINOR. Security: clean in both rounds. Round 2 code review: clean.
- MAJOR `e2e/storage-warning.spec.ts:null-step-passes-on-stale-state` — the deleted-record step passed on the previous read's stale `false`, so mapping null to "no warning" would not have failed it. Fixed: the step now starts from a settled `{ granted: true }` no-warning state, then deletes the record. Mutation `v ?? true` in App now fails it (builder-confirmed).

### Non-blocking review notes (deliberately not fixed)
- MINOR `e2e/storage-warning.spec.ts:fresh-granted-check-before-read-settles` — the fresh-context granted check could pass before the read settled. This was in fact also fixed in round 1 (500 ms wait and re-check); round 2 confirmed. No NIT findings.

## How to try it
- `npm run build && npm run preview`; in devtools set IndexedDB `meta` key `persistentStorage` to `{ granted: false }`, open Settings from Home: the amber line shows at the end of Your data. Set `{ granted: true }` and reopen: gone.
- `npx playwright test e2e/storage-warning.spec.ts` and `npx vitest run tests/ui/storage-warning`.

## Run metrics
Questions 1 (auto-accepted) · assumptions 6 · review rounds 2 · judge rounds 1 · gate runs 2 · escalations 0 · changed lines 413 (10 files).

## Known limitations and follow-ups
Trackable follow-ups: none.

Not tracked (below the value bar):
- A rejected read is mapped to a warning by code but has only an e2e forced-failure check, no separate unit test of `checkPersistentStorage`; judge holdout covered it.
- The warning reflects the record at open time; it does not update while Settings stays open (a grant mid-session shows on the next open).

## Lessons for the factory (proposals — not applied)
- The round-1 MAJOR was an e2e step that started from the state it asserted (stale value). Proposal: add to the test-writer guidance "each state-transition assertion must start from the opposite state and re-check after the async read settles", so the builder catches it before review.
