---
id: doc-266
title: 'TASK-12.7: Switch to a four-colour deck'
type: other
created_date: '2026-12-01T19:00:00Z'
updated_date: '2026-12-01T19:00:00Z'
---
# TASK-12.7: Switch to a four-colour deck

Status: Done · Completed: 2026-12-01 · Epic: TASK-12 — Tune the trainer · Milestone: m-2 · Requirements: REQ-050 (050.4, 050.5) · Branch: doit/TASK-12.7

## What was asked
Settings gets a way to switch the card deck between two-colour (default) and four-colour (clubs green, diamonds blue). The choice must be saved at once and kept across launches. Every card draws in the chosen mode: table seats, board, result lines and the Hand Review panel. Choosing it in the Table's Settings overlay mid-hand redraws that hand's cards. Spec: doit/TASK-12.7/spec.md.

## Assumptions made without asking — please review
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| A-1 | While the launch read of settings is pending (or fails), cards draw two-colour (`DEFAULT_SETTINGS.fourColourDeck = false`). | yes | Same rule as `showOpponentStyles` and `autoOpenReview`. No card is on screen before settings load in practice. | Hold rendering until settings load. |
| A-2 | The provider sits in `App`, around the `switch` output, not in `AppRoot`. | yes | Settings state lives in `App`. `AppRoot` shows only splash, error and migration screens, which draw no cards. | Lift settings into `AppRoot`. |
| A-3 | A change in the overlay redraws the cards behind it at once, not only after Close. AC#4 is checked after Close. | yes | A context update re-renders every `PlayingCard`. Deferring the redraw would need extra state. | Defer the redraw until the overlay closes. |
| A-4 | AC#2 (club and diamond on the table and in Hand Review) is verified with a storyboard showdown (board K♠ 9♦ 4♣ 2♥ 7♣) in the unit test, and in the browser by checking every drawn face uses the four-colour paint for its suit, failing if no club or no diamond was seen. | yes | Real hands depend on the replay code. The fixture guarantees both suits. | Seed a stored hand with fixed cards. |

## Clarifications and decisions
Both questions were answered by autopilot taking the recommended option. They are listed here for your review.

- **Q-1 Locked-test edits (D-5), auto-accepted.** Three earlier-story tests had to change, and no assertion was removed:
  1. `e2e/settings.spec.ts` (TASK-12.1): the control list and Tab order gain the Deck colours radios.
  2. `tests/ui/default-speed.acceptance.test.tsx:42` (TASK-12.5): the radio count is scoped to the Default speed radios so it stays at 2.
  3. `tests/ui/settings-overlay.acceptance.test.tsx:163` (TASK-12.3): the loading overlay input count goes from 4 to 6. The Spec Detective added this one because the draft's sweep missed it. Every input must still be disabled.
- **Q-2 D-5 (2) wording cannot pass, auto-accepted.** The builder was BLOCKED on SPEC-09. React's server renderer writes `name` after `disabled`, so the locked substring `<input type="radio" name="default-speed"` matches 0 times while loading. D-5 (2) was amended to `occurrences(markup, 'name="default-speed"')` = 2. That still pins exactly two Default speed radios in every state. This is a recorded deviation from the locked spec wording. The judge assessed it on substance and passed it.
- D-1: native radios `Two-colour` / `Four-colour` in a `settings-choice` fieldset, first in Display.
- D-2: storage stays the boolean `fourColourDeck`, so there is no DB or record change.
- D-3: one provider at the App root, no prop threading.
- D-4: a unit test fails if any `<PlayingCard` outside `src/ui/cards/` passes `deck=`.

## What was built
- `src/ui/settings/SettingsScreen.tsx`: `deckColoursOf(settings)` and `withDeckColours(settings, deck)` helpers, plus the `Deck colours` fieldset first in the Display section. It lives in the shared `SettingsContent`, so the Table overlay shows it too. Radios are disabled while settings load.
- `src/ui/App.tsx`: the screen `switch` moved into a local expression (cases unchanged) and wrapped in `<DeckColoursContext.Provider value={deckColoursOf(settings)}>`.
- `docs/ui/navigation.md`: Deck colours paragraph, styles paragraph now reads "after the Deck colours group", and the test list entry.
- Tests: `tests/ui/deck-colours.acceptance.test.tsx` (SPEC-01 to 04), `e2e/deck-colours.spec.ts` (SPEC-05 to 08, 11), plus the three locked edits above.
- No new CSS, dependency, storage change, or card art change.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01 | AC#1 | Unit: markup, default, loading state, overlay | pass | deck-colours.acceptance.test.tsx |
| SPEC-02 | AC#3 | Unit: click sends merged record, nothing while loading | pass | same file |
| SPEC-03 | AC#2, AC#5 | Unit: table and review panel colours under the provider | pass | same file |
| SPEC-04 | AC#5 | Unit: no `deck=` at any `PlayingCard` call site | pass | same file |
| SPEC-05 to 08 | AC#1 to 5 | Playwright, Chromium and WebKit: fresh install, table and review, relaunch, overlay mid-hand | pass | e2e/deck-colours.spec.ts, 8 passed |
| SPEC-09 | regression | Related settings e2e and unit suites | pass | 72 e2e passed |
| SPEC-10 | DoD | lint, typecheck, `npm test`, unchanged-areas diff | pass | 1941 passed, 69 skipped (484 files) |
| SPEC-11, 12 | DoD | e2e fresh install; docs paragraph | pass | judge round 1 |

- Judge round 1: PASS on all 12 items, test suite PASS, end-to-end PASS in both browsers (including a forced store write failure that reverted the radio and left storage false). Test integrity PASS. Branch CI and Visual runs for head 762cc080 succeeded.
- Gates: 3 runs (build, fix-2, fix-3), all PASS.
- `TLH_SLOW_TESTS=1` realistic-pace e2e was also run once by the builder: 5 passed.

## Review
Round 1 was clean. There were no blocking findings, and the security reviewer found nothing (fixed literal radio values mapped to a boolean, existing `parseSettings` validation on read).

### Non-blocking review notes (deliberately not fixed)
- NIT `deck-colours.acceptance.test.tsx:188`: the `faces()` regex uses a lazy `.*?`, so a card with no suit group (a back) could swallow the next face. No call site renders a back today.
- NIT `deck-colours.acceptance.test.tsx:263`: the call-site guard reads a `<PlayingCard` element only up to its first `>`.
- Judge LOW J-1-01 (SPEC-04): the same limit. A `deck=` placed after an arrow-function prop (`=>`) would go unseen. All 11 current call sites have only `card` and `key` props.

## How to try it
- `npm run dev`, then Home, Settings, Display, Deck colours. Choose Four-colour, start a game, and reload to confirm it persists.
- During a hand, open Settings over the table, choose Four-colour and close. The same hand redraws.
- `npx vitest run tests/ui/deck-colours.acceptance.test.tsx` and `npx playwright test e2e/deck-colours.spec.ts`.

## Run metrics
Questions 2 · assumptions 4 · review rounds 1 (0 blocking) · judge rounds 1 (PASS) · gate runs 3 · escalations 0 · sendbacks 0 · changed lines 871 across 8 files (scope budget was 8 files, 560 lines).

The line overrun is mostly `src/ui/App.tsx` (+243/-145 in the diff). Moving the `switch` into a Provider-wrapped expression re-indented the whole block, though the cases are unchanged. The two new test files add about 570 lines. The product change itself is small (`SettingsScreen.tsx` +38).

## Known limitations and follow-ups
Trackable follow-ups:
- [trainer] Harden the SPEC-04 call-site guard in `tests/ui/deck-colours.acceptance.test.tsx` so it matches each `<PlayingCard` up to `/>`, and bound the `faces()` regex to a single svg. This covers the two NITs and J-1-01. It is a test that could fail to catch a future `deck=` prop, so it belongs on TASK-12.7's owner epic, TASK-12.

Not tracked (below the value bar):
- No current call site triggers either regex weakness, so there is no user-visible effect today.
- No infra items.

## Lessons for the factory (proposals — not applied)
- The spec's locked-test sweep missed a registry count again (the overlay input count in `settings-overlay.acceptance.test.tsx`). The Spec Detective had to add it. Proposal: when a spec adds a control to a shared screen, require the sweep to grep every test that counts inputs, radios or controls on that screen (`toHaveLength`, `occurrences(`) and list them in D-5.
- The spec mandated literal test code (D-5 (2)) that had never been run, and it could not pass because of React SSR attribute order. This cost a BLOCKED build and a Q-2 round. Proposal: dry-run any spec-mandated literal assertion against the real renderer before locking the spec.
