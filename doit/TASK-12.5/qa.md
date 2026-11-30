# TASK-12.5 Q&A (autopilot, 2026-11-30)

## Q-1 New dev dependency (always-ask category)
Recommended: add `happy-dom@21.0.4` as a dev dependency, exact-pinned. Only AC#7's event test file uses it, via `// @vitest-environment happy-dom`.
Checked: MIT licence, published 2026-10-20 (about six weeks old), current `latest`, and already an optional peer of Vitest 5.1.0. Dev-only, free, no runtime footprint.
**Answer: auto-accepted (recommended).** Flagged for the user's review as a new dependency.

## Q-2 Control text and layout (user-visible)
Recommended: a `<fieldset>` with legend "Default speed" and two radios, "Rapid" and "Realistic", placed first in the Play section. The radios sit side by side, each input 44×44. Rapid is selected on a fresh install.
**Answer: auto-accepted (recommended).**

## Q-3 AC#4 names a Settings overlay that doesn't exist yet (TASK-12.3)
Recommended: verify AC#4 through the paths that exist today: Home, Settings, Resume, then New game. Add the overlay version as an AC on TASK-12.3.
**Answer: auto-accepted (recommended).**

## Q-4 Edit two locked tests
- `e2e/settings.spec.ts:77,81` (TASK-12.1/12.2/12.10): the control list and Tab walk gain the radios.
- `tests/ui/opponent-styles.acceptance.test.tsx:82` (TASK-12.2): count `<input type="checkbox"` only.

The 44×44, native-element and keyboard checks stay unchanged.
**Answer: auto-accepted (recommended).**
