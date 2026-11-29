# Build log: TASK-3.19

## BUILD (blocked)
- Added `src/table/money.ts` and routed every Table-screen amount through it (see changes.md). Added the scenes, the copy list fixture, the unit, acceptance and e2e tests, and the one allowed locked edit (`e2e/game-type-choice.spec.ts:95`).
- Small deviation: `TABLE_COPY` maps each id to an array of templates instead of the spec's `Record<CopyId, string>`, because several ids have more than one template. `pot-win-line` uses a `{potWin}` placeholder because regex alternation can't go inside an escaped literal template.
- Commands:
  - `npm run typecheck`: 0 errors.
  - `npm run lint`: clean, after replacing a `delete process.env[key]` with `vi.stubEnv`.
  - `npm run format`: run.
  - `npx playwright test e2e/money-format.spec.ts e2e/game-type-choice.spec.ts`: 6 passed (Chromium and WebKit).
  - `npm run e2e` (full): 513 passed, 21 skipped.
  - `npm test`: 1 failed, 1677 passed, 62 skipped (1740). The failure is in the locked `tests/table/action-bar-limits.acceptance.test.ts` (TASK-3.7). Its oracle prints chips ungrouped, so the L10 case expects `Raise to 1200` and gets `Raise to 1,200`. This conflicts with D-4. I wrote `blocked.json` and did not edit the test.
- What would make each new test fail:
  - `money.test.ts`: dropping the regex in `groupDigits` (spot-checked: all 3 tests failed). Any `Intl`/locale-based formatting would also change the output.
  - `money-format.acceptance` SPEC-01/02: an ungrouped stack or pot site (spot-checked through the `groupDigits` mutation: all 3 failed). SPEC-03: a `$` left in any sit-and-go site, for example the old `$${seat.stack}` in Table.tsx or `$` in `winText`.
  - `english-copy.acceptance` SPEC-06: any non-English or unlisted label, or a missing default label (spot-checked: changing the bust title to "Plus de jetons" failed with unmatched `Plus de jetons` and missing `bust-title`). SPEC-07 fails if the check stops reporting unmatched or missing strings.
  - `e2e/money-format.spec.ts`: an ungrouped stack, pot or button, or any `$` in the sit-and-go scene. It also fails on an axe serious or critical violation, or on an http(s) request.
- Temporary scratch edits (a console.log in the copy test, and the two mutations) were reverted. Scratch files are in the session scratchpad only.

## BUILD (continue, after Q-2 = a)
- Edited only line 57 of `tests/table/action-bar-limits.acceptance.test.ts`: chip amounts in the oracle are grouped with its own regex (not `money.ts`), and the comparison stays exact. Kept on one line within Prettier's 100-column width.
- Commands:
  - `npx vitest run tests/table/action-bar-limits.acceptance.test.ts`: 2 passed.
  - `npx vitest run` (full): 1678 passed, 62 skipped (1740); 396 files passed, 11 skipped.
  - `npm run lint`: clean. `npm run typecheck`: 0 errors.
  - `npm run e2e` (full): 513 passed, 21 skipped.

## FIX round 1
- Item 1 / J-1-01 (SPEC-04 check cannot fail): fixed. `tests/table/money.test.ts` now replaces `Number.prototype.toLocaleString` and `Intl.NumberFormat` with German (`de-DE`) output, checks the stub is in effect (`1.240`, `1.500`), and runs the format assertions again. The originals come back in afterEach. Proved it: with `groupDigits` mutated to `n.toLocaleString()`, the test fails (`$1.000` vs `$1,000`); with `new Intl.NumberFormat().format(n)`, it also fails. The original `groupDigits` is restored; `git diff src` is empty.
- Commands: `npx vitest run tests/table/money.test.ts`: 3 passed. eslint on the file: clean. `npm run typecheck`: 0 errors. prettier: applied.
