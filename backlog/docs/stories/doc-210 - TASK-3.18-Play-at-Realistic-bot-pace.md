---
id: doc-210
title: 'TASK-3.18: Play at Realistic bot pace'
type: other
created_date: '2026-11-29T04:05:00Z'
updated_date: '2026-11-29T04:05:00Z'
---
# TASK-3.18: Play at Realistic bot pace

Status: Done · Completed: 2026-11-28 · Epic: TASK-3 — Play hands at the table · Milestone: m-2 · Requirements: REQ-011 (11.2), REQ-024 (24.4) · Branch: doit/TASK-3.18

## What was asked
Add a second table speed, Realistic. Each bot waits a random 0.8–3.0 s before acting, drawn fresh for every bot action. The delay applies only before a bot acts. When the user is to act, the action bar enables at once, including when everyone else is all-in. Four acceptance criteria: AC#1 every gap in 0.8–3.0 s over 200 bot actions; AC#2 the gaps are spread out (not all equal, min under 1.2 s, max over 2.6 s); AC#3 and AC#4 the user's bar is enabled within 100 ms after a bot action or when only the user can act. Spec: doit/TASK-3.18/spec.md. The story builds on the Rapid pace mechanism (TASK-3.13). Making Realistic selectable from Game Config is TASK-2.11, not this story.

## Assumptions made without asking — please review
The run was autopilot, so the three questions were auto-accepted at the recommended option.

| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| Q-1 | Delay is uniform whole ms over 800–2900 | yes | Stays inside 0.8–3.0 s with 100 ms slack, so the wall-clock check does not flake. The chance that none of 200 gaps is under 1.2 s is below 1e-18. | Change `REALISTIC_MIN/MAX_DELAY_MS` in `src/table/session.ts` |
| Q-2 | One CSPRNG word (`crypto.getRandomValues(Uint32Array(1))`) per bot action, injectable for tests. It is separate from the replay-code and bot-seed streams and is never stored. | yes | Replays and bot choices stay identical at either speed. | Swap `botActionDelayMs`'s word source |
| Q-3 / D-4 | While the user is leaving the table mid-hand, bots act with a 0 ms delay | yes | The hand finishes quickly before Home opens. | Remove the `leaving ? 0 :` in `useTableSession.ts` |
| A-1 | The delay is measured from when the bot step is scheduled. The decision starts on the next macrotask in parallel, and the action is applied at max(delay, decision latency). | yes | Matches what the user sees. A slow decision shows at the reply. | Start the decision after the gate |
| A-2 | A failed decision surfaces at once, not after the rest of the delay | yes | Errors surface as fast as at Rapid. | Fail after the delay |
| A-3 | If the effect re-runs mid-delay (for example a confirm prompt pauses the table), the schedule is cancelled and a fresh delay is drawn on resume | yes | This is how effect cleanup already behaves. | Keep the old delay |
| A-4 | `'realistic'` is the stored literal, `'Realistic'` the label | yes | Both already appear in `settings.ts` and REQ-011. | n/a |
| A-5 | Every-push paused-clock bounds: a bot action must not show at 799 ms of fake time and must show by 3000 ms. User and deal steps allow at most 100 ms of fake time. | yes | Brackets 0.8–3.0 s independent of machine speed. | Change the spec |
| A-6 | The opt-in real-time run plays the `six-max` harness scene until at least 200 bot actions, in Chromium only (about 7 min) | yes | Same approach as TASK-3.13. | Add WebKit |
| A-7 | The all-in scene is a resumed heads-up table: Ava (TAG bot, $4) vs the user, button 2, $4/$8. Ava's $4 big blind puts her all-in at the deal. | yes | It is the cheapest way to reach "only the user can act". | n/a |
| A-8 (deviation, Q-4) | The builder was blocked on SPEC-08's "Ava's seat shows `All-in`". No seat in the app shows an All-in label. The orchestrator resolved it: all-in is proven by Ava's seat showing `Big blind $4` and a stack of `$0`. No UI was added. | yes | An All-in label is UI work outside this story. | Add a label in a UI story, then tighten SPEC-08 |

Other recorded build deviations, accepted by the judge on substance:
- The SPEC-04 200-action run advances the fake clock timer by timer (`advanceTimersToNextTimerAsync`), not 1 ms at a time. The gaps measured are the same.
- The "under 5 s" wall-clock bound was dropped, because `performance.now` is faked. Timing checks belong in the opt-in group.
- The headless loops rebuy a broke user.
- The e2e worker counters count advice requests and replies only.

## Clarifications and decisions
No questions went to the user (autopilot). Q-1 to Q-4 are above. Design decisions (spec.md):
- D-3: scheduling moved to a headless `scheduleBotAction` in `src/table/bot-pace.ts`. It reads `globalThis.setTimeout` at call time. At delay 0 it sets exactly one 0 ms timer, so Rapid timing is unchanged.
- D-6: a test-only realistic harness page (`e2e/support/realistic-harness.tsx`) provides the `six-max` and `heads-up-all-in` scenes.

## What was built
- `src/table/session.ts`: `Speed` is now `'rapid' | 'realistic'` and `SPEEDS` includes `'realistic'`. New `REALISTIC_MIN_DELAY_MS` (800), `REALISTIC_MAX_DELAY_MS` (2900), `realisticDelayMs(word)` (range-checks the uint32 word) and `botActionDelayMs(speed, nextWord = cryptoWord)`. Rapid draws no word. Stored sessions with an unknown speed are still rejected by the existing allowlist.
- `src/table/bot-pace.ts` (new, headless): `scheduleBotAction`. The decision starts on the next macrotask, and the action is applied at max(delay, decision). Cancel clears both timers.
- `src/ui/table/useTableSession.ts`: the bot step calls `scheduleBotAction` with `leaving ? 0 : botActionDelayMs(speed)`. When the user is to act no bot step exists, so the bar enables at once.
- `src/ui/config/GameConfigScreen.tsx`: `SPEED_LABELS` gains `realistic: 'Realistic'`. Realistic is not yet an option on Game Config (TASK-2.11).
- Tests: `tests/table/realistic-pace.test.ts`, `tests/table/bot-pace.test.ts`, `tests/table/realistic-pace.acceptance.test.ts`, `e2e/realistic-pace.spec.ts`, plus `e2e/support/realistic-harness.tsx` and helpers in `e2e/support/table-harness-bundle.ts`.
- `package.json`: `e2e:slow` also runs the new spec. `README.md`: a "Realistic pace" bullet.
- No new dependencies. 12 changed files in the gate (989 changed lines against a budget of 850; warn only, hard limit 1700).

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01 | draw range, Rapid draws nothing | unit `realistic-pace.test.ts` | PASS | Every ms 800–2900 reachable; invalid words throw; judge's 20,000-draw holdout in range, mean within 25 of 1850 |
| SPEC-02 | max(delay, decision), cancel, fail | unit `bot-pace.test.ts` | PASS | Fails if the decision starts after the gate |
| SPEC-03 | speed never changes the hand | unit | PASS | Replay unchanged |
| SPEC-04 | AC#1, AC#2 | fake-clock 200-action run | PASS | Every gap in 0.8–3.0 s; spread checks hold |
| SPEC-05 | AC#3 | headless | PASS | No timer pending when the turn passes to the user |
| SPEC-06 | AC#4 | headless heads-up all-in | PASS | Only the user is ever to act |
| SPEC-07 | AC#1, AC#3 in the app | Playwright, paused clock, Chromium + WebKit | PASS | Bot action absent at 799 ms, present by 3000 ms; user bar within 100 ms |
| SPEC-08 | AC#4 in the app | Playwright, paused clock | PASS | Bar enabled and `Hand over` shown within 100 ms (all-in proof per A-8) |
| SPEC-09 | AC#1 to AC#3 in real time | opt-in `npm run e2e:slow`, Chromium | PASS | 207 samples, min 819 ms, max 2883 ms, median 1777 ms, in 7.5 min |
| SPEC-10 to SPEC-13 | lint, typecheck, tests, coverage, playtest, CI, N/A DoD | gates and judge | PASS | See below |

- `npm test`: 1615 passed, 0 failed, 369 files (60 tests skipped, opt-in groups). Lint and typecheck exit 0. Coverage: src/table 99.59% lines, `bot-pace.ts` 100%.
- Every-push e2e (realistic and rapid specs): 8 passed, 8 skipped (opt-in), 8.2 s, both projects.
- Locked acceptance tests: `e2e/realistic-pace.spec.ts` and `tests/table/realistic-pace.acceptance.test.ts`, hash-pinned and unchanged. Test integrity passed.
- Judge mutations that failed the tests as expected: min delay 0; decision started after the gate; hook ignoring speed; hook adding 1000 ms.
- DoD#3 (golden-spot suite): met, not N/A. TASK-7.11 is Done and its 300 tests pass. (The spec's SPEC-13 listed it as not applicable. The judge recorded it as met.)
- CI on `a777000a`: CI run 46221999432 and Visual run 46221999397, both green.
- Judge: 1 round, PASS, no unproven AC or DoD. One LOW finding (J-1-01) was the DoD#3 wording above.

## Review
One review round (code and security). No blocking findings. The judge found no blocking findings. 0 send-backs.

### Non-blocking review notes (deliberately not fixed)
- MINOR `src/ui/table/useTableSession.ts:236`: D-4 (0 ms delay while leaving) has no automated test. Removing the `leaving ? 0 :` would pass every test. The judge verified it by hand.
- MINOR `tests/table/realistic-pace.acceptance.test.ts:64`: `expect(Date.now()).toBe(before)` wraps a synchronous call under fake timers and can never fail. The file is locked. SPEC-05 is still held by the `vi.getTimerCount() === 0` checks.
- NIT `tests/table/realistic-pace.acceptance.test.ts:125`: the SPEC-04 and SPEC-05 tests each run the same deterministic 200-action run (about 100 ms each).
- Security MINOR `src/table/bot-pace.ts:28` (decision-latency-tail-visible): if a decision is slower than the delay, the user sees the worker's compute time, which may depend on the bot's hole cards. It is not new (Rapid shows raw latency on every action). The only observer is the local user, so no change was made.

## How to try it
- `npm test` for SPEC-01 to SPEC-06.
- `npm run e2e -- e2e/realistic-pace.spec.ts e2e/rapid-pace.spec.ts` for SPEC-07 and SPEC-08.
- `npm run e2e:slow` for the real-time SPEC-09 run (about 7 min).
- Realistic is not selectable in the app until TASK-2.11 ships. Today it is reachable only through the test harness or a resumed session record with `speed: 'realistic'`.

## Run metrics
Questions asked: 0 (3 auto-accepted) · assumptions logged: 8 (A-1 to A-8) plus Q-1 to Q-3 · review rounds: 1 · judge rounds: 1 · gate runs: 2 · escalations: 0 · send-backs: 0 · changed lines: 989 across 12 gated files.

## Known limitations and follow-ups
- [trainer] Add a testable AC to TASK-2.11 pinning D-4: at Realistic, while leaving the table mid-hand, bots act with no delay. TASK-2.11 owns it because it makes Realistic reachable and touches the same session code. Added as TASK-2.11 AC#7.
- Realistic is not user-selectable until TASK-2.11 (already planned).
- SPEC-08 proves all-in indirectly (A-8). If an All-in seat label is ever added, tighten that check. Not tracked (below the value bar).
- Not tracked (below the value bar): the `Date.now()` assertion that cannot fail (locked, SPEC-05 still held by timer counts); the duplicate 200-action run; the decision-latency tail (pre-existing at Rapid, local-only observer). No `[infra]` items.

## Lessons for the factory (proposals — not applied)
- The spec asked for an "All-in" seat label that the app does not have. The builder blocked on it and the orchestrator had to intervene. Proposal: the spec writer should check that each UI string quoted in a SPEC item exists in `src/`, or mark it as new UI.
- The spec marked DoD#3 (golden-spot suite) as not applicable although the suite exists. Proposal: derive DoD "applies from story X" items from task statuses (TASK-7.11 Done) instead of by hand.
- A user-visible decision (Q-3 / D-4) was left without a SPEC item and so without a test. Proposal: the spec template should require each Q-n/D-n that changes behaviour to name a SPEC item or say why none.
