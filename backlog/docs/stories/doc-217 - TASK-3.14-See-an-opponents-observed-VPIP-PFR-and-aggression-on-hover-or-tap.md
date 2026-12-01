---
id: doc-217
title: 'TASK-3.14: See an opponent''s observed VPIP, PFR and aggression on hover or tap'
type: other
created_date: '2026-11-29T09:54:00Z'
updated_date: '2026-11-29T09:54:00Z'
---
# TASK-3.14: See an opponent's observed VPIP, PFR and aggression on hover or tap

Status: Done · Completed: 2026-11-29 · Epic: TASK-3 — Play hands at the table · Milestone: m-2 · Requirements: REQ-031 (031.1–031.4), REQ-045.3, REQ-045.6 · Branch: doit/TASK-3.14

## What was asked
While playing, the learner can hover a bot's seat (mouse) or tap it (touch) to see that bot's VPIP, PFR and aggression as observed this session, plus how many hands that is based on. Below 10 observed hands every value reads "—". A replacement bot starts at 0 hands. The panel closes when the mouse leaves or after a tap elsewhere. Spec: doit/TASK-3.14/spec.md.

## Assumptions made without asking — please review
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| Q-1 | The session record gains `postflopAggressive` and `postflopCalls` per observed bot, so aggression survives a resume. Absent fields read as 0; values must be whole numbers >= 0. Amends one locked TASK-8.6 e2e helper (`e2e/observed-resume.spec.ts`, expected entries only). **Persisted format change.** | yes | Without it, aggression after resume would be wrong. | Drop the two fields; aggression resets on resume |
| Q-2 | Panel text: `VPIP 25%` / `PFR 15%` / `Aggression 40%` / `over 20 hands`; accessible name "<Name>'s stats"; no visible title. | yes | User-visible wording was not specified. | Edit `opponent-stats.ts` |
| A-1 | "Observed hands" = finished hands the bot (by bot id) was dealt into; the hand in progress is not counted. | yes | Matches `countObserved` / `handsDealt`. | Count the hand in progress |
| A-2 | With >= 10 hands, a value with a zero denominator still shows "—" (e.g. no postflop action: "Aggression —"). | yes | `formatStat` maps null to `NO_STAT`. | Show 0% |
| A-3 | Click/tap on a hover-opened seat pins the panel; tap on a pinned seat closes it; one panel at a time; hovering another seat moves it. | yes | One state machine for mouse and touch. | Clicks do nothing with a mouse |
| A-4 | Hover open/close reacts only to `pointerType !== 'touch'`. | yes | Touch fires `pointerleave` right after `pointerup`. | mouseenter/mouseleave |
| A-5 | Panel is available whether or not "Show opponent styles at the table" is on. | yes | REQ-050.3 hides labels only. | Hide with the labels |
| A-6 | Panel is a child of the seat `<li>`, absolutely positioned below it, above other seats; pointer over the panel counts as inside the seat. | yes | Simple hover semantics, no portal. | Portal/popover |
| A-7 | "over 1 hand" singular; otherwise "over N hands", including 0. | yes | Same rule as Home's Resume line. | Always "hands" |

## Clarifications and decisions
- Q-1 and Q-2 were auto-accepted at the recommended option (autopilot); see qa.md.
- D-2: `useTableSession` returns the observed counts as render state.
- D-3: keyboard access (focusable seat targets) is deferred to TASK-3.17. Until then the panel is pointer-only.
- D-4: persist the two postflop counts (Q-1).

## What was built
- `src/table/opponent-stats.ts` (new): pure `opponentStats(table, counts, seat)` returning the panel view (labels from `STYLE_STAT_NAMES`, values via `styleStats`/`formatStat`, `MIN_OBSERVED_HANDS` = 10, "over N hand(s)").
- `src/ui/table/useTableSession.ts`: returns `observed` counts as state, updated (via microtask) whenever the counts ref changes.
- `src/ui/table/Table.tsx`: `TableView` takes optional `observed`; open-panel state (`hover` / `tap`); bot-seat pointer handlers; document `pointerdown` closes a pinned panel; `.seat-stats` markup.
- `src/ui/styles.css`: panel styling and z-index of the seat holding it.
- `src/table/session-record.ts`: writes, validates and restores the two postflop counts.
- Tests and support: `e2e/support/table-scenes.tsx` and `table-harness-bundle.ts` (scenes `stats-20`, `stats-10`, `stats-9`, `stats-replaced`); `tests/table/opponent-stats.acceptance.test.ts`, `tests/table/opponent-stats.test.ts`, `e2e/opponent-stats.spec.ts` (new); `tests/table/observed-record.test.ts` and locked `e2e/observed-resume.spec.ts` (expectations gain the two fields). No new dependencies.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01..04 | Panel content, "—" below 10, singular/plural, replacement bot | Unit acceptance tests | Pass | opponent-stats.acceptance.test.ts |
| SPEC-05, 06, 09 | Hover open/close, tap open/close, panel across hand end | Playwright e2e | Pass | opponent-stats.spec.ts |
| SPEC-07, 08 | Pure view and record persistence | Unit tests | Pass | opponent-stats.test.ts, observed-record.test.ts |
| SPEC-10..12 | Resume keeps aggression; existing suites unchanged | Judge + full e2e | Pass | judge/verdict-1.json |

- Branch CI green on build 7299737a and fix 4462d2f6. Gates: build-1, fix-2, fix-3.
- Judge round 1: PASS, 12/12 spec items, all AC/DoD proven, full e2e 481 passed. The judge checked resume-preserved aggression and a panel left open across a hand end by hand. One check-styles timeout appeared only under concurrent load; it passed alone and on rerun.

## Review
- Round 1: one MAJOR — the touch test could not fail (it never exercised close then reopen). Fixed in round 2: it now taps the pinned seat again to close, then reopens. Round 2 clean of blocking findings; security review had none.

### Non-blocking review notes (deliberately not fixed)
- MINOR: open panel across hand end is not covered by the builder's tests (the judge's holdout covered it).
- MINOR: `useTableSession` naming of observed ref versus state.
- MINOR: duplicated `after20Hands`/`counted` helpers in tests.
- NIT: observed-record expectations echo counts.

## How to try it
`npm test`, then the e2e command for `e2e/opponent-stats.spec.ts`. In the browser, play a table, hover a bot seat (after 10+ hands values appear) or tap it on touch.

## Run metrics
Questions 2 (auto-accepted) · assumptions 7 · review rounds 2 · judge rounds 1 · gate runs 3 · escalations 0 · sendbacks 0 · about 1,000 changed non-artifact lines across 20 source/test files (diff stat of the branch includes about 4,000 lines of doit artifacts).

## Known limitations and follow-ups
- The panel is pointer-only; keyboard opening is owned by TASK-3.17. Its AC#1/#5 only cover focus reaching and sizing the seat target, so a new AC was added there for opening the panel by keyboard.
- No other follow-ups.

## Lessons for the factory (proposals — not applied)
- The r1 MAJOR (a test that cannot fail) was a builder test-writing slip; the builder brief could require each new interaction test to state what change would make it fail.
- No other problems in this run.
