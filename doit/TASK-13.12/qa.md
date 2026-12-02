# TASK-13.12 Q&A (autopilot, 2026-12-02)

## Q-1 Icon generation tool (new dependency)
Recommended: devDependency `jpeg-js` 0.4.4 (BSD-3-Clause, pure JS, zero deps) + in-repo area-average resize and PNG encoder on node:zlib; runs at build time on macOS and CI ubuntu.
**Answer: auto-accepted (recommended).** Listed for review: new devDependency.

## Q-2 Locked tests/toolchain/build-images.acceptance.test.ts (TASK-4.4) expects exactly one build image
Recommended: unlock and re-pin to `expect(findStrayBuildImages(outDir)).toEqual([])` plus an assertion that the logo is present (no check removed: the "only allowed images" intent is kept and strengthened by the allow-list).
**Answer: auto-accepted (recommended).**

## Q-3 short_name
Recommended: "TLH Trainer".
**Answer: auto-accepted (recommended).**

## Q-4 theme_color
Recommended: charcoal `#0e0f12` (app background).
**Answer: auto-accepted (recommended).**

## Q-5 Install port
Recommended: `preview: { port: 4180, strictPort: true }`; e2e keeps its explicit ports.
**Answer: auto-accepted (recommended).** Listed for review: an app installed at localhost:4180 has its own storage; anything saved under localhost:4173 does not appear there (nothing is deleted).
- Orchestrator (recorded): docs/ui/privacy.md lines 101/104 port 4173 → 4180 to match D-6 (builder flagged it as stale).
- Orchestrator (recorded): docs/ui/install.md line 43-44 now says how to reopen 4173 (review r1 MINOR reopen-4173-instruction-unclear).
