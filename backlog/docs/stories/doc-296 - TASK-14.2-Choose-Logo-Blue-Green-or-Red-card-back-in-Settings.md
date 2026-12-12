---
id: doc-296
title: 'TASK-14.2: Choose Logo, Blue, Green or Red card back in Settings'
type: other
created_date: '2026-12-12T23:16:00Z'
updated_date: '2026-12-12T23:16:00Z'
---
# TASK-14.2: Choose Logo, Blue, Green or Red card back in Settings

Status: Done (judge PASS, branch CI and Visual green) · Completed: 2026-12-12 · Epic: TASK-14 — Choose a card back · Milestone: m-4 · Requirements: REQ-101, REQ-102 · Branch: doit/TASK-14.2

## What was asked
A player can pick the card back from swatches in Settings. One radio group named "Card back" holds four swatches in the order Logo, Blue, Green, Red. Each swatch uses the same art as the table and is named with its choice. The choice saves at once and survives a reopen. Changing it from the in-session overlay applies from the next screen update. Every face-down card on every screen follows it and keeps the accessible name "Face-down card". The stored field, Blue default and Green/Red art already existed (TASK-14.1, 14.3, 14.5). Outline/check mark, touch size and keyboard checks belong to TASK-14.4. Spec: doit/TASK-14.2/spec.md.

## Assumptions made without asking — please review
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| A-1 | Each swatch is `<CardBack size="small" back={choice} />`, the 30 x 42 px half-size seat marker art. | yes | The table's only face-down card is that markup, so the swatch matches it exactly. | Use the standard 60 x 84 back. |
| A-2 | The swatch sits in `<span class="card-back-swatch" aria-hidden="true">`, so the radio's name is only the choice name. | yes | Otherwise the name would read "Face-down card Blue". | Strip role/label from the svg (loses the identical-markup property). |
| A-3 | `CardBackSwatch` is exported from `src/ui/cards/PlayingCard.tsx`. | yes | The locked scan in card-back-setting.acceptance exempts `src/ui/cards` and rejects `back=` elsewhere. | Move to a new file `CardBackSwatch.tsx`. |
| A-4 | Radios use `name="card-back"`, value = stored string, disabled while settings load, `checked` = `cardBackOf(settings) === value`. | yes | Same pattern as Deck colours. | — |
| A-5 | In the all-screens sweep, a "face-down card" is `svg[data-card="back"]` outside `.card-back-swatch`. The swatches are previews of all four backs. | yes | The picker must show all four by design. | Give swatches no `data-card`. |
| A-6 | One e2e journey: Red from the Settings screen, Green from the overlay. Logo and Blue across all screens are covered in the component test. | yes | Lean CI. | Parametrise the e2e over all four backs. |
| A-7 | "Closed and reopened" is `page.reload()` in the same browser context. | yes | Same as earlier persistence stories. | Open a new page in the context. |

## Clarifications and decisions
Autopilot; no user was asked. Both questions were auto-accepted with the recommended option. They are user-visible, so please review them.
- Q-1 Swatch label and layout: auto-accepted option A. Each choice is a row item like the other Settings radios: native radio, half-size card back, then the visible name. It wraps to two rows on a phone. Alternatives were the back above its name with a hidden radio, or no visible text.
- Q-2 Placement: auto-accepted option A. The group sits in the Display section, directly after Deck colours. Alternatives were last in Display, or its own section.
- Deviation blocked-1: locked `tests/ui/settings-overlay.acceptance.test.tsx` (TASK-12.3) counted 7 inputs in the loading overlay. It was unlocked and re-pinned to 11 (the four new disabled radios), as TASK-12.6/12.7/12.8 did. The file budget became 8.
- Deviation blocked-2: locked `e2e/settings.spec.ts` pinned the Settings control list and Tab order. Both were re-pinned. The list gains Logo, Blue, Green, Red after Four-colour. The Tab order gains "Blue", the checked radio on a fresh install (the default is Blue, not Logo). The judge found no assertion dropped.

## What was built
- `src/ui/settings/SettingsScreen.tsx`: `withCardBack`, `CARD_BACK_LABELS` and the "Card back" fieldset of four native radios, ordered by `CARD_BACKS`. It is in the shared `SettingsContent`, so the Settings screen and the in-session overlay both get it. Saving goes through the existing `changeSettings` and `createSettingsSaver` (immediate, no Save step). The existing `CardBackContext` applies the choice to every face-down card, so no table code changed.
- `src/ui/cards/PlayingCard.tsx`: new `CardBackSwatch` (aria-hidden wrapper around the small `CardBack`).
- `src/ui/styles.css`: `.card-back-swatch` rules so the swatch sits in the `.settings-choice` label row.
- `docs/ui/navigation.md`, `docs/storage/settings.md`: the new group and the tests.
- Tests: `tests/ui/card-back-picker.acceptance.test.tsx` (6 tests), `e2e/card-back-picker.spec.ts` (1 journey, Chromium and WebKit), plus the two re-pins above.
- No new dependency or `package.json` change. Diff: 9 files, +463/-7 lines in src, tests, e2e and docs.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01 | AC#1 | acceptance: four named swatches in order, one checked | pass | card-back-picker.acceptance |
| SPEC-02 | AC#2 | acceptance: swatch art equals the table's art | pass | same |
| SPEC-03 | AC#3 | acceptance: Blue checked on fresh install and while loading | pass | same |
| SPEC-04 | AC#4 | acceptance: selecting hands over the new record at once | pass | same |
| SPEC-05 | AC#7 | acceptance: every face-down card follows each chosen back | pass | same |
| SPEC-06 | AC#8 | acceptance: name stays "Face-down card" | pass | same |
| SPEC-07 | AC#1,3-8, DoD#4,5 | e2e journey: save at once, survive reload, apply from overlay | pass | e2e/card-back-picker.spec.ts |
| SPEC-08 | DoD#1-3 | `npm run lint && npm run typecheck && npm test` | pass | 2086 tests passed, 69 skipped (532 files) |
| SPEC-09 | DoD#4 | a11y sweep e2e | pass | build-log |
| SPEC-10 | DoD#5,6 | `git diff --stat main -- package.json` empty | pass | judge round 1 |
| SPEC-11 | DoD#7,8 | branch CI green, doc published | pass | CI and Visual green |

- Full e2e after the re-pins: 885 passed, 47 skipped, 0 failed (4.2 min), including the 44x44 touch loop over the new radios.
- Gate runs: 5 (build-1, build-2, fix-3, fix-4, fix-5).
- Judge round 1: PASS on all 11 items, no blocking findings, no AC or DoD unproven.

## Review
Code review: no blocking findings. Security review: skipped. No send-backs.

### Non-blocking review notes (deliberately not fixed)
- NIT: `CARD_BACK_LABELS` (SettingsScreen.tsx:99) is exported but only used in that file. Dropping the export is optional.

## How to try it
- `npm test` and `npm run e2e -- e2e/card-back-picker.spec.ts`
- Run the app, open Settings, Display, and pick a Card back. Reload to see it persist. Open the Settings overlay during a hand to see the table change on the next update.

## Run metrics
Questions: 2 (both auto-accepted) · assumptions logged: 7 (state.json counters read 0) · review rounds: 1 · judge rounds: 1 · gate runs: 5 · escalations: 0 · send-backs: 0 · changed lines: +463/-7 across 9 files.

## Known limitations and follow-ups
- The visible outline/check mark, touch sizing and keyboard checks are TASK-14.4. They are already scheduled and not repeated here.
- [trainer] Optional: drop the unused `export` on `CARD_BACK_LABELS` in `src/ui/settings/SettingsScreen.tsx` (NIT). It's below the value bar, so no task is needed.

Not tracked (infra, below the value bar): two gate runs overlapped with the builder's own background `npm test` or e2e run. Once this caused a coverage-dir lock collision, and once heavy engine tests timed out under load. A clean rerun passed, so no real failure.

## Lessons for the factory (proposals — not applied)
- The spec forbade editing earlier locked tests, but adding any Settings control necessarily breaks hard-coded input counts and Tab-order lists. This cost two blocked rounds. Proposal: when a spec adds a control to a shared screen, have the spec stage grep the locked tests for hard-coded counts and control lists (settings-overlay, settings.spec) and pre-list them as planned re-pins.
- The builder's fix runs overlapped the orchestrator's gate runs and caused a lock collision and timeouts. Proposal: tell the builder not to run background `npm test` or e2e while a gate may run.
- state.json shows `questions: 0` and `assumptions: 0`, although Q-1/Q-2 and A-1..A-7 exist. Proposal: have the counters read from qa.md and the spec table.
