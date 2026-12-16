---
id: doc-321
title: 'TASK-16.9: The Rock semi-bluffs only by betting'
type: other
created_date: '2026-12-16T00:04:00Z'
updated_date: '2026-12-16T00:04:00Z'
---
# TASK-16.9: The Rock semi-bluffs only by betting

Status: Done · Completed: 2026-12-15 · Epic: TASK-16 — Play against bots that bluff · Milestone: m-6 · Requirements: REQ-110 (.1, .3, .5, .6, .7, .8), REQ-111 (.2, .6, .8) · Branch: doit/TASK-16.9

## What was asked
Give the Rock one bluff rule: the semi-bluff, and only as a bet. It may bet a flush draw or an open-ended straight draw on the flop or turn when nobody has bet yet, with at most 2 live opponents. It never semi-bluff raises. It never makes continuation-bet or river bluffs. `rock.json` must author the semi-bluff probability, its two factors and zero probabilities for the other two rules, each justified. The roll must be deterministic from the seat's seeded generator. `--check-styles` must show 0 for the Rock's forbidden bluffs and exit 1 if any appear. Spec: doit/TASK-16.9/spec.md.

## Assumptions made without asking — please review
| ID | Assumption | Reversible? | Why | To reverse |
|---|---|---|---|---|
| A-1 | The Rock's bluff layer runs on its value move after `postflopValueMove`. A check that the value bar made out of an advised bet counts as the value decision, so a Draw there can become a semi-bluff bet. Preflop never bluffs. | yes | REQ-110.5: a bluff replaces a value decision of check, call or fold. Mirrors TASK-16.8 A-3. | Bluff on the raw advice in `decideRockTraced` |
| A-2 | The Rock description gets one more sentence ("Now and then it bets a flush or straight draw on the flop or turn when no one has bet, but it never raises without a very strong hand and never bluffs with nothing."). The locked substring "after the flop it bets or raises only with very strong hands" stays. The description is not shown in the app. | yes | Keeps the style text honest | Remove the sentence from `rock.json` |
| A-3 | Forbidden-bluff judging applies to every `--check-styles` run with a Rock seat (any line-up, size, game), not just Mixed 6-max cash. | yes | REQ-111.2 is absolute, not a 100,000-hand band. | Limit the check in `cli.ts` |
| A-4 | `rock.json` keeps entries for river-bluff and continuation-bet with probability 0. Their traces still run and draw once from the per-decision generator (always "no"), so no other seat's stream changes. | yes | AC#5 asks for the zeros to be authored. | Omit the entries and skip the draw |
| A-5 | The 100,000-hand AC#7 test runs in-process through `main` (seed 42), is `it.runIf(TLH_SLOW_TESTS === '1')` with a 600 s timeout, and is listed in `test:slow`. | yes | DoD#4 and the standing slow-test rule | Run the CLI only |

## Clarifications and decisions
No questions went to the user. Q-1..Q-3 were answered by autopilot taking the recommended option. They are **auto-accepted by autopilot, not user decisions**, so please review them.
- Q-1 → D-3 (auto-accepted, recommended; NOT a user decision): `rock.json` values are semi-bluff 0.5, scare-card 1.2, acting-last 1.5, river-bluff 0, continuation-bet 0, and `postflopValue.thresholdPct` rises from 80 to 85. At spec time a Rock that semi-bluffs at a useful rate pushed its aggression over the 55% ceiling on seed 1234, so the value bar moved to make room. The 80% bar was a tuning value (TASK-6.16), not a requirement. The REQ-027.4 band is unchanged.
- Q-2 → D-4 (auto-accepted, recommended; NOT a user decision): a `Bluff limits: Rock, continuation-bet bluffs 0, river bluffs 0, semi-bluff raises 0 (each must be 0)` line prints right after the `Style:` lines on check runs. Any count above 0 prints `Outside band: Rock <label> <n> (must be 0)` and exits 1. The `Bluffs:` line format is unchanged (a locked regex pins it).
- Q-3 → D-5 (auto-accepted, recommended; NOT a user decision): eight locked test files were re-pinned where they had asserted the Rock has no bluff rules or the old 80 bar. The files were unlocked under their owner tasks (TASK-16.1, 16.3, 16.4, 16.5, 6.16, 6.17, 4.2, 4.8). Each edit is commented `// TASK-16.9:`, keeps its check count and uses exact values, with nothing loosened.
- D-1: "bet only" is a code rule, `semiBluffMayRaise(style)` (false for the Rock). When false, `semiBluffTrace` skips the raise branch and does not draw.
- D-2: `decideRockTraced(view, options)` returns the value move unless a generator is given and the advice is equity-based. Otherwise it calls `bluffTrace`. `decideRock` returns its `.action`.

## What was built
Flow: `decideStyleTraced` sends the Rock seat to `decideRockTraced(view, { random })`. Preflop is as before. Postflop it takes `postflopValueMove ?? rec.move`, then asks `bluffTrace`, which can turn a value check on a Draw into a bet when nobody has bet and there are at most 2 opponents. The generator is the per-decision seeded one, so the decision is a pure function of view and seed.
- `src/bots/bluff.ts`: `semiBluffMayRaise`; the raise branch of `semiBluffTrace` is guarded.
- `src/bots/rock.ts`: `decideRockTraced`, `RockOptions.random`.
- `src/bots/decide.ts`: the Rock goes through the traced path.
- `src/bots/styles/rock.json`: `bluffs`, `bluffFactors`, description sentence, threshold 85.
- `src/playtest/bluff-check.ts`: `BluffTally.semiBluffRaises`, `FORBIDDEN_BLUFFS` (generic map, so the Calling station can be added later), `bluffLimitLines`, `judgeForbiddenBluffs`.
- `src/playtest/style-check.ts`: `formatStyleReport` takes optional `extraLines`.
- `src/playtest/cli.ts`: wires both onto every `--check-styles` run, plus a help-line clause.
- `package.json`: `test:slow` lists the new profile test. `docs/stats/style-stats.md`: bluff paragraph covers the Rock.
- Tests: new `tests/bots/rock-bluff.acceptance.test.ts` and `tests/playtest/rock-bluff-profile.acceptance.test.ts`. Unit additions in `bluff-check.test.ts`, `cli.test.ts` and `style.test.ts`. Eight locked re-pins (see D-5).
- Size: 849 changed lines (budget 750 lines / 22 files). Most of it is tests and re-pins.

## How it was verified
| SPEC item | Covers | Verification | Result | Evidence |
|---|---|---|---|---|
| SPEC-01..06 | AC#1-6 | `tests/bots/rock-bluff.acceptance.test.ts` (flop flush-draw bet; no raise facing a bet; 2 vs 3 opponents; no c-bet or river bluff; authored rock.json; determinism) | pass | judge round 1 |
| SPEC-07..10 | AC#7, DoD#4, DoD#5 | `tests/playtest/rock-bluff-profile.acceptance.test.ts` (100k run under `it.runIf(SLOW)`, relabel seam, no-Rock and Soft runs, slow gate) | pass | judge round 1 |
| SPEC-11, 12, 15 | AC#7 | unit tests (tally, limit lines, `extraLines` placement, help strings) and docs | pass | judge round 1 |
| all | whole story | `npm test` 563 files passed, 12 skipped; 2254 tests passed, 72 skipped. `npm run e2e` 906 passed, 48 skipped, 0 failed. lint, typecheck and format pass. | pass | build-log.md |

100,000-hand Mixed 6-max `--check-styles` (judge J-1-01). All three seeds exited 0 with `Style check: passed`, 0 invariant violations and no `Outside band:` line.

| Seed | Rock semi-bluffs | Rock VPIP / PFR / AGG | TAG AGG |
|---|---|---|---|
| 42 | 381 | 8.4 / 7.0 / 50.7 | 65.2 |
| 7 | 379 | 8.5 / 7.1 / 49.5 | 65.2 |
| 1234 | 419 | 8.5 / 7.1 / 51.9 | 65.6 |

Rock continuation-bet bluffs and river bluffs were 0 on every seed. Every seed printed the `Bluff limits:` line directly after `Style: Rock`.
- All-TAG 6-max, 100k, seed 42: VPIP 21.0, PFR 16.0, AGG 61.7, river bluff share 11.0% (band 8-20), heads-up c-bet 74.3% (band 60-80). It passed, so TAG behaviour is intact.
- `playtest:million -- --strength`: PASS, 3 of 3 shards. TAG lower bound is 10.59 BB/100 vs Calling stations and 5.18 vs Rocks. Vs Maniacs it is −3.44, reported only.
- Gates: 9 runs, 5 PASS and 4 FAIL. The four failures were environmental. build-1 hit a coverage-folder lock because the builder's own `npm test` was still running. fix-5, fix-7 and fix-8 had test timeouts in 100k or million-strength tests while another heavy run used every core. Those files pass alone.
- Judge: round 1 PASS, with no failed, missing or unproven AC or DoD items. Judge note J-1-02: the margins are tight (Rock VPIP 0.4–0.5 above its 8.0 floor; TAG AGG 65.2–65.6 against the 66.0 ceiling). They are unchanged from main.

## Review
Code review round 1: 0 blocking findings. Security review skipped: only bot logic, style JSON and playtest reporting changed, with no storage, network, parsing, rendering, dependency or CI change.

### Non-blocking review notes (deliberately not fixed)
- NIT: `tests/playtest/rock-bluff-profile.acceptance.test.ts` (~line 241) greps its own source for `it.runIf(SLOW)(` to prove the slow gate, so any reformat breaks it. The reviewer suggested keeping only the `package.json` script check.

## How to try it
- `npm run playtest -- --check-styles --seed 42 --hands 100000` with the Mixed 6-max line-up. Look for the `Bluff limits: Rock …` line after `Style: Rock`. Check the exact flags with `--help`.
- `npx vitest run tests/bots/rock-bluff.acceptance.test.ts` for the fast acceptance tests.
- `TLH_SLOW_TESTS=1 npx vitest run tests/playtest/rock-bluff-profile.acceptance.test.ts` for the 100k test (about 300 s idle). Run it alone.

## Run metrics
Questions asked 0 (3 auto-accepted by autopilot) · assumptions logged 5 · review rounds 1 · judge rounds 1 · gate runs 9 (5 pass, 4 environmental fail) · escalations 0 · changed lines 849.

## Known limitations and follow-ups
- Branch CI has not run yet. The merge to main and main's CI come after this doc.
- The full `test:slow` group now runs five 100k-hand tests at about 300 s each when idle. They pass alone, but overlapping runs cause timeouts (the builder saw four timeouts, no assertion failures, with two gate runs overlapping).
- Margins are tight (Rock VPIP 0.4–0.5 above its 8.0 floor, TAG AGG 65.2–65.6 against 66.0), as on main. A later change to Rock or TAG tuning must re-run the three seeds.
- No follow-up tasks are proposed. The items below are below the value bar.

### Not tracked
- Reviewer NIT above (a test greps its own source). It is a style issue and can't hide a bug.
- Tight Rock VPIP and TAG AGG margins: unchanged from main, and the 100k seeds already pin them.
- `docs/advice/postflop-rules.md:220` still mentions the Rock's old 80% bar. The builder left it as historical.
- [infra] Overlapping heavy runs time out (gate `npm test` alongside a long local run). It caused 3 of the 4 failed gates here, but only wasted time because the gate re-ran green, so it is below the bar.

## Lessons for the factory (proposals — not applied)
- The stop hook starts a gate while the builder's 100k and million runs are still going. That caused 4 failed gates and 830-960 s runs. Proposal: let the gate wait for or skip a repo with a running `playtest`/`vitest` process, and tell builders to finish long runs before ending a turn.
- Both new 100k-hand tests plus the older ones make `test:slow` long (about 300 s each). Proposal: say in the spec template that a new slow test must note total `test:slow` runtime, so the slow group is run per file.
