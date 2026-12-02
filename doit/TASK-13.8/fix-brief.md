# Fix brief — TASK-13.8 (orchestrator, review r1 strengthening)

Review r1 had no BLOCKER/MAJOR. These are strengthen-only items the orchestrator chose to fix now. e2e/update.spec.ts is unlocked under TASK-13.8 for this.

## 1. MINOR src/ui/App.tsx:first-home-only-notice-untested
- Problem: nothing tests D-2/A-5 (the notice disappears once the user leaves Home that launch); removing `leftFirstHome` leaves every test green.
- Fix: in the "says so once" e2e (or a unit/acceptance test of App), after the notice is shown, leave Home (e.g. open Settings) and return, then assert `.home-update` has count 0. Prove it fails with `leftFirstHome` forced false, then restore; record in build-log.md.

## 2. NIT e2e/update.spec.ts:same-version-no-notice-timing
- Order the second relaunch's "no notice" check after the version check has completed (e.g. wait for the meta appVersion record / an observable signal), so it cannot pass early.

## 3. NIT playwright.config.ts:stale-service-worker-comment
- Update the comment: offline, privacy and update specs allow service workers.

## 4. Docs
- docs/ui/offline.md: note "use --workers 1 with --repeat-each for e2e/update.spec.ts" (per-port deploy state).

Remove or loosen no assertion.
