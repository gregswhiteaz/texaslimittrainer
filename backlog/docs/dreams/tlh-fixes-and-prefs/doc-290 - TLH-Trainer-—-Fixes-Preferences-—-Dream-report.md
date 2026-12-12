---
id: doc-290
title: TLH Trainer — Fixes & Preferences — Dream report
type: specification
created_date: '2026-12-12T17:53:00Z'
updated_date: '2026-12-12T17:53:00Z'
tags:
  - dream-tlh-fixes-and-prefs
---
# Dream report: TLH Trainer — Fixes & Preferences
2026-12-12 · Requirements baseline v1.0 approved 2026-12-12 · Final judge verdict PASS after 2 rounds

## The dream in one paragraph
This is a small follow-on to the finished `limit-holdem-trainer` dream (baseline v1.9, app v1.0.0, live on GitHub Pages). The user brought three items. **S-1** was a report of a "double analysis on a river card". Claude read the code and found two real decisions (a raise, then a call of a re-raise). The user confirmed this and chose to leave the review as it is, so S-1 produced no requirement. **P-1** adds a card-back setting: Logo, Blue, Green or Red. The Blue, Green and Red backs are a cross-hatch (a white border around a fine diamond lattice). The default is Blue, and you choose from a small swatch picker in Settings. **P-2** gives feedback on a *lone preflop fold* (a hand where the user's only decision was a preflop fold), which today skips the review. A Correct fold shows a square black panel with a green check for 1.0 s. A Minor or Major error opens the Hand Review and waits for Deal next hand, even with auto-open off. This amends original REQ-043.11/.12 and REQ-024.3. The run produced 5 requirements with 40 clauses, which Claude turned into 2 epics, 2 milestones and 10 stories in Backlog.md. All 40 clauses are covered, and the judge passed the plan on round 2. Nothing is built yet: every task is To Do.

## At a glance
| Item | Count |
|---|---|
| Goals | 3 (G-1 feedback on every preflop fold, G-2 Correct folds stay fast, G-3 card backs easy to see) |
| Requirements | 5, all Confirmed: 4 Must (REQ-101..104), 1 Should (REQ-105) |
| Clauses | 40 active, 40/40 covered |
| Epics | 2: TASK-14 Choose a card back, TASK-15 Fold preflop and get feedback |
| Milestones | 2: m-3 "Fixes & Prefs M1 Visible slice" (3 stories), m-4 "Fixes & Prefs M2 Complete" (7 stories) |
| Stories | 10 (5 per epic), including 2 walking-skeleton stories (TASK-14.1, TASK-15.1) |
| Acceptance criteria | 50 on stories |
| Questions asked | 16 (Q-1..Q-16) |
| Coverage gates | 13 Clear, 2 N/A |
| Judge rounds | 2 (round 1 FAIL, round 2 PASS) |
| Backlog status | 12 tasks, all To Do |

## The journey

### 1. Interrogation
- **Seed (verbatim):** "I'd like to start a new project, bug fixes and preference changes to Texas Limit Hold Em trainer". Slug: `tlh-fixes-and-prefs`.
- **S-1, "Double analysis on a river card"** (replay code 1897ae43640e276f539a26e7bfe1e73d):
  - The screenshot showed two RIVER entries: "Raise to $16", then "Call $8".
  - Code reading found one review entry per decision. Raise labels show the total and call labels show the extra amount.
  - Q-1: the user answered "Yes, raise then call". Q-2: the user chose **"Leave as is"**, declining Claude's proposed context line.
  - Result: not a bug, so no requirement. The "Facing: …" line went to the waiting room.
- **P-1, card back:** "Give me an option for a classic cross-hatch card back design in the settings. The logo is too small to see well. Blue, Green, or Red." The user accepted all of Claude's recommendations:
  - Q-3: keep Logo as a choice.
  - Q-4: default Blue.
  - Q-5: white border plus fine lattice.
  - Q-6: swatches that save at once.
- **P-2, fold feedback:** "If I fold pocket aces nothing is there to tell me how stupid that was … a green check mark on a black panel that's centralized on the screen … If not, then open the hand analysis and wait for the Deal Next Hand to be clicked." The user wanted the panel "more square and symmetrical" and accepted all of Claude's recommendations:
  - Q-7: a Minor error opens the review.
  - Q-8: the check shows for about 1 s.
  - Q-9: only lone preflop folds get the check.
  - Q-10: a wrong fold opens the review even with auto-open off.
- **Divergent methods:**
  - Pre-mortem: the 1 s check adds up over many hands. This raised an off switch and click-to-skip.
  - Stakeholder round table: swatches need touch-sized targets, screen-reader and reduced-motion users need their own form of the check, and green on green felt needs a contrasting border.
- **G1:** "Approve vision", 2026-12-12.

### 2. Solidification
- REQ IDs start at REQ-101 so they don't collide with the original REQ-001..072.
- Questions and answers:
  - Q-11: the check appears "the moment you fold".
  - Q-12: no off switch for now.
  - Q-13: the same rules everywhere.
  - Q-14..Q-16: the user confirmed all 5 requirements.
- 80% of requirements are Must. This was accepted, because each Must is a direct user request.
- The banned word "quick" was renamed: "quick preflop fold" became "lone preflop fold".
- Gates: 13 Clear, 2 N/A (user classes; operations). No TBDs.
- **G2:** "Approve requirements baseline v1.0", 2026-12-12.

### 3. Weaving
- Map: 2 epics × 2 milestones, both in wave 1, with no cross-epic dependencies.
- M1 is the visible slice: the Blue back everywhere, the check panel on a Correct fold, and the review on a wrong fold. M2 has the rest: the picker, the migration, the Green and Red art, accessibility, and edge cases.
- First apply: 8 stories, then 10 after the round-1 revisions. The two new stories were TASK-14.5 (the Green and Red art, split out of the picker story) and TASK-15.5 (the Settings-overlay pause).

### 4. Judgment
- **Round 1: FAIL.** 1 CRITICAL, 2 HIGH, 7 MEDIUM, 5 LOW. All findings were owned by the weavers.
  - CRITICAL: the all-screens sweep checked only Blue. TASK-14.2 now sweeps all four backs.
  - HIGH: the settings field came before the migration for older records. The order is now 14.1 → 14.3 → 14.5 → 14.2 → 14.4, so a Pages redeploy can't break stored settings.
  - MEDIUM fixes:
    - The comparison against v1.0.0 now uses a fixture.
    - The pause timing has a ±0.1 s tolerance.
    - Non-blocking behaviour moved into M1 (TASK-15.1).
    - A seeded Minor-error hand is named (pocket twos in the small blind).
  - Before round 2, Claude removed the noisy clause tags from the generic Playwright DoD item.
- **Round 2: PASS.** 0 CRITICAL/HIGH, 3 MEDIUM, 7 LOW, accepted as known notes (below).

## Backlog structure (build order)
**m-3 · Fixes & Prefs M1 Visible slice**
| Task | Title | Depends on |
|---|---|---|
| TASK-15.1 | Show the check panel after a Correct lone preflop fold [skeleton] | — |
| TASK-14.1 | Face-down cards show the Blue cross-hatch back [skeleton] | — |
| TASK-15.2 | Open the Hand Review after a wrong lone preflop fold | — |

**m-4 · Fixes & Prefs M2 Complete**
| Task | Title | Depends on |
|---|---|---|
| TASK-14.3 | Card back defaults to Blue for new and older settings | TASK-14.1 |
| TASK-14.5 | Green and Red cross-hatch backs stay readable on the felt | TASK-14.3 |
| TASK-14.2 | Choose Logo, Blue, Green or Red card back in Settings | TASK-14.3, TASK-14.5 |
| TASK-15.3 | Apply the check panel rule in every mode, after a hint and on Leave table | TASK-15.1 |
| TASK-15.5 | Pause the check panel while the Settings overlay is open | TASK-15.1 |
| TASK-14.4 | Card back swatches work by keyboard and touch and mark the choice without colour | TASK-14.2 |
| TASK-15.4 | Announce the check panel and respect reduced motion | TASK-15.1 |

## Traceability summary
Full matrix: `rtm.md`.

| Requirement | Stories |
|---|---|
| REQ-101 Card back setting | TASK-14.2, 14.3, 14.4 |
| REQ-102 Card back art | TASK-14.1, 14.2, 14.3, 14.5 |
| REQ-103 Check panel | TASK-15.1, 15.3, 15.4, 15.5 |
| REQ-104 Review after a wrong fold | TASK-15.2 |
| REQ-105 Practice speed | DoD item on TASK-15.1 (opt-in slow check) |

## Where to start
These are ready now, in this order:
1. **TASK-15.1** goes first because it carries the main risk, assumption A-1. The fold grade arrives through `onHandGraded`, after `onHandComplete`, so it may need to be computed at the moment of the fold to meet the 100 ms target.
2. **TASK-14.1.**
3. **TASK-15.2.**

## Deferred, out of scope and waiting room
- **Out of scope:** S-1 (not a bug); a check after longer all-correct hands; an off switch.
- **Waiting room:** the "Facing: …" context line on review entries; an off switch, if the check proves tiresome.

## Assumptions, risks and open concerns
- **Assumptions:**
  - A-1: the grade is ready within 100 ms. To be verified in TASK-15.1.
  - A-2: the check adds no time per hand. REQ-105 guards this.
- **Round-2 notes accepted without another loop:**
  - The "no panel on a Leave-table fold" rule is tested only in M2. A forced fold is never graded (original REQ-004.8) and is excluded from "lone preflop fold", so in practice it gets neither a check nor a forced review.
  - story-map.md and doc-289 describe REQ-105.1 as a separate M2 item, but in Backlog it is a DoD line on TASK-15.1.
  - LOW notes:
    - Some all-screens and default checks overlap.
    - TASK-15.1 is large.
    - All stories are High priority, because every clause they cover is Must.
- **Repository state:** the dream folder and the new Backlog files are not committed yet.

## Artifact index
- **Dream folder:** `dreams/tlh-fixes-and-prefs/` holds journal, qa-log, gates, vision, requirements, story-map, rtm, coverage-1/2, judgment-1/2, judgments/round-1 and round-2, plan/ and this report.
- **Backlog docs:** doc-287 (Vision), doc-288 (Requirements v1.0), doc-289 (Story map).
- **Milestones:** m-3, m-4.
- **Tasks:** TASK-14, TASK-14.1–14.5, TASK-15, TASK-15.1–15.5 (label `dream-tlh-fixes-and-prefs`).
