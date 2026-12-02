# TASK-13.5 build log

## BUILD

- Dry run: `npm run build` puts the §5 literal meta line directly after `<meta charset="UTF-8" />`, before the `<script>` and `<link>`. `TLH_E2E_NO_CSP=1 npm run build` has no meta.
- Implemented `tools/privacy/csp-plugin.ts`, `tools/privacy/personal-data.ts`, the plugin in `vite.config.ts` (before `precachePlugin`, D-5), and two Playwright preview servers (4173 CSP-free, 4174 `dist-csp/` real build, D-3). Added the `dist-csp` ignores.
- Deviation: `tests/support/sandbox.ts` gets `tools/privacy/csp-plugin.ts` in `CONFIG_FILES`. Without it, `tests/toolchain/typecheck.test.ts` and `tests/toolchain/test-command.test.ts` failed (`TS2307 Cannot find module './tools/privacy/csp-plugin.js'` in the sandbox copy of `vite.config.ts`). TASK-13.4 made the same fix. The file is not in any `locked_tests`. This makes 13 files against a budget of 12.
- A-6 dry-run finding: the static type walk also found `SessionRecord.config.seats[].name`. This is `SessionSeat.name`, the source of the seat names: `'You'` (`src/table/session.ts:188`) or a bot name (`src/table/session.ts:80`, `:189`). It was added to the allowlist with that reason. The e2e rule (paths end in `seats[].name` or equal `nextBotName`) already covers it.
- The privacy build test runs `npm run build` with `sandboxEnv()` and with `NODE_ENV` and `TLH_E2E_NO_CSP` removed. Vitest's inherited `NODE_ENV=test` made Vite build development React, whose `react.dev/link/...` warning URLs (and a `bugs.webkit.org` link) are not in the production bundle.
- A-9 runtime: the 30-hand privacy session took 6.7 s in Chromium and 7.1 s in WebKit (well under the 30 s estimate). The SPEC-06 and SPEC-07 probes take 0.35–0.6 s each.
- Commands:
  - `npx vitest run tests/privacy`: 12 passed.
  - `npx playwright test e2e/privacy.spec.ts`: 6 passed (both browsers).
  - `npm run format`, `npm run lint`, `npm run typecheck`: clean.
  - `npm test`: 507 files passed, 12 skipped; 1998 tests passed, 69 skipped.
  - `npm run e2e` (both projects, both servers started; `dist/` without the CSP, `dist-csp/` with it): 808 passed, 34 skipped (2.8 min).
  - `TLH_SLOW_TESTS=1 npx playwright test e2e/realistic-pace.spec.ts e2e/speed-choice.spec.ts e2e/table-speed.spec.ts` (both browsers): 25 passed, 1 skipped (7.8 min).
- Scope: 13 files, about 1090 changed lines against the 950 budget (warn only). Most of the difference is the two static scans and the e2e session helpers copied from the locked `e2e/offline.spec.ts`.
