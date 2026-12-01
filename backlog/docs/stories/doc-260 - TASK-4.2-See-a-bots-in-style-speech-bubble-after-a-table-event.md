---
id: doc-260
title: 'TASK-4.2: See a bot''s in-style speech bubble after a table event'
type: other
created_date: '2026-12-01T08:02:00Z'
updated_date: '2026-12-01T08:02:00Z'
---
# TASK-4.2: See a bot's in-style speech bubble after a table event

Status: Done · Completed: 2026-12-01 · Epic: TASK-4 — Follow the action at a glance · Milestone: m-2 · Requirements: REQ-071 (REQ-071.1, .2, .3, .7) · Branch: doit/TASK-4.2

## What was asked
A bot occasionally shows a short, original, in-style speech bubble after a table event: it won a pot of 10 big bets or more, it lost at showdown, it was raised, or it just sat down (a new bot speaks for itself). Each of the four styles has its own authored lines (at least 10). A bubble stays 3 s at Realistic and 1.5 s at Rapid, and never covers the action bar or the user's cards at 2-10 seats. Eight acceptance criteria plus a definition-of-done item that every line is reviewed. Spec: doit/TASK-4.2/spec.md.

## Assumptions made without asking — please review
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| Q-1 | The 48 bubble lines (12 per style, 3 per event) were auto-accepted under autopilot. Original, at most 48 characters, no `$`, no digits, no card or hand names, nothing about holdings or intent. Full list below. | yes | DoD#1 needs every line reviewed; autopilot took the recommended option. | Edit the four JSON files in `src/table/banter/` and the `'banter-line'` entry in `tests/ui/table-copy.ts` (copy-only change). |
| A-1 | "Raised" means another seat raised after this bot's own bet or raise on the same street. Blinds don't count; only bots get the event. | yes | Plain poker meaning; keeps AC#2's hand trigger-free. | Count raises over the big blind, or every live seat facing a raise. |
| A-2 | "Won big" = the bot's total award (excluding the returned uncalled bet) is at least 10 big bets of the current level. A split counts only the bot's share. | yes | Matches AC#2/#3 ($72 no, $80 yes). | Use pot size or the whole pot. |
| A-3 | "Lost at showdown" = hand ended at showdown, bot dealt in, not folded, total award 0. A mucked hand counts; any side-pot win means not lost. | yes | All public facts. | Count a lost main pot even with a side-pot win. |
| A-4 | Each trigger event draws one word from the bot's banter generator; it speaks if the word is under 2^30 (1 in 4), then a second word picks the line. At most one bubble per bot per hand. | yes | A probe gave about one bubble per 3-4 hands at the table before the TASK-4.8 cap. | 1 in 2, 1 in 8, or a per-event chance. |
| A-5 | Banter uses its own generator `Xoshiro128(fnv1a32(code/banter/seat))`, separate from the bot decision stream. | yes | Randomness only from replay code and seat; banter never changes bot play. | CSPRNG (not reproducible). |
| A-6 | Sit-down is detected in the UI: when a new hand renders, bot seats whose `botId` changed are newly seated. First hand or resumed session has no sit-down event. | yes | Keeps the stored session record unchanged. | A `seatedThisHand` field on `TableState` (changes stored data). |
| A-7 | A bubble appears with its event and lasts 3,000 ms (Realistic) or 1,500 ms (Rapid), even past the next deal. It is removed early only when a newer bubble for the seat replaces it or the seat's bot is replaced. | yes | AC#6 fixes durations. | Clear all bubbles at each deal. |
| A-8 | Placement: a `div.banter-layer` inside `.table-ring`; bubble above the seat when `slot.top >= 25`, else below; centred. At 9-10 seats a bubble may briefly overlap a neighbouring seat (never the action bar or user's cards). | yes | Leaves seat markup and seat-reading tests alone. | Different offsets or per-seat-count layout. |
| A-9 | Look: max 160 px wide, light grey `#f2f3f5` with `#14171c` 13 px text, small tail, no pointer events, z-index 4. No role or live region, so screen readers don't announce it. | yes | AA contrast; never blocks clicks; avoids talking over every hand at Rapid. | `role="status"` (breaks existing status locators). |
| A-10 | Line file format `{format, version, style, lines:{sat-down, raised, won, lost}}`; validation: at least 10 lines, every event non-empty, 1-48 chars, no `$`, no digit, no duplicates. | yes | Grouping by event stops "Lucky me!" after a loss. | A flat list per style. |
| A-11 | The 1,000-hand check is headless and runs in `npm test` (60 s timeout). Seed word 0 moved to 0xba7f (see deviations). | yes | Runs in seconds; standing rule keeps such checks in the normal suite. | Opt-in slow group. |
| A-12 | AC#8's "Gus" is illustrative: the engine names Cal's replacement "Jay"; the test asserts the replacement bot at seat 3. | yes | "Gus" is a starting-line-up name. | Rename by hand in the test. |
| A-13 | `tests/ui/table-copy.ts` gets one additive `'banter-line'` entry listing the 48 lines literally, attached to no default scene. | yes | List maintenance rule: copy is literal, never imported. | A placeholder token. |

## Clarifications and decisions
- Q-1 (bubble lines): auto-accepted the recommended 48 lines (autopilot). See qa.md. No other questions were asked.
- Builder deviations from the spec, all recorded in build-log.md:
  - Seed word 0 is 0xba7f, not 0xba7e: 0xba7e gives no sit-down bubble in the 1,000-hand run (4 sit-down events, none spoke). 0xba7f gives all four kinds (lost 160, won 40, raised 75, sat-down 2 bubbles). This is the fallback A-11 allowed.
  - SPEC-09d: the spec's "10 x 40 = 400 at level 3" didn't match the engine's level-3 big bet, so the test uses the real `sitAndGoStakes(3).bigBet` (exactly 10 big bets wins a bubble, one less doesn't).
  - New-hand detection in `useBanter` uses hand number plus replay code, not the code alone, because the next hand in SPEC-08 and the live run reuse the same code. Sit-down is compared with the first rendered table of the previous hand, so a rebuy wait doesn't hide a replacement.
  - SPEC-08 UI half advances the 1.5 s next-hand delay first, so a prior bubble has expired as in the real app.
  - happy-dom tests stub `matchMedia` to reduced motion (its Web Animations reject on unmount).

## What was built
Banter events come from public hand facts only. A seeded per-seat generator decides whether a bot speaks and which line it says. A hook turns the table's bubbles into timed, visible bubbles, and the table draws them in a separate layer.
- `src/table/banter.ts` (new): event detection, seeded generator and line chooser, line-file validation, `BANTER_LINES`, durations, `newlySeated`, `tableBanter`.
- `src/table/banter/{tag,calling-station,maniac,rock}.json` (new): the lines.
- `src/ui/table/useBanter.ts` (new): timers, sit-down detection, replaced-bot drop.
- `src/ui/table/Table.tsx`: optional `bubbles` prop; `div.banter-layer` rendered only when there are bubbles.
- `src/ui/styles.css`: `.banter-layer`, `.banter-bubble`.
- `e2e/support/table-scenes.tsx`, `e2e/support/table-harness-bundle.ts`: scenes `banter-2` to `banter-10`.
- `tests/ui/table-copy.ts`: `'banter-line'` entry.
- Tests: `tests/table/banter.test.ts`, `tests/table/banter.acceptance.test.ts`, `tests/ui/banter.acceptance.test.tsx`, `e2e/banter.spec.ts`.
No engine, bot, replay or stored-record changes; no new dependencies.

### All 48 bubble lines (Q-1 — please review)
| Style | Event | Lines |
|---|---|---|
| TAG | Sat down | Evening, everyone. / Good luck, all. / Ready when you are. |
| TAG | Was raised | Interesting. / Noted. / Alright then. |
| TAG | Won big | That one went my way. / Patience paid off. / Steady does it. |
| TAG | Lost at showdown | Well played. / Fair result. Next one. / Can't take them all. |
| Calling station | Sat down | Hi all! Love this game. / Room for one more? / Just here for the fun! |
| Calling station | Was raised | Ooh, exciting! / Now it's a party! / Well, isn't this fun. |
| Calling station | Won big | Glad I stuck around! / See? Worth a look! / Lucky me! |
| Calling station | Lost at showdown | Had to see it. / Oh well, it was fun. / Curiosity strikes again. |
| Maniac | Sat down | Let's make some noise! / Who's ready for action? / Let's liven this table up! |
| Maniac | Was raised | Oh, it's on now! / Bring it! / Now we're talking! |
| Maniac | Won big | Boom! Stack them up! / Fortune favours the bold! / Who wants more? |
| Maniac | Lost at showdown | Worth it! / Easy come, easy go! / Shake it off. Again! |
| Rock | Sat down | Evening. / Hello. / Quiet table, I hope. |
| Rock | Was raised | Hmm. / I see. / Careful now. |
| Rock | Won big | Finally. / Worth the wait. / Slow and steady. |
| Rock | Lost at showdown | So it goes. / Back to waiting. / Hm. Next. |

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01 | AC#1 | 1,000 seeded Mixed hands headless; each bubble follows one of four events; all four kinds occur; sit-down only from the new bot | pass | `tests/table/banter.acceptance.test.ts` |
| SPEC-02, 03 | AC#2, #3 | 9 vs 10 big-bet uncontested pots | pass | same file |
| SPEC-04, 05 | AC#4, #5 | line files at least 10 per style, short file names the style; bubble text from own style | pass | same file |
| SPEC-06 | AC#6 | fake timers: 3 s Realistic, 1.5 s Rapid, StrictMode | pass | `tests/ui/banter.acceptance.test.tsx` |
| SPEC-07 | AC#7 | bubbles at every bot seat for 2-10 seats clear of action bar and user cards, Chromium and WebKit | pass | `e2e/banter.spec.ts` |
| SPEC-08 | AC#8 | replacement bot speaks; nobody else for that event | pass | acceptance tests (logic and UI) |
| SPEC-09, 10, 14 | event rules, seeded choice, line content | unit tests | pass | `tests/table/banter.test.ts` |
| SPEC-11, 12 | separate layer; live flow, axe clean, no network | UI test; Playwright | pass | tests above |
| SPEC-13 | gates; engine/bots/replays unchanged | git diff against main, lint, typecheck, `npm test` | pass | gates json |
- `npm test`: 470 files passed (12 skipped), 1,913 tests passed (69 skipped); coverage thresholds held (`banter.ts` about 100% lines). Lint and typecheck pass. Full Playwright: 685 passed, 33 skipped. Branch CI and Visual succeeded on 4e887d54.
- Gates (run 1): all pass except scope budget (lines) = warn: 1,498 changed lines vs 1,300 budget (mostly tests). 15 files, budget 16.
- Judge round 1: PASS 14/14. No failed rounds, no send-backs.

## Review
Round 1: 0 blocking findings (code and security reviewers).

### Non-blocking review notes (deliberately not fixed)
- NIT `src/table/banter.ts:112`: the missing-style re-check in `loadLines` only fires if two files declare the same style, and no test reaches it. Kept as a cheap authoring guard.
- NIT `src/table/banter.ts:133`: the raised rule tracks the latest bet/raise across streets instead of filtering by street as the spec says. Equivalent in limit hold'em because a new street starts with no bet.

## How to try it
- `npx vitest run tests/table/banter.test.ts tests/table/banter.acceptance.test.ts tests/ui/banter.acceptance.test.tsx`
- `npx playwright test e2e/banter.spec.ts`
- `npm test`, `npm run lint`, `npm run typecheck`
- Play a table in the app; bubbles appear about once every 3-4 hands at the table.

## Run metrics
Questions asked 0 (Q-1 auto-accepted) · assumptions logged 13 (+Q-1) · review rounds 1 · judge rounds 1 · gate runs 1 · escalations 0 · changed lines 1,498 (15 files).

## Known limitations and follow-ups
- Out of scope, owned elsewhere: the once-per-10-hands-per-bot cap and no-leak content rules are TASK-4.8; the Settings "Bot banter" off switch is TASK-12.8. Until then banter is always on and capped only by the 1-in-4 chance and one bubble per bot per hand.
- At 9-10 seats a bubble may briefly overlap a neighbouring seat (accepted, A-8).
- No follow-up tasks proposed: the two NITs are below the Step 6a bar.

## Lessons for the factory (proposals — not applied)
- The spec's SPEC-09d figure (10 x 40 = 400 at level 3) didn't match the engine; the spec step should read the real stakes table instead of computing by hand.
- The pinned seed in A-11 needed a probe to find a value giving all four event kinds; the spec could name that probe as a builder step up front.
