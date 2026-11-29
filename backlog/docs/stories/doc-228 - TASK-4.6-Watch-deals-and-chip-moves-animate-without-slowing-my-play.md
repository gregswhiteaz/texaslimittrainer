---
id: doc-228
title: 'TASK-4.6: Watch deals and chip moves animate without slowing my play'
type: other
created_date: '2026-11-29T23:31:00Z'
updated_date: '2026-11-29T23:31:00Z'
---
# TASK-4.6: Watch deals and chip moves animate without slowing my play

Status: Done · Completed: 2026-11-29 · Epic: TASK-4 — Follow the action at a glance · Milestone: m-2 · Requirements: REQ-069 (.1–.4), REQ-011.1, REQ-024, REQ-057.1, REQ-058.1, REQ-059 · Branch: doit/TASK-4.6

## What was asked
Three table events get a short animation: cards dealt (hole cards and board), bet chips flying to the pot when a street ends, and the pot flying to the winner when the hand ends. Rapid animations last at most 250 ms and Realistic at most 600 ms. The session's current speed is read each time an animation starts. Nothing waits for an animation: the action bar, bot pacing and auto-deal timing are unchanged. With the OS reduce-motion setting on, nothing animates. Spec: doit/TASK-4.6/spec.md.

## Assumptions made without asking — please review
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| Q-1 (auto-accepted) | Rapid 200 ms, Realistic 500 ms, ease-out, no stagger. Cards deal together from the felt centre, growing from half size. Bet chips fly to the pot line and fade over the last 20%. The won pill flies from the pot to the winner. | yes | Recommended option, accepted by autopilot | Change `MOTION_MS` or the hook's keyframes |
| Q-2 (auto-accepted) | At hand end with bets still out, chips go to the pot first and then the pot goes to the winner, in sequence. The pot-to-winner animation is delayed by the chips animation's duration (400 ms total at Rapid, 1,000 ms at Realistic). The action bar is never delayed. | yes | Recommended option, accepted by autopilot | Remove the delay in `motionPlan` |
| A-1 | "Lasts" means the Web Animation's `activeDuration`, read when it starts. Tests log it by wrapping `Element.prototype.animate`. No wall-clock duration test. | yes | Every-push timing goes through WAAPI or a paused clock. Wall-clock `finished` adds frame jitter (probe: 214–233 ms for a 200 ms animation). | Add a slow-group wall-clock check |
| A-2 | No timers and no rAF in the motion code. Ghosts are removed on `finish` or `cancel`. | yes | Paused-clock specs freeze timers, and a wrapped `setTimeout` would skew rapid-pace's 400 ms wait. | Use timers (breaks paused-clock specs) |
| A-3 | Nothing animates on mount. A resumed session still animates its first deal. | yes | Keeps static scenes and the locked visual spec deterministic. | Animate on mount |
| A-4 | Text and card faces move with `translate`/`scale` only, never `opacity`. Only text-free ghosts fade. | yes | Axe runs mid-animation in live specs, and partial opacity on text could cause contrast violations. | Use fade-ins |
| A-5 | Ghost chips are appended imperatively to `.table-ring` as `aria-hidden` `.motion-chips` / `.motion-chip`, never using `.chip`, `data-part` or `data-seat`. | yes | Locked checks count those selectors. | Reuse the chip classes (breaks locked counts) |
| A-6 | Reduce motion is read through `matchMedia` on every plan, with a `change` listener that finishes running animations. Nothing animates if `matchMedia` or `animate` is missing. | yes | The task note says to read it with matchMedia and react to changes. | CSS-only media query |

Recorded deviation: the deal animates 6 `svg[data-card]` entries rather than the count first written in the spec, because seat 3 has folded in `MOTION_HISTORY[1]`. The spec's own rule (entries = cards in Seats) gives 6, the test asserts it, and the judge accepted it.

## Clarifications and decisions
- Q-1 and Q-2 are above. Autopilot accepted both recommended answers without asking the user (doit/TASK-4.6/qa.md).
- D: the animations decorate only. Engine state is drawn in its final form at once and the animation plays over it.

## What was built
- `src/table/motion.ts` (new, headless): `MOTION_MS` (the one speed-to-duration map), `motionFrame`, `motionPlan` and `NO_MOTION`. They decide per commit which of deal, chips-to-pot and pot-to-winner to play.
- `src/ui/table/useTableMotion.ts` (new): turns each plan into Web Animations on the committed DOM. Cards come from the felt centre, ghost chips fly to the pot, and the won pill flies from the pot. It handles reduce motion and cleans up on unmount.
- `src/ui/table/Table.tsx`: a ref on `.table-ring` and one hook call in `TableView`.
- `src/ui/styles.css`: ghost-chip styles, hidden under reduce motion.
- Test support: `MOTION_HISTORY` in `tests/support/table-scenarios.ts`, a stepping scene `motion` in `e2e/support/table-scenes.tsx` (`window.__tlhStep`, test harness only), and `'motion'` in `table-harness-bundle.ts`.
- Tests: `tests/table/motion.test.ts` (unit) and `e2e/table-motion.spec.ts` (acceptance, locked).
- No new dependency. Engine, session, bot pacing and the action bar are untouched.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01 | Each event animates | table-motion scene and live tests, Chromium and WebKit | PASS | 3 deal, 4 chips-to-pot and 4 ghosts at the flop. Pot-to-winner delayed by 200 ms. Ghosts cleared. |
| SPEC-02 | Rapid at most 250 ms | scene and live | PASS | All entries 200 ms. Live: 469–490 animations per run. |
| SPEC-03 | Realistic at most 600 ms | scene and live | PASS | All entries 500 ms. |
| SPEC-04 | Mid-session speed change | scene and live | PASS | Next deal and chips use 500 ms after the switch. |
| SPEC-05 | Reduce motion | e2e | PASS | No animation calls, `getAnimations()` empty, final board and pill shown. |
| SPEC-06 | Bar enabled when the flop is dealt | e2e | PASS | `barEnabled` true on every flop deal at both speeds. |
| SPEC-07 | Running animation never holds the bar back | e2e plus axe | PASS | Fold enabled while a deal runs. No serious axe issues mid-flight. |
| SPEC-08 | Plan and duration map | unit | PASS | 8/8 tests. `motion.ts` has 100% line and branch coverage. |
| SPEC-09 | Pace, throughput, project checks | full suite and e2e | PASS | See below. |

- `npm test`: 1716 passed, 62 skipped, 0 failed. Lint and typecheck exit 0. Coverage held (90.51% lines).
- `npm run e2e`: 583 passed, 21 skipped, 0 failed. CI and Visual runs on the build commit both succeeded.
- Live preview at Rapid and Realistic in Chromium and WebKit: 25 Rapid hands per browser with no ghost leaks or page errors, all animations 200 ms (Rapid) or 500 ms (Realistic), and zero animations under reduce motion.
- Locked slow tests `rapid-pace` "each bot action at 6-max shows within 300 ms" and the 10-player 300 ms test passed with `TLH_SLOW_TESTS=1`.
- Gates: 4 runs (build x2, fix x2), all PASS. Test integrity passed. Only the 9 spec files changed.
- Judge round 1: PASS, all 9 items. No failures to fix.

## Review
Round 1 had no blocking findings. The security reviewer found nothing. Ghosts use no `innerHTML`, bot cards stay as backs, and `__tlhStep` is not in the production bundle.

### Non-blocking review notes (deliberately not fixed)
- MINOR (code, `useTableMotion.ts:186`): the `matchMedia` `change` listener has no test that fails without it. The layout effect also finishes everything on the next commit, so SPEC-05 passes either way. Not tracked: the behaviour is covered by the commit-time check, and the test file is locked.
- J-1-02 (judge, LOW, cosmetic): at hand end the won pill waits on the pot line and overlaps the "Hand over" band for up to about 1 s at Realistic. Not tracked: it is brief, cosmetic and a direct result of the Q-2 sequence the user accepted.

## How to try it
- `npm run build && npm run preview --port 4173`, then play a hand. Switch Speed between Rapid and Realistic. Turn on OS reduce-motion to see no motion.
- `npm test`, and `npm run e2e -- e2e/table-motion.spec.ts`.

## Run metrics
Questions: 2 (auto-accepted) · assumptions logged: 6 plus the 2 auto-accepted answers (state.json counters read 0) · review rounds: 1 · judge rounds: 1 · gate runs: 4 files (state.json says 3) · escalations: 0 · changed lines: 797 added, 5 deleted in 9 files (gate: 802).

## Known limitations and follow-ups
- [trainer] Locked slow test "200 rapid hands" in `e2e/rapid-pace.spec.ts` (owners TASK-3.13 and TASK-3.27) has no Rebuy handling. The always-folding user goes bust around hands 160–200, and the "Out of chips" Rebuy dialog stalls the test. This predates TASK-4.6 (J-1-01, SPEC-09). Behaviour to pin: the test dismisses the Rebuy dialog, or keeps the user in chips, so 200 hands complete. The orchestrator will create this task.
- Not tracked (below the value bar): J-1-02 pill overlap and the untested `change` listener, as above. I judge J-1-02 not user-visible enough to need a task.

## Lessons for the factory (proposals — not applied)
- The spec's deal count was wrong because it ignored folded seats. Proposal: when a spec gives a count of rendered entries, derive it from the scenario in the spec, not by hand.
- `state.json` counters (`questions`, `assumptions`, `gate_runs`) did not match reality when autopilot auto-accepted answers. Proposal: have autopilot update them.
- The 200-hand slow test failure was found only by the judge's holdout run. Proposal: run the slow locked specs that share a file with changed behaviour in the build gate, or flag known-broken slow tests in the spec's survey.
