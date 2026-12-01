---
id: doc-261
title: 'TASK-4.7: Recognise each bot by an initials avatar badge'
type: other
created_date: '2026-12-01T08:42:00Z'
updated_date: '2026-12-01T08:42:00Z'
---
# TASK-4.7: Recognise each bot by an initials avatar badge

Status: Done · Completed: 2026-12-01 · Epic: TASK-4 — Follow the action at a glance · Milestone: m-2 · Requirements: REQ-070 (.1, .2, .3) · Branch: doit/TASK-4.7

## What was asked
Every bot seat shows a code-drawn badge with the first two letters of the bot's name on a colour tied to the seat. Badge text must reach 4.5:1 contrast, and a replacement bot shows its own initials in the same seat colour. Spec: doit/TASK-4.7/spec.md.

## Assumptions made without asking — please review
Q-1..Q-3 were auto-accepted at the recommended option (qa.md); please review them first.

| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| Q-1 / D-3 | AC#4 says Cal is replaced by "Gus". Gus is a starting name; replacements are Jay…Zed. The test uses the real flow: Cal busts, Jay replaces him, seat 3 reads "Ja" in the same colour. | yes | Tests real behaviour and keeps the AC's intent | Edit AC#4; change replacement naming (out of scope) |
| Q-2 / D-1 | Badge is a pill before the name on the name line: 17 px tall, min 24 px wide, 11 px bold. Seat size is unchanged. | yes | No seat moves or resizes | CSS `.seat-name-row` / `.seat-avatar` |
| Q-3 / D-2 | Light fills with dark #14171C text. Seats 1–10: #7FB3F5, #F2A65A, #8FD694, #E58FD0, #F5D76E, #6ED3CF, #B9A3F5, #F28B82, #C5E17A, #9EC1D9. Text contrast 7.5–12.7:1. | yes | Highest contrast on the dark seat | `SEAT_BADGE_FILLS` in theme.ts |
| A-1 | Badge is `aria-hidden`. Screen readers hear the name once. | yes | It repeats the name; tab order unchanged | Give it `role="img"` |
| A-2 | No badge on the user's seat or on empty sit-and-go seats. | yes | REQ-070 says "each bot seat"; a locked test pins the empty seat | Add one for the user |
| A-3 | Initials are the first two characters, case kept ("Av", "Ja"). A one-character name shows one character. | yes | Matches AC wording | Upper-case |
| A-4 | Palette lives in `src/ui/theme.ts`, applied as inline styles (like chips). | yes | One colour source | CSS classes |
| A-5 | Contrast and axe are checked on new harness scenes `players-2`…`players-10`, plus `seat-1` (covers seat 5). | yes | `banter-N` bubbles confuse axe | Reuse `banter-N` |
| A-6 | One WCAG contrast helper, `tests/support/contrast.ts`, shared by Vitest and e2e. | yes | No duplicate code | Inline it |
| A-7 | The badge changes the 6-max snapshot. 2 darwin baselines were made locally; 2 Linux baselines come from Visual run 46607760893. They await your review. | yes | Established baseline flow (TASK-4.4 D-2) | Revert the PNGs |
| A-8 | "Jay" and "Jay 2" both show "Ja" after the names wrap; seat colours tell them apart. | yes | AC#2 fixes the text | Add a digit |

Baselines awaiting the user's review (only the bot name rows changed, per the judge's pixel diff):
- `e2e/table.visual.spec.ts-snapshots/table-preflop-chromium-darwin.png`
- `e2e/table.visual.spec.ts-snapshots/table-preflop-webkit-darwin.png`
- `e2e/table.visual.spec.ts-snapshots/table-preflop-chromium-linux.png`
- `e2e/table.visual.spec.ts-snapshots/table-preflop-webkit-linux.png`

## Clarifications and decisions
Q-1..Q-3 are above. D-4: UI-only, initials computed at render time from the shown name, so `SeatView`, `tableView` and the engine are untouched. D-5: colour keyed on seat number, so a replacement keeps the seat colour.

SPEC-02 erratum: the spec says `replacementName(p)` for p = 17…34 runs "Jay 2" … "Zed 2". It actually ends "Zed 2", then "Jay 3" (18 names). The test covers all 18 positions and asserts the last two.

## What was built
- `src/ui/theme.ts` — `SEAT_BADGE_FILLS`, `SEAT_BADGE_TEXT`, `seatBadgeFill(seat)` (RangeError outside 1–10).
- `src/ui/table/AvatarBadge.tsx` — new: `avatarInitials(name)` and the `aria-hidden` `<AvatarBadge>`.
- `src/ui/table/Table.tsx` — bot `Seat` renders `.seat-name-row` (badge, then the unchanged name span).
- `src/ui/styles.css` — `.seat-name-row`, `.seat-avatar`.
- `tests/support/contrast.ts` — WCAG 2.x `contrastRatio`.
- `tests/ui/avatar-badge.acceptance.test.tsx`, `tests/ui/avatar-badge.test.tsx`, `e2e/avatar-badge.spec.ts` — new tests.
- `tests/ui/table-copy.ts` — `avatar` copy entry.
- `e2e/support/table-scenes.tsx`, `table-harness-bundle.ts` — scenes `players-2`…`players-10`.
- 4 `table-preflop-*.png` baselines regenerated.
No new dependencies.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01..02 | AC#1, AC#2 | Vitest acceptance | Pass | avatar-badge.acceptance.test.tsx |
| SPEC-03, 07 | AC#3 | Vitest palette check; Playwright contrast + axe at 2–10 seats | Pass | avatar-badge.spec.ts |
| SPEC-04 | AC#4 | Vitest acceptance (Cal → Jay, seat 3 "Ja") | Pass | acceptance test |
| SPEC-05, 06 | edge cases, user/empty seats | Vitest unit | Pass | avatar-badge.test.tsx |
| SPEC-08, 09 | layout unchanged, live flow | Playwright, Chromium and WebKit | Pass | avatar-badge.spec.ts |
| SPEC-10 | baselines | Visual workflow run 46607760893 | Pass | 4 PNGs |
| SPEC-11 | gates | format, lint, typecheck, npm test | Pass | gates/build-1.json |

- `npm test`: 472 files passed (12 skipped), 1919 tests passed (69 skipped). Coverage thresholds held.
- 14 e2e specs: 110 passed (Chromium and WebKit).
- Judge round 1: PASS, 11/11, no failures. Build gate run 1: PASS (503 changed lines).

## Review
Round 1 (code and security): no blocking findings.

### Non-blocking review notes (deliberately not fixed)
- NIT, `e2e/support/table-scenes.tsx:171`: `PLAYER_SCENES` repeats the `BANTER_SCENES` pattern.

## How to try it
`npm test`, then `npx playwright test e2e/avatar-badge.spec.ts`. Or start the app and look at the bot seats.

## Run metrics
Questions 3 (auto-accepted) · assumptions 8 · review rounds 1 · judge rounds 1 · gate runs 1 · escalations 0 · sendbacks 0 · changed lines 503.

## Known limitations and follow-ups
- Two bots with the same first two letters ("Jay", "Jay 2") show the same text (A-8).
- No tracked follow-up from this run.

## Lessons for the factory (proposals — not applied)
- The spec's "p = 17…34 → … Zed 2" label was off by one. The builder caught it. Spec checks could compute generated-name ranges rather than describe them.
