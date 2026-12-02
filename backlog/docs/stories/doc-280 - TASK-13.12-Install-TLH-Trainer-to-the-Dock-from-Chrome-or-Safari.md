---
id: doc-280
title: 'TASK-13.12: Install TLH Trainer to the Dock from Chrome or Safari'
type: other
created_date: '2026-12-02T14:40:00Z'
updated_date: '2026-12-02T14:40:00Z'
---
# TASK-13.12: Install TLH Trainer to the Dock from Chrome or Safari

Status: Done (AC#4, AC#5, DoD#1 unticked: manual check is the user's) · Completed: 2026-12-02 · Epic: TASK-13 — Rely on a private offline app · Milestone: m-2 · Requirements: REQ-060.2, REQ-060.3, REQ-061.3, REQ-063.4, REQ-067.3 · Branch: doit/TASK-13.12

## What was asked
A learner can install TLH Trainer from the locally served production build: Chrome through its install control, Safari through File > Add to Dock. It then opens in its own window with the TLH logo. That needs a web manifest, icons generated from the logo at build time, and the head links Safari and Chrome read. AC#9 also asked that the CSP-free e2e build stop overwriting the folder the user serves (TASK-13.5 security MINOR). Spec: doit/TASK-13.12/spec.md.

Correction recorded in the spec (decision-10): the app is not published. "Deployed base path" and "HTTPS" mean the production build served by `vite preview` at `/` on localhost, a secure context. `start_url`, `scope` and `id` are `/`.

## Manual check — yours to do (SPEC-09: AC#4, AC#5, DoD#1)
These stay UNTICKED. Run:
1. `npm run build && npm run preview` (serves http://localhost:4180).
2. Chrome (latest): open http://localhost:4180, click the install control in the address bar, confirm "TLH Trainer", launch it. Expect its own window with no tabs or address bar, titled "TLH Trainer", with the logo icon.
3. Safari (macOS Sonoma or later, Safari 17+): open http://localhost:4180, choose File > Add to Dock, keep the name "TLH Trainer", launch from the Dock. Same expectations.
4. Record both browser versions and a screenshot of each standalone window in the TASK-13.12 notes.

Safari from localhost is believed to work (Add to Dock is in Safari 17+ outside Private Browsing, and localhost counts as a secure context) but this is unconfirmed. If Safari refuses, record that and confirm the Chrome path. A Safari Dock app keeps its own website data, so hands played in a Safari tab do not appear in it.

## Assumptions made without asking — please review
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| Q-1 (flag) | New devDependency `jpeg-js` 0.4.4 (BSD-3-Clause, zero deps, pinned) decodes the logo at build time. Auto-accepted. | yes | Node has no JPEG decoder. Build-time only; nothing ships in the bundle. Security review: `npm audit` clean, 0.4.4 fixes CVE-2022-25851. | Replace with committed PNGs plus an allow-list change. |
| Q-5 (flag) | `vite preview` now uses port 4180 (strictPort). An app installed at localhost:4180 has its own storage, so data saved under localhost:4173 does not appear there. Nothing is deleted. Auto-accepted. | yes | Separates the installed app's origin from e2e's CSP-free 4173 server. | Remove `preview` in `vite.config.ts`. To see old data run `npm run preview -- --port 4173` (not during `npm run e2e`); docs/ui/install.md says so. |
| Q-2 | Locked `tests/toolchain/build-images.acceptance.test.ts` (TASK-4.4) re-pinned per D-7: the logo must appear exactly once and `findStrayBuildImages` must be empty. | yes | Build now has 4 PNG icons. The "only brand images" intent is kept via an allow-list. | Revert the test and the allow-list. |
| Q-3 | `short_name` is "TLH Trainer". | yes | Recommended. | Edit `appManifest()`. |
| Q-4 | `theme_color` is `#0e0f12` (app background). | yes | Recommended. | Edit manifest and head tag. |
| A-1 | Icons come from `src/assets/tlh-logo.jpg` (512 px), not the 1024 px brand file. | yes | Same file the app ships; build does not read `dreams/`. | Change `LOGO_PATH`. |
| A-2 | Fixed icon URLs under `/icons/`: 192, 512, maskable 512, apple-touch 180. Manifest at `/manifest.webmanifest`. | yes | Fixed URLs let installed apps refetch icons; keeps one `.jpg` in `dist/assets`. | Hashed names. |
| A-3 | Maskable icon: logo at 410 px (80 %) on a black 512 square. | yes | Safe zone; logo field is black. | Change `ICONS`. |
| A-4 | Resize is an in-repo area-average (box) filter. | yes | Exact for downscaling, no dependency. | Use a library. |
| A-5 | The 4174 server builds `dist-csp` then `rm -rf dist && cp -R dist-csp dist`. | yes | POSIX tools on macOS and CI. | Second build or node script. |
| A-6 | Plugin is build-only; `npm run dev` has no manifest or icons. | yes | Install is supported only from the production build. | Dev middleware. |
| A-7 | The installability test uses full Chromium (`channel: 'chromium'`) with a persistent profile on 4174. | yes | The headless shell never fires `beforeinstallprompt`; the dry-run showed this setup discriminates. | Headed Chromium. |
| A-8 | Icon pixel thresholds: mean abs RGB diff ≤ 6 vs the logo, ≥ 15 vs the mirrored logo. | yes | Measured 0.31–1.60 genuine, 19.4–38.1 mirrored, in Chromium and WebKit. | Tune thresholds. |

## Clarifications and decisions
Q-1 to Q-5 were auto-accepted with the recommended option (autopilot). See the table above. Decisions in the spec:
- D-1: icons and manifest are emitted by the Vite build, never committed under `src/` or `public/`.
- D-2: head tags are injected after the CSP meta, which keeps the locked privacy-build order check green. `index.html` is unchanged.
- D-3 (AC#9): 4173 (CSP-free) builds and serves `dist-e2e/`. 4174 builds `dist-csp/` then copies it to `dist/`, so `dist/` always holds the CSP build and the locked `error-recovery`, `splash` and `play-money` specs need no edit.
- D-4: installability is proven by `beforeinstallprompt`, with a negative control.
- D-5, D-6, D-7: dependency, port 4180 and the locked-test edit (Q-1, Q-5, Q-2).

## What was built
- `tools/pwa/app-icons.ts`: decode logo JPEG, area-average resize, pad, PNG encoder (`node:zlib`), `ICONS` table, `generateIcons`.
- `tools/pwa/install-plugin.ts`: `appManifest()`, `INSTALL_HEAD_TAGS`, build-only `installPlugin()` that emits `manifest.webmanifest` and `icons/*.png` and injects the manifest link, apple-touch-icon link and `theme-color` meta. The precache plugin picks the new files up automatically.
- `vite.config.ts`: plugin wired in; `preview: { port: 4180, strictPort: true }`.
- `playwright.config.ts`, `.gitignore`, `.prettierignore`, `eslint.config.js`: `dist-e2e` folder rule (AC#9).
- `tests/support/image-assets.ts`: `ALLOWED_BUILD_IMAGES`, `findStrayBuildImages`.
- Tests: `tests/pwa/app-icons.test.ts`, `tests/pwa/install-build.acceptance.test.ts`, `tests/toolchain/e2e-build-folders.test.ts`, `e2e/install.spec.ts`.
- Docs: README "Install as an app", new `docs/ui/install.md`, port fixes in `docs/ui/offline.md` and `docs/ui/privacy.md`.
- No change under `src/`.

### Recorded deviations
- `tests/support/sandbox.ts` CONFIG_FILES gains the two new tools files, because `vite.config.ts` now imports them and sandboxed `npm test` would not load the config.
- `jpeg-js` is called with `formatAsRGBA: false` (3-channel output, simpler than dropping alpha). The package ships its own types, so no `jpeg-js.d.ts`.
- Orchestrator doc fixes: `docs/ui/privacy.md` port 4173 → 4180, and `docs/ui/install.md` how to reopen 4173 (review r1 MINOR).
- Scope: 20 files and about 921 lines, against a budget of 18 and 760.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01 manifest and icons | AC#1, DoD#2-3 | `install-build.acceptance.test.ts` | PASS | judge round 1 |
| SPEC-02 Chromium installable | AC#2 | `e2e/install.spec.ts` (event fires; 0 without manifest) | PASS | event in ~208 ms at 4180, no CSP errors |
| SPEC-03 head in WebKit and Chromium | AC#3 | `e2e/install.spec.ts` | PASS | judge round 1 |
| SPEC-04 tags after CSP meta | AC#3 | `install-build.acceptance.test.ts` | PASS | |
| SPEC-05 icons are the logo | AC#6, AC#8 | `e2e/install.spec.ts` pixel diff | PASS | diffs per A-8 |
| SPEC-06/07 icons only from logo; exact resize, pad, PNG | AC#8 | `app-icons.test.ts` | PASS | |
| SPEC-08 build image allow-list | AC#8 | `install-build.acceptance.test.ts` | PASS | |
| SPEC-09 manual install, Safari and Chrome | AC#4, AC#5, DoD#1 | manual | NOT RUN (user) | see the manual check above |
| SPEC-10 `dist/` holds CSP build | AC#9 | `e2e/install.spec.ts` | PASS | |
| SPEC-11 config never builds CSP-free into `dist` | AC#9 | `e2e-build-folders.test.ts` | PASS | |
| SPEC-12 precached, same-origin | AC#7 | `install-build.acceptance.test.ts` | PASS | |
| SPEC-13 whole suite | DoD | lint, typecheck, `npm test`, `npm run e2e` | PASS | 2042 unit passed, 69 skipped; e2e 840 passed, 46 skipped |

- Judge round 1: all 12 automated items PASS. The recorded verdict is FAIL only because SPEC-09 is manual, so AC#4, AC#5 and DoD#1 are unproven by design. Branch CI run on head a42311fe passed all jobs.
- Gate runs: 4 (build PASS, fix-2 FAIL, fix-3 PASS, fix-4 PASS). The artifacts do not record why fix-2 failed (its test command passed); fix-3 re-ran green with no code change noted.
- Slow tests run once at build (`realistic-pace`, `speed-choice`, `table-speed`): 25 passed, 1 skipped.

## Review
One round. Code review: no blocking findings. Security review: no findings (jpeg-js audited, input is a committed file, CSP unchanged).

### Non-blocking review notes (deliberately not fixed)
- MINOR `docs/ui/install.md:44` "Open 4173 again" had no instructions. It was fixed by the orchestrator after the review (recorded in qa.md), so nothing is left open.
- No NIT findings.

## How to try it
- `npm run build && npm run preview`, then open http://localhost:4180 and follow the manual check above.
- `npm test` and `npm run e2e` for the automated proof.
- `npx playwright install chromium` provides the full Chromium the install test needs.

## Run metrics
Questions asked: 5 (all auto-accepted) · assumptions logged: 8 in the spec (state.json shows 0) · review rounds: 1 · judge rounds: 1 · gate runs: 4 · escalations: 0 · changed lines: 921 across 20 files (budget 760 and 18).

## Known limitations and follow-ups
- [trainer] Run the manual SPEC-09 install in Chrome and Safari and record versions and screenshots. Owner: TASK-13.12 itself (AC#4, AC#5, DoD#1 stay unticked). This is the only open item.
- [trainer] If Safari refuses the localhost install, the story would need another route (HTTPS or publishing); decide only after the manual check. Owner: TASK-13.12.
- Installed app at 4180 has separate storage from 4173. This is documented; no change planned.

Not tracked (infra, below the value bar): the doit `verdict.py` gap below. It lives in the skill, not the repo, and did not cause a failure.

## Lessons for the factory (proposals — not applied)
- `verdict.py` exits 1 whenever a spec item is `manual`, so a correct run (all automated PASS) records a FAIL verdict and `unproven_ac`. Proposal: treat `manual` items as a distinct result ("PASS-WITH-MANUAL") that exits 0 and lists the unticked ACs. This run ticked exactly the items the judge proved.
- state.json showed `assumptions: 0` and `questions: 0` although the spec has 8 assumptions and 5 auto-accepted questions. Proposal: have the spec step update those counters.
- fix-2 gate failed with no recorded cause. Proposal: gate JSON should surface the failing check's name at top level.
- Scope came in 20 files and 921 lines against 18 and 760. The overshoot came from the sandbox file, docs ports and the review doc fix. Proposal: when spec adds a plugin imported by `vite.config.ts`, list `tests/support/sandbox.ts` and doc port references in the file list up front.
