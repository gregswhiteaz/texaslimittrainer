# Spec: TASK-15.6 — Make advanceToHand's Deal next hand click opt-in

Status: READY (approved 2026-12-12, autopilot; Q-1 auto-accepted)
Task: TASK-15.6 · Parent/epic: TASK-15 · Requirements: REQ-104 (indirect, via TASK-15.2) · Dream: tlh-fixes-and-prefs

## 1. Summary
TASK-15.2 made the shared e2e helper `advanceToHand` click "Deal next hand" whenever it is shown, so every
caller now silently passes a hand that was wrongly held (judge finding J-1-01). This task makes the click
opt-in: by default the helper fails fast when the next hand is held, and only the journeys that really play
through a wrong lone preflop fold (the save-failed hand-9 journey and the two opt-in kill specs) pass
`{ dealNext: true }`. No assertion is removed anywhere.

## 2. Scope
- In scope:
  - `advanceToHand` in `e2e/support/hand-records.ts`: accept an options object `{ maxSlices?, dealNext? }`
    in place of (or as well as) the numeric `maxSlices`; without `dealNext: true` it throws as soon as
    "Deal next hand" is visible.
  - Opt in at the callers that fold through a held hand: `e2e/save-failed.spec.ts` (hand-9 journey only,
    via its local `failHand`), `e2e/session-kill.spec.ts`, `e2e/hand-records-kill.spec.ts`.
  - One small Chromium-only helper self-test proving the default fails on a held hand and the opt-in clicks
    through.
- Not doing:
  - No app (`src/`) change. No change to `playToResult`, `e2e/rapid-pace.spec.ts` `toNextHand`, or any other
    helper.
  - No change to callers that never reach a held hand (they keep the strict default with no edit).
  - No assertion removed, weakened or reworded in any spec; no re-pinned replay words.
  - No new user journey; no CI workflow change; the self-test is not added to `e2e:slow`.
- Scope budget: files=5, lines=110

### Assumptions (decided without asking — reviewed by the user after completion)
| ID | Assumption | Reversible? | Rationale | Alternatives |
|---|---|---|---|---|
| A-1 | The 4th parameter of `advanceToHand` becomes `options: number \| { maxSlices?: number; dealNext?: boolean } = 400`; a number still means `maxSlices`. | yes | Keeps the 6 existing numeric calls (`save-failed.spec.ts:81,100,122,143,199` and `save-failed-retry.spec.ts:81,100`) unchanged and lets opt-in calls stay short, matching `playToResult`'s options object (`e2e/support/hand-records.ts:345-350`). | A 5th positional options param (forces `400` at every opt-in call); options-only (edits 7 more locked call sites). |
| A-2 | Without the opt-in the helper throws immediately when "Deal next hand" is visible, with the exact message in §5 ("…held for Deal next hand before hand N…"). | yes | "Deal next hand" only renders while a review holds the deal (`src/ui/table/Table.tsx:666` `review !== null`, hold at `:865`), so its presence is always a hold; failing fast names the cause instead of a generic slice timeout. | Never click and let the 400-slice timeout fire. |
| A-3 | In `save-failed.spec.ts`, `failHand` gains an optional 5th parameter `{ dealNext = false }` forwarded to its `advanceToHand` calls; only the hand-9 journey passes `{ dealNext: true }`. | yes | The `failHand(page, 2, …)` journeys never reach hand 5 (the first held hand under `WORDS`), so they stay strict; only the hand-9 journey folds through hand 5. | Opt in inside `failHand` for every caller (weakens six journeys); `dealNext: hand > 5` inside `failHand` (hides intent). |
| A-4 | The self-test runs in Chromium only (`test.skip(browserName !== 'chromium', …)`) and lives in a new file `e2e/advance-to-hand.spec.ts`. | yes | It tests the e2e helper, not browser behaviour; one browser keeps CI lean. Kill specs use the same skip pattern (`e2e/session-kill.spec.ts:38-42`). | Both browsers; add to an existing locked spec. |
| A-5 | Only the three files in Q-1 need the opt-in; every other caller stays strict with no edit. | yes | TASK-15.2's full run with the non-clicking helper failed only `save-failed.spec.ts:81` (×2 browsers) plus the two kill specs (`doit/TASK-15.2/build-log.md:9`). Callers added since (card-back-picker/setting/colours) stop at the user's first turn or hand 1 and never fold (`e2e/card-back-picker.spec.ts:90-94`, `e2e/card-back-setting.spec.ts:73-77`, `e2e/card-back-colours.spec.ts:35`). The full `npm run e2e` gate confirms it. | If the gate shows another caller holding, opt it in the same way and record the unlock. |

## 3. Current system
- `e2e/support/hand-records.ts:369-384` — `advanceToHand(page, handNumber, advance, maxSlices = 400)`: each
  slice returns if the header shows `handNumber`, clicks "Deal next hand" (exact) if visible, then calls
  `advance()`; throws `advanceToHand: hand N not dealt after M slices` at the end.
- "Deal next hand" renders only when `!leaving && review !== null && result !== null`
  (`src/ui/table/Table.tsx:666-679`); the deal is held while `review !== null || foldWait !== null`
  (`src/ui/table/Table.tsx:865`). So a visible button means the next hand is held.
- With `WORDS = [0x9e3779b9, 1, 2, 3]` in a default cash Rapid game, hand 5 is a J♠9♠ small-blind lone fold
  graded Major and now holds (`doit/TASK-15.2/story-doc.md:24`).
- Callers of `advanceToHand` (grep `e2e/`), and whether they reach a held hand:
  - Must opt in (locked; planned unlocks):
    - `e2e/save-failed.spec.ts:65,68` in `failHand`, used with hand 9 at `:84` — owner **TASK-13.3**
      (`doit/TASK-13.3/state.json` locked_tests).
    - `e2e/session-kill.spec.ts:58,61` — owner **TASK-3.10** (`doit/TASK-3.10/state.json`).
    - `e2e/hand-records-kill.spec.ts:49` — owner **TASK-3.9** (`doit/TASK-3.9/state.json`).
  - Stay strict, no edit: `save-failed.spec.ts:122,143,180,199` (the Retry "deals on" checks J-1-01 is about),
    `save-failed-retry.spec.ts:51,53,81,100`, `deck-colours.spec.ts:219,249,267`, `home-control.spec.ts:226`,
    `review-hinted.spec.ts:72`, `hint-observed.spec.ts:81`, `card-back-picker.spec.ts:92`,
    `settings-overlay.spec.ts:186`, `review-badge.spec.ts:56,186`, `observed-resume.spec.ts:258`,
    `resume.spec.ts:167,170`, `auto-open-review.spec.ts:102`, `card-back-colours.spec.ts:35`,
    `rebuy.spec.ts:180`, `sit-and-go-level-header.spec.ts:91`, `hinted.spec.ts:60`,
    `hand-records.spec.ts:79,105,121,142,236,261,266`, `session-records.spec.ts:41,44`,
    `card-back-setting.spec.ts:75`, `random-seat.spec.ts:115`.
- Tests: Playwright, `testDir ./e2e`, `**/*.spec.ts`, projects chromium + webkit (`playwright.config.ts:6-18`).
  Kill specs skip unless `TLH_SLOW_TESTS=1` and run via `npm run e2e:slow` (`package.json:20`).
- Existing code to reuse:
  - `e2e/support/paused-clock.ts:75` `installPausedClock` → paused fake clock for the self-test.
  - `e2e/support/table-harness-bundle.ts` `stubReplayWords` → pin `WORDS` as save-failed does.
  - `e2e/support/hand-records.ts` `playToResult`, `header` → fold hands 1-5 in the self-test.
  - `e2e/save-failed.spec.ts:44-55` `startGame` pattern (copy the relevant lines; do not import from a spec).

## 4. Decisions
| ID | Decision | Alternatives considered | Rationale | Material? | Approved by |
|---|---|---|---|---|---|
| D-1 | Edit three locked specs only by adding the opt-in option argument (and, in save-failed, the `failHand` option forwarding it): save-failed (TASK-13.3), session-kill (TASK-3.10), hand-records-kill (TASK-3.9). Every assertion stays byte-identical. | Re-pin replay words so no hand holds (edits more locked lines, changes what the journeys play); leave the helper always clicking (leaves J-1-01 open). | AC#2 names exactly these journeys; option-only edits cannot weaken any check. | yes | Q-1 answered in qa.md: approve (auto-accepted). |
| D-2 | Helper self-test is a new Chromium-only e2e spec, not a unit test with a mocked `Page`. | Vitest with a fake Page/locator. | A mock would test the mock; the real held hand 5 under `WORDS` is cheap (5 folded hands under a paused clock). | no | n/a |

## 5. Design

### Files to create / modify
- `e2e/support/hand-records.ts` — `advanceToHand` options + fail-fast on a hold; update its doc comment.
- `e2e/save-failed.spec.ts` — `failHand` optional `{ dealNext }` forwarded; hand-9 journey passes `{ dealNext: true }` (locked, TASK-13.3).
- `e2e/session-kill.spec.ts` — `{ dealNext: true }` at lines 58 and 61 (locked, TASK-3.10).
- `e2e/hand-records-kill.spec.ts` — `{ dealNext: true }` at line 49 (locked, TASK-3.9).
- `e2e/advance-to-hand.spec.ts` — new helper self-test (Chromium only).

### Components, interfaces and data
```ts
export async function advanceToHand(
  page: Page,
  handNumber: number,
  advance: () => Promise<void>,
  options: number | { maxSlices?: number; dealNext?: boolean } = 400,
): Promise<void>
```
- `const { maxSlices = 400, dealNext = false } = typeof options === 'number' ? { maxSlices: options } : options;`
- Each slice: (1) if `headerHand(page) === handNumber` return; (2) if "Deal next hand" (exact) is visible:
  if `dealNext` click it, else throw (message below); (3) `await advance()`.
- After `maxSlices` slices: throw the existing `advanceToHand: hand ${handNumber} not dealt after ${maxSlices} slices`.
- `failHand(page, hand, store, count, { dealNext = false }: { dealNext?: boolean } = {})` forwards
  `{ dealNext }` to both of its `advanceToHand` calls.

### Rules and algorithms
- Hand 9 journey under `WORDS`: hands 1-4 deal on by themselves; hand 5's Major lone fold holds; with
  `{ dealNext: true }` the helper clicks once and hand 6 deals; hands 6-8 continue (any further hold is
  also clicked). Without it, `failHand(page, 9, …)` would now throw at hand 6.
- Retry "deals on" journeys (`save-failed.spec.ts:122,143`): strict default; if hand 3 were wrongly held the
  helper now throws instead of clicking — the regression J-1-01 asked to catch.

### Error handling and configuration
- Strict-mode error: `Error` with message
  `advanceToHand: the next hand is held for Deal next hand before hand ${handNumber}; pass { dealNext: true } to click it`.
- Defaults: `maxSlices = 400`, `dealNext = false`.

## 6. Behaviour specification

### SPEC-01: Without the opt-in a held hand fails the helper
- Verifies: AC#1
- Behaviour: Given a default cash game with replay words `[0x9e3779b9, 1, 2, 3]` under a paused clock, hands
  1-5 folded with `playToResult`, and hand 5 (a Major lone preflop fold) held with "Deal next hand" visible,
  When `advanceToHand(page, 6, slice)` is called with no options, Then it rejects with an error matching
  `/held for Deal next hand before hand 6/`, the header still shows `Hand #5`, and "Deal next hand" is still
  visible (it was not clicked).
- Verification: acceptance `e2e/advance-to-hand.spec.ts::advanceToHand fails on a hand held for Deal next hand unless the caller opts in`

### SPEC-02: With the opt-in the helper clicks through the hold
- Verifies: AC#1, AC#2
- Behaviour: Given the same held hand 5 (same test, after SPEC-01's assertions), When
  `advanceToHand(page, 6, slice, { dealNext: true })` is called, Then it resolves and the header shows `Hand #6`.
- Verification: acceptance `e2e/advance-to-hand.spec.ts::advanceToHand fails on a hand held for Deal next hand unless the caller opts in`

### SPEC-03: The save-failed hand-9 journey passes by opting in
- Verifies: AC#2
- Behaviour: Given `e2e/save-failed.spec.ts` with `failHand(page, 9, 'hands', 1, { dealNext: true })` and every
  other `failHand` / `advanceToHand` call unchanged, When run in Chromium and WebKit, Then "a quota error saving
  hand 9 stops dealing…" passes with its assertions unchanged (`Hand #9`, records `[1..8]`, `handsPlayed` 8).
- Verification: acceptance `e2e/save-failed.spec.ts::a quota error saving hand 9 stops dealing and shows the message with Retry and Leave table`

### SPEC-04: The two kill specs pass by opting in
- Verifies: AC#2, AC#3
- Behaviour: Given `{ dealNext: true }` added at `session-kill.spec.ts:58,61` and `hand-records-kill.spec.ts:49`,
  When run with `TLH_SLOW_TESTS=1` in Chromium, Then both pass ("a browser killed mid hand 11 keeps the session
  as at the end of hand 10" and "hand 12's record survives a killed browser process").
- Verification: command `npm run e2e:slow -- --project=chromium -g killed`

### SPEC-05: Full e2e passes with the strict default
- Verifies: AC#3
- Behaviour: Given the strict default for every caller except the three opt-ins, When the full e2e suite runs,
  Then it reports 0 failed (including the Retry "deals on" journeys at `save-failed.spec.ts:110,125`).
- Verification: command `npm run e2e`

### SPEC-06: No assertion is removed
- Verifies: AC#3
- Behaviour: Given the diff from the base commit, When the removed lines of the three edited locked specs are
  inspected, Then none contains `expect`, `toBe`, `toEqual`, `toHave`, `toContain` or `test(` (the grep finds
  nothing); only `advanceToHand(` / `failHand(` call lines and the `failHand` signature change.
- Verification: command `! git diff 05f4d45c -- e2e/save-failed.spec.ts e2e/session-kill.spec.ts e2e/hand-records-kill.spec.ts | grep -E '^-[^-].*(expect|toBe|toEqual|toHave|toContain|test\()'`

### SPEC-07: Lint and typecheck stay clean
- Verifies: AC#3
- Behaviour: Given the changes, When lint and typecheck run, Then both exit 0.
- Verification: command `npm run lint && npm run typecheck`

## 7. Edge cases
- Hold appears mid-loop before the target hand (hand-9 journey, kill loops): covered by SPEC-02/03/04.
- Hold on a hand a strict caller expects to deal on: covered by SPEC-01 (fails fast).
- Target hand already showing on entry: unchanged early return before any hold check (existing behaviour).
- "Deal next hand" replaced by "Continue" (bust) or "See results" (Sit & Go over): the exact-name locator does
  not match them, so behaviour is unchanged from today — N/A for this task.
- Numeric 4th argument from existing callers: handled by A-1 (number means `maxSlices`).

## 8. Security considerations
N/A — test-harness-only change; no app code, no untrusted input, no dependencies, no randomness.

## 9. Non-functional
- CI cost: one new Chromium-only test of about 5 folded hands under a paused clock (target < 30 s wall time);
  webkit skipped. No change to `e2e:slow` membership.

## 10. Test plan
- Test command: `npm test` then `npm run e2e` (one after the other, foreground)
- Lint command: `npm run lint`
- Typecheck command: `npm run typecheck`
- Format command: `npm run format`
- Run command: `npm run e2e:slow -- --project=chromium -g killed` (the two kill specs under `TLH_SLOW_TESTS=1`)
- New tests: `e2e/advance-to-hand.spec.ts` → SPEC-01, SPEC-02. Judge scenario: run
  `npx playwright test e2e/advance-to-hand.spec.ts e2e/save-failed.spec.ts`, then the slow command above, then
  temporarily remove `{ dealNext: true }` from the hand-9 call and confirm that journey fails with the
  "held for Deal next hand" message (then restore).

## 11. Open questions
- Q-1 (see D-1): approve the three planned unlocks of locked specs, option-argument-only.

## 12. Clarifications log
See `doit/TASK-15.6/qa.md`.
