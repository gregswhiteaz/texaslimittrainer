---
id: doc-294
title: 'TASK-14.3: Card back defaults to Blue for new and older settings'
type: other
created_date: '2026-12-12T21:37:00Z'
updated_date: '2026-12-12T21:37:00Z'
---
# TASK-14.3: Card back defaults to Blue for new and older settings

Status: Done · Completed: 2026-12-12 · Epic: TASK-14 · Milestone: m-4 · Requirements: REQ-101.5, REQ-101.6, REQ-102.4 · Branch: doit/TASK-14.3

## What was asked
The stored settings record gains a card back field that defaults to Blue. A record saved before this change
(no field) must load as Blue and keep every other value instead of being rejected. Face-down cards read the stored
choice. There is no Settings control (TASK-14.2) and no Green/Red (TASK-14.5). Spec: doit/TASK-14.3/spec.md.

## Assumptions made without asking — please review
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| A-1 | Only an absent or `undefined` `cardBack` reads as `'blue'`. Any other value (`null`, `'green'`, `'purple'`, `7`) throws `RangeError('Invalid settings: cardBack')`, and App then falls back to `DEFAULT_SETTINGS`. | yes | Every other field is strict; tolerance is only what REQ-101.6 asks. | Treat any bad value as `'blue'` in `parseSettings`. |
| A-2 | `cardBack` is checked last, after the booleans. | yes | Matches the Fields table order. | Move the check. |
| A-3 | The choice reaches `CardBack` through `CardBackContext` provided at the App root, not a prop through Table. A `back` prop still overrides; the gallery keeps `back="logo"`. | yes | Mirrors `DeckColoursContext`; covers every face-down card. | Thread a prop. |
| A-4 | `cardBackOf(settings)` lives in `SettingsScreen.tsx` beside `deckColoursOf`; cards are Blue while the launch read is pending. | yes | Follows the existing pattern. | Move it. |
| A-5 | The e2e support mirrors of the v4 step and the `DEFAULTS` constants of specs that compare stored records gain `cardBack: 'blue'`. | yes | The app's migration now stores `{ ...DEFAULT_SETTINGS }`. | Relax the comparisons. |

## Clarifications and decisions
- Q-1 (stored format): auto-accepted the recommended option. Field `cardBack`, lower-case strings, this story accepts `'logo' | 'blue'`, default `'blue'`, missing reads as `'blue'`, no IndexedDB version bump.
- D-1: field name and values as in Q-1; TASK-14.5 widens the union.
- D-2: no DB version bump and no migration. Old records are not rewritten on read; they gain the field on the next settings save. Rollback never hits `VersionError`.
- D-3: `src/table/settings.ts` declares its own `CardBackSetting` type so `src/table` stays free of `src/ui` imports.

## What was built
- `src/table/settings.ts`: `CardBackSetting`, `Settings.cardBack`, `DEFAULT_SETTINGS.cardBack = 'blue'`, `parseSettings` rule.
- `src/ui/cards/PlayingCard.tsx`: `CardBackContext` (default `'blue'`); `CardBack` uses `back ?? context`.
- `src/ui/settings/SettingsScreen.tsx`: `cardBackOf(settings)`.
- `src/ui/App.tsx`: provides `CardBackContext` inside the DeckColours provider.
- `docs/storage/settings.md`: field row, missing-field rule, context note, tests list.
- New tests: `tests/storage/settings-card-back.test.ts`, `tests/ui/card-back-setting.acceptance.test.tsx`, `e2e/card-back-setting.spec.ts`, plus new cases in `tests/table/settings.test.ts`.
- 13 existing tests/fixtures owned by earlier stories (TASK-12.x) were unlocked and edited to add `cardBack: 'blue'` to typed Settings literals or expected stored records. No assertion was removed or weakened. One `toEqual` in `settings-store`/`persistent-storage` now expects `{ ...settings, cardBack: 'blue' }`.
- No new dependencies. Changed lines: 444 (budget 480).

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01 | AC#1 | `settings-card-back.test.ts` fresh install stores Blue | pass | judge round 1 |
| SPEC-02, 03 | AC#3 | `tests/table/settings.test.ts` missing field, invalid values, first-bad-field | pass | judge round 1 |
| SPEC-04 | AC#3 | old v6 record loads as Blue, unchanged on disk | pass | judge round 1 |
| SPEC-05 | AC#2 | Reset data turns Logo into Blue | pass | judge round 1 |
| SPEC-06, 07, 08 | AC#1, 2, 4 | UI acceptance: every face-down card follows the context; Logo is the v1.0.0 back; every `CardBack` reads the App root context | pass | judge round 1 |
| SPEC-09, 10 | AC#1, 3 | e2e: old record loads Blue, keeps values, no new network requests (Chromium and WebKit) | pass | judge round 1 |
| SPEC-11 | DoD | `npm run lint && npm run typecheck && npm test` | pass | gate fix-4 |
| SPEC-12 | DoD | `package.json` unchanged | pass | judge round 1 |
| SPEC-13 | DoD | Branch CI and Visual green; this doc published | pass | judge round 1 |

- `npm test`: 530 files passed, 12 skipped; 2075 tests passed, 69 skipped; lines 90.86%. Typecheck and lint clean.
- Full `npm run e2e` once had 1 failure (`e2e/crowded-result.spec.ts` layout poll timed out while a concurrent `npm test` loaded the machine); it was not related to this change and the later gate runs passed.
- Gate runs: 4 (build-1, fix-2, fix-3, fix-4); the last passed all 9 checks.
- Judge round 1: PASS on all 13 items, no findings.

## Review
No blocking findings. Code review: 1 NIT. Security review: none.

### Non-blocking review notes (deliberately not fixed)
- NIT `docs/storage/settings.md:50`: the Reading bullet carries the "no DB version bump ... extra fields are ignored" text on one long line; re-wrap it.

## How to try it
- `npm run typecheck && npm test`
- `npx playwright test e2e/card-back-setting.spec.ts`
- In the app, seed a 5-field settings record in IndexedDB and reload: face-down cards are Blue and other settings are kept.

## Run metrics
Questions 1 (auto-accepted) · assumptions logged 5 · review rounds 1 · judge rounds 1 · gate runs 4 · escalations 0 · sendbacks 0 · changed lines 444.

## Known limitations and follow-ups
- No Settings control yet (TASK-14.2) and no Green/Red (TASK-14.5); the user cannot change the card back in the UI.
- Old records stay 5-field on disk until the next settings save (D-2).
- No new follow-ups. `[trainer]` the NIT above could be fixed with TASK-14.2, which edits the same doc (owner: TASK-14.2).

## Lessons for the factory (proposals — not applied)
- A full `npm run e2e` run concurrent with `npm test` produced a load-induced layout-poll timeout. Proposal: have the build step run the two suites sequentially, never in parallel.
