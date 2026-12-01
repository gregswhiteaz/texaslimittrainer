---
id: doc-224
title: 'TASK-4.1: Follow every action of the hand in an action log'
type: other
created_date: '2026-11-29T17:43:00Z'
updated_date: '2026-11-29T17:43:00Z'
---
# TASK-4.1: Follow every action of the hand in an action log

Status: Done · Completed: 2026-11-29 · Epic: TASK-4 — Follow the action at a glance · Milestone: m-2 · Requirements: REQ-023 (.1, .2, .3) · Branch: doit/TASK-4.1

## What was asked
The Table screen gets an "Action log" panel. It lists every action of the current hand in order ("Ava posts small blind $2", "You raise to $8", "Ben calls $4"). Each dealt street gets one entry with the new board cards and the pot ("Flop: K♠ 9♦ 4♣ (pot $26)"). The log never shows a hole card (checked over 1,000 hands). It is empty between hands and starts again with the next hand's blind posts. Collapse/expand is TASK-4.3 and not part of this story. Spec: doit/TASK-4.1/spec.md.

## Assumptions made without asking — please review
Autopilot decisions (qa.md, auto-accepted as recommended):

| ID | Decision | Reversible? | To reverse |
|---|---|---|---|
| Q-1 | The log sits in the right column, in the Hand Review panel's 400 px box. While the review panel is open it replaces the log; closing the review brings the log back. The 832 px table column is unchanged. | yes | Move `ActionLog` in `src/ui/table/Table.tsx` (and its CSS) to another place |
| Q-2 | All-in actions end with " all-in" ("You call $3 all-in", "Dee raises to $6 all-in"). | yes | Change the suffix in `src/table/action-log.ts` |

Spec assumptions (full table with rationale in spec.md):

| ID | Assumption | Reversible? |
|---|---|---|
| A-1 | The user is "You" with the base verb ("You call $4"). Bots use the third person ("Ben calls $4"). | yes |
| A-2 | A Ten is written "10". Suits are ♣ ♦ ♥ ♠, cards separated by one space. | yes |
| A-3 | A blind entry shows the chips actually posted, so a short stack's blind reads "posts small blind $1 all-in". Other entries show the action's `amount` (call = chips added, raise = the "to" total). | yes |
| A-4 | The pot on a street entry is the chips put in on earlier streets. Streets dealt with no more betting also subtract the uncalled bet returned, so it matches the felt's pot line. | yes |
| A-5 | The list is a plain `<ol>` with no live region. The panel is a `<section>` named by its h2 (not `<aside>`, which five locked e2e specs would trip on). | yes |
| A-6 | The list scrolls inside the panel and jumps to the newest entry. It gets `tabindex="0"` only while it overflows (axe `scrollable-region-focusable`), set on the DOM node and re-checked on window resize. | yes |
| A-7 | Between hands, and before the first deal, the panel shows its heading and an empty list. | yes |
| A-8 | The 1,000-hand check is headless (default config, Rapid; user checks, else calls, else folds). | yes |

The spec's D-n decisions (for example D-2, the review replacing the log) are in spec.md. Also in qa.md: `tests/ui/table-copy.ts` got additive entries only (it is not locked, so no unlock was needed).

## Clarifications and decisions
No questions were put to the user (state.json: questions 0). Q-1 and Q-2 above were auto-accepted under autopilot.

## What was built
- `src/table/action-log.ts` (new): the pure formatter `logEntries` over public hand history (actions, board, starting stacks, uncalled-bet return). Its type has no hole-card field. It also has `actionLog(table)`, which builds from `playerView`, and `boardCardText`.
- `src/ui/table/ActionLog.tsx` (new): the "Action log" section with the entry list. A layout effect scrolls to the newest entry and toggles `tabindex`.
- `src/ui/table/Table.tsx`: renders `ActionLog` in the right column whenever the review panel is not rendered.
- `src/ui/styles.css`: `.action-log` rules (400 px column box, inner scroll, focus outline).
- `tests/ui/table-copy.ts`: the new copy entries (additive).
- Tests: `tests/table/action-log.test.ts` (unit), `tests/table/action-log.acceptance.test.ts`, `tests/ui/action-log.acceptance.test.tsx` (SSR), `e2e/action-log.spec.ts` (Playwright).
- No engine, bot, advice or stats files changed (gate diff check). About 917 changed lines, nine files.

## How it was verified
| SPEC item | Covers | Verification | Result |
|---|---|---|---|
| SPEC-01 | AC#1 | acceptance: storyboard hand 133 logs every action up to Ben's flop bet | pass |
| SPEC-02 | AC#2 | unit: scripted hand with check, bet, call, raise, fold, call all-in | pass |
| SPEC-03 | AC#3 | acceptance: flop, turn and river entries show cards and pot | pass |
| SPEC-04 | AC#4, 3, 2 | acceptance: 1,000 seeded Rapid hands match the engine history, one entry per street, and no card token other than the board's appears | pass |
| SPEC-05 | AC#5 | acceptance: hand 134 starts with an empty log holding only its own blinds | pass |
| SPEC-06 | AC#2, 3 | unit: runouts subtract the returned bet, short blinds show chips posted, tens read 10 | pass |
| SPEC-07 | AC#4 | unit: scripted scenes, the type test and a 50-hand sample (must see a fold, a muck and a showdown) | pass |
| SPEC-08 | AC#2 | unit: sit-and-go plain chips, cash grouped | pass |
| SPEC-09 | AC#1, 5 | SSR acceptance: log beside the table, hidden under an open review | pass |
| SPEC-10 | AC#1, 5, DoD | e2e: beside the table, scrolls, clears for the next hand, axe clean | pass |
| SPEC-11 | DoD | `npm run lint && npm run typecheck && npm test` plus the engine/bots/advice/stats diff check | pass (after fix) |

Note on SPEC-07: its locked Verification line names only the unit test. The full 1,000-hand no-leak scan lives in `tests/table/action-log.acceptance.test.ts` (inside the SPEC-04 loop). The spec is locked, so this note is the record (judge LOW J-2-01).

Judge rounds:
- Round 1 FAIL, SPEC-11 only (J-1-01). The SPEC-07 unit test ran 1,000 hands under coverage. Locally it took about 19 s. In CI (build f275b0a5, run 46287588906) it took 43.6 s and hit its 30 s timeout, so CI was red.
- Fix 549b1bb8: the full card-token scan moved into the SPEC-04 acceptance loop (the same hands are played once). The unit test keeps a 50-hand seeded sample. No assertion was dropped. Two mutations (a folded hole card appended to a fold entry, and to a street entry) were each caught. Unit test is now about 450 ms under coverage.
- Round 2 PASS, 11/11. CI is green (runs 46290419631 and 46290419569). Live play: 108 runs in the built preview (Rapid, cash 6-max, cash 10 players, sit-and-go, leave mid-hand); the log always matched the table, and no hole card ever leaked.
- Gate runs: 3, all PASS (build, two fix runs).

## Review
Two rounds of code and security review. Security: no findings in either round (hole-card leak path checked by reading the code). Code: no blocking findings; round 2 re-checked the test move and found the coverage intact.

### Non-blocking review notes (deliberately not fixed)
- MINOR: the `returned` spread is unnecessary (`src/table/action-log.ts:130`).
- MINOR: the emitted-index/street offset arithmetic is hard to read (`src/table/action-log.ts:77`).
- MINOR: the window-resize `tabindex` re-check has no test. The judge probed it by hand and it works.
- LOW (judge J-2-01): SPEC-07's Verification line names only the unit test (see the note above).

## How to try it
- `npm run dev`, deal a hand, and watch the right column. Open Hand Review to see it replace the log.
- `npx vitest run tests/table/action-log.test.ts tests/table/action-log.acceptance.test.ts tests/ui/action-log.acceptance.test.tsx`
- `npx playwright test e2e/action-log.spec.ts`

## Run metrics
Questions 0 · assumptions logged in spec 8 (+2 autopilot decisions) · review rounds 2 · judge rounds 2 · gate runs 3 · escalations 0 recorded (one false escalation, see Lessons) · send-backs 1 · changed lines about 917.

## Known limitations and follow-ups
- Not in the log by design: showdown, "shows", "wins", uncalled-bet-returned and "Hand over" entries, and the storyboard's "Hand #133 · you are in the cutoff" line.
- Collapse/expand and its persistence belong to TASK-4.3.
- [infra] Make `doit.py verdict` idempotent: every run increments `item_failures`, so it must be called once per judge round (see Lessons). It caused a real false escalation in this run. Owner: no existing task known.
- Optional, no task: a test for the window-resize `tabindex` re-check (works per the judge probe).

### Not tracked (infra, below the value bar)
None.

## Lessons for the factory (proposals — not applied)
- The spec's A-8 timing probe (about 2 s for 1,000 hands) was taken without coverage, and the unit test then ran in CI under coverage at 43.6 s. A timing claim in a spec should be measured the way CI runs it. A 1,000-hand loop belongs in the acceptance sweeps job from the start. The standing rule already says speed and scale checks do not belong in every `npm test`.
- `doit.py verdict` is not idempotent. Running it 3 times after one judge round raised SPEC-11's `item_failures` and flagged a false escalation. The orchestrator reset SPEC-11 to 1. The command should recompute from the judge files, or refuse to count the same round twice.
