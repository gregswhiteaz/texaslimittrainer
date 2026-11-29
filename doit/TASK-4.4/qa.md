# TASK-4.4 Q&A (autopilot, 2026-11-29)

## Q-1 Which chips this story draws, with which denominations, and where (AC#4, DoD#1)
Recommended: a three-colour CSS chip set with no text on the chips.
- **Colour rule:** navy is one big bet, red is one small bet, silver is any remainder. At $4/$8 that gives SB $2 silver, BB $4 red, $8 navy, and $12 navy + red.
- **Placement:** each stack shows at most 5 overlapping chips, just left of the seat's "This street $X" line, inside the seat box.
- **Left for later:** TASK-4.5 moves the stacks in front of the seats and adds amounts and movement.

**Answer: auto-accepted (recommended).** Listed for the user's review.

## Q-2 How the approved table snapshot baselines are made and approved (DoD#1)
Recommended:
- **macOS:** the builder makes the 2 macOS baselines locally.
- **Linux:** the 2 Linux baselines come from the Visual workflow on the pushed branch, either via `gh workflow run visual.yml --ref doit/TASK-4.4 -f update=true` or from the artifact of the first failing run. They are committed unchanged.
- **Approval:** autopilot accepts them. The final report and story doc list the four `e2e/table.visual.spec.ts-snapshots/table-preflop-*.png` paths as **awaiting the user's review**. If the user rejects the look, a follow-up story changes the art and makes new baselines.
- **Cost:** this uses only normal per-story CI minutes.

**Answer: auto-accepted (recommended).** The user must review the four baseline PNGs.
