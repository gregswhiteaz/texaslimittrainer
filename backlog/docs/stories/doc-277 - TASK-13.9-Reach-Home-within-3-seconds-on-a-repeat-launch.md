---
id: doc-277
title: 'TASK-13.9: Reach Home within 3 seconds on a repeat launch'
type: other
created_date: '2026-12-02T09:39:00Z'
updated_date: '2026-12-02T09:39:00Z'
---
# TASK-13.9: Reach Home within 3 seconds on a repeat launch

Status: Done · Completed: 2026-12-02 · Epic: TASK-13 · Milestone: m-2 · Requirements: REQ-055.4, REQ-053.1 · Branch: doit/TASK-13.9

## What was asked
REQ-055.4: a repeat launch of the installed app reaches an interactive Home within 3 s at the 95th percentile. REQ-053.1: the same with 100,000 stored hands. The app already meets this by a wide margin, so the story is **tests only**. Nothing under `src/` changed (`git diff main -- src` is empty). Spec: doit/TASK-13.9/spec.md.

## Result: measured p95 over 200 launches (limit 3000 ms)
The numbers below are from the production CSP build on port 4174. They are the DoD#1 lines.

| Case | Chromium | WebKit |
|---|---|---|
| Empty store | 98.10 ms (build log, final run); 97.70 ms (judge) | 110.00 ms (build log); 114.00 ms (judge) |
| 100,000 hands | 106.40 ms (build log); 109.80 ms (judge) | 117.00 ms (build log); 119.00 ms (judge) |

The first full run logged 100.00 / 105.40 ms (Chromium) and 115.00 / 119.00 ms (WebKit). Review round 2's run logged 96.9 / 103.2 ms and 111 / 115 ms. The judge's independent measurement, with its own in-page poll, gave a similar result at 88–106 ms in-page p95. Every case sits about 25 to 30 times under the bound.

## Assumptions made without asking — please review
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| A-1 | A "launch" is opening `/` in a new page of a browser context where the service worker is already active and controlling. Browser process start is not timed. | yes | The app is served locally (Decision-10). Playwright cannot open a standalone installed-PWA window. | New browser per sample (times the browser, not the app). |
| A-2 | "Home interactive" is the first DOM mutation where `nav[aria-label="Main menu"]` has `data-paused` of `none` or `shown`, measured from navigation start. | yes | `data-paused` is the existing "Home has settled" signal. | Also wait for the Last-session read, or stop at first paint of the heading. |
| A-3 | The timing runs on the real production CSP build (`http://localhost:4174`) with service workers allowed. | yes | It is the build a user runs. No new server is needed. | The CSP-free 4173 build. |
| A-4 | The 3.0 s bound is enforced in both Chromium and WebKit. | yes | It costs under a minute per browser, only in the opt-in group, and catches Safari-only regressions. | Chromium only. |
| A-5 | The 100,000-hand store is TASK-11.12's layout (400 sessions × 250 hands, cloned from real hands), written raw at schema v6 after the first visit. | yes | It reuses the existing helpers, and a paused last session makes Home's paused-session read run against the large store. | A synthetic single-record clone, or seeding reports too. |
| A-6 | The in-page seeder `seedScaleHands` is copied into `e2e/support/hand-records.ts` as an export. The private copy in the locked `e2e/statistics-speed.spec.ts` stays. | yes | Locked tests are never edited. TASK-13.10 can reuse the export. | Keep it private in the new spec. |
| A-7 | All 200 launches count as samples. No warm-up launch is dropped. | yes | The first visit already installed the service worker and opened the database. This matches "repeat launch". | Drop one warm-up launch, as TASK-11.12 does. |

## Clarifications and decisions
- **Q-1 (recorded deviation, auto-accepted).** The builder was BLOCKED. In A-5's layout, session 399 is a finished sit-and-go because it has a `finishingPosition`. `findPausedSession` (`src/table/session-record.ts:405`) never offers that session as paused, and `endFinishedSessions` (`src/ui/App.tsx:241`) ends it on Home. So SPEC-03's `data-paused="shown"` could not hold, and the first timed launch would have written a report. Fix, as recommended: the launch spec has its own `launchScaleLayout()`, which turns session 399 into a paused cash session (no `finishingPosition`). The total stays 400 × 250 = 100,000 hands. The locked statistics-speed files are untouched. The seed check asserts exactly one unended session. After the 200 launches a check page confirms the store is unchanged: 100,000 hands, the same 400 session records, and no reports. This is test data only.
- No questions were put to the user (state.json: 0 questions, 0 escalations).

## What was built
- `e2e/launch-speed.spec.ts` (new). An init script records `performance.now()` at the first Home-settled mutation. There are three tests:
  - A fast wiring check that runs on every push. It asserts the service worker controller, `data-paused` is `none`, the time is finite and above 0, and all requests are same-origin. It asserts no time bound.
  - Two timing tests, skipped unless `TLH_SLOW_TESTS=1`: 200 launches with an empty store, and 200 launches with 100,000 hands. Both are asserted at p95 <= 3000 ms in Chromium and WebKit.
- `tests/support/launch-speed.ts` plus `tests/support/launch-speed.test.ts`: pure report and limit helpers. They reuse the nearest-rank p95 from bot-speed. The unit test covers the rank, the 3000 boundary, 3000.5, an empty list and NaN.
- `e2e/support/hand-records.ts`: exported `seedScaleHands`.
- `package.json`: the spec is added to `e2e:slow`. `playwright.config.ts`: service-worker and port comments updated.
- `docs/ui/splash.md`: a "Launch time (TASK-13.9, REQ-055.4)" section and Tests entries.
- Total: 8 files outside `doit/`, +367 / -21 lines (including the Backlog task file edit).

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01 | AC#1, DoD#2, DoD#9 | Wiring test | PASS | Passes in both browsers with and without the flag, in under 1 s. Strengthened after J-1-01 (below). |
| SPEC-02 | AC#1, DoD#1, DoD#2 | 200 launches, empty store | PASS | p95 values in the table above. |
| SPEC-03 | AC#2, DoD#1, DoD#2 | 200 launches, 100,000 hands | PASS | p95 values above. Every launch expects `data-paused="shown"`. |
| SPEC-04 | DoD#1 | `TLH_SLOW_TESTS=1 npx playwright test e2e/launch-speed.spec.ts` | PASS | 6 passed (1.4 min). |
| SPEC-05 | DoD#2 | Unit tests | PASS | 3 passed in review round 2. |
| SPEC-06 | DoD#3–7, 10, 11 | lint, typecheck, `npm test`, playtest | PASS | `npm test`: 513 files passed (12 skipped), 2024 tests passed (69 skipped), coverage thresholds hold. |
| SPEC-07 | DoD#8, DoD#13 | `git diff main -- src` plus home, splash, offline, privacy and launch-speed e2e | PASS | src diff empty. Home, splash, offline and privacy: 36/36 in review round 2. |
| SPEC-08 | DoD#12 | Docs review | PASS | splash.md section written. This doc is the published Backlog doc. |

- `npm run e2e`: 820 passed, 38 skipped. The other slow suites also passed (realistic-pace 5 passed and 1 skipped, speed-choice 14, table-speed 6).
- Without the flag: 2 passed (wiring) and 4 skipped with "timing check: run npm run e2e:slow". The whole run took 4.6 s. No CI workflow sets `TLH_SLOW_TESTS`.
- **Judge round 1: PASS, 8/8 items.** Test integrity passed. The judge also found **J-1-01 (MEDIUM)**: the guard meant to prove the launch was served by the service worker could not fail. After the service worker was unregistered, the wiring test still passed, because the app re-registers `sw.js` and `clients.claim()` makes it the controller before the post-settle check. The real app does serve launches from the service worker (1000 of 1000 responses in the judge's check). The test was too weak to notice if that changed.
- **J-1-01 fix (orchestrator brief).** `timedLaunch` now asserts `response.fromServiceWorker() === true` for the launch document. It also asserts that `window.__tlhLaunchController`, recorded at document start, equals `${ORIGIN}/sw.js`. Both apply to the wiring test and to all 800 timed launches. Nothing was loosened. Mutation proof: with all service worker registrations unregistered after the first visit, both checks together fail in Chromium and WebKit. Each check also fails on its own (Expected true, Received false; Expected sw.js, Received null). The reviewer reproduced this with their own mutants.

## Review
- Round 1 (code and security): no blocking findings.
- Round 2, after the J-1-01 fix: no blocking findings and security was clean. The wiring test passed 50/50 with `--repeat-each=25` in both browsers. 800 timed launches ran with no failures.

### Non-blocking review notes (deliberately not fixed)
- MINOR `e2e/launch-speed.spec.ts` (~line 187): the pools are copied with `{ ...scalePools() }`, given a widened type, then cast again at the call site. The copy does nothing. The fix is to pass `scalePools() as Record<string, unknown[]>` inline and drop the `HandRecord` import.
- NIT `e2e/launch-speed.spec.ts` (~line 152): the logged "median" is the lower of the two middle samples (`sorted[LAUNCH_SAMPLES / 2 - 1]`). It is only logged, never asserted.

## How to try it
- Fast wiring check only: `npx playwright test e2e/launch-speed.spec.ts`
- Full timing, both browsers: `TLH_SLOW_TESTS=1 npx playwright test e2e/launch-speed.spec.ts` or `npm run e2e:slow`. This takes about 1.4 min for this spec.
- Unit tests: `npx vitest run tests/support/launch-speed.test.ts`

## Run metrics
Questions 0 · assumptions logged 7 (A-1 to A-7) · one recorded deviation (Q-1, auto-accepted) · review rounds 2 · judge rounds 1 (PASS) · gate runs 7 · escalations 0 · sendbacks 0 · changed lines +367 / -21 across 8 non-doit files.

## Known limitations and follow-ups
- Covers repeat launch only. Cold first visit and browser process start are not timed (A-1).
- Overlap: TASK-13.10 ("every screen with 100,000 hands") overlaps AC#2 for the Home screen. It can reuse `seedScaleHands` (A-6). The judge noted the overlap. Nothing new is needed.
- Follow-ups for [trainer]: none.
- Follow-ups for [infra]: none.

### Not tracked
- MINOR redundant pools spread and cast, and NIT lower-middle median (see review notes). Both are cosmetic, in a test file, and can't cause a wrong result.
- [infra] Gate collisions with the builder's own runs (below). They caused two false gate failures, but no real failure and no wrong shipped result. They are below the value bar.

## Lessons for the factory (proposals — not applied)
- **Gate collisions.** Gate runs build-1 and fix-5 failed only because the stop hook ran `npm test` while the builder's own e2e or `npm test` was still running (timeouts, then the vitest coverage-directory lock). Proposal: the builder should not start long runs near the end of a turn, or the gate should wait for or detect a concurrent run.
- **Spec seed not checked against app rules.** The spec reused the TASK-11.12 layout without checking that its last session is a sit-and-go that Home ends. This cost one BLOCKED round (Q-1). Proposal: when a spec asserts a state from reused seed data, the spec writer should name the code path that reads it (here `findPausedSession`) and check the seed against it.
- **Weak "served by the service worker" guard.** The first guard checked the controller after the app had re-registered and claimed the page, so it could not fail (J-1-01). Proposal: a spec item that proves an environmental precondition should require a mutation proof (break the precondition, see the test fail) from the builder.
- **Sandbox network.** The spec writer saw WebKit fail to reach an IPv6-only `vite preview` in its sandbox, which cost time. The builder and judge had no such problem, so this is an environment note and not a code problem. Proposal: note in the spec template that the preview server's host binding matters for WebKit.
