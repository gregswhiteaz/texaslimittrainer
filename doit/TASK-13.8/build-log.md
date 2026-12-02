# TASK-13.8 build log

## BUILD

- Storage: `src/storage/app-version-record.ts` (key, interfaces, parser) and `readLastRunVersion` / `writeLastRunVersion` on the app store, copied from the action-log preference pattern. `NewerDataError` next to `MigrationError`.
- `src/pwa/update-notice.ts`: `checkUpdate` (§5 algorithm), memoised `launchUpdateNotice` (logs `App version could not be recorded` and resolves null on failure). `App` reads it in a mount effect (after `launchReady`, so after migrations) and passes it to Home until the screen first leaves Home; `leftFirstHome` starts as the `returned` prop, so a Return Home remount shows no notice (A-5). No timers.
- AC#7: `launchReady` turns a `VersionError` into `NewerDataError` ahead of a strategy failure; `AppRoot` renders `NewerDataScreen` after the migration screen.
- AC#8: the worker's install gives `cache.addAll` `Request`s with `cache: 'reload'`.
- Update server: `tools/e2e/update-server.ts` + `tools/e2e/serve-updates.ts`, third `webServer`, `TLH_E2E_APP_VERSION` in `vite.config.ts`. Checked by hand: builds 1.0.0/1.0.1 differ in the JS bundle name; `GET /` and deploy work per port; `/../n/index.html`, `/%2e%2e/...`, `/..%2f...` give 404.
- `serve-updates.ts` loads `./update-server.ts` with a dynamic `import()` of its URL plus a type-only import: Node runs the file directly (needs the `.ts` extension), and the tsconfig has no `allowImportingTsExtensions` (TS5097), the same constraint TASK-1.53 hit.
- e2e findings while writing `e2e/update.spec.ts`:
  - `framenavigated` also fires for the Table's same-document history entries, so main-frame document loads are counted with `domcontentloaded`.
  - `page.clock` is per context, so the relaunched pages are paused too; `axeWithPausedClock`'s blob: worker is blocked by the production CSP, so the spec calls `context.clock.resume()` before the N+1 relaunch and uses plain axe.
  - WebKit reports `registration.update()`'s own `/sw.js` fetch as a page request (not from the worker). The SPEC-02 request check allows at most that one `/sw.js` request; every other request since the deploy must be `/` or one of N's precache files and come from the service worker.
  - The relaunch race (§7) never showed: Chromium and WebKit both ran N+1 on the first navigation after `page.close()`, with no wait (4 serial repeats per browser, all green).
  - `--repeat-each` with several workers runs copies of the serial group in parallel against the same port's deploy state and can fail; normal runs keep each project's update tests in one worker on its own port.
- `e2e/newer-data.spec.ts` (4173, CSP-free) uses `axeWithPausedClock`.
- Locked tests: only the D-7 edits, made with Edit; no assertion removed or loosened.
- A-10 runtime: `e2e/update.spec.ts` takes about 7 s per project (Chromium: 3.5 s, 2.4 s, 0.3 s, 0.5 s; WebKit: 2.9–4.2 s, 1.7 s, 0.4 s, 0.6 s). It stays in the normal suite.
- Commands and results:
  - `npx vitest run tests/pwa tests/e2e-tools tests/ui/home-update.acceptance.test.tsx tests/ui/newer-data.acceptance.test.tsx tests/ui/migration-error.acceptance.test.tsx tests/ui/launch.acceptance.test.ts`: all green.
  - `npm run format`, `npm run lint`, `npm run typecheck`: clean.
  - `npm test` (run alone): 512 files passed, 12 skipped; 2021 tests passed, 69 skipped; coverage thresholds held (all files 90.8% statements).
  - The first gate run failed `npm test` with timeouts only (bot-banter beforeAll, maniac, check-styles, games, style-bots: none touched here). It ran while my full `npm run e2e` was still going in the background. The same suite passed when run alone (above).
  - `npm run e2e` (both projects, all three web servers: 4173, 4174, 4175/4176): 818 passed, 34 skipped (3.5 min).
  - SPEC-14 set (`last-config`, `reset-data`, `offline`, `privacy`, `migration-failure`, `schema-migration`, plus `persistent-storage`, `home`): 70 passed, 2 skipped.
  - `npx playwright test e2e/update.spec.ts --repeat-each=4 --workers=1`: 32 passed (42 s).
  - `TLH_SLOW_TESTS=1 npx playwright test e2e/realistic-pace.spec.ts e2e/speed-choice.spec.ts e2e/table-speed.spec.ts` (both browsers): 25 passed, 1 skipped (7.6 min).
  - `npm run playtest -- --hands 10000`: 0 invariant violations.
- Scope: 30 files and 1432 changed lines, against a budget of 29 files and 1350 lines (warn only).
- Index note: an intent-to-add (`add -N`), run to measure the diff, left the new files as intent-to-add entries in the index. No content was staged or committed. The hook blocked undoing it.
- The story doc (`backlog doc create`, SPEC-16) is left to the orchestrator's docs step.

## FIX r1 (orchestrator strengthening)

- 1 MINOR first-home-only-notice-untested: fixed. "says so once" now clicks `← Home` from Settings on the first N+1 launch and asserts `.home-update` count 0 and no notice status. Proof: with `updatedTo={false && leftFirstHome ? null : updatedTo}` (leftFirstHome forced false) the test failed in Chromium and WebKit at the new `.home-update` toHaveCount(0) (2 failed); App.tsx restored byte-for-byte (no diff).
- 2 NIT same-version-no-notice-timing: fixed. The second relaunch adds an init script (`watchAppVersionRead`) that flags a successful IDB `get('appVersion')`; the test polls that flag, waits two animation frames, then checks no notice.
- 3 NIT stale-service-worker-comment: fixed. `playwright.config.ts` comment names offline, privacy and update specs.
- 4 Docs: fixed. `docs/ui/offline.md` notes `--workers 1` with `--repeat-each` for `e2e/update.spec.ts` (per-port deploy state).
- No assertion removed or loosened.
- Commands: `npx playwright test e2e/update.spec.ts --repeat-each=3 --workers 1` (both browsers): 24 passed. `npm run lint`, `npm run typecheck`: clean. `npm test`: 512 files passed, 12 skipped; 2021 tests passed, 69 skipped. `npm run e2e`: 818 passed, 34 skipped (2.8 min).
