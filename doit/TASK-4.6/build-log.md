# TASK-4.6 build log

## BUILD

What I did:
- `src/table/motion.ts`: `MOTION_MS` {rapid 200, realistic 500}, `motionFrame`, `motionPlan` per §5 rules.
- `src/ui/table/useTableMotion.ts`: one no-deps `useLayoutEffect` (plan → `Element.animate` with
  `{ id, duration: MOTION_MS[speed], easing: 'ease-out' }`), bet snapshot per commit with bets out, ghosts
  `.motion-chips[aria-hidden][data-motion]` removed on finish/cancel; `useEffect` media-query `change`
  listener finishes everything when reduce motion turns on; unmount cancels. No timers, no rAF, nothing on
  mount. Under reduce motion each commit also finishes any running table animation (so SPEC-05's
  "switch then step" check is deterministic even before the `change` event is delivered).
- `Table.tsx` ref + hook call; CSS ghost styles; `MOTION_HISTORY`; scene `motion` with `window.__tlhStep`
  (flushSync) and the Speed radios.
- Tests: `tests/table/motion.test.ts` (SPEC-08), `e2e/table-motion.spec.ts` (SPEC-01..07, Chromium + WebKit).

Spec discrepancy (decided, not blocked): SPEC-01 says step 0→1 gains "7 deal entries (2 user cards + 5 bot
backs = the svg[data-card] count in Seats)". `MOTION_HISTORY[1]` is `'3:fold'` (§5), so seat 3 shows no card
back and the Seats list holds 6 `svg[data-card]` (2 + 4). The test follows the spec's defining rule (entries ==
the Seats card count) and pins that count at 6; total log in that test is 15 entries, and SPEC-04's step-1
deal has 6 entries. No design change.

Harness note: `page.setContent` keeps the window, so `recordMotion` guards against wrapping
`Element.prototype.animate` twice when a test opens the scene a second time.

Commands and results:
- `npx vitest run tests/table/motion.test.ts` — 8 passed.
- `npm run lint` — pass. `npm run typecheck` — pass.
- `npm test` — 408 files passed / 11 skipped; 1716 tests passed / 62 skipped; coverage All files 90.51 % lines
  (thresholds 90 % headless / 70 % global hold).
- `npx playwright test e2e/table-motion.spec.ts` — 14 passed (7 × Chromium/WebKit).
- Locked paced/visual specs explicitly: `rapid-pace realistic-pace table-speed speed-choice seat-chips
  table.visual table-art` — 56 passed, 8 skipped (slow-only).
- `npm run e2e` (after the final refactor) — 583 passed, 21 skipped.
- `TLH_SLOW_TESTS=1 npx playwright test e2e/rapid-pace.spec.ts --project=chromium` — 4 passed (incl. "each bot
  action at 6-max shows within 300 ms" and the 10-player one); "200 rapid hands …" failed at hand 196: the
  folding user's stack hit $0 and the Rebuy dialog appeared (random replay codes, $160 lost ~$1/hand to
  blinds), so `toNextHand` waited for a next hand that needs Rebuy. Not animation-related (196 hands took about
  6 min, far inside 60 min). See rerun below.

Mutation spot-checks (all restored):
- `MOTION_MS.rapid` 200 → 300: unit "MOTION_MS stays within each speed's limit" fails.
- chipsToPot without `|| handEnded`: unit MOTION_HISTORY and Ava fold-out cases fail.
- reduce check forced off: e2e "with reduce motion on …" fails (6 entries logged).
- pot-to-winner without `delay`: e2e "dealing, chips to the pot …" fails (delay 0, expected 200).
- Rerun: `TLH_SLOW_TESTS=1 npx playwright test e2e/rapid-pace.spec.ts --project=chromium -g "200 rapid hands"` —
  1 passed (6.2 min). So the first failure was the pre-existing chance bust of the fold-only user (the locked test
  uses unpinned replay codes), not this change.
