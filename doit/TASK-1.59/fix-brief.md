# Fix brief — TASK-1.59 (review round 1)

Fix exactly these items. Nothing else: no MINOR/NIT changes, no refactors, no new features.
Acceptance tests and the spec are locked. If an item is wrong or impossible, write blocked.json and stop.

## 1. [MAJOR] e2e/support/paused-clock.ts:counter-leaks-on-axe-timer-worker (code review)
- Where: e2e/support/paused-clock.ts:13
- Problem: countWorkerRequests counts every Worker the page creates, including the harness's own axe timer worker from useWorkerTimers (line 192). That worker never replies to clearTimeout posts ([id, null]), and it never replies to a setTimeout post that is cleared before it fires. Each axe scan under the paused clock therefore leaves __workerRequestsInFlight() at 2 or more for the rest of the page's life. After that, every slicesUntil check waits the full 2 s settle cap. Unbounded slicesUntil also throws runUntil's 'after 10000 ms real' error after about 5 checks, with a message that does not point at the cause. No current spec calls slicesUntil after axeWithPausedClock (checked next-hand, review, settings-overlay), so this is latent. But it is a trap in a shared helper, and the spec's edge-case list (section 7) does not cover it.
- Evidence: axe-core preloads by default (_shouldPreload returns true when options.preload is unset; AxeBuilder passes none). Its preload path calls setTimeout(…, timeout) and then clearTimeout(preloadTimeout) (node_modules/axe-core/axe.js:24721-24736). Under useWorkerTimers, both go through worker.postMessage on a `new Worker(...)`, which is now a CountedWorker: +1 for the set and +1 for the clear, with no reply to either. The worker is never terminated (restorePausedTimers only restores setTimeout/clearTimeout).
- Expected fix: Keep the axe timer worker out of the count. Smallest option: have useWorkerTimers save its worker next to __pausedTimers, and have restorePausedTimers call worker.terminate(), which drops it from the counter. The pending timers are already cleared or irrelevant once the scan ends. Another option: have countWorkerRequests save the native constructor (e.g. window.__UncountedWorker) and have useWorkerTimers use it. Add a self-test that runs axeWithPausedClock and then asserts __workerRequestsInFlight() returns 0.


## Also (orchestrator, same file, strengthening only)
- MINOR bounded-slicesuntil-settle-untested: add a timing assertion to the SPEC-03 self-test that uses the bounded form (e.g. `slicesUntil(page, async () => true, 1)` with a silent worker in flight waits ≥ 2000 ms real), so removing settle from the bounded loop fails a test.
- NIT empty-body-while-loop: give the settle loop an explicit body or restructure for clarity.
