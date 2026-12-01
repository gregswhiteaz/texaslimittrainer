# TASK-4.2 build log

## Build 1 (BUILD)
- Wrote `src/table/banter.ts` + four line files (Q-1 text), `src/ui/table/useBanter.ts`, the `TableView` bubble layer and CSS, the `banter-2` … `banter-10` scenes and the additive `'banter-line'` copy entry.
- A-11: word 0 = 0xba7e gives no sit-down bubble (its run has 4 sit-down events, none spoke). The first value from 0xba7e that gives all four kinds is **0xba7f** (lost 160, won 40, raised 75, sat-down 2 bubbles); pinned in `tests/table/banter.acceptance.test.ts` as `FIRST_WORD`. Found with a scratchpad probe (deleted).
- `useBanter` detects a new hand by `${handNumber}/${replayCode}`, not the replay code alone: SPEC-08 deals the next hand with the same `SCENARIO_CODE`, and the SPEC-12 live run pins the same code every hand. Keys carry the hand number too. Sit-down is computed against the first rendered table of the previous hand (bot ids are constant within a hand), so a rebuy wait (a table with no hand between the two hands) doesn't hide a replacement.
- SPEC-08 UI half: before rendering `after`, the test advances `NEXT_HAND_DELAY_MS` (1.5 s at Rapid). Ben's own bubble from the KINGS_SHOWDOWN hand (always-speak words) has gone by then, as it would have by the next deal in the app; the assertion is then exactly one bubble, seat 3.
- SPEC-09d: the spec's "10 × 40 = 400 at level 3" figure doesn't match the engine's level-3 big bet; the test asserts the rule against `sitAndGoStakes(3).bigBet` (award exactly 10 big bets → won, one less → none).
- happy-dom tests stub `matchMedia` to reduced motion: happy-dom's Web Animations reject on cancel during unmount. The probe renders under StrictMode.
- Commands:
  - `npx vitest run tests/table/banter.test.ts tests/table/banter.acceptance.test.ts tests/ui/banter.acceptance.test.tsx`: 14 passed.
  - `npx playwright test e2e/banter.spec.ts`: 4 passed (Chromium + WebKit).
  - `npx playwright test` (full suite): 685 passed, 33 skipped.
  - `npm run lint`: pass. `npm run typecheck`: pass.
  - `npm test`: 470 files passed, 12 skipped; 1913 tests passed, 69 skipped; exit 0 (coverage thresholds held; `banter.ts` 99 % lines).
  - SPEC-13 `git diff --quiet main -- src/engine src/bots … e2e/table.visual.spec.ts-snapshots`: unchanged.
- Scope: 15 files (budget 16); about 1,500 changed lines vs the 1,300 budget (tests are most of it).
