---
id: TASK-6.32
title: Make TAG beat a table of five Maniacs
status: Done
assignee:
  - '@claude'
created_date: '2026-11-29T04:20:00Z'
updated_date: '2026-12-01T03:35:00Z'
labels:
  - dream-limit-holdem-trainer
  - follow-up
milestone: m-2
dependencies:
  - TASK-6.12
references:
  - dreams/limit-holdem-trainer/requirements.md
  - doit/TASK-6.12/spec.md
documentation:
  - doc-256
parent_task_id: TASK-6
priority: high
type: feature
ordinal: 279000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Split from TASK-6.12 (autopilot Q-3, 2026-11-28). REQ-030.2 requires TAG to win at a positive rate against five Maniacs, but at seed 42 over 100,000 6-max hands TAG measured -3.85 BB/100 (lower 95% bound -5.08). Diagnosis (10,000 hands): TAG folds preflop 89% and bleeds blinds (-12.1 BB/100), wins +21.8 at showdown, but loses -7.8 folding on the turn and -4.2 on the river, folding 48% facing a turn bet. Cause: the advice range model drops air from a bettor's range (KEEP, src/advice/ranges.ts:62-67), so a Maniac's bets read as strong. REQ-029.2 forbids bots using observed stats, so the fix must change the shared advice rules, which also changes the user's advice and all four bots. A scratch change (bet keeps all classes, raise also keeps pairs) moved TAG from -2.46 to +2.01 over 10,000 hands, short of the ~+5 needed. TASK-6.25 (doc-130) found the Maniac cannot be made to lose while staying inside its bands. If tuning cannot reach the bar without breaking the bands or golden spots, revising REQ-030.2 is a requirements-level choice for the user.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Given `npm run playtest -- --hands 100000 --size 6 --seed 42 --lineup tag,maniac,maniac,maniac,maniac,maniac`, When it completes, Then TAG's BB/100 lower 95% bound is above 0 [REQ-030.2]
- [x] #2 Given the advice or TAG changes made for this story, When the style-band checks run on seeds 42, 7 and 1234 and the golden-spot suite runs, Then every band holds and every golden spot passes
- [x] #3 Given each changed advice or range rule, When the story doc is read, Then it states the rule change and its justification [REQ-061.2]
- [x] #4 Given the five-Rocks and five-Calling-stations strength runs from TASK-6.12, When they are re-run after the change, Then TAG's lower 95% bound is still above 0 for both [REQ-030.1, REQ-030.3]
- [x] #5 Given tuning cannot meet AC#1 without breaking AC#2, When that is shown with measurements, Then the user decides whether to revise REQ-030.2 and the decision is recorded
<!-- AC:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
1. --strength: Maniac table measured and reported, no pass bar (crashed shard still fails)
2. Re-pin million-strength locked test (TASK-6.12) and shards unit usage text
3. Revise REQ-030.2 in requirements.md (changelog 1.20, Q-1); README strength paragraph
4. Prove AC#2 (no advice diff, golden + bands) and AC#4 (opt-in 100k Rocks/Calling-station re-runs)
5. Story doc probe table (AC#3) and the seed-42 Maniac measurement

Full spec: doit/TASK-6.32/spec.md
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
doit: parked — needs the user's requirements decision (AC#5): no advice-rule change both beats 5 Maniacs and keeps golden spots/REQ-035.5/REQ-046 WTSD green (v1 passes 100k +2.75, CI +1.30..+4.20, bands OK, but flips 13 golden spots and WTSD 63.5%); Maniac-only retunes break the TAG aggression band. Recommended: option B, reword REQ-030.2 to report-only (no pass bar). Alternatives A (adopt v1 + re-author golden spots + WTSD fix), B2 (lowered bar), C (Maniac retune, measured not viable). See doit/TASK-6.32/spec.md and probe table.

Q-1 (AC#5): user chose option B (2026-11-30) — keep advice; REQ-030.2 becomes measured and reported, no pass bar. Resuming from park.

Build: --strength reports the five-Maniac table with no pass bar (crashed shard still fails); REQ-030.2 revised (changelog 1.20, Q-1); TASK-6.12 locked test re-pinned; gate base moved to e2f90d0f after main merge; gate PASS. Seed-42 100k: CS +10.93 (9.76..12.09), Rocks +5.54 (5.03..6.04), Maniacs -3.85 (-5.08..-2.61).

Judge r1 PASS (6/6 SPEC). AC#1 left unticked by design (user Q-1 = B: REQ-030.2 revised to report-only; seed-42 TAG vs 5 Maniacs -3.85, CI -5.08..-2.61).
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
REQ-030.2 revised (user Q-1 = B, 2026-11-30): TAG vs five Maniacs is measured and reported with no pass bar. `playtest:million -- --strength` prints the Maniac line as `REPORTED (REQ-030.2: no pass bar)` and excludes it from Result and the exit code (crashed shards still fail). No advice, bot, range or golden change (empty diff). AC#1 stays unticked by design: every rule that cleared the bar broke 13+ golden spots, loosened advice and raised all-TAG WTSD to 63.5%, and Maniac retunes broke the TAG aggression band; full probe table in doc-256. Verified: npm test 1888 passed; golden 300/300; style bands pass on seeds 42/7/1234; seed 42 100k: Stations +10.93 (9.76..12.09), Rocks +5.54 (5.03..6.04), Maniacs -3.85 (-5.08..-2.61); judge r1 PASS 6/6, review r1 clean; rtm.md REQ-030.2 row updated. Assumptions A-1..A-4 to review.
<!-- SECTION:FINAL_SUMMARY:END -->
