# TASK-13.18 changes

- `tools/pwa/install-plugin.ts` — `appManifest(base = '/')` and `installHeadTags(base = '/')` (replaces `INSTALL_HEAD_TAGS`) prefix every install URL with the base; the plugin reads `config.base` in `configResolved`.
- `package.json` — new `build:pages` script (`vite build --base /texaslimittrainer/`).
- `playwright.config.ts` — new 4177 web server: Pages build in `dist-pages/`, served under `/texaslimittrainer/`; header comment lists the new spec.
- `e2e/support/offline.ts` — `relaunchOffline` takes an optional `path` (default `'/'`).
- `e2e/pages-base.spec.ts` — new acceptance spec (SPEC-01..SPEC-04).
- `tests/pwa/install-plugin.test.ts` — new unit tests (SPEC-05, SPEC-06).
- `tests/pwa/app-icons.test.ts` — fake resolved config gains `base: '/'`.
- `.gitignore`, `.prettierignore`, `eslint.config.js` — ignore `dist-pages`.
- `README.md` — Commands row for `npm run build:pages`.
- `docs/ui/install.md` — "GitHub Pages build" section; e2e ports now 4173–4177.

No new dependencies.
