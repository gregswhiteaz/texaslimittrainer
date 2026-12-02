# TASK-13.4 Q&A (autopilot, 2026-12-01)

## Q-1 Service worker: hand-written + in-repo Vite precache plugin, or add vite-plugin-pwa/Workbox? (D-1)
Recommended: hand-written, no new dependency (~120-line plugin + ~90-line worker); keeps REQ-058's audit surface minimal, honours the custom --outDir used by the locked build test, and gives TASK-13.8 full control of update timing.
**Answer: auto-accepted (recommended).**
