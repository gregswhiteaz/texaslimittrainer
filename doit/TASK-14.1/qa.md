# Q&A — TASK-14.1 (autopilot)

No ask items from the writer. Detective review:
- **A-1 changed: 10 × 10 diamonds instead of 8 × 8.** In the dream (Q-5), the user chose "White border + fine lattice" over "Bold, larger diamonds", so the lattice should be finer than the minimum. 10 is the middle of REQ-102.2's 8–12 range, a balance between "fine" and readability at the 30 × 42 px seat marker. This is user-visible and listed for review.
- A-2 colours (border #FFFFFF, field #1F4E9C, lines #8EB0E6) are accepted and listed for review.
- A-5 Linux visual baselines: the builder regenerates the macOS baselines locally and leaves the Linux ones. After the build gate, the orchestrator pushes the branch, dispatches the Visual workflow with update=true on doit/TASK-14.1, downloads the artifact and commits the *-linux.png files. This is normal per-story CI use, with no extra spend. The builder must not try gh workflow commands.
- A-3, A-4 and A-6 are accepted.
