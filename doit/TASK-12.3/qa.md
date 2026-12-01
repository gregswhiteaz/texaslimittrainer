# TASK-12.3 Q&A (autopilot, 2026-12-01)

## Q-1 Table header Settings control
Recommended: a 44×44 gear-icon button (inline SVG) named "Settings" via visually-hidden text, between Home and Leave table (a text button leaves 2 px at 1280 px with wide fonts and would risk the locked one-row header checks).
**Answer: auto-accepted (recommended).** Listed for the user's review.

## Q-2 Overlay title and close control
Recommended: heading "Settings" with a "Close" button top right; Escape also closes; backdrop click does nothing.
**Answer: auto-accepted (recommended).** Listed for the user's review.

## Locked-test edits (spec D-6, owner TASK-2.15)
tests/ui/screen-list.acceptance.test.ts gains 'SettingsDialog'; e2e/play-money.spec.ts walks the new overlay. Additions only; no assertion dropped.
**Answer: auto-accepted (recommended).**
