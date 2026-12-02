---
id: doc-278
title: 'TASK-13.10: Keep every screen within its time limits with 100,000 stored hands'
type: other
created_date: '2026-12-02T12:21:00Z'
updated_date: '2026-12-02T12:21:00Z'
---
# TASK-13.10: Keep every screen within its time limits with 100,000 stored hands

Status: Done · Completed: 2026-12-02 · Epic: TASK-13 — Rely on a private offline app · Milestone: m-2 · Requirements: REQ-053.1, REQ-055.1, .2, .3, .6 · Branch: doit/TASK-13.10

## What was asked
With 100,000 hand records stored across 500 sessions (with sessions and reports), every screen must still open (Splash, Home, Game Config, Table, Hand Review panel, Session Report). The REQ-055 limits must also hold: hint card p95 <= 1.0 s, Hand Review panel p95 <= 1.0 s (200 samples each), bot decision <= 100 ms, and no frame over 100 ms while advice is computed. Launch (TASK-13.9), Statistics (TASK-11.12) and Settings (TASK-12.8) are covered elsewhere. Spec: doit/TASK-13.10/spec.md.

## Assumptions made without asking — please review
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| A-1 | Seed layout: 500 sessions x 200 hands. Seats are 2/6/10 (s % 3), and every 4th session is a sit-and-go. Sessions 0-498 are ended. Session 499 is a paused cash session. | yes | Follows the TASK-11.12 layout rule and the TASK-13.9 paused-cash change. | Change `screenScaleLayout()`. |
| A-2 | Each of the 499 ended sessions also gets a stored report, built in Node with `sessionReport`. The paused session has none. | yes | The task says "with sessions and reports". Home's last-report read then runs against 499 reports. | Seed no reports. |
| A-3 | Timings come from the existing test-only timing pages (real Table, production advice worker) opened in a context holding the 100,000-hand seed. | yes | Same measurement pages as TASK-8.3 and 9.8, so numbers compare like for like. Advice never reads the store. | Time inside the full app (needs app-code stamps). |
| A-4 | A "bot decision" sample is the post-to-reply round trip of a bot request posted while no other advice request was unanswered. | yes | A request queued behind a grade waits by design, and that wait is not decision time. | Count every bot request. |
| A-5 | "No frame over 100 ms" means no `requestAnimationFrame` gap over 100 ms overlapping an advice window (both browsers), plus no long task over 100 ms (Chromium only). | yes | WebKit has no `longtask` entry type. | Long tasks only. |
| A-6 | Every bound is enforced in both Chromium and WebKit. | yes | WebKit is well inside every bound. | Chromium only. |
| A-7 | Samples follow the earlier stories' spreads: hints by table size x street, review panels 1-8 decisions per hand. | yes | Like-for-like with TASK-8.3 and 9.8. | Any 200 hints at one size. |
| A-8 | "Opens without error" means the screen's landmark appears and the page raises no `pageerror` and logs no `console.error` over the whole walk. | yes | The app logs every failed store read with `console.error`. | Visible landmark only. |
| A-9 | A wiring test with a 1,000-hand seed (500 sessions x 2 hands) runs on every push. | yes | Standing rule: 100,000-hand runs are opt-in, but a fast wiring check may run on every push. | No wiring test. |
| A-10 | Review panel, bot decision and review-window frames also hold at 100,000 hands, so no app change is needed. If they had not, the builder was to stop and report product work. | yes | During play the Table's only store access is the per-hand `add`. | n/a |

A-10 was measured first during the build (Chromium alone: review p95 29.00 ms, bot p95 0.90 ms) and held, so decision D-1 (no app change) stood.

## Clarifications and decisions
No questions were asked (0). Decisions:
- D-1: no app change. Every limit already holds. Hands are keyed `[sessionId, handNumber]` and reports and sessions by `sessionId`, so the task's "likely needs indexed queries" is already answered and no v7 index or migration is added.
- D-2: all bounds and every 100,000-hand run are opt-in (`TLH_SLOW_TESTS=1`, `npm run e2e:slow`). Only the 1,000-hand wiring test runs on every push.
- D-3: limits are fixed constants (1000/1000/100/100 ms), with no environment override.

## What was built
Tests only. `git diff main -- src` is empty and no dependency was added.
- `e2e/screen-scale.spec.ts` (new): SPEC-01 every-push wiring walk at 1,000 hands. SPEC-02 is the 100,000-hand walk Splash -> Home -> Game Config -> Table -> Review panel -> Session Report, checking that the new report holds only its own session's values. SPEC-03 is hint card timing and frames. SPEC-04 is review panel, bot decision and frames. SPEC-02 to 04 are opt-in.
- `e2e/support/scale-play.ts` (new): table-playing loops copied from the locked hint-speed and review-speed specs, which keep their own copies.
- `tests/support/screen-scale.ts` (new): pure helpers (`screenScaleLayout`, `scaleReports`, `scaleReport`, `slowScale`, `uncontendedBots`, `longFrames`, constants). `tests/support/screen-scale.test.ts` holds their unit tests.
- `package.json`: `e2e:slow` lists the new spec.
- `docs/storage/hand-records.md`: new "100,000 stored hands" section with the numbers below.

### Measured results (100,000 hands, Apple-silicon Mac, 2026-12-02, full opt-in run)
| Check | Limit | Chromium | WebKit | Meets? |
|---|---|---|---|---|
| Hint card p95 (200 hints) | 1000 ms | 30.90 ms | 32.00 ms | yes |
| Longest frame gap in hint windows | 100 ms | 33.3 ms (no long task > 100 ms) | 19.0 ms | yes |
| Review panel p95 (200 hands) | 1000 ms | 29.00 ms | 13.00 ms | yes |
| Bot decision p95 (200 uncontended round trips) | 100 ms | 1.20 ms | 12.00 ms | yes |
| Longest frame gap during advice requests | 100 ms | 33.4 ms (no long task > 100 ms) | 20.0 ms | yes |
| Screen walk at 100,000 hands (incl. seeding) | opens, no errors | passed, 12.7 s | passed, 13.4 s | yes |
| Wiring walk at 1,000 hands (every push) | opens, no errors | passed, 10.6 s | passed, 7.4 s | yes |

The judge's fresh runs agreed: hint p95 31.8 / 31.0 ms, review 29.6 / 13.0 ms, bot 1.0 / 13.0 ms, worst frame gap 33.4 / 20.0 ms. The 100,000-hand walk took 16.2 s Chromium and 22.8 s WebKit, and the wiring walk 7.4 s and 7.8 s.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01 | AC#1, AC#4 | every-push wiring walk, 1,000 hands | pass | 7.4-10.6 s per browser |
| SPEC-02 | AC#1, AC#4 | 100,000-hand screen walk (opt-in) | pass | 12.7 / 13.4 s |
| SPEC-03 | AC#2, AC#3 | hint timing and frames (opt-in) | pass | p95 about 31 ms |
| SPEC-04 | AC#2, AC#3 | review, bot and frames (opt-in) | pass | table above |
| SPEC-05 | DoD#2 | unit tests for the helpers | pass | 10 cases, mutation-checked |
| SPEC-06 | DoD#1, 11 | `TLH_SLOW_TESTS=1 npx playwright test e2e/screen-scale.spec.ts` | pass | 8 passed, both browsers |
| SPEC-07 | DoD#2-6, 9, 10 | `git diff main -- src`, lint, typecheck, `npm test`, playtest | pass | 514 files, 2034 tests passed; CI green |
| SPEC-08 | DoD#11 | docs section and this doc | pass | reviewed by judge |

Other build runs: `npm run e2e` 822 passed, 44 skipped. The older opt-in timing specs (realistic-pace, speed-choice, table-speed) passed 25 in both browsers.

Judge rounds:
- Round 1 FAILED on SPEC-07 (J-1-01, HIGH). The `scaleReports` unit test timed out on the CI runner (6.4 s against vitest's 5 s limit, but 2.6 s locally). It played 12 bot hands, one per pool key, at 100-340 ms each under coverage.
- The fix plays one hand per table size (3 hands), shared by every pool key. All assertions are unchanged and no per-test timeout was added. It now takes 1.7-2.0 s on CI (0.7 s locally alone, 1.0 s in the full run). Round 2 passed 8/8, with all 11 CI jobs green.
- Judge observation: the judge ran an independent 100,000-hand walk including Statistics. The first Statistics open with 100,000 seeded hands takes 3-4 s, because seeded hands have no trend summaries and the first open builds them. Later opens take about 0.4 s. Hands the app records itself already carry summaries. Statistics was out of scope here, since TASK-11.12 owns it. See follow-ups for its classification.

## Review
Round 1 had one MAJOR: the `uncontendedBots` null-reply case was not isolated. The only case with a null bot reply was also dropped by the contention rule, so replacing `bot.replyAt !== null &&` with `true &&` left all tests green. It was fixed with two new cases, and the mutation now fails (1 failed, 9 passed) and passes again once restored. Two orchestrator MINORs were also fixed: the review test now ends with the stored-hands count check, and `SLOW` was renamed `SKIP_SLOW`. Rounds 2 and 3 had no blocking findings. Security reviews were clean.

### Non-blocking review notes (deliberately not fixed)
- MINOR: `frameFailures` in `e2e/screen-scale.spec.ts` re-implements `longFrames`' pairing and overlap rule only to log the longest gap.
- NIT: no test has two windows overlapping one gap, so `longFrames`' "first overlapping window" is not pinned.
- NIT: the sit-and-go pool keys now hold a played cash hand. `sessionReport` reads only `hand` and `userSeat` from hands, so sit-and-go reports still go through the sit-and-go branch, and the lost coverage is minimal.

## How to try it
- Every push: `npx playwright test e2e/screen-scale.spec.ts` (2 run, 6 skipped).
- Full check: `TLH_SLOW_TESTS=1 npx playwright test e2e/screen-scale.spec.ts` (about 2 min, both browsers; the first full run took 7 min with `--workers=1`).
- Unit: `npx vitest run tests/support/screen-scale.test.ts`.

## Run metrics
Questions 0 · assumptions logged 10 (state.json counter shows 0) · review rounds 3 (findings 1/0/0) · judge rounds 2 (FAIL, PASS) · gate runs 10 · escalations 0 · send-backs 1 · changed lines about 870 outside doit/ (5 test and support files, package.json, 1 doc).

## Known limitations and follow-ups
- Timings are measured in the test-only timing pages, not inside the full app after Resume (A-3). Advice never reads the store, so this is a small gap.
- WebKit has no `longtask`, so only frame gaps are checked there.
- Reference-machine numbers are from one Apple-silicon Mac. The opt-in checks are not in CI.
- Statistics first open at 100,000 seeded hands takes 3-4 s (judge observation). Classification: Not tracked (value bar). It only affects seeded or imported data. Hands the app records itself already carry trend summaries, so real users do not see it. TASK-11.12 owns the Statistics limit.
- Review MINOR and NITs above: no follow-up tasks proposed (test-only polish, below the value bar).

Not tracked (infra, below the value bar):
- Gate runs 7 and 8 collided with the builder's own runs (a banter `beforeAll` timeout under CPU load, then a coverage directory lock). Neither was a code failure.

## Lessons for the factory (proposals — not applied)
- The spec writer hit its turn limit. Proposal: for specs with large measured appendices, tell the spec writer to write the file in sections early, or split measurement into a separate step.
- A local-vs-CI speed gap hid the unit-test timeout until CI (2.6 s locally, 6.4 s on the runner). Proposal: when a new unit test plays many hands, the builder checks it under `--coverage` and keeps it under about 50% of vitest's 5 s limit locally, or the gate also reads the CI unit job.
- Gate runs collided with the builder's own runs. Proposal: the builder must not run test commands while a gate is running (or the gate takes a lock and waits).
- The state.json `assumptions` counter stayed at 0 although the spec lists A-1 to A-10. Proposal: make the counter come from the spec's table.
