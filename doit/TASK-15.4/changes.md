# Changes — TASK-15.4

- `src/ui/table/Table.tsx` — modified: exports `CHECK_ANNOUNCEMENT = 'Correct fold'`; `Table` renders an always-mounted `<div class="visually-hidden check-announcement" aria-live="polite">` after `TableView`, reading `Correct fold` while `check.visible` (SPEC-01..03).
- `src/ui/styles.css` — modified: `@media (prefers-reduced-motion: reduce)` guard setting `animation: none; transition: none` on `.check-panel` (SPEC-04).
- `tests/ui/check-panel-announce.acceptance.test.tsx` — created: Vitest component tests for SPEC-01, SPEC-02.
- `e2e/check-panel-a11y.spec.ts` — created: Playwright journey under reduce motion (Chromium + WebKit) for SPEC-03, SPEC-04, SPEC-05.
- `docs/ui/review.md` — modified: one paragraph in "Check panel (TASK-15.1)" describing the announcement and reduce-motion guard.

No new dependencies.
