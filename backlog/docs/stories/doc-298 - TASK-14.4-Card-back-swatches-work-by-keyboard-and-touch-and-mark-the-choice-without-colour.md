---
id: doc-298
title: >-
  TASK-14.4: Card back swatches work by keyboard and touch and mark the choice
  without colour
type: other
created_date: '2026-12-13T00:35:00Z'
updated_date: '2026-12-13T00:35:00Z'
---
# TASK-14.4: Card back swatches work by keyboard and touch and mark the choice without colour

Status: Done · Completed: 2026-12-12 · Epic: TASK-14 — Choose a card back · Milestone: m-4 · Requirements: REQ-101 (.3, .8, .10) · Branch: doit/TASK-14.4

## What was asked
Make the selected Card back swatch visible without colour (outline plus check mark), give each swatch a touch target of at least 44 x 44 CSS px, and prove the group works by keyboard alone (Tab in, Right Arrow, Space, saved). Spec: doit/TASK-14.4/spec.md.

## Assumptions made without asking — please review
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| Q-1 (auto-accepted) | Selected look: 3px #f2f3f5 outline (offset 2px) around the chosen swatch art, plus an 18px round black badge with the green check at its top-right. | yes | Recommended option; reuses the app ring style and the table check mark. User-visible, so please review. | CSS in src/ui/styles.css only |
| A-1 | Phone layout = 375 x 800 and 320 x 800; desktop = 1280 x 720. | yes | Same widths as existing phone e2e. | Change widths in the e2e |
| A-2 | Touch target = both the label and the radio, each >= 44 x 44. | yes | Label is what a finger hits. | Measure input only |
| A-3 | "Colour removed" checked by a 3:1 greyscale contrast computed from colours (WCAG non-text contrast), no pixel baseline. | yes | No new snapshot to maintain. | Add a greyscale visual baseline |
| A-4 | Check mark rendered by React for the selected choice only; outline by CSS on the checked radio. | yes | Keeps the locked swatch markup unchanged. | Do both in CSS |
| A-5 | Keyboard journey starts on the checked Deck colours radio, so one Tab enters Card back. | yes | Matches the locked Tab order. | Walk Tab from the heading |
| A-6 | Native radios check on Right Arrow; Space keeps it checked. The test asserts the state after both. | yes | Native browser behaviour. | n/a |

## Clarifications and decisions
- Q-1 auto-accepted (option A), see above.
- D-1 keep native radio visible and add marking beside it. D-3 badge lives in a new `span.card-back-preview` wrapper because a locked test needs the swatch span byte-for-byte. D-4 one new e2e file instead of editing the locked `e2e/settings.spec.ts`.

## What was built
- `src/ui/cards/PlayingCard.tsx` — `CardBackSwatch` takes `selected`; wraps the unchanged swatch in `span.card-back-preview` and adds an `aria-hidden` check badge only when selected.
- `src/ui/settings/SettingsScreen.tsx` — passes `selected={cardBackOf(settings) === value}` (shared by screen and overlay).
- `src/ui/styles.css` — outline on the checked radio's swatch, badge look and position, `pointer-events: none`.
- `tests/ui/card-back-marking.acceptance.test.tsx`, `e2e/card-back-marking.spec.ts` — new tests.
- `docs/ui/navigation.md` — describes the marking and the new tests.
No new focusable element, text, dependency or package change.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01, 02 | AC#1 | Acceptance test: one check mark, on the checked label only; badge adds no name, text or Tab stop | PASS | tests/ui/card-back-marking.acceptance.test.tsx |
| SPEC-03 | AC#1-3 | e2e Chromium + WebKit: marking and contrast, 44x44 at 3 widths, Tab / Right Arrow / Space saves Green, survives reload, axe clean, no outside requests | PASS | e2e/card-back-marking.spec.ts |
| SPEC-04..06 | DoD#2-6 | lint, typecheck, npm test with coverage; existing Settings, picker and a11y e2e unchanged; no package.json change | PASS | gates/build-3.json |
| SPEC-07 | DoD#7-8 | CI and doc publish | see Run metrics | n/a |
- Judge round 1: PASS on all 7 SPEC items; greyscale screenshots show no clipping.

## Review
No blocking findings. Security review skipped (no new input, storage, network or dependency).

### Non-blocking review notes (deliberately not fixed)
- MINOR: the e2e `grayscale(1)` style tag does not change computed colours, so the 3:1 check is arithmetic on pre-filter colours; it cannot catch pixel-level clipping or hiding. The judge checked greyscale screenshots visually and found none. Below the tracking bar.
- NIT: scope gate warned 362 changed lines against a 360 budget (fail threshold 720).

## How to try it
`npm run dev`, open Settings, pick a Card back by mouse and by Tab / Right Arrow / Space. Or `npm run e2e -- e2e/card-back-marking.spec.ts`.

## Run metrics
Questions 1 (auto-accepted) · assumptions 6 · review rounds 1 · judge rounds 1 · gate runs 3 · escalations 0 · changed lines 362.

## Known limitations and follow-ups
None to track. Right Arrow wrapping from Red to Logo is native behaviour, not in the AC.

## Lessons for the factory (proposals — not applied)
None. The scope estimate was 2 lines under.
