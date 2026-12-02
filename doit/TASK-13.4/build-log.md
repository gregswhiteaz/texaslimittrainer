## BUILD (2026-12-01) — BLOCKED on SPEC-02 (see blocked.json)

What was done:
- Precache Vite plugin + helpers (`tools/pwa/precache-plugin.ts`), service-worker template (`src/pwa/service-worker.js`), registration (`src/pwa/register-service-worker.ts`, `src/main.tsx`), `vite.config.ts`, `playwright.config.ts` (`serviceWorkers: 'block'`), `eslint.config.js` (serviceworker globals), e2e helpers + offline spec, `tests/pwa/*` (AC4 acceptance + 3 unit files), `docs/ui/offline.md`.
- Finding: the first offline run failed in Chromium (scripts/CSS `net::ERR_FAILED`). `vite preview` sends `Vary: Origin` on every file and the `crossorigin` script/link requests carry `Origin`, so `cache.match(request)` missed. Fixed with `{ ignoreVary: true }` on the cache lookups (unit-tested).
- `tests/support/sandbox.ts`: `tools/pwa/precache-plugin.ts` added to `CONFIG_FILES`, because the sandbox copies `vite.config.ts`, which now imports it.
- Blocked: SPEC-02's "Hand #n review panel appears for each hand 2-20 in which the user acts" contradicts A-8 (fold hands 2-20) plus the app's rule that a lone preflop fold opens no review (REQ-043.12). The literal assertion failed at Hand #2 in both browsers. The offline spec now asserts the recommended reading (blocked.json option 1).

Commands and results:
- `npx vitest run tests/pwa`: 4 files, 18 tests passed.
- Offline e2e spec (both browsers): 6/6 passed. Measured 20-hand offline session: 5.1 s Chromium, 5.3 s WebKit (A-7).
- `npm run lint`: clean. `npm run typecheck`: clean.
- `npm test`: 504 files passed, 12 skipped; 1986 tests passed, 69 skipped, 0 failed.
- `npx playwright test`: first run 801 passed, 1 failed, 34 skipped. The failure was webkit `table-motion.spec.ts` "with reduce motion on no animation or transition runs" (3 animations). Rerun alone with `--repeat-each=5`: 35/35 passed. Second full run: 802 passed, 34 skipped, 0 failed (2.9 m).
- `TLH_SLOW_TESTS=1 npx playwright test e2e/realistic-pace.spec.ts e2e/speed-choice.spec.ts e2e/table-speed.spec.ts`: 25 passed, 1 skipped, 0 failed (7.6 m).
