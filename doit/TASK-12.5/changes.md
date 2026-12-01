# TASK-12.5 changes (BUILD)

- `src/ui/settings/SettingsScreen.tsx` — modified: exported `withDefaultSpeed` helper; the Play section's `Default speed` fieldset with native radios Rapid and Realistic (`name="default-speed"`), disabled while settings load (D-1, A-1).
- `src/ui/styles.css` — modified: `.settings-choice` rules; options side by side, each radio input 44x44 (D-2).
- `package.json` — modified: devDependency `"happy-dom": "21.0.4"` (exact pin).
- `package-lock.json` — modified: lockfile update from `npm install --save-dev --save-exact happy-dom@21.0.4`.
- `tests/ui/default-speed.acceptance.test.tsx` — new: SPEC-01 (markup, defaults, loading state) and SPEC-07 (`withDefaultSpeed`).
- `tests/ui/settings-events.acceptance.test.tsx` — new: SPEC-08, real click events in happy-dom via `createRoot` + `act`.
- `tests/storage/settings-default-speed.test.ts` — new: SPEC-06, `defaultSpeed` round trip and rejection through `writeSettings`.
- `e2e/default-speed.spec.ts` — new: SPEC-02 to SPEC-05 and SPEC-09 (fresh install, axe, origins, Game Config default vs last session, relaunch, paused session, keyboard, 1280x720 layout with wide fonts).
- `e2e/settings.spec.ts` — modified (locked: TASK-12.1/12.2/12.10, unlocked per Q-4/D-4): control list gains Rapid and Realistic; Tab walk pinned to `['← Home', 'Rapid', 'Show opponent styles at the table']`. Size, tag and Enter/Space checks unchanged.
- `tests/ui/opponent-styles.acceptance.test.tsx` — modified (locked: TASK-12.2, unlocked per Q-4/D-4): counts `<input type="checkbox"` instead of `<input`.
- `docs/storage/settings.md` — modified: App reader paragraph names the Default speed radios; Tests list.
- `docs/ui/navigation.md` — modified: "Play: Default speed" paragraph; Tests list.

New dependency: `happy-dom@21.0.4` (dev only, exact-pinned) — DOM environment for the AC#7 event-capable component test; only `tests/ui/settings-events.acceptance.test.tsx` opts in (approved Q-1).
