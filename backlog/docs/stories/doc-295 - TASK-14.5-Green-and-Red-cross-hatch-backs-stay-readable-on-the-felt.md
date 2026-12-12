---
id: doc-295
title: 'TASK-14.5: Green and Red cross-hatch backs stay readable on the felt'
type: other
created_date: '2026-12-12T22:14:00Z'
updated_date: '2026-12-12T22:14:00Z'
---
# TASK-14.5: Green and Red cross-hatch backs stay readable on the felt

Status: Done · Completed: 2026-12-12 · Epic: TASK-14 — Choose a card back · Milestone: m-4 · Requirements: REQ-102 (REQ-102.1, .2, .3, .7, .8) · Branch: doit/TASK-14.5

## What was asked
A player can have the cross-hatch card back in Green or Red as well as Blue. Both use exactly the Blue lattice (white border on all four sides, diagonal diamond lattice of lighter lines, 10 diamonds across, mirror symmetric). Only the colours change. The white border keeps at least 3:1 contrast against the felt, including Green on the green felt. The art is inline vector, with no image request. It shows when the stored Card back is Green or Red. The Settings picker is TASK-14.2 and is not part of this story. Spec: doit/TASK-14.5/spec.md.

## Assumptions made without asking — please review
Colours (auto-accepted in autopilot, user-visible, please review first):
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| Q-1 | Green back: field `#14532D`, lattice lines `#86C99A`. Lines are 4.70:1 against the field. The field is darker and bluer than the felt `#2f6b4f`. Alternatives: `#0F5132`/`#8FD3A8`, a teal green. | yes | Recommended option, auto-accepted. | Change the `green` entry in `LATTICE_COLOURS` (`src/ui/cards/card-art.ts`). Re-run the Visual workflow with update=true. |
| Q-2 | Red back: field `#9E1B24`, lattice lines `#EE9AA0`. Lines are 3.70:1 against the field, close to Blue's 3.62:1. It stays distinct from the logo frame `#D7262E`. Alternatives: `#A3222B`/`#F0A0A5`, burgundy `#7A1220`/`#E39AA6`. | yes | Recommended option, auto-accepted. | Change the `red` entry in `LATTICE_COLOURS`. Update the Visual baselines. |

Spec assumptions:
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| A-1 | Stored values are lowercase `'green'` and `'red'`, and `data-back` shows the same string. | yes | Matches `'logo'`/`'blue'` and `docs/storage/settings.md`. | Rename the values and the parse list. |
| A-2 | One e2e journey, Green only (the hard case on green felt). Red is covered in the component acceptance test. | yes | At most one e2e journey in lean CI. The rendering path is the same for both colours. | Parametrise the e2e over both colours. |
| A-3 | Gallery gets `card-back-green` and `card-back-red` sections (standard and small back on felt), each with its own visual baselines. | yes | Matches the TASK-14.1 pattern. | Merge into one section. |
| A-4 | Builder committed 4 darwin baselines. The orchestrator committed 4 Linux baselines from Visual run 49031883291 (update=true). | yes | Linux pixels can't be made on macOS. | Regenerate through the Visual workflow. |
| A-5 | A Green/Red record opened by an older build (TASK-14.3 or earlier) is invalid there. Not handled. | yes | The app ships as one GitHub Pages build. | Add an alias field (no real case). |

## Clarifications and decisions
- Q-1 and Q-2: colours, auto-accepted (see above). Questions asked in the run: 0 (state.json); the two colour questions were answered by autopilot.
- D-3: `parseSettings` checks `cardBack` against `CARD_BACKS = ['logo','blue','green','red'] as const`. `CardBackSetting` is derived from it. TASK-14.2 can reuse the list for picker order.
- D-4: "only colours differ" is proved by comparing whole markup with colours and `data-back` replaced by placeholders, not only the path.

## What was built
Only the colour sets and the stored-value check were added. `CardBack` in `PlayingCard.tsx` already looked up `LATTICE_COLOURS[choice]`, so no rendering logic changed.
- `src/ui/cards/card-art.ts`: `LatticeBack = 'blue' | 'green' | 'red'`; `LATTICE_COLOURS` gains the green and red sets.
- `src/table/settings.ts`: `CARD_BACKS`, derived `CardBackSetting`, `parseSettings` accepts the four values. Others still throw `RangeError('Invalid settings: cardBack')`. A missing value still reads as Blue.
- `docs/storage/settings.md`: the four values.
- `e2e/support/card-gallery.tsx`, `e2e/cards.visual.spec.ts`: two new gallery sections and snapshots. 4 darwin and 4 Linux baselines added. No existing baseline changed.
- Tests: `tests/ui/card-back-colours.acceptance.test.tsx` (new), `e2e/card-back-colours.spec.ts` (new), `tests/table/settings.test.ts` (green/red moved from the reject list to the accept list; `'GREEN'` and `'purple'` added to reject).
- No Settings control yet: set `cardBack` in the stored record to try it. No new dependency, no `package.json` change, no migration.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01 | AC#1 | Acceptance: every face-down card at PREFLOP, FLOP_BET, TEN_SEAT_FLOP has the white border, field, lighter lattice | Pass | tests/ui/card-back-colours.acceptance.test.tsx |
| SPEC-02 | AC#2 | Markup identical for Blue/Green/Red once colours are masked; 10 diamonds across; segments inside the field | Pass | same file |
| SPEC-03 | AC#3 | Left-right and top-bottom mirror equal | Pass | same file |
| SPEC-04 | AC#4 | White border vs felt `#2f6b4f`, rail, seat box all >= 3:1 (felt 6.29:1); border vs field >= 3:1 | Pass | same file |
| SPEC-05 | AC#5 | No image/href/url/text in the markup; role and label kept | Pass | same file |
| SPEC-06 | AC#1, AC#5 | e2e: stored Green, hand dealt, no image request except the home logo, axe clean (Chromium and WebKit) | Pass | e2e/card-back-colours.spec.ts |
| SPEC-07 | AC#1 | Unit: green/red accepted, other values rejected | Pass | tests/table/settings.test.ts |
| SPEC-08 | AC#2, AC#3 | Visual baselines (darwin from builder, Linux from Visual run 49031883291) | Pass | e2e/cards.visual.spec.ts |
| SPEC-09 | DoD#2, #3 | `npm run lint && npm run typecheck && npm test`: 531 files / 2080 tests passed (12 / 69 skipped); coverage 90.86% lines, thresholds held | Pass | judge/round-1.json |
| SPEC-10 | DoD#6 | `package.json` unchanged; no slow-test gate | Pass | gates/build-1.json |
| SPEC-11 | DoD#7, #8 | CI and Visual green on the branch; this doc published | Pass (Visual run 49031883291 for baselines) | gh runs; this doc |

- Build gate 1: PASS, 359 changed lines. Full e2e in the builder run: 883 passed / 47 skipped.
- Judge round 1: PASS on all 11 SPEC items, no failures and no blocking findings. The judge also ran its own Red and Green stored-record check in both browsers and found the right `data-back`, field, stroke and white border, no console errors, and an unchanged stored record. table.visual and table-art specs also passed (18/18).

## Review
Code review and security review, round 1: no findings. Security note: `parseSettings` validates against a fixed allow-list, so a stored value never indexes `LATTICE_COLOURS` unvalidated. `__proto__` and `constructor` are rejected.

### Non-blocking review notes (deliberately not fixed)
None.

## How to try it
- `npm run e2e -- e2e/card-back-colours.spec.ts e2e/card-back-setting.spec.ts e2e/cards.visual.spec.ts`
- Manually: `npm run dev`, set `cardBack` to `'green'` or `'red'` in the IndexedDB `settings` record, reload and start a game.

## Run metrics
Questions asked 0 (2 colour questions auto-accepted) · assumptions logged 5 (A-1..A-5) · review rounds 1 · judge rounds 1 · gate runs 1 · escalations 0 · sendbacks 0 · changed lines 359 (budget 360, files 12 plus 4 Linux PNGs against a budget of 16).

## Known limitations and follow-ups
- No way to choose Green or Red in the UI yet: TASK-14.2 (picker) and TASK-14.4 (keyboard, touch, non-colour marking) own that. Both can use `CARD_BACKS`.
- A Green/Red record opened by an older build is invalid there (A-5), accepted.
- No new follow-ups from this run.

## Lessons for the factory (proposals — not applied)
- The e2e `advanceToHand(page, 1)` returns before cards are dealt, so the new journey needed an extra wait for a face-down card. Consider documenting this in the e2e helper comment, or having a helper that waits for dealt cards. Minor, no failure resulted.
