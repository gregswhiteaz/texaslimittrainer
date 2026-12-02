# Spec: TASK-13.12 — Install TLH Trainer to the Dock from Chrome or Safari

Status: READY (approved 2026-12-02)
Task: TASK-13.12 · Parent/epic: TASK-13 · Requirements: REQ-060.2, REQ-060.3, REQ-061.3, REQ-063.4, REQ-067.3 · Dream: limit-holdem-trainer

## 1. Summary
The production build gains a web app manifest and four PNG icons, generated at build time from the TLH logo, plus the `<head>` links Safari and Chrome read when they install a site. With these, a learner can install TLH Trainer from the locally served production build: Chrome via its install control, Safari via File > Add to Dock. It then opens in its own window. The CSP-free e2e build moves out of `dist/` into a test-only `dist-e2e/`, so the folder the user serves always holds the CSP build (AC#9).

**Correction to the task description (decision-10, task notes 2026-12-01):** the app is not published. There is no GitHub Pages base path. "Deployed base path" and "served over HTTPS" mean the production build served locally by `vite preview` at base path `/` on `localhost`, which browsers treat as a secure context. `start_url`, `scope` and `id` are therefore `/`.

## 2. Scope
- In scope:
  - `tools/pwa/app-icons.ts`: decode the logo JPEG, area-average resize, pad, encode PNG, and the icon table.
  - `tools/pwa/install-plugin.ts`: the manifest object and the build-only Vite plugin `installPlugin()`. It emits `manifest.webmanifest` and `icons/*.png` and injects the three head tags.
  - Wiring in `vite.config.ts`, plus `preview: { port: 4180, strictPort: true }` (D-6).
  - E2E build folders in `playwright.config.ts`: 4173 builds and serves `dist-e2e/`. 4174 builds `dist-csp/` and then copies it to `dist/`.
  - A build-output image allow-list in `tests/support/image-assets.ts`. The locked `tests/toolchain/build-images.acceptance.test.ts` is updated exactly as D-7.
  - New tests (§10), the README install steps and `docs/ui/install.md`.
- Not doing:
  - No GitHub Pages, no base path other than `/`, and no HTTPS certificate setup.
  - No in-app "Install" button or `beforeinstallprompt` UI. Install is through the browser's own controls.
  - No manifest or icons from the dev server (`npm run dev`); the plugin is build-only (A-6).
  - No favicon change, no `shortcuts`, `screenshots`, `description` or `categories` in the manifest.
  - No change under `src/` and no Table timers.
  - No change to the locked specs `e2e/error-recovery.spec.ts`, `e2e/splash.spec.ts`, `e2e/play-money.spec.ts` or `e2e/privacy.spec.ts` (D-3 keeps them valid).
  - The manual install itself (AC#4, AC#5, DoD#1) is not automated. It stays unticked at Done, and the user owns the proof (§6 SPEC-09).
- Scope budget: files=18, lines=760

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | Icons are generated from `src/assets/tlh-logo.jpg` (512×512), not `dreams/limit-holdem-trainer/brand/tlh-logo.jpg` (1024×1024). | yes | AC#8 allows either. The build should not read the docs-only `dreams/` folder, and it is the same file the app already ships (splash spec checks the bytes). The two files differ in bytes; `src/assets` is the 512 px app copy. | Brand 1024 px original (slightly sharper 512 px icon). |
| A-2 | Icon set and URLs: `/icons/icon-192.png` (192, any), `/icons/icon-512.png` (512, any), `/icons/icon-maskable-512.png` (512, maskable) and `/icons/apple-touch-icon-180.png` (180). Manifest at `/manifest.webmanifest`. Fixed names, not content-hashed. | yes | The task names 192, 512, maskable and a 180 px apple-touch-icon. Fixed URLs let installed apps refetch icons. PNG under `icons/` keeps `e2e/splash.spec.ts`'s "exactly one `.jpg` in `dist/assets`" true. | Hashed names under `assets/`. |
| A-3 | The maskable icon draws the logo at 410×410 (80 %) centred on a 512×512 `#000000` square, offset 51 px. The other three are full-bleed resizes. | yes | 80 % is the maskable safe zone, and the logo's own field is black, so the padding is invisible. | Padding colour `#0e0f12`; 72 % content. |
| A-4 | Resampling is an area-average (box) filter: each output pixel is the coverage-weighted mean of the source pixels under its footprint, rounded half up. | yes | Exact for downscaling 512→192/180/410, about 30 lines, deterministic, no dependency. | Bilinear; Lanczos via a library. |
| A-5 | The 4174 server builds `dist-csp/` and then runs `rm -rf dist && cp -R dist-csp dist`. | yes | POSIX `cp` and `rm` exist on macOS and on CI's ubuntu-24.04. One build instead of two. | A second `npm run build` into `dist`; a node copy script. |
| A-6 | `installPlugin` is `apply: 'build'`, so `npm run dev` has no manifest link and no icons. | yes | Installing is only supported from the production build (decision-10). The source `index.html` stays unchanged, so dev shows no 404s. | Dev middleware serving generated files. |
| A-7 | AC#2 runs in a full Chromium (`channel: 'chromium'`, new headless) persistent profile launched by the spec itself, on 4174. | yes | Dry-run with Playwright 1.65 / Chromium 159: the default headless shell never fires `beforeinstallprompt`, and `Page.getInstallabilityErrors` returns `[]` even with no manifest. An incognito-style context reports `in-incognito`. A persistent `channel: 'chromium'` context fired the event in 78 ms with the manifest, and did not fire it in 8 s with the manifest link removed (`no-manifest`). `npx playwright install chromium` installs both Chromium builds. | Headed Chromium (no display in CI). |
| A-8 | Pixel thresholds for "derived from the logo": per-channel mean absolute RGB difference ≤ 6 against the logo redrawn by the browser into the icon's content box on black, and ≥ 15 against the mirrored logo (negative control). | yes | Dry-run with sips-made icons: genuine 0.12–2.07, mirrored 21.2–33.3. | Exact byte comparison with a second implementation (would test the code against itself). |

## 3. Current system
- Build: Vite 8 (rolldown). `vite.config.ts:11` plugins are `[react(), cspPlugin(...), precachePlugin()]`. `npm run build` → `dist/` and `npm run preview` serves `dist/` on Vite's default port 4173 (`package.json` scripts, `README.md:40-41`).
- CSP: `tools/privacy/csp-plugin.ts:4-5` sets `default-src 'self'` (so `manifest-src` falls back to `'self'`) and `img-src 'self' data:`. `injectCsp` puts the meta right after `<meta charset>` (`:10-19`). The locked `tests/privacy/privacy-build.acceptance.test.ts:117-118` requires the CSP meta before the first `<link` and the first `<script`.
- Precache: `tools/pwa/precache-plugin.ts:66-84` lists every output file in `closeBundle` (post), so emitted manifest and icons are precached automatically. Dry-run confirmed: `PRECACHE_FILES` included `icons/icon-192.png` and `manifest.webmanifest`.
- Head: `index.html:6` already has `<title>TLH Trainer</title>`. No manifest or icon links yet.
- Brand: charcoal `#0e0f12` is the app background (`src/ui/styles.css:3`, `dreams/limit-holdem-trainer/report.md:552`). Red accent `#d7262e` (`src/ui/styles.css:543`). The logo is a 512×512 RGB JPEG on a black field (`src/assets/tlh-logo.jpg`).
- Image checks: `tests/support/image-assets.ts:8` `ALLOWED_IMAGES = ['src/assets/tlh-logo.jpg']` scans `src` and `public` (`:10`). The build-output check `tests/toolchain/build-images.acceptance.test.ts:23-25` (locked, TASK-4.4) expects exactly one image, matching `assets/tlh-logo-*.jpg`.
- E2E servers: `playwright.config.ts:23-46`. 4173 builds CSP-free into `dist/` (`TLH_E2E_NO_CSP=1`); this is the AC#9 defect. 4174 builds `dist-csp/`; 4175/4176 serve `dist-update/`. Default `serviceWorkers: 'block'` (`:15`).
- Specs that read build folders from disk:
  - `e2e/error-recovery.spec.ts:27,185-190` reads `dist/` for `__tlhFault`.
  - `e2e/splash.spec.ts:13,193-195` expects exactly one `.jpg` in `dist/assets`, equal to the logo.
  - `e2e/play-money.spec.ts:208-211` scans `dist/` js/html/css.
  - `e2e/privacy.spec.ts:39,269` lists `dist-csp/` as the allowed request paths.
  - `e2e/update.spec.ts:56` reads `dist-update/`.
- Ignore lists name the build folders: `.gitignore:2-4`, `.prettierignore:1-3`, `eslint.config.js:18-20`.
- CI: e2e jobs run `npm run e2e` only (`.github/workflows/ci.yml:80`) and install browsers with `npx playwright install --with-deps chromium webkit` (`:66`). The checks job runs `npm run build` (`:113`).
- Tests: Vitest (`npm test`, coverage of `src/**` only, `vite.config.ts:22`); Playwright chromium and webkit at 1280×720 (`playwright.config.ts`). `tools/**` is type-checked (`tsconfig.json:23`) and linted with the type-stripping rules (`tools/lint/type-stripping.js`: no enums, JSON imports need `with { type: 'json' }`).
- Node 22.18 has `zlib.crc32` and `zlib.deflateSync`, so a PNG encoder needs no dependency. Node has no JPEG decoder (D-5: `jpeg-js`).

**Locked-test registry sweep** (every `doit/*/state.json` `locked_tests`), for files this task's changes could affect:
| File | Owner(s) | Effect of this task | Edit needed? |
|---|---|---|---|
| `tests/toolchain/build-images.acceptance.test.ts` | TASK-4.4 | Build output gains 4 PNGs, so `toHaveLength(1)` fails. | **Yes — D-7 (Q-2)** |
| `tests/ui/image-assets.acceptance.test.ts` | TASK-4.4 | Icons never exist under `src/` or `public/`. | No |
| `e2e/splash.spec.ts` | TASK-2.12 | Reads `dist/assets/*.jpg`. `dist/` now holds the CSP build from the same source (same hashed logo), and icons are PNG under `icons/`. | No (D-3, A-2) |
| `e2e/error-recovery.spec.ts` | TASK-11.15, TASK-13.1 | Reads `dist/` for `__tlhFault`. `dist/` is the CSP build of the same source. | No (D-3) |
| `e2e/play-money.spec.ts` | TASK-11.1, 12.1, 10.2, 2.15, 12.3 | Scans `dist/` js/html/css. Same as above. | No (D-3) |
| `e2e/privacy.spec.ts` | TASK-13.5 | Reads `dist-csp/`, which still exists. Manifest and icon requests are in that listing. | No |
| `tests/privacy/privacy-build.acceptance.test.ts` | TASK-13.5 | CSP meta must precede the first `<link`. The new tags go at the end of `<head>` (D-2, dry-run). | No |
| `tests/pwa/precache.acceptance.test.ts`, `e2e/offline.spec.ts` | TASK-13.4 | Precache list = output files, including the new ones. | No |
| `e2e/update.spec.ts` | TASK-13.8 | Uses `dist-update/`, untouched. | No |
| `e2e/launch-speed.spec.ts` | TASK-13.9 | Uses 4174 / `dist-csp`, untouched. | No |
| `tests/toolchain/build.test.ts` | TASK-1.1 | Builds into a temp dir; the index script still exists. | No |

- Existing code to reuse:
  - `tools/privacy/csp-plugin.ts` → plugin shape (`apply: 'build'`, `transformIndexHtml`) and `CONTENT_SECURITY_POLICY` for the AC#9 check.
  - `tools/pwa/precache-plugin.ts` → `listOutputFiles`, `readPrecacheList` for the precache assertions. The plugin itself already precaches the new files.
  - `tests/support/image-assets.ts` → `isImageFile`, `listFiles` for the build allow-list.
  - `tests/support/sandbox.ts` → `REPO_ROOT`, `TOOLCHAIN_TIMEOUT_MS`, `sandboxEnv` for spawning the build (as in `tests/privacy/privacy-build.acceptance.test.ts:77-87`).

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | Icons and manifest are produced in the Vite build (`generateBundle` → `this.emitFile`) and never written under `src/` or `public/`. The repo allow-list (`ALLOWED_IMAGES`) stays unchanged; a separate build-output allow-list is added. | Commit PNGs to `public/` and extend `ALLOWED_IMAGES`. | Matches "generated at build time" (AC#8), and the logo stays the only image in the repo (REQ-067.3). | no | n/a |
| D-2 | The head tags are injected by `transformIndexHtml` returning tag descriptors with `injectTo: 'head'` (appended before `</head>`). `index.html` stays unchanged. | Literal `<link>`s in `index.html` (Vite would try to resolve `/manifest.webmanifest` at build time and warn; tags would precede the CSP meta only if placed before charset). | Dry-run output places them after the CSP meta, viewport, title, script and stylesheet. That keeps the locked privacy-build order check green. | no | n/a |
| D-3 | AC#9: the 4173 CSP-free server builds and serves `dist-e2e/`. The 4174 server builds `dist-csp/` and then copies it to `dist/`. | Move 4173 to `dist-e2e` only (then `dist/` may be missing or stale, and the locked `error-recovery`, `splash` and `play-money` specs read it); point 4174 at `dist/` (breaks locked `privacy.spec.ts`, which reads `dist-csp`). | `dist/` always holds a fresh production CSP build after `npm run e2e`, so the three locked specs keep reading a real build of the same source. No locked e2e spec is edited. | no | n/a |
| D-4 | AC#2 is proven by `beforeinstallprompt` firing in a full-Chromium persistent profile, with a negative control (manifest link stripped → no event). | CDP `Page.getInstallabilityErrors` in the headless shell (returns `[]` even without a manifest; dry-run). | It is the event the AC names, and the dry-run showed it discriminates. | no | n/a |
| D-5 | Icons are generated at build time with devDependency `jpeg-js` 0.4.4 (BSD-3-Clause, pure JS, zero deps) to decode the logo; resize (A-4) and the PNG encoder (`node:zlib` `deflateSync` + `crc32`) are in-repo. Pin the exact version `0.4.4` in `package.json` like the other devDependencies. If `jpeg-js` ships no type declarations, add a minimal `declare module 'jpeg-js'` in `tools/pwa/jpeg-js.d.ts` typing only `decode(data, { useTArray: true, formatAsRGBA: true }) => { width; height; data: Uint8Array }`. | `sharp`; committed `sips` PNGs; Playwright canvas at build time | Runs on macOS and CI ubuntu; nothing new ships in the bundle. | yes | Approved by user (Q-1; auto-accepted 2026-12-02) |
| D-6 | `vite.config.ts` gets `preview: { port: 4180, strictPort: true }`. The user serves and installs from http://localhost:4180. The e2e servers keep their explicit `--port 4173/4174 --strictPort` (CLI overrides config). `docs/ui/offline.md:98` changes `http://localhost:4173` → `http://localhost:4180`, and the README and `docs/ui/install.md` name 4180. Data saved under localhost:4173 does not appear at 4180 (nothing is deleted); the docs say so. | Keep 4173 and document "don't run e2e while using the installed app" | Separates the installed app's origin from e2e's CSP-free 4173 server. | yes | Approved by user (Q-5; auto-accepted 2026-12-02) |
| D-7 | Locked-test edit, owner TASK-4.4, file `tests/toolchain/build-images.acceptance.test.ts` (unlock with `doit.py unlock TASK-13.12 tests/toolchain/build-images.acceptance.test.ts --reason "Q-2: build output now has the generated icons"`). Import changes: `import { findStrayBuildImages, isImageFile, listFiles } from '../support/image-assets';`. Test title unchanged. **Old** (lines 23–25): `const images = listFiles(outDir).filter(isImageFile);` / `expect(images).toHaveLength(1);` / `expect(images[0]).toMatch(/^assets\/tlh-logo-[\w-]+\.jpg$/);` **New**: `const images = listFiles(outDir).filter(isImageFile);` / `expect(images.filter((file) => /^assets\/tlh-logo-[\w-]+\.jpg$/.test(file))).toHaveLength(1);` / `expect(findStrayBuildImages(outDir)).toEqual([]);`. No other line changes. | Delete the test; non-image icon extensions | Keeps the "only brand images in the build" intent, now via the allow-list. | yes | Approved by user (Q-2; auto-accepted 2026-12-02) |

## 5. Design

### Files to create / modify
- `tools/pwa/app-icons.ts` — new: `decodeLogo`, `resizeArea`, `padSquare`, `encodePng`, `ICONS`, `generateIcons`.
- `tools/pwa/install-plugin.ts` — new: `LOGO_PATH`, `MANIFEST_PATH`, `appManifest()`, `INSTALL_HEAD_TAGS`, `installPlugin()`.
- `vite.config.ts` — add `installPlugin()` after `cspPlugin(...)`; `preview: { port: 4180, strictPort: true }` (D-6).
- `playwright.config.ts` — 4173 → `dist-e2e`; 4174 also refreshes `dist`; update the server and service-worker comments to name `e2e/install.spec.ts`.
- `package.json` — devDependency per Q-1.
- `package-lock.json` — regenerated by `npm install`.
- `.gitignore`, `.prettierignore`, `eslint.config.js` — add `dist-e2e`.
- `tests/support/image-assets.ts` — add `ALLOWED_BUILD_IMAGES` and `findStrayBuildImages(outDir)`. Existing exports are unchanged.
- `tests/toolchain/build-images.acceptance.test.ts` — locked (TASK-4.4); the exact edit in D-7, after `doit.py unlock`.
- `tests/pwa/app-icons.test.ts` — new unit tests.
- `tests/pwa/install-build.acceptance.test.ts` — new: one production build, manifest, head, images, precache.
- `tests/toolchain/e2e-build-folders.test.ts` — new: the Playwright webServer folder rule.
- `e2e/install.spec.ts` — new: installability, head in WebKit and Chromium, icon pixels, `dist/` CSP.
- `README.md` — "Install as an app" steps and the `preview` row.
- `docs/ui/install.md` — new: how install works, the files, the manual check, the Safari storage note.
- `docs/ui/offline.md` — line 98: `http://localhost:4173` → `http://localhost:4180` (D-6).

### Components, interfaces and data
- `tools/pwa/app-icons.ts`
  - `interface Rgb { width: number; height: number; data: Uint8Array }`: 3 bytes per pixel, row-major. Invariant `data.length === width*height*3`.
  - `decodeLogo(bytes: Uint8Array, path: string): Rgb`. Decodes the JPEG (`jpeg-js`, D-5) and drops alpha. Throws `Error(\`${path} is not a readable JPEG\`)` if the decoder throws. Throws `Error(\`${path} must be square, got ${w}x${h}\`)` if `w !== h`.
  - `resizeArea(src: Rgb, size: number): Rgb`: square output, area-average (A-4).
  - `padSquare(content: Rgb, size: number): Rgb`: `content` centred at offset `Math.floor((size - content.width) / 2)` on `#000000`. Throws if `content.width > size`.
  - `encodePng(img: Rgb): Uint8Array`: the PNG signature, then IHDR (8-bit, colour type 2 RGB, compression 0, filter 0, interlace 0), one IDAT = `deflateSync(rows, { level: 9 })` where each row is prefixed with filter byte 0, then IEND. Each chunk's CRC is `zlib.crc32(type ‖ data)`. The output is deterministic.
  - `ICONS: readonly { file: string; size: number; content: number; purpose: 'any' | 'maskable' | 'apple' }[]`:
    - `{ file: 'icons/icon-192.png', size: 192, content: 192, purpose: 'any' }`
    - `{ file: 'icons/icon-512.png', size: 512, content: 512, purpose: 'any' }`
    - `{ file: 'icons/icon-maskable-512.png', size: 512, content: 410, purpose: 'maskable' }`
    - `{ file: 'icons/apple-touch-icon-180.png', size: 180, content: 180, purpose: 'apple' }`
  - `generateIcons(logo: Rgb): { file: string; bytes: Uint8Array }[]`: for each `ICONS` entry, `encodePng(padSquare(resizeArea(logo, content), size))`.
- `tools/pwa/install-plugin.ts`
  - `LOGO_PATH = 'src/assets/tlh-logo.jpg'` (A-1) and `MANIFEST_PATH = 'manifest.webmanifest'`.
  - `appManifest()` returns this object. Serialized with `JSON.stringify(m, null, 2) + '\n'` (dry-run: Chromium parsed the equivalent with no errors):
    ```json
    {
      "id": "/",
      "name": "TLH Trainer",
      "short_name": "TLH Trainer",
      "start_url": "/",
      "scope": "/",
      "display": "standalone",
      "background_color": "#0e0f12",
      "theme_color": "#0e0f12",
      "icons": [
        { "src": "/icons/icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any" },
        { "src": "/icons/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any" },
        { "src": "/icons/icon-maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable" }
      ]
    }
    ```
  - `INSTALL_HEAD_TAGS: HtmlTagDescriptor[]`, each with `injectTo: 'head'`:
    - `{ tag: 'link', attrs: { rel: 'manifest', href: '/manifest.webmanifest' } }`
    - `{ tag: 'link', attrs: { rel: 'apple-touch-icon', href: '/icons/apple-touch-icon-180.png' } }`
    - `{ tag: 'meta', attrs: { name: 'theme-color', content: '#0e0f12' } }`

    Dry-run rendered them as the last three children of `<head>`:
    ```html
        <link rel="manifest" href="/manifest.webmanifest">
        <link rel="apple-touch-icon" href="/icons/apple-touch-icon-180.png">
        <meta name="theme-color" content="#0e0f12">
      </head>
    ```
  - `installPlugin(): Plugin` is `{ name: 'tlh-install', apply: 'build', configResolved(c) { root = c.root }, transformIndexHtml: () => INSTALL_HEAD_TAGS, generateBundle() { … } }`. `generateBundle` reads `resolve(root, LOGO_PATH)`, calls `decodeLogo` and `generateIcons`, and emits each icon and the manifest with `this.emitFile({ type: 'asset', fileName, source })`. It reads no other image file (AC#8).
- `tests/support/image-assets.ts` adds:
  - `ALLOWED_BUILD_IMAGES: readonly (string | RegExp)[] = [/^assets\/tlh-logo-[\w-]+\.jpg$/, 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon-180.png']`
  - `findStrayBuildImages(outDir: string): string[]`: image files of `listFiles(outDir)` that match no entry, sorted.

### Rules and algorithms
- Area-average example: 4×4 → 2×2, so each output pixel is the mean of its 2×2 block. A block of 0, 10, 20, 30 gives 15. 3×3 → 2×2: output (0,0) covers source x∈[0,1.5), y∈[0,1.5), with weights 1, 0.5, 0.5, 0.25 over pixels (0,0), (1,0), (0,1), (1,1), normalised by 2.25. Same size → identity. Rounding is half up (`Math.floor(v + 0.5)`).
- Pad example: content 410 in size 512 → offset 51. Rows 0–50 and 461–511, and columns 0–50 and 461–511, are `#000000`.
- Playwright `webServer` commands after the change:
  - 4173: `npm run build -- --outDir dist-e2e --emptyOutDir && npm run preview -- --outDir dist-e2e --port 4173 --strictPort` with env `TLH_E2E_NO_CSP: '1'`.
  - 4174: `npm run build -- --outDir dist-csp --emptyOutDir && rm -rf dist && cp -R dist-csp dist && npm run preview -- --outDir dist-csp --port 4174 --strictPort`.
  - 4175/4176: unchanged.
- Rule (AC#9): no `webServer` entry whose env sets `TLH_E2E_NO_CSP` may build or preview without `--outDir dist-e2e`. `dist` is written only by the CSP build.

### Error handling and configuration
- Missing logo: `generateBundle` throws `ENOENT … src/assets/tlh-logo.jpg`, and `npm run build` exits non-zero.
- Corrupt or non-square logo: the `decodeLogo` errors above fail the build, naming the path.
- The manifest content type comes from `vite preview` (sirv): `application/manifest+json` (dry-run `curl -I`).

## 6. Behaviour specification

### SPEC-01: The built manifest makes the app installable at `/`
- Verifies: AC#1, DoD#2, DoD#3
- Behaviour: Given `npm run build -- --outDir <tmp> --emptyOutDir` (env without `TLH_E2E_NO_CSP` and `NODE_ENV`) exits 0, When `<tmp>/manifest.webmanifest` is parsed as JSON, Then:
  - `name` is `"TLH Trainer"`, `short_name` is `"TLH Trainer"`, and `id`, `start_url` and `scope` are all `"/"`;
  - `display` is `"standalone"`, `background_color` is `"#0e0f12"` and `theme_color` is `"#0e0f12"`;
  - `icons` has the three entries of §5 in order;
  - for each entry, `<tmp>/<src without leading />` exists, starts with the PNG signature, and its IHDR width and height (bytes 16–23, big-endian) equal the `sizes` value.

  In particular there is a 192×192 and a 512×512 icon with `purpose: "any"`.
- Verification: acceptance `tests/pwa/install-build.acceptance.test.ts::the built manifest names TLH Trainer, scopes the app to / and lists 192 and 512 px icons`

### SPEC-02: Chromium reports the production build installable
- Verifies: AC#2, DoD#2
- Behaviour: Given the CSP production build on 4174, Chromium fires `beforeinstallprompt`, and does not without the manifest:
  - Given the CSP production build on `http://localhost:4174`, When a fresh persistent Chromium profile (`chromium.launchPersistentContext(<tmp dir>, { channel: 'chromium' })`) with an init script counting `beforeinstallprompt` events opens `/`, Then the count is ≥ 1 within 10 s, and no CSP console error mentions the manifest.
  - Negative control: Given a second fresh profile in which `page.route` strips `<link rel="manifest" …>` from the `/` document, When it opens `/` and waits 5 s, Then the count is 0.
  - The test runs only in the `chromium` project (`test.skip` otherwise).
- Verification: acceptance `e2e/install.spec.ts::Chromium fires beforeinstallprompt for the production build and not without its manifest`

### SPEC-03: The document head carries the title, apple-touch-icon and manifest link
- Verifies: AC#3, DoD#2, DoD#8
- Behaviour: Given the CSP production build on 4174, When it is loaded in WebKit (and in Chromium) and the head is read, Then:
  - `document.title` is `"TLH Trainer"`;
  - exactly one `link[rel="apple-touch-icon"]` has `href` `/icons/apple-touch-icon-180.png`, and that URL loads as an image of `naturalWidth` and `naturalHeight` 180;
  - exactly one `link[rel="manifest"]` has `href` `/manifest.webmanifest`, and fetching it returns status 200 with JSON `name` `"TLH Trainer"`.
- Verification: acceptance `e2e/install.spec.ts::the head has the TLH Trainer title, the 180 px apple-touch-icon and the manifest link`

### SPEC-04: The built index.html puts the install tags after the CSP meta
- Verifies: AC#3
- Behaviour: Given the same build as SPEC-01, When `<tmp>/index.html` is read, Then it contains each of the three §5 tags exactly once, each after the CSP `<meta http-equiv="Content-Security-Policy"`, and `<title>TLH Trainer</title>` exactly once.
- Verification: acceptance `tests/pwa/install-build.acceptance.test.ts::the built index.html links the manifest and the 180 px apple-touch-icon after the CSP meta`

### SPEC-05: Every icon is the TLH logo, resized and padded only
- Verifies: AC#6, AC#8, DoD#2
- Behaviour: Given 4174 is loaded, When the browser draws each of the four icons and the bytes of `src/assets/tlh-logo.jpg` (passed in as a `data:image/jpeg;base64,` URL; the CSP allows `img-src data:`) onto canvases of the icon's size, the logo at the icon's content box (§5 `ICONS`, offset `(size-content)/2`) on `#000000` with `imageSmoothingQuality = 'high'`, Then:
  - for every icon the per-channel mean absolute RGB difference is ≤ 6;
  - against the horizontally mirrored logo it is ≥ 15 (negative control, A-8).

  The manifest's icon `src`s and the head's apple-touch-icon `href` are exactly the four `ICONS` files.
- Verification: acceptance `e2e/install.spec.ts::every icon is the TLH logo resized and padded only`

### SPEC-06: Icons come only from the logo
- Verifies: AC#8, AC#6
- Behaviour: Given `installPlugin()` runs, Then it reads only the TLH logo:
  - Given `installPlugin()`, When its `generateBundle` runs against a temp root that contains `src/assets/tlh-logo.jpg` (a 4×4 test JPEG) plus a decoy `src/assets/other.png`, Then it emits exactly the four `ICONS` files and the manifest, and each emitted icon equals `generateIcons(decodeLogo(<logo bytes>))`.
  - Given a temp root without the logo, Then it throws an error naming `src/assets/tlh-logo.jpg`.
- Verification: unit `tests/pwa/app-icons.test.ts::installPlugin reads only the TLH logo and emits the four icons and the manifest`

### SPEC-07: Resize, pad and PNG encoding are exact
- Verifies: AC#6
- Behaviour: Given the pure helpers, When they run on tiny fixtures, Then the output is exact:
  - `resizeArea` follows the §5 worked examples (4×4→2×2 block mean of 15; 3×3→2×2 weights; identity at the same size).
  - `padSquare(410 → 512)` leaves rows and columns 0–50 and 461–511 at `#000000`, and pixel (51,51) equals content (0,0).
  - `encodePng` of a 2×1 image (`#ff0000`, `#00ff00`) starts with `89 50 4E 47 0D 0A 1A 0A`; IHDR reads width 2, height 1, depth 8, colour type 2; every chunk CRC matches `zlib.crc32`; and `inflateSync(IDAT)` equals `00 ff 00 00 00 ff 00`.
  - `decodeLogo` of a 4×2 JPEG throws `… must be square, got 4x2`, and of the bytes `[1,2,3]` throws `… is not a readable JPEG`.
- Verification: unit `tests/pwa/app-icons.test.ts::resizeArea, padSquare and encodePng produce exact pixels and a valid PNG`

### SPEC-08: The build image check accepts the logo and the icons and still names any other image
- Verifies: AC#7, DoD#2
- Behaviour: Given the same build as SPEC-01, When `findStrayBuildImages(<tmp>)` runs, Then:
  - it returns `[]`;
  - the image files of the output are exactly the logo (`assets/tlh-logo-*.jpg`) and the four icons.

  After writing an empty `<tmp>/assets/extra.webp` and `<tmp>/icons/icon-64.png`, it returns `['assets/extra.webp', 'icons/icon-64.png']`, and an `expect(found, 'Image files other than the TLH logo and its icons').toEqual([])` failure message contains `assets/extra.webp`. The locked TASK-4.4 build check is updated to the same allow-list (D-7).
- Verification: acceptance `tests/pwa/install-build.acceptance.test.ts::the build output images are the logo and its generated icons and any other image fails naming the file`

### SPEC-09: Manual install from Safari and Chrome on macOS (user-owned, stays unticked at Done)
- Verifies: AC#4, AC#5, DoD#1
- Behaviour: Installing cannot be automated in Playwright. The builder writes the steps in `docs/ui/install.md` and `README.md`. **AC#4, AC#5 and DoD#1 are left unticked when the task moves to Done. The proof moves to the user**, who records it in the task notes.
  - Given `npm run build && npm run preview` (serving http://localhost:4180) is running, When the user opens the app in Safari (macOS Sonoma or later), chooses File > Add to Dock, keeps the name "TLH Trainer" and launches it from the Dock, Then it opens in its own window without tabs or address bar, titled "TLH Trainer", with the TLH logo icon (AC#4).
  - The same holds for the latest Chrome using the address-bar install control (AC#5).
  - The user records both browser versions and a screenshot of each standalone window (DoD#1).
  - Safari note for the docs: Apple's Add to Dock (Safari 17+) works for any web page outside Private Browsing, and Safari treats `http://localhost` as a secure context, so the localhost install is expected to work. This is unconfirmed until the manual check; if Safari refuses, record that and confirm the Chrome path (task notes).
  - A Safari web app keeps its own website data, separate from Safari, so hands played in a Safari tab do not appear in the Dock app. Chrome's installed app shares its profile's data for the same origin. The docs say so.
- Verification: manual `docs/ui/install.md` steps, run by the user on macOS, recorded in the TASK-13.12 notes

### SPEC-10: The folder the user serves always holds the CSP build
- Verifies: AC#9, DoD#2
- Behaviour: Given `npm run e2e`, Then `dist/` holds the CSP build:
  - Given `npm run e2e` has started its web servers, When `dist/index.html` and `dist-e2e/index.html` are read from disk, Then `dist/index.html` contains `<meta http-equiv="Content-Security-Policy" content="${CONTENT_SECURITY_POLICY}"` and `dist-e2e/index.html` contains no `Content-Security-Policy`. So after `npm run e2e`, `npm run preview` (which serves `dist/`) serves the CSP build, and the CSP-free build never occupies `dist/`.
  - Runs once, in the `chromium` project.
- Verification: acceptance `e2e/install.spec.ts::after the e2e servers build, dist holds the CSP build and the CSP-free build is only in dist-e2e`

### SPEC-11: The Playwright config never builds the CSP-free app into dist
- Verifies: AC#9
- Behaviour: Given `playwright.config.ts`, Then only the CSP build is written to `dist`:
  - Given `playwright.config.ts` imported in Vitest, When its `webServer` entries are read, Then every entry whose `env.TLH_E2E_NO_CSP === '1'` has both `npm run build -- --outDir dist-e2e` and `npm run preview -- --outDir dist-e2e`, and no entry without `--outDir` in its build step sets `TLH_E2E_NO_CSP`.
  - The entry that writes `dist` (`cp -R dist-csp dist`) has no `TLH_E2E_NO_CSP` env.
  - `.gitignore`, `.prettierignore` and `eslint.config.js` ignore `dist-e2e`.
- Verification: unit `tests/toolchain/e2e-build-folders.test.ts::only the CSP build is written to dist and the CSP-free build stays in dist-e2e`

### SPEC-12: The manifest and icons are precached, so the installed app launches offline
- Verifies: DoD#13, DoD#9
- Behaviour: Given the production build, Then the install files are precached and same-origin:
  - Given the same build as SPEC-01, When `readPrecacheList(<tmp>/sw.js)` is read, Then it contains `manifest.webmanifest` and all four `icons/*.png`.
  - Every manifest and head URL is a same-origin root-relative path (starts with `/`, not `//`).
  - The locked `e2e/privacy.spec.ts` (4174, which now serves the manifest and icons) still passes, so no request leaves the app's own files (DoD#9).
- Verification: acceptance `tests/pwa/install-build.acceptance.test.ts::the manifest and icons are precached and every install URL is same-origin`

### SPEC-13: Whole-suite gates
- Verifies: DoD#3, DoD#4, DoD#5, DoD#6, DoD#7, DoD#10, DoD#11, DoD#12
- Behaviour: Given the change, When the full checks run, Then they pass:
  - `npm run lint` (including the headless-boundary rule that keeps engine, bots, advice and stats free of UI code, DoD#6), `npm run typecheck` and `npm test` (including the golden-spot suite and the coverage thresholds of `vite.config.ts:26-29`, DoD#4/#5) exit 0, and `npm run e2e` passes in chromium and webkit. CI is green on the branch (DoD#11).
  - DoD#7 (playtest) and DoD#10 (strategy content) do not apply: no engine, bot, advice or strategy-content change. CI's `npm run playtest -- --hands 10000 --seed 42` still runs.
  - DoD#12: `docs/ui/install.md` exists, and the story doc is published by the docs phase.
- Verification: command `npm run lint && npm run typecheck && npm test && npm run e2e`

## 7. Edge cases
- Missing, corrupt or non-square logo: SPEC-06 and SPEC-07 (build fails naming the file).
- A stray image added to the build or the repo: SPEC-08 (build), plus the existing `tests/ui/image-assets.acceptance.test.ts` (repo).
- Stale CSP-free `dist/` left from before this change: the first `npm run e2e` overwrites it via 4174 (SPEC-10). `npm run build` always writes the CSP build.
- The user's own `npm run preview` running while `npm run e2e` runs: preview uses 4180 and e2e uses 4173–4176, so there is no conflict (D-6).
- Installed app launched while the preview server is stopped: the service worker serves the precached app (SPEC-12; TASK-13.4). The first launch needs the server running (documented).
- Manifest blocked by the CSP: covered by SPEC-02 on the CSP build (`manifest-src` falls back to `default-src 'self'`).
- Concurrency of web-server builds: each server writes distinct folders (`dist-e2e`, `dist-csp`/`dist`, `dist-update`), so there is no race whether Playwright starts them in parallel or in sequence.

## 8. Security considerations
- Trust boundaries: the only input is the committed logo file, read at build time. Decoder failure fails the build, and no user input is involved.
- CSP: unchanged. Manifest and icons are same-origin, so `default-src 'self'` and `img-src 'self'` allow them, and the AC#2 test runs on the CSP build.
- New dependency: `jpeg-js` 0.4.4, D-5 (devDependency only; nothing new ships in the bundle; CI's `npm audit` covers it).
- The AC#9 fix removes the CSP-free build from the served folder (the TASK-13.5 security MINOR).
- Randomness, authn, secrets, logging: N/A.

## 9. Non-functional
- Build time: icon generation adds ≤ 1 s to `npm run build` on CI (decode 512² JPEG, three resizes, four deflates). Measured by comparing the `vite build` "built in" line before and after. The limit is informational, not a test.
- Size: the four PNGs total ≤ 600 KB (logo-like art at level 9). The SPEC-01 test asserts each icon is ≤ 300 KB.
- Determinism: the same logo gives byte-identical icons, so the precache version is stable across rebuilds (SPEC-07 encoder determinism).
- The e2e run adds one `cp -R` of the build (about 1 MB) and about 15 s for `e2e/install.spec.ts` (two Chromium profile launches with a 5 s negative wait).

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run build && npm run preview`. Open http://localhost:4180 in Chrome; the address bar shows the install control, and DevTools → Application → Manifest shows "TLH Trainer" with no errors and the icons. Then in Safari, File > Add to Dock and launch from the Dock.
- New tests:
  - `tests/pwa/install-build.acceptance.test.ts` → SPEC-01, SPEC-04, SPEC-08, SPEC-12 (one build in `beforeAll`, as in `tests/privacy/privacy-build.acceptance.test.ts:73-89`).
  - `tests/pwa/app-icons.test.ts` → SPEC-06, SPEC-07.
  - `tests/toolchain/e2e-build-folders.test.ts` → SPEC-11.
  - `e2e/install.spec.ts` → SPEC-02, SPEC-03, SPEC-05, SPEC-10.
  - `tests/toolchain/build-images.acceptance.test.ts` (locked, TASK-4.4): change exactly as D-7.
- Judge end-to-end scenario:
  1. Run `npm run e2e` and confirm `dist/index.html` has the CSP meta.
  2. Run `npm run build && npm run preview` and open it in Chrome; the install control appears; install it.
  3. The app opens in its own window named "TLH Trainer" with the logo icon.
  4. The Safari Add to Dock check is the user's (SPEC-09).

## 11. Open questions
None. Q-1 → D-5, Q-2 → D-7, Q-3 → `short_name` "TLH Trainer", Q-4 → `theme_color` `#0e0f12`, Q-5 → D-6; each Approved by user (Q-1…Q-5; auto-accepted 2026-12-02).

## 12. Clarifications log
See `doit/TASK-13.12/qa.md`.
