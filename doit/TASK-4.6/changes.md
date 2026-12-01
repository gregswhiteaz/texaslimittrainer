# TASK-4.6 changes

- `src/table/motion.ts` — new (headless): `MOTION_MS` (the one speed-to-duration map, 200/500 ms), `MotionKind`,
  `MotionFrame`/`motionFrame`, `MotionPlan`/`NO_MOTION`/`motionPlan` (deal, chips-to-pot, pot-to-winner plan per commit).
- `src/ui/table/useTableMotion.ts` — new: hook that turns each plan into Web Animations on the committed DOM
  (cards from the felt centre, ghost chips to the pot, won pill from the pot), reduce-motion handling via
  `matchMedia` + `change` listener, cleanup on unmount. No timers / rAF.
- `src/ui/table/Table.tsx` — modified: `ref` on `.table-ring`, one `useTableMotion` call in `TableView`.
- `src/ui/styles.css` — modified: `.motion-chips` / `.motion-chip` ghost styles; hidden under reduce motion.
- `tests/support/table-scenarios.ts` — modified: `MOTION_HISTORY` (7 states).
- `e2e/support/table-scenes.tsx` — modified: stepping scene `motion` (`window.__tlhStep`, Speed radios).
- `e2e/support/table-harness-bundle.ts` — modified: `'motion'` added to `TableScene`.
- `tests/table/motion.test.ts` — new unit test (SPEC-08).
- `e2e/table-motion.spec.ts` — new acceptance spec (SPEC-01..07).

No new dependency.
