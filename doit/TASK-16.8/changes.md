# Changes — TASK-16.8

- `src/bots/bluff.ts` — `MANIAC_MAX_BLUFF_OPPONENTS = 3`, `maxBluffOpponents(style)` used by all three rules (D-1); `needsFoldChance(style, rule)`, false for the Maniac's river bluff and c-bet, gates the fold-chance test (D-5, REQ-110.4 v1.4).
- `src/bots/maniac.ts` — `decideManiacTraced`: advice + deviation value as before, then `bluffTrace` postflop with `random` (D-2, A-3); `decideManiac` returns its action.
- `src/bots/decide.ts` — the Maniac seat goes through `decideManiacTraced`, so bet records carry its bluff reasons.
- `src/bots/styles/maniac.json` — postflop check→bet deviation removed (REQ-111.4); `bluffs` river 0.8 / c-bet 1 / semi 1 and `bluffFactors` scare 1.3 / last 1.2 with justifications; description sentence rewritten (A-2).
- `src/playtest/style-check.ts` — `STYLE_BANDS.Maniac` gets `riverBluffShare [25, 50]`, `headsUpCbetRate [80, 95]`.
- `src/playtest/cli.ts` — `judged` map also judges the Maniac on Mixed 6-max cash `--check-styles` runs (D-3); help line (§5).
- `tests/bots/maniac-bluff.acceptance.test.ts` — new: SPEC-01..SPEC-04.
- `tests/playtest/maniac-bluff-profile.acceptance.test.ts` — new: SPEC-05..SPEC-08, SPEC-10.
- `package.json` — `test:slow` lists the new profile test (SPEC-10).
- `docs/stats/style-stats.md` — bluff bands paragraph adds the Maniac (SPEC-14).
- `tests/playtest/cli.test.ts` — help-line re-pins and first Mixed replacement at hand 41 (unit).
- `tests/bots/style.test.ts` — `findDeviation` check→bet undefined; Maniac has 3 bluff rules (unit).
- `tests/bots/maniac.test.ts` — draw-count and checked-to tests restated for the bluff layer (unit, §5).
- Locked re-pins (§5, each commented `// TASK-16.8:`, same check counts): `tests/bots/maniac.acceptance.test.ts`, `tests/bots/river-bluff.acceptance.test.ts`, `tests/bots/continuation-bet.acceptance.test.ts`, `tests/bots/semi-bluff.acceptance.test.ts`, `tests/bots/bluff-factors.acceptance.test.ts`, `tests/bots/calling-station-postflop.acceptance.test.ts`, `tests/playtest/tag-bluff-profile.acceptance.test.ts`, `tests/playtest/check-styles-not-judged.acceptance.test.ts`.
- Recorded deviation from SPEC-14 (qa.md Q-3, fix brief): seeded e2e replays where Cal (Maniac) plays, re-pinned to
  the new exact results, each commented `// TASK-16.8:`, same assertion counts and exactness:
  `e2e/next-hand.spec.ts` (winner line), `e2e/review-numbers.spec.ts` (clicked sequence and graded user actions),
  `e2e/review.spec.ts` (winner line, plus the same hand's pinned review entries, grade badge colours and next-hand
  stacks).
- `doit/TASK-16.8/changes.md`, `doit/TASK-16.8/build-log.md` — doit work records.

Not changed by this build — they came in with the merge of `main` (commit 9b2d747d: TASK-16.7 and the dream's
baseline v1.4) after the gate's recorded `base_commit` bf395feb, so the gate's diff shows them:
- `src/playtest/bluff-check.ts`, `src/bots/styles/tag.json`, `tests/playtest/bluff-check.test.ts`,
  `tests/playtest/check-styles-three-seats.acceptance.test.ts` (TASK-16.7).
- `dreams/bot-bluffing/requirements.md`, `dreams/bot-bluffing/journal.md`, `dreams/bot-bluffing/qa-log.md`,
  `backlog/docs/dreams/bot-bluffing/doc-304 - TLH-Trainer-—-Bot-Bluffing-—-Requirements-v1.4.md` (renamed from
  `…-Requirements-v1.3.md`) (requirements baseline v1.4, Q-25). Git's name for that rename:
  `"backlog/docs/dreams/bot-bluffing/doc-304 - TLH-Trainer-\342\200\224-Bot-Bluffing-\342\200\224-Requirements-v1.3.md" => "backlog/docs/dreams/bot-bluffing/doc-304 - TLH-Trainer-\342\200\224-Bot-Bluffing-\342\200\224-Requirements-v1.4.md"`

No new dependencies.
