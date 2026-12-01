---
id: doc-262
title: 'TASK-4.8: Keep bot banter rare and free of hidden information'
type: other
created_date: '2026-12-01T09:44:00Z'
updated_date: '2026-12-01T09:44:00Z'
---
# TASK-4.8: Keep bot banter rare and free of hidden information

Status: Done · Completed: 2026-12-01 · Epic: TASK-4 — Follow the action at a glance · Milestone: m-2 · Requirements: REQ-071 (.4, .6) · Branch: doit/TASK-4.8

## What was asked
Bot banter bubbles (TASK-4.2) must be rare: after a bot speaks in hand N it stays quiet until hand N+10. Lines must never name cards or hands or say what a bot holds or will do, and a test must show that who speaks and what they say never depend on hidden cards. Spec: doit/TASK-4.8/spec.md.

## Assumptions made without asking — please review
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| Q-1 | (Auto-accepted question) After a pause and resume, every bot stays quiet for the first 10 hands. The banter log isn't stored, so this is a strict cap with nothing saved. | yes | Recommended option, taken under autopilot. Strictly honours "no more than one per 10 hands". | Store the log in the session record |
| A-1 | "Per bot" means per session bot id. A replacement bot gets a new id and can still say its sit-down line. | yes | REQ-071.7. A per-seat cap would mute most sit-down bubbles. | Cap per seat |
| A-2 | A bot that spoke in hand N is quiet while handNumber − N < 10, so its next bubble is in hand N+10 at the earliest. | yes | Any 10 consecutive hands hold at most one bubble. | Count only hands the bot was dealt into |
| A-3 | The speaking chance stays 1 in 4 per event, so bots speak a little less than before. | yes | Keeps TASK-4.2 tests and seeds valid. | Raise the chance |
| A-4 | The content check bans whole words, so a harmless future line ("All set!", "Ah, well.", "Nice bet.") also fails and must be reworded. All 48 current lines pass. | yes | A false negative would leak information (REQ-071.6). | Narrower list with an allow-list |
| A-5 | The check runs in `parseBanterLines`, so a bad line file fails at module load (tests and build). | yes | Same place as the existing line rules. | Separate lint script |
| A-6 | The hook keeps `log` (all bubbles shown) and `handLog` (a copy taken when a hand is first rendered). Within a hand only `handLog` is used. | yes | Keeps the stateless per-render recompute and TASK-4.2's prefix rule. | Update the log at hand end only |
| A-7 | "Back to waiting." (Rock) and "Had to see it." (Calling station) stay; they describe mood or the past. | yes | Approved copy is out of scope. | Reword them |

## Clarifications and decisions
- Q-1: see the table above (auto-accepted, recommended option, qa.md).
- D-1 (spec): the cap only removes bubbles. It never changes another bot's line, the shuffle, bot decisions, records or replays.

## What was built
- `src/table/banter.ts` → `BANTER_QUIET_HANDS` (10), `BanterLog`, `quietSeats`, `logBanter`, `resumedLog`, and `banterLineProblem`, which has card, hand and strategy word rules. The content check runs inside `parseBanterLines`. `tableBanter` takes an optional `log` and leaves quiet bots out.
- `src/ui/table/useBanter.ts` → keeps `log` and `handLog` across hands, logs shown bubbles, and seeds the first hand with `resumedLog` when `resumed` is set.
- `src/ui/table/Table.tsx` → passes `banterWords` and `options.resume !== undefined` to the hook.
- No new dependencies. Line files, engine, bots, storage and session modules are unchanged.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01 | AC#1 | 1,000 seeded 6-max hands: at least 10 hands between a bot's bubbles; the cap only removes | PASS | acceptance test; judge ran three extra seeded runs |
| SPEC-02 | AC#2 | Spoke in 40, quiet 41–49, speaks at 50 | PASS | acceptance test plus judge boundary checks |
| SPEC-03 | AC#1, AC#2 | Hook across hands and resume (StrictMode) | PASS | happy-dom acceptance test |
| SPEC-04 | AC#3 | 15 bad lines rejected naming the line; 48 real lines pass | PASS | acceptance test |
| SPEC-05 | AC#4 | Rotated hole cards and reversed deck give identical banter; throwing getters | PASS | acceptance test |
| SPEC-06/07 | AC#1–3 | Cap helpers and whole-word rules | PASS | unit tests |
| SPEC-08 | DoD | lint, typecheck, `npm test`, Playwright banter spec, protected paths unchanged | PASS | judge round 1 |

- `npm test`: 1926 passed, 69 skipped, coverage held (src/table 99.69% lines). Playwright `e2e/banter.spec.ts` 4 passed in Chromium and WebKit. Branch CI and Visual green.
- Live run in the built app: 6-max, 40 hands, then Resume at hand 41. Bots spoke at least 10 hands apart (Eli at hands 11 and 21 is the allowed boundary). A replacement bot spoke at hand 19. No bubble in hands 41–51 after resume.
- Judge round 1: PASS 8/8, no failures.

## Review
No blocking findings (code and security, round 1). Security confirmed the new code reads only seats, bot ids and hand numbers, never hole cards or the deck.

### Non-blocking review notes (deliberately not fixed)
- NIT, `src/table/banter.ts:270`: `quietSeats` sorts an already-ordered list. Kept because the spec says ascending.

## How to try it
`npm test -- banter-cap`, or `npm test` for everything. In the app: start a 6-max game, play 40+ hands, then use Home > Resume session. Bubbles should stay away for 10 hands.

## Run metrics
Questions 1 (auto-accepted) · assumptions 7 · review rounds 1 · judge rounds 1 · gate runs 1 · escalations 0 · changed lines +669/−7 across 6 files (3 src, 3 new tests).

## Known limitations and follow-ups
- A resumed session mutes all bots for 10 hands, even ones that hadn't spoken recently (Q-1).
- A strict content check may reject future harmless lines (A-4); reword them when that happens.
- No follow-up tasks proposed.

## Lessons for the factory (proposals — not applied)
None. The run had no send-backs or escalations.
