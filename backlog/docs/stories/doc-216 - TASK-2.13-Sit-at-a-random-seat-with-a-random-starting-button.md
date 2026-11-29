---
id: doc-216
title: 'TASK-2.13: Sit at a random seat with a random starting button'
type: other
created_date: '2026-11-29T08:51:00Z'
updated_date: '2026-11-29T08:51:00Z'
---
# TASK-2.13: Sit at a random seat with a random starting button

Status: Done · Completed: 2026-11-29 · Epic: TASK-2 — Launch and set up a session · Milestone: m-2 · Requirements: REQ-010 (010.1, 010.2, 010.3) · Branch: doit/TASK-2.13

## What was asked
Each new session should seat the user at a random seat and start the dealer button at a random seat, both uniformly distributed over all seats. The two draws are independent. The Game Config "You" row should say the seat is chosen at random (AC#4). Spec: doit/TASK-2.13/spec.md.

## Assumptions made without asking — please review
Autopilot took the recommended option for every question (no user answers).

| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| Q-1 / D-5 | **Please review.** Game Config bot rows keep their `Seat N` labels. Once the user seat is random, those labels no longer match the seat numbers stored in the session. The table never shows seat numbers, so nothing visible at the table is wrong. | yes | Smallest change; the labels are the line-up's composition seats. | Relabel rows by clockwise order from the user, or drop the seat label (edit `GameConfigScreen.tsx` and the tests that read the labels). |
| Q-2 / D-1, D-2 | Seat and button are drawn from `crypto.getRandomValues(new Uint32Array(2))` once per Start game, with rejection sampling (`w < floor(2^32/n)*n`, then `w % n`). The two draws are independent. Words `0, 0` give today's seating (user seat 5, button after the user). Words are never stored. | yes | Exactly uniform. A 2-word request shape is unused, so no existing pin shifts. | Change `seatingWords()` in `src/ui/App.tsx` / `drawSeating` in `src/table/session.ts`. |
| Q-3 / D-6 | Eight locked tests from other stories were amended (see list below). No assertion dropped. | yes | Needed because the You-row text changed, and seat numbers are now random unless pinned. | Revert the amendments. |
| A-1 | The 1,000-start tabulation (n = 2, 6, 10) uses `Xoshiro128(1)`, chosen because it met the ±3 pp fit. Exact uniformity is proven seed-free by an exhaustive mapping check. | yes | About 1 seed in 4 misses at n = 2 with 1,000 draws. | Pick another seed. |
| A-2 | The draw runs in `App.startTable`, not in `GameConfigScreen`. `onStart` still passes the unrotated config; `lastConfigOf` stores the unrotated config. | yes | One call site covers both Start paths. | Move the draw into the Start handler. |
| A-3 | "Seats 3 and 4 post the blinds" is checked on the first stored hand record, not on-screen amounts. | yes | Rapid bots may already have acted. | n/a |

Q-3 amendments: You-row text in `tests/ui/home.acceptance.test.tsx` (TASK-2.1), `tests/ui/game-config-lineup.acceptance.test.tsx` (TASK-2.5), `tests/ui/game-config-players.acceptance.test.tsx` and `e2e/players-choice.spec.ts` (TASK-2.2 / 1.57). One `addInitScript(stubSeatingWords, [0, 0])` line plus import in `e2e/lineup-choice.spec.ts` (TASK-2.5), `e2e/seat-style.spec.ts` (TASK-2.8), `e2e/randomise-lineup.spec.ts` (TASK-2.9) and `e2e/review.spec.ts` (TASK-9.1).

## Clarifications and decisions
- D-3: Seating is applied by rotating the composed line-up. Every seat moves by `(userSeat - config.userSeat) mod n`, and names, kinds and styles travel with it. Bots keep their clockwise order from the user.
- D-4: You row reads "You · Seat chosen at random each session" (storyboard text).
- Resume, rebuy and next hand never redraw. Only a new session does.

## What was built
- `src/table/session.ts`: `uniformIndex(n)` (rejection sampling), `drawSeating` (user seat and button; `userSeat = ((base-1+a) mod n)+1`, `button = ((userSeat+b) mod n)+1`), `configWithSeating` (rotation).
- `src/ui/App.tsx`: `seatingWords()` 2-word CSPRNG source; `startTable` draws and opens the Table with the rotated config.
- `src/ui/config/GameConfigScreen.tsx`: new You row text.
- `e2e/support/table-harness-bundle.ts`: `stubReplayWords` also answers 2-word requests with `0, 0`; new `stubSeatingWords(words)`. Test-only; nothing under `src` imports it.
- No engine, bot, advice or playtest changes. No new dependencies.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01..03 | Uniform seat and button over 1,000 starts at 2, 6, 10 seats; independence | `tests/table/random-seat.acceptance.test.ts` | Pass | Judge round 1 |
| SPEC-04/05 | Browser draw, once per Start; pinned words give the expected seats and blinds | `e2e/random-seat.spec.ts` (Chromium + WebKit) | Pass | Judge round 1 |
| SPEC-06 | Game Config You row text | `tests/ui/game-config-random-seat.acceptance.test.tsx`, e2e | Pass | Judge round 1 |
| SPEC-07 | Exact uniformity, zero-word pin, worked examples | `tests/table/random-seat.test.ts` | Pass | Judge round 1 |
| SPEC-08..11 | Locked-test amendments, no redraw on resume, no engine change | Existing suites | Pass | Judge round 1 |

- `npm test`: 386 files passed, 11 skipped; 1656 tests passed, 62 skipped; coverage 92.42% statements. Format, lint and typecheck clean.
- `npm run e2e` (full): 475 passed, 21 skipped, 0 failed.
- CI green on 1780e6bc: CI run 46243720338 and Visual run 46243720318.
- Judge round 1: PASS, 11/11 items. The judge also checked 200 other seeds (the miss rate matches A-1's prediction) and a 200k-draw chi-square. DoD#3 (golden-spot suite, `tests/golden`) exists and passes, so it is met, not N/A.

## Review
Round 1: code review and security review found no blocking issues. Security confirmed no `Math.random`, no test hooks in production, and that the seating cannot be predicted from the replay code.

### Non-blocking review notes (deliberately not fixed)
- NIT `src/table/session.ts:295`: the `config.seats.length !== n` check in `configWithSeating` has no test (upstream `assertSessionConfig` already enforces it).
- NIT `src/ui/App.tsx:80`: `seatingWords` uses `globalThis.crypto`, while `newTableKey` uses bare `crypto`.
- LOW (judge J-1-01): the golden-spot suite exists; recorded above as DoD#3 met.

## How to try it
- `npm test -- tests/table/random-seat` and `npm run e2e -- e2e/random-seat.spec.ts`.
- `npm run dev`, click Start game several times (End session between): the seat and button vary.

## Run metrics
Questions 3 (auto-accepted) · assumptions logged 3 (A-1..A-3) · review rounds 1 · judge rounds 1 · gate runs 2 · escalations 0 · sendbacks 0 · changed lines 529 in 16 files (gate fix-2).

## Known limitations and follow-ups
- Game Config bot-row `Seat N` labels do not match the stored seat numbers (Q-1). Invisible at the table. I looked for a planned story touching Game Config seat rows and found none. It is a cosmetic label with no wrong behaviour, so it stays below the value bar. Not tracked; the user can reverse it via Q-1.
- The two NITs above are style and test-hygiene only. Not tracked.
- No `[trainer]` or `[infra]` follow-ups.

## Lessons for the factory (proposals — not applied)
- The spec predicted a roughly 1-in-4 seed miss for the ±3 pp tabulation (A-1). Fixed-seed distribution tests at n = 2 with 1,000 draws are fragile by design. Prefer the exact mapping proof as the main check, and treat the tabulation as a sanity check, which this run did.
- Changing shared UI text or randomness forces amendments to locked tests in other stories (8 files here). The spec listed them up front (Q-3), which worked. Keep doing that.
