# Changes — TASK-16.9

- `src/bots/bluff.ts` — `semiBluffMayRaise(style)` (false for the Rock); `semiBluffTrace` takes the raise branch only when it is true (D-1).
- `src/bots/rock.ts` — `decideRockTraced(view, options)`: preflop as before; postflop value = `postflopValueMove ?? rec.move`, then `bluffTrace` when `random` is given and the advice is equity-based (D-2, A-1). `RockOptions.random`; `decideRock` returns `.action`.
- `src/bots/decide.ts` — the Rock seat goes through `decideRockTraced(view, { random })`; "draws nothing" comment removed.
- `src/bots/styles/rock.json` — `bluffs` (river-bluff 0, continuation-bet 0, semi-bluff 0.5) and `bluffFactors` (scare-card 1.2, acting-last 1.5) with justifications; description sentence appended (A-2); `postflopValue.thresholdPct` 80 → 85 with its justification naming "more than five times in six" (Q-1, D-3).
- `src/playtest/bluff-check.ts` — `BluffTally.semiBluffRaises`; `ForbiddenBluff`, `FORBIDDEN_BLUFFS`, `bluffLimitLines`, `judgeForbiddenBluffs` (D-4).
- `src/playtest/style-check.ts` — `formatStyleReport` `extraLines` parameter, printed in check mode right after the `Style:` lines.
- `src/playtest/cli.ts` — forbidden-bluff Outside band lines and `Bluff limits:` lines wired into every `--check-styles` run; help-line clause (§5).
- `tests/bots/rock-bluff.acceptance.test.ts` — new: SPEC-01..SPEC-06.
- `tests/playtest/rock-bluff-profile.acceptance.test.ts` — new: SPEC-07..SPEC-10.
- `tests/playtest/bluff-check.test.ts` — unit: semi-bluff raise tally, limit lines, `extraLines` placement (SPEC-11).
- `tests/playtest/cli.test.ts` — help-line strings (SPEC-12).
- `tests/bots/style.test.ts` — Rock now has 3 bluff rules (unit, §5).
- `package.json` — `test:slow` lists `tests/playtest/rock-bluff-profile.acceptance.test.ts` (SPEC-10).
- `docs/stats/style-stats.md` — bluff paragraph: the Rock's `Bluff limits:` line and failing counts (SPEC-15).
- Locked re-pins (§5, each commented `// TASK-16.9:`, same check counts, exact values): `tests/bots/river-bluff.acceptance.test.ts`, `tests/bots/continuation-bet.acceptance.test.ts`, `tests/bots/semi-bluff.acceptance.test.ts`, `tests/bots/bluff-factors.acceptance.test.ts`, `tests/bots/rock-postflop.acceptance.test.ts`, `tests/bots/calling-station-postflop.acceptance.test.ts`, `tests/table/banter.acceptance.test.ts`, `tests/table/banter-cap.acceptance.test.ts`.
- `doit/TASK-16.9/changes.md`, `doit/TASK-16.9/build-log.md` — work records.
- No new dependencies.
