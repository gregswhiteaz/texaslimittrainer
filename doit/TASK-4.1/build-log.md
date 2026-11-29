# TASK-4.1 build log

## BUILD (2026-11-29)

What I did:
- `src/table/action-log.ts`: `logEntries` walks the records once, keeping each seat's stack for the all-in mark
  (D-3) and emitting each dealt street just before the first record of a later street, then any remaining dealt
  streets (runout). Street pot = Σ `added` on earlier streets, minus `returned` when no record is on that street
  or later (A-4). Blinds show `added` (A-3). `actionLog` reads the hand only through `playerView` (D-1).
- `src/ui/table/ActionLog.tsx` + `Table.tsx` (`showReview ? <ReviewPanel/> : <ActionLog/>`, D-2) + CSS.
- `tests/ui/table-copy.ts`: additive entries only (no existing entry changed). No locked test edited.

Commands and results:
- `npx vitest run tests/table/action-log.test.ts tests/table/action-log.acceptance.test.ts tests/ui/action-log.acceptance.test.tsx` — 9 passed (the two 1,000-hand loops take about 3 s each).
- Locked UI specs (`english-copy`, `table`, `side-pots`, `money-format`, `hint-toggle` acceptance) — 12 passed, unchanged.
- `npx playwright test e2e/action-log.spec.ts` — 2 passed (Chromium, WebKit).
- `npm run format`, `npm run lint` — clean; `npm run typecheck` — clean.
- `npm test` — 399 files passed / 11 skipped; 1687 tests passed / 62 skipped; coverage thresholds hold.
- `npm run e2e` — 531 passed, 21 skipped (552), exit 0.

What makes each new test fail (spot-checked ones marked [run], each mutation reverted after):
- SPEC-01 storyboard: any wording change, a dropped/reordered record, or a street entry in the wrong place.
- SPEC-02 scripted all-in hand: no all-in mark (`allIn = false`) [run: fails]; no trailing street emission (street
  not appended after the closing action) [run: fails]; wrong verb or amount.
- SPEC-03 streets: pot computed from the wrong streets or misplaced Flop/Turn/River entry.
- SPEC-04 1,000 hands: ignoring `returned` [run: fails (e)]; blinds showing `amount` not `added` [run: fails (a)];
  no all-in mark [run: fails (b)]; no trailing streets [run: fails (c)].
- SPEC-05 hand change: a log not derived from the current hand (e.g. kept across `nextHand`).
- SPEC-06 edges: ignoring `returned` [run: fails]; blinds showing `amount` [run: fails]; "T♥" for a ten.
- SPEC-07 no-leak regression: appending a folded seat's hole card to its fold entry in `actionLog` [run: fails];
  the `@ts-expect-error` fails typecheck if `PublicHandHistory` ever gains a `holeCards` field.
- SPEC-08 sit-and-go: using dollars regardless of game type, or ungrouped amounts; removing the RangeError.
- SPEC-09 SSR: rendering the log also under an open review [run: fails]; log outside `.table-layout`; a button.
- SPEC-10 e2e: always setting `tabindex="0"` on the list [run: fails in Chromium at (a)]; log narrower/wider
  than 400 px or changing the 832 px table column; list not scrolling at 10 seats; log under an open review.

Scope: 9 files as planned; about 900 changed lines vs the 850 budget (tests are most of it).

## FIX (judge round 1: CI timeout in the SPEC-07 unit test)
- SPEC-11 / J-1-01: fixed. The 1,000-hand card-token scan now runs inside the SPEC-04 acceptance loop
  (`tests/table/action-log.acceptance.test.ts`, sweeps job, no coverage). The hands are played once, and the scan
  is added as a strengthening only. The unit test keeps `REVIEW_DEE_MUCKS`, `SHOWDOWN`, the A♥/9♠ check and the
  `@ts-expect-error` type test. Its loop is now a 50-hand seeded sample that asserts it saw at least one fold, one
  muck and one showdown. The 30 s timeout is gone (default timeout). No assertion was dropped. SPEC-07's wording
  ("every hand of SPEC-04's loop") still holds: the scripted scenes and the type test stay in the unit test, and
  the full sweep lives in the acceptance file.
- `npx vitest run --coverage tests/table/action-log.test.ts tests/table/action-log.acceptance.test.ts`: 8/8 pass.
  The SPEC-07 unit test takes 450 ms under coverage (19 s before). The SPEC-04 test takes 9.5 s.
- Mutation 1 (a folded seat's hole card appended to its fold entry in `actionLog`): fails the SPEC-07 unit test and
  the SPEC-04 acceptance test, plus SPEC-01/02/03. Reverted.
- Mutation 2 (a folded hole card appended to street entry text, which only the scan can catch): SPEC-04 fails at
  the new scan (`expected ['3♥',…] to deeply equal []`). Reverted.
