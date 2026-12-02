# TASK-13.12 build log

## BUILD (2026-12-02)
- `npm install --save-dev --save-exact jpeg-js@0.4.4` (ships `index.d.ts`, so no local declaration file).
- Added `tools/pwa/app-icons.ts` and `tools/pwa/install-plugin.ts`, wired `installPlugin()` and `preview` port 4180 in `vite.config.ts`.
- Playwright: 4173 → `dist-e2e`; 4174 builds `dist-csp` then `rm -rf dist && cp -R dist-csp dist`. Ignore lists gained `dist-e2e`.
- `tests/support/image-assets.ts`: `ALLOWED_BUILD_IMAGES`, `findStrayBuildImages`. Locked `tests/toolchain/build-images.acceptance.test.ts` re-pinned exactly per D-7 (Prettier wrapped the `toHaveLength(1)` line).
- `tests/support/sandbox.ts` CONFIG_FILES gains the two new tools files: sandboxed `npm test` loads `vite.config.ts`, which now imports them.
- New tests: `tests/pwa/app-icons.test.ts` (2), `tests/pwa/install-build.acceptance.test.ts` (4), `tests/toolchain/e2e-build-folders.test.ts` (1), `e2e/install.spec.ts` (4 tests × 2 projects, 2 Chromium-only).
- Measured icon diffs (SPEC-05): logo 0.31–1.60 per channel (limit ≤ 6), mirrored 19.4–38.1 (limit ≥ 15), Chromium and WebKit alike. Chromium install test: event fired; negative control 0.
- Docs: README "Install as an app" + preview row, `docs/ui/install.md`, `docs/ui/offline.md:98` → 4180.

Commands:
- `npm run lint` — pass. `npm run typecheck` — pass. `npm run format` — run.
- `npm test` — exit 0: 518 files passed, 12 skipped; 2042 tests passed, 69 skipped.
- `npm run e2e` — exit 0: 840 passed, 46 skipped.
- `TLH_SLOW_TESTS=1 npx playwright test e2e/realistic-pace.spec.ts e2e/speed-choice.spec.ts e2e/table-speed.spec.ts` (chromium + webkit) — exit 0: 25 passed, 1 skipped (7.6 min).
- `npm run build` with a clean env — exit 0; `dist/index.html` has the CSP meta (1), the manifest and apple-touch-icon links; `dist/manifest.webmanifest` and the four `dist/icons/*.png` exist.
- Note (not changed, outside the spec's file list): `docs/ui/privacy.md:101,104` still say `npm run preview` → http://localhost:4173; with D-6 it is now 4180.
