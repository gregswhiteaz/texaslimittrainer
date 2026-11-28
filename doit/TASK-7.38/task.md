File: /Users/gregwhite/Documents/claudeworkspaces/limitholdem/backlog/tasks/task-7.38 - Review-the-heads-up-and-full-ring-preflop-charts-with-the-user.md

Task TASK-7.38 - Review the heads-up and full-ring preflop charts with the user
==================================================

Status: ○ To Do
Priority: Low
Ordinal: 259000
Created: 2026-11-26 14:18 (UTC)
Updated: 2026-11-28 18:58 (UTC)
Labels: dream-limit-holdem-trainer, follow-up, spike
Milestone: m-1
Parent: TASK-7 - Get trustworthy advice
References: doc-164

Dependency Graph:
--------------------------------------------------
Depends on (1 direct, 9 total):
└─ TASK-7.27 - Print the heads-up and full-ring charts for review [completed]
   └─ TASK-7.6 - Recommend preflop actions at heads-up and full-ring tables [completed]
      └─ TASK-7.2 - Recommend a preflop action from the 6-max chart [completed]
         └─ TASK-1.5 - Give each deciding seat only its own view of the hand [completed]
            └─ TASK-1.4 - Play a complete fixed-limit hand from blinds to showdown [completed]
               ├─ TASK-1.2 - Rank showdown hands by real poker hand rankings [completed]
               │  └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed]
               │     └─ TASK-1.1 - Bootstrap the strict TypeScript project with one-command checks [completed]
               └─ TASK-1.3 - Deal every hand from a seeded shuffle with a replay code [completed]
                  └─ TASK-1.7 - Run every check in GitHub Actions on each push and pull request [completed] (shown above)

Description:
--------------------------------------------------
Follow-up from TASK-7.27 (doc-164). The heads-up and full-ring preflop charts were authored by Claude (TASK-7.6) and have not been reviewed by the user, as the 6-max chart was in TASK-7.19. Print them with npm run chart:print -- heads-up and npm run chart:print -- full-ring.

Acceptance Criteria:
--------------------------------------------------
- [ ] #1 Given the printed heads-up and full-ring charts, When the user reviews them, Then each requested change is recorded on this task and applied (or the charts are approved as they are)

Definition of Done:
--------------------------------------------------
No Definition of Done items defined

Implementation Notes:
--------------------------------------------------
TASK-7.41 (Q-3, user 2026-11-28): the 18 full-ring re-raise spots (9 re-raise, 9 re-raise-not-mine) were reviewed and signed off there. This task keeps the other 32 full-ring spots and the 6 heads-up spots.

TASK-7.42 (user 2026-11-28): the 4 full-ring blind-defence spots (SB/BB early and late) were reviewed and signed off there; late cells unchanged (the 13 BB blind-defence dominance inversions remain for this task).

