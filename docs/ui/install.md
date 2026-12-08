# Install as an app (TASK-13.12, REQ-060.2, REQ-060.3, REQ-067.3)

TLH Trainer can be installed from Chrome or Safari on macOS and then opens from the Dock in its own window. The
app is published at https://gregswhiteaz.github.io/texaslimittrainer/ (the `npm run build:pages` build, deployed
by CI from `main`). It also installs from the production build served locally by `vite preview` at
http://localhost:4180 (base path `/`). Browsers treat `localhost` as a secure context, so install and the
service worker work without HTTPS.

## What the build adds

`installPlugin()` (`tools/pwa/install-plugin.ts`) runs in `npm run build` only (not in `npm run dev`):

- `manifest.webmanifest`: name and short name "TLH Trainer", `id`, `start_url` and `scope` `/`,
  `display: standalone`, background and theme colour charcoal `#0e0f12`, and three icons.
- `icons/icon-192.png` and `icons/icon-512.png` (`purpose: any`), `icons/icon-maskable-512.png` (`purpose:
maskable`, the logo at 410 px centred on black, inside the 80 % safe zone) and `icons/apple-touch-icon-180.png`
  (Safari).
- Four tags at the end of `<head>`, after the Content-Security-Policy meta: `<link rel="manifest">`,
  `<link rel="icon">` (the tab icon, `icons/icon-192.png`, so browsers do not request `/favicon.ico` at the site
  root), `<link rel="apple-touch-icon">` and `<meta name="theme-color">`. `index.html` itself is unchanged.

The icons are generated at build time from `src/assets/tlh-logo.jpg` and no other image
(`tools/pwa/app-icons.ts`): the JPEG is decoded with `jpeg-js`, resized with an area-average filter, padded on
black for the maskable icon and written as PNG with `node:zlib`. The same logo always gives byte-identical icons.
They are never committed, so the logo stays the only image in the repo. The build-output image check
(`findStrayBuildImages` in `tests/support/image-assets.ts`) allows the hashed logo and these four icons and names
any other image file.

The precache list (`sw.js`) includes the manifest and the icons, so the installed app launches offline after its
first visit. All install URLs are same-origin, so the CSP (`default-src 'self'`) allows them unchanged.

## Installing

1. `npm run build && npm run preview` (serves `dist/` at http://localhost:4180). Keep it running for the first
   launch; after that the service worker serves the app with the server stopped.
2. Chrome: open http://localhost:4180 and use the install icon in the address bar. DevTools → Application →
   Manifest shows "TLH Trainer", the icons and no errors.
3. Safari (macOS Sonoma or later, not Private Browsing): open http://localhost:4180 and choose File > Add to Dock.
   Keep the name "TLH Trainer".
4. Launch it from the Dock: it opens in its own window without tabs or address bar, titled "TLH Trainer", with
   the TLH logo icon.

### Data and origins

- The app's data belongs to its origin. Data saved under http://localhost:4173 (the old preview port) does not
  appear at http://localhost:4180; nothing is deleted. To see it, run `npm run preview -- --port 4173` (not
  while `npm run e2e` is running, which uses 4173) and open http://localhost:4173.
- A Safari Dock app keeps its own website data, separate from Safari: hands played in a Safari tab do not appear
  in the Dock app. Chrome's installed app shares its Chrome profile's data for the same origin.

## GitHub Pages build (TASK-13.18)

`npm run build:pages` runs `vite build --base /texaslimittrainer/` into `dist/` for
https://gregswhiteaz.github.io/texaslimittrainer/ (decision-12). The install plugin reads Vite's resolved
`base`, so the manifest `id`, `start_url` and `scope` are `/texaslimittrainer/`, the icons are
`/texaslimittrainer/icons/…`, and the head links are `/texaslimittrainer/manifest.webmanifest`,
`/texaslimittrainer/icons/icon-192.png` and `/texaslimittrainer/icons/apple-touch-icon-180.png`. The service worker registers at `/texaslimittrainer/sw.js`
with scope `/texaslimittrainer/`. `npm run build` is unchanged (everything at `/`).

To preview it, run `npm run build:pages && npm run preview -- --base /texaslimittrainer/` and open
http://localhost:4180/texaslimittrainer/. Use another port (`--port 4178`) if a root service worker from
http://localhost:4180 is installed in that browser, since it would answer the sub-path's navigations.
`e2e/pages-base.spec.ts` builds it into the test-only `dist-pages/` and serves it on 4177.

Deployment: every push to `main` whose checks all pass is deployed by the `Deploy to GitHub Pages` job in
`.github/workflows/ci.yml`; pull requests, other branches and the daily schedule never deploy.
`https://gregswhiteaz.github.io/texaslimittrainer` (no slash) redirects to the app.

## The e2e builds and `dist/`

`npm run e2e` builds the CSP-free test build into the test-only `dist-e2e/` (port 4173). The 4174 server builds
the CSP production build into `dist-csp/` and copies it to `dist/`, so after `npm run e2e` the folder
`npm run preview` serves always holds the production build with the Content-Security-Policy. The e2e servers use
4173–4177 and never clash with `npm run preview` on 4180.

## Tests

- `tests/pwa/install-build.acceptance.test.ts`: one production build; the manifest fields and icon sizes, the
  head tags after the CSP meta, the build-output image allow-list (with a stray image named in the failure) and
  the precache list.
- `tests/pwa/app-icons.test.ts`: exact resize, pad and PNG encoding on tiny fixtures; the plugin reads only the
  logo.
- `tests/toolchain/e2e-build-folders.test.ts`: no Playwright web server builds the CSP-free app into `dist/`.
- `e2e/install.spec.ts` (4174): Chromium fires `beforeinstallprompt` in a fresh full-Chromium profile and not
  with the manifest link removed; the head in Chromium and WebKit; each icon matches the logo redrawn by the
  browser and not the mirrored logo; `dist/` holds the CSP build after the servers start.

## Manual check (user)

Installing cannot be automated. Record in the TASK-13.12 notes, for Safari Add to Dock and for Chrome install:
the browser version and a screenshot of the standalone window. If Safari refuses to add the localhost build to
the Dock, record that and confirm the Chrome path.
