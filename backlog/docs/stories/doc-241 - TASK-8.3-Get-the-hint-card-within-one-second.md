---
id: doc-241
title: 'TASK-8.3: Get the hint card within one second'
type: other
created_date: '2026-11-30T12:19:00Z'
updated_date: '2026-11-30T12:19:00Z'
---
# TASK-8.3: Get the hint card within one second

Status: Done · Completed: 2026-11-30 · Epic: TASK-8 — Ask for a hint · Milestone: m-2 · Requirements: REQ-055.1, REQ-055.6 · Branch: doit/TASK-8.3

## What was asked
Prove that a hint is fast. AC#1: over 200 scripted Hint clicks (preflop, flop, turn, river at 2, 6 and 10 players), the timing test reports the p95 from click to visible card, and it is at most 1.0 s. AC#2: while a hint is computed for a multiway river decision, a Chromium long-task observer records no main-thread task over 100 ms. The story is test-only: it changes nothing under `src/`. Spec: doit/TASK-8.3/spec.md.

## Assumptions made without asking — please review
All are reversible. No questions were asked (autopilot).

| ID | Assumption | Why | To reverse |
|---|---|---|---|
| A-1 | "Latest Chrome" = Playwright's bundled Chromium 159.0.8154.6 (Playwright 1.65.1) on the reference Mac (Apple M4 Pro). | Same as every earlier browser timing story. | Use `channel: 'chrome'` (needs a local Chrome). |
| A-2 | Hints are clicked in a test-only page that renders the app's real `Table` with `configForPlayers(...)`, review auto-open off, and the production advice worker. Rapid pace (default). | Same component, hint path and worker as the app. With the review off the next hand deals by itself. | Drive the full app page. |
| A-3 | "Card visible" = first animation frame after `[data-part="hint-action"]` enters the DOM. Sample = frame timestamp minus the click's `event.timeStamp`, both measured in the page. | Avoids Playwright protocol overhead (about 10-30 ms). | Time from the Playwright side. |
| A-4 | 200 samples use the 12 cells of `cellQuotas()` from TASK-6.13 (sizes 2/6/10 x 4 streets). The user clicks Hint only while the cell is short, then checks/calls so the hand reaches the river. A size still short after 80 hands throws. | Even spread; reuses an existing helper. | Different quotas. |
| A-5 | Deals are not pinned (real replay-code randomness). | Timing does not depend on the cards; caps guarantee a result. | Pin `stubReplayWords`. |
| A-6 | The test clicks Rebuy if the bust dialog shows. | Check/call loses chips over many hands. | Larger stacks (not offered by the app). |
| A-7 | p95 is nearest-rank (190th of 200), reusing `p95` from `bot-speed.ts`. Exactly 1000 ms passes. | Same definition as TASK-6.13. | Interpolation. |
| A-8 | Limit is 1000 ms, overridable by `HINT_CARD_LIMIT_MS` (positive finite number, else RangeError). | Same pattern as `BOT_DECISION_LIMIT_MS`. | Remove the override. |
| A-9 | "Multiway river decision" = a river hint whose card lists at least 2 opponent range lines. The AC#2 test plays 10 seats until it has 3 such windows (cap 60 hands). | Read from what the user sees. | Count unfolded seats; one window. |
| A-10 | A long task counts if it is over 100 ms and overlaps a hint window (click to painted card). Start-up tasks are not counted. | AC#2 is about "while a hint is computed". Same overlap rule as `responsive-table.spec.ts`. | Count every long task. |
| A-11 | No CI print-only mode; tests are opt-in and never run in CI. | CI runs `npm run e2e` without `TLH_SLOW_TESTS`. | Copy the Vitest perf CI mode. |

## Clarifications and decisions
No questions asked, no escalations. Decisions are the assumptions above.

## What was built
Nothing in `src/` changed; no new dependencies. Data flow of the measurement: a capture-phase listener records each click on `button.hint-toggle` (while it reads `Hint`). A `MutationObserver` waits for the ready card and schedules a `requestAnimationFrame`. The difference is one sample. A `PerformanceObserver` records long tasks.

- `tests/support/hint-speed.ts` (new) — pure helpers: `HINT_CARD_LIMIT_MS`, `LONG_TASK_LIMIT_MS`, `hintLimitMs`, `hintReport`, `slowHints`, `blockingTasks`.
- `tests/support/hint-speed.test.ts` (new) — every-push unit tests for the helpers.
- `e2e/support/hint-speed-harness.tsx` (new) — test-only page with the real `Table` and production worker; seat count from `#root[data-players]`.
- `e2e/support/table-harness-bundle.ts` — added the hint-speed entry, `instrumentHintSpeed` and `openHintSpeedHarness`.
- `e2e/hint-speed.spec.ts` (new) — two opt-in Chromium tests (p95 over 200 hints; long tasks over 3 multiway river hints).
- `package.json` — `e2e/hint-speed.spec.ts` appended to `e2e:slow` only.
- `README.md` — "Hint card" bullet in the performance list.

Configuration: `HINT_CARD_LIMIT_MS` (default 1000).

## How it was verified
Measurement (SPEC-08), reference machine Apple M4 Pro, Playwright Chromium 159.0.8154.6:
- Hint card p95: 31.60 ms over 200 hints (2 players 31.60, 6 players 31.90, 10 players 31.40), against a 1000 ms limit.
- Long tasks: no main-thread task over 100 ms during 3 multiway river hints. The only long task was the 82 ms start-up task.
- Forced failure: `HINT_CARD_LIMIT_MS=1` fails with `Hint card: p95 31.70 ms > 1 ms`.
- Judge holdout: delaying the worker by 300 ms raised the measured times to about 313 ms, so the timing covers the full click -> worker -> paint path.

| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01 | AC#1: p95 <= 1.0 s | Opt-in Chromium run | PASS | p95 31.60 ms over 200; quotas and origin asserted |
| SPEC-02 | AC#2: no long task | Opt-in Chromium run | PASS | 3 multiway river windows, none over 100 ms; observer liveness proven |
| SPEC-03 | Over-limit p95 printed and fails | Unit test | PASS | exact strings; 20 holdout checks |
| SPEC-04 | Long task in window is named | Unit test | PASS | 100 ms exactly not reported |
| SPEC-05 | Limit override validation | Unit test | PASS | exact RangeError messages |
| SPEC-06 | Forced failure is visible | `HINT_CARD_LIMIT_MS=1` run | PASS | exit 1, `p95 31.70 ms > 1 ms` |
| SPEC-07 | Never runs outside slow group | Run without `TLH_SLOW_TESTS` | PASS | 4 skipped; `e2e:slow` only change |
| SPEC-08 | Measurement recorded | README + this doc | PASS | values above |
| SPEC-09 | Standing DoD unchanged | `npm test`, lint, typecheck, `src/` diff | PASS | 0 files under `src/`; origin check passes |

- `npm test`: 1793 passed, 0 failed (434 files, 66 opt-in tests skipped); coverage 90.53% statements. Lint and typecheck exit 0. CI green on head 496056b5.
- Opt-in run: 2 passed (1.7 min). Integrity check PASS.
- Judge round 1: PASS, nothing failed, so no fix rounds.

## Review
One round, nothing blocking. Security: no findings (the only input, the env var, is validated and fails closed). Judge LOW J-1-02 asked for the Chromium version in the story notes; it is recorded above.

### Non-blocking review notes (deliberately not fixed)
- MINOR (also judge J-1-01): the observer-liveness check takes the max over all long tasks. On a slower machine where start-up is 150 ms or more, it could pass without seeing the busy loop. On the reference machine the judge proved it catches the loop (earlier max was 82 ms). Same pattern as `e2e/responsive-table.spec.ts`.
- MINOR: `handCounter` only counts hands where the user gets a turn, so the 80/60 hand caps are looser than the error text says. It never over-counts, so it cannot cause a false failure; it is a runaway guard.
- NIT: the frame timestamp can read up to about 16 ms short of the paint.

## How to try it
- `npm run e2e:slow` (includes the hint spec), or `TLH_SLOW_TESTS=1 npx playwright test e2e/hint-speed.spec.ts --project=chromium`.
- Force a failure: `TLH_SLOW_TESTS=1 HINT_CARD_LIMIT_MS=1 npx playwright test e2e/hint-speed.spec.ts --project=chromium -g "95th percentile"`.
- Unit tests: `npm test`.

## Run metrics
Questions 0 · assumptions 11 · review rounds 1 · judge rounds 1 · gate runs 1 · escalations 0 · changed lines 396 (7 files).

## Known limitations and follow-ups
- Measured on one machine and browser (M4 Pro, Chromium). WebKit is skipped.
- Not tracked (below the value bar): hardening the liveness check to count only tasks after a mark taken before the busy loop; documenting the looser hand-count caps; the up-to-16 ms frame-timestamp offset.

## Lessons for the factory (proposals — not applied)
None: the run was a single pass with no send-backs. The one small gap (Chromium version missing from the story notes, J-1-02) is closed here.
