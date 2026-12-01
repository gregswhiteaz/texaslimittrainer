# TASK-2.17 changes

- `src/table/home-snapshot.ts` — `isFirstUse(latest)`: true only when the reports store held no value (A-1).
- `src/ui/home/HomeScreen.tsx` — `firstUse?` prop and exported `FIRST_USE_MESSAGE`; renders `<p class="home-first-use">` after the Main menu when no snapshot is given (A-4).
- `src/ui/App.tsx` — the existing Home latest-report read also records `firstUse`; passed to Home.
- `src/ui/styles.css` — `.home-first-use` card styled like the Last session panel (D-2).
- `docs/ui/home-snapshot.md` — new "First use" section; removed the TASK-2.17 "Not yet" bullet.
- `tests/table/home-first-use.test.ts` — new unit test (SPEC-05).
- `tests/ui/home-first-use.acceptance.test.tsx` — new render acceptance test (SPEC-01).
- `e2e/home-first-use.spec.ts` — new Playwright spec (SPEC-02, SPEC-03, SPEC-04, SPEC-07, SPEC-08).

No new dependencies.
