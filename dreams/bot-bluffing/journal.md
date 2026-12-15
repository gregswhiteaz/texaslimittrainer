# Journal — TLH Trainer — Bot Bluffing

## Setup — 2026-12-14
- Seed idea (verbatim): "I would like to add bluffing to the game.  Can you propose a rational, facts based plan for letting computer opponents bluff?"
- Builds on the shipped app v1.1.0 (dreams limit-holdem-trainer, tlh-fixes-and-prefs both done).
- Facts found in code: TAG, Rock and Calling station follow the advice engine, which is value-only ("They never bluff", docs/advice/postflop-rules.md "Not applied yet"). Maniac's style bets 60% of the time when checked to "whatever it holds" (maniac.json postflop check→bet 0.6), i.e. random, hand-blind aggression, not selected bluffs. Advice range model (docs/advice/range-model.md) builds opponent ranges from actions assuming value betting. Bots use seeded RNG (REQ-028.1) and never read observed stats (REQ-029.2).

## Interrogator batch 1 — 2026-12-14
- Claude presented a facts-based plan: break-even fold rate P/(P+1)... bluff breakeven b/(P+b); balanced river bluff share 1/(P+2) of bets; semi-bluffs dominate in limit; bluff heads-up / as preflop raiser / dry or scare boards / late position / no showdown value; never multiway or vs stations.
- User chose: c-bets, semi-bluffs, river bluffs with missed draws (no check-raise bluffs); fixed per style (no adaptation to the user, REQ-029.2 kept); advice updated to include bluffs; teaching via showdown bluff labels + bluff-catching tip in review. Rejected/not chosen: bluff stats page, advice suggesting user bluffs (→ waiting room candidates).

## Interrogator — G1 — 2026-12-14
- Batch 2: Maniac bluffs made hand-aware (Q-5); per-style plan confirmed (Q-6); no Settings switch (Q-7); everywhere (Q-8).
- vision.md written (6 goals G-1..G-6, 4 assumptions, 5 risks); divergent methods: pre-mortem, stakeholder round table.
- G1: user approved the vision on 2026-12-14.

## Solidifier draft — 2026-12-14
- Q-9..Q-12 answered (targets, balanced advice share, river-only tip, replay codes acceptable).
- Drafted REQ-110..REQ-117 (5 Must, 3 Should). Self-review fixes: combo formula a = ⌊k ÷ (P+1)⌋ so Air = 1/(P+2) of result; fold-chance check only for pure bluffs; river missed flush-and-straight text; tip says bet|raise; REQ-116 lowered to Should for prioritisation.
- gates.md written: all Clear or N/A.

## Solidifier — G2 — 2026-12-14
- Area reviews Q-13..Q-16: all confirmed as drafted (REQ-110..REQ-117; 5 Must, 3 Should; 51 clauses). lint-req --final clean (1 WARN: Must 62%, accepted).
- G2: user approved requirements baseline v1.0 on 2026-12-14.

## Weaver — 2026-12-14
- MAP: 3 epics (E01 bots 26 clauses wave 2; E02 advice 11 clauses wave 1; E03 review 14 clauses wave 1), 2 milestones (M1 visible slice, M2 complete).
- EPIC: E02 3 stories, E03 4 stories, E01 16 stories = 23 stories; 51/51 clauses covered.
- Weaver questions to user: Q-17..Q-20 (baseline v1.1), Q-21 (v1.2); all recommended options accepted.
- merge clean; apply created 28 items (2 milestones, 3 epics, 23 stories).

## Judge round 1 — 2026-12-14
- Verdict FAIL: 4 CRITICAL (weaver: REQ-111.1/111.3 c-bet denominator and REQ-114.3 bet-or-raise not updated to v1.2 in E01; REQ-110.7 acting last only tested on river), MEDIUMs incl. audit data in TASK-16.2, missing deps, v1.1.0 baseline runtime.
- User questions Q-22..Q-24 → baseline v1.3 (REQ-116.8 new clause; REQ-110.7 definition); vision G-4 aligned.
- Next: REVISE E01, E02, E03 weavers.

## Judge round 2 — 2026-12-14
- REVISE: E01 (all CRITICALs fixed: c-bet denominator, REQ-114.3 bet-or-raise + result unit, REQ-110.7 acting last on every street incl. facing a bet; deps, fold-share derivation, harness record fields, baseline runtime method); E02 (suit order c<d<h<s from SUIT_CHARS, concrete river example, hint-change AC); E03 (REQ-116.8 chips AC, full tip strings, no markup names). map.json: REQ-116.8 → E03.
- Round 2 verdict: PASS (0 CRITICAL/HIGH; E01 1 MEDIUM 3 LOW; E02 2 LOW; E03 1 LOW; GLOBAL 3 MEDIUM 1 LOW).
- After PASS, Claude applied GLOBAL's two hidden-dependency MEDIUMs: E01-S15 (TASK-16.15) now also depends on E01-S07; E01-S16 (TASK-16.13) on E01-S07 and E01-S08. Remaining accepted minor notes: TASK-17.1 has 9 ACs; M1 records but doesn't enforce TAG bands (enforced in TASK-16.7, M2); Rock/Maniac data ACs don't test factor < 1 rejection; TASK-16.15 has no rework owner if the river-call mean < 0; missed-draw examples in TASK-18.1/18.2 lack concrete boards.

## Diarist — 2026-12-14
- report.md written (Diarist returned text; Claude saved it) and published. Vision glossary semi-bluff aligned to the Draw class. Stage done.

## Build-time change — 2026-12-15
- TASK-16.8 parked: under REQ-110.4 no Maniac settings met REQ-111 (river share max 23% < 25%; TAG/Rock AGG over ceiling). User approved exempting Maniac river bluffs and c-bets from the fold-chance check (Q-25). Baseline v1.4.
- TASK-16.7: user approved re-pinning the 3-seat TAG aggression check to the REQ-027 band 45-66 (measured 62.0).
