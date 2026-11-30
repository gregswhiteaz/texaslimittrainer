---
id: doc-247
title: 'TASK-9.8: Get the review panel within one second of the hand ending'
type: other
created_date: '2026-11-30T17:39:00Z'
updated_date: '2026-11-30T17:39:00Z'
---
# TASK-9.8: Get the review panel within one second of the hand ending

Status: Done · Completed: 2026-11-30 · Epic: TASK-9 — Review the hand just played · Milestone: m-2 · Requirements: REQ-055 (REQ-055.2) · Branch: doit/TASK-9.8

## What was asked
Prove that the Hand Review panel is shown within 1.0 s of the hand ending (AC#1: p95 over 200 scripted hands with 1 to 8 user decisions, in latest Chrome), and that at a 10-seat table, grade requests queued in the shared advice worker do not hold up bot moves or the panel (AC#2, from the doc-117 follow-up). Spec: doit/TASK-9.8/spec.md.

Result: **test-only story, no `src/` change.** The measured numbers are far inside the limits, so no second worker or request priority was added.

## Measurement (SPEC-08)
Machine: Apple M4 Pro. Browser: Playwright Chromium 159.0.8154.6. Command: `TLH_SLOW_TESTS=1 npx playwright test e2e/review-speed.spec.ts --project=chromium` (build run and judge run).

| Measure | Build run | Judge run | Limit |
|---|---|---|---|
| Review panel p95, 200 hands | 29.97 ms | 29.50 ms | 1000 ms |
| 2 players (67 hands) p95 | 29.73 ms | 29.83 ms | 1000 ms |
| 6 players (67 hands) p95 | 30.17 ms | 29.17 ms | 1000 ms |
| 10 players (66 hands) p95 | 29.30 ms | 29.33 ms | 1000 ms |
| Longest bot wait behind a grade (10 seats) | 6.8 ms over 370 bot requests, 44 waited behind a grade | 10.6 ms over 375 bot requests, 38 waited | 400 ms |

Decision spread, build run (hands by number of reviewed decisions): 1×68 2×35 3×26 4×51 5×16 6×3 7×1 8×0. Judge run: 1×63 2×32 3×30 4×49 5×16 6×5 7×2 8×3. The test requires at least one 1-entry hand and at least one with 5 or more.

Checks that the timing is real:
- Forced failure: `REVIEW_PANEL_LIMIT_MS=1` makes the run fail with the line `Review panel: p95 29.67 ms > 1 ms` (judge run, exit 1).
- Judge holdout: delaying grade replies by 300 ms (production code untouched) raised panel times from about 10 to 29 ms to about 314 ms (310.5 to 330.4 ms), and the longest bot wait to 315.5 ms. So the sample covers hand end, grades and the painted panel, and the queue metric follows real grade latency.
- doc-117 estimated up to about 400 ms of bot wait in a 9-opponent spot. It was not reproduced. The suggested second worker for grades is not needed on these measurements.
- The two tests run in parallel workers by default. The reviewer measured the skew as negligible (p95 29.20 ms parallel vs 29.37 ms with `--workers=1`).

## Assumptions made without asking — please review
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| A-1 | "Latest Chrome" means Playwright's bundled Chromium (1.65.1 ships Chromium 159.0.8154.6) on the reference Mac (Apple M4 Pro). | yes | Same as TASK-8.3 A-1 and TASK-6.13 A-1. | Change the spec's assumption and re-run; test-only, no src impact |
| A-2 | The hands are played in a test-only page that renders the app's real `Table` (`src/ui/table/Table.tsx:620`) with `config = configForPlayers(DEFAULT_SESSION_CONFIG, size)` (`src/table/session.ts`), the review opening by itself (`autoOpenReview` left at its default `true`, `src/ui/table/Table.tsx:625`), and the production advice worker (`advice.worker.ts?worker&inline` through `sharedAdviceClient`, as in `e2e/support/hint-speed-harness.tsx:16`). The worker is wrapped to record each request (`id`, `kind`, post time, reply time), as `e2e/support/advice-harness.tsx:16-40` does. It is served at the app's origin. | yes | Same component, grading path and worker as the app, at the default Rapid speed. The held review stops the next deal until "Deal next hand" is clicked (`src/ui/table/Table.tsx:672`), so each hand is one clean sample. | Change the spec's assumption and re-run; test-only, no src impact |
| A-3 | "Hand ends" = the moment the app reports the hand complete: the page's `onHandComplete` callback on `Table` (`src/ui/table/Table.tsx:642-647`, called from the effect that sees the finished hand, `src/ui/table/useTableSession.ts:262-283`), stamped with `performance.now()`. "Panel visible" = the first animation frame after `aside.review-panel` enters the DOM (`MutationObserver` → `requestAnimationFrame` timestamp), as TASK-8.3 A-3 did for the hint card. Sample = `paintedAt − endAt`, both on the page's clock. | yes | This is the instant the result is committed and the grades are gathered; the panel waits on those grades (`src/table/decision-grades.ts:43-53`). Measuring in the page keeps Playwright's protocol round trips out. | Change the spec's assumption and re-run; test-only, no src impact |
| A-4 | "200 scripted hands with 1 to 8 user decisions" = 200 hands whose review panel lists between 1 and 8 entries (`aside.review-panel li[data-entry]`, `src/ui/table/ReviewPanel.tsx:73`), split 67 / 67 / 66 over 2, 6 and 10 players. The script: for the k-th sample at a size (0-based), the target is `t = 1 + (k mod 8)`. At the user's d-th decision of the hand: if `d < t`, Raise or Bet, else Call, else Check; if `d ≥ t`, Fold, unless it is the first decision preflop (a lone preflop fold opens no review, `src/table/review.ts:41-45`) or Fold is not offered, in which case Check, else Call. A hand whose panel lists more than 8 entries is not sampled (the panel is still closed). | yes | Raising draws re-raises and more streets, so the spread covers short and long hands. The scratch run saw 1 to 7 entries at each size. | Change the spec's assumption and re-run; test-only, no src impact |
| A-5 | The run must show the spread: across the 200 samples at least one hand has exactly 1 entry and at least one has 5 or more. A size still short of its quota after 150 hands throws `Error('<size> players: only <n> of <q> reviewed hands after 150 hands')`. | yes | Proves the 1-to-8 range is really exercised without demanding rare 8-decision hands. Scratch: 75 samples took about 26 s, with 1-entry and 5+-entry hands at every size. | Change the spec's assumption and re-run; test-only, no src impact |
| A-6 | Deals are not pinned: the page uses the app's real replay-code and seating randomness. | yes | Same as TASK-8.3 A-5; the timing doesn't depend on which cards fall. | Change the spec's assumption and re-run; test-only, no src impact |
| A-7 | After each sample the test clicks the `button.deal-next` button (it reads "Deal next hand", or "Continue" when the user is busted) and waits for the panel to close. When the bust dialog then shows, it clicks `Rebuy`. | yes | Raising loses chips; the held review shows Continue instead of the dialog (`src/ui/table/Table.tsx:549-561`, `:591`). | Change the spec's assumption and re-run; test-only, no src impact |
| A-8 | p95 is nearest-rank (`p95`, `tests/support/bot-speed.ts:21-26`, the 190th of 200). The verdict passes at exactly the limit ("at most 1.0 s"). | yes | Same definition as TASK-6.13 and TASK-8.3, reused rather than copied. | Change the spec's assumption and re-run; test-only, no src impact |
| A-9 | The panel limit is 1000 ms, overridable by `REVIEW_PANEL_LIMIT_MS` (a positive finite number, else a RangeError before any page opens). `REVIEW_PANEL_LIMIT_MS=1` makes the opt-in run fail on purpose. It applies to both tests. The 400 ms grade-queue limit has no override; its failure output is proved by the unit test. | yes | Same pattern as `HINT_CARD_LIMIT_MS` (`tests/support/hint-speed.ts:10-18`). | Change the spec's assumption and re-run; test-only, no src impact |
| A-10 | "A bot move delayed by queued grade requests" is measured per bot request b as `max(0, max over grade requests g with g.id < b.id and g.replyAt > b.postAt of (g.replyAt − b.postAt))`: the time b waited for grades sent before it that had not yet answered. The worker answers in order, so b cannot start before those grades finish. Times are the main thread's post and reply-receipt stamps. | yes | It isolates the grade part of the wait from the bot's own compute time. Reply receipt is a little after the worker finishes, so the figure errs high (strict). | Change the spec's assumption and re-run; test-only, no src impact |
| A-11 | AC#2 is checked on one 10-seat page over 30 reviewed hands (same script as A-4): every panel time ≤ the panel limit (each hand, not p95), every bot delay ≤ 400 ms, and at least 5 bot requests were posted while a grade was still unanswered (so the contention really happened). Cap 60 hands, else `Error('only <n> reviewed hands after 60 hands')`. | yes | "When a hand ends, the panel appears within one second" reads as every hand. Scratch at 10 seats: 33 of 294 bot requests waited behind a grade over 25 hands. | Change the spec's assumption and re-run; test-only, no src impact |
| A-12 | No CI print-only branch: the tests are opt-in and never run in CI, like the other e2e slow specs. | yes | CI runs `npm run e2e` without `TLH_SLOW_TESTS`. | Change the spec's assumption and re-run; test-only, no src impact |

## Clarifications and decisions
No questions were asked (qa.md: no ask items).
- D-1: Time the whole hand end to painted panel in Chromium through the real `Table`, real grading and the production worker.
- D-2: No second worker and no bot request priority; the measurements show no need.
- D-3: The page records raw timestamps; p95, reports and verdicts run in Node from `tests/support/review-speed.ts` so they can be unit-tested on every push.
- D-4: New `review-speed.ts` that imports `p95` and `BOT_SPEED_SIZES` from `bot-speed.ts`, leaving locked `hint-speed.ts` and `bot-speed.ts` untouched.

## What was built
- `tests/support/review-speed.ts` — pure helpers: `REVIEW_PANEL_LIMIT_MS` (1000), `GRADE_QUEUE_LIMIT_MS` (400), `REVIEW_SAMPLES` (200), `reviewLimitMs` (env override `REVIEW_PANEL_LIMIT_MS`, must be a finite number above 0 else RangeError), `reviewQuotas` (67/67/66), `reviewReport`, `slowReviews`, `lateReviews`, `gradeQueueDelays`, `delayedBots`.
- `tests/support/review-speed.test.ts` — every-push unit tests with injected numbers, proving each failure output (p95 over limit, a hand over limit, a bot move delayed over 400 ms).
- `e2e/support/review-speed-harness.tsx` — test-only page: the real `Table` at 2, 6 or 10 seats, review auto-open on, production advice worker wrapped to stamp each request's post and reply times, `onHandComplete` stamping the hand end.
- `e2e/support/table-harness-bundle.ts` — additive: builder, opener and init script for the page, plus types and the `window.__tlhReviewSpeed` record.
- `e2e/review-speed.spec.ts` — two opt-in Chromium tests: p95 over 200 hands, and a 10-seat test (30 reviewed hands) where every panel must be within the limit, no bot waits over 400 ms behind grades, and at least 5 bot requests were posted while a grade was unanswered.
- `package.json` — spec appended to `e2e:slow` only. `README.md` — "Review panel" bullet in the performance list.
- No `src/` change, no new dependencies. Both tests skip unless `TLH_SLOW_TESTS=1`; they never run in `npm test`, `npm run e2e` or CI.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01 | AC#1, DoD#1-2 | opt-in e2e p95 test | pass | 200 hands, p95 29.50 ms (judge); 300 ms holdout |
| SPEC-02 | AC#2, DoD#2 | opt-in e2e 10-seat test | pass | longest wait 10.6 ms, contended >= 5 enforced |
| SPEC-03 | AC#1-2 | unit `slowReviews`/`lateReviews` | pass | mutating `>` to `>=` fails the test |
| SPEC-04 | AC#2 | unit `delayedBots` | pass | removing id filter, 0 floor or `>=` each fail |
| SPEC-05 | AC#1 | unit `reviewLimitMs`/`reviewQuotas` | pass | invalid env values throw RangeError |
| SPEC-06 | AC#1 | forced failure `REVIEW_PANEL_LIMIT_MS=1` | pass | exit 1 with p95 line |
| SPEC-07 | DoD#3, DoD#11 | lint, typecheck, `npm test`, spec skips without the flag | pass | 4 skipped (chromium and webkit) |
| SPEC-08 | DoD#1, DoD#12 | printed lines compared with these notes | pass | see Measurement |
| SPEC-09 | DoD#4-10, DoD#13 | `npm test`, no `src/` diff | pass | 0 `src/` lines changed |

- Judge round 1: PASS, 9/9. `npm test`: 442 files passed, 11 skipped; 1830 tests passed, 68 skipped; coverage 90.74% statements / 91.87% branches; lint and typecheck exit 0. Gate run 1 (build): all 9 checks pass; 498 changed lines in 7 files.
- Test integrity passed; no `src/` change; `bot-speed.ts`, `hint-speed.ts` and their specs are unchanged.

## Review
Round 1 (code and security): no BLOCKER or MAJOR findings; security had none.

### Non-blocking review notes (deliberately not fixed)
- NIT: `firstOffered` in `e2e/review-speed.spec.ts` has an unreachable fallback to the first button (could click Fold at the first preflop decision if ever reached).
- NIT: `AdviceRequestStamp` duplicates `RequestStamp` from `review-speed.ts` (the spec lists both).
- NIT: parallel workers could skew timing; measured negligible and pessimistic only.
- Judge J-1-02 (low): the unit fixture would not catch `recommend` requests being counted as grades. The shipped code is correct (judge holdout confirmed).

## How to try it
- `TLH_SLOW_TESTS=1 npx playwright test e2e/review-speed.spec.ts --project=chromium` (or `npm run e2e:slow`)
- Force a failure: `REVIEW_PANEL_LIMIT_MS=1 TLH_SLOW_TESTS=1 npx playwright test e2e/review-speed.spec.ts --project=chromium`
- Unit part: `npx vitest run tests/support/review-speed.test.ts`

## Run metrics
Questions asked 0 · assumptions logged 12 (A-1 to A-12) · review rounds 1 · judge rounds 1 · gate runs 1 · escalations 0 · changed lines 498 (7 files).

## Known limitations and follow-ups
- Chromium only; no WebKit timing. Badge path and reopen-from-badge are not timed.
- Measured on one machine (Apple M4 Pro); slower devices are not covered.
- If a real run ever exceeds a limit, the fix (second worker or bot priority) is a new story.

Not tracked (below the value bar): J-1-02 unit fixture gap on `recommend` counting; `firstOffered` unreachable fallback; duplicate `RequestStamp` type.

## Lessons for the factory (proposals — not applied)
None. The run went through one build, one review round and one judge round with no send-backs.
