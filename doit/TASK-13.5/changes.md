# TASK-13.5 changes

- `tools/privacy/csp-plugin.ts` — new. `CONTENT_SECURITY_POLICY` (A-1), `injectCsp(html)` (D-2) and the build-only Vite plugin `cspPlugin({ enabled })` (`transformIndexHtml`, D-1, D-5).
- `tools/privacy/personal-data.ts` — new. `PERSONAL_DATA_WORDS` (A-5), `words`, `isPersonalDataText`, `personalDataKeys` (shared by the static and e2e scans).
- `vite.config.ts` — registers `cspPlugin({ enabled: process.env.TLH_E2E_NO_CSP !== '1' })` before `precachePlugin()` (D-3, D-5).
- `playwright.config.ts` — `webServer` becomes two servers: 4173 CSP-free (`TLH_E2E_NO_CSP=1`, `dist/`) for the existing suite, 4174 the real production build in `dist-csp/` for `e2e/privacy.spec.ts` (D-3).
- `.gitignore`, `.prettierignore`, `eslint.config.js` — ignore `dist-csp`.
- `tests/support/sandbox.ts` — adds `tools/privacy/csp-plugin.ts` to `CONFIG_FILES`. The sandbox copies `vite.config.ts`, which now imports the plugin. Without it, `tests/toolchain/typecheck.test.ts` and `tests/toolchain/test-command.test.ts` fail with `Cannot find module './tools/privacy/csp-plugin.js'` (verified). Not in the spec's file list. This is the same fix TASK-13.4 made for `precache-plugin.ts`. The file is in `test_snapshot`, not in any `locked_tests`.
- `e2e/privacy.spec.ts` — new. Acceptance SPEC-05, SPEC-06, SPEC-07 (Chromium and WebKit).
- `tests/privacy/privacy-build.acceptance.test.ts` — new. Acceptance SPEC-01, SPEC-02, SPEC-13.
- `tests/privacy/personal-data.acceptance.test.ts` — new. Acceptance SPEC-03, SPEC-04.
- `tests/privacy/privacy-helpers.test.ts` — new. Unit SPEC-08, SPEC-09.
- `docs/ui/privacy.md` — new. Story documentation (SPEC-12).

No new dependencies.
