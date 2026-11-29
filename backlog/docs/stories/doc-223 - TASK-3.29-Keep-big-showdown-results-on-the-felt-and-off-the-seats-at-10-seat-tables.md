---
id: doc-223
title: >-
  TASK-3.29: Keep big showdown results on the felt and off the seats at 10-seat
  tables
type: other
created_date: '2026-11-29T16:26:00Z'
updated_date: '2026-11-29T16:26:00Z'
---
# TASK-3.29: Keep big showdown results on the felt and off the seats at 10-seat tables

Status: Done · Completed: 2026-11-29 · Epic: TASK-3 — Play hands at the table · Milestone: m-2 · Requirements: n/a (follow-up of TASK-3.28 judge J-1-01, J-1-02) · Branch: doit/TASK-3.29

## What was asked
At 10 seats a showdown result with a Pot winners list (412 px wide) overlapped the two lower side seats. A result with 6 or more rows overlapped the user seat, and at 8-9 rows it ran off the felt and pushed the board under the top seats. Real play reaches this (0.74% of all-Calling-station 10-seat hands had 6+ rows, max 9). Acceptance criteria: (1) at 10 seats in Chromium and WebKit a Pot winners result overlaps no seat and stays on the felt; (2) a 1-winner, 8-shown-hands result is fully visible or reachable, with no overlap; (3) existing 6-max result layout checks pass unchanged. Spec: doit/TASK-3.29/spec.md.

## Assumptions made without asking — please review
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| Q-1 / D-1 | (Autopilot decision, auto-accepted.) At 9-10 seats a result becomes a 330 x 136 px scrolling window ("Hand over" + 3 rows) under a pinned board. A showdown with many shown hands now needs scrolling to read them all. | yes | Only option that fits the measured free space for every row count, keeps all text and leaves 6-max untouched. Alternatives (shown cards on seats; result moved off the felt; compact rows) are bigger or do not fit. | Remove the crowded CSS block and `data-crowded`/`tabIndex` in `Table.tsx`; pick another layout |
| A-1 | "Crowded" = 9 or 10 seats. | yes | 9 and 10 seats share the lower-side (52/308 deg) and top-side (136/224 deg) slot angles. | Change `>= 9` in `Table.tsx` |
| A-2 | Window shows "Hand over" + 3 rows (max-height 136 px). | yes | Largest that fits between pot line (y 313) and user seat (y 470). 90% of Calling-station 10-seat results have 3 rows or fewer. | Edit `max-height` |
| A-3 | The result is focusable (`tabIndex=0`) only when it can scroll: crowded and 4+ rows. | yes | Keyboard scrolling without adding tab stops to small results. | Always or never set `tabIndex` |
| A-4 | Scroll cue is a 6 px always-visible `::-webkit-scrollbar` (thumb `#a7aeb8`); the fourth row peeks in. | yes | macOS overlay scrollbars hide until scrolled. | Add a text cue instead |
| A-5 | Fit under Linux's wider fonts is proven by the TASK-3.28 method: default, wide (Verdana/DejaVu Sans) and mono fonts with worst-case strings. | yes | Same as TASK-3.28. | n/a |

Recorded deviation: the spec's `checkdownTable(players, fixed, stacks?, moves?)` builder was implemented with a shared `checkDown` loop extracted from `TEN_SEAT_SHOWDOWN`; the signature differs in detail from the spec text (see build-log/changes.md). No behaviour impact.

## Clarifications and decisions
- Q-1 (layout for big results at 9-10 seats): auto-accepted option (a), the scrolling window. Listed above for review.
- D-2: `data-crowded` is set from `model.seats.length >= 9` and drives both the CSS and `tabIndex`.

## What was built
- `src/ui/styles.css`: rules for `.table-ring[data-crowded]` with a result showing. The felt pins the board (flex-start, 64 px top padding, 6 px gap, board top about 204, clear of the top seats). The result is max 330 px wide and 136 px tall, `overflow-y: auto`, with a 6 px scrollbar. No `scrollbar-width`/`scrollbar-color` (Chromium would then ignore the WebKit scrollbar rules).
- `src/ui/table/Table.tsx`: `data-crowded` on `.table-ring` (9+ seats). `HandResult` takes `scrolls` (crowded and Pot winners + Winners + Shown items >= 4) and sets `tabIndex={0}`.
- `tests/support/table-scenarios.ts`: shared `checkDown` loop, `checkdownTable` builder (throws if row counts differ), scenes `TEN_SEAT_NINE_ROWS` (1 winner + 8 shown), `NINE_SEAT_EIGHT_ROWS` (1 + 7), `TEN_SEAT_SIDE_POT` (2 pots).
- `e2e/support/table-scenes.tsx`, `e2e/support/table-harness-bundle.ts`: register the three held scenes.
- `e2e/crowded-result.spec.ts` (new): SPEC-01, 02, 03, 04, 06, each in Chromium and WebKit, with 3 fonts where it matters.
- 2-8 seat tables are unchanged. No new dependencies.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01 | AC#1 | e2e: side-pot result at 10 seats stays clear of every seat | PASS | 3 fonts x real/worst-case text; band 267-597 x 318-454, board top 204 |
| SPEC-02 | AC#2 | e2e: nine rows scroll inside the felt, all reachable | PASS | scrollHeight 352 > clientHeight 136; End/Home reach last/first row; axe clean |
| SPEC-03 | AC#1, AC#2 | e2e: longest lines fit the window | PASS | no span wraps, no horizontal overflow, width <= 330 |
| SPEC-04 | AC#1, AC#2 | e2e: small crowded results stay put; 9 seats match 10 | PASS | 2-row result: no tabindex, no scroll; 9-seat 7 shown rows scroll |
| SPEC-05 | AC#3 | lint, typecheck, unit, e2e, byte-identical locked specs | PASS | 1678 unit tests; 529 e2e passed, 21 skipped; `git diff --quiet main` on locked files rc 0 |
| SPEC-06 | AC#3 | e2e: 6-max has no `data-crowded` or tabindex | PASS | shown-hands, side-pot-held |

- Spot-check on main's CSS: 8 of 10 new test runs fail, so the tests can fail. With `data-crowded` removed, the judge saw 412 px bands overlapping seats 4 and 6 and the board top at 63/81.
- CI on e7478790: CI (46280397140) and Visual (46280397150) both green.
- Judge round 1: PASS 6/6. The judge replayed 20 real-play 10-seat results (5-9 rows, review held and open, 3 fonts) and played live 10-seat Calling-station games in Chromium and WebKit. The scrollbar was verified at 6 px in WebKit; headless Chromium hides scrollbars.

## Review
Round 1: no blocking findings. Security: no findings.

### Non-blocking review notes (deliberately not fixed)
- MINOR (code, also judge J-1-02 LOW): no test asserts the always-visible scrollbar. Headless Chromium hides scrollbars, so deleting the `::-webkit-scrollbar` rules would leave all tests green. Works today.
- NIT (code): the focusable `role=status` region has no accessible name. axe passes and a screen reader reads its contents on focus. Fix if wanted: `aria-label="Hand result"` when `scrolls`.
- Judge J-1-01 MEDIUM: split-pot lines naming 2-3 winners (for example "Side pot $20 · Ava wins $10, Gus wins $10") now wrap to 2 lines in wide/mono fonts at 9-10 seats. Still inside the window, scrollable and clear of seats. Three-way chops already wrapped on main.

## How to try it
`npm run dev`, start a 10-player game with Calling-station opponents and play to showdowns. A big result shows "Hand over" plus 3 rows with a thin scrollbar. Scroll, or Tab to it and press End.
E2E: `npx playwright test e2e/crowded-result.spec.ts e2e/result-lines.spec.ts e2e/branded-table.spec.ts e2e/side-pot-result.spec.ts`

## Run metrics
Questions asked: 0 (Q-1 auto-accepted) · assumptions logged: 5 (+ Q-1 decision) · review rounds 1 · judge rounds 1 · gate runs 2 · escalations 0 · changed lines (src/e2e/tests): 6 files, +348 / -16.

## Known limitations and follow-ups
- [trainer] Add an assertion that the crowded result's scrollbar is drawn (`offsetWidth - clientWidth === 6` on WebKit, or Chromium without `--hide-scrollbars`) in `e2e/crowded-result.spec.ts` (locked, needs an unlock). Owner: TASK-3.29 (new AC). Bar: a test that can't fail for the only cue that more rows exist.
- Not tracked (user-visible, below the bar): J-1-01 multi-winner pot lines wrapping to 2 lines in wide/mono fonts. The text fits, stays readable and reachable; the default font fits on one line.
- Not tracked (accessibility NIT): accessible name for the focusable result. axe passes and the contents are read on focus.
- Not tracked (unmeasured): at 6-7 seats a long "Calling station · $x,xxx" lower side seat may touch a 412 px Pot winners band (computed only; pre-existing on main, not caused by this story).
- Not tracked (infra, below the value bar): none.
- Scope: windows narrower than 1280 px are not laid out (as before).

## Lessons for the factory (proposals — not applied)
- Cross-story unlocks set `relock_pending` on the owner task, which only clears when the owner's gate runs. Finished owners never run again, so about 110 locked tests across 64-65 done tasks stayed unlocked. The orchestrator relocked 104 stale unlocks across 65 done tasks in commit 66711895 (reviewer verified the hashes). Proposal: relock cross-story unlocks automatically after merge (or at the unlocking story's finalize step), not on the owner's gate.
- Spec worst-case strings assumed a single pot winner (J-1-01). Proposal: the spec template's worst-case string checklist should include multi-winner pot lines.
- Headless Chromium hides scrollbars, so scrollbar-dependent UI is unproven there. Proposal: spec template note that scrollbar cues need a test with `--hide-scrollbars` ignored or a WebKit-only assertion.
