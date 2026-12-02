---
id: doc-275
title: 'TASK-13.5: Keep all my data on this device with no third-party requests'
type: other
created_date: '2026-12-02T06:17:00Z'
updated_date: '2026-12-02T06:17:00Z'
---
# TASK-13.5: Keep all my data on this device with no third-party requests

Status: Done · Completed: 2026-12-01 · Epic: TASK-13 — Rely on a private offline app · Milestone: m-2 · Requirements: REQ-058.1, REQ-058.2, REQ-058.3 · Branch: doit/TASK-13.5

## What was asked
Prove and enforce the privacy promise. The app makes no request to any third party. It carries no tracking library. It asks for and stores no name, email, account, location or contact detail. A browser Content-Security-Policy (CSP) limits scripts, styles, connections and workers to the app's own origin. Spec: doit/TASK-13.5/spec.md.

## Assumptions made without asking — please review
Autopilot ran this story. Q-1 to Q-4 were auto-accepted with the recommended option. A-1 to A-11 are the spec's decisions.

| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| Q-1 (flag) | A test-only switch, `TLH_E2E_NO_CSP=1`, turns the CSP off in the build served on port 4173 for the existing e2e suite. Port 4174 serves the real production build (`dist-csp/`) for the new privacy spec. | yes | WebKit blocks `blob:` workers even with `bypassCSP`. About 65 locked specs use blob workers, and others inject inline styles or scripts. | Edit those locked specs, then drop the switch and the second server. |
| Q-2 to Q-4 | No locked spec is edited. Blob-worker, `addStyleTag` and `addScriptTag` specs keep running on 4173 without the CSP. | yes | Follows from Q-1. | Same as Q-1. |
| A-1 | Policy: `default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self'; worker-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'self'; form-action 'self'` | yes | `data:` images are needed for the CSS select arrow. The rest is standard hardening. | Edit `CONTENT_SECURITY_POLICY`. |
| A-2 | "CSP violation reported" means the browser's `securitypolicyviolation` event. There is no reporting endpoint. | yes | A report endpoint would itself be a network request. | Add a test-only endpoint. |
| A-3 | "App file" means `/`, `/sw.js` and every file in the build output (`listOutputFiles`). | yes | Avoids a hand-written list that goes stale. | n/a |
| A-4 | Stored records are covered by a static type walk over six root types plus a runtime walk over every IndexedDB store, localStorage, sessionStorage, cookie and Cache Storage. | yes | Meta records are untyped literals, so the static walk alone misses them. | n/a |
| A-5 | Personal-data words: name, email, mail, account, login, username, address, location, city, country, postcode, zip, phone, tel, mobile, contact, latitude, longitude, geo. They match whole words after camelCase and kebab splitting. | yes | Whole-word matching avoids false hits such as `scrollbar`. | Edit `PERSONAL_DATA_WORDS`. |
| A-6 | Allowed name-like stored paths: `HandRecord.seats[].name`, `SessionRecord.seats[].name`, `SessionRecord.nextBotName`, and (added in build) `SessionRecord.config.seats[].name`. All are app-generated (`'You'` or a bot name). | yes | Bot names are game content. A stale allowlist entry fails the test. | Rename the fields (touches locked parsers). |
| A-7 | The privacy session plays 30 hands with pinned replay words, hints on, then visits Home, Statistics and Settings. | yes | Deterministic, and covers every screen under the CSP. | n/a |
| A-8 | The probe's foreign origin is `http://third-party.invalid`, routed in Playwright so a failed CSP would visibly succeed. | yes | `.invalid` never resolves. | n/a |
| A-9 | The privacy e2e runs in the normal suite. It took 6.7 s (Chromium) and 7.1 s (WebKit). | yes | Under the 30 s estimate. | Move to the slow group. |
| A-10 | The vitest privacy files sit in `tests/privacy/` as `*.acceptance.test.ts`, so they run on every push. | yes | Same as TASK-13.4. | n/a |
| A-11 | URLs allowed in the bundle: `www.w3.org` (namespace identifiers) and `https://react.dev/errors/` (React error text). Neither is fetched. | yes | The current build contains exactly these two. | n/a |

## Clarifications and decisions
- Q-1 to Q-4 are in the table above. All were auto-accepted.
- D-1: the CSP is injected into the built `index.html` only. The dev server needs inline scripts and styles for hot reload, so it stays CSP-free.
- D-2: `injectCsp` places the meta right after `<meta charset>` and throws if that anchor is not found exactly once. It never ships silently without a CSP.
- D-3: two preview servers (Q-1).
- D-4: no new dependency. The static scans use the TypeScript compiler API.
- D-5 (added by the Spec Detective): the CSP is injected in `transformIndexHtml`, before `precachePlugin` hashes files in `closeBundle`. So the service-worker-cached `index.html` is the CSP one. `cspPlugin()` must stay listed before `precachePlugin()`. SPEC-13 checks this.
- Decision-10 applies: the app is not published, and users run the local build.

## What was built
- `tools/privacy/csp-plugin.ts`: `CONTENT_SECURITY_POLICY`, `injectCsp(html)` and the build-only Vite plugin `cspPlugin({ enabled })`.
- `tools/privacy/personal-data.ts`: `PERSONAL_DATA_WORDS`, `words`, `isPersonalDataText` and `personalDataKeys`. The static and e2e scans share them.
- `vite.config.ts`: registers `cspPlugin({ enabled: process.env.TLH_E2E_NO_CSP !== '1' })` before `precachePlugin()`. Only the exact value `1` disables the CSP.
- `playwright.config.ts`: two web servers. 4173 is the CSP-free `dist/` for the existing suite. 4174 is the real build in `dist-csp/` for the privacy spec.
- `.gitignore`, `.prettierignore`, `eslint.config.js`: ignore `dist-csp`.
- `tests/support/sandbox.ts`: copies `tools/privacy/csp-plugin.ts` into the toolchain sandbox. This was not in the spec's file list. Without it, two toolchain tests failed with TS2307. TASK-13.4 made the same fix.
- Tests: `e2e/privacy.spec.ts`, `tests/privacy/privacy-build.acceptance.test.ts`, `tests/privacy/personal-data.acceptance.test.ts`, `tests/privacy/privacy-helpers.test.ts`.
- `docs/ui/privacy.md`: what the app never sends, why each directive is there, and the two servers.
- No file under `src/` changed. 13 files and about 1082 lines were added, against a budget of 12 files and 950 lines (warning only). Most of the excess is the two static scans and the session helpers copied from the locked `e2e/offline.spec.ts`.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01 | AC4 | Acceptance build test of the CSP meta | PASS | Exactly one meta, equal to the policy, four directives at `'self'`, no unsafe/blob/wildcard, before the first script and link |
| SPEC-02 | AC2 | Acceptance scan of the build and `package.json` | PASS | Only the A-11 hosts. Synthetic URL and `@sentry/browser` are caught, so the scan can fail |
| SPEC-03 | AC3 | Static form-field walk | PASS | At least 16 fields, radio/checkbox only, no personal wording. A synthetic email field yields 3 findings |
| SPEC-04 | AC3 | Static stored-type walk | PASS | Name-like paths equal the allowlist exactly |
| SPEC-05 | AC1, AC3, AC6 | e2e 30-hand session on 4174, Chromium and WebKit | PASS | Every request is same-origin and an app file. 0 violations, 0 failures, nothing personal stored. The cached `index.html` carries the CSP |
| SPEC-06 | AC5 | e2e injected cross-origin script and fetch | PASS | Both blocked and a violation reported |
| SPEC-07 | AC5 | Negative control without CSP | PASS | The probe succeeds, so SPEC-06 is meaningful |
| SPEC-08, 09 | unit | Plugin and helper unit tests | PASS | |
| SPEC-10, 11 | regression | Existing suites unchanged, project checks, `src/` untouched | PASS | |
| SPEC-12 | docs | `docs/ui/privacy.md` | PASS | |
| SPEC-13 | D-5 | Plugin order, precache hash covers CSP `index.html` | PASS | Hash recomputed from disk |

- `npm test`: 507 files passed, 12 skipped. 1998 tests passed, 69 skipped. Coverage 90.84% statements.
- `npm run e2e` (both browsers, both servers): 808 passed, 34 skipped, 0 failed, 2.8 min.
- The opt-in slow group (realistic-pace, speed-choice, table-speed): 25 passed, 1 skipped.
- Lint, typecheck and format are clean. Branch CI on 7fc53ed7: success, and Visual: success.
- Judge round 1 passed all 13 items on the first try, with 0 send-backs. It also ran its own end-to-end check on a plain production build. That check covered offline relaunch, all screens, and the dev server (4175) still working.
- Gates ran twice (build-1, fix-2).

## Review
One round. No blocking findings.

### Non-blocking review notes (deliberately not fixed)
- Security MINOR (judge J-1-01), `playwright.config.ts:22`: the CSP-free e2e build is written to `dist/`. After `npm run e2e`, `dist/` has no CSP, and `npm run preview` serves `dist/` without rebuilding. The user runs the local build (decision-10), so this is user-visible. See follow-ups.
- Code NIT, `playwright.config.ts:29`: the 4174 server inherits `TLH_E2E_NO_CSP` from the shell. Setting `env: { TLH_E2E_NO_CSP: '' }` would prevent it. It is not silent: SPEC-05 would fail.

## How to try it
- `npm run build`, then `npm run preview`, then open DevTools and look for the CSP meta in `index.html`.
- `npx vitest run tests/privacy`
- `npx playwright test e2e/privacy.spec.ts`
- Full suite: `npm run e2e`.

## Run metrics
Questions 4 (auto-accepted) · assumptions 11 · review rounds 1 · judge rounds 1 · gate runs 2 · escalations 0 · changed lines about 1082 added, 7 removed across 13 files.

## Known limitations and follow-ups
- Meta CSP cannot use `frame-ancestors` or `report-uri`, so violations are only visible in the browser.
- Transitive dependencies in `package-lock.json` are not scanned. The bundle scan catches anything that ships.
- [trainer] Stale CSP-free `dist/` after `npm run e2e` (Security MINOR, judge J-1-01). Add this as an AC to TASK-13.12 (build and install from the local build). Either move the CSP-free test build to a test-only folder (for example `dist-e2e`, gitignored), or make the instructions and scripts ensure the served or installed build carries the CSP. This is user-visible, because the user runs the local build.

Not tracked (below the value bar):
- [infra] 4174 server inherits `TLH_E2E_NO_CSP` from the shell (NIT). Not a real failure: SPEC-05 fails loudly if it happens. Fix is `env: { TLH_E2E_NO_CSP: '' }` on that server.

## Lessons for the factory (proposals — not applied)
- The spec's file list missed `tests/support/sandbox.ts` again (TASK-13.4 had the same problem). Proposal: the spec template's checklist should say that a new file imported by `vite.config.ts` must be added to the sandbox `CONFIG_FILES`.
- A test-only switch that disables a security control should default to an isolated output folder. Proposal: add this to the spec checklist for security-related switches.
