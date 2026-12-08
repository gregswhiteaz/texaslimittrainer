# TASK-13.18 build log

## BUILD
- Install plugin: `appManifest(base)` / `installHeadTags(base)` (replaces `INSTALL_HEAD_TAGS`), `config.base` read in `configResolved`.
- Added `build:pages` script, 4177 Playwright server (`dist-pages`), `relaunchOffline(..., path)`, ignore entries, README row, install.md section.
- Tests: `e2e/pages-base.spec.ts` (SPEC-01..04), `tests/pwa/install-plugin.test.ts` (SPEC-05, 06); `tests/pwa/app-icons.test.ts` fake config gets `base: '/'`.
- Note: SPEC-03 says "`Back to Home` returns to Home"; the Statistics/Settings back button is labelled `← Home` (as in `e2e/a11y-sweep.spec.ts`), so the spec clicks that.
- Default build byte-identity: built `vite build` with HEAD's plugin and with the new plugin; `cmp` of `manifest.webmanifest` and `index.html` identical. Pages build: manifest id/start_url/scope `/texaslimittrainer/`, head links under it.
- `npx vitest run tests/pwa`: 9 files, 38 passed.
- `npx playwright test e2e/pages-base.spec.ts e2e/install.spec.ts e2e/offline.spec.ts`: 15 passed, 3 skipped (Chromium-only in webkit).
- `npm test`: 521 files passed / 12 skipped; 2047 tests passed, 69 skipped.
- `npm run lint`, `npm run typecheck`: clean. `npm run format` run.
- Scope: 12 files (budget 12); ~390 changed lines vs budget 330 (warn band), mostly the new e2e spec (copied `withFreshProfile` per spec §3).
- `npm run e2e`: 867 passed, 47 skipped. SPEC-08 command (build + preview 4180 + manifest scope /): exit 0.
