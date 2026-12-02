# TASK-13.5 Q&A (autopilot, 2026-12-01)

## Q-1 How the existing e2e suite coexists with the CSP (D-3)
Recommended (A): two preview servers — 4173 serves a CSP-free build (test-only `TLH_E2E_NO_CSP=1`) for every existing spec; 4174 serves the real production build (`dist-csp/`) for the new `e2e/privacy.spec.ts`. The real `npm run build` always carries the CSP (guarded by SPEC-01/SPEC-05).
**Answer: auto-accepted (recommended).** Listed for review: a test-only switch turns off a security control in the e2e build.

## Q-2 Locked specs that start blob: workers (axe/paused-clock helpers ~65 specs; splash, paused-clock-helper, paused-clock-counter, lineup-choice, randomise-lineup, resume)
Recommended: no edit; they run on 4173 under Q-1 A.
**Answer: auto-accepted (recommended).**

## Q-3 Locked specs using addStyleTag({content}) (seat-chips, report-time, session-clock, deck-colours, banter, settings-overlay, auto-open-review, sit-and-go-level-header, default-speed, statistics-g2-verdict, storage-warning, migration-failure)
Recommended: no edit, under Q-1 A.
**Answer: auto-accepted (recommended).**

## Q-4 Locked e2e/replay-seed.spec.ts (TASK-1.3) uses addScriptTag({content})
Recommended: no edit, under Q-1 A.
**Answer: auto-accepted (recommended).**

## Spec Detective addition (codebase/assume)
- Plugin order: TASK-13.4's precache plugin hashes the built index.html into sw.js. The CSP meta must be injected BEFORE the precache list/hash is computed, so the cached index.html is the CSP one. Specify the order and add a check that `dist-csp/sw.js`'s cached index.html bytes contain the CSP meta (or that the offline relaunch on 4174 still loads with zero violations).

## Deviations recorded during build (judge on substance)
- `tests/support/sandbox.ts` copies `tools/privacy/csp-plugin.ts` (vite.config.ts imports it; toolchain tests failed TS2307 without it) — same fix TASK-13.4 made.
- A-6 allow-list gains `SessionRecord.config.seats[].name` ('You' or a bot name; session.ts:80,188,189).
- Privacy build test strips NODE_ENV/TLH_E2E_NO_CSP so Vite builds production React.
- Scope 13 files / ~1090 lines vs budget 12 / 950 (warning only).
