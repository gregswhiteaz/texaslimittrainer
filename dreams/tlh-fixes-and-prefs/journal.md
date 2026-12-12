# Journal — TLH Trainer — Fixes & Preferences

## Setup — 2026-12-12
- Seed idea (verbatim): "I'd like to start a new project, bug fixes and preference changes to Texas Limit Hold Em trainer"
- Follow-on to the completed dream `dreams/limit-holdem-trainer/` (requirements v1.9, 165 stories, all 301 Backlog tasks Done, app v1.0.0, live on GitHub Pages).
- Slug chosen: tlh-fixes-and-prefs.

## Interrogate — intake, 2026-12-12
- Subject #1 received (double river analysis). Claude's hypothesis: probably two real decisions (raise, then call of a 3-bet) presented with no context and mixed amount wording. Asked the user to confirm.
- S-1 resolved: user confirmed raise then call of a re-raise (Q-1) and chose "Leave as is" (Q-2). Claude's proposed review-context improvement was rejected by the user. No requirement.
- P-1 card-back setting: user accepted all four recommendations (Q-3..Q-6): Logo/Blue/Green/Red, default Blue, white border + fine diagonal lattice, swatch picker.
- P-2 fold feedback: user accepted all recommendations (Q-7..Q-10). This amends REQ-043.12 of the original baseline (a lone preflop fold no longer skips feedback). User marked it the last item, so intake is closed.

## Interrogate — complete, 2026-12-12
- vision.md written: goals G-1..G-3, scope P-1 (card back) + P-2 (fold feedback); S-1 out of scope (not a bug).
- Divergent methods: pre-mortem (1 s check × many folds; off switch; click-to-skip) and stakeholder round table (phone touch targets, screen reader/reduced motion, green-on-green contrast).
- G1: user chose "Approve vision" on 2026-12-12.

## Solidify — 2026-12-12
- REQ IDs start at REQ-101 to avoid colliding with the original dream's REQ-001..072; clauses amend original REQ-043.11/.12, REQ-024.3 and REQ-050 where named.
- Areas: Choose a card back (REQ-101, REQ-102), Fold preflop and get feedback (REQ-103, REQ-104), NFR (REQ-105). Q-11..Q-13 settled timing (at the moment of the fold), no off switch, same in every mode.
- Lint renamed "quick preflop fold" to "lone preflop fold" (banned word "quick").
- User confirmed all 5 requirements (Q-14..Q-16). Priorities: 4 Must, 1 Should (80% Must accepted: each Must is a direct user request).
- gates.md: 13 Clear, 2 N/A (user classes; operations).

## G2 — 2026-12-12
- User chose "Approve requirements baseline v1.0". Stages 3–5 run automatically.

## Weave — 2026-12-12
- MAP: 2 epics (E01 card back, E02 fold feedback), 2 milestones (Fixes & Prefs M1 Visible slice, M2 Complete), 40/40 clauses.
- EPIC: E01 4 stories, E02 4 stories; merge 0 errors/0 warnings; apply created 12 items; story map published.
- Builder risk noted: the fold grade arrives via onHandGraded after onHandComplete (A-1); parseSettings rejects missing fields today (REQ-101.6).

## Judge round 1 — 2026-12-12
- Verdict FAIL: 0 mechanical errors, 40/40 covered. GLOBAL: 1 CRITICAL (REQ-102.5 sweep only for Blue), 1 HIGH (TASK-14.2 needs the old-record fallback first; parseSettings rejects missing fields, and Pages redeploys on push). E01 judge raised the same HIGH. Mediums: v1.0.0 comparison not testable, no tolerance on 0.6 s, panel in M1 before non-blocking. All findings are weaver-owned; no user questions.
- Action: REVISE weavers for E01 and E02.

## Judge round 2 — 2026-12-12
- Verdict PASS: 40/40 covered, 0 mechanical errors, 0 CRITICAL/HIGH. Epics: 4 LOW. GLOBAL: 3 MEDIUM (Leave-table no-panel rule only in M2, though a forced fold is ungraded so it should not qualify anyway; no AC that a forced fold never forces the review; REQ-105.1 is a DoD item on TASK-15.1, not a separate M2 item as story-map.md says), 3 LOW. Accepted as known notes and not looped further.
- Before round 2 Claude cleared the clause tags on the generic Playwright DoD item in map.json (round-1 LOW).

## Report — 2026-12-12
- The Diarist could not write files (harness block) and returned the report as text. Claude saved a condensed version to report.md and published it. Stage done.
