# Q&A — TASK-17.2 (autopilot)

No `ask` items from the spec writer. Spec Detective review (Claude), decisions taken as recommended and logged for user review:
- D-6: re-pin e2e/review.spec.ts River entry Major → Minor (badge rgb(154, 91, 0)) instead of re-pointing to another deal: calling a river bet whose range now holds missed draws really is a smaller error; exact-equality assertions stay and the test still shows Minor and Major badges. **Answer: auto-accepted (recommended)**; unlocked under TASK-9.1 and TASK-15.2.
- Golden: fr-river-utg-call-aks → fr-river-utg-call-77 (7s 7d); fr-river-utg-fold-jts keeps its id with river 2s → 9s. **Answer: auto-accepted (recommended)** (precedent TASK-17.1 Q-1/Q-5).
- Re-pins (calling-station Example B, maniac Example H, games AC#7 seed 45 → 47, cli first replacement, postflop-spots.json, TASK-17.1 river unit test rewritten). **Answer: auto-accepted (recommended)** (precedent TASK-17.1 Q-3), no assertion removed or loosened.
- The 3 TASK-16.7-owned slow tests stay unedited (figures improved; still expected red).
