# Q&A — TASK-14.2 (autopilot)

## Q-1 — Swatch label and layout
Options: (A, Recommended) each choice is a row item like the other Settings radios: native radio, half-size card back (30 × 42 px, the table's seat-marker art), then the visible name; wraps to two rows on a phone. (B) the back above its name with a hidden radio. (C) no visible text.
**Answer: auto-accepted (recommended)**: A. User-visible, listed for review.

## Q-2 — Placement in Settings
Options: (A, Recommended) the Display section, directly after Deck colours; (B) last in Display; (C) its own section.
**Answer: auto-accepted (recommended)**: A. User-visible, listed for review.

Detective: A-1..A-7 are accepted. No visual baselines change.

## Mid-build — blocked-1 (locked tests/ui/settings-overlay.acceptance.test.tsx:163 counts 7 inputs)
Options: (Recommended) unlock under owner TASK-12.3 and re-pin 7 → 11, as TASK-12.6/12.7/12.8 did; or amend the spec.
**Answer: auto-accepted (recommended)**. Recorded deviation: the file budget becomes 8.

## Mid-build — blocked-2 (locked e2e/settings.spec.ts pins the Settings control list and Tab order)
Options: (Recommended) unlock under its owners (TASK-11.15, 12.1, 12.2, 12.5, 12.10) and re-pin both arrays with the Card back radios.
**Answer: auto-accepted (recommended)**. Detective correction: on a fresh install the checked Card back radio is **Blue** (default), not Logo, so the Tab-order entry is the checked radio as the app renders it (expected 'Blue').
