# TASK-18.3 Q&A (autopilot)

## Q-1: Placement and markup of the tip
Options: (a) plain `<p data-part="bluff-check">` directly after `<p data-part="explanation">`, before the short-stack note and "Opponent ranges"; no role/aria-live, read in page order (Recommended); (b) after the short-stack note; (c) last in the entry.
**Answer: auto-accepted (recommended)** — (a). Not a user decision.

## Q-2: Styling
Options: (a) same style as the explanation (14px, #c9ced6) by adding the selector to the explanation rule (Recommended); (b) bold "Bluff check:"; (c) 13px muted note.
**Answer: auto-accepted (recommended)** — (a). Not a user decision.

## Q-3: How DoD Playwright (Chromium + WebKit) and axe are met
Options: (a) one added test "Hand Review with a bluff-catching tip" in the locked e2e/a11y-sweep.spec.ts (owner TASK-13.11) on a new `review-bluff-check` scene, registered with axe; no new e2e file (Recommended); (b) added test in locked e2e/review-bluff.spec.ts plus sweep registration; (c) new spec file.
**Answer: auto-accepted (recommended)** — (a). Not a user decision. Additive edit to a locked file (new test and registration only; no existing assertion changed); unlocked under TASK-13.11.

## Spec Detective notes
- A-1..A-6 accepted. Prototype: npm test and e2e green, no re-pins. No stored-format change (StoredReviewEntry is in-memory only).
