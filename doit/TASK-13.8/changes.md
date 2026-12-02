# TASK-13.8 changes

- `src/pwa/service-worker.js` — install precaches `new Request(url, { cache: 'reload' })` per listed file through `cache.addAll` (A-11, AC#8, SPEC-12).
- `src/storage/app-version-record.ts` — new. `APP_VERSION_KEY` (`'appVersion'`), `AppVersionReader`, `AppVersionWriter`, `parseAppVersionRecord` (D-1, A-3).
- `src/storage/hand-store.ts` — `readLastRunVersion` and `writeLastRunVersion` (strict durability) on the app store; re-exports `APP_VERSION_KEY`.
- `src/storage/migrations.ts` — `NewerDataError` (A-6).
- `src/pwa/update-notice.ts` — new. `updateNoticeText`, `checkUpdate`, memoised `launchUpdateNotice` (A-2, A-4).
- `src/ui/splash/launch.ts` — a storage rejection named `VersionError` logs `Stored data is newer than this version` and rejects with `NewerDataError`, ahead of a strategy failure (A-6).
- `src/ui/AppRoot.tsx` — `newerData` state; renders `NewerDataScreen` after the migration screen and before everything else (D-6).
- `src/ui/error/NewerDataScreen.tsx` — new. The AC#7 screen with the D-3 text as `NEWER_DATA_HEADING`, `NEWER_DATA_MESSAGE`, `NEWER_DATA_ACTION`; no controls.
- `src/ui/home/HomeScreen.tsx` — optional `updatedTo` prop and the `<p class="home-update" role="status">` line between header and body (D-2).
- `src/ui/App.tsx` — reads `launchUpdateNotice()` on mount and passes it to Home until the user first leaves Home in that launch; a Return Home remount starts with the notice off (A-5).
- `src/ui/styles.css` — `.home-update`.
- `vite.config.ts` — `__APP_VERSION__` uses `TLH_E2E_APP_VERSION` when set and non-empty (A-8).
- `playwright.config.ts` — comment names the offline, privacy and update specs as the ones allowing service workers (fix r1); third `webServer`: builds `dist-update/n` (1.0.0) and `dist-update/n1` (1.0.1) and runs the update server on 4175/4176 (D-5).
- `tools/e2e/update-server.ts` — new. `contentType`, `resolveFile`, `createUpdateServer` (per-server deploy state, long max-age, 404 outside the build, 400/405) (A-7).
- `tools/e2e/serve-updates.ts` — new. Entry: `--root`, `--ports`; listens on `localhost`. Loads `update-server.ts` with a dynamic `import()` of the `.ts` URL (Node runs the file directly, and the tsconfig has no `allowImportingTsExtensions`); a type-only import keeps it type-checked.
- `.gitignore`, `.prettierignore`, `eslint.config.js` — ignore `dist-update`.
- `tests/pwa/service-worker.test.ts` — install test expects one `Request` per file with `cache: 'reload'`; `Request` passed into the `vm` context; install-failure test also asserts no `skipWaiting` (SPEC-12).
- `tests/pwa/update-notice.acceptance.test.ts` — new. SPEC-06.
- `tests/pwa/update-notice.test.ts` — new. SPEC-08.
- `tests/ui/home-update.acceptance.test.tsx` — new. SPEC-07.
- `tests/ui/newer-data.acceptance.test.tsx` — new. SPEC-09.
- `tests/e2e-tools/update-server.test.ts` — new. SPEC-13.
- `e2e/update.spec.ts` — new. SPEC-01–05, SPEC-11 (Chromium and WebKit). Fix r1: leave Home and return asserts no notice (A-5); the second relaunch's no-notice check waits for the app's `appVersion` read (`watchAppVersionRead`) and two frames.
- `e2e/newer-data.spec.ts` — new. SPEC-10 (Chromium and WebKit).
- `e2e/last-config.spec.ts` — locked (TASK-2.10); exactly the D-7(a) edit.
- `e2e/reset-data.spec.ts` — locked (TASK-12.4); exactly the D-7(b1–b4) edits and the `withoutAppVersion` helper.
- `docs/ui/offline.md` — note to run `e2e/update.spec.ts` with `--workers 1` under `--repeat-each` (fix r1); "Updates" section, the e2e update server, install `cache: 'reload'`, tests; drops the "update experience is TASK-13.8" line (SPEC-16).
- `docs/ui/splash.md` — the newer-data screen (SPEC-16).

No new dependencies.
