# Fix brief — TASK-13.9 (orchestrator, after judge r1 PASS: J-1-01 strengthening)

e2e/launch-speed.spec.ts is unlocked under TASK-13.9 for strengthen-only edits.

## 1. [MEDIUM] J-1-01 — the "launch served by the service worker" guard cannot fail (D-3)
- Problem: with the context's SW registration removed before a launch, the page loads from the network (`fromServiceWorker=false`) yet the wiring test still passes in both browsers, because the app re-registers sw.js and `clients.claim()` makes it controller before the post-settle check.
- Fix: require the navigation itself to be served by the service worker — e.g. assert the document response's `fromServiceWorker()` is true, and/or record `navigator.serviceWorker.controller` at document start in the init script. Apply to every timed launch helper too.
- Prove it: temporarily unregister the SW before a launch (in a scratch run, not committed) and show the wiring test now FAILS in both browsers; record in build-log.md.

Remove or loosen no assertion. Then run e2e/launch-speed.spec.ts (both browsers, without and with TLH_SLOW_TESTS=1), npm test, lint, typecheck.
