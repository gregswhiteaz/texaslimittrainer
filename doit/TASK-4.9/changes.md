# TASK-4.9 changes

## Created
- `src/table/session-clock.ts` — pure clock state and arithmetic (`clockAt`, `startClock`, `stopClock`, `elapsedMs`), `handsCompleted`, `handsPerHour`, `clockText`, `sessionClockText` (D-1, D-6).
- `src/ui/table/useSessionClock.ts` — the mounted Table's running clock on `performance.now()`, stopped while the page is hidden and on unmount (D-5).
- `src/ui/table/SessionClock.tsx` — the header clock line `<p class="table-clock">`, read on each render and refreshed once a second (A-6) while `ticking` (default true); the Table turns the refresh timer off while a bot action is scheduled so it never adds a page timer between a bot's action and the next bot's decision request (fix J-1-01).
- `tests/table/session-clock.test.ts` — SPEC-07, SPEC-08 unit tests (SPEC-07 test has an explicit 30 s timeout, fix J-1-02).
- `tests/table/session-clock.acceptance.test.ts` — SPEC-05 headless acceptance test.
- `tests/ui/session-clock.acceptance.test.tsx` — SPEC-06 happy-dom acceptance test.
- `e2e/session-clock.spec.ts` — SPEC-01, SPEC-02, SPEC-03, SPEC-04, SPEC-05 (in-app), SPEC-09.

## Modified
- `src/table/session-record.ts` — optional `playingMs` on `SessionRecord`/`SessionMeta`/`handWrite` meta, written when given, validated by `sessionRecord` and `parseSessionRecord` (D-3, A-4). No DB version bump.
- `src/ui/table/useTableSession.ts` — owns the clock (`resume.playingMs`, `clockNow` seam), writes `playingMs: 0` with the start record and the hand-end value with each hand write (kept for a retry), returns `elapsedMs`.
- `src/ui/table/Table.tsx` — optional `clock` slot in `TableView`'s header (`.table-header-info` column; old markup when absent); `Table` passes `<SessionClock>` with `ticking` off while `nextStep` is 'bot' and not prompting.
- `src/ui/App.tsx` — Resume passes the stored `playingMs` (0 when absent).
- `src/ui/styles.css` — `.table-header-info` and `.table-clock` rules.
- `tests/ui/table-copy.ts` — `clock` copy entry, `{clock}` placeholder, `'clock'` in `SCENE_COPY.seated`.

## Dependencies
None added.
