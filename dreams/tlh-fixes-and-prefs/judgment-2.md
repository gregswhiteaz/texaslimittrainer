# Dream judgment — round 2

**Verdict: PASS**

Rule: PASS = mechanical check has 0 errors AND judges report 0 CRITICAL/HIGH findings AND every epic was judged.

- Mechanical errors: 0 (warnings: 0)
- Clauses covered (mechanical): 40/40
- Judge findings: CRITICAL 0, HIGH 0, MEDIUM 3, LOW 7

## MEDIUM
| ID | Scope | Owner | Location | Finding | Fix |
|---|---|---|---|---|---|
| J-GLOBAL-TASK-15.1-m1-leave-table-hint-unscoped-hidden-dependency | GLOBAL | weaver | TASK-15.1 (m-3) vs TASK-15.3 (m-4) | The check panel ships in M1 (TASK-15.1 AC1-AC8) but the rule that a Leave-table forced fold shows no panel (REQ-103.10, TASK-15.3#AC3) is ordered in M2. TASK-15.1#AC6 lists only call-then-fold, flop fold and raise as no-panel cases. If M1 is deployed alone (green main redeploys to Pages), a Leave-table fold graded Correct can flash the check panel. | Add to TASK-15.1 an AC that a Leave-table forced fold shows no panel [REQ-103.10], or state in 15.1 that the lone-fold definition excludes forced folds. Keep 15.3 for mode/hint coverage. |
| J-GLOBAL-TASK-15.2-leave-table-fold-review-missing-ac | GLOBAL | weaver | TASK-15.2 | Glossary says a fold forced by Leave table is not a lone preflop fold. No AC in TASK-15.2 checks that a Leave-table fold graded Minor or Major does not open the Hand Review or hold the next hand. Requirements are silent on this case in REQ-104 itself. | Add AC to TASK-15.2: Given the user chooses Leave table preflop and the forced fold would grade Major error, Then the review is not forced open and no hold is applied [glossary: Lone preflop fold]. Ask the user to confirm intent if unsure. |
| J-GLOBAL-REQ-105.1-story-map-drift | GLOBAL | weaver | story-map.md vs TASK-15.1 DoD#1 | story-map.md says REQ-105.1 is a dedicated opt-in slow-test item in M2 after the check panel exists. In the backlog it is only a DoD item on TASK-15.1 (M1) and no AC or story exercises it; it is also the only REQ-105 evidence, and stories 15.3-15.5 that change panel timing do not re-run it. | Update story-map.md to match the backlog, or add a small M2 story/AC for the 200-hand Rapid check. Optionally add the same DoD line to 15.5 (timer pause). |

## LOW
| ID | Scope | Owner | Location | Finding | Fix |
|---|---|---|---|---|---|
| J-E01-E01-S01#AC4-overlap | E01 | weaver | E01-S01#AC4 / E01-S02#AC7 | Both ACs sweep every screen for face-down cards (REQ-102.5); S01 checks no old logo with Blue, S02 checks chosen back for all four choices | Acceptable split; optionally note in S02 that the sweep reuses S01's helper |
| J-E01-E01-S04#AC1-impl | E01 | weaver | E01-S04#AC1 | 'the stored Card back is Blue' names storage state rather than a user-observable result (the cross-hatch part is observable) | Reword to 'Settings shows Blue selected' once S02 lands, or keep as unit-level check |
| J-E02-E02-S01-size | E02 | weaver | E02-S01 | 8 ACs cover show, timing, shape, deal gate, focus and click-through plus the throughput DoD; large but one capability (the panel) | Split non-blocking ACs #7-#8 only if the build proves too big |
| J-E02-E02-S02#AC1-values | E02 | weaver | E02-S02#AC1, #AC2 | 'its advice and its explanation' has no exact values to assert | State that advice and explanation text must be non-empty and match the grading engine's output for that fold |
| J-GLOBAL-TASK-14.2-ac7-overlap-with-14.1-ac4 | GLOBAL | weaver | TASK-14.1#AC4, TASK-14.2#AC7, TASK-14.3#AC1 | All-screens face-down sweep is stated in both 14.1#AC4 and 14.2#AC7; fresh-install Blue is in 14.1#AC1, 14.3#AC1 and 14.2#AC3. Overlap is deliberate for different states but risks redundant tests. | Optional: reference one shared sweep helper in notes. |
| J-GLOBAL-TASK-14.3-foundation-story-weak-value | GLOBAL | weaver | TASK-14.3 | Story is mostly a storage/migration foundation; its benefit (update does not reset prefs) is observable via ACs 3 and 4 but its user value is thin. Its M2 placement is sound since 14.1 uses a hard-coded Blue. | None required; consider noting that nothing visible changes without the picker. |
| J-GLOBAL-TASK-15.4-title-file-drift | GLOBAL | weaver | TASK-15.4, TASK-15.3 file names | Titles were revised (15.4 'Announce the check panel and respect reduced motion', 15.3 'in every mode, after a hint and on Leave table') but backlog file names and plan keys still use the old wording; all ten stories are priority High, giving no ordering signal beyond ordinals. | Cosmetic. Consider Medium priority for M2 polish stories. |
