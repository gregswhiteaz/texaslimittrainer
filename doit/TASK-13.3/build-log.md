## BUILD (2026-11-30)
- Locked-test edits first (D-3, Q-5): `tests/ui/screen-list.acceptance.test.ts` dialog list adds `SaveFailedDialog`; `e2e/play-money.spec.ts` installs write faults, arms a `hands` fault on hand 13, visits `save-failed-dialog`, clicks Retry, then the bust steps run unchanged; `e2e/grade-failure.spec.ts` and `e2e/hand-records.spec.ts` locate Leave table inside the save-failed dialog. Nothing else changed in them.
- Implemented `retryFailedGrades`, `SaveFailedDialog`, `handSave`/`retrySave` in `useTableSession` (timers gated on `'saved'`, sit-and-go end only after a resolved write), `TableView.saveFailed`, CSS, `e2e/support/write-faults.ts`, grade-request counter, screen-list entry, docs.
- `tests/ui/play-money.test.ts` (unlocked unit test): hardcoded UI fixture gains `SaveFailedDialog` because `SCREEN_LIST` gained its entry (3 tests failed without it).
- `npm run format`, `npm run lint`, `npm run typecheck`: clean.
- `npx playwright test` on save-failed, play-money, grade-failure, hand-records: 42 passed (Chromium + WebKit).
- `npm test` (solo): 458 files passed, 12 skipped; 1875 tests passed, 69 skipped; all files 90.84% statements.
- `npm run e2e` (full): 659 passed, 33 skipped.
- Gate build-1 failed only because it ran `npm test` while my full e2e run was still going: 4 CPU-bound timeouts in unrelated playtest and bot tests (maniac, check-styles, games, style-bots). The suite was green when run alone.
- Mutation checks on `retryFailedGrades` (source restored after each): re-requesting resolved grades -> 2 tests fail; not marking the new promise handled -> 1 test fails.
