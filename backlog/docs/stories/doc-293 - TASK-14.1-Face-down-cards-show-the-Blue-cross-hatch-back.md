---
id: doc-293
title: 'TASK-14.1: Face-down cards show the Blue cross-hatch back'
type: other
created_date: '2026-12-12T20:52:00Z'
updated_date: '2026-12-12T20:52:00Z'
---
# TASK-14.1: Face-down cards show the Blue cross-hatch back

Status: Done · Completed: 2026-12-12 · Epic: TASK-14 — Choose a card back · Milestone: m-3 · Requirements: REQ-102 (.1, .2, .3, .5, .6, .7, .8) · Branch: doit/TASK-14.1

## What was asked
Every face-down card in the app now shows a Blue back: a white border on all four sides around a fine diagonal diamond lattice of lighter lines on a blue field, drawn as inline SVG (no image). The old logo back stays available but no screen uses it. `CardBack` gets a `back` prop so TASK-14.2/14.3 can pass the stored choice, and the lattice takes its colours from a table so TASK-14.5 only adds Green and Red. Spec: doit/TASK-14.1/spec.md.

## Assumptions made without asking — please review
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| A-1 | **Lattice is 10 x 10 diamonds** (field 52 x 76 units, 38 line segments). Changed from 8 x 8 during Q&A review. | yes | The dream (Q-5) chose "white border + fine lattice", and 10 is mid-range of REQ-102.2's 8-12. Each diamond is 2.6 px wide at the 30 x 42 px seat marker. User-visible. | Change `LATTICE` in `src/ui/cards/card-art.ts`, then regenerate the 4 baselines (darwin locally, linux via Visual `update`). |
| A-2 | **Colours: border #FFFFFF, field #1F4E9C, lines #8EB0E6**, stroke 1.2 units, border 4 units. User-visible. | yes | Classic mid-blue, lines visibly lighter than the field. | Edit `LATTICE_COLOURS` / `BACK_BORDER` / `BACK_FIELD_INSET`, regenerate baselines. |
| A-3 | `back?: 'logo' \| 'blue'`, default `'blue'`; no React context yet. | yes | The table seat marker is the only caller and gets Blue with no change. | TASK-14.3 adds a context or passes the stored value. |
| A-4 | The gallery's `card-back` section stays the logo back; a new `card-back-blue` section shows Blue. | yes | Keeps the logo back verified and four logo tests untouched. | Rewrite the gallery helpers if the logo back is dropped. |
| A-5 | Linux baselines were produced by the orchestrator via the Visual workflow with `update: true`, not by the builder. | yes | Linux pixels can't be made on macOS. Used Visual run 49022501153. | n/a |
| A-6 | Root `<svg>` carries `data-back="blue"\|"logo"`; parts use `data-part="border"\|"field"\|"lattice"`. | yes | Stable test hooks matching the existing `data-card`/`data-part` convention. | Use class names instead. |

## Clarifications and decisions
- Questions asked: 0. Autopilot Q&A review changed A-1 (8 x 8 to 10 x 10) and accepted A-2..A-6.
- D-1: lattice segments are computed in TypeScript and clipped to the field, emitted as one `<path>` (no `<pattern>`, `<clipPath>` or ids), so several backs on a page never produce duplicate ids and render the same in Chromium and WebKit.
- D-2: `latticePath(columns, rows)` is a pure function and colours come from `LATTICE_COLOURS` keyed by `LatticeBack = 'blue'`.
- D-3: logo back markup is unchanged apart from `data-back="logo"`.

## What was built
- `src/ui/cards/card-art.ts`: `CardBackChoice`, `LatticeBack`, `BACK_BORDER`, `BACK_FIELD_INSET`, `LATTICE`, `LATTICE_COLOURS`, `LATTICE_STROKE_WIDTH`, `latticeSegments()` (analytically clipped; `RangeError` on non-positive-integer input) and `latticePath()`.
- `src/ui/cards/PlayingCard.tsx`: `CardBack` takes `back` (default `'blue'`). Blue = white border rect, blue field rect, one lattice path. Accessible name stays "Face-down card".
- Tests: new `tests/ui/card-back.acceptance.test.tsx` and `tests/ui/card-back-lattice.test.ts`; edited `playing-card` and `table-display` acceptance tests, `e2e/table-display.spec.ts`, `e2e/table-art.spec.ts`, `e2e/cards.spec.ts` (logo locator scoped to the `card-back` section because the gallery now also holds two Blue backs).
- Gallery `e2e/support/card-gallery.tsx` and `e2e/cards.visual.spec.ts` gain a `card-back-blue` section; 4 new `card-back-blue-*` and 4 regenerated `table-preflop-*` baselines (darwin and linux).
- No new dependencies; `package.json` unchanged.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01 | Blue back on seat cards (AC#1) | `card-back.acceptance`, `table-display.acceptance` | pass | judge round 2 |
| SPEC-02 | 8-12 diamonds at smallest size (AC#2) | lattice count in `card-back.acceptance` | pass | judge round 2 |
| SPEC-03 | Symmetry | segment mirror checks | pass | judge round 2 |
| SPEC-04 | No screen draws the logo back | render sweeps over table scenarios incl. ten-seat | pass | judge round 2 |
| SPEC-05 | Accessible name unchanged | component test | pass | judge round 2 |
| SPEC-06 | White border >= 3:1 vs felt | `contrastRatio` | pass | judge round 2 |
| SPEC-07 | Inline vector, no image request | `card-back.acceptance` + `e2e/table-art.spec.ts` | pass | judge round 2 |
| SPEC-08 | 30 x 42 seat marker, axe clean | `e2e/table-display.spec.ts` (Chromium, WebKit) | pass | judge round 2 |
| SPEC-09 | Logo back still drawable | `playing-card.acceptance` with `back="logo"` | pass | judge round 2 |
| SPEC-10 | Lattice geometry (38 segments, RangeError) | `card-back-lattice.test.ts` | pass | judge round 2 |
| SPEC-11 | Visual baselines show Blue | `cards.visual`, `table.visual` | pass | Visual run 49022501153 |
| SPEC-12..14 | Original art; lint/typecheck/tests/coverage; no slow checks | lint, typecheck, `npm test`, diff review | pass | build gate run 3 |
| SPEC-15 | CI green, docs published | CI on branch | pass (round 2) | judge verdict-2 |

- Builder run: `npm test` 528 files, 2068 tests passed (69 skipped), lines 90.85 %; lint and typecheck pass; e2e in Chromium and WebKit pass.
- Gate: build gate PASS on run 3, 530 changed lines.
- Judge round 1 failed only SPEC-15: an unrelated WebKit flake in `e2e/last-config.spec.ts:345` (two console errors where one was expected). After one re-run of the failed job, round 2 passed all 15 items (verdict PASS, no unproven AC or DoD).

## Review
No blocking findings. Security review was skipped. Code review rubric all pass.

### Non-blocking review notes (deliberately not fixed)
- MINOR `e2e/table-art.spec.ts:204`: the same 14-line card-back media/`url()` check is pasted into the axe test as well as the "load no image" test; the spec only asked to extend the latter. Fix would be to drop the copy or extract a helper.
- NIT `e2e/cards.spec.ts:189`: narrowing the logo locator to the `card-back` section was a recorded deviation, judged acceptable (it would still fail if the logo back broke).
- Changed lines (530) marginally exceed the 520 budget; no scope creep.

## How to try it
- `npm test`, `npm run e2e -- e2e/table-display.spec.ts e2e/table-art.spec.ts e2e/cards.visual.spec.ts`
- Open the card gallery and look at the `card-back-blue` section, or deal a hand and look at the bot seat markers.

## Run metrics
Questions 0 · assumptions logged 6 (A-1 changed in Q&A) · review rounds 1 · judge rounds 2 · gate runs 3 · escalations 0 · changed lines 530.

## Known limitations and follow-ups
- No Settings control or stored choice yet (TASK-14.2/14.3); Green and Red colours come with TASK-14.5.
- [trainer] Fold the duplicated card-back check in `e2e/table-art.spec.ts` (axe test) into a shared helper or drop it. Below the value bar for a task (MINOR only, test still can fail); no task proposed.
- [infra] `e2e/last-config.spec.ts:345` flaked on WebKit (two console errors where one was expected) and failed judge round 1; it passed on one re-run. It did cause a real failure, so the orchestrator may pin or stabilise that test (no owning task known).

## Lessons for the factory (proposals — not applied)
- Gate runs 1-2 failed only because the builder's own background `npm test` held the coverage directory lock while the gate ran. Proposal: tell the builder not to leave background test runs going when the gate starts.
- The judge's SPEC-15 depends on CI; an unrelated flake cost a judge round. Proposal: the judge should re-run a failed CI job once before failing the item when the failure is outside the changed files.
