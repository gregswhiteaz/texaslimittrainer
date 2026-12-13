# Spec: TASK-15.4 — Announce the check panel and respect reduced motion

Status: READY (approved 2026-12-12, autopilot; no ask items)
Task: TASK-15.4 · Parent/epic: TASK-15 · Requirements: REQ-103 (.6, .7) · Dream: tlh-fixes-and-prefs

## 1. Summary
TASK-15.1 built the check panel (a 1.0 s green check over the felt after a Correct lone preflop fold). It is
`aria-hidden="true"` and nothing announces it, so a screen-reader user gets no feedback. This story adds one
always-mounted, visually hidden polite live region that reads "Correct fold" while the panel is up (REQ-103.6), and
pins that the panel appears and disappears with no fade or scale animation when the OS reduce-motion setting is on
(REQ-103.7). The panel has no animation today (section 3), so AC#2 is a CSS guard plus tests.

## 2. Scope
- In scope:
  - `Table` (the stateful container in `src/ui/table/Table.tsx`) renders, after `<TableView>`, one
    `<div className="visually-hidden check-announcement" aria-live="polite">` whose text is `Correct fold` while the
    check panel is visible and empty otherwise.
  - A `@media (prefers-reduced-motion: reduce)` rule in `src/ui/styles.css` that sets `animation: none` and
    `transition: none` on `.check-panel` (guard; nothing animates it today).
  - One Vitest component test of `Table` (AC#1) and one Playwright journey under emulated reduce-motion (AC#1, AC#2,
    DoD#4, DoD#5).
  - One sentence in `docs/ui/review.md` "Check panel" section.
- Not doing:
  - No change to `CheckPanel.tsx` (stays `aria-hidden`, unfocusable, click-through: REQ-103.5 is TASK-15.1's).
  - No change to `TableView` markup (keeps the locked `tests/ui/check-panel.acceptance.test.tsx` green).
  - No fade/scale animation added for users without reduce-motion (none exists; not asked for).
  - No `role="status"` on the new region (see D-2).
  - No Settings-pause of the panel timer (TASK-15.5), no change to `useCheckPanel.ts`.
  - No edits to locked tests: `e2e/check-panel.spec.ts`, `e2e/check-panel-modes.spec.ts`,
    `tests/ui/check-panel.acceptance.test.tsx`, `tests/ui/check-panel-stale.acceptance.test.tsx`,
    `tests/table/check-panel*.acceptance.test.ts`, `e2e/a11y-sweep.spec.ts`, `e2e/table.visual.spec.ts`.
  - No wall-clock timing checks; nothing added to `test:slow` / `e2e:slow`.
- Scope budget: files=5, lines=260

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | The live region is always mounted while the table is on screen and only its text changes (`''` -> `Correct fold` -> `''`). | yes | Screen readers announce changes to a region that already exists; a region inserted together with its text is often not read (WebKit/VoiceOver). Clearing it lets the next Correct fold be a change again. | Mount the region with the panel (unreliable announcement). |
| A-2 | The text clears when the panel hides (1000 ms), not later. | yes | Keeps the region in step with the panel; one `check.visible` flag drives both. | Keep the text until the next hand. |
| A-3 | The region uses `aria-live="polite"` only (no `role`, no `aria-atomic`), like the hint card (`src/ui/table/HintCard.tsx:17`). | yes | Single short text node; `aria-atomic` adds nothing. See D-2 for why not `role="status"`. | `role="status"` (breaks many locators). |
| A-4 | AC#2 is met by the existing no-animation markup plus a reduce-motion CSS guard (`animation: none; transition: none` on `.check-panel`), following `src/ui/styles.css:417-421` and `:1137-1141`. No JS motion hook is needed: `CheckPanel` never calls `element.animate`. | yes | The panel is a conditional mount with no `transition`/`animation` (`src/ui/styles.css:794-815`), so it already appears and disappears at once; the guard keeps any future fade off for reduce-motion users. | Test only, no CSS. |
| A-5 | The journey reuses TASK-15.1's pinned words `[664, 1, 2, 3]` (hand 1 deals 7s 2d, a Correct fold; `e2e/check-panel-modes.spec.ts:19-20`) with the default cash/Rapid New game flow. | yes | Known-good words; no search. | Search fresh words. |
| A-6 | "No fade or scale animation" is asserted in the browser as: `el.getAnimations({ subtree: true }).length === 0`, computed `animation-name` `none`, every computed `transition-duration` `0s`, computed `opacity` `1`, and the computed transform's scale components `a` and `d` equal 1, both on first appearance and at 950 ms; and at the 1000-1050 ms slice the panel is gone from the DOM (no lingering fade-out element) with `document.getAnimations()` returning none for it. | yes | Observable in both engines; matches the `e2e/table-motion.spec.ts:190-212` pattern. | Screenshot diffing frames. |
| A-7 | DoD#4 axe: one `checkState(page, 'table:check-panel-announced', 'paused')` call in the new journey with the panel up and the region filled; `e2e/a11y-sweep.spec.ts` is not edited. | yes | No new screen; the state is reached only by a seeded fold, which the new journey already does. | Add the state to the sweep (needs a different seed there). |

## 3. Current system
- React 19 + Vite + TypeScript; Vitest (happy-dom for UI) and Playwright (Chromium + WebKit,
  `playwright.config.ts:16-18`). `npm test` = `vitest run --coverage` (`package.json:14`), `npm run e2e` =
  `playwright test` (`package.json:19`), lint/typecheck/format at `package.json:21-23`.
- Panel: `CheckPanel` renders `<div class="check-panel" aria-hidden="true">` with an unfocusable SVG
  (`src/ui/table/CheckPanel.tsx:3-17`), mounted by `TableView` as the felt's last child only while the
  `checkPanel` prop is true (`src/ui/table/Table.tsx:616`). Nothing announces it today: no live region anywhere
  says "Correct fold" (grep of `src`, `tests`, `e2e`).
- Visibility: `useCheckPanel()` returns `{ visible, show }`, a 1000 ms timer (`src/ui/table/useCheckPanel.ts:6-24`);
  `Table` holds it at `Table.tsx:831` and passes `checkPanel={check.visible}` to `TableView` at `Table.tsx:1021`.
  `Table` returns only `<TableView …/>` (`Table.tsx:983-1023`); `TableView` itself returns a fragment
  (`Table.tsx:520-521`), so both render directly inside `<main className="table-screen">`
  (`src/ui/table/TableScreen.tsx:38-51`). `Table` is rendered only by `TableScreen` (`TableScreen.tsx:40`).
- Motion: `.check-panel` has no `animation` or `transition` (`src/ui/styles.css:793-815`); it appears and
  disappears by mount/unmount. Existing reduce-motion patterns: CSS media blocks (`src/ui/styles.css:417-421`,
  `:1137-1141`) and `matchMedia('(prefers-reduced-motion: reduce)')` in `src/ui/table/useTableMotion.ts:14,29-35`.
- Live-region patterns: `aria-live="polite"` on the hint card (`src/ui/table/HintCard.tsx:14-19`); `role="status"` on
  the hand result (`Table.tsx:319`), home update (`src/ui/home/HomeScreen.tsx:82`) and splash
  (`src/ui/splash/SplashScreen.tsx:39`). `.visually-hidden` utility at `src/ui/styles.css:13-20`.
- Why not `role="status"`: many e2e tests treat the hand result as the page's only status, e.g. strict
  `page.getByRole('status')` (`e2e/side-pots.spec.ts:11`, `e2e/crowded-result.spec.ts:38`,
  `e2e/result-lines.spec.ts:37`), `toHaveCount(0)` (`e2e/next-hand.spec.ts:126`) and
  `document.querySelector('[role="status"]')` (`e2e/next-hand.spec.ts:47`). No test or e2e selects `[aria-live]`
  (grep), so an `aria-live`-only region breaks none of them.
- Locked TASK-15.1 test pins `TableView` markup: the panel is `.table-felt`'s last child, markup without the panel
  contains no `check-panel` substring, and shown-minus-panel equals hidden (`tests/ui/check-panel.acceptance.test.tsx:73-101`).
  Rendering the region in `Table` (not `TableView`) and naming it `check-announcement` leaves all three true.
- Locked TASK-15.3 test counts `.check-panel` elements when rendering `Table` (`tests/ui/check-panel-stale.acceptance.test.tsx:71`);
  `.check-announcement` does not match it.
- Existing code to reuse:
  - `tests/ui/check-panel-stale.acceptance.test.tsx:15-73` → copy the `vi.mock('../../src/ui/table/useTableSession')`
    harness, the reduced-motion `matchMedia` stub, `correctFold` entry and `graded(handNumber)` helper (locked file:
    copy, do not import).
  - `tests/support/table-scenarios.ts` → `FLOP_BET` (hand 133).
  - `e2e/check-panel-modes.spec.ts:20,61-96,108-140` → pinned `WORDS`, `panel`, `foldButton`, `yourCards`,
    fold-at-once and `slices(19)`/`slices(2)` timing pattern (locked: copy).
  - `e2e/support/paused-clock.ts` → `installPausedClock`, `runUntilMyTurn`, `settle`, `flush`, `slices`.
  - `e2e/support/table-harness-bundle.ts` → `stubReplayWords`; `e2e/support/table-locators.ts` → `header`,
    `handOver`, `yourActions`; `e2e/support/a11y-sweep.ts:26` → `checkState`.
  - `e2e/table-motion.spec.ts:190-212` → `page.emulateMedia({ reducedMotion: 'reduce' })` and
    `document.getAnimations()` pattern.
  - `.visually-hidden` (`src/ui/styles.css:13`).

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | The live region lives in `Table` (fragment sibling after `<TableView>`), driven by `check.visible`. | Inside `TableView` behind a new prop; inside `CheckPanel`. | `CheckPanel` is `aria-hidden` (text inside it is never read); `TableView` markup is pinned by a locked test; `Table` already owns `check.visible`. | no | n/a |
| D-2 | `aria-live="polite"` without `role="status"`. | `role="status"` (implicitly polite). | Equivalent announcement; `role="status"` would break the strict `getByRole('status')` / `[role="status"]` locators listed in section 3. | no | n/a |
| D-3 | Text exactly `Correct fold` (REQ-103.6). | — | Fixed by the requirement. | no | n/a |
| D-4 | One new e2e journey run under `reducedMotion: 'reduce'` covers AC#1 in real browsers, AC#2, axe and network; plus one Vitest component test for AC#1. | Register in the a11y sweep only. | Reduce-motion and real computed styles need a browser; the component test fails fast in every `npm test`. | no | n/a |

## 5. Design

### Files to create / modify
- `src/ui/table/Table.tsx` — `Table` returns `<>` `<TableView …/>` + the announcement div `</>`; export
  `CHECK_ANNOUNCEMENT = 'Correct fold'` next to it (or in `src/table/check-panel.ts`; builder's choice, one place).
- `src/ui/styles.css` — reduce-motion guard for `.check-panel`.
- `tests/ui/check-panel-announce.acceptance.test.tsx` — new; SPEC-01, SPEC-02.
- `e2e/check-panel-a11y.spec.ts` — new; SPEC-03, SPEC-04, SPEC-05.
- `docs/ui/review.md` — one sentence in "Check panel (TASK-15.1)".

### Components, interfaces and data
- Markup (exact), rendered once per `Table`, after `TableView`:
  `<div class="visually-hidden check-announcement" aria-live="polite">{check.visible ? 'Correct fold' : ''}</div>`.
  Not inside `.check-panel`, not inside any `aria-hidden` ancestor. No `role`, no `tabindex`.
- CSS, placed right after the `.check-panel svg` rule:
  `@media (prefers-reduced-motion: reduce) { .check-panel { animation: none; transition: none; } }`.
- No new props, hooks, or data.

### Rules and algorithms
- `check.visible` false → region text `''`. `show()` → visible true → region text `Correct fold` in the same commit
  as the panel mounts. Timer fires (1000 ms) → both panel and text go in the same commit.
- Example: hand 1, 7-2 offsuit folded → panel + "Correct fold" at t=0; at t=950 ms both present; by t=1050 ms panel
  unmounted and region empty; region element still present.

### Error handling and configuration
- None. A failed grade shows no panel (TASK-15.1), so the region stays empty.

## 6. Behaviour specification

### SPEC-01: The announcement region is always present, polite, and empty while no panel shows
- Verifies: AC#1, DoD#1
- Behaviour: Given `Table` rendered with a mocked session on `FLOP_BET` (hand 133) and no grade yet, When it mounts,
  Then exactly one `.check-announcement` exists, it has `aria-live="polite"`, no `role` attribute, class
  `visually-hidden`, no ancestor with `aria-hidden="true"`, is not inside `.check-panel`, and its `textContent` is `''`.
- Verification: acceptance `tests/ui/check-panel-announce.acceptance.test.tsx::the announcement region is polite, present and empty before any check panel`

### SPEC-02: "Correct fold" is announced while the check panel is up and cleared when it hides
- Verifies: AC#1, DoD#1
- Behaviour: Given that render, When `onDecisionGraded(133, 0, correctFold)` fires, Then in the same act the
  `.check-panel` is present and the same `.check-announcement` element (identity preserved) has text exactly
  `Correct fold`; after 999 ms (fake timers) the text is still `Correct fold`; after 1 more ms the panel is gone and
  the text is `''`, the region still present. A second Correct fold for the hand on screen makes the text
  `Correct fold` again.
- Verification: acceptance `tests/ui/check-panel-announce.acceptance.test.tsx::a Correct lone fold puts Correct fold in the polite region for the panel's 1000 ms`

### SPEC-03: In a real browser the fold announces "Correct fold" politely
- Verifies: AC#1, DoD#1, DoD#4
- Behaviour: Given the paused clock, words `[664, 1, 2, 3]`, `reducedMotion: 'reduce'`, a new cash game, When hand
  #1's turn comes (cards `2d 7s`), Then `.check-announcement` exists with `aria-live="polite"` and empty text; When the
  user clicks Fold, Then with no fake time advanced `.check-panel` is visible and `.check-announcement` has text
  `Correct fold`; at 950 ms still `Correct fold`; after the next two 50 ms slices the panel count is 0 and the text is
  `''`. Runs in Chromium and WebKit.
- Verification: acceptance `e2e/check-panel-a11y.spec.ts::with reduce motion the check panel is announced and never animates`

### SPEC-04: With reduce-motion on, the panel appears and disappears without fade or scale
- Verifies: AC#2, DoD#1, DoD#4
- Behaviour: Given the same journey, When the panel is first visible and again at 950 ms, Then on `.check-panel`
  `getAnimations({ subtree: true }).length` is 0, computed `animation-name` is `none`, every comma-separated
  computed `transition-duration` is `0s`, computed `opacity` is `1`, and the computed `transform` matrix has
  `a = 1` and `d = 1`; When the timer ends, Then in the first slice past 1000 ms the panel is removed from the DOM
  (count 0) and `document.getAnimations()` has length 0.
- Verification: acceptance `e2e/check-panel-a11y.spec.ts::with reduce motion the check panel is announced and never animates`

### SPEC-05: Axe and network with the announcement up
- Verifies: DoD#4, DoD#5
- Behaviour: Given the panel visible and the region reading `Correct fold`, When `checkState(page,
  'table:check-panel-announced', 'paused')` runs, Then it resolves (zero serious/critical axe violations, no
  real-money text); and over the whole journey every request URL starts with `http://localhost:4173`.
- Verification: acceptance `e2e/check-panel-a11y.spec.ts::with reduce motion the check panel is announced and never animates`

### SPEC-06: Repository gates
- Verifies: DoD#2, DoD#3, DoD#6, DoD#7, DoD#8
- Behaviour: Given the change, When the gates run, Then `npm run lint`, `npm run typecheck` and `npm test` exit 0
  with coverage thresholds unchanged (coverage thresholds not edited); the new e2e file is not in `e2e:slow`
  and uses only the paused clock; CI is green on `doit/TASK-15.4`; the story doc is published to Backlog.
- Verification: command `npm run lint && npm run typecheck && npm test`

## 7. Edge cases
- Panel re-shown while already visible (text unchanged, so no re-announce): cannot occur in play — one lone fold per
  hand and the next hand is never dealt while the panel is up (REQ-103.4). `show()` restart is covered by TASK-15.1.
- Stale grade for an old hand: no panel and so no text (guard at `Table.tsx:837`, tested by TASK-15.3).
- Leave-table forced fold / non-lone fold: no panel, so the region stays empty (TASK-15.3 rules; same flag).
- Unmount while visible: the region unmounts with `Table`; timer cleared by `useCheckPanel` (TASK-15.1).
- Reduce-motion off: unchanged behaviour (no animation exists); not asserted here.
- Settings overlay open: timer pause is TASK-15.5; the region simply follows `check.visible`.

## 8. Security considerations
- Untrusted input: none; the text is a constant rendered by React (escaped).
- New dependencies: none. Network: none (SPEC-05). Randomness: none.

## 9. Non-functional
- The text appears in the same React commit as the panel (REQ-103.13 within 100 ms is unaffected; SPEC-02 checks
  same-act, SPEC-03 checks no fake time advanced).
- No visual change: the region is 1x1 px clipped; the table visual baseline is not expected to change.
- CI: one new e2e test x 2 browsers under the paused clock (about the cost of one `check-panel-modes` case).

## 10. Test plan
- Test command: `npm test`
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run e2e -- e2e/check-panel-a11y.spec.ts` (by hand: `npm run dev`, turn on OS Reduce motion and a
  screen reader, start a game, fold 7-2 offsuit at your first turn: hear "Correct fold", see the panel with no fade)
- New tests: `tests/ui/check-panel-announce.acceptance.test.tsx` → SPEC-01, SPEC-02;
  `e2e/check-panel-a11y.spec.ts` → SPEC-03, SPEC-04, SPEC-05.
- Run `npm test` then `npm run e2e` one after the other, not in parallel.
- Planned re-pins (only if they fail; none expected): `e2e/table.visual.spec.ts-snapshots/table-preflop-*.png`
  (an empty 1x1 clipped div should not change pixels). No locked test pins live-region counts by `[aria-live]`, and
  no `role="status"` is added, so the status-count locators are untouched.
- Judge's end-to-end scenario: run `npm run e2e -- e2e/check-panel-a11y.spec.ts e2e/check-panel.spec.ts
  e2e/check-panel-modes.spec.ts e2e/next-hand.spec.ts` (Chromium and WebKit) and confirm all pass.

## 11. Open questions
(none)

## 12. Clarifications log
See `doit/TASK-15.4/qa.md`.
