# TASK-1.43 Q&A (autopilot, 2026-12-02)

## Q-1 AC#2 cannot be proved today (typescript-eslint peer range <6.1.0, TypeScript latest 7.0.2; project on Node 22). Where does its proof go?
Recommended (a): at Done leave AC#2 unticked; create one low-priority chore under TASK-1 with two ACs (remove the typescript ignore when a typescript-eslint release admits TypeScript 7; remove the @types/node ignore when .nvmrc/engines move above Node 22; update NPM_TAIL and fragments each time).
**Answer: auto-accepted (recommended).** Listed for review: this creates a tracker from a follow-up story (a requirements-level choice; the ignores also suppress major-only security PRs).
- Build deviation (recorded): entries[1]?.slice(...) instead of entries[1].slice(...) for noUncheckedIndexedAccess (TS2532); toBe still fails if entries[1] is missing.
