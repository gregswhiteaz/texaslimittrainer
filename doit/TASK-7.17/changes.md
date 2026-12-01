# TASK-7.17 changes

- `src/advice/recommend.ts` — `SHORT_STACK_BIG_BETS`, `shortStackNote(view)`, optional `shortStackNote` on `Recommendation`; `recommend()` adds the key only when the note applies (A-1).
- `src/advice/explanations.ts` — `SHORT_STACK_NOTE`, the authored one-sentence note (Q-1).
- `src/advice/postflop.ts` — on a short all-in call (`callAmount < owed`), `pot` counts only the chips the hero can win; full calls keep the old formula (D-5). `pot` doc comment updated.
- `docs/advice/postflop-rules.md` — **Pot** definition gains the short-call rule and worked example.
- `docs/advice/explanations.md` — "Not in the explanation" names the note, its trigger and quotes its text.
- `tests/advice/short-stack-note.acceptance.test.ts` — new; SPEC-01..SPEC-06.
- `tests/advice/short-all-in.acceptance.test.ts` — new; SPEC-07, SPEC-08.
- `tests/advice/short-stack-note.test.ts` — new; SPEC-09, SPEC-10.

No new dependencies. No existing test file edited.
